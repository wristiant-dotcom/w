// API Routes - GembokBill Monolithic Style
const express = require('express');
const router = express.Router();

// Import modules
const Auth = require('../modules/utils/auth');
const Logger = require('../modules/utils/logger');
const MikrotikRouter = require('../modules/mikrotik/router');
const OLTManager = require('../modules/olt/manager');
const BillingGenerator = require('../modules/billing/generator');

// Import database
const db = require('../config/database');

// ============ AUTH ROUTES ============
router.post('/auth/login', async (req, res) => {
    try {
        const { username, password } = req.body;
        const [users] = await db.query('SELECT * FROM users WHERE username = ?', [username]);
        
        if (users.length === 0) {
            return res.status(401).json({ success: false, error: 'Invalid credentials' });
        }

        const user = users[0];
        const valid = await Auth.comparePassword(password, user.password);
        
        if (!valid) {
            return res.status(401).json({ success: false, error: 'Invalid credentials' });
        }

        const token = Auth.generateToken(user);
        res.json({ 
            success: true, 
            data: {
                token,
                user: {
                    id: user.id,
                    username: user.username,
                    role: user.role,
                    name: user.name
                }
            }
        });
    } catch (error) {
        res.status(500).json({ success: false, error: error.message });
    }
});

router.post('/auth/register', async (req, res) => {
    try {
        const { name, username, password, phone, email } = req.body;
        const hashedPassword = await Auth.hashPassword(password);
        
        await db.query(
            'INSERT INTO users (name, username, password, phone, email, role) VALUES (?, ?, ?, ?, ?, ?)',
            [name, username, hashedPassword, phone, email, 'customer']
        );
        
        res.json({ success: true, message: 'User registered' });
    } catch (error) {
        res.status(500).json({ success: false, error: error.message });
    }
});

// ============ DASHBOARD ROUTES ============
router.get('/dashboard/stats', Auth.middleware(), async (req, res) => {
    try {
        const [totalUsers] = await db.query('SELECT COUNT(*) as count FROM pppoe_users');
        const [activeUsers] = await db.query('SELECT COUNT(*) as count FROM pppoe_users WHERE status = ?', ['active']);
        const [totalONU] = await db.query('SELECT COUNT(*) as count FROM onu_list');
        const [onlineONU] = await db.query('SELECT COUNT(*) as count FROM onu_list WHERE status = ?', ['online']);
        const [unpaidInvoices] = await db.query('SELECT COUNT(*) as count FROM billing WHERE status = ?', ['unpaid']);
        const [revenue] = await db.query('SELECT SUM(amount) as total FROM payments WHERE status = ? AND MONTH(date) = MONTH(NOW())', ['success']);

        res.json({
            success: true,
            data: {
                totalUsers: totalUsers[0].count,
                activeUsers: activeUsers[0].count,
                totalONU: totalONU[0].count,
                onlineONU: onlineONU[0].count,
                unpaidInvoices: unpaidInvoices[0].count,
                monthlyRevenue: revenue[0].total || 0
            }
        });
    } catch (error) {
        res.status(500).json({ success: false, error: error.message });
    }
});

// ============ PPPOE ROUTES ============
router.get('/pppoe/users', Auth.middleware('admin'), async (req, res) => {
    try {
        const [users] = await db.query('SELECT * FROM pppoe_users ORDER BY username');
        res.json({ success: true, data: users });
    } catch (error) {
        res.status(500).json({ success: false, error: error.message });
    }
});

router.get('/pppoe/user/:username', Auth.middleware(), async (req, res) => {
    try {
        const [users] = await db.query('SELECT * FROM pppoe_users WHERE username = ?', [req.params.username]);
        if (users.length === 0) {
            return res.status(404).json({ success: false, error: 'User not found' });
        }
        res.json({ success: true, data: users[0] });
    } catch (error) {
        res.status(500).json({ success: false, error: error.message });
    }
});

router.post('/pppoe/sync/:router', Auth.middleware('admin'), async (req, res) => {
    try {
        const result = await MikrotikRouter.syncPPPoEUsers(req.params.router);
        res.json({ success: result.success, data: result });
    } catch (error) {
        res.status(500).json({ success: false, error: error.message });
    }
});

router.post('/pppoe/isolate/:username', Auth.middleware('admin'), async (req, res) => {
    try {
        const waBot = req.app.get('waBot');
        const result = await MikrotikRouter.isolateUser(req.params.username, waBot);
        res.json({ success: true, data: result });
    } catch (error) {
        res.status(500).json({ success: false, error: error.message });
    }
});

router.post('/pppoe/activate/:username', Auth.middleware('admin'), async (req, res) => {
    try {
        const waBot = req.app.get('waBot');
        const result = await MikrotikRouter.activateUser(req.params.username, waBot);
        res.json({ success: true, data: result });
    } catch (error) {
        res.status(500).json({ success: false, error: error.message });
    }
});

router.get('/pppoe/sessions', Auth.middleware('admin'), async (req, res) => {
    try {
        const [sessions] = await db.query(`
            SELECT username, status, ip_addr, mac_addr, last_seen, router
            FROM pppoe_users 
            WHERE status = 'active'
            ORDER BY last_seen DESC
        `);
        res.json({ success: true, data: sessions });
    } catch (error) {
        res.status(500).json({ success: false, error: error.message });
    }
});

// ============ ROUTER ROUTES ============
router.get('/routers', Auth.middleware('admin'), async (req, res) => {
    try {
        const [routers] = await db.query('SELECT * FROM router_list ORDER BY name');
        res.json({ success: true, data: routers });
    } catch (error) {
        res.status(500).json({ success: false, error: error.message });
    }
});

router.post('/routers', Auth.middleware('admin'), async (req, res) => {
    try {
        const { name, ip, api_port, username, secret } = req.body;
        await db.query(
            'INSERT INTO router_list (name, ip, api_port, username, secret) VALUES (?, ?, ?, ?, ?)',
            [name, ip, api_port || 8728, username || 'admin', secret]
        );
        await Logger.log('admin', 'router', `Added router ${name}`);
        res.json({ success: true, message: 'Router added' });
    } catch (error) {
        res.status(500).json({ success: false, error: error.message });
    }
});

router.post('/routers/test/:name', Auth.middleware('admin'), async (req, res) => {
    try {
        const users = await MikrotikRouter.getPPPoEUsers(req.params.name);
        res.json({ success: true, data: { count: users.length } });
    } catch (error) {
        res.json({ success: false, error: error.message });
    }
});

router.delete('/routers/:name', Auth.middleware('admin'), async (req, res) => {
    try {
        await db.query('DELETE FROM router_list WHERE name = ?', [req.params.name]);
        await Logger.log('admin', 'router', `Deleted router ${req.params.name}`);
        res.json({ success: true, message: 'Router deleted' });
    } catch (error) {
        res.status(500).json({ success: false, error: error.message });
    }
});

// ============ OLT ROUTES ============
router.get('/olt/list', Auth.middleware('admin'), async (req, res) => {
    try {
        const [olts] = await db.query('SELECT * FROM olt_list ORDER BY olt_name');
        res.json({ success: true, data: olts });
    } catch (error) {
        res.status(500).json({ success: false, error: error.message });
    }
});

router.post('/olt/add', Auth.middleware('admin'), async (req, res) => {
    try {
        const { olt_name, vendor, ip, model, type, username, password } = req.body;
        await db.query(
            'INSERT INTO olt_list (olt_name, vendor, ip, model, type, username, password) VALUES (?, ?, ?, ?, ?, ?, ?)',
            [olt_name, vendor, ip, model, type, username, password]
        );
        await Logger.log('admin', 'olt', `Added OLT ${olt_name}`);
        res.json({ success: true, message: 'OLT added' });
    } catch (error) {
        res.status(500).json({ success: false, error: error.message });
    }
});

router.post('/olt/scan/:oltName', Auth.middleware('admin'), async (req, res) => {
    try {
        const result = await OLTManager.scanONU(req.params.oltName);
        res.json({ success: result.success, data: result });
    } catch (error) {
        res.status(500).json({ success: false, error: error.message });
    }
});

router.delete('/olt/:oltName', Auth.middleware('admin'), async (req, res) => {
    try {
        await db.query('DELETE FROM olt_list WHERE olt_name = ?', [req.params.oltName]);
        await Logger.log('admin', 'olt', `Deleted OLT ${req.params.oltName}`);
        res.json({ success: true, message: 'OLT deleted' });
    } catch (error) {
        res.status(500).json({ success: false, error: error.message });
    }
});

router.get('/olt/:oltName/tree', Auth.middleware('admin'), async (req, res) => {
    try {
        const [pons] = await db.query('SELECT * FROM pon_list WHERE olt_name = ?', [req.params.oltName]);
        const [onus] = await db.query('SELECT * FROM onu_list WHERE olt_name = ?', [req.params.oltName]);
        
        const tree = pons.map(pon => ({
            pon_id: pon.pon_id,
            status: pon.status,
            onus: onus.filter(onu => onu.pon_id === pon.pon_id)
        }));
        
        res.json({ success: true, data: tree });
    } catch (error) {
        res.status(500).json({ success: false, error: error.message });
    }
});

// ============ ONU ROUTES ============
router.get('/onu/all', Auth.middleware('admin'), async (req, res) => {
    try {
        const [onus] = await db.query('SELECT * FROM onu_list ORDER BY olt_name, pon_id');
        res.json({ success: true, data: onus });
    } catch (error) {
        res.status(500).json({ success: false, error: error.message });
    }
});

router.get('/onu/status/:status', Auth.middleware('admin'), async (req, res) => {
    try {
        const [onus] = await db.query('SELECT * FROM onu_list WHERE status = ?', [req.params.status]);
        res.json({ success: true, data: onus });
    } catch (error) {
        res.status(500).json({ success: false, error: error.message });
    }
});

router.put('/onu/location/:sn', Auth.middleware('admin'), async (req, res) => {
    try {
        const { lat, lng, odp, odc } = req.body;
        await db.query(
            'UPDATE onu_list SET location_lat = ?, location_lng = ?, odp = ?, odc = ? WHERE sn = ?',
            [lat, lng, odp, odc, req.params.sn]
        );
        await Logger.log('olt', 'update', `Updated location for ONU ${req.params.sn}`);
        res.json({ success: true, message: 'Location updated' });
    } catch (error) {
        res.status(500).json({ success: false, error: error.message });
    }
});

router.post('/onu/location/update', Auth.middleware('admin'), async (req, res) => {
    try {
        const { sn, lat, lng, odp, odc } = req.body;
        await db.query(
            'UPDATE onu_list SET location_lat = ?, location_lng = ?, odp = ?, odc = ? WHERE sn = ?',
            [lat, lng, odp, odc, sn]
        );
        res.json({ success: true, message: 'Location updated' });
    } catch (error) {
        res.status(500).json({ success: false, error: error.message });
    }
});

// ============ BILLING ROUTES ============
router.post('/billing/generate', Auth.middleware('admin'), async (req, res) => {
    try {
        const result = await BillingGenerator.generateMonthlyInvoices();
        res.json({ success: result.success, data: result });
    } catch (error) {
        res.status(500).json({ success: false, error: error.message });
    }
});

router.get('/billing/user/:username', Auth.middleware(), async (req, res) => {
    try {
        const [invoices] = await db.query(
            'SELECT * FROM billing WHERE username = ? ORDER BY created_at DESC',
            [req.params.username]
        );
        res.json({ success: true, data: invoices });
    } catch (error) {
        res.status(500).json({ success: false, error: error.message });
    }
});

router.get('/billing/unpaid', Auth.middleware('admin'), async (req, res) => {
    try {
        const [invoices] = await db.query(
            'SELECT * FROM billing WHERE status IN (?, ?) ORDER BY created_at DESC',
            ['unpaid', 'overdue']
        );
        res.json({ success: true, data: invoices });
    } catch (error) {
        res.status(500).json({ success: false, error: error.message });
    }
});

router.post('/billing/pay/:invoiceId', Auth.middleware('admin'), async (req, res) => {
    try {
        const waBot = req.app.get('waBot');
        const result = await BillingGenerator.markAsPaid(req.params.invoiceId, req.body.method || 'manual', waBot);
        res.json({ success: result.success, data: result });
    } catch (error) {
        res.status(500).json({ success: false, error: error.message });
    }
});

// ============ LOGS ROUTES ============
router.get('/logs', Auth.middleware('admin'), async (req, res) => {
    try {
        const limit = parseInt(req.query.limit) || 100;
        const source = req.query.source;
        
        let query = 'SELECT * FROM logs';
        let params = [];
        
        if (source) {
            query += ' WHERE source = ?';
            params.push(source);
        }
        
        query += ' ORDER BY created_at DESC LIMIT ?';
        params.push(limit);
        
        const [logs] = await db.query(query, params);
        res.json({ success: true, data: logs });
    } catch (error) {
        res.status(500).json({ success: false, error: error.message });
    }
});

// ============ WHATSAPP ROUTES ============
router.get('/whatsapp/status', Auth.middleware('admin'), async (req, res) => {
    const waBot = req.app.get('waBot');
    res.json({
        success: true,
        data: {
            ready: waBot ? waBot.ready : false,
            enabled: waBot ? true : false
        }
    });
});

router.post('/whatsapp/broadcast', Auth.middleware('admin'), async (req, res) => {
    try {
        const waBot = req.app.get('waBot');
        if (!waBot || !waBot.ready) {
            return res.json({ success: false, error: 'WhatsApp bot not ready' });
        }
        
        const { message } = req.body;
        if (!message) {
            return res.status(400).json({ success: false, error: 'Message required' });
        }
        
        const [users] = await db.query('SELECT phone FROM users WHERE phone IS NOT NULL AND phone != ""');
        
        let sent = 0;
        let failed = 0;

        for (const user of users) {
            const success = await waBot.sendMessage(user.phone, message);
            if (success) sent++;
            else failed++;
            await new Promise(resolve => setTimeout(resolve, 1000));
        }
        
        await Logger.log('whatsapp', 'broadcast', `Sent to ${sent} users, failed: ${failed}`);
        res.json({ success: true, data: { sent, failed } });
    } catch (error) {
        res.status(500).json({ success: false, error: error.message });
    }
});

// ============ SETTINGS ROUTES ============
router.get('/settings', Auth.middleware('admin'), async (req, res) => {
    try {
        const [settings] = await db.query('SELECT * FROM app_settings');
        const settingsObj = settings.reduce((obj, item) => {
            obj[item.setting_key] = item.setting_value;
            return obj;
        }, {});
        res.json({ success: true, data: settingsObj });
    } catch (error) {
        res.status(500).json({ success: false, error: error.message });
    }
});

router.post('/settings', Auth.middleware('admin'), async (req, res) => {
    try {
        const settings = req.body;
        const queries = [];

        for (const key in settings) {
            if (Object.hasOwnProperty.call(settings, key)) {
                const value = settings[key];
                const query = db.format(
                    `INSERT INTO app_settings (setting_key, setting_value) VALUES (?, ?)
                     ON DUPLICATE KEY UPDATE setting_value = ?`,
                    [key, value, value]
                );
                queries.push(db.query(query));
            }
        }

        await Promise.all(queries);
        await Logger.log('admin', 'settings', `Updated application settings`);
        res.json({ success: true, message: 'Settings saved successfully' });
    } catch (error) {
        res.status(500).json({ success: false, error: error.message });
    }
});

module.exports = router;
