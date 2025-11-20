const RouterOSClient = require('routeros-client').RouterOSClient;
const db = require('../../config/database');
const logger = require('../utils/logger');

class MikrotikRouter {
    /**
     * Connect to Mikrotik router with retry mechanism
     * @param {string} routerName - Router name from database
     * @param {number} retries - Number of retry attempts (default: 3)
     * @returns {Promise<RouterOSClient>} Connected client
     */
    static async connect(routerName, retries = 3) {
        let lastError;
        
        for (let attempt = 1; attempt <= retries; attempt++) {
            try {
                logger.info(`Connecting to router '${routerName}' (attempt ${attempt}/${retries})...`);
                
                // Validate router name
                if (!routerName || routerName === 'undefined' || routerName === 'null') {
                    throw new Error('Invalid router name provided');
                }
                
                const [routers] = await db.query('SELECT * FROM router_list WHERE name = ?', [routerName]);
                if (routers.length === 0) {
                    throw new Error(`Router '${routerName}' not found in database. Please add router first.`);
                }

                const router = routers[0];
                
                // Validate router config
                if (!router.ip) throw new Error('Router IP not configured');
                if (!router.secret) throw new Error('Router password not configured');
                
                logger.debug(`Router config: ${router.ip}:${router.api_port || 8728}, user: ${router.username || 'admin'}`);
                
                logger.debug(`Connecting to ${router.ip}:${router.api_port || 8728}...`);
                
                const client = new RouterOSClient({
                    host: router.ip,
                    user: router.username || 'admin',
                    password: router.secret,
                    port: router.api_port || 8728,
                    timeout: 10000,
                    keepalive: true
                });

                // Connect with timeout
                await Promise.race([
                    client.connect(),
                    new Promise((_, reject) => 
                        setTimeout(() => reject(new Error('Connection timeout')), 10000)
                    )
                ]);
                
                // Wait a bit for client to be fully ready
                await new Promise(resolve => setTimeout(resolve, 500));
                
                // Verify connection with better check
                if (!client || !client.connected) {
                    throw new Error('Client not connected properly');
                }
                
                // Test connection with a simple command
                try {
                    await client.write('/system/identity/print');
                    logger.debug('Connection verified with test command');
                } catch (testError) {
                    throw new Error('Client connected but cannot execute commands');
                }
                
                logger.info(`✅ Connected to ${routerName} successfully`);
                
                // Update router status
                await db.query(
                    'UPDATE router_list SET status = ?, last_update = NOW() WHERE name = ?', 
                    ['online', routerName]
                ).catch(err => logger.warn('Failed to update router status:', err.message));
                
                return client;
                
            } catch (error) {
                lastError = error;
                logger.error(`Connection attempt ${attempt} failed for ${routerName}:`, error.message);
                
                if (attempt < retries) {
                    const delay = attempt * 1000; // Exponential backoff
                    logger.info(`Retrying in ${delay}ms...`);
                    await new Promise(resolve => setTimeout(resolve, delay));
                }
            }
        }
        
        // All retries failed
        logger.error(`❌ Failed to connect to ${routerName} after ${retries} attempts`);
        
        await db.query(
            'UPDATE router_list SET status = ? WHERE name = ?', 
            ['offline', routerName]
        ).catch(() => {});
        
        throw new Error(`Failed to connect to ${routerName}: ${lastError.message}`);
    }
    
    /**
     * Safely close client connection
     * @param {RouterOSClient} client - Client to close
     */
    static async closeConnection(client) {
        if (client && client.connected) {
            try {
                await client.close();
                logger.debug('Connection closed successfully');
            } catch (error) {
                logger.warn('Error closing connection:', error.message);
            }
        }
    }

    /**
     * Get PPPoE users from Mikrotik
     * @param {string} routerName - Router name
     * @returns {Promise<Array>} Array of PPPoE users
     */
    static async getPPPoEUsers(routerName) {
        let client;
        try {
            logger.info(`Fetching PPPoE users from ${routerName}...`);
            
            client = await this.connect(routerName);
            
            // Get PPP secrets
            logger.debug('Executing /ppp/secret/print...');
            const secrets = await client.write('/ppp/secret/print');
            logger.debug(`Got ${secrets.length} PPP secrets`);
            
            // Get active PPP sessions
            logger.debug('Executing /ppp/active/print...');
            const active = await client.write('/ppp/active/print');
            logger.debug(`Got ${active.length} active sessions`);
            
            // Combine data
            const users = secrets.map(secret => {
                const activeSession = active.find(a => a.name === secret.name);
                return {
                    username: secret.name,
                    password: secret.password || '',
                    profile: secret.profile || 'default',
                    disabled: secret.disabled === 'true',
                    status: activeSession ? 'active' : (secret.disabled === 'true' ? 'disabled' : 'offline'),
                    ip_addr: activeSession?.address || null,
                    mac_addr: activeSession?.['caller-id'] || null,
                    uptime: activeSession?.uptime || null,
                    last_online: activeSession ? new Date() : null
                };
            });

            logger.info(`✅ Fetched ${users.length} users (${active.length} active) from ${routerName}`);
            
            await Logger.log('mikrotik', 'sync', `Synced ${users.length} users from ${routerName}`);
            return users;
            
        } catch (error) {
            logger.error(`❌ Failed to get users from ${routerName}:`, error.message);
            await Logger.log('mikrotik', 'error', `Failed to get users from ${routerName}`, { error: error.message });
            throw error;
        } finally {
            await this.closeConnection(client);
        }
    }

    static async syncPPPoEUsers(routerName) {
        try {
            const users = await this.getPPPoEUsers(routerName);
            
            for (const user of users) {
                await db.query(`
                    INSERT INTO pppoe_users (username, password, router, profile, status, ip_addr, mac_addr, last_online)
                    VALUES (?, ?, ?, ?, ?, ?, ?, ?)
                    ON DUPLICATE KEY UPDATE
                    password = VALUES(password),
                    profile = VALUES(profile),
                    status = VALUES(status),
                    ip_addr = VALUES(ip_addr),
                    mac_addr = VALUES(mac_addr),
                    last_online = VALUES(last_online)
                `, [user.username, user.password, routerName, user.profile, user.status, user.ip_addr, user.mac_addr, user.last_online]);
            }

            return { success: true, count: users.length };
        } catch (error) {
            return { success: false, error: error.message };
        }
    }

    static async isolateUser(username, waBot = null) {
        let client;
        try {
            const [users] = await db.query('SELECT router FROM pppoe_users WHERE username = ?', [username]);
            if (users.length === 0) throw new Error('User not found');

            client = await this.connect(users[0].router);
            
            // Get all secrets
            const secrets = await client.write('/ppp/secret/print');
            const secret = secrets.find(s => s.name === username);
            
            if (secret) {
                // Set profile to isolir
                await client.write('/ppp/secret/set', [
                    `=.id=${secret['.id']}`,
                    '=profile=isolir'
                ]);
            }

            await db.query('UPDATE pppoe_users SET status = ? WHERE username = ?', ['disabled', username]);
            await Logger.log('mikrotik', 'isolate', `Isolated user ${username}`);
            
            // Send WhatsApp notification
            if (waBot && waBot.ready) {
                const [user] = await db.query('SELECT phone FROM users WHERE username = ?', [username]);
                if (user.length > 0 && user[0].phone) {
                    await waBot.notifyIsolation(username, user[0].phone);
                }
            }
            
            return { success: true };
        } catch (error) {
            await Logger.log('mikrotik', 'error', `Failed to isolate ${username}`, { error: error.message });
            throw error;
        } finally {
            if (client) {
                try {
                    await client.close();
                } catch (e) {
                    // Ignore close errors
                }
            }
        }
    }

    static async activateUser(username, waBot = null) {
        let client;
        try {
            const [users] = await db.query('SELECT router, profile FROM pppoe_users WHERE username = ?', [username]);
            if (users.length === 0) throw new Error('User not found');

            client = await this.connect(users[0].router);
            
            // Get all secrets
            const secrets = await client.write('/ppp/secret/print');
            const secret = secrets.find(s => s.name === username);
            
            if (secret) {
                // Set profile back to original
                await client.write('/ppp/secret/set', [
                    `=.id=${secret['.id']}`,
                    `=profile=${users[0].profile || 'default'}`
                ]);
            }

            await db.query('UPDATE pppoe_users SET status = ? WHERE username = ?', ['active', username]);
            await Logger.log('mikrotik', 'activate', `Activated user ${username}`);
            
            // Send WhatsApp notification
            if (waBot && waBot.ready) {
                const [user] = await db.query('SELECT phone FROM users WHERE username = ?', [username]);
                if (user.length > 0 && user[0].phone) {
                    await waBot.notifyActivation(username, user[0].phone);
                }
            }
            
            return { success: true };
        } catch (error) {
            await Logger.log('mikrotik', 'error', `Failed to activate ${username}`, { error: error.message });
            throw error;
        } finally {
            if (client) {
                try {
                    await client.close();
                } catch (e) {
                    // Ignore close errors
                }
            }
        }
    }

    /**
     * Get PPPoE secrets
     * @param {string} routerName - Router name
     * @returns {Promise<Array>} Array of PPP secrets
     */
    static async getPPPoESecrets(routerName) {
        let client;
        try {
            logger.debug(`Getting PPPoE secrets from ${routerName}...`);
            client = await this.connect(routerName);
            const secrets = await client.write('/ppp/secret/print');
            logger.debug(`Got ${secrets.length} secrets`);
            return secrets;
        } catch (error) {
            logger.error(`Failed to get PPPoE secrets from ${routerName}:`, error.message);
            throw error;
        } finally {
            await this.closeConnection(client);
        }
    }

    /**
     * Get active PPPoE sessions
     * @param {string} routerName - Router name
     * @returns {Promise<Array>} Array of active sessions
     */
    static async getActivePPPoE(routerName) {
        let client;
        try {
            logger.debug(`Getting active PPPoE sessions from ${routerName}...`);
            client = await this.connect(routerName);
            const active = await client.write('/ppp/active/print');
            logger.debug(`Got ${active.length} active sessions`);
            return active;
        } catch (error) {
            logger.error(`Failed to get active sessions from ${routerName}:`, error.message);
            throw error;
        } finally {
            await this.closeConnection(client);
        }
    }

    /**
     * Get interface statistics
     * @param {string} routerName - Router name
     * @param {string} interfaceName - Interface name
     * @returns {Promise<Object>} Interface stats
     */
    static async getInterfaceStats(routerName, interfaceName) {
        let client;
        try {
            logger.debug(`Getting stats for interface ${interfaceName} from ${routerName}...`);
            client = await this.connect(routerName);
            
            const stats = await client.write('/interface/print', [
                `?name=${interfaceName}`
            ]);
            
            return stats[0] || {};
        } catch (error) {
            logger.error(`Failed to get interface stats from ${routerName}:`, error.message);
            return {}; // Return empty object on error
        } finally {
            await this.closeConnection(client);
        }
    }

    /**
     * Set PPPoE secret
     * @param {string} routerName - Router name
     * @param {string} secretId - Secret ID
     * @param {Object} data - Data to set
     */
    static async setPPPoESecret(routerName, secretId, data) {
        let client;
        try {
            logger.info(`Setting PPPoE secret ${secretId} on ${routerName}...`);
            client = await this.connect(routerName);
            
            const params = [`=.id=${secretId}`];
            Object.keys(data).forEach(key => {
                params.push(`=${key}=${data[key]}`);
            });
            
            await client.write('/ppp/secret/set', params);
            logger.info(`✅ PPPoE secret ${secretId} updated`);
        } catch (error) {
            logger.error(`Failed to set PPPoE secret on ${routerName}:`, error.message);
            throw error;
        } finally {
            await this.closeConnection(client);
        }
    }

    /**
     * Remove active PPPoE session
     * @param {string} routerName - Router name
     * @param {string} sessionId - Session ID
     */
    static async removePPPoEActive(routerName, sessionId) {
        let client;
        try {
            logger.info(`Removing active session ${sessionId} from ${routerName}...`);
            client = await this.connect(routerName);
            await client.write('/ppp/active/remove', [`=.id=${sessionId}`]);
            logger.info(`✅ Session ${sessionId} removed`);
        } catch (error) {
            logger.error(`Failed to remove session from ${routerName}:`, error.message);
            throw error;
        } finally {
            await this.closeConnection(client);
        }
    }

    /**
     * Get queues
     * @param {string} routerName - Router name
     * @returns {Promise<Array>} Array of queues
     */
    static async getQueues(routerName) {
        let client;
        try {
            logger.debug(`Getting queues from ${routerName}...`);
            client = await this.connect(routerName);
            const queues = await client.write('/queue/simple/print');
            logger.debug(`Got ${queues.length} queues`);
            return queues;
        } catch (error) {
            logger.error(`Failed to get queues from ${routerName}:`, error.message);
            throw error;
        } finally {
            await this.closeConnection(client);
        }
    }

    /**
     * Set queue
     * @param {string} routerName - Router name
     * @param {string} queueId - Queue ID
     * @param {Object} data - Queue data
     */
    static async setQueue(routerName, queueId, data) {
        let client;
        try {
            logger.info(`Setting queue ${queueId} on ${routerName}...`);
            client = await this.connect(routerName);
            
            const params = [`=.id=${queueId}`];
            Object.keys(data).forEach(key => {
                params.push(`=${key}=${data[key]}`);
            });
            
            await client.write('/queue/simple/set', params);
            logger.info(`✅ Queue ${queueId} updated`);
        } catch (error) {
            logger.error(`Failed to set queue on ${routerName}:`, error.message);
            throw error;
        } finally {
            await this.closeConnection(client);
        }
    }

    /**
     * Add queue
     * @param {string} routerName - Router name
     * @param {Object} data - Queue data
     */
    static async addQueue(routerName, data) {
        let client;
        try {
            logger.info(`Adding queue on ${routerName}...`);
            client = await this.connect(routerName);
            
            const params = [];
            Object.keys(data).forEach(key => {
                params.push(`=${key}=${data[key]}`);
            });
            
            await client.write('/queue/simple/add', params);
            logger.info(`✅ Queue added successfully`);
        } catch (error) {
            logger.error(`Failed to add queue on ${routerName}:`, error.message);
            throw error;
        } finally {
            await this.closeConnection(client);
        }
    }
}

module.exports = MikrotikRouter;
