#!/usr/bin/env node

/**
 * OLT Dashboard Enhancement Migration Script
 * Applies database schema changes for enhanced monitoring features
 */

const fs = require('fs');
const path = require('path');
const db = require('../config/database');

async function runMigration() {
    console.log('🔄 Starting OLT Dashboard Enhancement Migration...\n');

    const migrationFile = path.join(__dirname, 'migrations', '001_olt_enhancements.sql');
    
    if (!fs.existsSync(migrationFile)) {
        console.error('❌ Migration file not found:', migrationFile);
        process.exit(1);
    }

    const sql = fs.readFileSync(migrationFile, 'utf8');
    
    // Remove comments and split by semicolon
    const cleanedSQL = sql
        .split('\n')
        .filter(line => !line.trim().startsWith('--'))
        .join('\n');
    
    const statements = cleanedSQL
        .split(';')
        .map(s => s.trim())
        .filter(s => s.length > 0);

    console.log(`📋 Found ${statements.length} SQL statements to execute\n`);

    let successCount = 0;
    let errorCount = 0;

    for (let i = 0; i < statements.length; i++) {
        const statement = statements[i];
        
        // Extract statement type for logging
        const statementType = statement.split(/\s+/)[0].toUpperCase();
        
        try {
            console.log(`[${i + 1}/${statements.length}] Executing: ${statementType}...`);
            await db.query(statement);
            console.log(`   ✅ Success`);
            successCount++;
        } catch (error) {
            // Some errors are acceptable (e.g., "Event already exists")
            if (error.message.includes('already exists') || 
                error.message.includes('Duplicate column') ||
                error.message.includes('Duplicate key')) {
                console.log(`   ⚠️  Skipped (already exists)`);
                successCount++;
            } else {
                console.error(`   ❌ Error:`, error.message);
                errorCount++;
            }
        }
    }

    console.log('\n' + '='.repeat(60));
    console.log(`✅ Success: ${successCount}`);
    console.log(`❌ Errors: ${errorCount}`);
    console.log('='.repeat(60));

    if (errorCount === 0) {
        console.log('\n🎉 Migration completed successfully!');
        console.log('\nNew tables created:');
        console.log('  - onu_signal_history (time-series signal data)');
        console.log('  - olt_alert_config (alert configuration)');
        console.log('  - olt_alert_history (alert logs)');
        console.log('  - olt_dashboard_prefs (user preferences)');
        console.log('\nEnhancements to onu_list:');
        console.log('  - temperature, voltage, bias_current columns');
        console.log('  - onu_name, description columns');
        console.log('  - alert_status tracking');
    } else {
        console.log('\n⚠️  Migration completed with some errors.');
        console.log('Please review the error messages above.');
    }

    process.exit(errorCount > 0 ? 1 : 0);
}

// Run migration
runMigration().catch(error => {
    console.error('\n💥 Migration failed:', error);
    process.exit(1);
});
