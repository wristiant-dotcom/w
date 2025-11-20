// PPPoE Manager - Main Facade
const db = require('../../config/database');
const logger = require('../utils/logger');
const MikrotikAdapter = require('./mikrotik-adapter');
const EventEmitter = require('events');

class PPPoEManager extends EventEmitter {
    constructor() {
        super();
        this.polling = false;
        this.pollInterval = null;
        this.pollIntervalMs = 3000; // 3 seconds
        this.sessionCache = new Map();
    }

    // Sync PPPoE users from router to database
    async syncPPPoEUsers(routerName) {
        try {
            logger.info(`Syncing PPPoE users from ${routerName}...`);

            // Get router config
            const [routers] = await db.query(
                'SELECT * FROM router_list WHERE name = ?',
                [routerName]
            );

            if (routers.length === 0) {
                throw new Error(`Router ${routerName} not found`);
            }

            const routerConfig = routers[0];
            const adapter = new MikrotikAdapter(routerConfig);

            // Fetch PPPoE secrets from router
            const secrets = await adapter.fetchPPPoESecrets();

            let synced = 0;
            for (const secret of secrets) {
                await db.query(`
                    INSERT INTO pppoe_users (username, password, profile, router, status)
                    VALUES (?, ?, ?, ?, ?)
                    ON DUPLICATE KEY UPDATE
                        password = VALUES(password),
                        profile = VALUES(profile),
                        router = VALUES(router)
                `, [
                    secret.name,
                    secret.password || '',
                    secret.profile || 'default',
                    routerName,
                    secret.disabled ? 'suspended' : 'offline'
                ]);
                synced++;
            }

            // Update router last sync
            await db.query(
                'UPDATE router_list SET last_update = NOW() WHERE name = ?',
                [routerName]
            );

            logger.info(`Synced ${synced} PPPoE users from ${routerName}`);
            this.emit('sync_complete', { routerName, count: synced });

            return { success: true, count: synced };
        } catch (error) {
            logger.error(`Sync failed for ${routerName}:`, error.message);
            throw error;
        }
    }

    // Get active PPPoE sessions from router
    async getActiveSessions(routerName) {
        try {
            const [routers] = await db.query(
                'SELECT * FROM router_list WHERE name = ?',
                [routerName]
            );

            if (routers.length === 0) {
                throw new Error(`Router ${routerName} not found`);
            }

            const routerConfig = routers[0];
            const adapter = new MikrotikAdapter(routerConfig);

            const sessions = await adapter.fetchActiveSessions();

            // Update database with session info
            for (const session of sessions) {
                await this.updateSessionInDB(session, routerName);
            }

            return sessions;
        } catch (error) {
            logger.error(`Failed to get sessions from ${routerName}:`, error.message);
            throw error;
        }
    }

    // Update session info in database
    async updateSessionInDB(session, routerName) {
        try {
            const usage = await this.calculateUsage(session.username, session.rx_total, session.tx_total);

            await db.query(`
                UPDATE pppoe_users SET
                    ip_addr = ?,
                    mac_addr = ?,
                    interface = ?,
                    status = 'active',
                    total_rx = ?,
                    total_tx = ?,
                    last_seen = NOW(),
                    last_uptime = ?,
                    daily_usage = ?,
                    monthly_usage = ?
                WHERE username = ? AND router = ?
            `, [
                session.ip,
                session.mac,
                session.interface,
                session.rx_total,
                session.tx_total,
                session.uptime,
                JSON.stringify(usage.daily),
                JSON.stringify(usage.monthly),
                session.username,
                routerName
            ]);
        } catch (error) {
            logger.warn(`Failed to update session for ${session.username}:`, error.message);
        }
    }

    // Calculate usage statistics
    async calculateUsage(username, rx_total, tx_total) {
        const now = new Date();
        const today = now.toISOString().split('T')[0];
        const month = `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, '0')}`;

        // Get existing usage
        const [rows] = await db.query(
            'SELECT daily_usage, monthly_usage FROM pppoe_users WHERE username = ?',
            [username]
        );

        let daily = {};
        let monthly = {};

        if (rows.length > 0) {
            try {
                daily = rows[0].daily_usage ? JSON.parse(rows[0].daily_usage) : {};
                monthly = rows[0].monthly_usage ? JSON.parse(rows[0].monthly_usage) : {};
            } catch (e) {
                logger.warn(`Failed to parse usage for ${username}`);
            }
        }

        // Update daily
        if (!daily[today]) {
            daily[today] = { rx: 0, tx: 0 };
        }
        daily[today].rx = rx_total;
        daily[today].tx = tx_total;

        // Update monthly
        if (!monthly[month]) {
            monthly[month] = { rx: 0, tx: 0 };
        }
        monthly[month].rx = rx_total;
        monthly[month].tx = tx_total;

        // Keep only last 30 days
        const dates = Object.keys(daily).sort();
        if (dates.length > 30) {
            dates.slice(0, dates.length - 30).forEach(d => delete daily[d]);
        }

        return { daily, monthly };
    }

    // Get user usage
    async getUserUsage(username, period = 'monthly') {
        try {
            const [rows] = await db.query(
                'SELECT daily_usage, monthly_usage, total_rx, total_tx FROM pppoe_users WHERE username = ?',
                [username]
            );

            if (rows.length === 0) {
                return null;
            }

            const user = rows[0];
            const usage = period === 'daily' ? user.daily_usage : user.monthly_usage;

            return {
                username,
                period,
                usage: usage ? JSON.parse(usage) : {},
                total_rx: user.total_rx,
                total_tx: user.total_tx
            };
        } catch (error) {
            logger.error(`Failed to get usage for ${username}:`, error.message);
            throw error;
        }
    }

    // Suspend user
    async suspendUser(username, reason = 'Manual suspension') {
        try {
            logger.info(`Suspending user: ${username}, reason: ${reason}`);

            // Get user's router
            const [users] = await db.query(
                'SELECT router FROM pppoe_users WHERE username = ?',
                [username]
            );

            if (users.length === 0) {
                throw new Error(`User ${username} not found`);
            }

            const routerName = users[0].router;

            // Get router config
            const [routers] = await db.query(
                'SELECT * FROM router_list WHERE name = ?',
                [routerName]
            );

            if (routers.length === 0) {
                throw new Error(`Router ${routerName} not found`);
            }

            const routerConfig = routers[0];
            const adapter = new MikrotikAdapter(routerConfig);

            // Disable on router
            await adapter.disablePPPoE(username);

            // Update database
            await db.query(
                'UPDATE pppoe_users SET status = ? WHERE username = ?',
                ['suspended', username]
            );

            // Log event
            await db.query(`
                INSERT INTO logs (source, type, message, data)
                VALUES ('pppoe', 'suspend', ?, ?)
            `, [
                `User ${username} suspended`,
                JSON.stringify({ username, reason, timestamp: new Date() })
            ]);

            this.emit('user_suspended', { username, reason });

            logger.info(`User ${username} suspended successfully`);
            return { success: true, username, status: 'suspended' };
        } catch (error) {
            logger.error(`Failed to suspend ${username}:`, error.message);
            throw error;
        }
    }

    // Unsuspend user
    async unsuspendUser(username) {
        try {
            logger.info(`Unsuspending user: ${username}`);

            // Get user's router
            const [users] = await db.query(
                'SELECT router FROM pppoe_users WHERE username = ?',
                [username]
            );

            if (users.length === 0) {
                throw new Error(`User ${username} not found`);
            }

            const routerName = users[0].router;

            // Get router config
            const [routers] = await db.query(
                'SELECT * FROM router_list WHERE name = ?',
                [routerName]
            );

            if (routers.length === 0) {
                throw new Error(`Router ${routerName} not found`);
            }

            const routerConfig = routers[0];
            const adapter = new MikrotikAdapter(routerConfig);

            // Enable on router
            await adapter.enablePPPoE(username);

            // Update database
            await db.query(
                'UPDATE pppoe_users SET status = ? WHERE username = ?',
                ['offline', username]
            );

            // Log event
            await db.query(`
                INSERT INTO logs (source, type, message, data)
                VALUES ('pppoe', 'unsuspend', ?, ?)
            `, [
                `User ${username} unsuspended`,
                JSON.stringify({ username, timestamp: new Date() })
            ]);

            this.emit('user_unsuspended', { username });

            logger.info(`User ${username} unsuspended successfully`);
            return { success: true, username, status: 'active' };
        } catch (error) {
            logger.error(`Failed to unsuspend ${username}:`, error.message);
            throw error;
        }
    }

    // Set quota/limit
    async setQuota(username, rxLimit, txLimit) {
        try {
            logger.info(`Setting quota for ${username}: RX=${rxLimit}, TX=${txLimit}`);

            // Get user's router
            const [users] = await db.query(
                'SELECT router FROM pppoe_users WHERE username = ?',
                [username]
            );

            if (users.length === 0) {
                throw new Error(`User ${username} not found`);
            }

            const routerName = users[0].router;

            // Get router config
            const [routers] = await db.query(
                'SELECT * FROM router_list WHERE name = ?',
                [routerName]
            );

            if (routers.length === 0) {
                throw new Error(`Router ${routerName} not found`);
            }

            const routerConfig = routers[0];
            const adapter = new MikrotikAdapter(routerConfig);

            // Apply queue limit on router
            await adapter.applyQueueLimit(username, rxLimit, txLimit);

            // Store quota in database
            await db.query(`
                INSERT INTO pppoe_quota (username, rx_limit, tx_limit, period, active)
                VALUES (?, ?, ?, 'monthly', 1)
                ON DUPLICATE KEY UPDATE
                    rx_limit = VALUES(rx_limit),
                    tx_limit = VALUES(tx_limit),
                    active = 1
            `, [username, rxLimit, txLimit]);

            logger.info(`Quota set for ${username}`);
            return { success: true, username, rx_limit: rxLimit, tx_limit: txLimit };
        } catch (error) {
            logger.error(`Failed to set quota for ${username}:`, error.message);
            throw error;
        }
    }

    // Get PPPoE list
    async getPPPoEList(filters = {}) {
        try {
            let query = 'SELECT * FROM pppoe_users WHERE 1=1';
            const params = [];

            if (filters.router) {
                query += ' AND router = ?';
                params.push(filters.router);
            }

            if (filters.status) {
                query += ' AND status = ?';
                params.push(filters.status);
            }

            if (filters.search) {
                query += ' AND username LIKE ?';
                params.push(`%${filters.search}%`);
            }

            query += ' ORDER BY last_seen DESC';

            if (filters.limit) {
                query += ' LIMIT ?';
                params.push(parseInt(filters.limit));
            }

            const [users] = await db.query(query, params);
            return users;
        } catch (error) {
            logger.error('Failed to get PPPoE list:', error.message);
            throw error;
        }
    }

    // Map ONT to PPPoE
    async mapOntToPPPoE(ont_sn, username) {
        try {
            logger.info(`Mapping ONT ${ont_sn} to PPPoE ${username}`);

            // Update pppoe_users
            await db.query(
                'UPDATE pppoe_users SET ont_sn = ? WHERE username = ?',
                [ont_sn, username]
            );

            // Update onu_list
            await db.query(
                'UPDATE onu_list SET pppoe_user = ? WHERE sn = ?',
                [username, ont_sn]
            );

            logger.info(`Mapped ONT ${ont_sn} to PPPoE ${username}`);
            return { success: true, ont_sn, username };
        } catch (error) {
            logger.error(`Failed to map ONT to PPPoE:`, error.message);
            throw error;
        }
    }

    // Start polling
    startPolling() {
        if (this.polling) return;

        this.polling = true;
        logger.info(`Starting PPPoE polling (interval: ${this.pollIntervalMs}ms)`);

        this.pollInterval = setInterval(async () => {
            try {
                const [routers] = await db.query(
                    'SELECT name FROM router_list WHERE status = "online"'
                );

                for (const router of routers) {
                    try {
                        const sessions = await this.getActiveSessions(router.name);
                        this.emit('sessions_update', { router: router.name, sessions });
                    } catch (err) {
                        logger.error(`Polling failed for ${router.name}:`, err.message);
                    }
                }

                // Mark offline users
                await this.markOfflineUsers();
            } catch (error) {
                logger.error('Polling error:', error.message);
            }
        }, this.pollIntervalMs);
    }

    // Stop polling
    stopPolling() {
        if (!this.polling) return;

        this.polling = false;
        if (this.pollInterval) {
            clearInterval(this.pollInterval);
            this.pollInterval = null;
        }

        logger.info('PPPoE polling stopped');
    }

    // Mark offline users
    async markOfflineUsers() {
        try {
            await db.query(`
                UPDATE pppoe_users 
                SET status = 'offline' 
                WHERE status = 'active' 
                AND last_seen < DATE_SUB(NOW(), INTERVAL 30 SECOND)
            `);
        } catch (error) {
            logger.warn('Failed to mark offline users:', error.message);
        }
    }
}

// Export singleton
const manager = new PPPoEManager();
module.exports = manager;
