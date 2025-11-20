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

-- 2a. PPPoE Login History (untuk tracking login/logout events)
CREATE TABLE IF NOT EXISTS pppoe_login_history (
    id INT AUTO_INCREMENT PRIMARY KEY,
    username VARCHAR(128) NOT NULL,
    router VARCHAR(128) NOT NULL,
    event_type ENUM('login','logout') NOT NULL,
    ip_addr VARCHAR(45),
    mac_addr VARCHAR(32),
    uptime VARCHAR(64),
    event_time TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    INDEX idx_username (username),
    INDEX idx_router (router),
    INDEX idx_event_type (event_type),
    INDEX idx_event_time (event_time)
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

-- 10a. WhatsApp Admins (untuk notifikasi)
CREATE TABLE IF NOT EXISTS wa_admins (
    id INT AUTO_INCREMENT PRIMARY KEY,
    phone VARCHAR(20) UNIQUE NOT NULL,
    name VARCHAR(100) NOT NULL,
    role ENUM('owner','admin') DEFAULT 'admin',
    added_by VARCHAR(20),
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    INDEX idx_phone (phone),
    INDEX idx_role (role)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;

-- 10b. WhatsApp Audit Log
CREATE TABLE IF NOT EXISTS wa_audit_log (
    id INT AUTO_INCREMENT PRIMARY KEY,
    phone VARCHAR(20) NOT NULL,
    command VARCHAR(50),
    sub_command VARCHAR(50),
    details TEXT,
    timestamp TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    INDEX idx_phone (phone),
    INDEX idx_timestamp (timestamp)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;

-- 10c. Broadcast History
CREATE TABLE IF NOT EXISTS broadcast_history (
    id INT AUTO_INCREMENT PRIMARY KEY,
    sent_by VARCHAR(20) NOT NULL,
    target_type VARCHAR(20),
    message TEXT,
    total_sent INT DEFAULT 0,
    total_failed INT DEFAULT 0,
    status VARCHAR(20) DEFAULT 'pending',
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    sent_at TIMESTAMP NULL,
    INDEX idx_sent_by (sent_by),
    INDEX idx_status (status)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;

-- 10d. Broadcast Recipients
CREATE TABLE IF NOT EXISTS broadcast_recipients (
    id INT AUTO_INCREMENT PRIMARY KEY,
    broadcast_id INT NOT NULL,
    phone VARCHAR(20) NOT NULL,
    status VARCHAR(20) DEFAULT 'pending',
    error_message TEXT,
    sent_at TIMESTAMP NULL,
    INDEX idx_broadcast_id (broadcast_id),
    INDEX idx_phone (phone),
    INDEX idx_status (status)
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
