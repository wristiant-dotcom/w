// PPPoE Persistent Monitor - Real-Time without Mikrotik Scripts
// Uses Mikrotik API persistent connection to detect changes
const RouterOSAPI = require('node-routeros').RouterOSAPI;
const EventEmitter = require('events');
const logger = require('../utils/logger');
const db = require('../../config/database');

class PPPoEPersistentMonitor extends EventEmitter {
    constructor() {
        super();
        this.connections = new Map(); // routerName -> connection
        this.listeners = new Map(); // routerName -> listeners
        this.stats = new Map(); // routerName -> stats
        this.reconnectTimers = new Map();
        this.reconnectDelay = 5000; // 5 seconds
    }

    /**
     * Start monitoring a router
     */
    async startMonitoring(routerConfig) {
        const { name, ip, api_port, username, secret } = routerConfig;

        if (this.connections.has(name)) {
            logger.warn(`Already monitoring ${name}`);
            return;
        }

        logger.info(`🔌 Starting persistent monitoring for ${name} (${ip}:${api_port})`);

        try {
            const conn = new RouterOSAPI({
                host: ip,
                user: username,
                password: secret,
                port: api_port || 8728,
                timeout: 10
            });

            // Connect
            await conn.connect();
            logger.info(`✅ Connected to ${name}`);

            this.connections.set(name, conn);

            // Initialize stats
            this.stats.set(name, {
                total_secrets: 0,
                active_sessions: 0,
                last_update: new Date()
            });

            // Setup listeners
            await this.setupListeners(name, conn);

            // Initial fetch
            await this.fetchInitialStats(name, conn);

            // Handle disconnect
            conn.on('close', () => {
                logger.warn(`❌ Connection closed for ${name}`);
                this.handleDisconnect(name, routerConfig);
            });

            conn.on('error', (error) => {
                logger.error(`Connection error for ${name}:`, error.message);
            });

            this.emit('router_connected', { router: name, ip });

        } catch (error) {
            logger.error(`Failed to connect to ${name}:`, error.message);
            this.handleDisconnect(name, routerConfig);
            throw error;
        }
    }

    /**
     * Setup persistent listeners for PPPoE changes
     */
    async setupListeners(routerName, conn) {
        try {
            logger.info(`📡 Setting up listeners for ${routerName}...`);

            // Listen to PPPoE secrets changes
            const secretsStream = conn.stream('/ppp/secret/listen');
            
            secretsStream.on('data', (data) => {
                logger.debug(`PPPoE Secret change on ${routerName}:`, data);
                this.handleSecretsChange(routerName);
            });

            secretsStream.on('error', (error) => {
                logger.error(`Secrets stream error on ${routerName}:`, error.message);
            });

            // Listen to PPPoE active sessions changes
            const activeStream = conn.stream('/ppp/active/listen');
            
            activeStream.on('data', (data) => {
                logger.debug(`PPPoE Active change on ${routerName}:`, data);
                this.handleActiveChange(routerName, data);
            });

            activeStream.on('error', (error) => {
                logger.error(`Active stream error on ${routerName}:`, error.message);
            });

            // Store listeners for cleanup
            this.listeners.set(routerName, {
                secrets: secretsStream,
                active: activeStream
            });

            logger.info(`✅ Listeners setup complete for ${routerName}`);

        } catch (error) {
            logger.error(`Failed to setup listeners for ${routerName}:`, error.message);
            
            // Fallback to polling if listen not supported
            logger.info(`⚠️ Falling back to polling for ${routerName}`);
            this.startPolling(routerName, conn);
        }
    }

    /**
     * Fetch initial statistics and sync users
     */
    async fetchInitialStats(routerName, conn) {
        try {
            logger.info(`📊 Fetching initial data for ${routerName}...`);

            // Get all PPPoE secrets (users)
            const secretsData = await conn.write('/ppp/secret/print');
            const totalSecrets = secretsData.length;

            // Get all active sessions
            const activeData = await conn.write('/ppp/active/print');
            const activeSessions = activeData.length;

            // Sync users to database
            await this.syncUsersToDatabase(routerName, secretsData);

            // Sync active sessions to database
            await this.syncActiveSessionsToDatabase(routerName, activeData);

            // Update stats
            const stats = {
                total_secrets: totalSecrets,
                active_sessions: activeSessions,
                last_update: new Date()
            };

            this.stats.set(routerName, stats);

            // Update summary stats in database
            await this.updateDatabase(routerName, stats);

            // Emit event
            this.emit('stats_updated', { router: routerName, stats });

            logger.info(`✅ Initial sync for ${routerName}: Secrets=${totalSecrets}, Active=${activeSessions}`);

        } catch (error) {
            logger.error(`Failed to fetch initial stats for ${routerName}:`, error.message);
        }
    }

    /**
     * Sync PPPoE users to database
     */
    async syncUsersToDatabase(routerName, secretsData) {
        try {
            logger.debug(`Syncing ${secretsData.length} users to database for ${routerName}...`);

            for (const secret of secretsData) {
                const username = secret.name;
                const password = secret.password || '';
                const profile = secret.profile || 'default';
                const disabled = secret.disabled === 'true';
                const status = disabled ? 'suspended' : 'offline';

                await db.query(`
                    INSERT INTO pppoe_users (username, password, profile, router, status)
                    VALUES (?, ?, ?, ?, ?)
                    ON DUPLICATE KEY UPDATE
                        password = VALUES(password),
                        profile = VALUES(profile),
                        router = VALUES(router),
                        status = IF(VALUES(status) = 'suspended', 'suspended', status)
                `, [username, password, profile, routerName, status]);
            }

            logger.debug(`✅ Users synced to database for ${routerName}`);

        } catch (error) {
            logger.error(`Failed to sync users to database for ${routerName}:`, error.message);
        }
    }

    /**
     * Sync active sessions to database
     */
    async syncActiveSessionsToDatabase(routerName, activeData) {
        try {
            logger.debug(`Syncing ${activeData.length} active sessions to database for ${routerName}...`);

            // First, mark all users as offline for this router
            await db.query(`
                UPDATE pppoe_users 
                SET status = 'offline', ip_addr = NULL, mac_addr = NULL
                WHERE router = ? AND status = 'active'
            `, [routerName]);

            // Then update active users
            for (const session of activeData) {
                const username = session.name;
                const ip = session.address || null;
                const mac = session['caller-id'] || null;
                const uptime = session.uptime || '0s';

                await db.query(`
                    UPDATE pppoe_users 
                    SET 
                        status = 'active',
                        ip_addr = ?,
                        mac_addr = ?,
                        last_seen = NOW(),
                        last_uptime = ?
                    WHERE username = ? AND router = ?
                `, [ip, mac, uptime, username, routerName]);
            }

            logger.debug(`✅ Active sessions synced to database for ${routerName}`);

        } catch (error) {
            logger.error(`Failed to sync active sessions to database for ${routerName}:`, error.message);
        }
    }

    /**
     * Handle secrets change
     */
    async handleSecretsChange(routerName) {
        try {
            const conn = this.connections.get(routerName);
            if (!conn) return;

            // Get all secrets
            const secretsData = await conn.write('/ppp/secret/print');
            const totalSecrets = secretsData.length;

            const stats = this.stats.get(routerName);
            const oldCount = stats.total_secrets;

            if (totalSecrets !== oldCount) {
                logger.info(`🔄 PPPoE Secrets changed on ${routerName}: ${oldCount} → ${totalSecrets}`);

                // Sync users to database
                await this.syncUsersToDatabase(routerName, secretsData);

                stats.total_secrets = totalSecrets;
                stats.last_update = new Date();
                this.stats.set(routerName, stats);

                await this.updateDatabase(routerName, stats);
                this.emit('stats_updated', { router: routerName, stats });
            }

        } catch (error) {
            logger.error(`Failed to handle secrets change for ${routerName}:`, error.message);
        }
    }

    /**
     * Handle active sessions change
     */
    async handleActiveChange(routerName, data) {
        try {
            const conn = this.connections.get(routerName);
            if (!conn) return;

            // Get all active sessions
            const activeData = await conn.write('/ppp/active/print');
            const activeSessions = activeData.length;

            const stats = this.stats.get(routerName);
            const oldCount = stats.active_sessions;

            if (activeSessions !== oldCount) {
                logger.info(`🔄 PPPoE Active changed on ${routerName}: ${oldCount} → ${activeSessions}`);

                // Sync active sessions to database
                await this.syncActiveSessionsToDatabase(routerName, activeData);

                stats.active_sessions = activeSessions;
                stats.last_update = new Date();
                this.stats.set(routerName, stats);

                await this.updateDatabase(routerName, stats);
                this.emit('stats_updated', { router: routerName, stats });

                // Emit specific events
                if (activeSessions > oldCount) {
                    this.emit('user_login', { router: routerName, count: activeSessions });
                } else if (activeSessions < oldCount) {
                    this.emit('user_logout', { router: routerName, count: activeSessions });
                }
            }

        } catch (error) {
            logger.error(`Failed to handle active change for ${routerName}:`, error.message);
        }
    }

    /**
     * Fallback polling (if listen not supported)
     */
    startPolling(routerName, conn) {
        const pollInterval = 3000; // 3 seconds

        const poll = async () => {
            try {
                // Get all secrets
                const secretsData = await conn.write('/ppp/secret/print');
                const totalSecrets = secretsData.length;

                // Get all active sessions
                const activeData = await conn.write('/ppp/active/print');
                const activeSessions = activeData.length;

                const stats = this.stats.get(routerName);
                
                if (stats.total_secrets !== totalSecrets || stats.active_sessions !== activeSessions) {
                    logger.debug(`📊 Polling update for ${routerName}: Secrets=${totalSecrets}, Active=${activeSessions}`);

                    // Sync to database
                    if (stats.total_secrets !== totalSecrets) {
                        await this.syncUsersToDatabase(routerName, secretsData);
                    }
                    
                    if (stats.active_sessions !== activeSessions) {
                        await this.syncActiveSessionsToDatabase(routerName, activeData);
                    }

                    stats.total_secrets = totalSecrets;
                    stats.active_sessions = activeSessions;
                    stats.last_update = new Date();
                    this.stats.set(routerName, stats);

                    await this.updateDatabase(routerName, stats);
                    this.emit('stats_updated', { router: routerName, stats });
                }

            } catch (error) {
                logger.error(`Polling error for ${routerName}:`, error.message);
            }
        };

        // Initial poll
        poll();

        // Setup interval
        const timer = setInterval(poll, pollInterval);
        this.reconnectTimers.set(`${routerName}_poll`, timer);

        logger.info(`✅ Polling started for ${routerName} (interval: ${pollInterval}ms)`);
    }

    /**
     * Update database with stats
     */
    async updateDatabase(routerName, stats) {
        try {
            await db.query(`
                INSERT INTO pppoe_stats (router, total_secrets, active_sessions, updated_at)
                VALUES (?, ?, ?, NOW())
                ON DUPLICATE KEY UPDATE
                    total_secrets = VALUES(total_secrets),
                    active_sessions = VALUES(active_sessions),
                    updated_at = NOW()
            `, [routerName, stats.total_secrets, stats.active_sessions]);

        } catch (error) {
            logger.error(`Failed to update database for ${routerName}:`, error.message);
        }
    }

    /**
     * Handle disconnect and reconnect
     */
    handleDisconnect(routerName, routerConfig) {
        // Cleanup
        this.connections.delete(routerName);
        
        const listeners = this.listeners.get(routerName);
        if (listeners) {
            try {
                listeners.secrets?.destroy();
                listeners.active?.destroy();
            } catch (e) {
                // Ignore
            }
            this.listeners.delete(routerName);
        }

        // Clear any existing reconnect timer
        const existingTimer = this.reconnectTimers.get(routerName);
        if (existingTimer) {
            clearTimeout(existingTimer);
        }

        // Schedule reconnect
        logger.info(`⏳ Scheduling reconnect for ${routerName} in ${this.reconnectDelay}ms...`);
        
        const timer = setTimeout(async () => {
            logger.info(`🔄 Attempting to reconnect to ${routerName}...`);
            try {
                await this.startMonitoring(routerConfig);
            } catch (error) {
                logger.error(`Reconnect failed for ${routerName}:`, error.message);
            }
        }, this.reconnectDelay);

        this.reconnectTimers.set(routerName, timer);

        this.emit('router_disconnected', { router: routerName });
    }

    /**
     * Stop monitoring a router
     */
    async stopMonitoring(routerName) {
        logger.info(`🛑 Stopping monitoring for ${routerName}...`);

        const conn = this.connections.get(routerName);
        if (conn) {
            try {
                await conn.close();
            } catch (e) {
                // Ignore
            }
            this.connections.delete(routerName);
        }

        const listeners = this.listeners.get(routerName);
        if (listeners) {
            try {
                listeners.secrets?.destroy();
                listeners.active?.destroy();
            } catch (e) {
                // Ignore
            }
            this.listeners.delete(routerName);
        }

        const timer = this.reconnectTimers.get(routerName);
        if (timer) {
            clearTimeout(timer);
            this.reconnectTimers.delete(routerName);
        }

        const pollTimer = this.reconnectTimers.get(`${routerName}_poll`);
        if (pollTimer) {
            clearInterval(pollTimer);
            this.reconnectTimers.delete(`${routerName}_poll`);
        }

        this.stats.delete(routerName);

        logger.info(`✅ Monitoring stopped for ${routerName}`);
    }

    /**
     * Get current stats for a router
     */
    getStats(routerName) {
        return this.stats.get(routerName) || {
            total_secrets: 0,
            active_sessions: 0,
            last_update: null
        };
    }

    /**
     * Get all stats
     */
    getAllStats() {
        const allStats = {};
        for (const [router, stats] of this.stats) {
            allStats[router] = stats;
        }
        return allStats;
    }

    /**
     * Get total across all routers
     */
    getTotalStats() {
        let totalSecrets = 0;
        let activeSessions = 0;

        for (const stats of this.stats.values()) {
            totalSecrets += stats.total_secrets;
            activeSessions += stats.active_sessions;
        }

        return {
            total_secrets: totalSecrets,
            active_sessions: activeSessions,
            routers: this.stats.size
        };
    }

    /**
     * Check if router is connected
     */
    isConnected(routerName) {
        return this.connections.has(routerName);
    }

    /**
     * Get connection status
     */
    getStatus() {
        const status = {};
        
        for (const [router, conn] of this.connections) {
            status[router] = {
                connected: true,
                stats: this.stats.get(router)
            };
        }

        return status;
    }
}

// Export singleton
const monitor = new PPPoEPersistentMonitor();
module.exports = monitor;
