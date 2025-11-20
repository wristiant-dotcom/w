/**
 * HSGQ EPON OLT Engine
 * Handles command generation and parsing for HSGQ EPON devices
 * 
 * IMPORTANT: HSGQ requires entering configure mode before show commands work
 * The SSH executor must send "configure" first, then execute show commands
 */

const parser = require('./olt.parser.hsgq');
const logger = require('../utils.logger');

/**
 * Get commands to scan all ONUs
 * @returns {object} Command configuration
 */
function cmdScan() {
    return {
        commands: ['show onu-info all'],
        needConfigMode: true
    };
}

/**
 * Parse scan output
 * @param {string} rawOutput - Raw output from show onu-info all
 * @returns {array} Parsed ONU list
 */
function parseScan(rawOutput) {
    return parser.parseOnuInfoAll(rawOutput);
}

/**
 * Get commands to retrieve optical diagnostics for a PON port
 * @param {number} pon - PON port number
 * @returns {object} Command configuration
 */
function cmdOptical(pon) {
    return {
        commands: [`show optical-diag ${pon}`],
        needConfigMode: true
    };
}

/**
 * Parse optical diagnostic output
 * @param {string} rawOutput - Raw output from show optical-diag
 * @returns {array} Parsed optical data
 */
function parseOptical(rawOutput) {
    return parser.parseOpticalDiag(rawOutput);
}

/**
 * Get commands to register a new ONU
 * HSGQ EPON registration commands:
 * - Enter interface configuration for PON port
 * - Add ONU with MAC address
 * - Configure ONU settings
 * 
 * @param {object} params - Registration parameters
 * @param {number} params.pon - PON port number
 * @param {string} params.sn - Serial number (MAC address for EPON)
 * @param {string} params.loid - Logical OID (optional)
 * @param {string} params.name - ONU name (optional)
 * @param {string} params.description - ONU description (optional)
 * @returns {object} Command configuration
 */
function cmdRegister({ pon, sn, loid = null, name = null, description = null }) {
    const commands = [
        `interface epon 0/${pon}`,
        `epon bind-onu mac ${sn.toLowerCase()}`
    ];

    // If name provided, set it (adjust command based on actual HSGQ syntax)
    if (name) {
        // Note: Command syntax may vary, adjust as needed
        commands.push(`epon onu ${pon} name ${name}`);
    }

    // Exit interface configuration
    commands.push('exit');

    return {
        commands,
        needConfigMode: true
    };
}

/**
 * Get commands to enable an ONU
 * @param {object} params - Enable parameters
 * @param {number} params.pon - PON port number
 * @param {number} params.onu - ONU ID
 * @returns {object} Command configuration
 */
function cmdEnable({ pon, onu }) {
    return {
        commands: [
            `interface epon 0/${pon}`,
            `epon onu ${onu} enable`,
            'exit'
        ],
        needConfigMode: true
    };
}

/**
 * Get commands to disable an ONU
 * @param {object} params - Disable parameters
 * @param {number} params.pon - PON port number
 * @param {number} params.onu - ONU ID
 * @returns {object} Command configuration
 */
function cmdDisable({ pon, onu }) {
    return {
        commands: [
            `interface epon 0/${pon}`,
            `epon onu ${onu} disable`,
            'exit'
        ],
        needConfigMode: true
    };
}

/**
 * Get commands to deregister an ONU
 * @param {object} params - Deregister parameters
 * @param {number} params.pon - PON port number
 * @param {number} params.onu - ONU ID
 * @returns {object} Command configuration
 */
function cmdDeregister({ pon, onu }) {
    return {
        commands: [
            `interface epon 0/${pon}`,
            `no epon bind-onu ${onu}`,
            'exit'
        ],
        needConfigMode: true
    };
}

/**
 * Get commands to reboot an ONU
 * @param {object} params - Reboot parameters
 * @param {number} params.pon - PON port number
 * @param {number} params.onu - ONU ID
 * @returns {object} Command configuration
 */
function cmdReboot({ pon, onu }) {
    return {
        commands: [
            `interface epon 0/${pon}`,
            `epon onu ${onu} reboot`,
            'exit'
        ],
        needConfigMode: true
    };
}

/**
 * Get OLT information commands
 * @returns {object} Command configuration
 */
function cmdOltInfo() {
    return {
        commands: ['show version', 'show running-config'],
        needConfigMode: false
    };
}

module.exports = {
    cmdScan,
    parseScan,
    cmdOptical,
    parseOptical,
    cmdRegister,
    cmdEnable,
    cmdDisable,
    cmdDeregister,
    cmdReboot,
    cmdOltInfo,
    vendor: 'HSGQ',
    type: 'epon'
};
