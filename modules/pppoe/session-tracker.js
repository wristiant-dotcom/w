// PPPoE Session Tracker - Real-Time Session Management
// Tracks active sessions, bandwidth usage, quota limits
const db = require('../../config/database');
const logger = require('../utils/logger');
const EventEmitter = require('events');

class SessionTracker extends EventEmitter {
    constructor() {
        super();
        this.activeSessions = new Map(); // username -> session data
        this.quotaChecks = new Map(); // username -> last check time
        this.quotaCheckInterval = 60000; // Check quota every 60 seconds
        this.quotaTimer = null;
    }

    /**
     * Start tracking a session
     */
    async startSession(sessionData) {
        try {
            const { username, ip, mac, session_id, router, interface: iface } = sessionData;
            
            logger.info(`📊 Starting session tracking for ${username}`);

            // Get user package and quota info
            const [users] = await db.query(`
                SELECT p.*, q.rx_limit, q.tx_limit, q.active as quota_active
                FROM pppoe_users p
                LEFT JOIN pppoe_quota q ON p.username = q.username
                WHERE p.username = ?
            `, [username]);

            if (users.length === 0) {
                logger.warn(`User ${username} not found in database`);
                return;
            }

            const user = users[0];

            // Create session object
            const session = {
                username,
                ip,
                mac,
                session_id,
                router,
                interface: iface,
                package: user.package,
                start_time: new Date(),
                last_update: new Date(),
                rx_bytes: 0,
                tx_bytes: 0,
                rx_limit: user.rx_limit || null,
                tx_limit: user.tx_limit || null,
                quota_active: user.quota_active || 0,
                quota_warning_sent: false,
                quota_exceeded: false
            };

            this.activeSessions.set(username, session);

            // Insert session record
            await db.query(`
                INSERT INTO pppoe_sessions 
                (username, ip, mac, session_id, router, interface, start_time, status)
                VALUES (?, ?, ?, ?, ?, ?, NOW(), 'active')
            `, [username, ip, mac, session_id, router, iface]);

            // Emit event
            this.emit('session_started', session);

            logger.info(`✅ Session tracking started for ${username}`);

        } catch (error) {
            logger.error('Failed to start session tracking:', error.message);
        }
    }

    /**
     * Update session bandwidth
     */
    async updateSession(username, rxBytes, txBytes, uptime) {
        try {
            const session = this.activeSessions.get(username);
            
            if (!session) {
                logger.debug(`Session not found for ${username}, creating...`);
                // Session might have been lost, try to recover
                return;
            }

            // Update session data
            session.rx_bytes = rxBytes;
            session.tx_bytes = txBytes;
            session.uptime = uptime;
            session.last_update = new Date();

            // Calculate bandwidth (bytes/sec)
            const timeDiff = (session.last_update - session.start_time) / 1000;
            session.rx_rate = timeDiff > 0 ? Math.floor(rxBytes / timeDiff) : 0;
            session.tx_rate = timeDiff > 0 ? Math.floor(txBytes / timeDiff) : 0;

            this.activeSessions.set(username, session);

            // Update database
            await db.query(`
                UPDATE pppoe_users 
                SET total_rx = ?, total_tx = ?, last_uptime = ?, last_seen = NOW()
                WHERE username = ?
            `, [rxBytes, txBytes, uptime, username]);

            // Check quota if enabled
            if (session.quota_active) {
                await this.checkQuota(username, session);
            }

            // Emit update event
            this.emit('session_updated', session);

        } catch (error) {
            logger.error(`Failed to update session for ${username}:`, error.message);
        }
    }

    /**
     * End session tracking
     */
    async endSession(username, reason = 'user-request') {
        try {
            const session = this.activeSessions.get(username);
            
            if (!session) {
                logger.debug(`No active session found for ${username}`);
                return;
            }

            logger.info(`📊 Ending session tracking for ${username}`);

            // Calculate session duration
            const duration = Math.floor((new Date() - session.start_time) / 1000);

            // Update session record
            await db.query(`
                UPDATE pppoe_sessions 
                SET 
                    end_time = NOW(),
                    duration = ?,
                    rx_bytes = ?,
                    tx_bytes = ?,
                    status = 'ended',
                    disconnect_reason = ?
                WHERE username = ? AND status = 'active'
            `, [duration, session.rx_bytes, session.tx_bytes, reason, username]);

            // Update usage statistics
            await this.updateUsageStats(username, session.rx_bytes, session.tx_bytes);

            // Remove from active sessions
            this.activeSessions.delete(username);
            this.quotaChecks.delete(username);

            // Emit event
            this.emit('session_ended', {
                username,
                duration,
                rx_bytes: session.rx_bytes,
                tx_bytes: session.tx_bytes,
                reason
            });

            logger.info(`✅ Session ended for ${username}, duration: ${duration}s`);

        } catch (error) {
            logger.error(`Failed to end session for ${username}:`, error.message);
        }
    }

    /**
     * Check quota limits
     */
    async checkQuota(username, session) {
        try {
            // Throttle quota checks
            const lastCheck = this.quotaChecks.get(username);
            const now = Date.now();
            
            if (lastCheck && (now - lastCheck) < this.quotaCheckInterval) {
                return;
            }

            this.quotaChecks.set(username, now);

            const { rx_bytes, tx_bytes, rx_limit, tx_limit } = session;
            const total_bytes = rx_bytes + tx_bytes;
            const total_limit = (rx_limit || 0) + (tx_limit || 0);

            if (total_limit === 0) return;

            const usage_percent = (total_bytes / total_limit) * 100;

            // Check for quota warning (80%)
            if (usage_percent >= 80 && usage_percent < 100 && !session.quota_warning_sent) {
                logger.warn(`⚠️ Quota warning for ${username}: ${usage_percent.toFixed(1)}%`);
                
                session.quota_warning_sent = true;
                this.activeSessions.set(username, session);

                // Send notification
                await this.sendQuotaNotification(username, 'warning', usage_percent);

                // Emit event
                this.emit('quota_warning', {
                    username,
                    usage_percent,
                    rx_bytes,
                    tx_bytes,
                    total_limit
                });
            }

            // Check for quota exceeded (100%)
            if (usage_percent >= 100 && !session.quota_exceeded) {
                logger.error(`🚫 Quota exceeded for ${username}: ${usage_percent.toFixed(1)}%`);
                
                session.quota_exceeded = true;
                this.activeSessions.set(username, session);

                // Send notification
                await this.sendQuotaNotification(username, 'exceeded', usage_percent);

                // Emit event
                this.emit('quota_exceeded', {
                    username,
                    usage_percent,
                    rx_bytes,
                    tx_bytes,
                    total_limit
                });

                // Auto-suspend if configured
                const [settings] = await db.query(
                    'SELECT value FROM settings WHERE `key` = "auto_suspend_quota"'
                );

                if (settings.length > 0 && settings[0].value === 'true') {
                    logger.info(`Auto-suspending ${username} for quota exceeded`);
                    const pppoeManager = require('./manager');
                    await pppoeManager.suspendUser(username, 'Quota exceeded');
                }
            }

        } catch (error) {
            logger.error(`Failed to check quota for ${username}:`, error.message);
        }
    }

    /**
     * Send quota notification
     */
    async sendQuotaNotification(username, type, usage_percent) {
        try {
            // Get user phone
            const [users] = await db.query(
                'SELECT phone FROM users WHERE username = ?',
                [username]
            );

            if (users.length === 0 || !users[0].phone) {
                return;
            }

            const phone = users[0].phone;
            let message;

            if (type === 'warning') {
                message = `⚠️ *Peringatan Kuota*\n\n` +
                         `Username: ${username}\n` +
                         `Penggunaan: ${usage_percent.toFixed(1)}%\n` +
                         `Kuota Anda hampir habis!\n\n` +
                         `Silakan hubungi admin untuk top-up.`;
            } else {
                message = `🚫 *Kuota Habis*\n\n` +
                         `Username: ${username}\n` +
                         `Penggunaan: ${usage_percent.toFixed(1)}%\n` +
                         `Kuota Anda telah habis!\n\n` +
                         `Koneksi akan dibatasi. Silakan hubungi admin.`;
            }

            const waBot = require('../whatsapp/bot');
            if (waBot && waBot.ready) {
                await waBot.sendMessage(phone, message);
                logger.info(`📱 Quota notification sent to ${phone}`);
            }

        } catch (error) {
            logger.warn('Failed to send quota notification:', error.message);
        }
    }

    /**
     * Update usage statistics
     */
    async updateUsageStats(username, rx_bytes, tx_bytes) {
        try {
            const now = new Date();
            const today = now.toISOString().split('T')[0];
            const month = `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, '0')}`;

            // Get current usage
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
            daily[today].rx += rx_bytes;
            daily[today].tx += tx_bytes;

            // Update monthly
            if (!monthly[month]) {
                monthly[month] = { rx: 0, tx: 0 };
            }
            monthly[month].rx += rx_bytes;
            monthly[month].tx += tx_bytes;

            // Keep only last 30 days
            const dates = Object.keys(daily).sort();
            if (dates.length > 30) {
                dates.slice(0, dates.length - 30).forEach(d => delete daily[d]);
            }

            // Update database
            await db.query(`
                UPDATE pppoe_users 
                SET daily_usage = ?, monthly_usage = ?
                WHERE username = ?
            `, [JSON.stringify(daily), JSON.stringify(monthly), username]);

        } catch (error) {
            logger.error(`Failed to update usage stats for ${username}:`, error.message);
        }
    }

    /**
     * Get active sessions
     */
    getActiveSessions() {
        return Array.from(this.activeSessions.values());
    }

    /**
     * Get session by username
     */
    getSession(username) {
        return this.activeSessions.get(username);
    }

    /**
     * Get session count
     */
    getSessionCount() {
        return this.activeSessions.size;
    }

    /**
     * Start periodic quota checks
     */
    startQuotaMonitoring() {
        if (this.quotaTimer) return;

        logger.info('Starting quota monitoring...');

        this.quotaTimer = setInterval(() => {
            for (const [username, session] of this.activeSessions) {
                if (session.quota_active) {
                    this.checkQuota(username, session);
                }
            }
        }, this.quotaCheckInterval);
    }

    /**
     * Stop quota monitoring
     */
    stopQuotaMonitoring() {
        if (this.quotaTimer) {
            clearInterval(this.quotaTimer);
            this.quotaTimer = null;
            logger.info('Quota monitoring stopped');
        }
    }

    /**
     * Get statistics
     */
    getStats() {
        const sessions = this.getActiveSessions();
        
        return {
            active_sessions: sessions.length,
            total_rx: sessions.reduce((sum, s) => sum + s.rx_bytes, 0),
            total_tx: sessions.reduce((sum, s) => sum + s.tx_bytes, 0),
            quota_warnings: sessions.filter(s => s.quota_warning_sent).length,
            quota_exceeded: sessions.filter(s => s.quota_exceeded).length
        };
    }
}

// Export singleton
const tracker = new SessionTracker();
module.exports = tracker;
