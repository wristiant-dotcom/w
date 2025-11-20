const db = require('../../../config/database');
const WAAuth = require('../middleware/auth');
const moment = require('moment');

/**
 * Admin Commands Handler
 * Handle semua command admin dengan whitelist security
 */
class AdminCommands {
    /**
     * Tampilkan menu admin
     */
    static async showMenu() {
        return `
⚙️ *MENU ADMIN*
━━━━━━━━━━━━━━━━━━━━

📊 *MONITORING*
stats - Statistik sistem
history - Login/logout history (10 terakhir)
history [username] - History user tertentu

👥 *USER MANAGEMENT*
suspend [username]
resume [username]

📢 *BROADCAST*
broadcast all [pesan]
broadcast active [pesan]
broadcast overdue [pesan]

🎟️ *VOUCHER*
admin voucher [jumlah]

👤 *ADMIN MANAGEMENT* (Owner)
admin list
admin tambah +628xxx Nama
admin hapus +628xxx

━━━━━━━━━━━━━━━━━━━━

📝 *Contoh:*

stats
history
history budi123
suspend budi123
resume budi123
broadcast all Maintenance malam ini
admin list
admin tambah +6285xxx Admin Budi

━━━━━━━━━━━━━━━━━━━━
💡 Ketik *menu* untuk menu customer
        `.trim();
    }

    /**
     * Tambah admin baru (owner only)
     * @param {string} ownerPhone - Nomor owner
     * @param {string} newPhone - Nomor admin baru
     * @param {string} name - Nama admin
     */
    static async addAdmin(ownerPhone, newPhone, name) {
        if (!newPhone) {
            return '❌ Format salah!\n\nContoh:\nadmin tambah +628123456789 Nama Admin';
        }

        const result = await WAAuth.addAdmin(ownerPhone, newPhone, name);
        
        // Log audit
        if (result.success) {
            await WAAuth.logAudit(ownerPhone, 'add_admin', newPhone, `Added admin: ${name}`);
        }
        
        return result.message;
    }

    /**
     * Hapus admin (owner only)
     * @param {string} ownerPhone - Nomor owner
     * @param {string} adminPhone - Nomor admin yang akan dihapus
     */
    static async removeAdmin(ownerPhone, adminPhone) {
        if (!adminPhone) {
            return '❌ Format salah!\n\nContoh:\nadmin hapus +628123456789';
        }

        const result = await WAAuth.removeAdmin(ownerPhone, adminPhone);
        
        // Log audit
        if (result.success) {
            await WAAuth.logAudit(ownerPhone, 'remove_admin', adminPhone, 'Removed admin');
        }
        
        return result.message;
    }

    /**
     * Daftar semua admin
     */
    static async listAdmins() {
        try {
            const admins = await WAAuth.listAdmins();

            if (admins.length === 0) {
                return '❌ Belum ada admin terdaftar.';
            }

            let text = '👥 *DAFTAR ADMIN*\n━━━━━━━━━━━━━━━━━━━━\n\n';

            admins.forEach((admin, idx) => {
                const icon = admin.role === 'owner' ? '👑' : '👤';
                text += `${idx + 1}. ${icon} *${admin.name}*\n`;
                text += `   📱 ${admin.phone}\n`;
                text += `   🔐 ${admin.role.toUpperCase()}\n`;
                text += `   📅 ${moment(admin.created_at).format('DD/MM/YYYY')}\n\n`;
            });

            text += `━━━━━━━━━━━━━━━━━━━━\n`;
            text += `Total: ${admins.length} admin`;

            return text;
        } catch (error) {
            console.error('listAdmins error:', error.message);
            return '❌ Terjadi kesalahan sistem.';
        }
    }

    /**
     * Broadcast message
     * @param {string} adminPhone - Nomor admin
     * @param {string} target - Target broadcast (all/active/overdue/package)
     * @param {string} message - Pesan broadcast
     */
    static async broadcast(adminPhone, target = 'all', message = '') {
        try {
            if (!message) {
                return `
❌ *Format salah!*

📝 *Contoh:*
• broadcast all Pesan untuk semua
• broadcast active Pesan untuk user aktif
• broadcast overdue Pesan untuk yang nunggak
• broadcast paket 20M Pesan untuk paket tertentu
                `.trim();
            }

            // Tentukan target users
            let query = 'SELECT u.phone, u.name, u.username FROM users u';
            let params = [];

            switch (target.toLowerCase()) {
                case 'active':
                    query += ' INNER JOIN pppoe_users p ON u.username = p.username WHERE p.status = ?';
                    params = ['active'];
                    break;
                
                case 'overdue':
                    query += ' INNER JOIN billing b ON u.username = b.username WHERE b.status = ?';
                    params = ['overdue'];
                    break;
                
                case 'paket':
                case 'package':
                    // Akan dihandle di bot.js dengan parameter tambahan
                    break;
                
                default: // all
                    query += ' WHERE u.phone IS NOT NULL AND u.phone != ""';
            }

            const [users] = await db.query(query, params);

            if (users.length === 0) {
                return '❌ Tidak ada target user untuk broadcast.';
            }

            // Insert broadcast history
            const [result] = await db.query(
                'INSERT INTO broadcast_history (admin_phone, target_type, target_filter, message, total_sent, status) VALUES (?, ?, ?, ?, ?, ?)',
                [adminPhone, target, null, message, 0, 'pending']
            );

            const broadcastId = result.insertId;

            // Insert recipients
            for (const user of users) {
                await db.query(
                    'INSERT INTO broadcast_recipients (broadcast_id, customer_id, phone, status) VALUES (?, (SELECT id FROM users WHERE username = ?), ?, ?)',
                    [broadcastId, user.username, user.phone, 'pending']
                );
            }

            // Log audit
            await WAAuth.logAudit(adminPhone, 'broadcast', target, `Broadcast to ${users.length} users`);

            return {
                success: true,
                broadcastId,
                targetCount: users.length,
                users,
                message
            };
        } catch (error) {
            console.error('broadcast error:', error.message);
            return '❌ Terjadi kesalahan sistem.';
        }
    }

    /**
     * Suspend user
     * @param {string} adminPhone - Nomor admin
     * @param {string} username - Username yang akan disuspend
     */
    static async suspendUser(adminPhone, username) {
        try {
            if (!username) {
                return '❌ Format salah!\n\nContoh:\nadmin suspend username123';
            }

            // Cek user exists
            const [users] = await db.query('SELECT * FROM pppoe_users WHERE username = ?', [username]);
            if (users.length === 0) {
                return '❌ User tidak ditemukan.';
            }

            // Update status
            await db.query(
                'UPDATE pppoe_users SET status = ? WHERE username = ?',
                ['suspended', username]
            );

            // Log audit
            await WAAuth.logAudit(adminPhone, 'suspend_user', username, 'User suspended');

            return `
✅ *USER DISUSPEND*
━━━━━━━━━━━━━━━━━━━━

👤 Username: ${username}
🔴 Status: SUSPENDED

User tidak dapat login hingga di-resume kembali.

━━━━━━━━━━━━━━━━━━━━
            `.trim();
        } catch (error) {
            console.error('suspendUser error:', error.message);
            return '❌ Terjadi kesalahan sistem.';
        }
    }

    /**
     * Resume/Activate user
     * @param {string} adminPhone - Nomor admin
     * @param {string} username - Username yang akan diaktifkan
     */
    static async resumeUser(adminPhone, username) {
        try {
            if (!username) {
                return '❌ Format salah!\n\nContoh:\nadmin resume username123';
            }

            // Cek user exists
            const [users] = await db.query('SELECT * FROM pppoe_users WHERE username = ?', [username]);
            if (users.length === 0) {
                return '❌ User tidak ditemukan.';
            }

            // Update status
            await db.query(
                'UPDATE pppoe_users SET status = ? WHERE username = ?',
                ['active', username]
            );

            // Log audit
            await WAAuth.logAudit(adminPhone, 'resume_user', username, 'User activated');

            return `
✅ *USER DIAKTIFKAN*
━━━━━━━━━━━━━━━━━━━━

👤 Username: ${username}
🟢 Status: ACTIVE

User sudah dapat login kembali.

━━━━━━━━━━━━━━━━━━━━
            `.trim();
        } catch (error) {
            console.error('resumeUser error:', error.message);
            return '❌ Terjadi kesalahan sistem.';
        }
    }

    /**
     * Generate voucher
     * @param {string} adminPhone - Nomor admin
     * @param {number} count - Jumlah voucher
     * @param {string} packageId - ID paket
     */
    static async generateVoucher(adminPhone, count = 1, packageId = null) {
        try {
            if (count < 1 || count > 100) {
                return '❌ Jumlah voucher harus antara 1-100.';
            }

            const vouchers = [];
            const validFrom = moment().format('YYYY-MM-DD');
            const validUntil = moment().add(30, 'days').format('YYYY-MM-DD');

            for (let i = 0; i < count; i++) {
                const code = this.generateVoucherCode();
                const value = 50000; // Default value
                
                await db.query(
                    'INSERT INTO vouchers (code, package_id, type, value, valid_from, valid_until, created_by) VALUES (?, ?, ?, ?, ?, ?, ?)',
                    [code, packageId || 1, 'discount', value, validFrom, validUntil, adminPhone]
                );

                vouchers.push(code);
            }

            // Log audit
            await WAAuth.logAudit(adminPhone, 'generate_voucher', null, `Generated ${count} vouchers`);

            let text = `✅ *VOUCHER BERHASIL DIBUAT*\n━━━━━━━━━━━━━━━━━━━━\n\n`;
            text += `📊 Jumlah: ${count} voucher\n`;
            text += `💰 Nilai: Rp 50,000\n`;
            text += `📅 Valid: ${validFrom} s/d ${validUntil}\n\n`;
            text += `🎟️ *Kode Voucher:*\n`;
            
            vouchers.forEach((code, idx) => {
                text += `${idx + 1}. ${code}\n`;
            });

            text += `\n━━━━━━━━━━━━━━━━━━━━`;

            return text;
        } catch (error) {
            console.error('generateVoucher error:', error.message);
            return '❌ Terjadi kesalahan sistem.';
        }
    }

    /**
     * Statistik sistem
     */
    static async getStats() {
        try {
            console.log('📊 Getting stats...');
            
            // Get PPPoE users from database (faster)
            let totalUsers = 0, activeUsers = 0, offlineUsers = 0, suspendedUsers = 0;
            
            try {
                const totalResult = await db.query('SELECT COUNT(*) as count FROM pppoe_users');
                if (totalResult && totalResult[0] && totalResult[0][0]) {
                    totalUsers = totalResult[0][0].count || 0;
                }
                
                const activeResult = await db.query('SELECT COUNT(*) as count FROM pppoe_users WHERE status = ?', ['active']);
                if (activeResult && activeResult[0] && activeResult[0][0]) {
                    activeUsers = activeResult[0][0].count || 0;
                }
                
                const offlineResult = await db.query('SELECT COUNT(*) as count FROM pppoe_users WHERE status = ?', ['offline']);
                if (offlineResult && offlineResult[0] && offlineResult[0][0]) {
                    offlineUsers = offlineResult[0][0].count || 0;
                }
                
                const suspendedResult = await db.query('SELECT COUNT(*) as count FROM pppoe_users WHERE status = ?', ['suspended']);
                if (suspendedResult && suspendedResult[0] && suspendedResult[0][0]) {
                    suspendedUsers = suspendedResult[0][0].count || 0;
                }
                
                console.log('📊 PPPoE stats:', { totalUsers, activeUsers, offlineUsers, suspendedUsers });
            } catch (err) {
                console.error('❌ Error getting PPPoE stats:', err.message);
                console.error('Stack:', err.stack);
            }
            
            // ONU
            let totalONU = 0, onlineONU = 0;
            try {
                const [onu1] = await db.query('SELECT COUNT(*) as count FROM onu_list');
                totalONU = onu1[0].count;
                const [onu2] = await db.query('SELECT COUNT(*) as count FROM onu_list WHERE status = ?', ['online']);
                onlineONU = onu2[0].count;
            } catch (e) {
                console.log('ONU query error:', e.message);
            }
            
            // Billing
            let unpaidCount = 0, overdueCount = 0, pendingCount = 0, revenue = 0;
            try {
                const [unpaid] = await db.query('SELECT COUNT(*) as count FROM billing WHERE status = ?', ['unpaid']);
                unpaidCount = unpaid[0].count;
                
                const [overdue] = await db.query('SELECT COUNT(*) as count FROM billing WHERE status = ?', ['overdue']);
                overdueCount = overdue[0].count;
                
                const [totalRev] = await db.query('SELECT SUM(amount) as total FROM billing WHERE status = ?', ['paid']);
                revenue = totalRev[0].total || 0;
                
                const [pending] = await db.query('SELECT COUNT(*) as count FROM payments WHERE status = ?', ['pending']);
                pendingCount = pending[0].count;
            } catch (e) {
                console.log('Billing query error:', e.message);
            }

            // Check if data available
            if (totalUsers === 0 && totalONU === 0) {
                return `
⚠️ *DATA BELUM TERSEDIA*
━━━━━━━━━━━━━━━━━━━━

Sistem belum terhubung dengan MikroTik atau data belum di-sync.

📝 *Setup:*
1. Tambah router MikroTik via web admin
2. Tunggu sync data (30 detik)
3. Coba stats lagi

💡 Web Admin: http://localhost:3000/admin

━━━━━━━━━━━━━━━━━━━━
⏰ ${moment().format('DD/MM/YYYY HH:mm')}
                `.trim();
            }

            return `
📊 *STATISTIK SISTEM*
━━━━━━━━━━━━━━━━━━━━

👥 *PPPoE Users*
• Total: ${totalUsers}
• Aktif: ${activeUsers}
• Offline: ${offlineUsers}
• Suspended: ${suspendedUsers}

📡 *ONU*
• Total: ${totalONU}
• Online: ${onlineONU}
• Offline: ${totalONU - onlineONU}

💰 *Billing*
• Unpaid: ${unpaidCount}
• Overdue: ${overdueCount}
• Pending Payment: ${pendingCount}
• Total Revenue: Rp ${revenue.toLocaleString('id-ID')}

━━━━━━━━━━━━━━━━━━━━
⏰ ${moment().format('DD/MM/YYYY HH:mm')}
            `.trim();
        } catch (error) {
            console.error('getStats error:', error.message);
            console.error(error.stack);
            return `❌ Terjadi kesalahan sistem.\n\nError: ${error.message}`;
        }
    }

    /**
     * Setting notifikasi
     * @param {string} action - Action (status/enable/disable)
     */
    static async notificationSettings(action = 'status') {
        try {
            if (action === 'status') {
                const [settings] = await db.query('SELECT * FROM notif_settings ORDER BY type');
                
                let text = '🔔 *SETTING NOTIFIKASI*\n━━━━━━━━━━━━━━━━━━━━\n\n';
                
                settings.forEach((setting, idx) => {
                    const status = setting.enabled ? '✅ Aktif' : '❌ Nonaktif';
                    text += `${idx + 1}. *${setting.type.toUpperCase()}*\n`;
                    text += `   Status: ${status}\n`;
                    if (setting.threshold_days) {
                        text += `   Threshold: ${setting.threshold_days} hari\n`;
                    }
                    text += `\n`;
                });

                text += `━━━━━━━━━━━━━━━━━━━━\n`;
                text += `Ketik: admin notif enable/disable`;

                return text;
            }

            return '⚠️ Fitur ini dalam pengembangan.';
        } catch (error) {
            console.error('notificationSettings error:', error.message);
            return '❌ Terjadi kesalahan sistem.';
        }
    }

    // Helper: Generate random voucher code
    static generateVoucherCode() {
        const chars = 'ABCDEFGHIJKLMNOPQRSTUVWXYZ0123456789';
        let code = 'VC-';
        for (let i = 0; i < 8; i++) {
            code += chars.charAt(Math.floor(Math.random() * chars.length));
        }
        return code;
    }

    /**
     * Get login history
     */
    static async getLoginHistory(phone, username = null, limit = 10) {
        try {
            // Verify admin
            const admin = await WAAuth.isAdmin(phone);
            if (!admin) {
                return '❌ Akses ditolak. Hanya admin yang dapat melihat login history.';
            }

            let query = 'SELECT * FROM pppoe_login_history';
            const params = [];

            if (username) {
                query += ' WHERE username = ?';
                params.push(username);
            }

            query += ' ORDER BY event_time DESC LIMIT ?';
            params.push(parseInt(limit));

            const [rows] = await db.query(query, params);

            if (rows.length === 0) {
                return username 
                    ? `ℹ️ Tidak ada history untuk user: ${username}`
                    : 'ℹ️ Belum ada login history';
            }

            let message = username 
                ? `📋 *LOGIN HISTORY: ${username}*\n`
                : `📋 *RECENT LOGIN HISTORY*\n`;
            
            message += '━━━━━━━━━━━━━━━━━━━━\n\n';

            rows.forEach((row, index) => {
                const time = new Date(row.event_time).toLocaleString('id-ID', {
                    day: '2-digit',
                    month: '2-digit',
                    hour: '2-digit',
                    minute: '2-digit'
                });

                const icon = row.event_type === 'login' ? '🟢' : '🔴';
                const event = row.event_type.toUpperCase();

                message += `${index + 1}. ${icon} *${event}*\n`;
                message += `   User: ${row.username}\n`;
                message += `   Router: ${row.router}\n`;
                
                if (row.event_type === 'login') {
                    message += `   IP: ${row.ip_addr || 'N/A'}\n`;
                    message += `   MAC: ${row.mac_addr || 'N/A'}\n`;
                } else {
                    message += `   Uptime: ${row.uptime || 'N/A'}\n`;
                }
                
                message += `   Time: ${time}\n\n`;
            });

            message += '━━━━━━━━━━━━━━━━━━━━\n';
            message += `💡 Ketik: *admin history USERNAME* untuk user tertentu`;

            await WAAuth.logAudit(phone, 'admin', 'history', `Viewed login history${username ? ' for ' + username : ''}`);

            return message.trim();
        } catch (error) {
            console.error('getLoginHistory error:', error.message);
            return '❌ Gagal mengambil login history: ' + error.message;
        }
    }
}

module.exports = AdminCommands;
