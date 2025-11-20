/**
 * PPPoE Login History API
 * API untuk melihat history login/logout user
 */

const express = require('express');
const router = express.Router();
const db = require('../../config/database');
const logger = require('../utils/logger');

/**
 * GET /api/pppoe/login-history
 * Get login/logout history with filters
 */
router.get('/', async (req, res) => {
    try {
        const { username, router, event_type, limit = 100, offset = 0 } = req.query;

        let query = 'SELECT * FROM pppoe_login_history WHERE 1=1';
        const params = [];

        if (username) {
            query += ' AND username = ?';
            params.push(username);
        }

        if (router) {
            query += ' AND router = ?';
            params.push(router);
        }

        if (event_type) {
            query += ' AND event_type = ?';
            params.push(event_type);
        }

        query += ' ORDER BY event_time DESC LIMIT ? OFFSET ?';
        params.push(parseInt(limit), parseInt(offset));

        const [rows] = await db.query(query, params);

        // Get total count
        let countQuery = 'SELECT COUNT(*) as total FROM pppoe_login_history WHERE 1=1';
        const countParams = [];

        if (username) {
            countQuery += ' AND username = ?';
            countParams.push(username);
        }

        if (router) {
            countQuery += ' AND router = ?';
            countParams.push(router);
        }

        if (event_type) {
            countQuery += ' AND event_type = ?';
            countParams.push(event_type);
        }

        const [countResult] = await db.query(countQuery, countParams);

        res.json({
            success: true,
            data: rows,
            total: countResult[0].total,
            limit: parseInt(limit),
            offset: parseInt(offset)
        });

    } catch (error) {
        logger.error('Get login history error:', error.message);
        res.status(500).json({ success: false, error: error.message });
    }
});

/**
 * GET /api/pppoe/login-history/stats
 * Get login/logout statistics
 */
router.get('/stats', async (req, res) => {
    try {
        const { period = 'today' } = req.query;

        let dateFilter = '';
        switch (period) {
            case 'today':
                dateFilter = 'DATE(event_time) = CURDATE()';
                break;
            case 'yesterday':
                dateFilter = 'DATE(event_time) = DATE_SUB(CURDATE(), INTERVAL 1 DAY)';
                break;
            case 'week':
                dateFilter = 'event_time >= DATE_SUB(NOW(), INTERVAL 7 DAY)';
                break;
            case 'month':
                dateFilter = 'event_time >= DATE_SUB(NOW(), INTERVAL 30 DAY)';
                break;
            default:
                dateFilter = '1=1';
        }

        // Total logins and logouts
        const [totals] = await db.query(`
            SELECT 
                event_type,
                COUNT(*) as count
            FROM pppoe_login_history
            WHERE ${dateFilter}
            GROUP BY event_type
        `);

        // Logins per hour (last 24 hours)
        const [hourly] = await db.query(`
            SELECT 
                HOUR(event_time) as hour,
                event_type,
                COUNT(*) as count
            FROM pppoe_login_history
            WHERE event_time >= DATE_SUB(NOW(), INTERVAL 24 HOUR)
            GROUP BY HOUR(event_time), event_type
            ORDER BY hour
        `);

        // Top active users
        const [topUsers] = await db.query(`
            SELECT 
                username,
                COUNT(*) as login_count
            FROM pppoe_login_history
            WHERE event_type = 'login' AND ${dateFilter}
            GROUP BY username
            ORDER BY login_count DESC
            LIMIT 10
        `);

        // Recent events
        const [recent] = await db.query(`
            SELECT *
            FROM pppoe_login_history
            WHERE ${dateFilter}
            ORDER BY event_time DESC
            LIMIT 20
        `);

        res.json({
            success: true,
            period,
            totals: {
                logins: totals.find(t => t.event_type === 'login')?.count || 0,
                logouts: totals.find(t => t.event_type === 'logout')?.count || 0
            },
            hourly,
            topUsers,
            recent
        });

    } catch (error) {
        logger.error('Get login stats error:', error.message);
        res.status(500).json({ success: false, error: error.message });
    }
});

/**
 * GET /api/pppoe/login-history/user/:username
 * Get login history for specific user
 */
router.get('/user/:username', async (req, res) => {
    try {
        const { username } = req.params;
        const { limit = 50 } = req.query;

        const [rows] = await db.query(`
            SELECT *
            FROM pppoe_login_history
            WHERE username = ?
            ORDER BY event_time DESC
            LIMIT ?
        `, [username, parseInt(limit)]);

        // Calculate statistics
        const [stats] = await db.query(`
            SELECT 
                COUNT(CASE WHEN event_type = 'login' THEN 1 END) as total_logins,
                COUNT(CASE WHEN event_type = 'logout' THEN 1 END) as total_logouts,
                MIN(event_time) as first_seen,
                MAX(event_time) as last_seen
            FROM pppoe_login_history
            WHERE username = ?
        `, [username]);

        res.json({
            success: true,
            username,
            history: rows,
            stats: stats[0]
        });

    } catch (error) {
        logger.error('Get user login history error:', error.message);
        res.status(500).json({ success: false, error: error.message });
    }
});

/**
 * GET /api/pppoe/login-history/online-now
 * Get currently online users
 */
router.get('/online-now', async (req, res) => {
    try {
        // Get users who logged in but haven't logged out yet
        const [rows] = await db.query(`
            SELECT 
                h1.username,
                h1.router,
                h1.ip_addr,
                h1.mac_addr,
                h1.event_time as login_time,
                TIMESTAMPDIFF(SECOND, h1.event_time, NOW()) as online_duration
            FROM pppoe_login_history h1
            WHERE h1.event_type = 'login'
            AND NOT EXISTS (
                SELECT 1 
                FROM pppoe_login_history h2 
                WHERE h2.username = h1.username 
                AND h2.event_type = 'logout' 
                AND h2.event_time > h1.event_time
            )
            ORDER BY h1.event_time DESC
        `);

        res.json({
            success: true,
            count: rows.length,
            users: rows
        });

    } catch (error) {
        logger.error('Get online users error:', error.message);
        res.status(500).json({ success: false, error: error.message });
    }
});

/**
 * DELETE /api/pppoe/login-history/cleanup
 * Cleanup old login history (older than X days)
 */
router.delete('/cleanup', async (req, res) => {
    try {
        const { days = 90 } = req.query;

        const [result] = await db.query(`
            DELETE FROM pppoe_login_history
            WHERE event_time < DATE_SUB(NOW(), INTERVAL ? DAY)
        `, [parseInt(days)]);

        logger.info(`Cleaned up ${result.affectedRows} old login history records (older than ${days} days)`);

        res.json({
            success: true,
            deleted: result.affectedRows,
            message: `Deleted records older than ${days} days`
        });

    } catch (error) {
        logger.error('Cleanup login history error:', error.message);
        res.status(500).json({ success: false, error: error.message });
    }
});

module.exports = router;
