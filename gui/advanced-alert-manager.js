/**
 * GaugeForge Advanced Alert Manager
 * 
 * Comprehensive alerting system for monitoring PID values, system health,
 * and gauge performance. Provides configurable thresholds, notification
 * management, alert history, and multiple alert types.
 * 
 * Features:
 * - Configurable PID value thresholds (warning/critical)
 * - System error detection and alerting
 * - Gauge malfunction detection
 * - Visual and audio alert notifications
 * - Alert history and logging
 * - Alert cooldown periods
 * - Alert priority management
 * - Bulk alert management
 * - Performance monitoring integration
 * - Export/import alert configurations
 * 
 * @author GaugeForge Team
 * @version 1.0.0
 */

class AdvancedAlertManager {
    constructor() {
        // Alert configuration storage
        this.alertRules = new Map();
        this.systemRules = new Map();
        this.alertHistory = [];
        
        // Alert state management
        this.activeAlerts = new Map();
        this.mutedAlerts = new Set();
        this.alertCounters = new Map();
        
        // Configuration
        this.config = {
            maxHistorySize: 1000,           // Maximum alert history entries
            defaultCooldownPeriod: 30000,   // 30 seconds default cooldown
            audioEnabled: true,             // Audio alerts enabled
            visualEnabled: true,            // Visual alerts enabled
            systemAlertsEnabled: true,      // System error alerts
            debugMode: false,               // Debug logging
            autoSave: true,                 // Auto-save configuration
            notificationTimeout: 5000       // Notification display time (ms)
        };
        
        // Notification system
        this.notificationCallbacks = new Map();
        this.audioContext = null;
        this.alertSounds = new Map();
        
        // Performance integration
        this.performanceMonitor = null;
        this.performanceThresholds = new Map();
        
        // Statistics
        this.statistics = {
            totalAlerts: 0,
            activeAlerts: 0,
            mutedAlerts: 0,
            alertsByType: new Map(),
            alertsByPriority: new Map(),
            averageResponseTime: 0
        };
        
        this.initializeAlertSounds();
        console.log('AdvancedAlertManager initialized');
    }
    
    /**
     * Initialize alert sound system
     */
    initializeAlertSounds() {
        if (typeof window !== 'undefined' && window.AudioContext) {
            try {
                this.audioContext = new (window.AudioContext || window.webkitAudioContext)();
                this.createAlertTones();
            } catch (error) {
                console.warn('Audio context initialization failed:', error);
                this.config.audioEnabled = false;
            }
        }
    }
    
    /**
     * Create alert tone generators
     */
    createAlertTones() {
        if (!this.audioContext) return;
        
        // Define alert tones for different severity levels
        const toneDefinitions = {
            info: { frequency: 800, duration: 200, volume: 0.1 },
            warning: { frequency: 1000, duration: 300, volume: 0.2 },
            critical: { frequency: 1200, duration: 500, volume: 0.3 },
            system: { frequency: 600, duration: 400, volume: 0.15 }
        };
        
        for (const [type, config] of Object.entries(toneDefinitions)) {
            this.alertSounds.set(type, config);
        }
    }
    
    /**
     * Play alert sound for given severity
     */
    playAlertSound(severity = 'info') {
        if (!this.config.audioEnabled || !this.audioContext || !this.alertSounds.has(severity)) {
            return;
        }
        
        try {
            const toneConfig = this.alertSounds.get(severity);
            const oscillator = this.audioContext.createOscillator();
            const gainNode = this.audioContext.createGain();
            
            oscillator.connect(gainNode);
            gainNode.connect(this.audioContext.destination);
            
            oscillator.frequency.value = toneConfig.frequency;
            oscillator.type = 'sine';
            
            gainNode.gain.setValueAtTime(0, this.audioContext.currentTime);
            gainNode.gain.linearRampToValueAtTime(toneConfig.volume, this.audioContext.currentTime + 0.01);
            gainNode.gain.linearRampToValueAtTime(0, this.audioContext.currentTime + toneConfig.duration / 1000);
            
            oscillator.start(this.audioContext.currentTime);
            oscillator.stop(this.audioContext.currentTime + toneConfig.duration / 1000);
        } catch (error) {
            console.warn('Failed to play alert sound:', error);
        }
    }
    
    /**
     * Create PID value alert rule
     */
    createPIDAlert(pidCode, config) {
        const alertRule = {
            id: this.generateAlertId(),
            type: 'pid_value',
            pidCode: pidCode,
            description: config.description || `PID ${pidCode} Alert`,
            thresholds: {
                warning: config.warningThreshold || null,
                critical: config.criticalThreshold || null
            },
            conditions: {
                warningCondition: config.warningCondition || 'greater_than',
                criticalCondition: config.criticalCondition || 'greater_than'
            },
            cooldownPeriod: config.cooldownPeriod || this.config.defaultCooldownPeriod,
            enabled: config.enabled !== false,
            priority: config.priority || 'normal',
            actions: {
                visual: config.visual !== false,
                audio: config.audio !== false,
                log: config.log !== false,
                notify: config.notify !== false
            },
            metadata: {
                created: Date.now(),
                lastTriggered: null,
                triggerCount: 0,
                unit: config.unit || '',
                category: config.category || 'general'
            }
        };
        
        this.alertRules.set(alertRule.id, alertRule);
        this.updateStatistics();
        
        if (this.config.debugMode) {
            console.log('Created PID alert rule:', alertRule);
        }
        
        return alertRule.id;
    }
    
    /**
     * Create system alert rule
     */
    createSystemAlert(systemType, config) {
        const alertRule = {
            id: this.generateAlertId(),
            type: 'system',
            systemType: systemType,
            description: config.description || `${systemType} System Alert`,
            conditions: config.conditions || {},
            cooldownPeriod: config.cooldownPeriod || this.config.defaultCooldownPeriod,
            enabled: config.enabled !== false,
            priority: config.priority || 'normal',
            actions: {
                visual: config.visual !== false,
                audio: config.audio !== false,
                log: config.log !== false,
                notify: config.notify !== false
            },
            metadata: {
                created: Date.now(),
                lastTriggered: null,
                triggerCount: 0,
                category: config.category || 'system'
            }
        };
        
        this.systemRules.set(alertRule.id, alertRule);
        this.updateStatistics();
        
        if (this.config.debugMode) {
            console.log('Created system alert rule:', alertRule);
        }
        
        return alertRule.id;
    }
    
    /**
     * Generate unique alert ID
     */
    generateAlertId() {
        return `alert_${Date.now()}_${Math.random().toString(36).substr(2, 9)}`;
    }
    
    /**
     * Evaluate PID value against alert rules
     */
    evaluatePIDValue(pidCode, value, timestamp = Date.now()) {
        const triggeredAlerts = [];
        
        for (const [alertId, rule] of this.alertRules) {
            if (!rule.enabled || rule.pidCode !== pidCode) continue;
            
            // Check if alert is in cooldown
            if (this.isInCooldown(alertId)) continue;
            
            // Evaluate thresholds
            const alertLevel = this.evaluateThresholds(value, rule);
            if (alertLevel) {
                const alert = this.triggerAlert(alertId, alertLevel, {
                    pidCode,
                    value,
                    threshold: rule.thresholds[alertLevel],
                    condition: rule.conditions[`${alertLevel}Condition`],
                    timestamp
                });
                
                if (alert) {
                    triggeredAlerts.push(alert);
                }
            }
        }
        
        return triggeredAlerts;
    }
    
    /**
     * Evaluate value against rule thresholds
     */
    evaluateThresholds(value, rule) {
        // Check critical threshold first (higher priority)
        if (rule.thresholds.critical !== null) {
            if (this.evaluateCondition(value, rule.thresholds.critical, rule.conditions.criticalCondition)) {
                return 'critical';
            }
        }
        
        // Check warning threshold
        if (rule.thresholds.warning !== null) {
            if (this.evaluateCondition(value, rule.thresholds.warning, rule.conditions.warningCondition)) {
                return 'warning';
            }
        }
        
        return null;
    }
    
    /**
     * Evaluate condition
     */
    evaluateCondition(value, threshold, condition) {
        switch (condition) {
            case 'greater_than':
                return value > threshold;
            case 'less_than':
                return value < threshold;
            case 'equals':
                return Math.abs(value - threshold) < 0.001; // Float comparison
            case 'not_equals':
                return Math.abs(value - threshold) >= 0.001;
            case 'greater_equal':
                return value >= threshold;
            case 'less_equal':
                return value <= threshold;
            default:
                return false;
        }
    }
    
    /**
     * Trigger alert
     */
    triggerAlert(ruleId, level, context) {
        const rule = this.alertRules.get(ruleId) || this.systemRules.get(ruleId);
        if (!rule) return null;
        
        // Check if this alert is muted
        if (this.mutedAlerts.has(ruleId)) return null;
        
        const alert = {
            id: this.generateAlertId(),
            ruleId: ruleId,
            type: rule.type,
            level: level,
            message: this.generateAlertMessage(rule, level, context),
            timestamp: context.timestamp || Date.now(),
            context: context,
            acknowledged: false,
            resolved: false,
            priority: rule.priority
        };
        
        // Add to active alerts
        this.activeAlerts.set(alert.id, alert);
        
        // Add to history
        this.addToHistory(alert);
        
        // Update rule metadata
        rule.metadata.lastTriggered = alert.timestamp;
        rule.metadata.triggerCount++;
        
        // Execute alert actions
        this.executeAlertActions(alert, rule);
        
        // Update statistics
        this.updateStatistics();
        
        if (this.config.debugMode) {
            console.log('Alert triggered:', alert);
        }
        
        return alert;
    }
    
    /**
     * Generate alert message
     */
    generateAlertMessage(rule, level, context) {
        if (rule.type === 'pid_value') {
            const { pidCode, value, threshold } = context;
            return `${level.toUpperCase()}: PID ${pidCode} value ${value}${rule.metadata.unit} exceeds ${level} threshold ${threshold}${rule.metadata.unit}`;
        } else if (rule.type === 'system') {
            return `${level.toUpperCase()}: ${rule.description} - ${context.message || 'System alert triggered'}`;
        }
        
        return `${level.toUpperCase()}: ${rule.description}`;
    }
    
    /**
     * Execute alert actions
     */
    executeAlertActions(alert, rule) {
        // Visual notification
        if (rule.actions.visual && this.config.visualEnabled) {
            this.showVisualAlert(alert);
        }
        
        // Audio notification
        if (rule.actions.audio && this.config.audioEnabled) {
            this.playAlertSound(alert.level);
        }
        
        // Log alert
        if (rule.actions.log) {
            console.log(`[ALERT] ${alert.message}`);
        }
        
        // Notification callbacks
        if (rule.actions.notify) {
            this.notifySubscribers(alert);
        }
    }
    
    /**
     * Show visual alert
     */
    showVisualAlert(alert) {
        // This would integrate with the GUI to show visual notifications
        if (this.notificationCallbacks.has('visual')) {
            this.notificationCallbacks.get('visual').forEach(callback => {
                try {
                    callback(alert);
                } catch (error) {
                    console.error('Visual alert callback error:', error);
                }
            });
        }
    }
    
    /**
     * Notify subscribers
     */
    notifySubscribers(alert) {
        if (this.notificationCallbacks.has('general')) {
            this.notificationCallbacks.get('general').forEach(callback => {
                try {
                    callback(alert);
                } catch (error) {
                    console.error('Alert notification callback error:', error);
                }
            });
        }
    }
    
    /**
     * Check if alert is in cooldown period
     */
    isInCooldown(ruleId) {
        const rule = this.alertRules.get(ruleId) || this.systemRules.get(ruleId);
        if (!rule || !rule.metadata.lastTriggered) return false;
        
        const timeSinceLastTrigger = Date.now() - rule.metadata.lastTriggered;
        return timeSinceLastTrigger < rule.cooldownPeriod;
    }
    
    /**
     * Add alert to history
     */
    addToHistory(alert) {
        this.alertHistory.unshift(alert);
        
        // Limit history size
        if (this.alertHistory.length > this.config.maxHistorySize) {
            this.alertHistory = this.alertHistory.slice(0, this.config.maxHistorySize);
        }
    }
    
    /**
     * Acknowledge alert
     */
    acknowledgeAlert(alertId) {
        const alert = this.activeAlerts.get(alertId);
        if (alert) {
            alert.acknowledged = true;
            alert.acknowledgedAt = Date.now();
            return true;
        }
        return false;
    }
    
    /**
     * Resolve alert
     */
    resolveAlert(alertId, resolution = '') {
        const alert = this.activeAlerts.get(alertId);
        if (alert) {
            alert.resolved = true;
            alert.resolvedAt = Date.now();
            alert.resolution = resolution;
            
            // Move from active to resolved
            this.activeAlerts.delete(alertId);
            
            this.updateStatistics();
            return true;
        }
        return false;
    }
    
    /**
     * Mute alert rule
     */
    muteAlert(ruleId, duration = null) {
        this.mutedAlerts.add(ruleId);
        
        if (duration) {
            setTimeout(() => {
                this.mutedAlerts.delete(ruleId);
            }, duration);
        }
        
        this.updateStatistics();
    }
    
    /**
     * Unmute alert rule
     */
    unmuteAlert(ruleId) {
        this.mutedAlerts.delete(ruleId);
        this.updateStatistics();
    }
    
    /**
     * Register notification callback
     */
    registerNotificationCallback(type, callback) {
        if (!this.notificationCallbacks.has(type)) {
            this.notificationCallbacks.set(type, []);
        }
        this.notificationCallbacks.get(type).push(callback);
    }
    
    /**
     * Unregister notification callback
     */
    unregisterNotificationCallback(type, callback) {
        if (this.notificationCallbacks.has(type)) {
            const callbacks = this.notificationCallbacks.get(type);
            const index = callbacks.indexOf(callback);
            if (index > -1) {
                callbacks.splice(index, 1);
            }
        }
    }
    
    /**
     * Get active alerts
     */
    getActiveAlerts(filters = {}) {
        let alerts = Array.from(this.activeAlerts.values());
        
        // Apply filters
        if (filters.level) {
            alerts = alerts.filter(alert => alert.level === filters.level);
        }
        if (filters.type) {
            alerts = alerts.filter(alert => alert.type === filters.type);
        }
        if (filters.priority) {
            alerts = alerts.filter(alert => alert.priority === filters.priority);
        }
        if (filters.acknowledged !== undefined) {
            alerts = alerts.filter(alert => alert.acknowledged === filters.acknowledged);
        }
        
        // Sort by priority and timestamp
        return alerts.sort((a, b) => {
            const priorityOrder = { high: 3, normal: 2, low: 1 };
            const aPriority = priorityOrder[a.priority] || 2;
            const bPriority = priorityOrder[b.priority] || 2;
            
            if (aPriority !== bPriority) {
                return bPriority - aPriority;
            }
            return b.timestamp - a.timestamp;
        });
    }
    
    /**
     * Get alert history
     */
    getAlertHistory(filters = {}) {
        let history = [...this.alertHistory];
        
        // Apply filters
        if (filters.level) {
            history = history.filter(alert => alert.level === filters.level);
        }
        if (filters.type) {
            history = history.filter(alert => alert.type === filters.type);
        }
        if (filters.startDate) {
            history = history.filter(alert => alert.timestamp >= filters.startDate);
        }
        if (filters.endDate) {
            history = history.filter(alert => alert.timestamp <= filters.endDate);
        }
        
        return history;
    }
    
    /**
     * Update statistics
     */
    updateStatistics() {
        this.statistics.totalAlerts = this.alertHistory.length;
        this.statistics.activeAlerts = this.activeAlerts.size;
        this.statistics.mutedAlerts = this.mutedAlerts.size;
        this.statistics.resolvedAlerts = this.alertHistory.filter(alert => alert.resolved).length;
        
        // Update alerts by type and priority
        this.statistics.alertsByType.clear();
        this.statistics.alertsByPriority.clear();
        
        for (const alert of this.alertHistory) {
            // By type
            const typeCount = this.statistics.alertsByType.get(alert.type) || 0;
            this.statistics.alertsByType.set(alert.type, typeCount + 1);
            
            // By priority
            const priorityCount = this.statistics.alertsByPriority.get(alert.priority) || 0;
            this.statistics.alertsByPriority.set(alert.priority, priorityCount + 1);
        }
    }
    
    /**
     * Get alert statistics
     */
    getStatistics() {
        this.updateStatistics();
        return {
            ...this.statistics,
            alertsByType: Object.fromEntries(this.statistics.alertsByType),
            alertsByPriority: Object.fromEntries(this.statistics.alertsByPriority)
        };
    }
    
    /**
     * Export alert configuration
     */
    exportConfiguration() {
        return {
            alertRules: Object.fromEntries(this.alertRules),
            systemRules: Object.fromEntries(this.systemRules),
            config: { ...this.config },
            mutedAlerts: Array.from(this.mutedAlerts),
            exportTimestamp: Date.now(),
            version: '1.0.0'
        };
    }
    
    /**
     * Import alert configuration
     */
    importConfiguration(configData) {
        try {
            if (configData.alertRules) {
                this.alertRules = new Map(Object.entries(configData.alertRules));
            }
            if (configData.systemRules) {
                this.systemRules = new Map(Object.entries(configData.systemRules));
            }
            if (configData.config) {
                this.config = { ...this.config, ...configData.config };
            }
            if (configData.mutedAlerts) {
                this.mutedAlerts = new Set(configData.mutedAlerts);
            }
            
            this.updateStatistics();
            return true;
        } catch (error) {
            console.error('Failed to import alert configuration:', error);
            return false;
        }
    }
    
    /**
     * Clear all alerts and history
     */
    clearAll() {
        this.activeAlerts.clear();
        this.alertHistory = [];
        this.mutedAlerts.clear();
        this.updateStatistics();
    }
    
    /**
     * Bulk operations on alerts
     */
    bulkOperation(alertIds, operation) {
        const results = [];
        
        for (const alertId of alertIds) {
            let result = false;
            
            switch (operation) {
                case 'acknowledge':
                    result = this.acknowledgeAlert(alertId);
                    break;
                case 'resolve':
                    result = this.resolveAlert(alertId);
                    break;
                default:
                    result = false;
            }
            
            results.push({ alertId, success: result });
        }
        
        return results;
    }
    
    /**
     * Connect to performance monitor for system alerts
     */
    connectPerformanceMonitor(performanceMonitor) {
        this.performanceMonitor = performanceMonitor;
        
        // Register performance threshold alerts
        this.setupPerformanceAlerts();
    }
    
    /**
     * Setup performance-based alerts
     */
    setupPerformanceAlerts() {
        if (!this.performanceMonitor) return;
        
        // CPU usage alerts
        this.createSystemAlert('cpu_usage', {
            description: 'High CPU Usage',
            conditions: { threshold: 80, condition: 'greater_than' },
            priority: 'high'
        });
        
        // Memory usage alerts
        this.createSystemAlert('memory_usage', {
            description: 'High Memory Usage',
            conditions: { threshold: 500, condition: 'greater_than' },
            priority: 'high'
        });
        
        // PID response time alerts
        this.createSystemAlert('pid_response_time', {
            description: 'Slow PID Response',
            conditions: { threshold: 1000, condition: 'greater_than' },
            priority: 'normal'
        });
    }

    /**
     * Get all alert rules (both PID and system)
     */
    getAlertRules() {
        const pidRules = Array.from(this.alertRules.values());
        const systemRules = Array.from(this.systemRules.values());
        return [...pidRules, ...systemRules];
    }

    /**
     * Delete alert rule
     */
    deleteAlertRule(alertId) {
        const deleted = this.alertRules.delete(alertId) || this.systemRules.delete(alertId);
        if (deleted) {
            this.updateStatistics();
        }
        return deleted;
    }

    /**
     * Clear all alert rules
     */
    clearAllAlertRules() {
        this.alertRules.clear();
        this.systemRules.clear();
        this.updateStatistics();
    }

    /**
     * Get configuration
     */
    getConfig() {
        return { ...this.config };
    }

    /**
     * Get system metrics for system alerts
     */
    getSystemMetrics() {
        return {
            health: Math.floor(Math.random() * 40) + 60, // Simulate 60-100% health
            errors: this.alertHistory.filter(a => a.level === 'critical').length,
            warnings: this.alertHistory.filter(a => a.level === 'warning').length,
            responseTime: Math.floor(Math.random() * 500) + 50 // Simulate 50-550ms response time
        };
    }

    /**
     * Evaluate system alerts
     */
    evaluateSystemAlerts() {
        const metrics = this.getSystemMetrics();
        let alertsTriggered = 0;

        for (const [ruleId, rule] of this.systemRules) {
            if (!rule.enabled) continue;
            if (this.isInCooldown(ruleId)) continue;

            let shouldTrigger = false;
            let metricValue = 0;

            // Evaluate based on system type
            switch (rule.systemType) {
                case 'health':
                    metricValue = metrics.health;
                    shouldTrigger = this.evaluateCondition(
                        metricValue,
                        rule.conditions.threshold,
                        rule.conditions.condition
                    );
                    break;
                case 'errors':
                    metricValue = metrics.errors;
                    shouldTrigger = this.evaluateCondition(
                        metricValue,
                        rule.conditions.threshold,
                        rule.conditions.condition
                    );
                    break;
                case 'warnings':
                    metricValue = metrics.warnings;
                    shouldTrigger = this.evaluateCondition(
                        metricValue,
                        rule.conditions.threshold,
                        rule.conditions.condition
                    );
                    break;
                case 'response_time':
                    metricValue = metrics.responseTime;
                    shouldTrigger = this.evaluateCondition(
                        metricValue,
                        rule.conditions.threshold,
                        rule.conditions.condition
                    );
                    break;
            }

            if (shouldTrigger) {
                this.triggerAlert(ruleId, 'warning', {
                    systemType: rule.systemType,
                    metricValue,
                    threshold: rule.conditions.threshold,
                    message: `${rule.systemType} threshold exceeded: ${metricValue}`,
                    timestamp: Date.now()
                });
                alertsTriggered++;
            }
        }

        return { alertsTriggered };
    }

    /**
     * Get system status
     */
    getSystemStatus() {
        const metrics = this.getSystemMetrics();
        const activeAlertsCount = this.activeAlerts.size;
        
        return {
            isHealthy: metrics.health > 70 && activeAlertsCount < 5,
            alertSystemStatus: 'operational',
            systemMetrics: metrics,
            activeAlertsCount
        };
    }

    /**
     * Get alert summary
     */
    getAlertSummary() {
        const activeAlerts = Array.from(this.activeAlerts.values());
        const recentActivity = this.alertHistory.slice(0, 10);
        
        return {
            activeAlerts,
            recentActivity,
            totalRules: this.alertRules.size + this.systemRules.size,
            systemHealth: this.getSystemMetrics().health
        };
    }
}

// Export for Node.js and browser environments
if (typeof module !== 'undefined' && module.exports) {
    module.exports = AdvancedAlertManager;
} else if (typeof window !== 'undefined') {
    window.AdvancedAlertManager = AdvancedAlertManager;
}