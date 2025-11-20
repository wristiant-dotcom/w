/**
 * SSH Executor utility
 * Handles SSH connections to OLT devices with configure mode support
 */

const { Client } = require('ssh2');
const logger = require('./utils.logger');

/**
 * Execute commands on OLT via SSH
 * @param {object} olt - OLT configuration {host, port, username, password}
 * @param {array} commands - Array of commands to execute
 * @param {object} options - Execution options
 * @param {boolean} options.needConfigMode - Whether to enter configure mode
 * @param {number} options.timeout - Command timeout in ms
 * @param {string} options.configCommand - Command to enter config mode (default: 'configure')
 * @returns {Promise<object>} Command outputs mapped by command
 */
async function execCommands(olt, commands, options = {}) {
    const {
        needConfigMode = false,
        timeout = 10000,
        configCommand = 'configure',
        promptTimeout = 2000
    } = options;

    return new Promise((resolve, reject) => {
        const conn = new Client();
        const outputs = {};
        let currentOutput = '';
        let commandIndex = -1;
        let inConfigMode = false;
        let isExecutingCommands = false;

        const timer = setTimeout(() => {
            conn.end();
            reject(new Error('SSH execution timeout'));
        }, timeout);

        conn.on('ready', () => {
            logger.debug(`SSH connected to ${olt.host}`);
            
            conn.shell((err, stream) => {
                if (err) {
                    clearTimeout(timer);
                    conn.end();
                    return reject(err);
                }

                stream.on('close', () => {
                    clearTimeout(timer);
                    conn.end();
                    resolve(outputs);
                });

                stream.on('data', (data) => {
                    const text = data.toString();
                    currentOutput += text;

                    logger.debug(`Received: ${text.substring(0, 100)}...`);

                    // Wait for initial prompt
                    if (!isExecutingCommands && (text.includes('#') || text.includes('>'))) {
                        isExecutingCommands = true;
                        
                        if (needConfigMode) {
                            logger.debug('Entering configure mode');
                            stream.write(`${configCommand}\n`);
                        } else {
                            // Start executing commands
                            executeNextCommand();
                        }
                    }
                    // Detect config mode prompt
                    else if (!inConfigMode && needConfigMode && text.includes('(config)#')) {
                        logger.debug('Entered configure mode');
                        inConfigMode = true;
                        currentOutput = '';
                        executeNextCommand();
                    }
                    // Detect command completion (prompt returned)
                    else if (isExecutingCommands && commandIndex >= 0 && (text.includes('#') || text.includes('>'))) {
                        // Save output for current command
                        if (commandIndex < commands.length) {
                            outputs[commands[commandIndex]] = currentOutput;
                            logger.debug(`Command ${commandIndex + 1}/${commands.length} completed`);
                        }
                        currentOutput = '';
                        
                        // Execute next command or exit
                        setTimeout(() => {
                            executeNextCommand();
                        }, 100);
                    }
                });

                function executeNextCommand() {
                    commandIndex++;
                    
                    if (commandIndex >= commands.length) {
                        // All commands executed, exit
                        if (inConfigMode) {
                            logger.debug('Exiting configure mode');
                            stream.write('end\n');
                            setTimeout(() => {
                                stream.write('exit\n');
                            }, 200);
                        } else {
                            stream.write('exit\n');
                        }
                        return;
                    }

                    const cmd = commands[commandIndex];
                    logger.debug(`Executing command ${commandIndex + 1}: ${cmd}`);
                    stream.write(`${cmd}\n`);
                }

                stream.stderr.on('data', (data) => {
                    logger.warn('SSH stderr:', data.toString());
                });
            });
        });

        conn.on('error', (err) => {
            clearTimeout(timer);
            logger.error('SSH connection error:', { host: olt.host, error: err.message });
            reject(err);
        });

        // Connect
        conn.connect({
            host: olt.host,
            port: olt.port || 22,
            username: olt.username,
            password: olt.password,
            readyTimeout: timeout,
            keepaliveInterval: 5000
        });
    });
}

/**
 * Test SSH connection to OLT
 * @param {object} olt - OLT configuration
 * @returns {Promise<boolean>} Connection success
 */
async function testConnection(olt) {
    try {
        await execCommands(olt, ['show version'], { timeout: 5000 });
        return true;
    } catch (error) {
        logger.error('SSH connection test failed:', { host: olt.host, error: error.message });
        return false;
    }
}

module.exports = {
    execCommands,
    testConnection
};
