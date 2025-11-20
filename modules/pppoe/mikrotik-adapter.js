// Mikrotik Adapter for PPPoE Operations
const MikrotikRouter = require('../mikrotik/router');
const logger = require('../utils/logger');

class MikrotikAdapter {
    constructor(routerConfig) {
        this.config = routerConfig;
        this.routerName = routerConfig.name;
    }

    // Fetch PPPoE secrets from router
    async fetchPPPoESecrets() {
        try {
            const secrets = await MikrotikRouter.getPPPoESecrets(this.routerName);
            return secrets.map(secret => ({
                name: secret.name,
                password: secret.password || '',
                profile: secret.profile || 'default',
                disabled: secret.disabled === 'true' || secret.disabled === true
            }));
        } catch (error) {
            logger.error(`Failed to fetch PPPoE secrets from ${this.routerName}:`, error.message);
            throw error;
        }
    }

    // Fetch active PPPoE sessions
    async fetchActiveSessions() {
        try {
            const activeSessions = await MikrotikRouter.getActivePPPoE(this.routerName);
            const sessions = [];

            for (const session of activeSessions) {
                try {
                    // Get traffic stats for this session
                    const traffic = await this.getInterfaceTraffic(session.name);
                    
                    sessions.push({
                        username: session.name,
                        ip: session.address || session['caller-id'] || '',
                        mac: session['caller-id'] || '',
                        interface: session.name,
                        uptime: session.uptime || '0s',
                        rx_total: traffic.rx_total || 0,
                        tx_total: traffic.tx_total || 0,
                        rx_bps: traffic.rx_bps || 0,
                        tx_bps: traffic.tx_bps || 0
                    });
                } catch (err) {
                    logger.warn(`Failed to get traffic for ${session.name}:`, err.message);
                }
            }

            return sessions;
        } catch (error) {
            logger.error(`Failed to fetch active sessions from ${this.routerName}:`, error.message);
            throw error;
        }
    }

    // Get interface traffic statistics
    async getInterfaceTraffic(interfaceName) {
        try {
            const stats = await MikrotikRouter.getInterfaceStats(this.routerName, interfaceName);
            
            return {
                rx_total: parseInt(stats['rx-byte'] || 0),
                tx_total: parseInt(stats['tx-byte'] || 0),
                rx_bps: parseInt(stats['rx-bits-per-second'] || 0),
                tx_bps: parseInt(stats['tx-bits-per-second'] || 0)
            };
        } catch (error) {
            logger.warn(`Failed to get traffic for ${interfaceName}:`, error.message);
            return { rx_total: 0, tx_total: 0, rx_bps: 0, tx_bps: 0 };
        }
    }

    // Disable PPPoE user
    async disablePPPoE(username) {
        try {
            logger.info(`Disabling PPPoE user ${username} on ${this.routerName}`);
            
            // Find the secret
            const secrets = await MikrotikRouter.getPPPoESecrets(this.routerName);
            const secret = secrets.find(s => s.name === username);
            
            if (!secret) {
                throw new Error(`PPPoE secret ${username} not found`);
            }

            // Set disabled=yes
            await MikrotikRouter.setPPPoESecret(this.routerName, secret['.id'], { disabled: 'yes' });
            
            // Disconnect active session if any
            try {
                await this.disconnectSession(username);
            } catch (err) {
                logger.warn(`Failed to disconnect ${username}:`, err.message);
            }

            logger.info(`PPPoE user ${username} disabled on ${this.routerName}`);
            return { success: true };
        } catch (error) {
            logger.error(`Failed to disable PPPoE ${username}:`, error.message);
            throw error;
        }
    }

    // Enable PPPoE user
    async enablePPPoE(username) {
        try {
            logger.info(`Enabling PPPoE user ${username} on ${this.routerName}`);
            
            // Find the secret
            const secrets = await MikrotikRouter.getPPPoESecrets(this.routerName);
            const secret = secrets.find(s => s.name === username);
            
            if (!secret) {
                throw new Error(`PPPoE secret ${username} not found`);
            }

            // Set disabled=no
            await MikrotikRouter.setPPPoESecret(this.routerName, secret['.id'], { disabled: 'no' });

            logger.info(`PPPoE user ${username} enabled on ${this.routerName}`);
            return { success: true };
        } catch (error) {
            logger.error(`Failed to enable PPPoE ${username}:`, error.message);
            throw error;
        }
    }

    // Disconnect active session
    async disconnectSession(username) {
        try {
            const activeSessions = await MikrotikRouter.getActivePPPoE(this.routerName);
            const session = activeSessions.find(s => s.name === username);
            
            if (session && session['.id']) {
                await MikrotikRouter.removePPPoEActive(this.routerName, session['.id']);
                logger.info(`Disconnected session for ${username}`);
            }
        } catch (error) {
            logger.warn(`Failed to disconnect session ${username}:`, error.message);
        }
    }

    // Get queue info
    async getQueueInfo(queueName) {
        try {
            const queues = await MikrotikRouter.getQueues(this.routerName);
            return queues.find(q => q.name === queueName || q.target === queueName);
        } catch (error) {
            logger.error(`Failed to get queue info for ${queueName}:`, error.message);
            throw error;
        }
    }

    // Apply queue limit
    async applyQueueLimit(username, rxLimit, txLimit) {
        try {
            logger.info(`Applying queue limit for ${username}: RX=${rxLimit}, TX=${txLimit}`);
            
            // Find or create simple queue for user
            const queues = await MikrotikRouter.getQueues(this.routerName);
            let queue = queues.find(q => q.target && q.target.includes(username));
            
            const queueData = {
                name: `pppoe-${username}`,
                target: `<pppoe-${username}>`,
                'max-limit': `${rxLimit}/${txLimit}`,
                'limit-at': `${Math.floor(rxLimit * 0.5)}/${Math.floor(txLimit * 0.5)}`
            };

            if (queue) {
                // Update existing queue
                await MikrotikRouter.setQueue(this.routerName, queue['.id'], queueData);
                logger.info(`Updated queue for ${username}`);
            } else {
                // Create new queue
                await MikrotikRouter.addQueue(this.routerName, queueData);
                logger.info(`Created queue for ${username}`);
            }

            return { success: true };
        } catch (error) {
            logger.error(`Failed to apply queue limit for ${username}:`, error.message);
            throw error;
        }
    }
}

module.exports = MikrotikAdapter;
