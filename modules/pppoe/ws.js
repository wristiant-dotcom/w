// PPPoE WebSocket Handler
const pppoeManager = require('./manager');
const logger = require('../utils/logger');

class PPPoEWebSocket {
    constructor() {
        this.clients = new Set();
        this.setupListeners();
    }

    setupListeners() {
        // Listen to PPPoE manager events
        pppoeManager.on('sessions_update', (data) => {
            this.broadcast('pppoe_session_update', data);
        });

        pppoeManager.on('sync_complete', (data) => {
            this.broadcast('pppoe_sync_complete', data);
        });

        pppoeManager.on('user_suspended', (data) => {
            this.broadcast('pppoe_user_alert', {
                type: 'suspended',
                ...data
            });
        });

        pppoeManager.on('user_unsuspended', (data) => {
            this.broadcast('pppoe_user_alert', {
                type: 'unsuspended',
                ...data
            });
        });

        // Listen to session tracker events
        const sessionTracker = require('./session-tracker');
        
        sessionTracker.on('session_started', (data) => {
            this.broadcast('pppoe_session_started', data);
        });

        sessionTracker.on('session_updated', (data) => {
            this.broadcast('pppoe_session_updated', data);
        });

        sessionTracker.on('session_ended', (data) => {
            this.broadcast('pppoe_session_ended', data);
        });

        sessionTracker.on('quota_warning', (data) => {
            this.broadcast('pppoe_quota_warning', data);
        });

        sessionTracker.on('quota_exceeded', (data) => {
            this.broadcast('pppoe_quota_exceeded', data);
        });

        // Listen to persistent monitor events
        const persistentMonitor = require('./persistent-monitor');
        
        persistentMonitor.on('stats_updated', (data) => {
            this.broadcast('pppoe_stats_updated', data);
        });

        persistentMonitor.on('user_login', (data) => {
            this.broadcast('pppoe_user_login', data);
        });

        persistentMonitor.on('user_logout', (data) => {
            this.broadcast('pppoe_user_logout', data);
        });

        persistentMonitor.on('router_connected', (data) => {
            this.broadcast('pppoe_router_connected', data);
        });

        persistentMonitor.on('router_disconnected', (data) => {
            this.broadcast('pppoe_router_disconnected', data);
        });

        // Listen to live monitor events (direct from Mikrotik)
        const liveMonitor = require('./live-monitor');
        
        liveMonitor.on('data_updated', (data) => {
            this.broadcast('pppoe_live_updated', data);
        });

        liveMonitor.on('router_connected', (data) => {
            this.broadcast('pppoe_live_connected', data);
        });

        liveMonitor.on('router_disconnected', (data) => {
            this.broadcast('pppoe_live_disconnected', data);
        });

        logger.info('PPPoE WebSocket listeners initialized');
    }

    addClient(ws) {
        this.clients.add(ws);
        logger.debug(`PPPoE WS client connected (total: ${this.clients.size})`);

        ws.on('close', () => {
            this.clients.delete(ws);
            logger.debug(`PPPoE WS client disconnected (total: ${this.clients.size})`);
        });

        ws.on('error', (error) => {
            logger.error('PPPoE WS client error:', error.message);
            this.clients.delete(ws);
        });

        // Send initial stats
        this.sendStats(ws);
    }

    async sendStats(ws) {
        try {
            const db = require('../../config/database');
            const [stats] = await db.query(`
                SELECT 
                    COUNT(*) as total,
                    SUM(CASE WHEN status = 'active' THEN 1 ELSE 0 END) as active,
                    SUM(CASE WHEN status = 'offline' THEN 1 ELSE 0 END) as offline,
                    SUM(CASE WHEN status = 'suspended' THEN 1 ELSE 0 END) as suspended
                FROM pppoe_users
            `);
            
            this.send(ws, 'pppoe_stats', stats[0]);
        } catch (error) {
            logger.error('Failed to send PPPoE stats:', error.message);
        }
    }

    broadcast(event, data) {
        const message = JSON.stringify({ 
            event, 
            data, 
            timestamp: new Date().toISOString() 
        });
        
        let sent = 0;
        for (const client of this.clients) {
            if (client.readyState === 1) { // OPEN
                try {
                    client.send(message);
                    sent++;
                } catch (error) {
                    logger.error('Failed to send to client:', error.message);
                    this.clients.delete(client);
                }
            }
        }

        if (sent > 0) {
            logger.debug(`Broadcast ${event} to ${sent} clients`);
        }
    }

    send(ws, event, data) {
        if (ws.readyState === 1) {
            const message = JSON.stringify({ 
                event, 
                data, 
                timestamp: new Date().toISOString() 
            });
            ws.send(message);
        }
    }

    // Periodic stats broadcast
    startStatsBroadcast(intervalMs = 10000) {
        setInterval(async () => {
            if (this.clients.size > 0) {
                try {
                    const db = require('../../config/database');
                    const [stats] = await db.query(`
                        SELECT 
                            COUNT(*) as total,
                            SUM(CASE WHEN status = 'active' THEN 1 ELSE 0 END) as active,
                            SUM(CASE WHEN status = 'offline' THEN 1 ELSE 0 END) as offline,
                            SUM(CASE WHEN status = 'suspended' THEN 1 ELSE 0 END) as suspended
                        FROM pppoe_users
                    `);
                    
                    this.broadcast('pppoe_stats', stats[0]);
                } catch (error) {
                    logger.error('Failed to broadcast PPPoE stats:', error.message);
                }
            }
        }, intervalMs);
    }
}

// Export singleton
const pppoeWS = new PPPoEWebSocket();
module.exports = pppoeWS;
