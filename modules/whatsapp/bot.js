// modules/whatsapp/bot.js
const { Client, LocalAuth } = require('whatsapp-web.js');
const qrcode = require('qrcode-terminal');
const EventEmitter = require('events');
const db = require('../../config/database');
const Logger = require('../utils/logger');
const WAAuth = require('./middleware/auth');
const CommandParser = require('./commands/parser');
const UserCommands = require('./commands/user');
const AdminCommands = require('./commands/admin');

class WhatsAppBot extends EventEmitter {
    constructor() {
        super();
        this.client = null;
        this.ready = false;
        this.qrCode = null;
        this.info = null;

        // Pending notifications queue (do not change live-monitor logic)
        // Each item: { type: 'login'|'logout'|'custom', payload: {...}, attempts: 0 }
        this._pendingNotifications = [];
        this._processingQueue = false;
        this._queueProcessInterval = 3000; // try flush every 3s when ready
    }

    async init() {
        try {
            // destroy existing client if any
            if (this.client && typeof this.client.destroy === 'function') {
                try { await this.client.destroy(); } catch (e) {}
            }

            this.client = new Client({
                authStrategy: new LocalAuth({ dataPath: process.env.WA_SESSION_PATH || './wa_session' }),
                puppeteer: {
                    headless: true,
                    args: [
                        '--no-sandbox',
                        '--disable-setuid-sandbox',
                        '--disable-dev-shm-usage',
                        '--disable-accelerated-2d-canvas',
                        '--no-first-run',
                        '--no-zygote',
                        '--disable-gpu'
                    ]
                }
            });

            this.client.on('qr', (qr) => {
                console.log('📱 Scan QR Code WhatsApp:');
                qrcode.generate(qr, { small: true });
                this.qrCode = qr;
                this.emit('qr', qr);
            });

            this.client.on('ready', async () => {
                this.info = this.client.info || null;
                this.ready = true;
                this.qrCode = null;
                console.log('✅ WhatsApp Bot Ready!', this.info ? `${this.info.pushname || 'Unknown'} (${this.info.wid?.user || 'n/a'})` : '');
                try { await Logger.log('whatsapp', 'ready', 'Bot connected', { phone: this.info?.wid?.user || null }); } catch(e){}
                this.emit('bot_ready');

                // start processing pending notifications (if any)
                this._startQueueProcessor();
            });

            this.client.on('authenticated', () => {
                console.log('✅ WhatsApp authenticated');
            });

            this.client.on('auth_failure', (msg) => {
                console.error('❌ WhatsApp auth failure:', msg);
                this.ready = false;
            });

            this.client.on('disconnected', (reason) => {
                console.log('⚠️ WhatsApp disconnected:', reason);
                this.ready = false;
                this.emit('bot_disconnected', reason);

                // stop queue processor while disconnected
                this._stopQueueProcessor();

                setTimeout(() => {
                    console.log('🔄 Reconnecting WhatsApp bot...');
                    this.init();
                }, 5000);
            });

            this.client.on('message', async (msg) => {
                try {
                    await this.handleMessage(msg);
                } catch (err) {
                    console.error('Message handler error:', err && err.message ? err.message : err);
                }
            });

            await this.client.initialize();
        } catch (error) {
            console.error('WhatsApp init error:', error && error.message ? error.message : error);
            this.ready = false;
            this.emit('bot_init_error', error);
            throw error;
        }
    }

    normalizePhone(phone) {
        if (!phone) return null;
        let p = String(phone).trim().replace(/[\s\-]/g, '');
        if (p.startsWith('+')) p = p.substring(1);
        if (!p.includes('@c.us')) p = `${p}@c.us`;
        return p;
    }

    // sendMessage with small retry (2 attempts) and robust error logging
    async sendMessage(phone, message) {
        if (!this.ready) {
            console.log('⚠️ WhatsApp bot not ready -> sendMessage skipped for', phone);
            return false;
        }
        try {
            const chatId = this.normalizePhone(phone);
            if (!chatId) {
                console.error('sendMessage: invalid phone', phone);
                return false;
            }

            let lastErr = null;
            for (let attempt = 1; attempt <= 2; attempt++) {
                try {
                    await this.client.sendMessage(chatId, message);
                    return true;
                } catch (err) {
                    lastErr = err;
                    console.warn(`Send attempt ${attempt} failed for ${chatId}:`, err && err.message ? err.message : err);
                    // small backoff
                    await new Promise(r => setTimeout(r, 300 * attempt));
                }
            }

            console.error('Send message final failure:', lastErr && lastErr.message ? lastErr.message : lastErr);
            return false;
        } catch (error) {
            console.error('Send message error:', error && error.message ? error.message : error);
            return false;
        }
    }

    // Queue processor controls
    _startQueueProcessor() {
        if (this._processingQueue) return;
        this._processingQueue = true;
        // attempt immediately and then interval
        this._processQueueTick();
        this._queueIntervalHandle = setInterval(() => this._processQueueTick(), this._queueProcessInterval);
    }

    _stopQueueProcessor() {
        this._processingQueue = false;
        if (this._queueIntervalHandle) {
            clearInterval(this._queueIntervalHandle);
            this._queueIntervalHandle = null;
        }
    }

    async _processQueueTick() {
        if (!this.ready) return;
        if (this._pendingNotifications.length === 0) return;

        // process items one by one to avoid burst
        const item = this._pendingNotifications.shift();
        if (!item) return;

        try {
            if (item.type === 'login') {
                const p = item.payload;
                console.log(`🔁 Processing queued LOGIN notify for ${p.username}`);
                const ok = await this.notifyAdminUserLoginImmediate(p.username, p.ip, p.mac, p.router);
                if (!ok && item.attempts < 3) {
                    item.attempts = (item.attempts || 0) + 1;
                    console.warn(`🔁 Requeue login ${p.username}, attempt ${item.attempts}`);
                    this._pendingNotifications.push(item);
                }
            } else if (item.type === 'logout') {
                const p = item.payload;
                console.log(`🔁 Processing queued LOGOUT notify for ${p.username}`);
                const ok = await this.notifyAdminUserLogoutImmediate(p.username, p.uptime, p.router);
                if (!ok && item.attempts < 3) {
                    item.attempts = (item.attempts || 0) + 1;
                    console.warn(`🔁 Requeue logout ${p.username}, attempt ${item.attempts}`);
                    this._pendingNotifications.push(item);
                }
            } else if (item.type === 'custom') {
                // allow any custom notification structure (future)
                const p = item.payload;
                if (typeof p.fn === 'function') {
                    try { await p.fn(); } catch (e) { console.error('Queued custom fn failed:', e && e.message ? e.message : e); }
                }
            }
        } catch (err) {
            console.error('Queue processing error:', err && err.message ? err.message : err);
        }
    }

    // Immediate (synchronous) notify helpers used by queue processor
    async notifyAdminUserLoginImmediate(username, ip, mac, router) {
        try {
            const admins = await WAAuth.listAdmins();
            console.log(`🔔 (immediate) notifyAdminUserLogin -> admins found: ${admins ? admins.length : 0}`);
            if (!admins || admins.length === 0) {
                console.warn('⚠️ No admins to notify (immediate login).');
                return false;
            }

            const now = new Date().toLocaleString('id-ID', { timeZone: 'Asia/Jakarta' });
            const message = `
🟢 *USER LOGIN*
━━━━━━━━━━━━━━━━━━━━
👤 Username: ${username}
🌐 IP: ${ip || 'N/A'}
📱 MAC: ${mac || 'N/A'}
🔌 Router: ${router}
⏰ Waktu: ${now}
━━━━━━━━━━━━━━━━━━━━
            `.trim();

            let allOk = true;
            for (const admin of admins) {
                const ok = await this.sendMessage(admin.phone, message);
                if (!ok) {
                    allOk = false;
                    console.error(`❌ sendMessage returned false for ${admin.phone} (immediate)`);
                }
                await new Promise(r => setTimeout(r, 300));
            }

            try { await Logger.log('whatsapp', 'notify_login', `Notified admins - ${username} logged in (sent=${allOk})`); } catch (e){}
            return allOk;
        } catch (error) {
            console.error('notifyAdminUserLoginImmediate error:', error && error.message ? error.message : error);
            return false;
        }
    }

    async notifyAdminUserLogoutImmediate(username, uptime, router) {
        try {
            const admins = await WAAuth.listAdmins();
            console.log(`🔔 (immediate) notifyAdminUserLogout -> admins found: ${admins ? admins.length : 0}`);
            if (!admins || admins.length === 0) {
                console.warn('⚠️ No admins to notify (immediate logout).');
                return false;
            }

            const now = new Date().toLocaleString('id-ID', { timeZone: 'Asia/Jakarta' });
            const message = `
🔴 *USER LOGOUT*
━━━━━━━━━━━━━━━━━━━━
👤 Username: ${username}
⏱️ Uptime: ${uptime || 'N/A'}
🔌 Router: ${router}
⏰ Waktu: ${now}
━━━━━━━━━━━━━━━━━━━━
            `.trim();

            let allOk = true;
            for (const admin of admins) {
                const ok = await this.sendMessage(admin.phone, message);
                if (!ok) {
                    allOk = false;
                    console.error(`❌ sendMessage returned false for ${admin.phone} (immediate)`);
                }
                await new Promise(r => setTimeout(r, 300));
            }

            try { await Logger.log('whatsapp', 'notify_logout', `Notified admins - ${username} logged out (sent=${allOk})`); } catch (e){}
            return allOk;
        } catch (error) {
            console.error('notifyAdminUserLogoutImmediate error:', error && error.message ? error.message : error);
            return false;
        }
    }

    /* ========== Notification methods for Live Monitor to call (public) ========== */
    // These keep the same signature so live-monitor doesn't need change.
    async notifyAdminUserLogin(username, ip, mac, router) {
        // If bot not ready, enqueue and return true to indicate acceptance
        if (!this.ready) {
            console.warn(`⚠️ Bot not ready — queuing login notification for ${username}`);
            this._pendingNotifications.push({ type: 'login', payload: { username, ip, mac, router }, attempts: 0 });
            return true;
        }
        // if ready, attempt immediate send
        return await this.notifyAdminUserLoginImmediate(username, ip, mac, router);
    }

    async notifyAdminUserLogout(username, uptime, router) {
        if (!this.ready) {
            console.warn(`⚠️ Bot not ready — queuing logout notification for ${username}`);
            this._pendingNotifications.push({ type: 'logout', payload: { username, uptime, router }, attempts: 0 });
            return true;
        }
        return await this.notifyAdminUserLogoutImmediate(username, uptime, router);
    }

    /* ========== Message handling & command routing ========== */
    async handleMessage(msg) {
        if (!msg || !msg.from) return;
        if (msg.from.includes('@g.us') || msg.from === 'status@broadcast') return;

        const text = (msg.body || '').trim();
        const phone = WAAuth.formatWAPhone ? WAAuth.formatWAPhone(msg.from) : this.normalizePhone(msg.from);

        console.log(`\n📱 Message received: from=${phone} text=${text.substring(0,80)}${text.length>80?'...':''}`);

        try {
            const parsed = CommandParser.parse(text);

            if (parsed.isAdmin) {
                const admin = await WAAuth.isAdmin(phone);
                if (!admin) {
                    await msg.reply('❌ *AKSES DITOLAK*\n\nAnda tidak memiliki akses ke menu admin.');
                    return;
                }
                await WAAuth.logAudit(phone, parsed.command, parsed.subCommand || null, `Command: ${text}`);
                await this.handleAdminCommand(msg, parsed, phone, admin);
                return;
            }

            await this.handleUserCommand(msg, parsed, phone);
        } catch (error) {
            console.error('Handle message error:', error && error.message ? error.message : error);
            try { await msg.reply('❌ Terjadi kesalahan sistem. Silakan coba lagi.'); } catch(e){}
            await Logger.log('whatsapp', 'error', 'Message handling error', { error: error.message || String(error), phone });
        }
    }

    async handleUserCommand(msg, parsed, phone) {
        let response = null;

        // If command requires user account, verify
        if (parsed.command !== 'menu' && parsed.command !== 'paket' && parsed.command !== 'unknown') {
            const account = await UserCommands.findUserByPhone(phone);
            if (!account) {
                const admin = await WAAuth.isAdmin(phone);
                if (!admin) {
                    await msg.reply('❌ Nomor Anda belum terdaftar di sistem.');
                    return;
                }
                await msg.reply('ℹ️ Anda admin, bukan customer. Ketik *admin* untuk menu admin.');
                return;
            }
        }

        switch (parsed.command) {
            case 'menu': {
                const isAdmin = await WAAuth.isAdmin(phone);
                response = await UserCommands.showMenu(isAdmin);
            } break;
            case 'info': response = await UserCommands.checkStatus(phone); break;
            case 'tagihan': response = await UserCommands.checkBilling(phone); break;
            case 'bayar': response = await UserCommands.paymentInfo(); break;
            case 'konfirmasi': {
                const result = await UserCommands.confirmPayment(phone);
                if (typeof result === 'object' && result.success) {
                    await msg.reply(result.message);
                    await this.notifyAdminsPaymentConfirmation(result.invoice, phone);
                    return;
                }
                response = result;
            } break;
            case 'invoice': response = await UserCommands.requestInvoice(phone); break;
            case 'paket': response = await UserCommands.packageInfo(); break;
            case 'voucher':
                if (parsed.args && parsed.args.length > 0) response = await UserCommands.redeemVoucher(phone, parsed.args[0]);
                else response = '❌ Format salah!\nContoh: voucher KODE123';
                break;
            case 'onu': response = await UserCommands.checkONU(phone); break;
            case 'menu_select': response = await this.handleMenuSelection(parsed.args.selection, phone); break;
            default: {
                const admin = await WAAuth.isAdmin(phone);
                response = admin
                    ? '❓ Perintah tidak dikenali.\nKetik *menu* untuk customer\nKetik *admin* untuk admin'
                    : '❓ Perintah tidak dikenali.\nKetik *menu* untuk melihat daftar perintah.';
            }
        }

        if (response) {
            try { await msg.reply(response); } catch (e) { console.error('Reply error:', e && e.message ? e.message : e); }
        }
    }

    async handleAdminCommand(msg, parsed, phone, admin) {
        let response = null;

        try {
            if (parsed.command === 'admin') {
                switch (parsed.subCommand) {
                    case 'menu': response = await AdminCommands.showMenu(); break;
                    case 'add': response = await AdminCommands.addAdmin(phone, parsed.args.phone, parsed.args.name); break;
                    case 'remove': response = await AdminCommands.removeAdmin(phone, parsed.args.phone); break;
                    case 'list': response = await AdminCommands.listAdmins(); break;
                    case 'broadcast': {
                        const broadcastResult = await AdminCommands.broadcast(phone, parsed.args.target, parsed.args.message);
                        if (typeof broadcastResult === 'object' && broadcastResult.success) {
                            await msg.reply(`📢 Memulai broadcast ke ${broadcastResult.targetCount} user...`);
                            await this.executeBroadcast(broadcastResult);
                            return;
                        }
                        response = broadcastResult;
                    } break;
                    case 'suspend': response = await AdminCommands.suspendUser(phone, parsed.args.username); break;
                    case 'resume': response = await AdminCommands.resumeUser(phone, parsed.args.username); break;
                    case 'voucher': response = await AdminCommands.generateVoucher(phone, parsed.args.count, parsed.args.package); break;
                    case 'notification': response = await AdminCommands.notificationSettings(parsed.args.action); break;
                    case 'stats': response = await AdminCommands.getStats(); break;
                    case 'history': response = await AdminCommands.getLoginHistory(phone, parsed.args.username, parsed.args.limit); break;
                    default: response = await AdminCommands.showMenu();
                }
            } else if (parsed.command === 'broadcast') {
                const broadcastResult = await AdminCommands.broadcast(phone, 'all', parsed.args.message);
                if (typeof broadcastResult === 'object' && broadcastResult.success) {
                    await msg.reply(`📢 Memulai broadcast ke ${broadcastResult.targetCount} user...`);
                    await this.executeBroadcast(broadcastResult);
                    return;
                }
                response = broadcastResult;
            }

            if (response) await msg.reply(response);
        } catch (error) {
            console.error('handleAdminCommand error:', error && error.message ? error.message : error);
            try { await msg.reply('❌ Terjadi kesalahan pada perintah admin.'); } catch(e){}
            await Logger.log('whatsapp', 'error', 'Admin command error', { error: error.message || String(error), phone });
        }
    }

    async executeBroadcast(broadcastData) {
        const { broadcastId, users, message } = broadcastData;
        let sent = 0;
        let failed = 0;

        for (const user of users) {
            try {
                const success = await this.sendMessage(user.phone, message);
                if (success) {
                    sent++;
                    await db.query('UPDATE broadcast_recipients SET status = ?, sent_at = NOW() WHERE broadcast_id = ? AND phone = ?', ['sent', broadcastId, user.phone]);
                } else {
                    failed++;
                    await db.query('UPDATE broadcast_recipients SET status = ?, error_message = ? WHERE broadcast_id = ? AND phone = ?', ['failed', 'Send failed', broadcastId, user.phone]);
                }
                await new Promise(resolve => setTimeout(resolve, 2000));
            } catch (error) {
                failed++;
                console.error(`Broadcast error to ${user.phone}:`, error && error.message ? error.message : error);
            }
        }

        await db.query('UPDATE broadcast_history SET total_sent = ?, total_failed = ?, status = ?, sent_at = NOW() WHERE id = ?', [sent, failed, 'completed', broadcastId]);
        await Logger.log('whatsapp', 'broadcast_completed', `Broadcast ${broadcastId} completed`, { sent, failed });
    }

    async notifyAdminsPaymentConfirmation(invoice, customerPhone) {
        try {
            const admins = await WAAuth.listAdmins();
            const [users] = await db.query('SELECT name FROM users WHERE phone = ?', [customerPhone]);
            const customerName = users.length > 0 ? users[0].name : 'Unknown';

            const message = `
🔔 *KONFIRMASI PEMBAYARAN BARU*
━━━━━━━━━━━━━━━━━━━━

👤 Customer: ${customerName}
📱 Phone: ${customerPhone}
📄 Invoice: ${invoice.invoice_id}
💰 Amount: Rp ${invoice.amount.toLocaleString('id-ID')}

⏳ Menunggu verifikasi admin
━━━━━━━━━━━━━━━━━━━━
            `.trim();

            for (const admin of admins) {
                await this.sendMessage(admin.phone, message);
                await new Promise(resolve => setTimeout(resolve, 1000));
            }
        } catch (error) {
            console.error('notifyAdminsPaymentConfirmation error:', error && error.message ? error.message : error);
        }
    }
}

module.exports = WhatsAppBot;
