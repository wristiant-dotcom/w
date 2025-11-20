// PPPoE Events Generator
const db = require('../../config/database');
const logger = require('../utils/logger');

class PPPoEEvents {
    // Log PPPoE event
    static async logEvent(type, username, data = {}) {
        try {
            await db.query(`
                INSERT INTO logs (source, type, message, data)
                VALUES ('pppoe', ?, ?, ?)
            `, [
                type,
                `PPPoE ${type}: ${username}`,
                JSON.stringify({ username, ...data, timestamp: new Date() })
            ]);
        } catch (error) {
            logger.error(`Failed to log PPPoE event:`, error.message);
        }
    }

    // PPPoE connected event
    static async connected(username, ip, mac, router) {
        await this.logEvent('connected', username, { ip, mac, router });
        logger.info(`PPPoE connected: ${username} (${ip})`);
    }

    // PPPoE disconnected event
    static async disconnected(username, reason, router) {
        await this.logEvent('disconnected', username, { reason, router });
        
        // Store in disconnect events table
        try {
            await db.query(`
                INSERT INTO pppoe_disconnect_events (username, router, reason, data)
                VALUES (?, ?, ?, ?)
            `, [
                username,
                router,
                reason || 'Unknown',
                JSON.stringify({ timestamp: new Date() })
            ]);
        } catch (error) {
            logger.error(`Failed to store disconnect event:`, error.message);
        }
        
        logger.info(`PPPoE disconnected: ${username}, reason: ${reason}`);
    }

    // Quota warning event
    static async quotaWarning(username, usage, limit) {
        await this.logEvent('quota_warning', username, { usage, limit });
        logger.warn(`PPPoE quota warning: ${username}, usage: ${usage}/${limit}`);
    }

    // Quota exceeded event
    static async quotaExceeded(username, usage, limit) {
        await this.logEvent('quota_exceeded', username, { usage, limit });
        logger.warn(`PPPoE quota exceeded: ${username}, usage: ${usage}/${limit}`);
    }

    // User suspended event
    static async suspended(username, reason) {
        await this.logEvent('suspended', username, { reason });
        logger.info(`PPPoE suspended: ${username}, reason: ${reason}`);
    }

    // User unsuspended event
    static async unsuspended(username) {
        await this.logEvent('unsuspended', username);
        logger.info(`PPPoE unsuspended: ${username}`);
    }

    // Get recent disconnect events
    static async getRecentDisconnects(limit = 50) {
        try {
            const [events] = await db.query(`
                SELECT * FROM pppoe_disconnect_events
                ORDER BY timestamp DESC
                LIMIT ?
            `, [limit]);
            
            return events;
        } catch (error) {
            logger.error('Failed to get disconnect events:', error.message);
            return [];
        }
    }
}

module.exports = PPPoEEvents;
