// PPPoE Live Monitor - Real-Time from Mikrotik with DB Sync
// Data langsung dari Mikrotik, di-cache di memory, push via WebSocket, dan sync ke DB
const RouterOSAPI = require('node-routeros').RouterOSAPI;
const EventEmitter = require('events');
const logger = require('../utils/logger');
const db = require('../../config/database');

class PPPoELiveMonitor extends EventEmitter {
    constructor() {
        super();
        this.connections = new Map(); // routerName -> connection
        this.cache = new Map(); // routerName -> { secrets: [], active: [] }
        this.reconnectTimers = new Map();
        this.reconnectDelay = 5000;
        this.pollInterval = 2000; // 2 seconds polling
        this.waBot = null; // WhatsApp bot instance
        this.activeUsers = new Map(); // Track active users: username -> { router, ip, mac, loginTime }
    }

    /**
     * Set WhatsApp bot instance for notifications
     */
    setWhatsAppBot(waBot) {
        this.waBot = waBot;
        logger.info('✅ WhatsApp bot connected to PPPoE Live Monitor');
        logger.info(`   Bot ready status: ${waBot.ready ? 'READY' : 'NOT READY'}`);
        logger.info(`   Bot has notifyAdminUserLogin: ${typeof waBot.notifyAdminUserLogin === 'function' ? 'YES' : 'NO'}`);
        logger.info(`   Bot has notifyAdminUserLogout: ${typeof waBot.notifyAdminUserLogout === 'function' ? 'YES' : 'NO'}`);
    }

    /**
     * Start monitoring router
     */
    async startMonitoring(routerConfig) {
        const { name, ip, api_port, username, secret } = routerConfig;

        if (this.connections.has(name)) {
            logger.warn(`Already monitoring ${name}`);
            return;
        }

        logger.info(`🔌 Starting live monitoring for ${name} (${ip}:${api_port})`);

        try {
            const conn = new RouterOSAPI({
                host: ip,
                user: username,
                password: secret,
                port: api_port || 8728,
                timeout: 10
            });

            await conn.connect();
            logger.info(`✅ Connected to ${name}`);

            this.connections.set(name, conn);

            // Initialize cache
            this.cache.set(name, {
                secrets: [],
                active: [],
                last_update: new Date()
            });

            // Start polling
            this.startPolling(name, conn);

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
     * Start polling Mikrotik
     */
    startPolling(routerName, conn) {
        logger.info(`📡 Starting polling for ${routerName} (interval: ${this.pollInterval}ms)`);

        const poll = async () => {
            try {
                // Get PPPoE secrets
                const secretsData = await conn.write('/ppp/secret/print');
                
                // Get active sessions
                const activeData = await conn.write('/ppp/active/print');

                // Get all interfaces with traffic stats
                let interfacesData = [];
                
                try {
                    // Get all interfaces
                    interfacesData = await conn.write('/interface/print', ['=stats']);
                } catch (err) {
                    logger.debug(`Failed to get interfaces: ${err.message}`);
                }

                // Get previous cache
                const cache = this.cache.get(routerName);
                const oldSecretsCount = cache.secrets.length;
                const oldActiveCount = cache.active.length;

                // Process interfaces and calculate rates
                const interfaces = [];
                const timeDiff = (Date.now() - (cache.last_traffic_time || Date.now())) / 1000;
                
                // Only calculate if we have previous data and time diff is reasonable
                const canCalculateRate = cache.interfaces && timeDiff > 0 && timeDiff < 10;
                
                for (const iface of interfacesData) {
                    const name = iface.name;
                    const rxBytes = parseInt(iface['rx-byte']) || 0;
                    const txBytes = parseInt(iface['tx-byte']) || 0;
                    
                    let rxRate = 0;
                    let txRate = 0;
                    
                    if (canCalculateRate) {
                        // Get previous data
                        const oldIface = cache.interfaces?.find(i => i.name === name);
                        if (oldIface) {
                            const oldRx = oldIface.rx_bytes || 0;
                            const oldTx = oldIface.tx_bytes || 0;
                            
                            // Calculate rate (bytes per second)
                            // Only if bytes increased (prevent negative from counter reset)
                            if (rxBytes >= oldRx) {
                                rxRate = (rxBytes - oldRx) / timeDiff;
                            }
                            if (txBytes >= oldTx) {
                                txRate = (txBytes - oldTx) / timeDiff;
                            }
                        }
                    }
                    
                    interfaces.push({
                        name,
                        type: iface.type || 'unknown',
                        rx_bytes: rxBytes,
                        tx_bytes: txBytes,
                        rx_rate: rxRate,
                        tx_rate: txRate,
                        rx_mbps: ((rxRate * 8) / 1024 / 1024).toFixed(2),
                        tx_mbps: ((txRate * 8) / 1024 / 1024).toFixed(2),
                        running: iface.running === 'true'
                    });
                }

                // Detect login/logout events BEFORE updating cache
                await this.detectLoginLogout(routerName, activeData, cache.active || []);

                // Update cache
                cache.secrets = secretsData;
                cache.active = activeData;
                cache.interfaces = interfaces;
                cache.last_traffic_time = Date.now();
                cache.last_update = new Date();
                this.cache.set(routerName, cache);

                // Sync to database
                await this.syncToDatabase(routerName, secretsData, activeData);

                // Check if changed
                const secretsChanged = secretsData.length !== oldSecretsCount;
                const activeChanged = activeData.length !== oldActiveCount;

                if (secretsChanged || activeChanged) {
                    logger.info(`🔄 Data changed on ${routerName}: Secrets=${secretsData.length}, Active=${activeData.length}`);

                    // Emit update event
                    this.emit('data_updated', {
                        router: routerName,
                        secrets_count: secretsData.length,
                        active_count: activeData.length,
                        secrets_changed: secretsChanged,
                        active_changed: activeChanged
                    });
                }

            } catch (error) {
                logger.error(`Polling error for ${routerName}:`, error.message);
            }
        };

        // Initial poll
        poll();

        // Setup interval
        const timer = setInterval(poll, this.pollInterval);
        this.reconnectTimers.set(`${routerName}_poll`, timer);
    }

    /**
     * Stop polling
     */
    stopPolling(routerName) {
        const timer = this.reconnectTimers.get(`${routerName}_poll`);
        if (timer) {
            clearInterval(timer);
            this.reconnectTimers.delete(`${routerName}_poll`);
            logger.info(`🛑 Polling stopped for ${routerName}`);
        }
    }

    /**
     * Get cached data for router
     */
    getData(routerName) {
        const cache = this.cache.get(routerName);
        if (!cache) {
            return {
                secrets_count: 0,
                active_count: 0,
                last_update: null
            };
        }

        return {
            secrets_count: cache.secrets.length,
            active_count: cache.active.length,
            last_update: cache.last_update
        };
    }

    /**
     * Get all data (summary)
     */
    getAllData() {
        const summary = {
            total_secrets: 0,
            total_active: 0,
            total_rx_rate: 0,
            total_tx_rate: 0,
            routers: []
        };

        for (const [routerName, cache] of this.cache) {
            summary.total_secrets += cache.secrets.length;
            summary.total_active += cache.active.length;
            summary.total_rx_rate += cache.rx_rate || 0;
            summary.total_tx_rate += cache.tx_rate || 0;
            summary.routers.push({
                name: routerName,
                secrets: cache.secrets.length,
                active: cache.active.length,
                rx_rate: cache.rx_rate || 0,
                tx_rate: cache.tx_rate || 0,
                last_update: cache.last_update
            });
        }

        return summary;
    }
    
    /**
     * Get traffic stats for specific interface or total
     */
    getTrafficStats(interfaceName = null) {
        let totalRxRate = 0;
        let totalTxRate = 0;
        let found = false;
        
        for (const cache of this.cache.values()) {
            if (cache.interfaces) {
                if (interfaceName) {
                    // Get specific interface (only first match)
                    if (!found) {
                        const iface = cache.interfaces.find(i => i.name === interfaceName);
                        if (iface) {
                            totalRxRate = iface.rx_rate || 0;
                            totalTxRate = iface.tx_rate || 0;
                            found = true;
                            break; // Stop after finding the interface
                        }
                    }
                } else {
                    // Get total from all interfaces
                    for (const iface of cache.interfaces) {
                        // Skip loopback and virtual interfaces
                        if (!iface.name.includes('lo') && iface.running) {
                            totalRxRate += iface.rx_rate || 0;
                            totalTxRate += iface.tx_rate || 0;
                        }
                    }
                }
            }
        }
        
        return {
            interface: interfaceName || 'all',
            rx_rate: totalRxRate,
            tx_rate: totalTxRate,
            rx_mbps: ((totalRxRate * 8) / 1024 / 1024).toFixed(2),
            tx_mbps: ((totalTxRate * 8) / 1024 / 1024).toFixed(2)
        };
    }
    
    /**
     * Get all interfaces with traffic
     */
    getAllInterfaces() {
        const allInterfaces = [];
        
        for (const [routerName, cache] of this.cache) {
            if (cache.interfaces) {
                for (const iface of cache.interfaces) {
                    allInterfaces.push({
                        ...iface,
                        router: routerName
                    });
                }
            }
        }
        
        return allInterfaces;
    }

    /**
     * Handle disconnect
     */
    handleDisconnect(routerName, routerConfig) {
        // Cleanup
        this.connections.delete(routerName);
        this.stopPolling(routerName);

        // Clear cache
        const cache = this.cache.get(routerName);
        if (cache) {
            cache.secrets = [];
            cache.active = [];
            this.cache.set(routerName, cache);
        }

        // Clear reconnect timer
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
     * Stop monitoring router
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

        this.stopPolling(routerName);

        const timer = this.reconnectTimers.get(routerName);
        if (timer) {
            clearTimeout(timer);
            this.reconnectTimers.delete(routerName);
        }

        this.cache.delete(routerName);

        logger.info(`✅ Monitoring stopped for ${routerName}`);
    }

    /**
     * Check if router is connected
     */
    isConnected(routerName) {
        return this.connections.has(routerName);
    }

    /**
     * Get status
     */
    getStatus() {
        const status = {};
        
        for (const [router, conn] of this.connections) {
            const data = this.getData(router);
            status[router] = {
                connected: true,
                secrets: data.secrets_count,
                active: data.active_count,
                last_update: data.last_update
            };
        }

        return status;
    }

    /**
     * Detect login/logout events
     */
    async detectLoginLogout(routerName, currentActive, previousActive) {
        try {
            // Skip if no previous data (first run)
            if (!previousActive || previousActive.length === 0) {
                logger.debug(`Skipping login/logout detection for ${routerName} (first run)`);
                return;
            }

            // Create maps for easy lookup
            const currentMap = new Map(currentActive.map(a => [a.name, a]));
            const previousMap = new Map(previousActive.map(a => [a.name, a]));

            // Detect NEW LOGINS (in current but not in previous)
            for (const [username, session] of currentMap) {
                if (!previousMap.has(username)) {
                    logger.info(`🟢 LOGIN detected: ${username} on ${routerName}`);
                    
                    // Save to database
                    await this.saveLoginEvent(username, routerName, session);
                    
                    // Send WhatsApp notification to admin
                    if (this.waBot) {
                        if (this.waBot.ready) {
                            logger.info(`📱 Sending WhatsApp notification for login: ${username}`);
                            try {
                                await this.waBot.notifyAdminUserLogin(
                                    username,
                                    session.address || 'N/A',
                                    session['caller-id'] || 'N/A',
                                    routerName
                                );
                                logger.info(`✅ WhatsApp notification sent for login: ${username}`);
                            } catch (waError) {
                                logger.error(`❌ Failed to send WhatsApp notification: ${waError.message}`);
                            }
                        } else {
                            logger.warn(`⚠️  WhatsApp bot not ready, skipping notification for ${username}`);
                        }
                    } else {
                        logger.warn(`⚠️  WhatsApp bot not connected to live monitor`);
                    }

                    // Emit event
                    this.emit('user_login', {
                        username,
                        router: routerName,
                        ip: session.address,
                        mac: session['caller-id'],
                        time: new Date()
                    });
                }
            }

            // Detect LOGOUTS (in previous but not in current)
            for (const [username, session] of previousMap) {
                if (!currentMap.has(username)) {
                    logger.info(`🔴 LOGOUT detected: ${username} on ${routerName}`);
                    
                    // Save to database
                    await this.saveLogoutEvent(username, routerName, session);
                    
                    // Send WhatsApp notification to admin
                    if (this.waBot) {
                        if (this.waBot.ready) {
                            logger.info(`📱 Sending WhatsApp notification for logout: ${username}`);
                            try {
                                await this.waBot.notifyAdminUserLogout(
                                    username,
                                    session.uptime || 'N/A',
                                    routerName
                                );
                                logger.info(`✅ WhatsApp notification sent for logout: ${username}`);
                            } catch (waError) {
                                logger.error(`❌ Failed to send WhatsApp notification: ${waError.message}`);
                            }
                        } else {
                            logger.warn(`⚠️  WhatsApp bot not ready, skipping notification for ${username}`);
                        }
                    } else {
                        logger.warn(`⚠️  WhatsApp bot not connected to live monitor`);
                    }

                    // Emit event
                    this.emit('user_logout', {
                        username,
                        router: routerName,
                        uptime: session.uptime,
                        time: new Date()
                    });
                }
            }
        } catch (error) {
            logger.error(`Error detecting login/logout for ${routerName}:`, error.message);
        }
    }

    /**
     * Save login event to database
     */
    async saveLoginEvent(username, router, session) {
        try {
            await db.query(`
                INSERT INTO pppoe_login_history (
                    username, router, event_type, ip_addr, mac_addr, event_time
                )
                VALUES (?, ?, 'login', ?, ?, NOW())
            `, [
                username,
                router,
                session.address || null,
                session['caller-id'] || null
            ]);
        } catch (error) {
            logger.error(`Failed to save login event for ${username}:`, error.message);
        }
    }

    /**
     * Save logout event to database
     */
    async saveLogoutEvent(username, router, session) {
        try {
            await db.query(`
                INSERT INTO pppoe_login_history (
                    username, router, event_type, uptime, event_time
                )
                VALUES (?, ?, 'logout', ?, NOW())
            `, [
                username,
                router,
                session.uptime || null
            ]);
        } catch (error) {
            logger.error(`Failed to save logout event for ${username}:`, error.message);
        }
    }

    /**
     * Sync data to database
     */
    async syncToDatabase(routerName, secretsData, activeData) {
        try {
            // Process each secret
            for (const secret of secretsData) {
                const username = secret.name;
                const password = secret.password || '';
                const profile = secret.profile || 'default';
                const disabled = secret.disabled === 'true';
                
                // Find active session for this user
                const session = activeData.find(a => a.name === username);
                
                // Determine status
                let status = 'offline';
                if (session) {
                    status = 'active';
                } else if (disabled) {
                    status = 'suspended';
                }
                
                // Get session data
                const ip_addr = session?.address || null;
                const mac_addr = session?.['caller-id'] || null;
                const uptime = session?.uptime || null;
                const rx_bytes = session ? parseInt(session['bytes-in'] || 0) : 0;
                const tx_bytes = session ? parseInt(session['bytes-out'] || 0) : 0;
                
                // Insert or update in database
                await db.query(`
                    INSERT INTO pppoe_users (
                        username, password, profile, router, status,
                        ip_addr, mac_addr, last_uptime, total_rx, total_tx, last_seen
                    )
                    VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, NOW())
                    ON DUPLICATE KEY UPDATE
                        password = VALUES(password),
                        profile = VALUES(profile),
                        status = VALUES(status),
                        ip_addr = VALUES(ip_addr),
                        mac_addr = VALUES(mac_addr),
                        last_uptime = VALUES(last_uptime),
                        total_rx = VALUES(total_rx),
                        total_tx = VALUES(total_tx),
                        last_seen = NOW()
                `, [
                    username,
                    password,
                    profile,
                    routerName,
                    status,
                    ip_addr,
                    mac_addr,
                    uptime,
                    rx_bytes,
                    tx_bytes
                ]);
            }
            
            logger.debug(`✅ Synced ${secretsData.length} users to database for ${routerName}`);
        } catch (error) {
            logger.error(`❌ Database sync failed for ${routerName}:`, error.message);
        }
    }
}

// Export singleton
const monitor = new PPPoELiveMonitor();
module.exports = monitor;
