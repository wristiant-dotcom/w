const mysql = require('mysql2/promise');
const fs = require('fs');
const path = require('path');
require('dotenv').config();

async function reset() {
    try {
        const connection = await mysql.createConnection({
            host: process.env.DB_HOST || 'localhost',
            user: process.env.DB_USER || 'root',
            password: process.env.DB_PASS || '',
            multipleStatements: true
        });

        console.log('⚠️  WARNING: This will delete all data!');
        console.log('🗑️  Dropping database...');
        await connection.query(`DROP DATABASE IF EXISTS ${process.env.DB_NAME || 'smartnet_isp'}`);
        
        console.log('📦 Reading schema.sql...');
        const schema = fs.readFileSync(path.join(__dirname, 'schema.sql'), 'utf8');
        
        console.log('🚀 Creating fresh database...');
        await connection.query(schema);
        
        console.log('🌱 Loading seed data...');
        const seed = fs.readFileSync(path.join(__dirname, 'seed.sql'), 'utf8');
        await connection.query(seed);
        
        console.log('✅ Database reset successfully!');
        await connection.end();
    } catch (error) {
        console.error('❌ Reset failed:', error.message);
        process.exit(1);
    }
}

reset();
