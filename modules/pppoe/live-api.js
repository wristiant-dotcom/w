// PPPoE Live API - Get data from Mikrotik cache
const express = require('express');
const router = express.Router();
const liveMonitor = require('./live-monitor');
const logger = require('../utils/logger');

/**
 * GET /api/pppoe/live/summary
 * Get summary (total from all routers)
 * PUBLIC - No auth required for dashboard
 */
router.get('/summary', async (req, res) => {
    try {
        const summary = liveMonitor.getAllData();
        
        res.json({
            success: true,
            data: {
                total_secrets: summary.total_secrets,
                total_active: summary.total_active,
                routers_count: summary.routers.length
            },
            timestamp: new Date()
        });
    } catch (error) {
        logger.error('Failed to get summary:', error.message);
        res.status(500).json({ success: false, error: error.message });
    }
});

/**
 * GET /api/pppoe/live/routers
 * Get data per router
 * PUBLIC - No auth required for dashboard
 */
router.get('/routers', async (req, res) => {
    try {
        const summary = liveMonitor.getAllData();
        
        res.json({
            success: true,
            data: summary.routers,
            timestamp: new Date()
        });
    } catch (error) {
        logger.error('Failed to get routers data:', error.message);
        res.status(500).json({ success: false, error: error.message });
    }
});

/**
 * GET /api/pppoe/live/router/:name
 * Get data for specific router
 * PUBLIC - No auth required
 */
router.get('/router/:name', async (req, res) => {
    try {
        const { name } = req.params;
        const data = liveMonitor.getData(name);
        
        if (!data.last_update) {
            return res.status(404).json({
                success: false,
                error: 'Router not found or not monitored'
            });
        }
        
        res.json({
            success: true,
            router: name,
            data: data,
            connected: liveMonitor.isConnected(name),
            timestamp: new Date()
        });
    } catch (error) {
        logger.error('Failed to get router data:', error.message);
        res.status(500).json({ success: false, error: error.message });
    }
});

/**
 * GET /api/pppoe/live/status
 * Get monitoring status
 * PUBLIC - No auth required for dashboard
 */
router.get('/status', async (req, res) => {
    try {
        const status = liveMonitor.getStatus();
        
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
 * GET /api/pppoe/live/users
 * Get all users from Mikrotik (secrets + active status)
 * PUBLIC - No auth required for dashboard
 */
router.get('/users', async (req, res) => {
    try {
        const summary = liveMonitor.getAllData();
        const allUsers = [];
        
        // Combine data from all routers
        for (const router of summary.routers) {
            const routerData = liveMonitor.getData(router.name);
            const cache = liveMonitor.cache.get(router.name);
            
            if (cache) {
                // Get all secrets
                const secrets = cache.secrets || [];
                const activeList = cache.active || [];
                
                // Create user list with status
                secrets.forEach(secret => {
                    const isActive = activeList.find(a => a.name === secret.name);
                    const activeSession = isActive ? activeList.find(a => a.name === secret.name) : null;
                    
                    allUsers.push({
                        username: secret.name,
                        password: secret.password || '',
                        profile: secret.profile || 'default',
                        router: router.name,
                        status: isActive ? 'active' : (secret.disabled === 'true' ? 'suspended' : 'offline'),
                        ip_addr: activeSession ? activeSession.address : null,
                        mac_addr: activeSession ? activeSession['caller-id'] : null,
                        uptime: activeSession ? activeSession.uptime : null,
                        disabled: secret.disabled === 'true'
                    });
                });
            }
        }
        
        res.json({
            success: true,
            data: allUsers,
            count: allUsers.length,
            timestamp: new Date()
        });
    } catch (error) {
        logger.error('Failed to get users:', error.message);
        res.status(500).json({ success: false, error: error.message });
    }
});

/**
 * GET /api/pppoe/live/sessions
 * Get active sessions from Mikrotik
 * PUBLIC - No auth required for dashboard
 */
router.get('/sessions', async (req, res) => {
    try {
        const summary = liveMonitor.getAllData();
        const allSessions = [];
        
        // Combine sessions from all routers
        for (const router of summary.routers) {
            const cache = liveMonitor.cache.get(router.name);
            
            if (cache && cache.active) {
                cache.active.forEach(session => {
                    allSessions.push({
                        username: session.name,
                        router: router.name,
                        ip: session.address,
                        mac: session['caller-id'],
                        uptime: session.uptime,
                        interface: session.interface || null
                    });
                });
            }
        }
        
        res.json({
            success: true,
            data: allSessions,
            count: allSessions.length,
            timestamp: new Date()
        });
    } catch (error) {
        logger.error('Failed to get sessions:', error.message);
        res.status(500).json({ success: false, error: error.message });
    }
});

/**
 * GET /api/pppoe/live/traffic
 * Get real-time traffic stats from Mikrotik
 * PUBLIC - No auth required for dashboard
 */
router.get('/traffic', async (req, res) => {
    try {
        const { interface: ifaceName } = req.query;
        const traffic = liveMonitor.getTrafficStats(ifaceName);
        
        res.json({
            success: true,
            data: traffic,
            timestamp: new Date()
        });
    } catch (error) {
        logger.error('Failed to get traffic:', error.message);
        res.status(500).json({ success: false, error: error.message });
    }
});

/**
 * GET /api/pppoe/live/interfaces
 * Get all interfaces from Mikrotik with traffic stats
 * PUBLIC - No auth required for dashboard
 */
router.get('/interfaces', async (req, res) => {
    try {
        const interfaces = liveMonitor.getAllInterfaces();
        
        res.json({
            success: true,
            data: interfaces,
            count: interfaces.length,
            timestamp: new Date()
        });
    } catch (error) {
        logger.error('Failed to get interfaces:', error.message);
        res.status(500).json({ success: false, error: error.message });
    }
});

module.exports = router;
