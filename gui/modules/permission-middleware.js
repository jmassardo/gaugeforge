const { AuthenticationService, ROLES } = require('./authentication-service');
const AuditLogger = require('./audit-logger');

/**
 * Permission Middleware - Handles authorization and access control
 */
class PermissionMiddleware {
    constructor(authService = null, auditLogger = null) {
        this.authService = authService || new AuthenticationService();
        this.auditLogger = auditLogger || new AuditLogger();
        this.currentUser = null;
    }

    /**
     * Initialize the middleware
     */
    async initialize() {
        if (!this.authService.db.isInitialized) {
            await this.authService.initialize();
        }
        if (!this.auditLogger.isInitialized) {
            await this.auditLogger.initialize();
        }
    }

    /**
     * Set the current authenticated user
     */
    setCurrentUser(user) {
        this.currentUser = user;
    }

    /**
     * Get the current authenticated user
     */
    getCurrentUser() {
        return this.currentUser;
    }

    /**
     * Middleware to require authentication
     */
    requireAuth() {
        return async (req, res, next) => {
            try {
                const token = this.extractToken(req);
                
                if (!token) {
                    await this.auditLogger.logAction(
                        null, 
                        AuditLogger.ACTIONS.UNAUTHORIZED_ACCESS, 
                        AuditLogger.RESOURCE_TYPES.SESSION,
                        null,
                        { 
                            endpoint: req.url || 'unknown',
                            reason: 'No authentication token provided'
                        }
                    );
                    return this.unauthorized(res, 'Authentication required');
                }

                let user;
                
                // Try JWT token first
                if (token.startsWith('Bearer ')) {
                    const jwtToken = token.replace('Bearer ', '');
                    user = await this.authService.validateJWTToken(jwtToken);
                } else {
                    // Try session token
                    user = await this.authService.validateSession(token);
                }

                if (!user) {
                    await this.auditLogger.logAction(
                        null,
                        AuditLogger.ACTIONS.UNAUTHORIZED_ACCESS,
                        AuditLogger.RESOURCE_TYPES.SESSION,
                        null,
                        { 
                            endpoint: req.url || 'unknown',
                            reason: 'Invalid or expired token'
                        }
                    );
                    return this.unauthorized(res, 'Invalid or expired session');
                }

                req.user = user;
                this.setCurrentUser(user);
                next();
            } catch (error) {
                console.error('Authentication middleware error:', error);
                await this.auditLogger.logAction(
                    null,
                    AuditLogger.ACTIONS.SECURITY_VIOLATION,
                    AuditLogger.RESOURCE_TYPES.SESSION,
                    null,
                    { 
                        endpoint: req.url || 'unknown',
                        error: error.message
                    }
                );
                return this.unauthorized(res, 'Authentication failed');
            }
        };
    }

    /**
     * Middleware to require specific permission
     */
    requirePermission(permission) {
        return async (req, res, next) => {
            try {
                const user = req.user || this.currentUser;
                
                if (!user) {
                    return this.unauthorized(res, 'Authentication required');
                }

                if (!this.hasPermission(user, permission)) {
                    await this.auditLogger.logAction(
                        user.id,
                        AuditLogger.ACTIONS.PERMISSION_DENIED,
                        AuditLogger.RESOURCE_TYPES.SYSTEM,
                        null,
                        { 
                            permission: permission,
                            userRole: user.role,
                            endpoint: req.url || 'unknown'
                        }
                    );
                    return this.forbidden(res, `Permission '${permission}' required`);
                }

                next();
            } catch (error) {
                console.error('Permission middleware error:', error);
                return this.forbidden(res, 'Permission check failed');
            }
        };
    }

    /**
     * Middleware to require specific role
     */
    requireRole(requiredRole) {
        return async (req, res, next) => {
            try {
                const user = req.user || this.currentUser;
                
                if (!user) {
                    return this.unauthorized(res, 'Authentication required');
                }

                if (!this.hasRole(user, requiredRole)) {
                    await this.auditLogger.logAction(
                        user.id,
                        AuditLogger.ACTIONS.PERMISSION_DENIED,
                        AuditLogger.RESOURCE_TYPES.SYSTEM,
                        null,
                        { 
                            requiredRole: requiredRole,
                            userRole: user.role,
                            endpoint: req.url || 'unknown'
                        }
                    );
                    return this.forbidden(res, `Role '${requiredRole}' required`);
                }

                next();
            } catch (error) {
                console.error('Role middleware error:', error);
                return this.forbidden(res, 'Role check failed');
            }
        };
    }

    /**
     * Check if current user has permission
     */
    async checkPermission(permission) {
        const user = this.getCurrentUser();
        if (!user) {
            return false;
        }
        return this.hasPermission(user, permission);
    }

    /**
     * Check if current user has role
     */
    async checkRole(role) {
        const user = this.getCurrentUser();
        if (!user) {
            return false;
        }
        return this.hasRole(user, role);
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
     * Extract token from request
     */
    extractToken(req) {
        // From Authorization header
        if (req.headers && req.headers.authorization) {
            return req.headers.authorization;
        }
        
        // From cookies
        if (req.cookies && req.cookies.sessionToken) {
            return req.cookies.sessionToken;
        }
        
        // From query parameter
        if (req.query && req.query.token) {
            return req.query.token;
        }
        
        return null;
    }

    /**
     * Send unauthorized response
     */
    unauthorized(res, message = 'Unauthorized') {
        if (res && res.status) {
            return res.status(401).json({ 
                error: message,
                code: 'UNAUTHORIZED'
            });
        }
        throw new Error(message);
    }

    /**
     * Send forbidden response
     */
    forbidden(res, message = 'Forbidden') {
        if (res && res.status) {
            return res.status(403).json({ 
                error: message,
                code: 'FORBIDDEN'
            });
        }
        throw new Error(message);
    }

    /**
     * Validate operation access for Electron IPC
     */
    async validateAccess(operation, permission, resourceId = null) {
        try {
            const user = this.getCurrentUser();
            
            if (!user) {
                throw new Error('Authentication required');
            }

            if (permission && !this.hasPermission(user, permission)) {
                await this.auditLogger.logAction(
                    user.id,
                    AuditLogger.ACTIONS.PERMISSION_DENIED,
                    AuditLogger.RESOURCE_TYPES.SYSTEM,
                    resourceId,
                    { 
                        operation: operation,
                        permission: permission,
                        userRole: user.role
                    }
                );
                throw new Error(`Permission '${permission}' required for operation '${operation}'`);
            }

            return true;
        } catch (error) {
            console.error(`Access validation failed for operation '${operation}':`, error);
            throw error;
        }
    }

    /**
     * Log user action with audit trail
     */
    async logUserAction(action, resourceType, resourceId = null, details = {}) {
        const user = this.getCurrentUser();
        if (user) {
            await this.auditLogger.logAction(user.id, action, resourceType, resourceId, details);
        }
    }

    /**
     * Get user permissions for UI display
     */
    getUserPermissions() {
        const user = this.getCurrentUser();
        if (!user) {
            return [];
        }
        return user.permissions || [];
    }

    /**
     * Get user role information
     */
    getUserRoleInfo() {
        const user = this.getCurrentUser();
        if (!user) {
            return null;
        }

        const roleInfo = ROLES[user.role.toUpperCase()];
        return {
            role: user.role,
            name: roleInfo?.name || user.role,
            permissions: roleInfo?.permissions || []
        };
    }

    /**
     * Check if user can access resource
     */
    canAccessResource(resourceType, operation = 'read') {
        const user = this.getCurrentUser();
        if (!user) {
            return false;
        }

        const permissionMap = {
            // User management
            user: {
                read: 'user_management',
                create: 'user_management',
                update: 'user_management',
                delete: 'user_management'
            },
            
            // Configuration
            configuration: {
                read: 'vehicle_view',
                create: 'vehicle_configuration',
                update: 'vehicle_configuration',
                delete: 'system_configuration'
            },
            
            // Templates
            template: {
                read: 'template_access',
                create: 'template_management',
                update: 'template_management',
                delete: 'template_management'
            },
            
            // PIDs
            pid: {
                read: 'pid_management',
                create: 'pid_management',
                update: 'pid_management',
                delete: 'pid_management'
            },
            
            // Data Export
            export: {
                read: 'data_export',
                create: 'data_export'
            },
            
            // Audit Log
            audit: {
                read: 'audit_log_access'
            },
            
            // DTC Scanning
            dtc: {
                read: 'dtc_scanning',
                create: 'dtc_scanning'
            }
        };

        const resourcePermissions = permissionMap[resourceType];
        if (!resourcePermissions) {
            return false;
        }

        const requiredPermission = resourcePermissions[operation];
        if (!requiredPermission) {
            return false;
        }

        return this.hasPermission(user, requiredPermission);
    }
}

module.exports = PermissionMiddleware;