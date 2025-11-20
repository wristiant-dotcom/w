/**
 * SimpleCache - In-memory cache implementation with TTL support
 */

class SimpleCache {
    constructor() {
        this.cache = new Map();
    }

    /**
     * Set a cache value with optional TTL
     * @param {string} key - Cache key
     * @param {any} value - Value to cache
     * @param {number} ttl - Time to live in milliseconds (default: no expiry)
     */
    set(key, value, ttl = null) {
        const expiry = ttl ? Date.now() + ttl : null;
        this.cache.set(key, { value, expiry });
    }

    /**
     * Get a cached value
     * @param {string} key - Cache key
     * @returns {any|null} Cached value or null if not found/expired
     */
    get(key) {
        const item = this.cache.get(key);
        if (!item) return null;

        if (item.expiry && Date.now() > item.expiry) {
            this.cache.delete(key);
            return null;
        }

        return item.value;
    }

    /**
     * Delete a cache entry
     * @param {string} key - Cache key
     */
    delete(key) {
        this.cache.delete(key);
    }

    /**
     * Clear all cache entries
     */
    clear() {
        this.cache.clear();
    }

    /**
     * Check if key exists and is not expired
     * @param {string} key - Cache key
     * @returns {boolean}
     */
    has(key) {
        return this.get(key) !== null;
    }

    /**
     * Get all keys matching a pattern
     * @param {string} pattern - Pattern to match (supports * wildcard)
     * @returns {string[]} Array of matching keys
     */
    keys(pattern = '*') {
        const regex = new RegExp('^' + pattern.replace(/\*/g, '.*') + '$');
        return Array.from(this.cache.keys()).filter(key => regex.test(key));
    }

    /**
     * Clean up expired entries
     */
    cleanup() {
        const now = Date.now();
        for (const [key, item] of this.cache.entries()) {
            if (item.expiry && now > item.expiry) {
                this.cache.delete(key);
            }
        }
    }

    /**
     * Get cache statistics
     * @returns {object} Cache statistics
     */
    stats() {
        return {
            size: this.cache.size,
            keys: Array.from(this.cache.keys())
        };
    }
}

// Singleton instance
const cache = new SimpleCache();

// Auto cleanup every 5 minutes
setInterval(() => {
    cache.cleanup();
}, 5 * 60 * 1000);

module.exports = cache;
