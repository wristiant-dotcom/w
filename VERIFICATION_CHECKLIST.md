# OLT Dashboard - Verification Checklist

Run through this checklist to verify all 5 features are working correctly.

## Pre-Flight Check

### Database Migration
```bash
node database\migrate-olt-enhancements.js
```

Expected output:
- [ ] ✅ Success: 8
- [ ] ❌ Errors: 0
- [ ] 4 new tables created
- [ ] onu_list enhanced with new columns

### Verify Tables Exist
```sql
SHOW TABLES LIKE 'onu_%';
SHOW TABLES LIKE 'olt_%';
```

Expected tables:
- [ ] onu_list
- [ ] onu_signal_history
- [ ] olt_alert_config
- [ ] olt_alert_history
- [ ] olt_dashboard_prefs

---

## Feature 1: Enhanced Dashboard UI ✨

### File Check
- [ ] File exists: `web/olt-dashboard-enhanced.html`
- [ ] File size: ~50KB+

### Access Dashboard
```
http://localhost:3000/olt-dashboard-enhanced.html
```

### Visual Verification
- [ ] Page loads without errors (check browser console F12)
- [ ] Dark theme applied (#1a1a1a background)
- [ ] Header shows "🌐 OLT Network Monitor"
- [ ] Connection status indicator visible
- [ ] 4 stat cards visible (Total, Online, Offline, Warnings)

### Charts
- [ ] "Signal Distribution" bar chart renders
- [ ] "Status Overview" doughnut chart renders
- [ ] Charts use dark theme colors
- [ ] Charts are responsive (resize browser)

### Real-time Features
- [ ] Connection status shows "Connected" with green dot
- [ ] "Last Updated" timestamp shows current time
- [ ] Stats update when data changes

### Responsive Design
- [ ] Resize to mobile width (320px)
- [ ] Layout adapts to narrow screen
- [ ] All controls remain accessible
- [ ] No horizontal scrolling (except table if needed)

---

## Feature 2: Signal Quality Alerts 🚨

### Alert Configuration Check
```sql
SELECT * FROM olt_alert_config;
```

Expected rows:
- [ ] signal_warning (-27 dBm, 60 min cooldown)
- [ ] signal_critical (-30 dBm, 30 min cooldown)
- [ ] onu_offline (120 min cooldown)
- [ ] temperature_high (70°C, 180 min cooldown)

### Alert Engine Test
```bash
# Check if alerts.js loaded
grep "Alert Engine" modules/olt/alerts.js
```

- [ ] File exists: `modules/olt/alerts.js`
- [ ] AlertEngine class exported
- [ ] checkONU method present
- [ ] evaluateAlert method present

### Integration Check
```bash
# Check manager.js integration
grep "alertEngine" modules/olt/manager.js
```

- [ ] alertEngine imported
- [ ] checkONU called during scan

### WebSocket Alert Broadcasting
```bash
# Check ws.js integration
grep "alert" modules/olt/ws.js
```

- [ ] Alert event listener registered
- [ ] broadcast('olt:alert') implemented

### Live Alert Test
1. [ ] Import data with weak signal (< -27 dBm)
2. [ ] Wait for scan to complete
3. [ ] Check database:
```sql
SELECT * FROM olt_alert_history ORDER BY created_at DESC LIMIT 5;
```
4. [ ] Alert appears in dashboard alerts panel
5. [ ] Click "Dismiss" - alert disappears

### Alert API Test
```bash
curl http://localhost:3000/api/olt/alerts?status=active
```

- [ ] Returns JSON with alerts array
- [ ] Shows recent alerts (if any)

---

## Feature 3: Historical Signal Tracking 📊

### Table Structure Check
```sql
DESCRIBE onu_signal_history;
```

Expected columns:
- [ ] id, sn, olt_name, pon_id, onu_id
- [ ] rx_power, tx_power, temperature
- [ ] voltage, bias_current, status
- [ ] recorded_at

### Indexes Check
```sql
SHOW INDEX FROM onu_signal_history;
```

Expected indexes:
- [ ] idx_sn
- [ ] idx_olt_pon
- [ ] idx_recorded_at
- [ ] idx_sn_time

### History Logging Test
1. [ ] Trigger OLT scan or import CLI data
2. [ ] Check history logged:
```sql
SELECT COUNT(*) FROM onu_signal_history;
```
3. [ ] Count should increase after each scan

### API Endpoint Test
```bash
# Replace with actual ONU serial number
curl "http://localhost:3000/api/olt/signal-history/SERIAL_NUMBER?hours=24"
```

- [ ] Returns JSON array
- [ ] Contains rx_power, tx_power, temperature
- [ ] Has recorded_at timestamps
- [ ] Sorted by time (ascending)

### Enhanced ONU List Check
```sql
DESCRIBE onu_list;
```

New columns should exist:
- [ ] temperature
- [ ] voltage
- [ ] bias_current
- [ ] onu_name
- [ ] description
- [ ] alert_status
- [ ] last_alert_at

### Cleanup Events Check
```sql
SHOW EVENTS;
```

- [ ] cleanup_old_signal_history (runs daily)
- [ ] cleanup_old_alert_history (runs daily)

---

## Feature 4: CLI Data Parser 🔧

### File Check
- [ ] File exists: `tools/olt-cli-parser.js`
- [ ] File exists: `tools/test-parser.js`
- [ ] File exists: `web/olt-import.html`

### Parser Test
```bash
node tools\test-parser.js
```

Expected output:
- [ ] ONU Info parsed: count > 0
- [ ] Optical Data parsed: count > 0
- [ ] Merged Data: count > 0
- [ ] Tree generated with PON array

### Functions Check
```bash
grep "function\|module.exports" tools/olt-cli-parser.js
```

- [ ] parseOnuInfo() exported
- [ ] parseOpticalRssi() exported
- [ ] mergeData() exported
- [ ] generateTree() exported
- [ ] getSignalQuality() exported

### Web Import Tool
```
http://localhost:3000/olt-import.html
```

Visual check:
- [ ] Page loads
- [ ] Dark theme applied
- [ ] 3 input fields: OLT Name, ONU Info, Optical Info
- [ ] "Import Data" button present
- [ ] Usage instructions visible
- [ ] Example commands shown

### Import Functionality Test
1. [ ] Paste your OLT CLI output (from the data you provided)
2. [ ] Enter OLT name: "OLT_HSGQ_4PORT"
3. [ ] Click "Import Data"
4. [ ] Success message appears
5. [ ] Shows "Imported X ONUs"
6. [ ] Check database:
```sql
SELECT COUNT(*) FROM onu_list WHERE olt_name = 'OLT_HSGQ_4PORT';
```

### API Endpoint Test
```bash
curl -X POST http://localhost:3000/api/olt/import-cli \
  -H "Content-Type: application/json" \
  -d '{
    "olt_name": "TEST_OLT",
    "onu_info_output": "...",
    "optical_output": "..."
  }'
```

- [ ] Returns success: true
- [ ] Returns onu_count
- [ ] Returns tree structure

---

## Feature 5: Advanced Filtering & Search 🔍

### Search Functionality
On dashboard `olt-dashboard-enhanced.html`:

1. [ ] Search box visible in control bar
2. [ ] Type "WNC" - table filters in real-time
3. [ ] Type MAC address - finds matching ONU
4. [ ] Type PON/ONU like "1/5" - finds that ONU
5. [ ] Clear search - all rows reappear

### Status Filter
- [ ] Dropdown shows: All Status / Online Only / Offline Only
- [ ] Select "Online Only" - offline rows hidden
- [ ] Select "Offline Only" - online rows hidden
- [ ] Select "All Status" - all rows visible

### PON Filter
- [ ] Dropdown populated with PON ports (1, 2, 3, 4)
- [ ] Select "PON 1" - only PON 1 ONUs visible
- [ ] Dynamic - changes based on imported data

### Signal Filter
- [ ] Dropdown shows signal quality ranges
- [ ] Select "Good" - shows only > -20 dBm
- [ ] Select "Poor" - shows -25 to -27 dBm
- [ ] Select "Critical" - shows < -27 dBm

### Column Sorting
- [ ] Click "PON/ONU" header - sorts numerically
- [ ] Click again - reverses order
- [ ] Arrow indicator (↑ or ↓) shows sort direction
- [ ] Click "Name" header - sorts alphabetically
- [ ] Click "RX Power" header - sorts by signal strength

### Combination Test
1. [ ] Search for "EK_11"
2. [ ] Filter status: "Online Only"
3. [ ] Filter signal: "Poor"
4. [ ] Sort by "RX Power" ascending
5. [ ] Only matching rows visible
6. [ ] Sorted correctly

### Clear Filters
- [ ] Click "Clear" button
- [ ] All filters reset
- [ ] Search box cleared
- [ ] All rows visible again

### CSV Export
1. [ ] Apply some filters
2. [ ] Click "Export CSV" button
3. [ ] File downloads: `olt-export-YYYY-MM-DD.csv`
4. [ ] Open file - contains filtered data
5. [ ] Headers: PON/ONU, Name, MAC, Status, RX Power, TX Power, Temperature, Registered
6. [ ] Data matches table view

---

## Integration Tests

### WebSocket Connection
1. [ ] Open dashboard
2. [ ] Check connection status (green dot)
3. [ ] Open browser DevTools > Network > WS
4. [ ] See WebSocket connection established
5. [ ] Messages received on updates

### Full Workflow Test
1. [ ] Import CLI data via web tool
2. [ ] Check data appears in dashboard immediately
3. [ ] Stats update correctly
4. [ ] Charts re-render with new data
5. [ ] Search/filter works on new data
6. [ ] History logged in database
7. [ ] Alerts generated if signals are weak

### API Integration
```bash
# Get stats
curl http://localhost:3000/api/olt/stats

# Expected response:
# {
#   "success": true,
#   "data": {
#     "total": 100,
#     "online": 98,
#     "offline": 2,
#     "warning": 5,
#     "alerts": { ... }
#   }
# }
```

- [ ] Returns correct counts
- [ ] Includes alert statistics

---

## Performance Tests

### Load Test (100+ ONUs)
1. [ ] Import 100 ONUs via CLI tool
2. [ ] Dashboard loads in < 3 seconds
3. [ ] Search response < 500ms
4. [ ] Filter response < 500ms
5. [ ] Sort response < 500ms
6. [ ] Charts render smoothly
7. [ ] No browser lag or freezing

### Database Performance
```sql
-- Check query speed
EXPLAIN SELECT * FROM onu_signal_history 
WHERE sn = 'TEST' AND recorded_at >= DATE_SUB(NOW(), INTERVAL 24 HOUR);
```

- [ ] Uses index (key = idx_sn_time)
- [ ] rows examined < 1000

---

## Error Handling Tests

### CLI Parser - Malformed Input
1. [ ] Paste garbage text into import tool
2. [ ] Should show error message
3. [ ] No database corruption

### Missing OLT
1. [ ] Try to import for non-existent OLT
2. [ ] Should return error
3. [ ] Helpful error message

### Network Failure
1. [ ] Disconnect from server
2. [ ] Dashboard shows "Disconnected" status
3. [ ] Red status dot
4. [ ] Attempts reconnection

---

## Browser Compatibility

Test in multiple browsers:
- [ ] Chrome/Edge - All features work
- [ ] Firefox - All features work
- [ ] Safari - All features work (if available)
- [ ] Mobile browser - Responsive layout works

---

## Security Checks

### SQL Injection Protection
- [ ] Try SQL injection in search box: `' OR '1'='1`
- [ ] Should not break application
- [ ] Parameterized queries used

### XSS Protection
- [ ] Try XSS in ONU name: `<script>alert('xss')</script>`
- [ ] Should be escaped in HTML
- [ ] No script execution

---

## Final Verification

### Complete Feature Set
- [x] **Feature 1**: Enhanced Dashboard UI
- [x] **Feature 2**: Signal Quality Alerts
- [x] **Feature 3**: Historical Tracking
- [x] **Feature 4**: CLI Data Parser
- [x] **Feature 5**: Advanced Filtering

### Documentation
- [ ] `OLT_DASHBOARD_UPGRADE.md` exists
- [ ] `QUICK_START_OLT.md` exists
- [ ] `COMPLETION_SUMMARY.md` exists
- [ ] Code comments in place

### Production Readiness
- [ ] No console errors
- [ ] No broken links
- [ ] All API endpoints respond
- [ ] Database migrations successful
- [ ] Performance acceptable
- [ ] Error handling robust

---

## Success Criteria

✅ **ALL FEATURES OPERATIONAL**

If all checkboxes above are checked, the system is ready for production use!

### Quick Health Check Command
```sql
-- Run this to verify everything is working
SELECT 
    'ONUs in system' as metric, COUNT(*) as value FROM onu_list
UNION ALL
SELECT 'Signal history records', COUNT(*) FROM onu_signal_history
UNION ALL
SELECT 'Alert configs', COUNT(*) FROM olt_alert_config
UNION ALL
SELECT 'Recent alerts (24h)', COUNT(*) FROM olt_alert_history 
    WHERE created_at >= DATE_SUB(NOW(), INTERVAL 24 HOUR);
```

Expected output:
```
+------------------------+-------+
| metric                 | value |
+------------------------+-------+
| ONUs in system         |   100 |
| Signal history records |  500+ |
| Alert configs          |     4 |
| Recent alerts (24h)    |   0-N |
+------------------------+-------+
```

---

## Troubleshooting

If any check fails, refer to:
1. `OLT_DASHBOARD_UPGRADE.md` - Full documentation
2. `QUICK_START_OLT.md` - Setup guide
3. Browser console (F12) for errors
4. Database logs for SQL issues
5. Application logs for backend errors

---

**Verification Date**: ___________  
**Verified By**: ___________  
**Status**: ⬜ PASS / ⬜ FAIL  
**Notes**: _______________________________
