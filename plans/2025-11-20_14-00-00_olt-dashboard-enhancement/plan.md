# OLT Dashboard Enhancement Plan

**Created**: 2025-11-20 14:00:00  
**Project**: SmartNet ISP Billing & Monitoring System  
**Focus**: Network Monitoring Dashboard Improvements

## Objectives

Enhance the OLT monitoring dashboard with 5 key improvements:

1. **Enhanced UI** - Better visualizations, charts, real-time alerts
2. **Signal Quality Alerts** - Automated notifications for weak signals
3. **Historical Tracking** - Store and visualize signal trends over time
4. **CLI Data Parser** - Tool to import OLT CLI output directly
5. **Advanced Filtering** - Search and filter ONUs efficiently

## Current State

### Existing Components
- ✅ `olt-dashboard.html` - Basic real-time dashboard
- ✅ `modules/olt/manager.js` - OLT scanning & polling
- ✅ `modules/olt/api.js` - REST API endpoints
- ✅ `modules/olt/ws.js` - WebSocket real-time updates
- ✅ Database schema with `onu_list` table
- ✅ Support for HSGQ EPON devices

### Database Schema
```sql
onu_list:
  - id, sn, mac, olt_name, pon_id, onu_id
  - signal, rx_power, tx_power, status
  - signal_history (JSON)
  - location_lat, location_lng, odp, odc
```

## Implementation Plan

### Phase 1: Database Enhancement (Historical Tracking)
**Goal**: Store signal history properly for trending

- [ ] P1.1: Create `onu_signal_history` table for time-series data
- [ ] P1.2: Add alert configuration table `olt_alert_config`
- [ ] P1.3: Create migration script
- [ ] P1.4: Update manager.js to log signal history on each scan

### Phase 2: CLI Parser Tool
**Goal**: Import OLT CLI output directly into system

- [ ] P2.1: Create `tools/olt-cli-parser.js` - Parse "show onu-info all"
- [ ] P2.2: Create `tools/olt-optical-parser.js` - Parse "show optical-rssi"
- [ ] P2.3: Add API endpoint POST `/api/olt/import-cli`
- [ ] P2.4: Create simple web form for CLI paste & import

### Phase 3: Signal Quality Alerts
**Goal**: Real-time alerting for signal issues

- [ ] P3.1: Create `modules/olt/alerts.js` - Alert engine
- [ ] P3.2: Define thresholds (Warning: -27dBm, Critical: -30dBm)
- [ ] P3.3: Integrate with WhatsApp bot for notifications
- [ ] P3.4: Add alert history log table
- [ ] P3.5: Dashboard alert panel showing active alerts

### Phase 4: Enhanced Dashboard UI
**Goal**: Modern, informative interface with charts

- [ ] P4.1: Add Chart.js for signal trending graphs
- [ ] P4.2: Create signal quality heatmap per PON port
- [ ] P4.3: Add real-time metrics cards (online %, avg signal, etc.)
- [ ] P4.4: Implement color-coded signal strength indicators
- [ ] P4.5: Add auto-refresh controls and connection status indicator
- [ ] P4.6: Responsive design for mobile viewing

### Phase 5: Advanced Filtering & Search
**Goal**: Quick navigation to specific ONUs

- [ ] P5.1: Add search box (by name, MAC, ONU ID)
- [ ] P5.2: Status filters (Online/Offline/Warning)
- [ ] P5.3: PON port selector
- [ ] P5.4: Signal range slider filter
- [ ] P5.5: Sort by columns (clickable headers)
- [ ] P5.6: Export to CSV functionality

### Phase 6: Integration & Polish
**Goal**: Tie everything together

- [ ] P6.1: Update WebSocket to push alerts
- [ ] P6.2: Add user preferences (refresh rate, alert settings)
- [ ] P6.3: Create dashboard help/guide section
- [ ] P6.4: Performance optimization for 100+ ONUs
- [ ] P6.5: Testing & bug fixes

## Technical Stack

- **Backend**: Node.js, Express, MySQL2
- **Frontend**: Vanilla JS, Chart.js, Socket.IO client
- **Real-time**: WebSocket via socket.io
- **Styling**: CSS with dark theme (Apple design guidelines)
- **Alerts**: Integration with existing WhatsApp bot

## Success Metrics

- [ ] Real-time updates under 2 seconds
- [ ] Historical charts showing 24hr/7day/30day trends
- [ ] CLI parser handles 100+ ONUs in one paste
- [ ] Alert notifications sent within 1 minute of detection
- [ ] Search returns results in <500ms
- [ ] Dashboard responsive on mobile (320px+)

## Risk Mitigation

- **Database load**: Use efficient indexes, limit history retention (30 days)
- **WebSocket scalability**: Consider Redis adapter if needed
- **Alert spam**: Implement alert cooldown/debounce logic
- **Parser reliability**: Validate input, handle malformed CLI output gracefully

## Notes

- Preserve existing functionality - this is enhancement, not rewrite
- Follow existing code patterns in the project
- Use existing logger utility for consistent logging
- Test with actual HSGQ EPON data from user
