-- OLT Dashboard Enhancement - Database Migrations
-- Created: 2025-11-20
-- Purpose: Add signal history tracking and alert configuration

-- 1. ONU Signal History (Time-Series Data)
CREATE TABLE IF NOT EXISTS onu_signal_history (
    id BIGINT AUTO_INCREMENT PRIMARY KEY,
    sn VARCHAR(128) NOT NULL,
    olt_name VARCHAR(128) NOT NULL,
    pon_id VARCHAR(64) NOT NULL,
    onu_id VARCHAR(64) NOT NULL,
    rx_power DOUBLE,
    tx_power DOUBLE,
    temperature DOUBLE,
    voltage DOUBLE,
    bias_current DOUBLE,
    status VARCHAR(32),
    recorded_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    INDEX idx_sn (sn),
    INDEX idx_olt_pon (olt_name, pon_id),
    INDEX idx_recorded_at (recorded_at),
    INDEX idx_sn_time (sn, recorded_at)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;

-- 2. OLT Alert Configuration
CREATE TABLE IF NOT EXISTS olt_alert_config (
    id INT AUTO_INCREMENT PRIMARY KEY,
    olt_name VARCHAR(128),
    alert_type VARCHAR(64) NOT NULL, -- 'signal_warning', 'signal_critical', 'onu_offline', etc.
    threshold_value DOUBLE,
    enabled BOOLEAN DEFAULT TRUE,
    notification_method VARCHAR(64) DEFAULT 'whatsapp', -- 'whatsapp', 'telegram', 'email', 'webhook'
    recipient VARCHAR(255),
    cooldown_minutes INT DEFAULT 60, -- Prevent alert spam
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
    INDEX idx_olt_name (olt_name),
    INDEX idx_alert_type (alert_type),
    INDEX idx_enabled (enabled)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;

-- 3. Alert History Log
CREATE TABLE IF NOT EXISTS olt_alert_history (
    id BIGINT AUTO_INCREMENT PRIMARY KEY,
    alert_config_id INT,
    sn VARCHAR(128),
    onu_name VARCHAR(255),
    olt_name VARCHAR(128),
    pon_id VARCHAR(64),
    alert_type VARCHAR(64),
    alert_message TEXT,
    severity VARCHAR(32), -- 'info', 'warning', 'critical'
    metric_value DOUBLE,
    threshold_value DOUBLE,
    acknowledged BOOLEAN DEFAULT FALSE,
    acknowledged_by VARCHAR(128),
    acknowledged_at TIMESTAMP NULL,
    sent BOOLEAN DEFAULT FALSE,
    sent_at TIMESTAMP NULL,
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    INDEX idx_sn (sn),
    INDEX idx_olt_name (olt_name),
    INDEX idx_created_at (created_at),
    INDEX idx_acknowledged (acknowledged),
    INDEX idx_severity (severity),
    FOREIGN KEY (alert_config_id) REFERENCES olt_alert_config(id) ON DELETE SET NULL
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;

-- 4. Dashboard User Preferences
CREATE TABLE IF NOT EXISTS olt_dashboard_prefs (
    id INT AUTO_INCREMENT PRIMARY KEY,
    user_id INT,
    refresh_interval INT DEFAULT 30, -- seconds
    default_view VARCHAR(64) DEFAULT 'all', -- 'all', 'online', 'offline', 'warning'
    chart_period VARCHAR(32) DEFAULT '24h', -- '1h', '24h', '7d', '30d'
    alerts_enabled BOOLEAN DEFAULT TRUE,
    sound_alerts BOOLEAN DEFAULT FALSE,
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
    INDEX idx_user_id (user_id)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;

-- 5. Add new columns to onu_list if not exists
ALTER TABLE onu_list 
    ADD COLUMN IF NOT EXISTS temperature DOUBLE,
    ADD COLUMN IF NOT EXISTS voltage DOUBLE,
    ADD COLUMN IF NOT EXISTS bias_current DOUBLE,
    ADD COLUMN IF NOT EXISTS onu_name VARCHAR(255),
    ADD COLUMN IF NOT EXISTS description VARCHAR(255),
    ADD COLUMN IF NOT EXISTS alert_status VARCHAR(32) DEFAULT 'normal', -- 'normal', 'warning', 'critical'
    ADD COLUMN IF NOT EXISTS last_alert_at TIMESTAMP NULL,
    ADD INDEX IF NOT EXISTS idx_alert_status (alert_status),
    ADD INDEX IF NOT EXISTS idx_onu_name (onu_name);

-- 6. Insert default alert configurations
INSERT INTO olt_alert_config (olt_name, alert_type, threshold_value, enabled, notification_method, recipient, cooldown_minutes)
VALUES 
    (NULL, 'signal_warning', -27, TRUE, 'whatsapp', NULL, 60),
    (NULL, 'signal_critical', -30, TRUE, 'whatsapp', NULL, 30),
    (NULL, 'onu_offline', NULL, TRUE, 'whatsapp', NULL, 120),
    (NULL, 'temperature_high', 70, TRUE, 'whatsapp', NULL, 180)
ON DUPLICATE KEY UPDATE id=id;

-- 7. Create cleanup job for old history (retention policy)
-- Keep signal history for 30 days only
CREATE EVENT IF NOT EXISTS cleanup_old_signal_history
ON SCHEDULE EVERY 1 DAY
DO
  DELETE FROM onu_signal_history 
  WHERE recorded_at < DATE_SUB(NOW(), INTERVAL 30 DAY);

-- 8. Create cleanup job for old alerts (retention policy)
-- Keep alert history for 90 days
CREATE EVENT IF NOT EXISTS cleanup_old_alert_history
ON SCHEDULE EVERY 1 DAY
DO
  DELETE FROM olt_alert_history 
  WHERE created_at < DATE_SUB(NOW(), INTERVAL 90 DAY);
