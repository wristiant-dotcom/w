/**
 * Simple logger utility
 */

const LOG_LEVELS = {
    error: 0,
    warn: 1,
    info: 2,
    debug: 3
};

const currentLevel = LOG_LEVELS[process.env.LOG_LEVEL || 'info'];

function formatTimestamp() {
    return new Date().toISOString();
}

function log(level, message, meta = null) {
    if (LOG_LEVELS[level] > currentLevel) {
        return;
    }

    const timestamp = formatTimestamp();
    const prefix = `[${timestamp}] [${level.toUpperCase()}]`;
    
    if (meta) {
        console.log(prefix, message, JSON.stringify(meta));
    } else {
        console.log(prefix, message);
    }
}

module.exports = {
    error: (message, meta) => log('error', message, meta),
    warn: (message, meta) => log('warn', message, meta),
    info: (message, meta) => log('info', message, meta),
    debug: (message, meta) => log('debug', message, meta)
};
