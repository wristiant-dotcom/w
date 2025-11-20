const WebSocket = require('ws');
const logger = require('../utils/logger');
const OLTManager = require('./manager');
const alertEngine = require('./alerts');

let wssInstance = null;

// Listen to alert events
alertEngine.on('alert', (alertData) => {
    broadcast('olt:alert', alertData);
    logger.info(`Alert broadcasted via WebSocket: ${alertData.message}`);
});

function addClient(ws) {
    logger.info('OLT WS: Client connected');
    ws.on('close', () => {
        logger.info('OLT WS: Client disconnected');
    });

    // Send initial data on connection
    sendInitialData(ws);
}

async function sendInitialData(ws) {
    try {
        // Assuming you have one primary OLT for the main dashboard
        const [olts] = await require('../../config/database').query('SELECT olt_name FROM olt_list LIMIT 1');
        if (olts.length > 0) {
            const result = await OLTManager.getOLTTree(olts[0].olt_name);
            if (result.success && ws.readyState === WebSocket.OPEN) {
                ws.send(JSON.stringify({ event: 'olt:update', data: { olt_name: olts[0].olt_name, data: result.data } }));
            }
        }
    } catch (error) {
        logger.error(`OLT WS: Failed to send initial data: ${error.message}`);
    }
}

function broadcast(eventName, data) {
    if (!wssInstance) return;

    const message = JSON.stringify({ event: eventName, data });
    wssInstance.clients.forEach(client => {
        if (client.readyState === WebSocket.OPEN) {
            client.send(message);
        }
    });
}

function setWss(wss) {
    wssInstance = wss;
}

function startStatsBroadcast(intervalMs = 10000) {
    // Optional: Broadcast stats periodically
    // For now, we rely on scan_complete events from OLTManager
    logger.info(`OLT WS: Stats broadcast configured (${intervalMs}ms)`);
    
    // Could implement periodic stats here if needed
    // setInterval(() => {
    //     broadcast('olt:stats', { ... });
    // }, intervalMs);
}

module.exports = { addClient, broadcast, setWss, startStatsBroadcast };