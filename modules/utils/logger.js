const db = require('../../config/database');

class Logger {
    static async log(source, type, message, data = null) {
        try {
            await db.query(
                'INSERT INTO logs (source, type, message, data) VALUES (?, ?, ?, ?)',
                [source, type, message, JSON.stringify(data)]
            );
            console.log(`[${source}] ${type}: ${message}`);
        } catch (error) {
            console.error('Logger error:', error.message);
        }
    }

    static info(message, data = null) {
        console.log(`[INFO] ${message}`, data || '');
        this.log('system', 'info', message, data).catch(() => {});
    }

    static warn(message, data = null) {
        console.warn(`[WARN] ${message}`, data || '');
        this.log('system', 'warn', message, data).catch(() => {});
    }

    static error(message, data = null) {
        console.error(`[ERROR] ${message}`, data || '');
        this.log('system', 'error', message, data).catch(() => {});
    }

    static debug(message, data = null) {
        if (process.env.DEBUG === 'true') {
            console.log(`[DEBUG] ${message}`, data || '');
        }
    }

    static async getLogs(limit = 100, source = null) {
        try {
            let query = 'SELECT * FROM logs';
            let params = [];
            
            if (source) {
                query += ' WHERE source = ?';
                params.push(source);
            }
            
            query += ' ORDER BY created_at DESC LIMIT ?';
            params.push(limit);
            
            const [rows] = await db.query(query, params);
            return rows;
        } catch (error) {
            console.error('Get logs error:', error.message);
            return [];
        }
    }
}

module.exports = Logger;
