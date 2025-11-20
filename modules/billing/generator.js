const db = require('../../config/database');
const Logger = require('../utils/logger');
const moment = require('moment');

class BillingGenerator {
    static async generateMonthlyInvoices() {
        try {
            const month = moment().format('YYYY-MM');
            const [users] = await db.query('SELECT username, package FROM pppoe_users WHERE status = ?', ['active']);

            let generated = 0;
            for (const user of users) {
                const invoiceId = `INV-${month}-${user.username}`;
                
                // Check if already exists
                const [existing] = await db.query('SELECT id FROM billing WHERE invoice_id = ?', [invoiceId]);
                if (existing.length > 0) continue;

                // Get package price (default 100000)
                const amount = this.getPackagePrice(user.package);

                await db.query(
                    'INSERT INTO billing (invoice_id, username, amount, month, status) VALUES (?, ?, ?, ?, ?)',
                    [invoiceId, user.username, amount, month, 'unpaid']
                );
                generated++;
            }

            await Logger.log('billing', 'generate', `Generated ${generated} invoices for ${month}`);
            return { success: true, count: generated };
        } catch (error) {
            await Logger.log('billing', 'error', 'Failed to generate invoices', { error: error.message });
            throw error;
        }
    }

    static getPackagePrice(packageName) {
        const prices = {
            '10M': 100000,
            '20M': 150000,
            '30M': 200000,
            '50M': 300000,
            '100M': 500000
        };
        return prices[packageName] || 100000;
    }

    static async getInvoicesByUser(username) {
        try {
            const [invoices] = await db.query(
                'SELECT * FROM billing WHERE username = ? ORDER BY created_at DESC',
                [username]
            );
            return invoices;
        } catch (error) {
            throw error;
        }
    }

    static async getUnpaidInvoices() {
        try {
            const [invoices] = await db.query(
                'SELECT * FROM billing WHERE status = ? ORDER BY created_at DESC',
                ['unpaid']
            );
            return invoices;
        } catch (error) {
            throw error;
        }
    }

    static async markAsPaid(invoiceId, paymentMethod = 'manual', waBot = null) {
        try {
            const paymentId = `PAY-${Date.now()}-${Math.random().toString(36).substr(2, 9)}`;
            
            const [invoice] = await db.query('SELECT * FROM billing WHERE invoice_id = ?', [invoiceId]);
            if (invoice.length === 0) throw new Error('Invoice not found');

            await db.query('UPDATE billing SET status = ? WHERE invoice_id = ?', ['paid', invoiceId]);
            
            await db.query(
                'INSERT INTO payments (payment_id, invoice_id, username, method, amount, status) VALUES (?, ?, ?, ?, ?, ?)',
                [paymentId, invoiceId, invoice[0].username, paymentMethod, invoice[0].amount, 'success']
            );

            await Logger.log('billing', 'payment', `Invoice ${invoiceId} marked as paid`);
            
            // Send WhatsApp notification
            if (waBot && waBot.ready) {
                const [user] = await db.query('SELECT phone FROM users WHERE username = ?', [invoice[0].username]);
                if (user.length > 0 && user[0].phone) {
                    await waBot.notifyPayment(invoice[0].username, user[0].phone, invoiceId, invoice[0].amount);
                }
            }
            
            return { success: true, paymentId };
        } catch (error) {
            throw error;
        }
    }

    static async checkOverdueInvoices() {
        try {
            const gracePeriod = 3; // days
            const overdueDate = moment().subtract(gracePeriod, 'days').format('YYYY-MM-DD');

            await db.query(
                'UPDATE billing SET status = ? WHERE status = ? AND created_at < ?',
                ['overdue', 'unpaid', overdueDate]
            );

            const [overdue] = await db.query('SELECT * FROM billing WHERE status = ?', ['overdue']);
            return overdue;
        } catch (error) {
            throw error;
        }
    }
}

module.exports = BillingGenerator;
