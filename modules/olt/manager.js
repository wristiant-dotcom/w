const db = require('../../config/database');
const logger = require('../utils/logger');
const GPONEngine = require('./engine/gpon');
const EPONEngine = require('./engine/epon');
const HSGQEPONEngine = require('./engine/hsgq-epon');
const cache = require('./cache');
const alertEngine = require('./alerts');
const EventEmitter = require('events');

// Configurable limits
const DEFAULT_POLL_INTERVAL_MS = 30000; // 30 seconds (safer default)
const SIGNAL_HISTORY_LIMIT = 100; // keep last 100 records
const ENGINE_TIMEOUT_MS = 120000; // timeout for probe/scan operations (2 minutes for slow OLTs)

function withTimeout(promise, ms, errMessage) {
  return Promise.race([
    promise,
    new Promise((_, reject) => setTimeout(() => reject(new Error(errMessage || `Operation timed out after ${ms}ms`)), ms))
  ]);
}

class OLTManager extends EventEmitter {
  constructor() {
    super();
    this.polling = false;
    this.pollInterval = null;
    this.pollIntervalMs = DEFAULT_POLL_INTERVAL_MS;
    this.thresholds = {
      warning: -27,
      critical: -30
    };
  }

  /**
   * Scan a single OLT by name. Returns { success: true, scanId, tree }
   */
  async scanONU(oltName) {
    const scanId = `scan_${Date.now()}`;

    try {
      const [olts] = await db.query('SELECT * FROM olt_list WHERE olt_name = ?', [oltName]);
      if (!olts || olts.length === 0) {
        throw new Error('OLT not found');
      }

      const oltConfig = olts[0];
      logger.info(`Starting OLT scan: ${oltName} (${oltConfig.vendor || 'unknown'}/${oltConfig.type || 'unknown'}) [${scanId}]`);

      // Select engine based on vendor and type
      let Engine;
      if (oltConfig.vendor === 'hsgq' && oltConfig.type === 'epon') {
        Engine = HSGQEPONEngine;
      } else if (oltConfig.type === 'gpon') {
        Engine = GPONEngine;
      } else {
        Engine = EPONEngine;
      }

      const engine = new Engine(oltConfig);

      // Probe (with timeout)
      const probeResult = await withTimeout(engine.probe(), ENGINE_TIMEOUT_MS, 'Engine probe timed out');
      if (!probeResult || !probeResult.success) {
        const err = probeResult && probeResult.error ? probeResult.error : 'Unknown probe error';
        throw new Error(`OLT probe failed: ${err}`);
      }

      // Scan (with timeout)
      const scanResult = await withTimeout(engine.scan(), ENGINE_TIMEOUT_MS, 'Engine scan timed out');
      if (!scanResult || !scanResult.success) {
        const err = scanResult && scanResult.error ? scanResult.error : 'Unknown scan error';
        throw new Error(`OLT scan failed: ${err}`);
      }

      const tree = scanResult.tree;

      // Validate tree structure
      if (!tree || !Array.isArray(tree.pon)) {
        throw new Error(`Invalid tree format from engine for OLT ${oltName}`);
      }

      // Update database
      await this.updateDatabase(oltName, tree);

      // Update OLT status
      await db.query('UPDATE olt_list SET status = ?, last_scan = NOW() WHERE olt_name = ?', ['online', oltName]);

      // Sanitize and cache result (only if tree looks healthy)
      if (tree.pon && tree.pon.length > 0) {
        cache.set(`tree:${oltName}`, tree);
      } else {
        logger.warn(`Tree for ${oltName} is empty; skipping cache update.`);
      }

      // Emit event with more context
      this.emit('scan_complete', { oltName, vendor: oltConfig.vendor, type: oltConfig.type, tree, scanId });

      logger.info(`OLT scan complete: ${oltName}, ${this.countONUs(tree)} ONUs [${scanId}]`);

      return { success: true, scanId, tree };
    } catch (error) {
      logger.error(`OLT scan failed for ${oltName} [${scanId}]: ${error.message}`);

      // Update OLT status to offline (best-effort)
      try {
        await db.query('UPDATE olt_list SET status = ? WHERE olt_name = ?', ['offline', oltName]);
      } catch (e) {
        // swallow errors updating status to avoid masking original error
        logger.warn(`Failed to update OLT status to offline for ${oltName}: ${e.message}`);
      }

      // Re-throw so caller can handle
      throw error;
    }
  }

  /**
   * Update database with tree returned by engine
   */
  async updateDatabase(oltName, tree) {
    if (!tree || !Array.isArray(tree.pon)) {
      throw new Error('Invalid tree format');
    }

    for (const pon of tree.pon) {
      const ponId = pon.pon_id || pon.id || null;
      if (!ponId) {
        logger.warn(`Skipping PON with missing id on OLT ${oltName}`);
        continue;
      }

      // Update PON row
      try {
        await db.query(`
          INSERT INTO pon_list (olt_name, pon_id, status, last_update)
          VALUES (?, ?, ?, NOW())
          ON DUPLICATE KEY UPDATE status = VALUES(status), last_update = VALUES(last_update)
        `, [oltName, ponId, 'active']);
      } catch (err) {
        logger.error(`Failed to upsert pon_list for ${oltName} PON ${ponId}: ${err.message}`);
      }

      // Ensure we have an array of onts (support both old and new format)
      const onts = Array.isArray(pon.onts) ? pon.onts : (Array.isArray(pon.onus) ? pon.onus : []);

      for (const onu of onts) {
        try {
          // Normalize fields
          const sn = onu.sn || onu.serial || null;
          if (!sn) {
            logger.warn(`Skipping ONU with missing serial on ${oltName} PON ${ponId}`);
            continue;
          }

          // Normalize signal value. The engine should already provide this.
          const signal = (typeof onu.signal === 'number') ? onu.signal : null;

          // Get history, append new point and trim
          const signalHistory = await this.getSignalHistory(sn);
          const entry = { timestamp: new Date().toISOString(), signal };
          signalHistory.push(entry);
          if (signalHistory.length > SIGNAL_HISTORY_LIMIT) {
            signalHistory.splice(0, signalHistory.length - SIGNAL_HISTORY_LIMIT);
          }

          // Get optical data if available
          const optical = onu.optical || {};
          const rxPower = (typeof onu.rx_power === 'number') ? onu.rx_power : 
                         (typeof optical.rx_power === 'number') ? optical.rx_power : null;
          const txPower = (typeof onu.tx_power === 'number') ? onu.tx_power : 
                         (typeof optical.tx_power === 'number') ? optical.tx_power : null;
          const temperature = (typeof optical.temperature === 'number') ? optical.temperature : null;
          const voltage = (typeof optical.voltage === 'number') ? optical.voltage : null;
          const biasCurrent = (typeof optical.bias_current === 'number') ? optical.bias_current : null;

          // Compose DB values
          const dbValues = [
            sn,
            onu.mac || null,
            onu.name || null,
            oltName,
            ponId,
            onu.onu_id || null,
            signal,
            rxPower,
            txPower,
            temperature,
            voltage,
            biasCurrent,
            onu.status || 'unknown',
            onu.uptime || null,
            JSON.stringify(signalHistory)
          ];

          await db.query(`
            INSERT INTO onu_list (sn, mac, onu_name, olt_name, pon_id, onu_id, \`signal\`, rx_power, tx_power, temperature, voltage, bias_current, \`status\`, \`uptime\`, last_online, signal_history)
            VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, NOW(), ?)
            ON DUPLICATE KEY UPDATE
              mac = VALUES(mac),
              onu_name = VALUES(onu_name),
              olt_name = VALUES(olt_name),
              pon_id = VALUES(pon_id),
              onu_id = VALUES(onu_id),
              \`signal\` = VALUES(\`signal\`),
              rx_power = VALUES(rx_power),
              tx_power = VALUES(tx_power),
              temperature = VALUES(temperature),
              voltage = VALUES(voltage),
              bias_current = VALUES(bias_current),
              \`status\` = VALUES(\`status\`),
              \`uptime\` = VALUES(\`uptime\`),
              last_online = NOW(),
              signal_history = VALUES(signal_history)
          `, dbValues);

          // Log to signal history table (time-series)
          await this.logSignalHistory(sn, oltName, ponId, onu.onu_id, {
            rx_power: rxPower,
            tx_power: txPower,
            temperature,
            voltage,
            bias_current: biasCurrent,
            status: onu.status || 'unknown'
          });

          // Check alerts using alert engine
          await alertEngine.checkONU({
            sn,
            name: onu.name,
            mac: onu.mac,
            status: onu.status,
            signal,
            rx_power: rxPower,
            tx_power: txPower,
            temperature,
            voltage,
            bias_current: biasCurrent
          }, oltName, ponId);
        } catch (err) {
          logger.error(`Failed to update ONU on ${oltName} PON ${ponId}: ${err.message}`);
        }
      }
    }
  }

  async getSignalHistory(sn) {
    try {
      const [rows] = await db.query('SELECT signal_history FROM onu_list WHERE sn = ?', [sn]);
      if (rows && rows.length > 0 && rows[0].signal_history) {
        try {
          const parsed = JSON.parse(rows[0].signal_history);
          if (Array.isArray(parsed)) return parsed;
        } catch (e) {
          logger.warn(`Corrupt signal_history for ${sn}, resetting history: ${e.message}`);
        }
      }
    } catch (err) {
      logger.warn(`Failed to get signal history for ${sn}: ${err.message}`);
    }
    return [];
  }

  /**
   * Log signal data to time-series history table
   */
  async logSignalHistory(sn, oltName, ponId, onuId, optical) {
    try {
      await db.query(`
        INSERT INTO onu_signal_history (sn, olt_name, pon_id, onu_id, rx_power, tx_power, temperature, voltage, bias_current, status)
        VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
      `, [
        sn,
        oltName,
        ponId,
        onuId,
        optical.rx_power,
        optical.tx_power,
        optical.temperature,
        optical.voltage,
        optical.bias_current,
        optical.status
      ]);
    } catch (err) {
      // Non-critical, log but don't throw
      logger.warn(`Failed to log signal history for ${sn}: ${err.message}`);
    }
  }

  checkThresholds(onu, oltName, ponId) {
    // onu is normalized: must contain sn and signal
    if (!onu || typeof onu.signal !== 'number') return;

    const status = onu.status || 'unknown';
    const payload = {
      sn: onu.sn,
      olt: oltName,
      pon: ponId,
      status,
      signal: onu.signal
    };

    if (onu.signal < this.thresholds.critical || status === 'offline' || status === 'los') {
      this.emit('ont_alert', {
        ...payload,
        level: 'critical',
        message: `ONT ${onu.sn} critical: ${status}, signal ${onu.signal} dBm`
      });
    } else if (onu.signal < this.thresholds.warning) {
      this.emit('ont_alert', {
        ...payload,
        level: 'warning',
        message: `ONT ${onu.sn} warning: signal ${onu.signal} dBm`
      });
    }
  }

  countONUs(tree) {
    if (!tree || !Array.isArray(tree.pon)) return 0;
    return tree.pon.reduce((sum, pon) => {
      // Use the 'onts' array from the new engine structure
      const onts = Array.isArray(pon.onts) ? pon.onts : [];
      return sum + onts.length;
    }, 0);
  }

  async getOLTTree(oltName) {
    try {
      // Check cache first
      const cached = cache.getFresh(`tree:${oltName}`);
      if (cached) {
        return { success: true, data: cached, cached: true };
      }

      const [pons] = await db.query('SELECT * FROM pon_list WHERE olt_name = ? ORDER BY pon_id', [oltName]);
      const tree = { olt_name: oltName, pon: [] };

      for (const pon of pons) {
        const [onus] = await db.query('SELECT * FROM onu_list WHERE olt_name = ? AND pon_id = ?', [oltName, pon.pon_id]);
        const ponData = {
          pon_id: pon.pon_id,
          total_ont: onus.length,
          online: onus.filter(o => o.status === 'online').length,
          los: onus.filter(o => o.status === 'los' || o.status === 'offline').length,
          onts: onus.map(o => ({
            sn: o.sn,
            mac: o.mac,
            name: o.name, // <-- FIX: Add the name property here
            onu_id: o.onu_id,
            status: o.status,
            signal: o.signal,
            rx_power: o.rx_power,
            tx_power: o.tx_power,
            pppoe: o.pppoe_user,
            odp: o.odp,
            odc: o.odc,
            uptime: o.uptime
          }))
        };

        tree.pon.push(ponData);
      }

      // Cache for short time
      if (tree.pon.length > 0) cache.set(`tree:${oltName}`, tree);

      return { success: true, data: tree, cached: false };
    } catch (error) {
      logger.error(`Failed to get OLT tree for ${oltName}: ${error.message}`);

      // Try stale cache
      const stale = cache.getAny(`tree:${oltName}`);
      if (stale) {
        return { success: true, data: stale, stale: true };
      }

      throw error;
    }
  }

  async getAllONUs() {
    try {
      const [onus] = await db.query(`
        SELECT o.*, p.username as customer_name 
        FROM onu_list o
        LEFT JOIN pppoe_users p ON o.pppoe_user = p.username
        ORDER BY o.olt_name, o.pon_id
      `);
      return onus;
    } catch (error) {
      throw error;
    }
  }

  async getONUsByStatus(status) {
    try {
      const [onus] = await db.query('SELECT * FROM onu_list WHERE status = ? ORDER BY olt_name, pon_id', [status]);
      return onus;
    } catch (error) {
      throw error;
    }
  }

  async updateONULocation(sn, lat, lng, odp, odc) {
    try {
      await db.query('UPDATE onu_list SET location_lat = ?, location_lng = ?, odp = ?, odc = ? WHERE sn = ?', [lat, lng, odp, odc, sn]);
      logger.info(`Updated location for ONU ${sn}`);
      this.emit('onu_updated', { sn, lat, lng, odp, odc });
      return { success: true };
    } catch (error) {
      throw error;
    }
  }

  async getStats() {
    try {
      const [stats] = await db.query(`
        SELECT 
          COUNT(*) as total,
          SUM(CASE WHEN status = 'online' THEN 1 ELSE 0 END) as online,
          SUM(CASE WHEN status = 'offline' OR status = 'los' THEN 1 ELSE 0 END) as offline,
          SUM(CASE WHEN signal < ? THEN 1 ELSE 0 END) as warning
        FROM onu_list
      `, [this.thresholds.warning]);

      return stats[0];
    } catch (error) {
      throw error;
    }
  }

  startPolling() {
    if (this.polling) return;

    this.polling = true;
    logger.info(`Starting OLT polling (interval: ${this.pollIntervalMs}ms)`);

    this.pollInterval = setInterval(async () => {
      try {
        const [olts] = await db.query('SELECT olt_name FROM olt_list WHERE status = "online"');
        for (const olt of olts) {
          // scan sequentially to avoid hammering DB/OLT; if you need concurrency, change to Promise.all with throttling
          try {
            await this.scanONU(olt.olt_name);
          } catch (err) {
            logger.error(`Polling failed for ${olt.olt_name}: ${err.message}`);
          }
        }
      } catch (error) {
        logger.error('Polling error:', error.message);
      }
    }, this.pollIntervalMs);
  }

  stopPolling() {
    if (!this.polling) return;

    this.polling = false;
    if (this.pollInterval) {
      clearInterval(this.pollInterval);
      this.pollInterval = null;
    }

    logger.info('OLT polling stopped');
  }
}

// Export singleton instance
const manager = new OLTManager();
module.exports = manager;