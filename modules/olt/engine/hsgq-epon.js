const { NodeSSH } = require('node-ssh');
const logger = require('../../utils/logger');

function parseOnuInfo(cliOutput) {
    const onuMap = new Map();
    const lines = cliOutput.split(/\r?\n/);

    for (const line of lines) {
        const trimmedLine = line.trim();
        // A valid line contains a PON/ONU index and a MAC address
        if (!/(\d+\/\d+)\s+([0-9a-fA-F:]{17})/.test(trimmedLine)) {
            continue;
        }

        const parts = trimmedLine.split(/\s+/).filter(Boolean);
        if (parts.length < 8) continue; // PON/ONU, MAC, Status, Auth, Cfg, Date, Time, Name

        const [pon, onuIndex] = parts[0].split('/');
        const mac = parts[1];
        const sn = mac.replace(/:/g, '').toUpperCase();

        // Combine date and time for registration timestamp
        const registered = `${parts[5]} ${parts[6]}`;

        // Combine remaining parts for name and description
        const remainingParts = parts.slice(7);
        const descIndex = remainingParts.findIndex(p => p.toUpperCase().startsWith('NO-DESCRIPTI'));
        let name = `ONU${pon}/${onuIndex}`; // Default generated name
        let description = "";

        if (descIndex !== -1) {
            name = remainingParts.slice(0, descIndex).join(' ');
            description = remainingParts.slice(descIndex).join(' ');
        } else if (remainingParts.length > 0) {
            name = remainingParts.join(' ');
        }

        // Normalize name if it's empty or a placeholder
        if (!name || name.trim() === '' || name.toUpperCase() === 'NO-DESCRIPTI') {
            name = null; // Set to null so manager.js can apply fallback logic (DB -> Generate)
        }

        const onuData = {
            sn: sn,
            pon_id: parseInt(pon, 10),
            onu_id: parseInt(onuIndex, 10),
            mac: mac,
            name: name,
            description: description.toUpperCase().startsWith('NO-DESCRIPTI') ? "" : description,
            status: parts[2], // Keep original case for now, e.g., "Online"
            authorized: parts[3].toUpperCase() === 'TRUE',
            cfg: parts[4].toUpperCase() === 'TRUE', // Renamed from 'configured' to match spec
            registered: registered,
            optical: { // Initialize optical data
                temperature: null,
                voltage: null,
                bias: null,
                tx_power: null,
                rx_power: null,
            },
            vendor: "HSGQ",
            type: "EPON"
        };
        onuMap.set(mac, onuData);
    }
    return onuMap;
}

function parseOpticalDiag(cliOutput) {
    const opticalMap = new Map();
    const lines = cliOutput.split(/\r?\n/);

    for (const line of lines) {
        const trimmedLine = line.trim();
        // A valid line contains a PON/ONU index and a MAC address
        if (!/(\d+\/\d+)\s+.+\s+([0-9a-fA-F:]{17})/.test(trimmedLine)) {
            continue;
        }

        const parts = trimmedLine.split(/\s+/).filter(Boolean);
        if (parts.length < 5) continue;

        const mac = parts[2];
        if (!mac) continue;

        // Extract numeric values based on their units
        const tempMatch = trimmedLine.match(/(\d+\.?\d*)\s*°C/);
        const voltMatch = trimmedLine.match(/(\d+\.\d+)\s*V/);
        const biasMatch = trimmedLine.match(/(\d+)\s*mA/);
        const powerMatches = [...trimmedLine.matchAll(/(-?\d+\.\d+)\s*dBm/g)];

        const opticalData = {
            temperature: tempMatch ? parseFloat(tempMatch[1]) : null,
            voltage: voltMatch ? parseFloat(voltMatch[1]) : null,
            bias: biasMatch ? parseInt(biasMatch[1], 10) : null,
            // Tx Power is the first dBm value, Rx Power is the second
            tx_power: powerMatches.length > 1 ? parseFloat(powerMatches[0][1]) : null,
            rx_power: powerMatches.length > 1 ? parseFloat(powerMatches[1][1]) : null,
        };

        opticalMap.set(mac, opticalData);
    }
    return opticalMap;
}

class HSGQEPONEngine {
    constructor(config) {
        this.config = {
            host: config.ip,
            port: config.port || 22,
            username: config.username,
            password: config.password,
            // Default to 8 PON ports as per requirement
            pon_ports: config.pon_ports || [1, 2, 3, 4, 5, 6, 7, 8],
        };
    }

    async probe() {
        try {
            // Use a temporary instance for probing so we don't dispose the main one
            const probeSsh = new NodeSSH();
            await probeSsh.connect(this.config);
            logger.debug(`[HSGQ-Engine] Probe successful for ${this.config.host}`);
            probeSsh.dispose();
            return { success: true };
        } catch (error) {
            logger.error(`[HSGQ-Engine] Probe failed for ${this.config.host}: ${error.message}`);
            return { success: false, error: error.message };
        }
    }

    // Helper to execute a command on the interactive shell
    async _executeCommand(shell, command, timeout = 15000) {
        return new Promise((resolve) => {
            let output = '';
            let commandTimeout;
            let overallTimeout;

            const listener = (data) => {
                output += data.toString();
                clearTimeout(commandTimeout);
                commandTimeout = setTimeout(() => {
                    clearTimeout(overallTimeout);
                    shell.off('data', listener);
                    resolve(output);
                }, 500);
            };

            shell.on('data', listener);
            shell.write(`${command}\n`); // Send command with newline

            overallTimeout = setTimeout(() => {
                clearTimeout(commandTimeout);
                shell.off('data', listener);
                logger.warn(`[HSGQ-Engine] Overall timeout for command: ${command}`);
                resolve(output); // Resolve with what we have on timeout
            }, timeout);
        });
    }

    async scan() {
        let shell;
        const ssh = new NodeSSH(); // Use a new instance for each scan
        try {
            logger.debug('[HSGQ-Engine] Creating new SSH instance for scan...');
            await ssh.connect(this.config);
            logger.debug('[HSGQ-Engine] SSH Connected.');
            shell = await ssh.requestShell();
            logger.debug('[HSGQ-Engine] Shell requested.');

            // Add a small delay to ensure the shell is ready
            await new Promise(resolve => setTimeout(resolve, 500));

            // Enter configure mode
            await this._executeCommand(shell, 'configure', 5000);

            // --- Step 1: Get all ONU info ---
            let onuInfoOutput;
            logger.debug('[HSGQ-Engine] Executing "show onu-info all"...');
            onuInfoOutput = await this._executeCommand(shell, 'show onu-info all', 30000); // 30s timeout for potentially large output

            if (!onuInfoOutput) {
                throw new Error('Failed to get any output from "show onu-info all"');
            }

            const allOnusMap = parseOnuInfo(onuInfoOutput);
            logger.debug(`[HSGQ-Engine] Parsed ${allOnusMap.size} ONUs from 'show onu-info all'`);

            if (allOnusMap.size === 0) {
                logger.warn('[HSGQ-Engine] Parser found 0 ONUs. The OLT might be empty or the CLI output format has changed.');
            }

            // --- Step 2: Get optical diagnostics for each PON port ---
            for (const ponId of this.config.pon_ports) {
                try {
                    logger.debug(`[HSGQ-Engine] Getting optical data for PON ${ponId}...`);
                    let opticalDiagOutput = await this._executeCommand(shell, `show optical-diag ${ponId}`, 20000);

                    if (!opticalDiagOutput) {
                        logger.warn(`[HSGQ-Engine] No output for optical-diag on PON ${ponId}. Skipping.`);
                        continue;
                    }

                    const opticalDataMap = parseOpticalDiag(opticalDiagOutput);

                    // --- Step 3: Merge optical data into the main ONU map ---
                    for (const [mac, opticalData] of opticalDataMap.entries()) {
                        if (allOnusMap.has(mac)) {
                            allOnusMap.get(mac).optical = opticalData;
                        }
                    }
                } catch (e) {
                    logger.error(`[HSGQ-Engine] Error getting optical-diag for PON ${ponId}: ${e.message}`);
                }
            }

            // --- Step 4: Structure the data into the final tree format as required by manager.js ---
            const tree = { pon: [] };
            const pons = {};
            for (let onu of allOnusMap.values()) {
                // Add signal property for backward compatibility with other modules if needed
                onu.signal = onu.optical.rx_power;

                if (!pons[onu.pon_id]) {
                    pons[onu.pon_id] = {
                        pon_id: onu.pon_id,
                        onts: [],
                    };
                }
                pons[onu.pon_id].onts.push(onu);
            }
            for (const ponData of Object.values(pons)) {
                ponData.total_ont = ponData.onts.length; // For manager.js countONUs
                ponData.online = ponData.onts.filter(o => o.status === 'Online').length;
                ponData.los = ponData.onts.filter(o => o.status !== 'Online').length;
                tree.pon.push(ponData);
            }
            
            // Sort PONs by ID
            tree.pon.sort((a, b) => a.pon_id - b.pon_id);
            logger.info(`[HSGQ-Engine] Scan finished successfully. Found ${allOnusMap.size} total ONUs.`);

            return { success: true, tree };

        } catch (error) {
            // This will now catch the specific error from the try...catch blocks above
            logger.error(`[HSGQ-Engine] Scan failed critically: ${error.message}`);
            return { success: false, error: error.message };
        } finally {
            if (shell) {
                shell.end();
            }
            if (ssh.isConnected()) {
                ssh.dispose();
            }
        }
    }
}

module.exports = HSGQEPONEngine;