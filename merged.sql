======================================================================
  MERGED .SQL FILES
  Generated: 2025-11-19T11:01:09.234Z
  Test Mode: DISABLED
  Total Files: 5
======================================================================


──────────────────────────────────────────────────────────────────────
--- File: add-mac-column.sql ---
--- Lines: 13 ---
──────────────────────────────────────────────────────────────────────

-- Add MAC address column to onu_list table
ALTER TABLE onu_list ADD COLUMN mac VARCHAR(20) AFTER sn;
ALTER TABLE onu_list ADD COLUMN onu_id VARCHAR(20) AFTER pon_id;
ALTER TABLE onu_list ADD COLUMN rx_power DECIMAL(5,2) AFTER `signal`;
ALTER TABLE onu_list ADD COLUMN tx_power DECIMAL(5,2) AFTER rx_power;

-- Add index for faster lookups
ALTER TABLE onu_list ADD INDEX idx_mac (mac);
ALTER TABLE onu_list ADD INDEX idx_onu_id (onu_id);

-- Show updated structure
DESCRIBE onu_list;



──────────────────────────────────────────────────────────────────────
--- File: add-olt-ports.sql ---
--- Lines: 22 ---
──────────────────────────────────────────────────────────────────────

-- Add port columns to olt_list table
USE smartnet_isp;

-- Check if columns exist and add if not
ALTER TABLE olt_list 
ADD COLUMN IF NOT EXISTS ssh_port INT DEFAULT 22 AFTER ip,
ADD COLUMN IF NOT EXISTS snmp_port INT DEFAULT 161 AFTER ssh_port,
ADD COLUMN IF NOT EXISTS telnet_port INT DEFAULT 23 AFTER snmp_port,
ADD COLUMN IF NOT EXISTS snmp_community VARCHAR(50) DEFAULT 'public' AFTER telnet_port;

-- Show updated structure
DESCRIBE olt_list;

-- Update existing OLT to fix IP
UPDATE olt_list 
SET ip = '103.195.65.157', 
    ssh_port = 22 
WHERE olt_name = 'olt1' AND ip LIKE '%:8080%';

-- Show updated data
SELECT olt_name, vendor, ip, ssh_port, snmp_port, username, status FROM olt_list;



──────────────────────────────────────────────────────────────────────
--- File: database\schema.sql ---
--- Lines: 242 ---
──────────────────────────────────────────────────────────────────────

-- GembokBill-Style Database Schema
-- No FK constraints, flat tables, fast lookup

CREATE DATABASE IF NOT EXISTS smartnet_isp;
USE smartnet_isp;

-- 1. Users table (admin & customer)
CREATE TABLE IF NOT EXISTS users (
    id INT AUTO_INCREMENT PRIMARY KEY,
    name VARCHAR(100) NOT NULL,
    username VARCHAR(50) UNIQUE NOT NULL,
    password VARCHAR(255) NOT NULL,
    role ENUM('admin','customer') DEFAULT 'customer',
    phone VARCHAR(20),
    email VARCHAR(100),
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    INDEX idx_username (username),
    INDEX idx_role (role)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;

-- 2. PPPoE Users table
CREATE TABLE IF NOT EXISTS pppoe_users (
    id INT AUTO_INCREMENT PRIMARY KEY,
    username VARCHAR(128) UNIQUE NOT NULL,
    password VARCHAR(255) NOT NULL,
    profile VARCHAR(64),
    router VARCHAR(128),
    interface VARCHAR(64),
    ont_sn VARCHAR(128),
    ip_addr VARCHAR(45),
    mac_addr VARCHAR(32),
    status ENUM('active','offline','suspended') DEFAULT 'offline',
    package VARCHAR(64),
    daily_usage JSON,
    monthly_usage JSON,
    total_rx BIGINT DEFAULT 0,
    total_tx BIGINT DEFAULT 0,
    last_seen TIMESTAMP NULL,
    last_uptime VARCHAR(64),
    extra JSON,
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    INDEX idx_username (username),
    INDEX idx_router (router),
    INDEX idx_ont_sn (ont_sn),
    INDEX idx_status (status)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;

-- 3. Router List
CREATE TABLE IF NOT EXISTS router_list (
    id INT AUTO_INCREMENT PRIMARY KEY,
    name VARCHAR(50) UNIQUE NOT NULL,
    ip VARCHAR(50) NOT NULL,
    api_port INT DEFAULT 8728,
    username VARCHAR(50) DEFAULT 'admin',
    secret VARCHAR(100) NOT NULL,
    status ENUM('online','offline') DEFAULT 'offline',
    last_update DATETIME,
    INDEX idx_name (name),
    INDEX idx_status (status)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;

-- 4. OLT List
CREATE TABLE IF NOT EXISTS olt_list (
    id INT AUTO_INCREMENT PRIMARY KEY,
    olt_name VARCHAR(128) UNIQUE NOT NULL,
    vendor VARCHAR(64),
    ip VARCHAR(45) NOT NULL,
    ssh_port INT DEFAULT 22,
    snmp_port INT DEFAULT 161,
    telnet_port INT DEFAULT 23,
    username VARCHAR(64),
    password VARCHAR(255),
    model VARCHAR(64),
    type ENUM('gpon','epon') DEFAULT 'gpon',
    status VARCHAR(32) DEFAULT 'offline',
    last_scan TIMESTAMP NULL,
    extra JSON,
    INDEX idx_olt_name (olt_name),
    INDEX idx_type (type)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;

-- 5. PON List
CREATE TABLE IF NOT EXISTS pon_list (
    id INT AUTO_INCREMENT PRIMARY KEY,
    olt_name VARCHAR(128) NOT NULL,
    pon_id VARCHAR(64) NOT NULL,
    status VARCHAR(32) DEFAULT 'active',
    last_update TIMESTAMP NULL,
    extra JSON,
    UNIQUE KEY unique_pon (olt_name, pon_id),
    INDEX idx_olt_name (olt_name),
    INDEX idx_pon_id (pon_id)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;

-- 6. ONU List
CREATE TABLE IF NOT EXISTS onu_list (
    id INT AUTO_INCREMENT PRIMARY KEY,
    sn VARCHAR(128) UNIQUE NOT NULL,
    mac VARCHAR(64),
    olt_name VARCHAR(128),
    pon_id VARCHAR(64),
    onu_id VARCHAR(64),
    pppoe_user VARCHAR(128),
    `signal` DOUBLE,
    rx_power DOUBLE,
    tx_power DOUBLE,
    `status` VARCHAR(32) DEFAULT 'offline',
    uptime VARCHAR(64),
    last_online TIMESTAMP NULL,
    signal_history JSON,
    location_lat DOUBLE,
    location_lng DOUBLE,
    odp VARCHAR(64),
    odc VARCHAR(64),
    extra JSON,
    INDEX idx_sn (sn),
    INDEX idx_olt_name (olt_name),
    INDEX idx_pon_id (pon_id),
    INDEX idx_pppoe_user (pppoe_user),
    INDEX idx_status (`status`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;

-- 7. Billing
CREATE TABLE IF NOT EXISTS billing (
    id INT AUTO_INCREMENT PRIMARY KEY,
    invoice_id VARCHAR(50) UNIQUE NOT NULL,
    username VARCHAR(50) NOT NULL,
    amount DECIMAL(10,2) NOT NULL,
    month VARCHAR(7) NOT NULL,
    status ENUM('unpaid','paid','overdue') DEFAULT 'unpaid',
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    pdf_url VARCHAR(255),
    INDEX idx_invoice_id (invoice_id),
    INDEX idx_username (username),
    INDEX idx_month (month),
    INDEX idx_status (status)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;

-- 8. Payments
CREATE TABLE IF NOT EXISTS payments (
    id INT AUTO_INCREMENT PRIMARY KEY,
    payment_id VARCHAR(50) UNIQUE NOT NULL,
    invoice_id VARCHAR(50) NOT NULL,
    username VARCHAR(50) NOT NULL,
    method VARCHAR(50),
    amount DECIMAL(10,2) NOT NULL,
    date DATETIME DEFAULT CURRENT_TIMESTAMP,
    status ENUM('pending','success','failed') DEFAULT 'pending',
    raw_data JSON,
    INDEX idx_payment_id (payment_id),
    INDEX idx_invoice_id (invoice_id),
    INDEX idx_username (username)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;

-- 9. Logs
CREATE TABLE IF NOT EXISTS logs (
    id INT AUTO_INCREMENT PRIMARY KEY,
    source VARCHAR(50),
    type VARCHAR(50),
    message TEXT,
    data JSON,
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    INDEX idx_source (source),
    INDEX idx_type (type),
    INDEX idx_created_at (created_at)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;

-- 10. Settings
CREATE TABLE IF NOT EXISTS settings (
    id INT AUTO_INCREMENT PRIMARY KEY,
    `key` VARCHAR(100) UNIQUE NOT NULL,
    `value` TEXT,
    INDEX idx_key (`key`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;

-- 11. PPPoE Disconnect Events
CREATE TABLE IF NOT EXISTS pppoe_disconnect_events (
    id INT AUTO_INCREMENT PRIMARY KEY,
    username VARCHAR(128),
    router VARCHAR(128),
    reason VARCHAR(255),
    timestamp TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    data JSON,
    INDEX idx_username (username),
    INDEX idx_timestamp (timestamp)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;

-- 12. PPPoE Quota
CREATE TABLE IF NOT EXISTS pppoe_quota (
    id INT AUTO_INCREMENT PRIMARY KEY,
    username VARCHAR(128) UNIQUE,
    rx_limit BIGINT,
    tx_limit BIGINT,
    period ENUM('monthly','daily') DEFAULT 'monthly',
    reset_day INT DEFAULT 1,
    active TINYINT DEFAULT 1,
    INDEX idx_username (username)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;

-- 13. PPPoE Sessions (Active Session Tracking)
CREATE TABLE IF NOT EXISTS pppoe_sessions (
    id INT AUTO_INCREMENT PRIMARY KEY,
    username VARCHAR(128) NOT NULL,
    ip VARCHAR(45),
    mac VARCHAR(32),
    session_id VARCHAR(128),
    router VARCHAR(128),
    interface VARCHAR(64),
    start_time TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    end_time TIMESTAMP NULL,
    duration INT DEFAULT 0,
    rx_bytes BIGINT DEFAULT 0,
    tx_bytes BIGINT DEFAULT 0,
    status ENUM('active','ended') DEFAULT 'active',
    disconnect_reason VARCHAR(255),
    INDEX idx_username (username),
    INDEX idx_status (status),
    INDEX idx_start_time (start_time)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;

-- 14. PPPoE Stats (Real-Time Statistics Summary)
CREATE TABLE IF NOT EXISTS pppoe_stats (
    id INT AUTO_INCREMENT PRIMARY KEY,
    router VARCHAR(128) NOT NULL,
    total_secrets INT DEFAULT 0,
    active_sessions INT DEFAULT 0,
    updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
    UNIQUE KEY unique_router (router),
    INDEX idx_router (router),
    INDEX idx_updated_at (updated_at)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;

-- Insert default settings
INSERT IGNORE INTO settings (`key`, `value`) VALUES
('company_name', 'SmartNet ISP'),
('billing_day', '1'),
('wa_bot_enabled', 'true'),
('auto_isolate', 'true'),
('auto_suspend_quota', 'true'),
('grace_period_days', '3'),
('quota_warning_percent', '80');



──────────────────────────────────────────────────────────────────────
--- File: database\seed.sql ---
--- Lines: 37 ---
──────────────────────────────────────────────────────────────────────

-- Sample data for testing
USE smartnet_isp;

-- Insert sample routers
INSERT INTO router_list (name, ip, api_port, username, secret, status) VALUES
('Router-Core', '192.168.1.1', 8728, 'admin', 'admin123', 'online'),
('Router-Backup', '192.168.1.2', 8728, 'admin', 'admin123', 'offline');

-- Insert sample OLTs
INSERT INTO olt_list (olt_name, vendor, ip, username, password, model, type, status) VALUES
('OLT-01', 'ZTE', '192.168.10.1', 'admin', 'admin', 'C320', 'gpon', 'online'),
('OLT-02', 'Huawei', '192.168.10.2', 'admin', 'admin', 'MA5608T', 'gpon', 'online');

-- Insert sample PON ports
INSERT INTO pon_list (olt_name, pon_id, status) VALUES
('OLT-01', '0/1', 'active'),
('OLT-01', '0/2', 'active'),
('OLT-01', '0/3', 'active'),
('OLT-02', '0/1', 'active');

-- Insert sample PPPoE users
INSERT INTO pppoe_users (username, password, router, profile, status, package, expired) VALUES
('user001', 'pass001', 'Router-Core', 'default', 'active', '20M', '2025-12-31'),
('user002', 'pass002', 'Router-Core', 'default', 'active', '30M', '2025-12-31'),
('user003', 'pass003', 'Router-Core', 'default', 'disabled', '10M', '2025-11-30');

-- Insert sample ONUs
INSERT INTO onu_list (sn, olt_name, pon_id, pppoe_user, signal, status, uptime) VALUES
('ZTEGC1234567', 'OLT-01', '0/1', 'user001', '-23.5', 'online', '15d 10h'),
('ZTEGC1234568', 'OLT-01', '0/1', 'user002', '-25.2', 'online', '20d 5h'),
('ZTEGC1234569', 'OLT-01', '0/2', 'user003', '-28.1', 'los', '0d 0h');

-- Update pppoe_users with ONU serial numbers
UPDATE pppoe_users SET ont_sn = 'ZTEGC1234567' WHERE username = 'user001';
UPDATE pppoe_users SET ont_sn = 'ZTEGC1234568' WHERE username = 'user002';
UPDATE pppoe_users SET ont_sn = 'ZTEGC1234569' WHERE username = 'user003';



──────────────────────────────────────────────────────────────────────
--- File: database\update_router_username.sql ---
--- Lines: 9 ---
──────────────────────────────────────────────────────────────────────

-- Add username column to router_list table
USE smartnet_isp;

ALTER TABLE router_list 
ADD COLUMN username VARCHAR(50) DEFAULT 'admin' AFTER api_port;

-- Update existing routers to have default username
UPDATE router_list SET username = 'admin' WHERE username IS NULL;



======================================================================
--- END OF MERGED FILE ---
--- Total Files Merged: 5 ---
--- Total Lines: 323 ---
======================================================================
