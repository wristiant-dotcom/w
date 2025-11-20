const db = require('../../../config/database');
const moment = require('moment');

/**
 * User Commands Handler
 * Handle semua command dari customer/user biasa
 */
class UserCommands {
    /**
     * Helper: Cari user berdasarkan phone
     * @param {string} phone - Nomor telepon
     * @returns {Promise<Object|null>}
     */
    static async findUserByPhone(phone) {
        try {
            // Coba cari di pppoe_users.phone dulu (jika kolom ada)
            const [direct] = await db.query(
                'SELECT * FROM pppoe_users WHERE phone = ? LIMIT 1',
                [phone]
            );
            
            if (direct.length > 0) {
                return direct[0];
            }

            // Jika tidak ada, cari via join dengan users
            const [joined] = await db.query(
                `SELECT p.*, u.name as user_name, u.phone as user_phone
                 FROM pppoe_users p
                 INNER JOIN users u ON p.username = u.username
                 WHERE u.phone = ?
                 LIMIT 1`,
                [phone]
            );

            if (joined.length > 0) {
                return joined[0];
            }

            return null;
        } catch (error) {
            console.error('findUserByPhone error:', error.message);
            return null;
        }
    }
    /**
     * Tampilkan menu user
     */
    static async showMenu(isAdmin = false) {
        let menu = `
🤖 *SMARTNET ISP BOT*
━━━━━━━━━━━━━━━━━━━━

📋 *MENU CUSTOMER*
1️⃣ Cek Status Akun
2️⃣ Cek Tagihan
3️⃣ Konfirmasi Pembayaran
4️⃣ Request Invoice
5️⃣ Info Paket
6️⃣ Redeem Voucher
7️⃣ Cek Signal ONU

━━━━━━━━━━━━━━━━━━━━
💡 Ketik angka atau perintah
Contoh: *1* atau *tagihan*
        `.trim();

        if (isAdmin) {
            menu += `\n\n⚙️ Ketik *admin* untuk menu admin`;
        } else {
            menu += `\n\n📞 Butuh bantuan? Hubungi admin`;
        }

        return menu;
    }

    /**
     * Cek status akun user
     * @param {string} phone - Nomor telepon user
     */
    static async checkStatus(phone) {
        try {
            const account = await this.findUserByPhone(phone);
            
            if (!account) {
                return '❌ Nomor Anda belum terdaftar di sistem.\n\nSilakan hubungi admin untuk registrasi.';
            }

            // Ambil tagihan terakhir
            const [invoices] = await db.query(
                'SELECT * FROM billing WHERE username = ? AND status = ? ORDER BY created_at DESC LIMIT 1',
                [user.username, 'unpaid']
            );

            const hasUnpaid = invoices.length > 0;

            const displayName = account.user_name || account.name || account.username;
            
            return `
📊 *STATUS AKUN*
━━━━━━━━━━━━━━━━━━━━

👤 *Nama:* ${displayName}
🆔 *Username:* ${account.username}
📦 *Paket:* ${account.package || account.profile || 'N/A'}
🔌 *Status:* ${this.formatStatus(account.status)}
🌐 *IP Address:* ${account.ip_addr || 'Offline'}
📡 *MAC Address:* ${account.mac_addr || 'N/A'}
⏱️ *Last Seen:* ${account.last_seen ? moment(account.last_seen).format('DD/MM/YYYY HH:mm') : 'N/A'}
📊 *Uptime:* ${account.last_uptime || 'N/A'}

${hasUnpaid ? '⚠️ *Ada tagihan belum dibayar!*\nKetik *tagihan* untuk cek detail' : '✅ *Tidak ada tagihan*'}

━━━━━━━━━━━━━━━━━━━━
Ketik *menu* untuk kembali
            `.trim();
        } catch (error) {
            console.error('checkStatus error:', error.message);
            return '❌ Terjadi kesalahan sistem. Silakan coba lagi.';
        }
    }

    /**
     * Cek tagihan user
     * @param {string} phone - Nomor telepon user
     */
    static async checkBilling(phone) {
        try {
            const account = await this.findUserByPhone(phone);
            
            if (!account) {
                return '❌ Nomor tidak terdaftar.';
            }

            const username = account.username;

            const [invoices] = await db.query(
                'SELECT * FROM billing WHERE username = ? AND status IN (?, ?) ORDER BY created_at DESC LIMIT 5',
                [username, 'unpaid', 'overdue']
            );

            if (invoices.length === 0) {
                return '✅ *TIDAK ADA TAGIHAN*\n\nSemua tagihan Anda sudah lunas!\n\nKetik *menu* untuk kembali';
            }

            let text = '💰 *TAGIHAN ANDA*\n━━━━━━━━━━━━━━━━━━━━\n\n';
            let total = 0;

            invoices.forEach((inv, idx) => {
                text += `${idx + 1}. 📄 *${inv.invoice_id}*\n`;
                text += `   💵 Rp ${inv.amount.toLocaleString('id-ID')}\n`;
                text += `   📅 ${inv.month}\n`;
                text += `   🔴 Status: ${inv.status === 'overdue' ? 'TERLAMBAT' : 'Belum Bayar'}\n\n`;
                total += parseFloat(inv.amount);
            });

            text += `━━━━━━━━━━━━━━━━━━━━\n`;
            text += `💰 *TOTAL: Rp ${total.toLocaleString('id-ID')}*\n\n`;
            text += `Ketik *bayar* untuk info pembayaran\n`;
            text += `Ketik *konfirmasi* setelah transfer`;

            return text;
        } catch (error) {
            console.error('checkBilling error:', error.message);
            return '❌ Terjadi kesalahan sistem.';
        }
    }

    /**
     * Info pembayaran
     */
    static async paymentInfo() {
        try {
            // Ambil dari settings atau hardcode
            return `
💳 *INFORMASI PEMBAYARAN*
━━━━━━━━━━━━━━━━━━━━

🏦 *Bank BCA*
No. Rek: 1234567890
a.n. SmartNet ISP

🏦 *Bank Mandiri*
No. Rek: 0987654321
a.n. SmartNet ISP

💰 *E-Wallet*
OVO/DANA/GoPay: 081234567890

━━━━━━━━━━━━━━━━━━━━

📸 *Setelah transfer:*
Ketik *konfirmasi* dan kirim bukti transfer

⚠️ *Penting:*
- Transfer sesuai nominal tagihan
- Simpan bukti transfer
- Konfirmasi maksimal 1x24 jam

━━━━━━━━━━━━━━━━━━━━
Ketik *menu* untuk kembali
            `.trim();
        } catch (error) {
            return '❌ Terjadi kesalahan sistem.';
        }
    }

    /**
     * Konfirmasi pembayaran
     * @param {string} phone - Nomor telepon user
     */
    static async confirmPayment(phone) {
        try {
            const account = await this.findUserByPhone(phone);
            
            if (!account) {
                return '❌ Nomor tidak terdaftar.';
            }

            const username = account.username;
            const name = account.user_name || account.name || account.username;

            // Ambil tagihan unpaid
            const [invoices] = await db.query(
                'SELECT * FROM billing WHERE username = ? AND status IN (?, ?) ORDER BY created_at ASC LIMIT 1',
                [username, 'unpaid', 'overdue']
            );

            if (invoices.length === 0) {
                return '✅ Tidak ada tagihan yang perlu dikonfirmasi.';
            }

            const invoice = invoices[0];

            // Insert payment pending
            const paymentId = `PAY-${Date.now()}-${Math.random().toString(36).substr(2, 9)}`;
            await db.query(
                'INSERT INTO payments (payment_id, invoice_id, username, method, amount, status) VALUES (?, ?, ?, ?, ?, ?)',
                [paymentId, invoice.invoice_id, username, 'transfer', invoice.amount, 'pending']
            );

            // Notifikasi admin (akan dihandle di bot.js)
            return {
                success: true,
                message: `
✅ *KONFIRMASI DITERIMA*
━━━━━━━━━━━━━━━━━━━━

📄 Invoice: ${invoice.invoice_id}
💵 Jumlah: Rp ${invoice.amount.toLocaleString('id-ID')}
👤 Nama: ${name}

📸 *Silakan kirim bukti transfer*
(Foto/Screenshot)

⏳ Pembayaran akan diverifikasi oleh admin dalam 1x24 jam.

━━━━━━━━━━━━━━━━━━━━
ID Pembayaran: ${paymentId}
                `.trim(),
                paymentId,
                invoice
            };
        } catch (error) {
            console.error('confirmPayment error:', error.message);
            return '❌ Terjadi kesalahan sistem.';
        }
    }

    /**
     * Request invoice
     * @param {string} phone - Nomor telepon user
     */
    static async requestInvoice(phone) {
        try {
            const account = await this.findUserByPhone(phone);
            
            if (!account) {
                return '❌ Nomor tidak terdaftar.';
            }

            const username = account.username;

            const [invoices] = await db.query(
                'SELECT * FROM billing WHERE username = ? ORDER BY created_at DESC LIMIT 3',
                [username]
            );

            if (invoices.length === 0) {
                return '❌ Belum ada invoice.';
            }

            let text = '📄 *INVOICE ANDA*\n━━━━━━━━━━━━━━━━━━━━\n\n';

            invoices.forEach((inv, idx) => {
                text += `${idx + 1}. *${inv.invoice_id}*\n`;
                text += `   💵 Rp ${inv.amount.toLocaleString('id-ID')}\n`;
                text += `   📅 ${inv.month}\n`;
                text += `   ✅ Status: ${this.formatInvoiceStatus(inv.status)}\n`;
                if (inv.pdf_url) {
                    text += `   📥 Download: ${inv.pdf_url}\n`;
                }
                text += `\n`;
            });

            text += `━━━━━━━━━━━━━━━━━━━━\n`;
            text += `Ketik *menu* untuk kembali`;

            return text;
        } catch (error) {
            console.error('requestInvoice error:', error.message);
            return '❌ Terjadi kesalahan sistem.';
        }
    }

    /**
     * Info paket
     */
    static async packageInfo() {
        try {
            const [packages] = await db.query(
                'SELECT * FROM packages WHERE is_active = TRUE ORDER BY price ASC'
            );

            if (packages.length === 0) {
                return '❌ Belum ada paket tersedia.';
            }

            let text = '📦 *PAKET INTERNET*\n━━━━━━━━━━━━━━━━━━━━\n\n';

            packages.forEach((pkg, idx) => {
                text += `${idx + 1}. *${pkg.name}*\n`;
                text += `   🚀 Speed: ${pkg.speed_profile}\n`;
                text += `   💰 Harga: Rp ${pkg.price.toLocaleString('id-ID')}/bulan\n`;
                if (pkg.quota_mb) {
                    text += `   📊 Kuota: ${(pkg.quota_mb / 1024).toFixed(0)} GB\n`;
                } else {
                    text += `   ♾️ Unlimited\n`;
                }
                text += `\n`;
            });

            text += `━━━━━━━━━━━━━━━━━━━━\n`;
            text += `💡 Untuk ganti paket, hubungi admin\n`;
            text += `Ketik *menu* untuk kembali`;

            return text;
        } catch (error) {
            console.error('packageInfo error:', error.message);
            return '❌ Terjadi kesalahan sistem.';
        }
    }

    /**
     * Redeem voucher
     * @param {string} phone - Nomor telepon user
     * @param {string} code - Kode voucher
     */
    static async redeemVoucher(phone, code) {
        try {
            const account = await this.findUserByPhone(phone);
            
            if (!account) {
                return '❌ Nomor tidak terdaftar.';
            }

            const customerId = account.id;
            const username = account.username;

            // Cek voucher
            const [vouchers] = await db.query(
                'SELECT * FROM vouchers WHERE code = ? AND is_active = TRUE AND valid_from <= CURDATE() AND valid_until >= CURDATE()',
                [code.toUpperCase()]
            );

            if (vouchers.length === 0) {
                return '❌ Kode voucher tidak valid atau sudah kadaluarsa.';
            }

            const voucher = vouchers[0];

            // Cek usage limit
            if (voucher.used_count >= voucher.max_usage) {
                return '❌ Voucher sudah mencapai batas penggunaan.';
            }

            // Cek apakah user sudah pernah pakai
            const [usage] = await db.query(
                'SELECT * FROM voucher_usage WHERE voucher_id = ? AND customer_id = ?',
                [voucher.id, customerId]
            );

            if (usage.length > 0) {
                return '❌ Anda sudah pernah menggunakan voucher ini.';
            }

            // Apply voucher (tergantung type)
            // Untuk sekarang, catat usage dulu
            await db.query(
                'INSERT INTO voucher_usage (voucher_id, customer_id) VALUES (?, ?)',
                [voucher.id, customerId]
            );

            await db.query(
                'UPDATE vouchers SET used_count = used_count + 1 WHERE id = ?',
                [voucher.id]
            );

            return `
✅ *VOUCHER BERHASIL DIGUNAKAN!*
━━━━━━━━━━━━━━━━━━━━

🎟️ Kode: ${voucher.code}
💰 Nilai: Rp ${voucher.value.toLocaleString('id-ID')}
📦 Paket: ${voucher.package_id}

Voucher akan diproses oleh admin.
Terima kasih! 🎉

━━━━━━━━━━━━━━━━━━━━
Ketik *menu* untuk kembali
            `.trim();
        } catch (error) {
            console.error('redeemVoucher error:', error.message);
            return '❌ Terjadi kesalahan sistem.';
        }
    }

    /**
     * Cek signal ONU
     * @param {string} phone - Nomor telepon user
     */
    static async checkONU(phone) {
        try {
            const account = await this.findUserByPhone(phone);
            
            if (!account) {
                return '❌ Nomor tidak terdaftar.';
            }

            // Cek ONU
            if (!account.ont_sn) {
                return '❌ ONU belum terdaftar di sistem.\n\nHubungi admin untuk registrasi ONU.';
            }

            const ontSn = account.ont_sn;

            // Ambil data ONU
            const [onu] = await db.query('SELECT * FROM onu_list WHERE sn = ?', [ontSn]);
            if (onu.length === 0) {
                return '❌ Data ONU tidak ditemukan.';
            }

            const device = onu[0];
            const signal = parseFloat(device.signal) || 0;
            const signalStatus = signal > -27 ? '✅ Bagus' : signal > -30 ? '⚠️ Cukup' : '❌ Lemah';

            return `
📡 *INFO ONU*
━━━━━━━━━━━━━━━━━━━━

🔢 *Serial:* ${device.sn}
📶 *Signal:* ${signal} dBm ${signalStatus}
🔌 *Status:* ${device.status === 'online' ? '🟢 Online' : '🔴 Offline'}
⏱️ *Uptime:* ${device.uptime || 'N/A'}
🏢 *OLT:* ${device.olt_name}
📍 *PON:* ${device.pon_id}
🆔 *ONU ID:* ${device.onu_id || 'N/A'}

━━━━━━━━━━━━━━━━━━━━

${signal > -27 ? '✅ Signal Anda dalam kondisi baik' : '⚠️ Signal lemah, hubungi teknisi jika internet lambat'}

━━━━━━━━━━━━━━━━━━━━
Ketik *menu* untuk kembali
            `.trim();
        } catch (error) {
            console.error('checkONU error:', error.message);
            return '❌ Terjadi kesalahan sistem.';
        }
    }

    // Helper functions
    static formatStatus(status) {
        const statusMap = {
            'active': '🟢 Aktif',
            'offline': '🔴 Offline',
            'suspended': '🟡 Suspended'
        };
        return statusMap[status] || status;
    }

    static formatInvoiceStatus(status) {
        const statusMap = {
            'paid': '✅ Lunas',
            'unpaid': '⏳ Belum Bayar',
            'overdue': '🔴 Terlambat'
        };
        return statusMap[status] || status;
    }
}

module.exports = UserCommands;
