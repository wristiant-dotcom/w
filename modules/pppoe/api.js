// PPPoE API Routes
const express = require('express');
const router = express.Router();
const pppoeManager = require('./manager');
const PPPoEEvents = require('./events');
const db = require('../../config/database');
const Auth = require('../utils/auth');
const logger = require('../utils/logger');

// Middleware: Admin only
const adminOnly = Auth.middleware('admin');

// GET /api/pppoe/users - Get PPPoE users list (from database - Mikrotik real-time DISABLED)
router.get('/users', adminOnly, async (req, res) => {
    try {
        const { router, status, search, limit = 100 } = req.query;
        
        // Get from database instead of Mikrotik (real-time disabled)
        const filters = {
            router,
            status,
            search,
            limit: parseInt(limit)
        };

        const users = await pppoeManager.getPPPoEList(filters);
        res.json({ 
            success: true, 
            data: users,
            source: 'database',
            note: 'Real-time from Mikrotik is disabled. Enable in modules/pppoe/api.js'
        });
    } catch (error) {
        logger.error('Failed to get PPPoE users:', error.message);
        res.status(500).json({ success: false, error: error.message });
    }
});

// GET /api/pppoe/user/:username - Get user details
router.get('/user/:username', adminOnly, async (req, res) => {
    try {
        const { username } = req.params;
        
        const [users] = await db.query(
            'SELECT * FROM pppoe_users WHERE username = ?',
            [username]
        );

        if (users.length === 0) {
            return res.status(404).json({ success: false, error: 'User not found' });
        }

        res.json({ success: true, data: users[0] });
    } catch (error) {
        logger.error(`Failed to get user ${req.params.username}:`, error.message);
        res.status(500).json({ success: false, error: error.message });
    }
});

// GET /api/pppoe/sessions - Get active sessions (from database - Mikrotik real-time DISABLED)
router.get('/sessions', adminOnly, async (req, res) => {
    try {
        const { router } = req.query;
        
        // Get from database instead of Mikrotik (real-time disabled)
        let query = 'SELECT * FROM pppoe_users WHERE status = "active"';
        const params = [];

        if (router) {
            query += ' AND router = ?';
            params.push(router);
        }

        query += ' ORDER BY last_seen DESC';

        const [sessions] = await db.query(query, params);
        res.json({ 
            success: true, 
            data: sessions,
            source: 'database',
            note: 'Real-time from Mikrotik is disabled. Enable in modules/pppoe/api.js'
        });
    } catch (error) {
        logger.error('Failed to get sessions:', error.message);
        res.status(500).json({ success: false, error: error.message });
    }
});

// GET /api/pppoe/session/:username - Get single session realtime
router.get('/session/:username', adminOnly, async (req, res) => {
    try {
        const { username } = req.params;
        
        const [sessions] = await db.query(
            'SELECT * FROM pppoe_users WHERE username = ? AND status = "active"',
            [username]
        );

        if (sessions.length === 0) {
            return res.status(404).json({ success: false, error: 'Session not found' });
        }

        res.json({ success: true, data: sessions[0] });
    } catch (error) {
        logger.error(`Failed to get session ${req.params.username}:`, error.message);
        res.status(500).json({ success: false, error: error.message });
    }
});

// POST /api/pppoe/sync/:router - Sync PPPoE users from router
router.post('/sync/:router', adminOnly, async (req, res) => {
    try {
        const { router } = req.params;
        
        // Start sync asynchronously
        pppoeManager.syncPPPoEUsers(router).catch(err => {
            logger.error(`Async sync failed for ${router}:`, err.message);
        });
        
        res.json({ success: true, message: 'Sync started', router });
    } catch (error) {
        logger.error(`Failed to start sync for ${req.params.router}:`, error.message);
        res.status(500).json({ success: false, error: error.message });
    }
});

// POST /api/pppoe/suspend/:username - Suspend user
router.post('/suspend/:username', adminOnly, async (req, res) => {
    try {
        const { username } = req.params;
        const { reason = 'Manual suspension' } = req.body;
        
        const result = await pppoeManager.suspendUser(username, reason);
        await PPPoEEvents.suspended(username, reason);
        
        res.json(result);
    } catch (error) {
        logger.error(`Failed to suspend ${req.params.username}:`, error.message);
        res.status(500).json({ success: false, error: error.message });
    }
});

// POST /api/pppoe/unsuspend/:username - Unsuspend user
router.post('/unsuspend/:username', adminOnly, async (req, res) => {
    try {
        const { username } = req.params;
        
        const result = await pppoeManager.unsuspendUser(username);
        await PPPoEEvents.unsuspended(username);
        
        res.json(result);
    } catch (error) {
        logger.error(`Failed to unsuspend ${req.params.username}:`, error.message);
        res.status(500).json({ success: false, error: error.message });
    }
});

// POST /api/pppoe/quota/:username - Set quota/limit
router.post('/quota/:username', adminOnly, async (req, res) => {
    try {
        const { username } = req.params;
        const { rx_limit, tx_limit } = req.body;
        
        if (!rx_limit || !tx_limit) {
            return res.status(400).json({ 
                success: false, 
                error: 'rx_limit and tx_limit required' 
            });
        }
        
        const result = await pppoeManager.setQuota(
            username,
            parseInt(rx_limit),
            parseInt(tx_limit)
        );
        
        res.json(result);
    } catch (error) {
        logger.error(`Failed to set quota for ${req.params.username}:`, error.message);
        res.status(500).json({ success: false, error: error.message });
    }
});

// GET /api/pppoe/usage/:username - Get usage data
router.get('/usage/:username', adminOnly, async (req, res) => {
    try {
        const { username } = req.params;
        const { period = 'monthly' } = req.query;
        
        const usage = await pppoeManager.getUserUsage(username, period);
        
        if (!usage) {
            return res.status(404).json({ success: false, error: 'User not found' });
        }
        
        res.json({ success: true, data: usage });
    } catch (error) {
        logger.error(`Failed to get usage for ${req.params.username}:`, error.message);
        res.status(500).json({ success: false, error: error.message });
    }
});

// GET /api/pppoe/mapping/:username - Get ONT/ONU mapping
router.get('/mapping/:username', adminOnly, async (req, res) => {
    try {
        const { username } = req.params;
        
        const [users] = await db.query(`
            SELECT 
                p.*,
                o.sn as ont_sn,
                o.signal as ont_signal,
                o.status as ont_status,
                o.olt_name,
                o.pon_id,
                o.odp,
                o.odc
            FROM pppoe_users p
            LEFT JOIN onu_list o ON p.ont_sn = o.sn
            WHERE p.username = ?
        `, [username]);

        if (users.length === 0) {
            return res.status(404).json({ success: false, error: 'User not found' });
        }

        res.json({ success: true, data: users[0] });
    } catch (error) {
        logger.error(`Failed to get mapping for ${req.params.username}:`, error.message);
        res.status(500).json({ success: false, error: error.message });
    }
});

// POST /api/pppoe/map - Map ONT to PPPoE user
router.post('/map', adminOnly, async (req, res) => {
    try {
        const { username, sn } = req.body;
        
        if (!username || !sn) {
            return res.status(400).json({ 
                success: false, 
                error: 'username and sn required' 
            });
        }
        
        const result = await pppoeManager.mapOntToPPPoE(sn, username);
        res.json(result);
    } catch (error) {
        logger.error('Failed to map ONT to PPPoE:', error.message);
        res.status(500).json({ success: false, error: error.message });
    }
});

// GET /api/pppoe/recent-disconnects - Get recent disconnect events
router.get('/recent-disconnects', adminOnly, async (req, res) => {
    try {
        const { limit = 50 } = req.query;
        const events = await PPPoEEvents.getRecentDisconnects(parseInt(limit));
        res.json({ success: true, data: events });
    } catch (error) {
        logger.error('Failed to get disconnect events:', error.message);
        res.status(500).json({ success: false, error: error.message });
    }
});

// GET /api/pppoe/stats - Get PPPoE statistics (from database - Mikrotik real-time DISABLED)
router.get('/stats', adminOnly, async (req, res) => {
    try {
        // Get from database instead of Mikrotik (real-time disabled)
        const [stats] = await db.query(`
            SELECT 
                COUNT(*) as total,
                SUM(CASE WHEN status = 'active' THEN 1 ELSE 0 END) as active,
                SUM(CASE WHEN status = 'offline' THEN 1 ELSE 0 END) as offline,
                SUM(CASE WHEN status = 'suspended' THEN 1 ELSE 0 END) as suspended
            FROM pppoe_users
        `);
        
        res.json({ 
            success: true, 
            data: stats[0],
            source: 'database',
            note: 'Real-time from Mikrotik is disabled. Enable in modules/pppoe/api.js'
        });
    } catch (error) {
        logger.error('Failed to get PPPoE stats:', error.message);
        res.status(500).json({ success: false, error: error.message });
    }
});

// GET /api/pppoe/realtime/:router - Get real-time data from specific router
router.get('/realtime/:router', adminOnly, async (req, res) => {
    try {
        const { router } = req.params;
        
        logger.info(`Getting real-time data from ${router}...`);
        
        const MikrotikRouter = require('../mikrotik/router');
        
        // Get PPPoE secrets
        const secrets = await MikrotikRouter.getPPPoESecrets(router);
        
        // Get active sessions
        const activeSessions = await MikrotikRouter.getActivePPPoE(router);
        
        // Combine data
        const users = secrets.map(secret => {
            const session = activeSessions.find(s => s.name === secret.name);
            
            return {
                username: secret.name,
                password: secret.password,
                profile: secret.profile,
                disabled: secret.disabled === 'true',
                status: session ? 'active' : (secret.disabled === 'true' ? 'disabled' : 'offline'),
                ip_addr: session ? session.address : null,
                mac_addr: session ? session['caller-id'] : null,
                uptime: session ? session.uptime : null,
                router: router
            };
        });
        
        logger.info(`✅ Got ${users.length} users (${activeSessions.length} active) from ${router}`);
        
        res.json({ 
            success: true, 
            data: {
                users,
                activeSessions,
                stats: {
                    total: users.length,
                    active: activeSessions.length,
                    offline: users.filter(u => u.status === 'offline').length,
                    disabled: users.filter(u => u.status === 'disabled').length
                }
            },
            source: 'mikrotik-realtime',
            timestamp: new Date().toISOString()
        });
    } catch (error) {
        logger.error(`Failed to get real-time data from ${req.params.router}:`, error.message);
        res.status(500).json({ success: false, error: error.message });
    }
});

/**
 * GET /api/pppoe/sessions/active
 * Get all active sessions with realtime data
 */
router.get('/sessions/active', adminOnly, async (req, res) => {
    try {
        const sessionTracker = require('./realtime-listener').sessionTracker;
        const sessions = sessionTracker.getActiveSessions();

        res.json({
            success: true,
            count: sessions.length,
            sessions: sessions.map(s => ({
                username: s.username,
                ip: s.ip,
                mac: s.mac,
                router: s.router,
                package: s.package,
                uptime: s.uptime,
                rx_bytes: s.rx_bytes,
                tx_bytes: s.tx_bytes,
                rx_rate: s.rx_rate,
                tx_rate: s.tx_rate,
                rx_limit: s.rx_limit,
                tx_limit: s.tx_limit,
                quota_percent: s.rx_limit ? ((s.rx_bytes + s.tx_bytes) / (s.rx_limit + s.tx_limit) * 100).toFixed(1) : 0,
                quota_warning: s.quota_warning_sent,
                quota_exceeded: s.quota_exceeded,
                start_time: s.start_time,
                last_update: s.last_update
            }))
        });
    } catch (error) {
        logger.error('Failed to get active sessions:', error.message);
        res.status(500).json({ success: false, error: error.message });
    }
});

/**
 * GET /api/pppoe/sessions/history/:username
 * Get session history for a user
 */
router.get('/sessions/history/:username', adminOnly, async (req, res) => {
    try {
        const { username } = req.params;
        const limit = parseInt(req.query.limit) || 50;

        const [sessions] = await db.query(`
            SELECT * FROM pppoe_sessions
            WHERE username = ?
            ORDER BY start_time DESC
            LIMIT ?
        `, [username, limit]);

        res.json({
            success: true,
            username,
            count: sessions.length,
            sessions
        });
    } catch (error) {
        logger.error('Failed to get session history:', error.message);
        res.status(500).json({ success: false, error: error.message });
    }
});

/**
 * GET /api/pppoe/usage/:username
 * Get usage statistics for a user
 */
router.get('/usage/:username', adminOnly, async (req, res) => {
    try {
        const { username } = req.params;
        const period = req.query.period || 'monthly';

        const [users] = await db.query(`
            SELECT daily_usage, monthly_usage, total_rx, total_tx
            FROM pppoe_users
            WHERE username = ?
        `, [username]);

        if (users.length === 0) {
            return res.status(404).json({ success: false, error: 'User not found' });
        }

        const user = users[0];
        const usage = period === 'daily' ? user.daily_usage : user.monthly_usage;

        res.json({
            success: true,
            username,
            period,
            usage: usage ? JSON.parse(usage) : {},
            total_rx: user.total_rx,
            total_tx: user.total_tx,
            total: user.total_rx + user.total_tx
        });
    } catch (error) {
        logger.error('Failed to get usage:', error.message);
        res.status(500).json({ success: false, error: error.message });
    }
});

/**
 * POST /api/pppoe/quota/set
 * Set quota for a user
 */
router.post('/quota/set', adminOnly, async (req, res) => {
    try {
        const { username, rx_limit, tx_limit, period } = req.body;

        if (!username) {
            return res.status(400).json({ success: false, error: 'Username required' });
        }

        await db.query(`
            INSERT INTO pppoe_quota (username, rx_limit, tx_limit, period, active)
            VALUES (?, ?, ?, ?, 1)
            ON DUPLICATE KEY UPDATE
                rx_limit = VALUES(rx_limit),
                tx_limit = VALUES(tx_limit),
                period = VALUES(period),
                active = 1
        `, [username, rx_limit || 0, tx_limit || 0, period || 'monthly']);

        logger.info(`Quota set for ${username}: RX=${rx_limit}, TX=${tx_limit}`);

        res.json({
            success: true,
            username,
            quota: { rx_limit, tx_limit, period }
        });
    } catch (error) {
        logger.error('Failed to set quota:', error.message);
        res.status(500).json({ success: false, error: error.message });
    }
});

/**
 * GET /api/pppoe/stats/realtime
 * Get realtime statistics
 */
router.get('/stats/realtime', adminOnly, async (req, res) => {
    try {
        const sessionTracker = require('./realtime-listener').sessionTracker;
        const stats = sessionTracker.getStats();

        // Get database stats
        const [dbStats] = await db.query(`
            SELECT 
                COUNT(*) as total_users,
                SUM(CASE WHEN status = 'active' THEN 1 ELSE 0 END) as active_users,
                SUM(CASE WHEN status = 'offline' THEN 1 ELSE 0 END) as offline_users,
                SUM(CASE WHEN status = 'suspended' THEN 1 ELSE 0 END) as suspended_users
            FROM pppoe_users
        `);

        res.json({
            success: true,
            realtime: stats,
            database: dbStats[0],
            timestamp: new Date()
        });
    } catch (error) {
        logger.error('Failed to get realtime stats:', error.message);
        res.status(500).json({ success: false, error: error.message });
    }
});

module.exports = router;
