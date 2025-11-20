/**
 * OLT CLI Parser
 * Parses HSGQ EPON OLT CLI output into structured JSON
 */

/**
 * Parse "show onu-info all" command output
 * @param {string} cliOutput - Raw CLI output from OLT
 * @returns {object} Parsed ONU data
 */
function parseOnuInfo(cliOutput) {
    const lines = cliOutput.split('\n');
    const onus = [];
    
    let inDataSection = false;
    let headerSeen = false;
    
    for (const line of lines) {
        const trimmed = line.trim();
        
        // Skip empty lines
        if (trimmed.length === 0) continue;
        
        // Skip command echo
        if (trimmed.includes('show onu-info') || trimmed.includes('OLT_HSGQ_4PORT')) {
            continue;
        }
        
        // Detect header line
        if (trimmed.startsWith('PON/ONU')) {
            headerSeen = true;
            continue;
        }
        
        // Detect separator
        if (trimmed.match(/^-{4,}/)) {
            if (headerSeen && !inDataSection) {
                inDataSection = true;
            }
            continue;
        }
        
        // End data section at Total line
        if (trimmed.startsWith('Total:')) {
            inDataSection = false;
            break;
        }
        
        if (!inDataSection) continue;
        
        // Parse data line
        // Format: 1/1 ec:82:63:1f:04:a2 Online TRUE TRUE 2025/11/19 13:39:28 WNC_EK_11_TK NO-DESCRIPTI
        const parts = trimmed.split(/\s+/);
        
        if (parts.length >= 7) {
            const [ponOnu, mac, status, auth, cfg, date, time, ...nameParts] = parts;
            
            // Parse PON/ONU
            const [ponId, onuId] = ponOnu.split('/');
            
            // Reconstruct name and description
            const nameIndex = 7;
            const name = parts[nameIndex] || 'Unknown';
            const description = parts.slice(nameIndex + 1).join(' ') || 'NO-DESCRIPTION';
            
            onus.push({
                pon_id: ponId,
                onu_id: onuId,
                mac: mac.toLowerCase(),
                status: status.toLowerCase(),
                auth: auth === 'TRUE',
                cfg: cfg === 'TRUE',
                registered: `${date} ${time}`,
                name,
                description,
                sn: null // Will be populated from optical data if available
            });
        }
    }
    
    return {
        success: true,
        count: onus.length,
        data: onus
    };
}

/**
 * Parse "show optical-rssi <port>" command output
 * @param {string} cliOutput - Raw CLI output from OLT
 * @param {string} ponPort - PON port number (e.g., "1", "2")
 * @returns {object} Parsed optical diagnostic data
 */
function parseOpticalRssi(cliOutput, ponPort = null) {
    const lines = cliOutput.split('\n');
    const opticalData = [];
    
    let inDataSection = false;
    let headerSeen = false;
    
    for (const line of lines) {
        const trimmed = line.trim();
        
        // Skip empty lines
        if (trimmed.length === 0) continue;
        
        // Skip command echo
        if (trimmed.includes('show optical') || trimmed.includes('OLT_HSGQ_4PORT')) {
            continue;
        }
        
        // Detect header line
        if (trimmed.startsWith('PON/ONU')) {
            headerSeen = true;
            continue;
        }
        
        // Detect separator
        if (trimmed.match(/^-{4,}/)) {
            if (headerSeen && !inDataSection) {
                inDataSection = true;
            }
            continue;
        }
        
        if (!inDataSection) continue;
        
        // Parse data line
        // Format: 1/1 WNC_EK_11_TK ec:82:63:1f:04:a2 39 °C 3.24 V 17 mA 1.9399 dBm -4.6206 dBm
        const parts = trimmed.split(/\s+/);
        
        if (parts.length >= 12) {
            const ponOnu = parts[0];
            const name = parts[1];
            const mac = parts[2];
            const temperature = parseFloat(parts[3]);
            const voltage = parseFloat(parts[5]);
            const biasCurrent = parseFloat(parts[7]);
            const txPower = parseFloat(parts[9]);
            const rxPower = parseFloat(parts[11]);
            
            const [ponId, onuId] = ponOnu.split('/');
            
            opticalData.push({
                pon_id: ponId,
                onu_id: onuId,
                name,
                mac: mac.toLowerCase(),
                temperature,
                voltage,
                bias_current: biasCurrent,
                tx_power: txPower,
                rx_power: rxPower,
                signal_quality: getSignalQuality(rxPower)
            });
        }
    }
    
    return {
        success: true,
        pon_port: ponPort,
        count: opticalData.length,
        data: opticalData
    };
}

/**
 * Determine signal quality based on Rx power
 * @param {number} rxPower - Received power in dBm
 * @returns {string} Quality rating
 */
function getSignalQuality(rxPower) {
    if (rxPower === null || typeof rxPower !== 'number') return 'unknown';
    if (rxPower >= -15) return 'excellent';
    if (rxPower >= -20) return 'good';
    if (rxPower >= -25) return 'fair';
    if (rxPower >= -27) return 'poor';
    if (rxPower >= -30) return 'critical';
    return 'los'; // Loss of signal
}

/**
 * Merge ONU info with optical diagnostics
 * @param {object} onuInfo - Parsed ONU info
 * @param {object} opticalData - Parsed optical data
 * @returns {object} Merged data
 */
function mergeData(onuInfo, opticalData) {
    const merged = [];
    
    // Create lookup map from optical data
    const opticalMap = {};
    if (opticalData && opticalData.data) {
        for (const opt of opticalData.data) {
            const key = `${opt.pon_id}/${opt.onu_id}`;
            opticalMap[key] = opt;
        }
    }
    
    // Merge with ONU info
    if (onuInfo && onuInfo.data) {
        for (const onu of onuInfo.data) {
            const key = `${onu.pon_id}/${onu.onu_id}`;
            const optical = opticalMap[key] || {};
            
            merged.push({
                ...onu,
                optical: {
                    temperature: optical.temperature || null,
                    voltage: optical.voltage || null,
                    bias_current: optical.bias_current || null,
                    tx_power: optical.tx_power || null,
                    rx_power: optical.rx_power || null,
                    signal_quality: optical.signal_quality || 'unknown'
                }
            });
        }
    }
    
    return {
        success: true,
        count: merged.length,
        data: merged
    };
}

/**
 * Generate OLT tree structure compatible with existing dashboard
 * @param {string} oltName - OLT name
 * @param {object} mergedData - Merged ONU + optical data
 * @returns {object} Tree structure
 */
function generateTree(oltName, mergedData) {
    const ponMap = {};
    
    // Group by PON port
    if (mergedData && mergedData.data) {
        for (const onu of mergedData.data) {
            const ponId = onu.pon_id;
            
            if (!ponMap[ponId]) {
                ponMap[ponId] = {
                    pon_id: ponId,
                    onts: [],
                    total_ont: 0,
                    online: 0,
                    los: 0
                };
            }
            
            ponMap[ponId].onts.push({
                pon_id: ponId,
                onu_id: onu.onu_id,
                sn: onu.sn,
                mac: onu.mac,
                name: onu.name,
                status: onu.status,
                optical: onu.optical,
                rx_power: onu.optical.rx_power,
                tx_power: onu.optical.tx_power,
                temperature: onu.optical.temperature,
                registered: onu.registered
            });
            
            ponMap[ponId].total_ont++;
            if (onu.status === 'online') {
                ponMap[ponId].online++;
            } else {
                ponMap[ponId].los++;
            }
        }
    }
    
    return {
        olt_name: oltName,
        data: {
            pon: Object.values(ponMap)
        }
    };
}

module.exports = {
    parseOnuInfo,
    parseOpticalRssi,
    mergeData,
    generateTree,
    getSignalQuality
};
