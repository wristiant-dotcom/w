// OLT Real-time Monitor - Auto polling every 5 seconds
const EventEmitter = require('events');
const logger = require('../utils/logger');
const db = require('../../config/database');

class OLTRealtimeMonitor extends EventEmitter {
    constructor(oltManager) {
        super();
        this.oltManager = oltManager;
        this.pollingInterval = 5000; // 5 seconds
        this.isRunning = false;
        this.intervalId = null;
        this.lastScanData = new Map(); // Store last scan results per OLT
    }

    start() {
        if (this.isRunning) {
            logger.warn('OLT realtime monitor already running');
            return;
        }

        logger.info('🚀 Starting OLT realtime monitor');
        this.isRunning = true;
        
        // Initial scan
        this.scanAllOLTs();
        
        // Start polling
        this.intervalId = setInterval(() => {
            this.scanAllOLTs();
        }, this.pollingInterval);
        
        logger.info(`✅ OLT realtime monitor started (interval: ${this.pollingInterval}ms)`);
    }

    stop() {
        if (!this.isRunning) {
            return;
        }

        logger.info('Stopping OLT realtime monitor');
        this.isRunning = false;
        
        if (this.intervalId) {
            clearInterval(this.intervalId);
            this.intervalId = null;
        }
        
        logger.info('✅ OLT realtime monitor stopped');
    }

    async scanAllOLTs() {
        try {
            // Get all enabled OLTs from database
            const [olts] = await db.query('SELECT * FROM olt_list WHERE status = ?', ['online']);
            
            if (olts.length === 0) {
                logger.debug('No enabled OLTs to scan');
                return;
            }

            logger.debug(`Scanning ${olts.length} OLT(s)`);
            
            for (const olt of olts) {
                try {
                    await this.scanOLT(olt.olt_name);
                } catch (error) {
                    logger.error(`Failed to scan ${olt.olt_name}: ${error.message}`);
                }
            }
        } catch (error) {
            logger.error(`OLT scan cycle failed: ${error.message}`);
        }
    }

    async scanOLT(oltName) {
        try {
            // Trigger scan
            const result = await this.oltManager.scanONU(oltName);
            
            if (!result.success) {
                logger.warn(`Scan failed for ${oltName}`);
                return;
            }

            // Use the direct result from the scan for real-time accuracy and ensure it has the correct structure
            const newOltData = result.tree;
            
            // Detect changes
            const lastData = this.lastScanData.get(oltName);
            const changes = this.detectChanges(lastData, newOltData);
            
            // Store current data for the next comparison
            this.lastScanData.set(oltName, newOltData);
            
            // Emit events
            this.emit('olt_updated', {
                olt_name: oltName,
                data: newOltData,
                changes: changes,
                timestamp: new Date()
            });
            
            if (changes.hasChanges) {
                logger.info(`📊 ${oltName} changes detected: ${changes.summary}`);
                this.emit('olt_changed', {
                    olt_name: oltName,
                    changes: changes
                });
            }
            
        } catch (error) {
            logger.error(`Scan error for ${oltName}: ${error.message}`);
            this.emit('olt_error', {
                olt_name: oltName,
                error: error.message
            });
        }
    }

    detectChanges(oldData, newData) {
        const changes = {
            hasChanges: false,
            summary: '',
            newONUs: [],
            removedONUs: [],
            statusChanged: [],
            totalChange: 0
        };

        if (!oldData || !Array.isArray(oldData.pon) || !newData || !Array.isArray(newData.pon)) {
            return changes;
        }

        // Compare each PON
        for (const newPon of newData.pon || []) {
            const oldPon = oldData.pon.find(p => p.pon_id === newPon.pon_id);
            
            if (!oldPon) continue;

            // Check total count change
            if (oldPon.total_ont !== newPon.total_ont) {
                changes.hasChanges = true;
                changes.totalChange += (newPon.total_ont - oldPon.total_ont);
            }

            // Check individual ONUs
            const oldONUs = new Map((oldPon.onts || []).map(o => [o.sn || o.serial, o]));
            const newONUs = new Map((newPon.onts || []).map(o => [o.sn || o.serial, o]));

            for (const [sn, onu] of newONUs) {
                if (!oldONUs.has(sn)) {
                    changes.hasChanges = true;
                    changes.newONUs.push({ pon: newPon.pon_id, sn, onu });
                }
            }

            // Find removed ONUs
            for (const [sn, onu] of oldONUs) {
                if (!newONUs.has(sn)) {
                    changes.hasChanges = true;
                    changes.removedONUs.push({ pon: newPon.pon_id, sn, onu });
                }
            }

            // Find status changes
            for (const [sn, newOnu] of newONUs) {
                const oldOnu = oldONUs.get(sn);
                if (oldOnu && oldOnu.status !== newOnu.status) {
                    changes.hasChanges = true;
                    changes.statusChanged.push({
                        pon: newPon.pon_id,
                        sn,
                        oldStatus: oldOnu.status,
                        newStatus: newOnu.status
                    });
                }
            }
        }

        // Build summary
        const parts = [];
        if (changes.newONUs.length > 0) parts.push(`+${changes.newONUs.length} new`);
        if (changes.removedONUs.length > 0) parts.push(`-${changes.removedONUs.length} removed`);
        if (changes.statusChanged.length > 0) parts.push(`${changes.statusChanged.length} status changed`);
        changes.summary = parts.join(', ');

        return changes;
    }

    setPollingInterval(ms) {
        this.pollingInterval = ms;
        if (this.isRunning) {
            this.stop();
            this.start();
        }
        logger.info(`Polling interval updated to ${ms}ms`);
    }
}

module.exports = OLTRealtimeMonitor;