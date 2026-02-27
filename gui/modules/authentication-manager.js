const { AuthenticationService, ROLES } = require('./authentication-service');
const AuditLogger = require('./audit-logger');
const PermissionMiddleware = require('./permission-middleware');
const { ipcMain } = require('electron');

/**
 * Authentication Manager - Coordinates authentication services for the Electron app
 */
class AuthenticationManager {
    constructor() {
        this.authService = new AuthenticationService();
        this.auditLogger = new AuditLogger();
        this.permissionMiddleware = new PermissionMiddleware(this.authService, this.auditLogger);
        
        this.isInitialized = false;
        this.currentSession = null;
        this.sessionCleanupInterval = null;
        
        // Session timeout (8 hours)
        this.sessionTimeout = 8 * 60 * 60 * 1000;
        
        // Auto-logout timer
        this.autoLogoutTimer = null;
        this.autoLogoutWarningTimer = null;
        
        this.setupIPCHandlers();
    }

    /**
     * Initialize the authentication manager
     */
    async initialize() {
        if (this.isInitialized) {
            return;
        }

        try {
            console.log('Initializing Authentication Manager...');
            
            await this.authService.initialize();
            await this.auditLogger.initialize();
            await this.permissionMiddleware.initialize();
            
            // Start session cleanup interval (every 30 minutes)
            this.sessionCleanupInterval = setInterval(() => {
                this.authService.cleanupExpiredSessions();
            }, 30 * 60 * 1000);

            // Log system startup
            await this.auditLogger.logAction(
                null,
                AuditLogger.ACTIONS.SYSTEM_STARTED,
                AuditLogger.RESOURCE_TYPES.SYSTEM,
                null,
                { timestamp: new Date().toISOString() }
            );

            this.isInitialized = true;
            console.log('Authentication Manager initialized successfully');
        } catch (error) {
            console.error('Failed to initialize Authentication Manager:', error);
            throw error;
        }
    }

    /**
     * Setup IPC handlers for renderer communication
     */
    setupIPCHandlers() {
        // Authentication handlers
        ipcMain.handle('auth:login', this.handleLogin.bind(this));
        ipcMain.handle('auth:logout', this.handleLogout.bind(this));
        ipcMain.handle('auth:register', this.handleRegister.bind(this));
        ipcMain.handle('auth:validate-session', this.handleValidateSession.bind(this));
        ipcMain.handle('auth:change-password', this.handleChangePassword.bind(this));
        ipcMain.handle('auth:get-current-user', this.handleGetCurrentUser.bind(this));
        
        // User management handlers
        ipcMain.handle('user:get-all', this.handleGetAllUsers.bind(this));
        ipcMain.handle('user:create', this.handleCreateUser.bind(this));
        ipcMain.handle('user:update', this.handleUpdateUser.bind(this));
        ipcMain.handle('user:delete', this.handleDeleteUser.bind(this));
        
        // Permission handlers
        ipcMain.handle('permissions:check', this.handleCheckPermission.bind(this));
        ipcMain.handle('permissions:get-user-permissions', this.handleGetUserPermissions.bind(this));
        ipcMain.handle('permissions:get-user-role-info', this.handleGetUserRoleInfo.bind(this));
        
        // Audit log handlers
        ipcMain.handle('audit:get-log', this.handleGetAuditLog.bind(this));
        ipcMain.handle('audit:get-stats', this.handleGetAuditStats.bind(this));
        ipcMain.handle('audit:export', this.handleExportAuditLog.bind(this));
        ipcMain.handle('audit:cleanup', this.handleCleanupAuditLog.bind(this));
    }

    /**
     * Handle login request from renderer
     */
    async handleLogin(event, { username, password }) {
        try {
            const result = await this.authService.authenticate(username, password);
            
            // Set current session
            this.currentSession = {
                user: result.user,
                token: result.token,
                sessionToken: result.sessionToken,
                loginTime: new Date(),
                lastActivity: new Date()
            };

            // Set current user in permission middleware
            this.permissionMiddleware.setCurrentUser(result.user);

            // Start auto-logout timer
            this.startAutoLogoutTimer();

            // Log successful login
            await this.auditLogger.logAction(
                result.user.id,
                AuditLogger.ACTIONS.LOGIN,
                AuditLogger.RESOURCE_TYPES.SESSION,
                null,
                { 
                    username: username,
                    loginTime: this.currentSession.loginTime.toISOString()
                }
            );

            // Send to renderer
            event.sender.send('auth:login-success', {
                user: result.user,
                token: result.token
            });

            return {
                success: true,
                user: result.user,
                token: result.token
            };
        } catch (error) {
            console.error('Login failed:', error);
            
            // Log failed login
            await this.auditLogger.logAction(
                null,
                AuditLogger.ACTIONS.LOGIN_FAILED,
                AuditLogger.RESOURCE_TYPES.SESSION,
                null,
                { 
                    username: username,
                    error: error.message
                }
            );

            return {
                success: false,
                error: error.message
            };
        }
    }

    /**
     * Handle logout request from renderer
     */
    async handleLogout(event, { sessionToken }) {
        try {
            if (this.currentSession) {
                // Log logout
                await this.auditLogger.logAction(
                    this.currentSession.user.id,
                    AuditLogger.ACTIONS.LOGOUT,
                    AuditLogger.RESOURCE_TYPES.SESSION,
                    null,
                    { 
                        username: this.currentSession.user.username,
                        sessionDuration: Date.now() - this.currentSession.loginTime.getTime()
                    }
                );
            }

            // Invalidate session
            if (sessionToken) {
                await this.authService.logout(sessionToken);
            }

            // Clear current session
            this.currentSession = null;
            this.permissionMiddleware.setCurrentUser(null);

            // Stop auto-logout timer
            this.stopAutoLogoutTimer();

            // Notify renderer
            event.sender.send('auth:logout-success');

            return { success: true };
        } catch (error) {
            console.error('Logout failed:', error);
            return {
                success: false,
                error: error.message
            };
        }
    }

    /**
     * Handle user registration
     */
    async handleRegister(event, { username, email, password, role }) {
        try {
            // Check permission for user creation
            if (!await this.permissionMiddleware.checkPermission('user_management')) {
                throw new Error('Permission denied: user_management required');
            }

            const user = await this.authService.register(username, email, password, role);
            
            // Log user creation
            await this.auditLogger.logAction(
                this.currentSession?.user?.id,
                AuditLogger.ACTIONS.USER_CREATED,
                AuditLogger.RESOURCE_TYPES.USER,
                user.id.toString(),
                { 
                    username: user.username,
                    email: user.email,
                    role: user.role
                }
            );

            return {
                success: true,
                user: user
            };
        } catch (error) {
            console.error('Registration failed:', error);
            return {
                success: false,
                error: error.message
            };
        }
    }

    /**
     * Handle session validation
     */
    async handleValidateSession(event, { sessionToken }) {
        try {
            const user = await this.authService.validateSession(sessionToken);
            
            if (user) {
                // Update session activity
                if (this.currentSession) {
                    this.currentSession.lastActivity = new Date();
                    this.resetAutoLogoutTimer();
                }

                this.permissionMiddleware.setCurrentUser(user);
                
                return {
                    success: true,
                    user: user
                };
            } else {
                return {
                    success: false,
                    error: 'Invalid or expired session'
                };
            }
        } catch (error) {
            console.error('Session validation failed:', error);
            return {
                success: false,
                error: error.message
            };
        }
    }

    /**
     * Handle password change
     */
    async handleChangePassword(event, { oldPassword, newPassword }) {
        try {
            if (!this.currentSession) {
                throw new Error('No active session');
            }

            await this.authService.changePassword(
                this.currentSession.user.id,
                oldPassword,
                newPassword
            );

            // Log password change
            await this.auditLogger.logAction(
                this.currentSession.user.id,
                AuditLogger.ACTIONS.PASSWORD_CHANGED,
                AuditLogger.RESOURCE_TYPES.USER,
                this.currentSession.user.id.toString(),
                { username: this.currentSession.user.username }
            );

            return { success: true };
        } catch (error) {
            console.error('Password change failed:', error);
            return {
                success: false,
                error: error.message
            };
        }
    }

    /**
     * Get current user
     */
    async handleGetCurrentUser(event) {
        return {
            success: true,
            user: this.currentSession?.user || null
        };
    }

    /**
     * Handle get all users request
     */
    async handleGetAllUsers(event) {
        try {
            if (!await this.permissionMiddleware.checkPermission('user_management')) {
                throw new Error('Permission denied: user_management required');
            }

            const users = await this.authService.getAllUsers();
            return {
                success: true,
                users: users
            };
        } catch (error) {
            console.error('Get all users failed:', error);
            return {
                success: false,
                error: error.message
            };
        }
    }

    /**
     * Handle create user request
     */
    async handleCreateUser(event, { username, email, password, role }) {
        return this.handleRegister(event, { username, email, password, role });
    }

    /**
     * Handle update user request
     */
    async handleUpdateUser(event, { userId, updates }) {
        try {
            if (!await this.permissionMiddleware.checkPermission('user_management')) {
                throw new Error('Permission denied: user_management required');
            }

            await this.authService.updateUser(userId, updates);

            // Log user update
            await this.auditLogger.logAction(
                this.currentSession?.user?.id,
                AuditLogger.ACTIONS.USER_UPDATED,
                AuditLogger.RESOURCE_TYPES.USER,
                userId.toString(),
                { updates: updates }
            );

            return { success: true };
        } catch (error) {
            console.error('Update user failed:', error);
            return {
                success: false,
                error: error.message
            };
        }
    }

    /**
     * Handle delete user request
     */
    async handleDeleteUser(event, { userId }) {
        try {
            if (!await this.permissionMiddleware.checkPermission('user_management')) {
                throw new Error('Permission denied: user_management required');
            }

            await this.authService.deleteUser(userId);

            // Log user deletion
            await this.auditLogger.logAction(
                this.currentSession?.user?.id,
                AuditLogger.ACTIONS.USER_DELETED,
                AuditLogger.RESOURCE_TYPES.USER,
                userId.toString()
            );

            return { success: true };
        } catch (error) {
            console.error('Delete user failed:', error);
            return {
                success: false,
                error: error.message
            };
        }
    }

    /**
     * Handle permission check
     */
    async handleCheckPermission(event, { permission }) {
        try {
            const hasPermission = await this.permissionMiddleware.checkPermission(permission);
            return {
                success: true,
                hasPermission: hasPermission
            };
        } catch (error) {
            return {
                success: false,
                error: error.message
            };
        }
    }

    /**
     * Handle get user permissions
     */
    async handleGetUserPermissions(event) {
        try {
            const permissions = this.permissionMiddleware.getUserPermissions();
            return {
                success: true,
                permissions: permissions
            };
        } catch (error) {
            return {
                success: false,
                error: error.message
            };
        }
    }

    /**
     * Handle get user role info
     */
    async handleGetUserRoleInfo(event) {
        try {
            const roleInfo = this.permissionMiddleware.getUserRoleInfo();
            return {
                success: true,
                roleInfo: roleInfo
            };
        } catch (error) {
            return {
                success: false,
                error: error.message
            };
        }
    }

    /**
     * Handle get audit log
     */
    async handleGetAuditLog(event, filters) {
        try {
            if (!await this.permissionMiddleware.checkPermission('audit_log_access')) {
                throw new Error('Permission denied: audit_log_access required');
            }

            const auditLog = await this.auditLogger.getAuditLog(filters);
            return {
                success: true,
                auditLog: auditLog
            };
        } catch (error) {
            console.error('Get audit log failed:', error);
            return {
                success: false,
                error: error.message
            };
        }
    }

    /**
     * Handle get audit stats
     */
    async handleGetAuditStats(event, filters) {
        try {
            if (!await this.permissionMiddleware.checkPermission('audit_log_access')) {
                throw new Error('Permission denied: audit_log_access required');
            }

            const stats = await this.auditLogger.getAuditStats(filters);
            return {
                success: true,
                stats: stats
            };
        } catch (error) {
            console.error('Get audit stats failed:', error);
            return {
                success: false,
                error: error.message
            };
        }
    }

    /**
     * Handle export audit log
     */
    async handleExportAuditLog(event, filters) {
        try {
            if (!await this.permissionMiddleware.checkPermission('audit_log_access')) {
                throw new Error('Permission denied: audit_log_access required');
            }

            const csvData = await this.auditLogger.exportAuditLog(filters);
            
            // Log export action
            await this.auditLogger.logAction(
                this.currentSession?.user?.id,
                AuditLogger.ACTIONS.DATA_EXPORTED,
                AuditLogger.RESOURCE_TYPES.AUDIT,
                null,
                { format: 'CSV', filters: filters }
            );

            return {
                success: true,
                data: csvData
            };
        } catch (error) {
            console.error('Export audit log failed:', error);
            return {
                success: false,
                error: error.message
            };
        }
    }

    /**
     * Handle cleanup audit log
     */
    async handleCleanupAuditLog(event, { daysToKeep }) {
        try {
            if (!await this.permissionMiddleware.checkPermission('system_configuration')) {
                throw new Error('Permission denied: system_configuration required');
            }

            const deletedCount = await this.auditLogger.cleanupOldEntries(daysToKeep);
            
            // Log cleanup action
            await this.auditLogger.logAction(
                this.currentSession?.user?.id,
                AuditLogger.ACTIONS.SYSTEM_MAINTENANCE,
                AuditLogger.RESOURCE_TYPES.AUDIT,
                null,
                { action: 'cleanup', daysToKeep: daysToKeep, deletedCount: deletedCount }
            );

            return {
                success: true,
                deletedCount: deletedCount
            };
        } catch (error) {
            console.error('Cleanup audit log failed:', error);
            return {
                success: false,
                error: error.message
            };
        }
    }

    /**
     * Start auto-logout timer
     */
    startAutoLogoutTimer() {
        this.stopAutoLogoutTimer(); // Clear existing timers

        // Warning timer (7.5 hours)
        this.autoLogoutWarningTimer = setTimeout(() => {
            if (this.currentSession) {
                // Send warning to renderer
                const mainWindow = require('./window-manager').getMainWindow();
                if (mainWindow) {
                    mainWindow.webContents.send('auth:logout-warning', {
                        remainingTime: 30 * 60 * 1000 // 30 minutes
                    });
                }
            }
        }, 7.5 * 60 * 60 * 1000); // 7.5 hours

        // Auto-logout timer (8 hours)
        this.autoLogoutTimer = setTimeout(async () => {
            if (this.currentSession) {
                console.log('Auto-logout due to session timeout');
                
                // Log auto-logout
                await this.auditLogger.logAction(
                    this.currentSession.user.id,
                    AuditLogger.ACTIONS.LOGOUT,
                    AuditLogger.RESOURCE_TYPES.SESSION,
                    null,
                    { 
                        reason: 'automatic_timeout',
                        sessionDuration: Date.now() - this.currentSession.loginTime.getTime()
                    }
                );

                // Force logout
                await this.handleLogout({ sender: { send: () => {} } }, {
                    sessionToken: this.currentSession.sessionToken
                });

                // Notify renderer
                const mainWindow = require('./window-manager').getMainWindow();
                if (mainWindow) {
                    mainWindow.webContents.send('auth:auto-logout');
                }
            }
        }, this.sessionTimeout);
    }

    /**
     * Reset auto-logout timer (on user activity)
     */
    resetAutoLogoutTimer() {
        if (this.currentSession) {
            this.startAutoLogoutTimer();
        }
    }

    /**
     * Stop auto-logout timer
     */
    stopAutoLogoutTimer() {
        if (this.autoLogoutTimer) {
            clearTimeout(this.autoLogoutTimer);
            this.autoLogoutTimer = null;
        }
        if (this.autoLogoutWarningTimer) {
            clearTimeout(this.autoLogoutWarningTimer);
            this.autoLogoutWarningTimer = null;
        }
    }

    /**
     * Get authentication status
     */
    isAuthenticated() {
        return this.currentSession !== null;
    }

    /**
     * Get current user
     */
    getCurrentUser() {
        return this.currentSession?.user || null;
    }

    /**
     * Cleanup on app exit
     */
    async cleanup() {
        try {
            // Log system shutdown
            if (this.currentSession) {
                await this.auditLogger.logAction(
                    this.currentSession.user.id,
                    AuditLogger.ACTIONS.SYSTEM_SHUTDOWN,
                    AuditLogger.RESOURCE_TYPES.SYSTEM,
                    null,
                    { timestamp: new Date().toISOString() }
                );
            }

            // Stop timers
            this.stopAutoLogoutTimer();
            
            if (this.sessionCleanupInterval) {
                clearInterval(this.sessionCleanupInterval);
            }

            // Close database connections
            await this.authService.close();
            
            console.log('Authentication Manager cleanup completed');
        } catch (error) {
            console.error('Authentication Manager cleanup failed:', error);
        }
    }
}

module.exports = AuthenticationManager;