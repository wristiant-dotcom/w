// PPPoE Session Cache
const logger = require('../utils/logger');

class PPPoECache {
    constructor(ttl = 10000) { // 10s default TTL
        this.cache = new Map();
        this.ttl = ttl;
    }

    set(key, value) {
        const entry = {
            value,
            timestamp: Date.now(),
            stale: false
        };
        this.cache.set(key, entry);
    }

    get(key) {
        const entry = this.cache.get(key);
        if (!entry) return null;

        const age = Date.now() - entry.timestamp;
        if (age > this.ttl) {
            entry.stale = true;
        }

        return entry;
    }

    getFresh(key) {
        const entry = this.get(key);
        return (entry && !entry.stale) ? entry.value : null;
    }

    getAny(key) {
        const entry = this.get(key);
        return entry ? { ...entry.value, stale: entry.stale } : null;
    }

    delete(key) {
        return this.cache.delete(key);
    }

    clear() {
        this.cache.clear();
    }

    // Calculate session diff for bandwidth
    calculateDiff(username, newSession) {
        const cached = this.getFresh(`session:${username}`);
        
        if (!cached) {
            this.set(`session:${username}`, newSession);
            return null;
        }

        const timeDiff = (Date.now() - cached.timestamp) / 1000; // seconds
        
        if (timeDiff === 0) return null;

        const rxDiff = newSession.rx_total - cached.rx_total;
        const txDiff = newSession.tx_total - cached.tx_total;

        const diff = {
            username,
            rx_bps: Math.max(0, Math.floor(rxDiff * 8 / timeDiff)),
            tx_bps: Math.max(0, Math.floor(txDiff * 8 / timeDiff)),
            rx_total: newSession.rx_total,
            tx_total: newSession.tx_total
        };

        this.set(`session:${username}`, newSession);
        
        return diff;
    }

    cleanup() {
        const now = Date.now();
        let removed = 0;
        
        for (const [key, entry] of this.cache.entries()) {
            if (now - entry.timestamp > this.ttl * 2) {
                this.cache.delete(key);
                removed++;
            }
        }
        
        if (removed > 0) {
            logger.debug(`PPPoE cache cleanup: removed ${removed} entries`);
        }
    }
}

// Global cache instance
const cache = new PPPoECache(10000);

// Cleanup every 30 seconds
setInterval(() => cache.cleanup(), 30000);

module.exports = cache;
