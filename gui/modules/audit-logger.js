const DatabaseManager = require('./database-manager');

/**
 * Audit Logger - Tracks all user actions and configuration changes
 */
class AuditLogger {
    constructor() {
        this.db = new DatabaseManager();
        this.isInitialized = false;
    }

    /**
     * Initialize the audit logger
     */
    async initialize() {
        if (!this.isInitialized) {
            await this.db.initialize();
            this.isInitialized = true;
        }
    }

    /**
     * Log a user action
     */
    async logAction(userId, action, resourceType, resourceId = null, details = {}) {
        try {
            if (!this.isInitialized) {
                await this.initialize();
            }

            await this.db.run(`
                INSERT INTO audit_log (user_id, action, resource_type, resource_id, details)
                VALUES (?, ?, ?, ?, ?)
            `, [
                userId,
                action,
                resourceType,
                resourceId,
                JSON.stringify(details)
            ]);

            console.log(`Audit: User ${userId} performed ${action} on ${resourceType}${resourceId ? ` (${resourceId})` : ''}`);
        } catch (error) {
            console.error('Failed to log audit action:', error);
            // Don't throw error to avoid breaking the main operation
        }
    }

    /**
     * Get audit log entries with filters
     */
    async getAuditLog(filters = {}) {
        try {
            if (!this.isInitialized) {
                await this.initialize();
            }

            let query = `
                SELECT 
                    a.*,
                    u.username
                FROM audit_log a
                LEFT JOIN users u ON a.user_id = u.id
                WHERE 1=1
            `;
            
            const params = [];
            
            if (filters.userId) {
                query += ' AND a.user_id = ?';
                params.push(filters.userId);
            }
            
            if (filters.username) {
                query += ' AND u.username = ?';
                params.push(filters.username);
            }
            
            if (filters.action) {
                query += ' AND a.action = ?';
                params.push(filters.action);
            }
            
            if (filters.resourceType) {
                query += ' AND a.resource_type = ?';
                params.push(filters.resourceType);
            }
            
            if (filters.resourceId) {
                query += ' AND a.resource_id = ?';
                params.push(filters.resourceId);
            }
            
            if (filters.startDate) {
                query += ' AND a.timestamp >= ?';
                params.push(filters.startDate);
            }
            
            if (filters.endDate) {
                query += ' AND a.timestamp <= ?';
                params.push(filters.endDate);
            }
            
            query += ' ORDER BY a.timestamp DESC';
            
            if (filters.limit) {
                query += ' LIMIT ?';
                params.push(filters.limit);
            } else {
                query += ' LIMIT 1000'; // Default limit
            }
            
            const entries = await this.db.all(query, params);
            
            // Parse details JSON
            return entries.map(entry => ({
                ...entry,
                details: entry.details ? JSON.parse(entry.details) : {}
            }));
        } catch (error) {
            console.error('Failed to get audit log:', error);
            throw error;
        }
    }

    /**
     * Get audit statistics
     */
    async getAuditStats(filters = {}) {
        try {
            if (!this.isInitialized) {
                await this.initialize();
            }

            let whereClause = 'WHERE 1=1';
            const params = [];
            
            if (filters.startDate) {
                whereClause += ' AND timestamp >= ?';
                params.push(filters.startDate);
            }
            
            if (filters.endDate) {
                whereClause += ' AND timestamp <= ?';
                params.push(filters.endDate);
            }

            // Total actions
            const totalActions = await this.db.get(`
                SELECT COUNT(*) as count FROM audit_log ${whereClause}
            `, params);

            // Actions by type
            const actionsByType = await this.db.all(`
                SELECT action, COUNT(*) as count 
                FROM audit_log ${whereClause}
                GROUP BY action 
                ORDER BY count DESC
            `, params);

            // Actions by resource type
            const actionsByResource = await this.db.all(`
                SELECT resource_type, COUNT(*) as count 
                FROM audit_log ${whereClause}
                GROUP BY resource_type 
                ORDER BY count DESC
            `, params);

            // Actions by user
            const actionsByUser = await this.db.all(`
                SELECT 
                    u.username,
                    COUNT(*) as count 
                FROM audit_log a
                LEFT JOIN users u ON a.user_id = u.id
                ${whereClause}
                GROUP BY a.user_id, u.username
                ORDER BY count DESC
            `, params);

            // Recent activity (last 24 hours)
            const recentActivity = await this.db.all(`
                SELECT 
                    a.*,
                    u.username
                FROM audit_log a
                LEFT JOIN users u ON a.user_id = u.id
                WHERE a.timestamp >= datetime('now', '-1 day')
                ORDER BY a.timestamp DESC
                LIMIT 50
            `);

            return {
                totalActions: totalActions.count,
                actionsByType,
                actionsByResource,
                actionsByUser,
                recentActivity: recentActivity.map(entry => ({
                    ...entry,
                    details: entry.details ? JSON.parse(entry.details) : {}
                }))
            };
        } catch (error) {
            console.error('Failed to get audit statistics:', error);
            throw error;
        }
    }

    /**
     * Export audit log to CSV format
     */
    async exportAuditLog(filters = {}) {
        try {
            const entries = await this.getAuditLog(filters);
            
            const csvHeader = 'Timestamp,Username,Action,Resource Type,Resource ID,Details\n';
            const csvRows = entries.map(entry => {
                const details = Object.keys(entry.details).length > 0 
                    ? JSON.stringify(entry.details).replace(/"/g, '""') 
                    : '';
                
                return [
                    entry.timestamp,
                    entry.username || 'Unknown',
                    entry.action,
                    entry.resource_type,
                    entry.resource_id || '',
                    `"${details}"`
                ].join(',');
            }).join('\n');
            
            return csvHeader + csvRows;
        } catch (error) {
            console.error('Failed to export audit log:', error);
            throw error;
        }
    }

    /**
     * Clean up old audit log entries
     */
    async cleanupOldEntries(daysToKeep = 90) {
        try {
            if (!this.isInitialized) {
                await this.initialize();
            }

            const result = await this.db.run(`
                DELETE FROM audit_log 
                WHERE timestamp < datetime('now', '-${daysToKeep} days')
            `);

            console.log(`Cleaned up ${result.changes} old audit log entries`);
            return result.changes;
        } catch (error) {
            console.error('Failed to cleanup audit log:', error);
            throw error;
        }
    }

    /**
     * Predefined action types for consistency
     */
    static get ACTIONS() {
        return {
            // Authentication
            LOGIN: 'login',
            LOGOUT: 'logout',
            LOGIN_FAILED: 'login_failed',
            PASSWORD_CHANGED: 'password_changed',

            // User Management
            USER_CREATED: 'user_created',
            USER_UPDATED: 'user_updated',
            USER_DELETED: 'user_deleted',
            USER_ACTIVATED: 'user_activated',
            USER_DEACTIVATED: 'user_deactivated',

            // Configuration Management
            CONFIG_CREATED: 'config_created',
            CONFIG_UPDATED: 'config_updated',
            CONFIG_DELETED: 'config_deleted',
            CONFIG_LOADED: 'config_loaded',
            CONFIG_EXPORTED: 'config_exported',

            // Vehicle Management
            VEHICLE_ADDED: 'vehicle_added',
            VEHICLE_UPDATED: 'vehicle_updated',
            VEHICLE_DELETED: 'vehicle_deleted',

            // Template Management
            TEMPLATE_CREATED: 'template_created',
            TEMPLATE_UPDATED: 'template_updated',
            TEMPLATE_DELETED: 'template_deleted',
            TEMPLATE_IMPORTED: 'template_imported',

            // PID Management
            PID_ADDED: 'pid_added',
            PID_UPDATED: 'pid_updated',
            PID_DELETED: 'pid_deleted',

            // System Events
            SYSTEM_STARTED: 'system_started',
            SYSTEM_SHUTDOWN: 'system_shutdown',
            BACKUP_CREATED: 'backup_created',
            BACKUP_RESTORED: 'backup_restored',

            // Data Export/Import
            DATA_EXPORTED: 'data_exported',
            DATA_IMPORTED: 'data_imported',

            // OBD Operations
            OBD_SCAN_STARTED: 'obd_scan_started',
            OBD_SCAN_COMPLETED: 'obd_scan_completed',
            DTC_CLEARED: 'dtc_cleared',

            // Security Events
            UNAUTHORIZED_ACCESS: 'unauthorized_access',
            PERMISSION_DENIED: 'permission_denied',
            SECURITY_VIOLATION: 'security_violation'
        };
    }

    /**
     * Resource types for categorization
     */
    static get RESOURCE_TYPES() {
        return {
            USER: 'user',
            CONFIG: 'configuration',
            VEHICLE: 'vehicle',
            TEMPLATE: 'template',
            PID: 'pid',
            GAUGE: 'gauge',
            SYSTEM: 'system',
            SESSION: 'session',
            BACKUP: 'backup',
            EXPORT: 'export',
            OBD: 'obd',
            DTC: 'dtc'
        };
    }
}

module.exports = AuditLogger;