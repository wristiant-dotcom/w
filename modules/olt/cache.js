const DEFAULT_TTL_MS = 10000; // 10 seconds

class SimpleCache {
    constructor(defaultTtl) {
        this.cache = new Map();
        this.defaultTtl = defaultTtl || DEFAULT_TTL_MS;
    }

    set(key, value, ttl = this.defaultTtl) {
        const expires = Date.now() + ttl;
        this.cache.set(key, { value, expires });
    }

    get(key) {
        return this.cache.get(key);
    }

    getFresh(key) {
        const entry = this.get(key);
        if (entry && Date.now() < entry.expires) {
            return entry.value;
        }
        return null;
    }

    getRaw(key) {
        const entry = this.get(key);
        return entry ? entry.value : null;
    }

    delete(key) {
        this.cache.delete(key);
    }

    clear() {
        this.cache.clear();
    }
}

// Export a singleton instance
const cache = new SimpleCache();
module.exports = cache;