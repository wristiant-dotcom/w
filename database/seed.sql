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
