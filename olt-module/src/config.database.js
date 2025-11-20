/**
 * Database configuration and connection pool
 * Uses mysql2 with promise wrapper
 */

const mysql = require('mysql2/promise');
require('dotenv').config();

const config = {
    host: process.env.DB_HOST || 'localhost',
    port: parseInt(process.env.DB_PORT) || 3306,
    user: process.env.DB_USER || 'root',
    password: process.env.DB_PASS || '',
    database: process.env.DB_NAME || 'smartnet_isp',
    waitForConnections: true,
    connectionLimit: 10,
    queueLimit: 0,
    enableKeepAlive: true,
    keepAliveInitialDelay: 0
};

let pool = null;

/**
 * Get database connection pool
 * @returns {mysql.Pool}
 */
function getPool() {
    if (!pool) {
        pool = mysql.createPool(config);
    }
    return pool;
}

/**
 * Execute a query
 * @param {string} sql - SQL query
 * @param {array} params - Query parameters
 * @returns {Promise<array>} Query results
 */
async function query(sql, params = []) {
    try {
        const connection = getPool();
        const [rows] = await connection.execute(sql, params);
        return rows;
    } catch (error) {
        console.error('Database query error:', error.message);
        throw error;
    }
}

/**
 * Get a single connection from pool
 * @returns {Promise<mysql.PoolConnection>}
 */
async function getConnection() {
    return getPool().getConnection();
}

/**
 * Close the pool
 */
async function closePool() {
    if (pool) {
        await pool.end();
        pool = null;
    }
}

module.exports = {
    getPool,
    query,
    getConnection,
    closePool,
    config
};
