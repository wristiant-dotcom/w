class CommandParser {
    static parse(text) {
        const raw = text.trim();
        const lower = raw.toLowerCase();
        const parts = raw.split(/\s+/);
        const cmd = parts[0].toLowerCase();

        // ============================
        // ADMIN COMMANDS (prefix admin)
        // ============================
        if (cmd === 'admin') {
            return this.parseAdmin(parts);
        }

        // ============================
        // ADMIN SHORTCUTS
        // ============================
        const adminShortcuts = {
            'bc': 'broadcast',
            'broadcast': 'broadcast',
            'suspend': 'suspend',
            'isolir': 'suspend',
            'resume': 'resume',
            'aktifkan': 'resume',
            'activate': 'resume'
        };

        if (adminShortcuts[cmd]) {
            return {
                command: 'admin',
                subCommand: adminShortcuts[cmd],
                isAdmin: true,
                args: parts.slice(1)
            };
        }

        // ============================
        // USER COMMANDS
        // ============================
        const userCmdMap = {
            'menu': 'menu',
            'help': 'menu',
            'info': 'info',
            'status': 'info',
            'tagihan': 'tagihan',
            'bill': 'tagihan',
            'bayar': 'bayar',
            'pay': 'bayar',
            'konfirmasi': 'konfirmasi',
            'confirm': 'konfirmasi',
            'invoice': 'invoice',
            'paket': 'paket',
            'package': 'paket',
            'voucher': 'voucher',
            'redeem': 'voucher',
            'onu': 'onu',
            'signal': 'onu'
        };

        if (userCmdMap[cmd]) {
            return this.parseOnuIfNeeded(userCmdMap[cmd], parts);
        }

        // ============================
        // NUMERIC (MENU SELECTION)
        // hanya valid jika cuma angka saja
        // ============================
        if (/^\d+$/.test(lower) && parts.length === 1) {
            return {
                command: 'menu_select',
                isAdmin: false,
                args: { selection: parseInt(lower) }
            };
        }

        return { command: 'unknown', isAdmin: false, args: [] };
    }

    // ============ ONT SPECIAL PARSER ============
    static parseOnuIfNeeded(command, parts) {
        if (command !== 'onu') {
            return { command, isAdmin: false, args: parts.slice(1) };
        }

        let pon = null, onu = null, mac = null;

        if (parts[1]) {
            if (/^\d+\/\d+$/.test(parts[1])) {
                const [p, o] = parts[1].split('/');
                pon = parseInt(p);
                onu = parseInt(o);
            } else if (/^[0-9a-f:]{11,}$/.test(parts[1].toLowerCase())) {
                mac = parts[1];
            }
        }

        return {
            command: 'onu',
            isAdmin: false,
            args: { pon, onu, mac }
        };
    }

    // ============ ADMIN PARSER ============
    static parseAdmin(parts) {
        const sub = (parts[1] || 'menu').toLowerCase();

        switch (sub) {
            case 'list':
            case 'ls':
            case 'daftar':
                return { command: 'admin', subCommand: 'list', isAdmin: true, args: {} };

            case 'broadcast':
            case 'bc':
                return {
                    command: 'admin',
                    subCommand: 'broadcast',
                    isAdmin: true,
                    args: {
                        target: parts[2] || 'all',
                        message: parts.slice(3).join(' ')
                    }
                };

            case 'suspend':
            case 'isolir':
                return {
                    command: 'admin',
                    subCommand: 'suspend',
                    isAdmin: true,
                    args: { username: parts[2] }
                };

            case 'resume':
            case 'aktifkan':
            case 'activate':
                return {
                    command: 'admin',
                    subCommand: 'resume',
                    isAdmin: true,
                    args: { username: parts[2] }
                };

            case 'add':
            case 'tambah':
                return {
                    command: 'admin',
                    subCommand: 'add',
                    isAdmin: true,
                    args: {
                        phone: parts[2] || null,
                        name: parts.slice(3).join(' ') || 'Admin'
                    }
                };

            case 'remove':
            case 'delete':
            case 'hapus':
                return {
                    command: 'admin',
                    subCommand: 'remove',
                    isAdmin: true,
                    args: { phone: parts[2] }
                };

            default:
                return { command: 'admin', subCommand: 'menu', isAdmin: true, args: {} };
        }
    }
}

module.exports = CommandParser;
