// PPPoE Billing Hooks
const pppoeManager = require('./manager');
const logger = require('../utils/logger');

class PPPoEBillingHook {
    // Called when invoice is generated
    static async onInvoiceGenerated(username, invoice) {
        try {
            logger.info(`Invoice generated for ${username}: ${invoice.invoice_id}`);
            
            // Check if auto-suspend is enabled
            const db = require('../../config/database');
            const [settings] = await db.query(
                'SELECT value FROM settings WHERE `key` = "auto_isolate"'
            );
            
            const autoSuspend = settings.length > 0 && settings[0].value === 'true';
            
            if (!autoSuspend) {
                return;
            }

            // Check if invoice is overdue
            const dueDate = new Date(invoice.due_date);
            const now = new Date();
            
            if (now > dueDate && invoice.status === 'unpaid') {
                logger.info(`Invoice ${invoice.invoice_id} is overdue, suspending ${username}`);
                
                try {
                    await pppoeManager.suspendUser(username, 'Invoice overdue');
                } catch (error) {
                    logger.error(`Failed to auto-suspend ${username}:`, error.message);
                }
            }
        } catch (error) {
            logger.error('Billing hook error (invoice generated):', error.message);
        }
    }

    // Called when payment is received
    static async onPaymentReceived(username, payment) {
        try {
            logger.info(`Payment received for ${username}: ${payment.payment_id}`);
            
            // Check if user is suspended
            const db = require('../../config/database');
            const [users] = await db.query(
                'SELECT status FROM pppoe_users WHERE username = ?',
                [username]
            );
            
            if (users.length === 0) {
                logger.warn(`User ${username} not found in PPPoE users`);
                return;
            }

            const user = users[0];
            
            if (user.status === 'suspended') {
                logger.info(`User ${username} is suspended, auto-unsuspending after payment`);
                
                try {
                    await pppoeManager.unsuspendUser(username);
                } catch (error) {
                    logger.error(`Failed to auto-unsuspend ${username}:`, error.message);
                }
            }
        } catch (error) {
            logger.error('Billing hook error (payment received):', error.message);
        }
    }

    // Check for overdue invoices and suspend users
    static async checkOverdueInvoices() {
        try {
            const db = require('../../config/database');
            
            // Get overdue invoices
            const [invoices] = await db.query(`
                SELECT DISTINCT username 
                FROM billing 
                WHERE status = 'unpaid' 
                AND DATE(created_at) < DATE_SUB(NOW(), INTERVAL 7 DAY)
            `);
            
            logger.info(`Found ${invoices.length} users with overdue invoices`);
            
            for (const invoice of invoices) {
                try {
                    // Check if already suspended
                    const [users] = await db.query(
                        'SELECT status FROM pppoe_users WHERE username = ?',
                        [invoice.username]
                    );
                    
                    if (users.length > 0 && users[0].status !== 'suspended') {
                        await pppoeManager.suspendUser(invoice.username, 'Invoice overdue (auto)');
                        logger.info(`Auto-suspended ${invoice.username} for overdue invoice`);
                    }
                } catch (error) {
                    logger.error(`Failed to suspend ${invoice.username}:`, error.message);
                }
            }
        } catch (error) {
            logger.error('Failed to check overdue invoices:', error.message);
        }
    }
}

module.exports = PPPoEBillingHook;
