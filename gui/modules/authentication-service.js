const bcrypt = require('bcrypt');
const crypto = require('crypto');
const jwt = require('jsonwebtoken');
const DatabaseManager = require('./database-manager');

/**
 * User roles and their permissions
 */
const ROLES = {
    ADMIN: {
        name: 'Administrator',
        permissions: [
            'user_management',
            'system_configuration',
            'vehicle_configuration',
            'data_export',
            'audit_log_access',
            'template_management',
            'dtc_scanning',
            'pid_management'
        ]
    },
    
    TECHNICIAN: {
        name: 'Technician',
        permissions: [
            'vehicle_configuration',
            'data_export',
            'template_access',
            'dtc_scanning',
            'pid_management'
        ]
    },
    
    USER: {
        name: 'User',
        permissions: [
            'vehicle_view',
            'basic_configuration',
            'template_access'
        ]
    }
};

/**
 * Authentication Service - Handles user authentication, authorization, and session management
 */
class AuthenticationService {
    constructor() {
        this.db = new DatabaseManager();
        this.jwtSecret = process.env.JWT_SECRET || this.generateJWTSecret();
        this.sessionTimeout = 8 * 60 * 60 * 1000; // 8 hours in milliseconds
        this.maxLoginAttempts = 5;
        this.lockoutDuration = 15 * 60 * 1000; // 15 minutes
        this.loginAttempts = new Map(); // In-memory store for login attempts
    }

    /**
     * Initialize the authentication service
     */
    async initialize() {
        await this.db.initialize();
        console.log('Authentication service initialized');
    }

    /**
     * Generate a secure JWT secret
     */
    generateJWTSecret() {
        return crypto.randomBytes(64).toString('hex');
    }

    /**
     * Validate username format
     */
    validateUsername(username) {
        const usernameRegex = /^[a-zA-Z0-9_]{3,20}$/;
        return usernameRegex.test(username);
    }

    /**
     * Validate email format
     */
    validateEmail(email) {
        const emailRegex = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
        return emailRegex.test(email);
    }

    /**
     * Validate password requirements
     */
    validatePassword(password) {
        // At least 8 characters, one uppercase, one lowercase, one number
        const passwordRegex = /^(?=.*[a-z])(?=.*[A-Z])(?=.*\d).{8,}$/;
        return passwordRegex.test(password);
    }

    /**
     * Check if user is locked out due to failed login attempts
     */
    isUserLockedOut(username) {
        const attempts = this.loginAttempts.get(username);
        if (!attempts) return false;

        if (attempts.count >= this.maxLoginAttempts) {
            const timeSinceLockout = Date.now() - attempts.lastAttempt;
            return timeSinceLockout < this.lockoutDuration;
        }

        return false;
    }

    /**
     * Record a failed login attempt
     */
    recordFailedLogin(username) {
        const attempts = this.loginAttempts.get(username) || { count: 0, lastAttempt: 0 };
        attempts.count++;
        attempts.lastAttempt = Date.now();
        this.loginAttempts.set(username, attempts);
    }

    /**
     * Clear failed login attempts for a user
     */
    clearFailedLogins(username) {
        this.loginAttempts.delete(username);
    }

    /**
     * Register a new user
     */
    async register(username, email, password, role = 'user') {
        try {
            // Validate input
            if (!this.validateUsername(username)) {
                throw new Error('Username must be 3-20 characters and contain only letters, numbers, and underscores');
            }

            if (!this.validateEmail(email)) {
                throw new Error('Please provide a valid email address');
            }

            if (!this.validatePassword(password)) {
                throw new Error('Password must be at least 8 characters with uppercase, lowercase, and number');
            }

            if (!ROLES[role.toUpperCase()]) {
                throw new Error('Invalid user role');
            }

            // Check if user already exists
            const existingUser = await this.db.get(
                'SELECT id FROM users WHERE username = ? OR email = ?',
                [username, email]
            );

            if (existingUser) {
                throw new Error('Username or email already exists');
            }

            // Hash password
            const passwordHash = await bcrypt.hash(password, 12);

            // Create user
            const result = await this.db.run(`
                INSERT INTO users (username, email, password_hash, role)
                VALUES (?, ?, ?, ?)
            `, [username, email, passwordHash, role.toLowerCase()]);

            return {
                id: result.lastID,
                username,
                email,
                role: role.toLowerCase()
            };
        } catch (error) {
            console.error('Registration failed:', error);
            throw error;
        }
    }

    /**
     * Authenticate a user
     */
    async authenticate(username, password) {
        try {
            // Check for lockout
            if (this.isUserLockedOut(username)) {
                throw new Error('Account temporarily locked due to too many failed login attempts');
            }

            // Get user from database
            const user = await this.db.get(
                'SELECT * FROM users WHERE username = ?',
                [username]
            );

            if (!user) {
                this.recordFailedLogin(username);
                throw new Error('Invalid username or password');
            }

            if (!user.is_active) {
                throw new Error('Account is disabled');
            }

            // Verify password
            const isValidPassword = await bcrypt.compare(password, user.password_hash);
            if (!isValidPassword) {
                this.recordFailedLogin(username);
                throw new Error('Invalid username or password');
            }

            // Clear failed login attempts
            this.clearFailedLogins(username);

            // Update last login
            await this.updateLastLogin(user.id);

            // Create session
            const sessionToken = this.generateSessionToken();
            await this.createSession(user.id, sessionToken);

            // Generate JWT token
            const jwtToken = jwt.sign(
                { userId: user.id, username: user.username, role: user.role },
                this.jwtSecret,
                { expiresIn: '8h' }
            );

            return {
                user: {
                    id: user.id,
                    username: user.username,
                    email: user.email,
                    role: user.role,
                    permissions: ROLES[user.role.toUpperCase()]?.permissions || []
                },
                token: jwtToken,
                sessionToken: sessionToken
            };
        } catch (error) {
            console.error('Authentication failed:', error);
            throw error;
        }
    }

    /**
     * Validate a session token
     */
    async validateSession(sessionToken) {
        try {
            const session = await this.db.get(`
                SELECT s.*, u.username, u.role, u.is_active, u.email
                FROM user_sessions s
                JOIN users u ON s.user_id = u.id
                WHERE s.session_token = ? AND s.expires_at > datetime('now')
            `, [sessionToken]);

            if (!session || !session.is_active) {
                return null;
            }

            return {
                id: session.user_id,
                username: session.username,
                email: session.email,
                role: session.role,
                permissions: ROLES[session.role.toUpperCase()]?.permissions || []
            };
        } catch (error) {
            console.error('Session validation failed:', error);
            return null;
        }
    }

    /**
     * Validate a JWT token
     */
    async validateJWTToken(token) {
        try {
            const decoded = jwt.verify(token, this.jwtSecret);
            
            // Get fresh user data
            const user = await this.db.get(
                'SELECT * FROM users WHERE id = ? AND is_active = 1',
                [decoded.userId]
            );

            if (!user) {
                return null;
            }

            return {
                id: user.id,
                username: user.username,
                email: user.email,
                role: user.role,
                permissions: ROLES[user.role.toUpperCase()]?.permissions || []
            };
        } catch (error) {
            console.error('JWT validation failed:', error);
            return null;
        }
    }

    /**
     * Check if user has permission
     */
    hasPermission(user, permission) {
        if (!user || !user.permissions) {
            return false;
        }
        return user.permissions.includes(permission);
    }

    /**
     * Check if user has role
     */
    hasRole(user, requiredRole) {
        if (!user) {
            return false;
        }
        return user.role === requiredRole.toLowerCase();
    }

    /**
     * Logout user (invalidate session)
     */
    async logout(sessionToken) {
        try {
            await this.db.run(
                'DELETE FROM user_sessions WHERE session_token = ?',
                [sessionToken]
            );
            return true;
        } catch (error) {
            console.error('Logout failed:', error);
            return false;
        }
    }

    /**
     * Update user's last login time
     */
    async updateLastLogin(userId) {
        await this.db.run(
            'UPDATE users SET last_login = datetime("now") WHERE id = ?',
            [userId]
        );
    }

    /**
     * Generate a secure session token
     */
    generateSessionToken() {
        return crypto.randomBytes(32).toString('hex');
    }

    /**
     * Create a new session
     */
    async createSession(userId, sessionToken) {
        const expiresAt = new Date(Date.now() + this.sessionTimeout);
        
        await this.db.run(`
            INSERT INTO user_sessions (user_id, session_token, expires_at)
            VALUES (?, ?, ?)
        `, [userId, sessionToken, expiresAt.toISOString()]);
    }

    /**
     * Clean up expired sessions
     */
    async cleanupExpiredSessions() {
        try {
            const result = await this.db.run(
                'DELETE FROM user_sessions WHERE expires_at <= datetime("now")'
            );
            console.log(`Cleaned up ${result.changes} expired sessions`);
        } catch (error) {
            console.error('Failed to cleanup expired sessions:', error);
        }
    }

    /**
     * Get all users (admin only)
     */
    async getAllUsers() {
        return await this.db.all(`
            SELECT id, username, email, role, created_at, last_login, is_active
            FROM users
            ORDER BY created_at DESC
        `);
    }

    /**
     * Update user
     */
    async updateUser(userId, updates) {
        const allowedFields = ['email', 'role', 'is_active'];
        const setClause = [];
        const values = [];

        for (const [key, value] of Object.entries(updates)) {
            if (allowedFields.includes(key)) {
                setClause.push(`${key} = ?`);
                values.push(value);
            }
        }

        if (setClause.length === 0) {
            throw new Error('No valid fields to update');
        }

        values.push(userId);

        const query = `
            UPDATE users 
            SET ${setClause.join(', ')}, updated_at = datetime('now')
            WHERE id = ?
        `;

        await this.db.run(query, values);
    }

    /**
     * Change user password
     */
    async changePassword(userId, oldPassword, newPassword) {
        // Get current user
        const user = await this.db.get('SELECT * FROM users WHERE id = ?', [userId]);
        if (!user) {
            throw new Error('User not found');
        }

        // Verify old password
        const isValidOldPassword = await bcrypt.compare(oldPassword, user.password_hash);
        if (!isValidOldPassword) {
            throw new Error('Current password is incorrect');
        }

        // Validate new password
        if (!this.validatePassword(newPassword)) {
            throw new Error('New password must be at least 8 characters with uppercase, lowercase, and number');
        }

        // Hash new password
        const newPasswordHash = await bcrypt.hash(newPassword, 12);

        // Update password
        await this.db.run(
            'UPDATE users SET password_hash = ?, updated_at = datetime("now") WHERE id = ?',
            [newPasswordHash, userId]
        );
    }

    /**
     * Delete user
     */
    async deleteUser(userId) {
        // Don't allow deletion of the last admin user
        const adminCount = await this.db.get(
            'SELECT COUNT(*) as count FROM users WHERE role = "admin" AND is_active = 1'
        );

        const user = await this.db.get('SELECT role FROM users WHERE id = ?', [userId]);
        
        if (user && user.role === 'admin' && adminCount.count <= 1) {
            throw new Error('Cannot delete the last admin user');
        }

        await this.db.run('DELETE FROM users WHERE id = ?', [userId]);
    }

    /**
     * Close the authentication service
     */
    async close() {
        await this.db.close();
    }
}

module.exports = { AuthenticationService, ROLES };