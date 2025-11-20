/**
 * HSGQ OLT Parser
 * Parses command outputs from HSGQ EPON OLT devices
 */

const logger = require('../utils.logger');

/**
 * Parse "show onu-info all" output
 * Expected columns: PON/ONU, Mac-Address, Status, Auth, Cfg, Reg-time, ONU-Name, ONU-Desc
 * @param {string} text - Raw command output
 * @returns {array} Array of ONU objects
 */
function parseOnuInfoAll(text) {
    const onus = [];
    
    if (!text) {
        logger.warn('Empty text provided to parseOnuInfoAll');
        return onus;
    }

    const lines = text.split('\n').map(line => line.trim());
    
    // Find the data section (skip header lines with dashes)
    let inDataSection = false;
    
    for (const line of lines) {
        // Skip empty lines and separator lines
        if (!line || line.startsWith('---') || line.startsWith('===')) {
            if (line.startsWith('---')) {
                inDataSection = true;
            }
            continue;
        }
        
        // Skip header line
        if (line.includes('PON/ONU') && line.includes('Mac-Address')) {
            continue;
        }
        
        // Skip summary/total lines
        if (line.includes('Total:') || line.includes('Online:') || line.includes('Offline:')) {
            break;
        }
        
        if (!inDataSection) continue;

        // Parse data line - split by multiple spaces (2 or more)
        const parts = line.split(/\s{2,}/).map(p => p.trim()).filter(p => p);
        
        if (parts.length < 7) {
            logger.debug(`Skipping line with insufficient columns: ${line}`);
            continue;
        }

        try {
            // Parse PON/ONU (e.g., "1/1" => pon=1, onu_id=1)
            const ponOnuMatch = parts[0].match(/^(\d+)\/(\d+)$/);
            if (!ponOnuMatch) {
                logger.debug(`Invalid PON/ONU format: ${parts[0]}`);
                continue;
            }

            const pon = parseInt(ponOnuMatch[1]);
            const onu_id = parseInt(ponOnuMatch[2]);
            const mac = parts[1].toLowerCase();
            const status = parts[2]; // "Online" or "Offline"
            const authorized = parts[3] === 'TRUE';
            const configured = parts[4] === 'TRUE';
            const registered = parts[5]; // datetime string
            const rawName = parts[6];
            const description = parts[7] || '';

            // Handle ONU name fallback
            let name = null;
            if (rawName && rawName !== 'NO-DESCRIPTI' && rawName.trim() !== '') {
                name = rawName;
            }

            onus.push({
                pon,
                onu_id,
                mac,
                status,
                authorized,
                configured,
                registered,
                name,
                description: description !== 'NO-DESCRIPTI' ? description : ''
            });
        } catch (error) {
            logger.warn(`Failed to parse ONU line: ${line}`, { error: error.message });
        }
    }

    logger.info(`Parsed ${onus.length} ONUs from onu-info output`);
    return onus;
}

/**
 * Parse "show optical-diag <port>" output
 * Expected columns: PON/ONU, ONU-Name, Mac-address, Temperature, Voltage, Bias, Tx power, Rx power
 * @param {string} text - Raw command output
 * @returns {array} Array of optical data objects
 */
function parseOpticalDiag(text) {
    const opticals = [];
    
    if (!text) {
        logger.warn('Empty text provided to parseOpticalDiag');
        return opticals;
    }

    const lines = text.split('\n').map(line => line.trim());
    
    let inDataSection = false;
    
    for (const line of lines) {
        // Skip empty lines and separator lines
        if (!line || line.startsWith('---') || line.startsWith('===')) {
            if (line.startsWith('---')) {
                inDataSection = true;
            }
            continue;
        }
        
        // Skip header line
        if (line.includes('PON/ONU') && line.includes('Temperature')) {
            continue;
        }
        
        if (!inDataSection) continue;

        // Parse optical data line
        const parts = line.split(/\s{2,}/).map(p => p.trim()).filter(p => p);
        
        if (parts.length < 7) {
            logger.debug(`Skipping optical line with insufficient columns: ${line}`);
            continue;
        }

        try {
            // Parse PON/ONU
            const ponOnuMatch = parts[0].match(/^(\d+)\/(\d+)$/);
            if (!ponOnuMatch) {
                logger.debug(`Invalid PON/ONU format in optical: ${parts[0]}`);
                continue;
            }

            const pon = parseInt(ponOnuMatch[1]);
            const onu_id = parseInt(ponOnuMatch[2]);
            const name = parts[1];
            const mac = parts[2].toLowerCase();
            
            // Parse temperature (remove °C)
            const tempStr = parts[3].replace(/°C/i, '').trim();
            const temperature = parseFloat(tempStr) || null;
            
            // Parse voltage (remove V)
            const voltStr = parts[4].replace(/V/i, '').trim();
            const voltage = parseFloat(voltStr) || null;
            
            // Parse bias current (remove mA)
            const biasStr = parts[5].replace(/mA/i, '').trim();
            const bias = parseFloat(biasStr) || null;
            
            // Parse TX power (remove dBm)
            const txStr = parts[6].replace(/dBm/i, '').trim();
            const tx_power = parseFloat(txStr) || null;
            
            // Parse RX power (remove dBm)
            const rxStr = parts[7].replace(/dBm/i, '').trim();
            const rx_power = parseFloat(rxStr) || null;

            opticals.push({
                pon,
                onu_id,
                name,
                mac,
                temperature,
                voltage,
                bias,
                tx_power,
                rx_power
            });
        } catch (error) {
            logger.warn(`Failed to parse optical line: ${line}`, { error: error.message });
        }
    }

    logger.info(`Parsed ${opticals.length} optical readings`);
    return opticals;
}

/**
 * Merge ONU info and optical data
 * @param {array} onuList - Array from parseOnuInfoAll
 * @param {array} opticalList - Array from parseOpticalDiag
 * @param {string} oltId - OLT identifier
 * @param {string} vendor - Vendor name (default: HSGQ)
 * @param {string} type - OLT type (default: epon)
 * @returns {array} Merged ONU objects with optical data
 */
function mergeOnuData(onuList, opticalList, oltId, vendor = 'HSGQ', type = 'epon') {
    // Create map of optical data keyed by pon/onu
    const opticalMap = new Map();
    for (const optical of opticalList) {
        const key = `${optical.pon}/${optical.onu_id}`;
        opticalMap.set(key, optical);
    }

    // Merge data
    const merged = onuList.map(onu => {
        const key = `${onu.pon}/${onu.onu_id}`;
        const optical = opticalMap.get(key);

        // Generate name fallback if needed
        let finalName = onu.name;
        if (!finalName && optical && optical.name && optical.name !== 'NO-DESCRIPTI') {
            finalName = optical.name;
        }
        if (!finalName) {
            finalName = `ONU${onu.pon}/${onu.onu_id}`;
        }

        return {
            oltId,
            pon: onu.pon,
            onu_id: onu.onu_id,
            mac: onu.mac,
            name: finalName,
            description: onu.description,
            status: onu.status,
            authorized: onu.authorized,
            configured: onu.configured,
            registered: onu.registered,
            optical: optical ? {
                temperature: optical.temperature,
                voltage: optical.voltage,
                bias: optical.bias,
                tx_power: optical.tx_power,
                rx_power: optical.rx_power
            } : null,
            vendor,
            type
        };
    });

    return merged;
}

module.exports = {
    parseOnuInfoAll,
    parseOpticalDiag,
    mergeOnuData
};
