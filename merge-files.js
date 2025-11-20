#!/usr/bin/env node

/**
 * File Merger Script
 * Menggabungkan semua file .md dan .sql dalam folder project
 * 
 * Usage:
 *   node merge-files.js ./project-folder
 *   node merge-files.js ./project-folder --test
 *   node merge-files.js . --test
 */

const fs = require('fs');
const path = require('path');

// Configuration
const config = {
    testMode: process.argv.includes('--test'),
    targetFolder: process.argv[2] || '.',
    outputFolder: process.argv[2] || '.',
    extensions: {
        md: '.md',
        sql: '.sql'
    },
    excludeFolders: ['node_modules', '.git', 'wa_session', '.wwebjs_auth', 'dist', 'build'],
    excludeFiles: ['merged.md', 'merged.sql', 'package-lock.json']
};

// Statistics
const stats = {
    md: { files: 0, linesBefore: 0, linesAfter: 0, skipped: [] },
    sql: { files: 0, linesBefore: 0, linesAfter: 0, skipped: [] }
};

/**
 * Recursively find all files with specific extension
 */
function findFiles(dir, extension, fileList = []) {
    const files = fs.readdirSync(dir);

    files.forEach(file => {
        const filePath = path.join(dir, file);
        const stat = fs.statSync(filePath);

        // Skip excluded folders
        if (stat.isDirectory()) {
            if (!config.excludeFolders.includes(file)) {
                findFiles(filePath, extension, fileList);
            }
            return;
        }

        // Add file if matches extension and not excluded
        if (path.extname(file) === extension && !config.excludeFiles.includes(file)) {
            fileList.push(filePath);
        }
    });

    return fileList;
}

/**
 * Clean markdown content in test mode
 */
function cleanMarkdown(content) {
    if (!config.testMode) return content;

    let lines = content.split('\n');
    const originalLines = lines.length;

    // Remove comment blocks
    lines = lines.filter(line => {
        const trimmed = line.trim();
        return !trimmed.startsWith('<!--') && !trimmed.endsWith('-->');
    });

    // Remove excessive empty lines (keep max 2)
    let cleaned = [];
    let emptyCount = 0;
    
    for (const line of lines) {
        if (line.trim() === '') {
            emptyCount++;
            if (emptyCount <= 2) {
                cleaned.push(line);
            }
        } else {
            emptyCount = 0;
            cleaned.push(line);
        }
    }

    // Remove placeholder sections
    cleaned = cleaned.filter(line => {
        const lower = line.toLowerCase();
        return !lower.includes('[placeholder]') && 
               !lower.includes('[todo]') &&
               !lower.includes('[draft]');
    });

    return cleaned.join('\n');
}

/**
 * Clean SQL content in test mode
 */
function cleanSQL(content) {
    if (!config.testMode) return content;

    let lines = content.split('\n');
    const originalLines = lines.length;

    // Remove single-line comments
    lines = lines.filter(line => {
        const trimmed = line.trim();
        return !trimmed.startsWith('--') || trimmed.startsWith('-- ===') || trimmed.startsWith('-- File:');
    });

    // Remove multi-line comments
    let inComment = false;
    lines = lines.filter(line => {
        if (line.trim().startsWith('/*')) inComment = true;
        if (inComment) {
            if (line.trim().endsWith('*/')) inComment = false;
            return false;
        }
        return true;
    });

    // Remove INSERT sample data (keep structure only)
    lines = lines.filter(line => {
        const trimmed = line.trim().toUpperCase();
        // Keep INSERT if it's for default/system data
        if (trimmed.startsWith('INSERT')) {
            return trimmed.includes('DEFAULT') || 
                   trimmed.includes('SYSTEM') ||
                   trimmed.includes('ADMIN') ||
                   trimmed.includes('OWNER');
        }
        return true;
    });

    // Remove excessive empty lines
    let cleaned = [];
    let emptyCount = 0;
    
    for (const line of lines) {
        if (line.trim() === '') {
            emptyCount++;
            if (emptyCount <= 2) {
                cleaned.push(line);
            }
        } else {
            emptyCount = 0;
            cleaned.push(line);
        }
    }

    return cleaned.join('\n');
}

/**
 * Merge files of specific type
 */
function mergeFiles(extension, cleanFunction) {
    const type = extension === '.md' ? 'md' : 'sql';
    console.log(`\n${'='.repeat(60)}`);
    console.log(`📄 Merging ${extension.toUpperCase()} files...`);
    console.log(`${'='.repeat(60)}\n`);

    // Find all files
    const files = findFiles(config.targetFolder, extension);
    
    if (files.length === 0) {
        console.log(`⚠️  No ${extension} files found in ${config.targetFolder}\n`);
        return;
    }

    // Sort alphabetically
    files.sort((a, b) => {
        const nameA = path.basename(a).toLowerCase();
        const nameB = path.basename(b).toLowerCase();
        return nameA.localeCompare(nameB);
    });

    console.log(`Found ${files.length} ${extension} file(s):\n`);

    // Merge content
    let mergedContent = '';
    mergedContent += `${'='.repeat(70)}\n`;
    mergedContent += `  MERGED ${extension.toUpperCase()} FILES\n`;
    mergedContent += `  Generated: ${new Date().toISOString()}\n`;
    mergedContent += `  Test Mode: ${config.testMode ? 'ENABLED' : 'DISABLED'}\n`;
    mergedContent += `  Total Files: ${files.length}\n`;
    mergedContent += `${'='.repeat(70)}\n\n`;

    files.forEach((file, index) => {
        const relativePath = path.relative(config.targetFolder, file);
        const fileName = path.basename(file);
        
        console.log(`${index + 1}. ${relativePath}`);

        try {
            let content = fs.readFileSync(file, 'utf8');
            const linesBefore = content.split('\n').length;
            stats[type].linesBefore += linesBefore;

            // Clean content if test mode
            content = cleanFunction(content);
            const linesAfter = content.split('\n').length;
            stats[type].linesAfter += linesAfter;

            // Check if file is empty after cleaning
            if (content.trim().length === 0) {
                console.log(`   ⚠️  Empty after test mode filter (${linesBefore} → 0 lines)`);
                stats[type].skipped.push(fileName);
                return;
            }

            // Add file header
            mergedContent += `\n${'─'.repeat(70)}\n`;
            mergedContent += `--- File: ${relativePath} ---\n`;
            mergedContent += `--- Lines: ${linesBefore}${config.testMode ? ` → ${linesAfter}` : ''} ---\n`;
            mergedContent += `${'─'.repeat(70)}\n\n`;

            // Add content
            mergedContent += content;
            mergedContent += '\n\n';

            stats[type].files++;

            if (config.testMode && linesBefore !== linesAfter) {
                console.log(`   📊 ${linesBefore} → ${linesAfter} lines (cleaned)`);
            } else {
                console.log(`   📊 ${linesBefore} lines`);
            }

        } catch (error) {
            console.log(`   ❌ Error reading file: ${error.message}`);
        }
    });

    // Add footer
    mergedContent += `\n${'='.repeat(70)}\n`;
    mergedContent += `--- END OF MERGED FILE ---\n`;
    mergedContent += `--- Total Files Merged: ${stats[type].files} ---\n`;
    mergedContent += `--- Total Lines: ${stats[type].linesAfter} ---\n`;
    mergedContent += `${'='.repeat(70)}\n`;

    // Write output
    const outputFile = path.join(config.outputFolder, `merged${extension}`);
    fs.writeFileSync(outputFile, mergedContent, 'utf8');

    console.log(`\n✅ Merged file saved: ${outputFile}`);
    console.log(`   Files merged: ${stats[type].files}`);
    console.log(`   Total lines: ${stats[type].linesBefore}${config.testMode ? ` → ${stats[type].linesAfter}` : ''}`);
    
    if (stats[type].skipped.length > 0) {
        console.log(`   ⚠️  Skipped (empty): ${stats[type].skipped.join(', ')}`);
    }
}

/**
 * Main function
 */
function main() {
    console.clear();
    console.log(`
╔══════════════════════════════════════════════════════════════╗
║              FILE MERGER - Documentation & SQL               ║
╚══════════════════════════════════════════════════════════════╝
`);

    console.log(`📁 Target Folder: ${path.resolve(config.targetFolder)}`);
    console.log(`📁 Output Folder: ${path.resolve(config.outputFolder)}`);
    console.log(`🧪 Test Mode: ${config.testMode ? '✅ ENABLED' : '❌ DISABLED'}`);
    
    if (config.testMode) {
        console.log(`\n⚠️  Test Mode Active:`);
        console.log(`   - Removing comments and placeholders`);
        console.log(`   - Keeping only essential structure`);
        console.log(`   - Cleaning excessive empty lines`);
    }

    // Check if target folder exists
    if (!fs.existsSync(config.targetFolder)) {
        console.error(`\n❌ Error: Folder not found: ${config.targetFolder}`);
        process.exit(1);
    }

    // Merge markdown files
    mergeFiles(config.extensions.md, cleanMarkdown);

    // Merge SQL files
    mergeFiles(config.extensions.sql, cleanSQL);

    // Summary
    console.log(`\n${'='.repeat(60)}`);
    console.log(`📊 SUMMARY`);
    console.log(`${'='.repeat(60)}\n`);

    console.log(`Markdown Files:`);
    console.log(`  Files: ${stats.md.files}`);
    console.log(`  Lines: ${stats.md.linesBefore}${config.testMode ? ` → ${stats.md.linesAfter}` : ''}`);
    if (config.testMode) {
        const mdReduction = ((1 - stats.md.linesAfter / stats.md.linesBefore) * 100).toFixed(1);
        console.log(`  Reduction: ${mdReduction}%`);
    }

    console.log(`\nSQL Files:`);
    console.log(`  Files: ${stats.sql.files}`);
    console.log(`  Lines: ${stats.sql.linesBefore}${config.testMode ? ` → ${stats.sql.linesAfter}` : ''}`);
    if (config.testMode) {
        const sqlReduction = ((1 - stats.sql.linesAfter / stats.sql.linesBefore) * 100).toFixed(1);
        console.log(`  Reduction: ${sqlReduction}%`);
    }

    console.log(`\n✅ Merge completed successfully!`);
    console.log(`\n📄 Output files:`);
    console.log(`   - ${path.join(config.outputFolder, 'merged.md')}`);
    console.log(`   - ${path.join(config.outputFolder, 'merged.sql')}`);
    console.log('');
}

// Run
try {
    main();
} catch (error) {
    console.error(`\n❌ Fatal Error: ${error.message}`);
    console.error(error.stack);
    process.exit(1);
}
