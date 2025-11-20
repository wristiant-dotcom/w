// PPPoE Stats API - Real-Time Statistics Endpoints
const express = require('express');
const router = express.Router();
const persistentMonitor = require('./persistent-monitor');
const logger = require('../utils/logger');
const db = require('../../config/database');

/**
 * GET /api/pppoe/stats/summary
 * Get summary statistics (total across all routers)
 */
router.get('/summary', async (req, res) => {
    try {
        const stats = persistentMonitor.getTotalStats();
        
        res.json({
            success: true,
            data: stats,
            timestamp: new Date()
        });
    } catch (error) {
        logger.error('Failed to get summary stats:', error.message);
        res.status(500).json({ success: false, error: error.message });
    }
});

/**
 * GET /api/pppoe/stats/by-router
 * Get statistics per router
 */
router.get('/by-router', async (req, res) => {
    try {
        const stats = persistentMonitor.getAllStats();
        
        res.json({
            success: true,
            data: stats,
            timestamp: new Date()
        });
    } catch (error) {
        logger.error('Failed to get router stats:', error.message);
        res.status(500).json({ success: false, error: error.message });
    }
});

/**
 * GET /api/pppoe/stats/router/:name
 * Get statistics for specific router
 */
router.get('/router/:name', async (req, res) => {
    try {
        const { name } = req.params;
        const stats = persistentMonitor.getStats(name);
        
        if (!stats.last_update) {
            return res.status(404).json({
                success: false,
                error: 'Router not found or not monitored'
            });
        }
        
        res.json({
            success: true,
            router: name,
            data: stats,
            connected: persistentMonitor.isConnected(name),
            timestamp: new Date()
        });
    } catch (error) {
        logger.error('Failed to get router stats:', error.message);
        res.status(500).json({ success: false, error: error.message });
    }
});

/**
 * GET /api/pppoe/stats/history
 * Get historical statistics from database
 */
router.get('/history', async (req, res) => {
    try {
        const { router, hours = 24 } = req.query;
        
        let query = `
            SELECT * FROM pppoe_stats
            WHERE updated_at >= DATE_SUB(NOW(), INTERVAL ? HOUR)
        `;
        const params = [parseInt(hours)];
        
        if (router) {
            query += ' AND router = ?';
            params.push(router);
        }
        
        query += ' ORDER BY updated_at DESC LIMIT 1000';
        
        const [rows] = await db.query(query, params);
        
        res.json({
            success: true,
            count: rows.length,
            data: rows
        });
    } catch (error) {
        logger.error('Failed to get history:', error.message);
        res.status(500).json({ success: false, error: error.message });
    }
});

/**
 * GET /api/pppoe/stats/status
 * Get monitoring status
 */
router.get('/status', async (req, res) => {
    try {
        const status = persistentMonitor.getStatus();
        
        res.json({
            success: true,
            data: status,
            timestamp: new Date()
        });
    } catch (error) {
        logger.error('Failed to get status:', error.message);
        res.status(500).json({ success: false, error: error.message });
    }
});

/**
 * POST /api/pppoe/stats/start-monitoring
 * Start monitoring a router
 */
router.post('/start-monitoring', async (req, res) => {
    try {
        const { router } = req.body;
        
        if (!router) {
            return res.status(400).json({
                success: false,
                error: 'Router name required'
            });
        }
        
        // Get router config from database
        const [routers] = await db.query(
            'SELECT * FROM router_list WHERE name = ?',
            [router]
        );
        
        if (routers.length === 0) {
            return res.status(404).json({
                success: false,
                error: 'Router not found'
            });
        }
        
        const routerConfig = routers[0];
        
        // Start monitoring
        await persistentMonitor.startMonitoring(routerConfig);
        
        res.json({
            success: true,
            message: `Monitoring started for ${router}`
        });
    } catch (error) {
        logger.error('Failed to start monitoring:', error.message);
        res.status(500).json({ success: false, error: error.message });
    }
});

/**
 * POST /api/pppoe/stats/stop-monitoring
 * Stop monitoring a router
 */
router.post('/stop-monitoring', async (req, res) => {
    try {
        const { router } = req.body;
        
        if (!router) {
            return res.status(400).json({
                success: false,
                error: 'Router name required'
            });
        }
        
        await persistentMonitor.stopMonitoring(router);
        
        res.json({
            success: true,
            message: `Monitoring stopped for ${router}`
        });
    } catch (error) {
        logger.error('Failed to stop monitoring:', error.message);
        res.status(500).json({ success: false, error: error.message });
    }
});

module.exports = router;
