# OLT Dashboard - Quick Start Guide

## 5-Minute Setup

### Step 1: Run Database Migration
```bash
cd C:\LiveEnv\www\bill
node database\migrate-olt-enhancements.js
```

Expected output:
```
🔄 Starting OLT Dashboard Enhancement Migration...
✅ Success: 8
```

### Step 2: Start the Server
```bash
npm start
```

Or for development:
```bash
npm run dev
```

### Step 3: Access the Dashboard
Open in browser:
```
http://localhost:3000/olt-dashboard-enhanced.html
```

## Import Your OLT Data

### Method 1: CLI Import (Recommended for HSGQ EPON)

**1. Access Import Tool:**
```
http://localhost:3000/olt-import.html
```

**2. SSH to Your OLT:**
```bash
ssh admin@YOUR_OLT_IP
```

**3. Run Commands:**
```
configure
show onu-info all
```
Copy the entire output (Ctrl+A, Ctrl+C)

```
show optical-rssi 1
```
Copy this output too. Repeat for all PON ports (1-4).

**4. Paste into Import Form:**
- OLT Name: `OLT_HSGQ_4PORT` (or your OLT name)
- ONU Info Output: Paste first output
- Optical Output: Paste all optical outputs (can combine multiple ports)

**5. Click Import**

You should see:
```
✅ Success! Imported 100 ONUs
```

### Method 2: Automatic Scanning (Already Configured)

If your OLT is already in `olt_list` table with SSH credentials:
```bash
# The system automatically scans every 30 seconds (default)
# Just wait and watch the dashboard populate
```

## Verify It's Working

### Check Dashboard
1. Open `http://localhost:3000/olt-dashboard-enhanced.html`
2. Wait 2-3 seconds for WebSocket connection
3. Look for green dot: "Connected"
4. Stats should show your ONU counts

### Check Database
```sql
-- Check if ONUs are imported
SELECT COUNT(*) FROM onu_list;

-- Check signal history is being logged
SELECT COUNT(*) FROM onu_signal_history;

-- Check alert config
SELECT * FROM olt_alert_config;
```

## Test Features

### 1. Search
Type in search box: `WNC` or `EK_11` or any MAC address

### 2. Filters
- Status: Select "Online Only" or "Offline Only"
- PON Port: Select specific port
- Signal: Select "Poor" to see weak signals

### 3. Sort
Click any column header to sort (PON/ONU, Name, Signal, etc.)

### 4. Export
Click "Export CSV" button to download filtered data

### 5. Alerts
If any ONU has signal < -27 dBm, an alert will appear at the top

## Common Issues

### "No data available"
- Check WebSocket connection status (should be green)
- Verify OLT is in `olt_list` table
- Try manual CLI import first

### Import fails with "OLT not found"
```sql
-- Add your OLT to database first
INSERT INTO olt_list (olt_name, ip_address, username, password, vendor, type, status)
VALUES ('OLT_HSGQ_4PORT', '192.168.1.1', 'admin', 'password', 'hsgq', 'epon', 'online');
```

### Alerts not showing
```sql
-- Verify alert config is enabled
SELECT * FROM olt_alert_config WHERE enabled = TRUE;

-- If empty, migration didn't run properly
-- Re-run: node database\migrate-olt-enhancements.js
```

### Charts not rendering
- Check browser console (F12)
- Verify internet connection (Chart.js loads from CDN)
- Try hard refresh (Ctrl+F5)

## What's Next?

### Configure Alerts
Edit thresholds in database:
```sql
UPDATE olt_alert_config 
SET threshold_value = -25 
WHERE alert_type = 'signal_warning';
```

### Schedule Regular Imports
If not using automatic scanning:
```bash
# Windows Task Scheduler or cron job
# Create a script to SSH to OLT and POST to import API
```

### Monitor Performance
```sql
-- Check how many records are being logged
SELECT 
    DATE(recorded_at) as date,
    COUNT(*) as records
FROM onu_signal_history
GROUP BY DATE(recorded_at)
ORDER BY date DESC;
```

### Clean Old Data (Optional)
Already automated via MySQL events, but manual:
```sql
-- Delete history older than 30 days
DELETE FROM onu_signal_history 
WHERE recorded_at < DATE_SUB(NOW(), INTERVAL 30 DAY);
```

## Pro Tips

1. **Bookmark the dashboard** - Set as browser homepage for quick access

2. **Use keyboard shortcuts** - Type in search to quickly find ONUs

3. **Export for reports** - Filter + Export CSV for monthly reports

4. **Monitor critical ONUs** - Set PON filter to isolate problematic ports

5. **Acknowledge alerts** - Click dismiss to mark alerts as seen

6. **Compare signal quality** - Sort by RX Power to find weakest signals

## Need Help?

Check the full documentation: `OLT_DASHBOARD_UPGRADE.md`

Or check logs:
```bash
# Application logs
npm start

# Database logs
SELECT * FROM olt_alert_history ORDER BY created_at DESC LIMIT 10;
```

## Success Checklist

- [x] Migration ran successfully
- [x] Server is running
- [x] Dashboard loads in browser
- [x] WebSocket shows "Connected"
- [x] ONU data visible in table
- [x] Charts are rendering
- [x] Search/filters working
- [x] Can export CSV
- [x] Alerts showing (if any weak signals)

If all checked - you're ready to go! 🚀
