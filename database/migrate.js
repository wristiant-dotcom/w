const mysql = require('mysql2/promise');
const fs = require('fs');
const path = require('path');
require('dotenv').config();

async function migrate() {
    let connection;
    try {
        console.log('🔌 Connecting to MySQL...');
        console.log(`   Host: ${process.env.DB_HOST || 'localhost'}`);
        console.log(`   User: ${process.env.DB_USER || 'root'}`);
        console.log(`   Database: ${process.env.DB_NAME || 'smartnet_isp'}`);
        
        connection = await mysql.createConnection({
            host: process.env.DB_HOST || 'localhost',
            user: process.env.DB_USER || 'root',
            password: process.env.DB_PASS || '',
            multipleStatements: true
        });

        console.log('✔ Connected to MySQL');
        console.log('📦 Reading schema.sql...');
        const schema = fs.readFileSync(path.join(__dirname, 'schema.sql'), 'utf8');
        
        console.log('🚀 Executing migration...');
        await connection.query(schema);
        
        console.log('✅ Database migrated successfully!');
        console.log(`✅ Database '${process.env.DB_NAME || 'smartnet_isp'}' is ready!`);
        await connection.end();
    } catch (error) {
        console.error('❌ Migration failed:', error.message);
        console.error('');
        console.error('Troubleshooting:');
        console.error('1. Make sure MySQL is running');
        console.error('2. Check your .env file has correct credentials');
        console.error('3. Ensure MySQL user has CREATE DATABASE permission');
        console.error('');
        console.error('Full error:', error);
        if (connection) await connection.end();
        process.exit(1);
    }
}

migrate();
