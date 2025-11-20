const db = require('../../../config/database');
const Logger = require('../../utils/logger');

/**
 * WhatsApp Admin Authentication Middleware
 * Validasi nomor WA apakah terdaftar sebagai admin
 */
class WAAuth {
    /**
     * Cek apakah nomor adalah admin
     * @param {string} phone - Nomor telepon (format: 628xxx atau +628xxx)
     * @returns {Promise<Object|null>} Admin data atau null
     */
    static async isAdmin(phone) {
        try {
            // Normalize phone number
            const normalizedPhone = this.normalizePhone(phone);
            
            console.log(`   🔍 Checking admin: ${phone} → ${normalizedPhone}`);
            
            const [admins] = await db.query(
                'SELECT * FROM admin_list WHERE phone = ? AND is_active = TRUE',
                [normalizedPhone]
            );
            
            console.log(`   ${admins.length > 0 ? '✅' : '❌'} Admin check result: ${admins.length > 0 ? 'FOUND' : 'NOT FOUND'}`);
            
            return admins.length > 0 ? admins[0] : null;
        } catch (error) {
            console.error('isAdmin error:', error.message);
            return null;
        }
    }

    /**
     * Cek apakah admin adalah owner
     * @param {string} phone - Nomor telepon
     * @returns {Promise<boolean>}
     */
    static async isOwner(phone) {
        const admin = await this.isAdmin(phone);
        return admin && admin.role === 'owner';
    }

    /**
     * Tambah admin baru (hanya owner yang bisa)
     * @param {string} ownerPhone - Nomor owner yang menambahkan
     * @param {string} newAdminPhone - Nomor admin baru
     * @param {string} name - Nama admin
     * @param {string} role - Role (admin/owner)
     * @returns {Promise<Object>}
     */
    static async addAdmin(ownerPhone, newAdminPhone, name, role = 'admin') {
        try {
            // Validasi owner
            const isOwner = await this.isOwner(ownerPhone);
            if (!isOwner) {
                return { success: false, message: '❌ Hanya owner yang bisa menambah admin' };
            }

            // Normalize phone
            const normalizedPhone = this.normalizePhone(newAdminPhone);
            
            // Cek apakah sudah terdaftar
            const existing = await this.isAdmin(normalizedPhone);
            if (existing) {
                return { success: false, message: '❌ Nomor sudah terdaftar sebagai admin' };
            }

            // Insert admin baru
            await db.query(
                'INSERT INTO admin_list (phone, name, role, created_by) VALUES (?, ?, ?, ?)',
                [normalizedPhone, name, role, ownerPhone]
            );

            // Log audit
            await this.logAudit(ownerPhone, 'add_admin', normalizedPhone, `Added ${role}: ${name}`);

            return { 
                success: true, 
                message: `✅ Admin berhasil ditambahkan!\n\n👤 Nama: ${name}\n📱 Nomor: ${normalizedPhone}\n🔐 Role: ${role}` 
            };
        } catch (error) {
            console.error('addAdmin error:', error.message);
            return { success: false, message: '❌ Gagal menambah admin: ' + error.message };
        }
    }

    /**
     * Hapus admin (hanya owner yang bisa)
     * @param {string} ownerPhone - Nomor owner
     * @param {string} adminPhone - Nomor admin yang akan dihapus
     * @returns {Promise<Object>}
     */
    static async removeAdmin(ownerPhone, adminPhone) {
        try {
            // Validasi owner
            const isOwner = await this.isOwner(ownerPhone);
            if (!isOwner) {
                return { success: false, message: '❌ Hanya owner yang bisa menghapus admin' };
            }

            const normalizedPhone = this.normalizePhone(adminPhone);

            // Cek apakah admin ada
            const admin = await this.isAdmin(normalizedPhone);
            if (!admin) {
                return { success: false, message: '❌ Nomor tidak terdaftar sebagai admin' };
            }

            // Tidak bisa hapus owner
            if (admin.role === 'owner') {
                return { success: false, message: '❌ Tidak bisa menghapus owner' };
            }

            // Hapus admin
            await db.query('DELETE FROM admin_list WHERE phone = ?', [normalizedPhone]);

            // Log audit
            await this.logAudit(ownerPhone, 'remove_admin', normalizedPhone, `Removed admin: ${admin.name}`);

            return { 
                success: true, 
                message: `✅ Admin berhasil dihapus!\n\n👤 ${admin.name}\n📱 ${normalizedPhone}` 
            };
        } catch (error) {
            console.error('removeAdmin error:', error.message);
            return { success: false, message: '❌ Gagal menghapus admin: ' + error.message };
        }
    }

    /**
     * Daftar semua admin
     * @returns {Promise<Array>}
     */
    static async listAdmins() {
        try {
            const [admins] = await db.query(
                'SELECT phone, name, role, created_at FROM admin_list WHERE is_active = TRUE ORDER BY role DESC, created_at ASC'
            );
            return admins;
        } catch (error) {
            console.error('listAdmins error:', error.message);
            return [];
        }
    }

    /**
     * Log audit trail
     * @param {string} adminPhone - Nomor admin yang melakukan aksi
     * @param {string} action - Aksi yang dilakukan
     * @param {string} target - Target aksi
     * @param {string} details - Detail aksi
     */
    static async logAudit(adminPhone, action, target = null, details = null) {
        try {
            await db.query(
                'INSERT INTO audit_log (admin_phone, action, target, details) VALUES (?, ?, ?, ?)',
                [adminPhone, action, target, details]
            );
        } catch (error) {
            console.error('logAudit error:', error.message);
        }
    }

    /**
     * Normalize nomor telepon ke format +628xxx
     * @param {string} phone - Nomor telepon
     * @returns {string}
     */
    static normalizePhone(phone) {
        // Remove spaces and dashes
        let normalized = phone.replace(/[\s-]/g, '');
        
        // Convert 08xxx to +628xxx
        if (normalized.startsWith('08')) {
            normalized = '+62' + normalized.substring(1);
        }
        // Convert 628xxx to +628xxx
        else if (normalized.startsWith('628')) {
            normalized = '+' + normalized;
        }
        // Already +628xxx
        else if (!normalized.startsWith('+')) {
            normalized = '+' + normalized;
        }
        
        return normalized;
    }

    /**
     * Format phone dari WhatsApp (remove @c.us)
     * @param {string} waPhone - Format WhatsApp (628xxx@c.us)
     * @returns {string}
     */
    static formatWAPhone(waPhone) {
        const phone = waPhone.replace('@c.us', '');
        return this.normalizePhone(phone);
    }
}

module.exports = WAAuth;
