const jwt = require('jsonwebtoken');
const bcrypt = require('bcryptjs');
const db = require('../../config/database');

const JWT_SECRET = process.env.JWT_SECRET || 'smartnet_secret_key';

class Auth {
    static async hashPassword(password) {
        return await bcrypt.hash(password, 10);
    }

    static async comparePassword(password, hash) {
        return await bcrypt.compare(password, hash);
    }

    static generateToken(user) {
        return jwt.sign(
            { id: user.id, username: user.username, role: user.role },
            JWT_SECRET,
            { expiresIn: '24h' }
        );
    }

    static verifyToken(token) {
        try {
            return jwt.verify(token, JWT_SECRET);
        } catch (error) {
            return null;
        }
    }

    static middleware(requiredRole = null) {
        return async (req, res, next) => {
            try {
                // Extract token from multiple sources
                let token = null;
                
                // 1. From Authorization header (Bearer token)
                const authHeader = req.headers.authorization;
                if (authHeader && authHeader.startsWith('Bearer ')) {
                    token = authHeader.substring(7);
                }
                
                // 2. From query parameter (fallback)
                if (!token && req.query.token) {
                    token = req.query.token;
                }
                
                // 3. From body (fallback)
                if (!token && req.body && req.body.token) {
                    token = req.body.token;
                }

                if (!token) {
                    return res.status(401).json({ 
                        success: false, 
                        error: 'No token provided',
                        message: 'Authentication required'
                    });
                }

                const decoded = Auth.verifyToken(token);
                if (!decoded) {
                    return res.status(401).json({ 
                        success: false, 
                        error: 'Invalid token',
                        message: 'Token is invalid or expired'
                    });
                }

                // Check role if required
                if (requiredRole && decoded.role !== requiredRole && decoded.role !== 'admin') {
                    return res.status(403).json({ 
                        success: false, 
                        error: 'Insufficient permissions',
                        message: `Required role: ${requiredRole}`
                    });
                }

                req.user = decoded;
                next();
            } catch (error) {
                return res.status(401).json({ 
                    success: false, 
                    error: 'Authentication failed',
                    message: error.message
                });
            }
        };
    }

    static async createDefaultAdmin() {
        try {
            const [existing] = await db.query('SELECT id FROM users WHERE role = ?', ['admin']);
            if (existing.length > 0) return;

            const password = await Auth.hashPassword(process.env.ADMIN_PASS || 'admin123');
            await db.query(
                'INSERT INTO users (name, username, password, role) VALUES (?, ?, ?, ?)',
                ['Administrator', process.env.ADMIN_USER || 'admin', password, 'admin']
            );
            console.log('✅ Default admin created');
        } catch (error) {
            console.error('Create admin error:', error.message);
        }
    }
}

module.exports = Auth;
