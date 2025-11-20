# OLT Dashboard - Quick Reference Card

## 🔗 URLs

| Feature | URL |
|---------|-----|
| **Enhanced Dashboard** | `http://localhost:3000/olt-dashboard-enhanced.html` |
| **CLI Import Tool** | `http://localhost:3000/olt-import.html` |
| **Original Dashboard** | `http://localhost:3000/olt-dashboard.html` |

---

## 🎯 Common Tasks

### Import OLT Data Manually

**1. SSH to OLT:**
```bash
ssh admin@YOUR_OLT_IP
configure
show onu-info all
show optical-rssi 1
show optical-rssi 2
show optical-rssi 3
show optical-rssi 4
```

**2. Navigate to Import Tool:**
```
http://localhost:3000/olt-import.html
```

**3. Paste & Import**
- Copy CLI output
- Paste into form
- Click "Import Data"

---

## 🔍 Search & Filter

### Search Box
Type any of these:
- ONU name: `WNC_EK_11`
- MAC address: `ec:82:63`
- PON/ONU: `1/5`

### Quick Filters
- **Status**: Online / Offline
- **PON Port**: 1, 2, 3, 4
- **Signal**: Good / Fair / Poor / Critical

### Keyboard Shortcuts
- Focus search: Click in search box
- Clear all: Click "Clear" button
- Export: Click "Export CSV"

---

## 📊 Signal Quality Ranges

| Quality | RX Power (dBm) | Color | Action |
|---------|----------------|-------|--------|
| **Excellent** | > -15 | 🟢 Green | Normal operation |
| **Good** | -15 to -20 | 🟢 Green | Normal operation |
| **Fair** | -20 to -25 | 🔵 Blue | Monitor closely |
| **Poor** | -25 to -27 | 🟡 Yellow | Check connection |
| **Critical** | -27 to -30 | 🟠 Orange | **Action needed** |
| **LOS** | < -30 | 🔴 Red | **Critical - Check fiber** |

---

## 🚨 Alert Thresholds

| Alert Type | Threshold | Cooldown | Severity |
|------------|-----------|----------|----------|
| Signal Warning | < -27 dBm | 60 min | ⚠️ Warning |
| Signal Critical | < -30 dBm | 30 min | 🔴 Critical |
| ONU Offline | Status = offline | 120 min | ⚠️ Warning |
| High Temperature | > 70°C | 180 min | ⚠️ Warning |

---

## 🗄️ Database Queries

### Check ONU Status
```sql
SELECT pon_id, onu_id, onu_name, status, rx_power, temperature
FROM onu_list
WHERE olt_name = 'OLT_HSGQ_4PORT'
ORDER BY pon_id, onu_id;
```

### Find Weak Signals
```sql
SELECT pon_id, onu_id, onu_name, rx_power
FROM onu_list
WHERE rx_power < -25
ORDER BY rx_power ASC;
```

### Recent Alerts
```sql
SELECT * FROM olt_alert_history
WHERE created_at >= DATE_SUB(NOW(), INTERVAL 24 HOUR)
ORDER BY created_at DESC;
```

### Signal History (Last 24h)
```sql
SELECT sn, AVG(rx_power) as avg_rx, MIN(rx_power) as min_rx, 
       MAX(rx_power) as max_rx
FROM onu_signal_history
WHERE recorded_at >= DATE_SUB(NOW(), INTERVAL 24 HOUR)
GROUP BY sn
HAVING min_rx < -25;
```

### Active Alerts
```sql
SELECT COUNT(*) as active_alerts
FROM olt_alert_history
WHERE acknowledged = FALSE
AND created_at >= DATE_SUB(NOW(), INTERVAL 24 HOUR);
```

---

## 🔧 API Endpoints

### Import CLI Data
```bash
curl -X POST http://localhost:3000/api/olt/import-cli \
  -H "Content-Type: application/json" \
  -d '{"olt_name":"OLT_HSGQ_4PORT","onu_info_output":"...","optical_output":"..."}'
```

### Get Signal History
```bash
curl "http://localhost:3000/api/olt/signal-history/SERIAL_NUMBER?hours=24"
```

### Get Dashboard Stats
```bash
curl http://localhost:3000/api/olt/stats
```

### Get Active Alerts
```bash
curl "http://localhost:3000/api/olt/alerts?status=active"
```

### Acknowledge Alert
```bash
curl -X POST http://localhost:3000/api/olt/alerts/123/acknowledge \
  -H "Content-Type: application/json" \
  -d '{"user":"admin"}'
```

---

## 💻 Maintenance Commands

### Run Migration
```bash
node database\migrate-olt-enhancements.js
```

### Test CLI Parser
```bash
node tools\test-parser.js
```

### Start Server
```bash
npm start          # Production
npm run dev        # Development (auto-restart)
```

### Check Service Status
```bash
# Windows
tasklist | findstr node

# Check port
netstat -ano | findstr :3000
```

---

## 🔄 Troubleshooting

### Dashboard Not Updating
1. Check WebSocket connection (green dot)
2. Refresh page (F5)
3. Check browser console (F12)
4. Restart server

### Import Fails
1. Verify OLT name in database
2. Check CLI output format (HSGQ EPON)
3. Try with smaller sample first
4. Check error message in response

### Alerts Not Triggering
```sql
-- Check alert config is enabled
SELECT * FROM olt_alert_config WHERE enabled = TRUE;

-- Check if any ONUs have weak signals
SELECT COUNT(*) FROM onu_list WHERE rx_power < -27;
```

### Database Connection Error
1. Check MySQL is running
2. Verify credentials in `.env`
3. Check firewall settings
4. Test connection manually

---

## 📈 Daily Monitoring Routine

### Morning Check (5 minutes)
1. ✅ Open dashboard
2. ✅ Check stats (total, online, offline)
3. ✅ Review active alerts
4. ✅ Check for signal warnings (yellow/orange)
5. ✅ Export CSV if needed for records

### Weekly Review (15 minutes)
```sql
-- Week summary
SELECT 
    DATE(recorded_at) as day,
    AVG(rx_power) as avg_signal,
    COUNT(DISTINCT sn) as active_onus
FROM onu_signal_history
WHERE recorded_at >= DATE_SUB(NOW(), INTERVAL 7 DAY)
GROUP BY DATE(recorded_at)
ORDER BY day;
```

### Monthly Tasks
1. ✅ Review alert history trends
2. ✅ Identify problematic ONUs (frequent alerts)
3. ✅ Export monthly report (CSV)
4. ✅ Archive old alerts if needed
5. ✅ Check database size and cleanup

---

## 🎨 Dashboard Features

### Stats Cards
- **Total ONUs**: Total registered
- **Online**: Currently connected (% uptime)
- **Offline**: Loss of signal
- **Warnings**: Signal issues detected

### Charts
- **Signal Distribution**: Bar chart (5 quality levels)
- **Status Overview**: Doughnut chart (online/offline)

### Table Columns
| Column | Description |
|--------|-------------|
| PON/ONU | Port/Device ID |
| Name | ONU name |
| MAC | MAC address |
| Status | Online/Offline badge |
| RX Power | Received signal (dBm) |
| TX Power | Transmitted signal (dBm) |
| Temperature | ONU temperature (°C) |
| Registered | Registration timestamp |
| Signal | Visual bars indicator |

### Control Bar
- 🔍 Search box (real-time)
- 📊 Status filter
- 🔌 PON port filter  
- 📡 Signal quality filter
- 🧹 Clear filters
- 💾 Export CSV

---

## 📞 Quick Support

### Check Logs
```bash
# Application logs (console output)
npm start

# Database logs
# Check MySQL error log location
```

### Common Errors

**"WebSocket disconnected"**
- Server might be down
- Check if port 3000 is accessible
- Restart the application

**"Import failed: OLT not found"**
- Add OLT to `olt_list` table first
- Check OLT name spelling

**"No data available"**
- Import CLI data manually
- Check database connection
- Verify WebSocket connection

---

## 💡 Pro Tips

1. **Bookmark** the dashboard URL for quick access
2. **Use filters** before exporting to get specific reports
3. **Sort by RX Power** to quickly find weak signals
4. **Search by name** when helping specific customers
5. **Check alerts daily** to prevent outages
6. **Export CSV weekly** for record keeping
7. **Monitor temperature** in hot weather
8. **Compare PON ports** to identify fiber issues
9. **Use signal history API** for trending analysis
10. **Acknowledge alerts** to keep dashboard clean

---

## 📋 Keyboard Reference

| Action | Method |
|--------|--------|
| Search | Click search box, start typing |
| Clear search | Delete text or click Clear |
| Sort column | Click column header |
| Filter | Use dropdown menus |
| Export | Click Export CSV button |
| Refresh | F5 or Ctrl+R |
| Developer tools | F12 |
| Full screen | F11 |

---

## 🔐 Security Notes

- Always use HTTPS in production
- Change default passwords
- Limit dashboard access (firewall/VPN)
- Regular database backups
- Monitor alert history for anomalies

---

**Quick Start**: `QUICK_START_OLT.md`  
**Full Documentation**: `OLT_DASHBOARD_UPGRADE.md`  
**Verification**: `VERIFICATION_CHECKLIST.md`
