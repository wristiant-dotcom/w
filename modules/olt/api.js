const express = require('express');
const router = express.Router();
const OLTManager = require('./manager');
const Auth = require('../utils/auth');
const db = require('../../config/database');
const cliParser = require('../../tools/olt-cli-parser');
const logger = require('../utils/logger');

// Get list of all OLTs
router.get('/list', Auth.middleware('admin'), async (req, res) => {
    try {
        const [olts] = await db.query('SELECT * FROM olt_list ORDER BY olt_name');
        res.json({ success: true, data: olts });
    } catch (error) {
        res.status(500).json({ success: false, error: error.message });
    }
});

// Get the full ONU tree for a specific OLT
router.get('/tree/:oltName', Auth.middleware('admin'), async (req, res) => {
    try {
        const result = await OLTManager.getOLTTree(req.params.oltName);
        res.json(result);
    } catch (error) {
        res.status(500).json({ success: false, error: error.message });
    }
});

// Trigger a manual scan for a specific OLT
router.post('/scan/:oltName', Auth.middleware('admin'), async (req, res) => {
    try {
        // We don't wait for the scan to finish, just trigger it
        OLTManager.scanONU(req.params.oltName);
        res.json({ success: true, message: `Scan triggered for ${req.params.oltName}` });
    } catch (error) {
        res.status(500).json({ success: false, error: error.message });
    }
});

// Import CLI output (POST /api/olt/import-cli)
router.post('/import-cli', Auth.middleware('admin'), async (req, res) => {
    try {
        const { olt_name, onu_info_output, optical_output } = req.body;
        
        if (!olt_name) {
            return res.status(400).json({ success: false, error: 'olt_name is required' });
        }
        
        if (!onu_info_output && !optical_output) {
            return res.status(400).json({ success: false, error: 'At least one CLI output is required' });
        }
        
        logger.info(`CLI import started for OLT: ${olt_name}`);
        
        // Parse ONU info
        let onuInfo = null;
        if (onu_info_output) {
            onuInfo = cliParser.parseOnuInfo(onu_info_output);
            logger.info(`Parsed ${onuInfo.count} ONUs from onu-info`);
        }
        
        // Parse optical data
        let opticalData = null;
        if (optical_output) {
            opticalData = cliParser.parseOpticalRssi(optical_output);
            logger.info(`Parsed ${opticalData.count} optical records`);
        }
        
        // Merge data
        const mergedData = cliParser.mergeData(onuInfo, opticalData);
        logger.info(`Merged ${mergedData.count} total records`);
        
        // Generate tree structure
        const tree = cliParser.generateTree(olt_name, mergedData);
        
        // Import into database using existing update logic
        await OLTManager.updateDatabase(olt_name, tree.data);
        
        // Update OLT last scan time
        await db.query('UPDATE olt_list SET last_scan = NOW(), status = ? WHERE olt_name = ?', ['online', olt_name]);
        
        logger.info(`CLI import completed for ${olt_name}: ${mergedData.count} ONUs imported`);
        
        res.json({
            success: true,
            message: `Successfully imported ${mergedData.count} ONUs`,
            data: {
                olt_name,
                onu_count: mergedData.count,
                tree
            }
        });
        
    } catch (error) {
        logger.error(`CLI import failed: ${error.message}`);
        res.status(500).json({ success: false, error: error.message });
    }
});

// Get signal history for an ONU
router.get('/signal-history/:sn', Auth.middleware('admin'), async (req, res) => {
    try {
        const { sn } = req.params;
        const { hours = 24 } = req.query;
        
        const [history] = await db.query(`
            SELECT rx_power, tx_power, temperature, voltage, status, recorded_at
            FROM onu_signal_history
            WHERE sn = ? AND recorded_at >= DATE_SUB(NOW(), INTERVAL ? HOUR)
            ORDER BY recorded_at ASC
        `, [sn, parseInt(hours)]);
        
        res.json({ success: true, data: history });
    } catch (error) {
        res.status(500).json({ success: false, error: error.message });
    }
});

// Get active alerts
router.get('/alerts', Auth.middleware('admin'), async (req, res) => {
    try {
        const { status = 'active' } = req.query;
        
        let query = `
            SELECT a.*, o.onu_name, o.status as onu_status
            FROM olt_alert_history a
            LEFT JOIN onu_list o ON a.sn = o.sn
            WHERE 1=1
        `;
        
        const params = [];
        
        if (status === 'active') {
            query += ` AND a.acknowledged = FALSE`;
        }
        
        query += ` ORDER BY a.created_at DESC LIMIT 100`;
        
        const [alerts] = await db.query(query, params);
        
        res.json({ success: true, data: alerts });
    } catch (error) {
        res.status(500).json({ success: false, error: error.message });
    }
});

// Acknowledge alert
router.post('/alerts/:id/acknowledge', Auth.middleware('admin'), async (req, res) => {
    try {
        const { id } = req.params;
        const { user } = req.body;
        
        await db.query(`
            UPDATE olt_alert_history 
            SET acknowledged = TRUE, acknowledged_by = ?, acknowledged_at = NOW()
            WHERE id = ?
        `, [user || 'admin', id]);
        
        res.json({ success: true, message: 'Alert acknowledged' });
    } catch (error) {
        res.status(500).json({ success: false, error: error.message });
    }
});

// Get dashboard stats
router.get('/stats', Auth.middleware('admin'), async (req, res) => {
    try {
        const stats = await OLTManager.getStats();
        
        // Add alert counts
        const [alertStats] = await db.query(`
            SELECT 
                COUNT(*) as total_alerts,
                SUM(CASE WHEN acknowledged = FALSE THEN 1 ELSE 0 END) as active_alerts,
                SUM(CASE WHEN severity = 'critical' AND acknowledged = FALSE THEN 1 ELSE 0 END) as critical_alerts
            FROM olt_alert_history
            WHERE created_at >= DATE_SUB(NOW(), INTERVAL 24 HOUR)
        `);
        
        res.json({
            success: true,
            data: {
                ...stats,
                alerts: alertStats[0]
            }
        });
    } catch (error) {
        res.status(500).json({ success: false, error: error.message });
    }
});

module.exports = router;