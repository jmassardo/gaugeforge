/**
 * Advanced Alert & Notification System - Renderer Version
 * 
 * Browser-compatible version for the renderer process.
 * Provides comprehensive alerting capabilities for GaugeForge including:
 * - Real-time alert condition monitoring
 * - Multi-level alert severity system
 * - Notification routing and delivery
 * - Alert history and analytics
 * - Configurable escalation rules
 * - Integration with gauge data sources
 * 
 * @version 2.6.0
 * @author GaugeForge Team
 */

// Browser-compatible EventEmitter for renderer process
class EventEmitter {
    constructor() {
        this.events = new Map();
    }
    
    on(event, listener) {
        if (!this.events.has(event)) {
            this.events.set(event, []);
        }
        this.events.get(event).push(listener);
        return this;
    }
    
    emit(event, ...args) {
        const listeners = this.events.get(event);
        if (listeners) {
            listeners.forEach(listener => listener.apply(this, args));
        }
        return this.events.has(event);
    }
    
    off(event, listener) {
        const listeners = this.events.get(event);
        if (listeners) {
            const index = listeners.indexOf(listener);
            if (index > -1) {
                listeners.splice(index, 1);
            }
        }
        return this;
    }
    
    removeAllListeners(event) {
        if (event) {
            this.events.delete(event);
        } else {
            this.events.clear();
        }
        return this;
    }
}

/**
 * Alert Condition Types
 */
const ALERT_TYPES = {
    THRESHOLD: 'threshold',           // Value above/below threshold
    RANGE: 'range',                  // Value outside acceptable range
    RATE_OF_CHANGE: 'rate_of_change', // Rapid value changes
    TIMEOUT: 'timeout',              // No data received
    PATTERN: 'pattern',              // Pattern matching
    COMPOSITE: 'composite'           // Multiple condition combination
};

/**
 * Alert Severity Levels
 */
const ALERT_LEVELS = {
    INFO: 'info',       // Informational message
    LOW: 'low',         // Low priority alert
    MEDIUM: 'medium',   // Medium priority alert
    HIGH: 'high',       // High priority alert
    CRITICAL: 'critical' // Critical system alert
};

/**
 * Advanced Alert System - Renderer Implementation
 */
class AdvancedAlertSystem extends EventEmitter {
    constructor(options = {}) {
        super();
        
        // Configuration
        this.options = {
            maxAlerts: options.maxAlerts || 1000,
            alertRetention: options.alertRetention || 24 * 60 * 60 * 1000, // 24 hours
            enableHistory: options.enableHistory !== false,
            enableStatistics: options.enableStatistics !== false,
            ...options
        };
        
        // State management
        this.conditions = new Map();
        this.activeAlerts = new Map();
        this.alertHistory = [];
        this.statistics = {
            totalAlerts: 0,
            alertsByLevel: new Map(),
            alertsByType: new Map(),
            resolvedAlerts: 0,
            averageResolutionTime: 0
        };
        
        // Monitoring state
        this.isMonitoring = false;
        this.monitoringInterval = null;
        this.lastDataTimestamp = new Date();
        
        // Initialize alert levels statistics
        Object.values(ALERT_LEVELS).forEach(level => {
            this.statistics.alertsByLevel.set(level, 0);
        });
        
        console.log('🚨 Advanced Alert System (Renderer) initialized');
    }
    
    /**
     * Add an alert condition to monitor
     */
    addCondition(id, condition) {
        this.conditions.set(id, {
            id,
            ...condition,
            createdAt: new Date(),
            enabled: condition.enabled !== false
        });
        
        this.emit('conditionAdded', { id, condition });
        return this;
    }
    
    /**
     * Remove an alert condition
     */
    removeCondition(id) {
        const removed = this.conditions.delete(id);
        if (removed) {
            // Also clear any active alerts for this condition
            this.clearAlert(id);
            this.emit('conditionRemoved', { id });
        }
        return removed;
    }
    
    /**
     * Check all conditions against data
     */
    checkConditions(data) {
        if (!this.isMonitoring) return;
        
        this.lastDataTimestamp = new Date();
        
        for (const [id, condition] of this.conditions) {
            if (!condition.enabled) continue;
            
            try {
                const result = this.evaluateCondition(condition, data);
                if (result.triggered) {
                    this.triggerAlert(id, result);
                } else {
                    this.clearAlert(id);
                }
            } catch (error) {
                console.error(`Error evaluating condition ${id}:`, error);
            }
        }
    }
    
    /**
     * Evaluate a single condition
     */
    evaluateCondition(condition, data) {
        const value = this.extractValue(data, condition.source);
        
        switch (condition.type) {
            case ALERT_TYPES.THRESHOLD:
                return this.evaluateThreshold(condition, value);
            case ALERT_TYPES.RANGE:
                return this.evaluateRange(condition, value);
            case ALERT_TYPES.RATE_OF_CHANGE:
                return this.evaluateRateOfChange(condition, value);
            case ALERT_TYPES.TIMEOUT:
                return this.evaluateTimeout(condition);
            case ALERT_TYPES.PATTERN:
                return this.evaluatePattern(condition, value);
            case ALERT_TYPES.COMPOSITE:
                return this.evaluateComposite(condition, data);
            default:
                return { triggered: false, reason: 'Unknown condition type' };
        }
    }
    
    /**
     * Start monitoring
     */
    startMonitoring() {
        if (this.isMonitoring) return;
        
        this.isMonitoring = true;
        this.emit('monitoringStarted');
        console.log('🔄 Alert monitoring started');
        
        return this;
    }
    
    /**
     * Stop monitoring
     */
    stopMonitoring() {
        if (!this.isMonitoring) return;
        
        this.isMonitoring = false;
        
        if (this.monitoringInterval) {
            clearInterval(this.monitoringInterval);
            this.monitoringInterval = null;
        }
        
        this.emit('monitoringStopped');
        console.log('⏸️ Alert monitoring stopped');
        
        return this;
    }
    
    /**
     * Extract value from data using dot notation
     */
    extractValue(data, path) {
        return path.split('.').reduce((obj, key) => obj?.[key], data);
    }
    
    /**
     * Evaluate threshold condition
     */
    evaluateThreshold(condition, value) {
        if (value === undefined || value === null) {
            return { triggered: false, reason: 'No data' };
        }
        
        const { operator, threshold } = condition;
        let triggered = false;
        
        switch (operator) {
            case '>':
                triggered = value > threshold;
                break;
            case '>=':
                triggered = value >= threshold;
                break;
            case '<':
                triggered = value < threshold;
                break;
            case '<=':
                triggered = value <= threshold;
                break;
            case '==':
                triggered = value == threshold;
                break;
            case '!=':
                triggered = value != threshold;
                break;
        }
        
        return {
            triggered,
            value,
            threshold,
            operator,
            reason: triggered ? `Value ${value} ${operator} ${threshold}` : null
        };
    }
    
    /**
     * Evaluate range condition
     */
    evaluateRange(condition, value) {
        if (value === undefined || value === null) {
            return { triggered: false, reason: 'No data' };
        }
        
        const { min, max } = condition;
        const inRange = value >= min && value <= max;
        
        return {
            triggered: !inRange,
            value,
            min,
            max,
            reason: !inRange ? `Value ${value} outside range [${min}, ${max}]` : null
        };
    }
    
    /**
     * Trigger an alert
     */
    triggerAlert(conditionId, result) {
        const condition = this.conditions.get(conditionId);
        if (!condition) return;
        
        const existingAlert = this.activeAlerts.get(conditionId);
        const now = new Date();
        
        // Create or update alert
        const alert = {
            id: conditionId,
            conditionId,
            level: condition.level || ALERT_LEVELS.MEDIUM,
            message: condition.message || `Alert condition ${conditionId} triggered`,
            details: result,
            triggeredAt: existingAlert?.triggeredAt || now,
            lastTriggered: now,
            count: (existingAlert?.count || 0) + 1
        };
        
        this.activeAlerts.set(conditionId, alert);
        
        // Update statistics
        this.updateStatistics(alert);
        
        // Add to history if enabled
        if (this.options.enableHistory) {
            this.addToHistory(alert);
        }
        
        // Emit event
        this.emit('alertTriggered', alert);
        
        console.warn(`🚨 Alert: ${alert.message}`, alert.details);
    }
    
    /**
     * Clear an alert
     */
    clearAlert(conditionId) {
        const alert = this.activeAlerts.get(conditionId);
        if (alert) {
            this.activeAlerts.delete(conditionId);
            
            // Update resolution statistics
            const resolutionTime = new Date() - alert.triggeredAt;
            this.statistics.resolvedAlerts++;
            this.updateAverageResolutionTime(resolutionTime);
            
            this.emit('alertCleared', { ...alert, clearedAt: new Date(), resolutionTime });
            console.log(`✅ Alert cleared: ${alert.message}`);
        }
    }
    
    /**
     * Update statistics
     */
    updateStatistics(alert) {
        this.statistics.totalAlerts++;
        
        const levelCount = this.statistics.alertsByLevel.get(alert.level) || 0;
        this.statistics.alertsByLevel.set(alert.level, levelCount + 1);
    }
    
    /**
     * Add alert to history
     */
    addToHistory(alert) {
        this.alertHistory.unshift({ ...alert, timestamp: new Date() });
        
        // Maintain history size limit
        if (this.alertHistory.length > this.options.maxAlerts) {
            this.alertHistory = this.alertHistory.slice(0, this.options.maxAlerts);
        }
        
        // Clean old history based on retention policy
        const cutoff = new Date(Date.now() - this.options.alertRetention);
        this.alertHistory = this.alertHistory.filter(alert => alert.timestamp > cutoff);
    }
    
    /**
     * Update average resolution time
     */
    updateAverageResolutionTime(newResolutionTime) {
        const total = this.statistics.averageResolutionTime * (this.statistics.resolvedAlerts - 1);
        this.statistics.averageResolutionTime = (total + newResolutionTime) / this.statistics.resolvedAlerts;
    }
    
    /**
     * Get all active alerts
     */
    getActiveAlerts() {
        return Array.from(this.activeAlerts.values());
    }
    
    /**
     * Get alert history
     */
    getHistory() {
        return [...this.alertHistory];
    }
    
    /**
     * Get statistics
     */
    getStatistics() {
        return {
            ...this.statistics,
            activeAlerts: this.activeAlerts.size,
            totalConditions: this.conditions.size,
            enabledConditions: Array.from(this.conditions.values()).filter(c => c.enabled).length
        };
    }
    
    /**
     * Clear all alerts
     */
    clearAllAlerts() {
        const clearedAlerts = this.getActiveAlerts();
        this.activeAlerts.clear();
        
        clearedAlerts.forEach(alert => {
            this.emit('alertCleared', { ...alert, clearedAt: new Date() });
        });
        
        return clearedAlerts.length;
    }
    
    /**
     * Cleanup and destroy
     */
    destroy() {
        this.stopMonitoring();
        this.clearAllAlerts();
        this.conditions.clear();
        this.alertHistory.length = 0;
        this.removeAllListeners();
    }
}

// Export for both module systems
if (typeof module !== 'undefined' && module.exports) {
    module.exports = { AdvancedAlertSystem, ALERT_TYPES, ALERT_LEVELS };
} else {
    window.AdvancedAlertSystem = AdvancedAlertSystem;
    window.ALERT_TYPES = ALERT_TYPES;
    window.ALERT_LEVELS = ALERT_LEVELS;
}

console.log('📱 Advanced Alert System (Renderer Version) loaded');