// PPPoE Real-Time Event Listener
// Receives webhook from Mikrotik when user login/logout
const express = require('express');
const router = express.Router();
const db = require('../../config/database');
const logger = require('../utils/logger');
const EventEmitter = require('events');
const sessionTracker = require('./session-tracker');

class PPPoERealtimeListener extends EventEmitter {
    constructor() {
        super();
        this.stats = {
            totalEvents: 0,
            loginEvents: 0,
            logoutEvents: 0,
            lastEvent: null
        };
    }

    /**
     * Handle PPPoE Login Event
     * @param {Object} data - Login event data from Mikrotik
     */
    async handleLogin(data) {
        try {
            logger.info(`🟢 PPPoE LOGIN: ${data.username} from ${data.router}`);
            
            const eventData = {
                username: data.username,
                ip: data.ip || null,
                mac: data.mac || null,
                session_id: data.session_id || null,
                router: data.router,
                interface: data.interface || null,
                uptime: '0s',
                status: 'active',
                login_time: new Date()
            };

            // Update database
            await db.query(`
                UPDATE pppoe_users 
                SET 
                    status = 'active',
                    ip_addr = ?,
                    mac_addr = ?,
                    interface = ?,
                    last_seen = NOW(),
                    last_uptime = '0s'
                WHERE username = ? AND router = ?
            `, [eventData.ip, eventData.mac, eventData.interface, eventData.username, eventData.router]);

            // Log event
            await db.query(`
                INSERT INTO logs (source, type, message, data)
                VALUES ('pppoe', 'login', ?, ?)
            `, [
                `User ${eventData.username} logged in`,
                JSON.stringify(eventData)
            ]);

            // Update stats
            this.stats.totalEvents++;
            this.stats.loginEvents++;
            this.stats.lastEvent = new Date();

            // Start session tracking
            await sessionTracker.startSession({
                username: eventData.username,
                ip: eventData.ip,
                mac: eventData.mac,
                session_id: eventData.session_id,
                router: eventData.router,
                interface: eventData.interface
            });

            // Emit event for WebSocket broadcast
            this.emit('login', eventData);

            // Send WhatsApp notification if enabled
            await this.sendNotification('login', eventData);

            logger.info(`✅ Login event processed for ${eventData.username}`);
            
            return { success: true, event: 'login', data: eventData };

        } catch (error) {
            logger.error('Failed to handle login event:', error.message);
            throw error;
        }
    }

    /**
     * Handle PPPoE Logout Event
     * @param {Object} data - Logout event data from Mikrotik
     */
    async handleLogout(data) {
        try {
            logger.info(`🔴 PPPoE LOGOUT: ${data.username} from ${data.router}`);
            
            const eventData = {
                username: data.username,
                router: data.router,
                reason: data.reason || 'user-request',
                uptime: data.uptime || null,
                logout_time: new Date()
            };

            // Update database
            await db.query(`
                UPDATE pppoe_users 
                SET 
                    status = 'offline',
                    ip_addr = NULL,
                    mac_addr = NULL,
                    last_uptime = ?
                WHERE username = ? AND router = ?
            `, [eventData.uptime, eventData.username, eventData.router]);

            // Log disconnect event
            await db.query(`
                INSERT INTO pppoe_disconnect_events (username, router, reason, data)
                VALUES (?, ?, ?, ?)
            `, [
                eventData.username,
                eventData.router,
                eventData.reason,
                JSON.stringify(eventData)
            ]);

            // Log event
            await db.query(`
                INSERT INTO logs (source, type, message, data)
                VALUES ('pppoe', 'logout', ?, ?)
            `, [
                `User ${eventData.username} logged out`,
                JSON.stringify(eventData)
            ]);

            // Update stats
            this.stats.totalEvents++;
            this.stats.logoutEvents++;
            this.stats.lastEvent = new Date();

            // End session tracking
            await sessionTracker.endSession(eventData.username, eventData.reason);

            // Emit event for WebSocket broadcast
            this.emit('logout', eventData);

            // Send WhatsApp notification if enabled
            await this.sendNotification('logout', eventData);

            logger.info(`✅ Logout event processed for ${eventData.username}`);
            
            return { success: true, event: 'logout', data: eventData };

        } catch (error) {
            logger.error('Failed to handle logout event:', error.message);
            throw error;
        }
    }

    /**
     * Send notification via WhatsApp
     * @param {string} type - Event type (login/logout)
     * @param {Object} data - Event data
     */
    async sendNotification(type, data) {
        try {
            const waBot = require('../whatsapp/bot');
            
            if (!waBot || !waBot.ready) {
                logger.debug('WhatsApp bot not ready, skipping notification');
                return;
            }

            // Get user phone number
            const [users] = await db.query(
                'SELECT phone FROM users WHERE username = ?',
                [data.username]
            );

            if (users.length === 0 || !users[0].phone) {
                logger.debug(`No phone number for ${data.username}`);
                return;
            }

            const phone = users[0].phone;
            let message;

            if (type === 'login') {
                message = `🟢 *Login Berhasil*\n\n` +
                         `Username: ${data.username}\n` +
                         `IP: ${data.ip || 'N/A'}\n` +
                         `Router: ${data.router}\n` +
                         `Waktu: ${new Date().toLocaleString('id-ID')}`;
            } else {
                message = `🔴 *Logout*\n\n` +
                         `Username: ${data.username}\n` +
                         `Router: ${data.router}\n` +
                         `Uptime: ${data.uptime || 'N/A'}\n` +
                         `Waktu: ${new Date().toLocaleString('id-ID')}`;
            }

            await waBot.sendMessage(phone, message);
            logger.info(`📱 Notification sent to ${phone}`);

        } catch (error) {
            logger.warn('Failed to send notification:', error.message);
        }
    }

    /**
     * Get listener statistics
     */
    getStats() {
        return {
            ...this.stats,
            uptime: process.uptime(),
            status: 'running'
        };
    }
}

// Create singleton instance
const listener = new PPPoERealtimeListener();

// Export router for webhook endpoints
const webhookRouter = express.Router();

/**
 * POST /webhook/pppoe/login
 * Receives login event from Mikrotik
 */
webhookRouter.post('/login', async (req, res) => {
    try {
        const { username, ip, mac, session_id, router, interface: iface, secret } = req.body;

        // Validate secret token
        const expectedSecret = process.env.WEBHOOK_SECRET || 'smartnet-secret-2025';
        if (secret !== expectedSecret) {
            logger.warn(`Invalid webhook secret from ${req.ip}`);
            return res.status(401).json({ success: false, error: 'Invalid secret' });
        }

        // Validate required fields
        if (!username || !router) {
            return res.status(400).json({ success: false, error: 'Missing required fields' });
        }

        // Process login event
        const result = await listener.handleLogin({
            username,
            ip,
            mac,
            session_id,
            router,
            interface: iface
        });

        res.json(result);

    } catch (error) {
        logger.error('Webhook login error:', error.message);
        res.status(500).json({ success: false, error: error.message });
    }
});

/**
 * POST /webhook/pppoe/logout
 * Receives logout event from Mikrotik
 */
webhookRouter.post('/logout', async (req, res) => {
    try {
        const { username, router, reason, uptime, secret } = req.body;

        // Validate secret token
        const expectedSecret = process.env.WEBHOOK_SECRET || 'smartnet-secret-2025';
        if (secret !== expectedSecret) {
            logger.warn(`Invalid webhook secret from ${req.ip}`);
            return res.status(401).json({ success: false, error: 'Invalid secret' });
        }

        // Validate required fields
        if (!username || !router) {
            return res.status(400).json({ success: false, error: 'Missing required fields' });
        }

        // Process logout event
        const result = await listener.handleLogout({
            username,
            router,
            reason,
            uptime
        });

        res.json(result);

    } catch (error) {
        logger.error('Webhook logout error:', error.message);
        res.status(500).json({ success: false, error: error.message });
    }
});

/**
 * GET /webhook/pppoe/stats
 * Get listener statistics
 */
webhookRouter.get('/stats', (req, res) => {
    res.json({
        success: true,
        data: listener.getStats()
    });
});

/**
 * POST /webhook/pppoe/update
 * Update session bandwidth (called periodically from Mikrotik)
 */
webhookRouter.post('/update', async (req, res) => {
    try {
        const { username, rx_bytes, tx_bytes, uptime, secret } = req.body;

        // Validate secret
        const expectedSecret = process.env.WEBHOOK_SECRET || 'smartnet-secret-2025';
        if (secret !== expectedSecret) {
            return res.status(401).json({ success: false, error: 'Invalid secret' });
        }

        if (!username) {
            return res.status(400).json({ success: false, error: 'Missing username' });
        }

        // Update session
        await sessionTracker.updateSession(
            username,
            parseInt(rx_bytes) || 0,
            parseInt(tx_bytes) || 0,
            uptime || '0s'
        );

        res.json({ success: true, username });

    } catch (error) {
        logger.error('Webhook update error:', error.message);
        res.status(500).json({ success: false, error: error.message });
    }
});

/**
 * GET /webhook/pppoe/sessions
 * Get active sessions
 */
webhookRouter.get('/sessions', (req, res) => {
    const sessions = sessionTracker.getActiveSessions();
    res.json({
        success: true,
        count: sessions.length,
        sessions
    });
});

/**
 * GET /webhook/pppoe/health
 * Health check endpoint
 */
webhookRouter.get('/health', (req, res) => {
    res.json({
        success: true,
        status: 'healthy',
        timestamp: new Date().toISOString(),
        sessions: sessionTracker.getSessionCount(),
        stats: sessionTracker.getStats()
    });
});

module.exports = {
    listener,
    webhookRouter,
    sessionTracker
};
