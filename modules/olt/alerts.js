/**
 * OLT Alert Engine
 * Monitors signal quality and generates alerts
 */

const db = require('../../config/database');
const logger = require('../utils/logger');
const EventEmitter = require('events');

class AlertEngine extends EventEmitter {
    constructor() {
        super();
        this.alertCooldowns = new Map(); // Track when alerts were last sent
    }

    /**
     * Check thresholds for an ONU and generate alerts if needed
     */
    async checkONU(onu, oltName, ponId) {
        try {
            // Get alert configurations
            const [configs] = await db.query(`
                SELECT * FROM olt_alert_config
                WHERE enabled = TRUE
                AND (olt_name = ? OR olt_name IS NULL)
                ORDER BY olt_name DESC
            `, [oltName]);

            for (const config of configs) {
                await this.evaluateAlert(onu, oltName, ponId, config);
            }
        } catch (error) {
            logger.error(`Alert check failed for ONU ${onu.sn}: ${error.message}`);
        }
    }

    /**
     * Evaluate a specific alert condition
     */
    async evaluateAlert(onu, oltName, ponId, config) {
        let triggered = false;
        let message = '';
        let severity = 'info';
        let metricValue = null;

        switch (config.alert_type) {
            case 'signal_warning':
                metricValue = onu.rx_power || onu.signal;
                if (metricValue !== null && metricValue < config.threshold_value) {
                    triggered = true;
                    severity = 'warning';
                    message = `Signal warning for ${onu.name || onu.sn}: Rx power ${metricValue.toFixed(2)} dBm (threshold: ${config.threshold_value} dBm)`;
                }
                break;

            case 'signal_critical':
                metricValue = onu.rx_power || onu.signal;
                if (metricValue !== null && metricValue < config.threshold_value) {
                    triggered = true;
                    severity = 'critical';
                    message = `CRITICAL signal for ${onu.name || onu.sn}: Rx power ${metricValue.toFixed(2)} dBm (threshold: ${config.threshold_value} dBm)`;
                }
                break;

            case 'onu_offline':
                if (onu.status === 'offline' || onu.status === 'los') {
                    triggered = true;
                    severity = 'warning';
                    message = `ONU offline: ${onu.name || onu.sn} on PON ${ponId}`;
                    metricValue = 0;
                }
                break;

            case 'temperature_high':
                metricValue = onu.temperature;
                if (metricValue !== null && metricValue > config.threshold_value) {
                    triggered = true;
                    severity = 'warning';
                    message = `High temperature for ${onu.name || onu.sn}: ${metricValue}°C (threshold: ${config.threshold_value}°C)`;
                }
                break;
        }

        if (triggered) {
            // Check cooldown to prevent spam
            const cooldownKey = `${onu.sn}_${config.alert_type}`;
            const lastAlert = this.alertCooldowns.get(cooldownKey);
            const now = Date.now();
            const cooldownMs = (config.cooldown_minutes || 60) * 60 * 1000;

            if (lastAlert && (now - lastAlert) < cooldownMs) {
                // Still in cooldown, skip
                return;
            }

            // Create alert record
            await this.createAlert({
                alert_config_id: config.id,
                sn: onu.sn,
                onu_name: onu.name || onu.sn,
                olt_name: oltName,
                pon_id: ponId,
                alert_type: config.alert_type,
                alert_message: message,
                severity,
                metric_value: metricValue,
                threshold_value: config.threshold_value
            });

            // Update cooldown
            this.alertCooldowns.set(cooldownKey, now);

            // Update ONU alert status
            await db.query(`
                UPDATE onu_list 
                SET alert_status = ?, last_alert_at = NOW()
                WHERE sn = ?
            `, [severity === 'critical' ? 'critical' : 'warning', onu.sn]);

            // Emit event for notification system
            this.emit('alert', {
                config,
                onu,
                oltName,
                ponId,
                message,
                severity,
                metricValue
            });

            logger.warn(`Alert generated: ${message}`);
        } else {
            // Clear alert status if condition is resolved
            await db.query(`
                UPDATE onu_list 
                SET alert_status = 'normal'
                WHERE sn = ? AND alert_status != 'normal'
            `, [onu.sn]);
        }
    }

    /**
     * Create alert history record
     */
    async createAlert(alertData) {
        try {
            await db.query(`
                INSERT INTO olt_alert_history (
                    alert_config_id, sn, onu_name, olt_name, pon_id,
                    alert_type, alert_message, severity,
                    metric_value, threshold_value
                ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
            `, [
                alertData.alert_config_id,
                alertData.sn,
                alertData.onu_name,
                alertData.olt_name,
                alertData.pon_id,
                alertData.alert_type,
                alertData.alert_message,
                alertData.severity,
                alertData.metric_value,
                alertData.threshold_value
            ]);
        } catch (error) {
            logger.error(`Failed to create alert record: ${error.message}`);
        }
    }

    /**
     * Get active alerts summary
     */
    async getActiveSummary() {
        try {
            const [summary] = await db.query(`
                SELECT 
                    severity,
                    COUNT(*) as count
                FROM olt_alert_history
                WHERE acknowledged = FALSE
                AND created_at >= DATE_SUB(NOW(), INTERVAL 24 HOUR)
                GROUP BY severity
            `);

            return summary;
        } catch (error) {
            logger.error(`Failed to get alert summary: ${error.message}`);
            return [];
        }
    }

    /**
     * Acknowledge an alert
     */
    async acknowledgeAlert(alertId, acknowledgedBy) {
        try {
            await db.query(`
                UPDATE olt_alert_history
                SET acknowledged = TRUE, acknowledged_by = ?, acknowledged_at = NOW()
                WHERE id = ?
            `, [acknowledgedBy, alertId]);

            logger.info(`Alert ${alertId} acknowledged by ${acknowledgedBy}`);
        } catch (error) {
            logger.error(`Failed to acknowledge alert: ${error.message}`);
            throw error;
        }
    }

    /**
     * Clear cooldown for testing
     */
    clearCooldown(sn, alertType) {
        const cooldownKey = `${sn}_${alertType}`;
        this.alertCooldowns.delete(cooldownKey);
    }
}

// Singleton instance
const alertEngine = new AlertEngine();

module.exports = alertEngine;