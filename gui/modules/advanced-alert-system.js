/**
 * Advanced Alert & Notification System
 * 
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

// Main process version - uses Node.js EventEmitter
const { EventEmitter } = require('events');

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
const SEVERITY_LEVELS = {
    INFO: { level: 1, name: 'Info', color: '#3498db', sound: null },
    WARNING: { level: 2, name: 'Warning', color: '#f39c12', sound: 'warning.wav' },
    CRITICAL: { level: 3, name: 'Critical', color: '#e74c3c', sound: 'critical.wav' },
    EMERGENCY: { level: 4, name: 'Emergency', color: '#8e44ad', sound: 'emergency.wav' }
};

/**
 * Notification Delivery Methods
 */
const NOTIFICATION_TYPES = {
    VISUAL: 'visual',        // On-screen notifications
    AUDIO: 'audio',         // Sound alerts
    EMAIL: 'email',         // Email notifications
    SMS: 'sms',            // Text messages
    WEBHOOK: 'webhook',     // HTTP webhooks
    DESKTOP: 'desktop'      // Desktop notifications
};

/**
 * Alert Condition Class
 * Defines the conditions that trigger alerts
 */
class AlertCondition {
    constructor(config) {
        this.id = config.id || `condition_${Date.now()}_${Math.random().toString(36).substr(2, 9)}`;
        this.name = config.name || 'Unnamed Condition';
        this.description = config.description || '';
        this.type = config.type || ALERT_TYPES.THRESHOLD;
        this.enabled = config.enabled !== false;
        
        // Data source configuration
        this.pidId = config.pidId;
        this.parameter = config.parameter;
        this.dataSource = config.dataSource || 'obd';
        
        // Condition parameters
        this.threshold = config.threshold;
        this.operator = config.operator || '>'; // >, <, >=, <=, ==, !=
        this.range = config.range; // { min, max }
        this.tolerance = config.tolerance || 0;
        this.duration = config.duration || 0; // ms to persist before triggering
        this.cooldown = config.cooldown !== undefined ? config.cooldown : 0; // ms between alerts
        
        // Rate of change parameters
        this.rateThreshold = config.rateThreshold;
        this.rateTimeWindow = config.rateTimeWindow || 1000;
        
        // Pattern matching
        this.pattern = config.pattern;
        this.patternWindow = config.patternWindow || 10; // number of samples
        
        // Composite conditions
        this.subConditions = config.subConditions || [];
        this.logicOperator = config.logicOperator || 'AND'; // AND, OR
        
        // Alert configuration
        this.severity = config.severity || SEVERITY_LEVELS.WARNING;
        this.message = config.message || 'Alert condition triggered';
        this.actions = config.actions || [];
        
        // Internal state
        this.lastTriggered = 0;
        this.triggerCount = 0;
        this.persistStartTime = 0;
        this.dataHistory = [];
        this.currentValue = null;
        this.status = 'idle'; // idle, active, triggered, cooldown
        
        console.log(`Alert condition '${this.name}' created`);
    }

    /**
     * Evaluate condition against current data
     */
    evaluate(data, timestamp = Date.now()) {
        if (!this.enabled) {
            return false;
        }

        this.currentValue = this.extractValue(data);
        if (this.currentValue === null || this.currentValue === undefined) {
            return false;
        }

        // Update data history
        this.updateDataHistory(this.currentValue, timestamp);
        
        let conditionMet = false;
        
        try {
            switch (this.type) {
                case ALERT_TYPES.THRESHOLD:
                    conditionMet = this.evaluateThreshold();
                    break;
                case ALERT_TYPES.RANGE:
                    conditionMet = this.evaluateRange();
                    break;
                case ALERT_TYPES.RATE_OF_CHANGE:
                    conditionMet = this.evaluateRateOfChange();
                    break;
                case ALERT_TYPES.TIMEOUT:
                    conditionMet = this.evaluateTimeout(timestamp);
                    break;
                case ALERT_TYPES.PATTERN:
                    conditionMet = this.evaluatePattern();
                    break;
                case ALERT_TYPES.COMPOSITE:
                    conditionMet = this.evaluateComposite(data, timestamp);
                    break;
            }
            
            return this.processConditionResult(conditionMet, timestamp);
        } catch (error) {
            console.error(`Error evaluating condition '${this.name}':`, error);
            return false;
        }
    }

    /**
     * Extract value from data based on configuration
     */
    extractValue(data) {
        if (!data) return null;
        
        if (this.pidId && data.pids && data.pids[this.pidId]) {
            const pidData = data.pids[this.pidId];
            return this.parameter ? pidData[this.parameter] : pidData.value;
        }
        
        if (this.parameter && data[this.parameter] !== undefined) {
            return data[this.parameter];
        }
        
        return data.value || data;
    }

    /**
     * Update data history for trend analysis
     */
    updateDataHistory(value, timestamp) {
        this.dataHistory.push({ value, timestamp });
        
        // Keep only recent history (last 100 points or 5 minutes)
        const maxAge = Math.max(300000, this.rateTimeWindow * 100);
        const cutoffTime = timestamp - maxAge;
        
        this.dataHistory = this.dataHistory.filter(point => point.timestamp > cutoffTime);
    }

    /**
     * Evaluate threshold condition
     */
    evaluateThreshold() {
        if (this.threshold === undefined) return false;
        
        const value = parseFloat(this.currentValue);
        const threshold = parseFloat(this.threshold);
        
        switch (this.operator) {
            case '>': return value > threshold;
            case '<': return value < threshold;
            case '>=': return value >= threshold;
            case '<=': return value <= threshold;
            case '==': return Math.abs(value - threshold) <= this.tolerance;
            case '!=': return Math.abs(value - threshold) > this.tolerance;
            default: return false;
        }
    }

    /**
     * Evaluate range condition
     */
    evaluateRange() {
        if (!this.range || this.range.min === undefined || this.range.max === undefined) {
            return false;
        }
        
        const value = parseFloat(this.currentValue);
        return value < this.range.min || value > this.range.max;
    }

    /**
     * Evaluate rate of change condition
     */
    evaluateRateOfChange() {
        if (this.dataHistory.length < 2 || !this.rateThreshold) {
            return false;
        }
        
        const now = Date.now();
        const windowStart = now - this.rateTimeWindow;
        
        const recentData = this.dataHistory.filter(point => point.timestamp >= windowStart);
        if (recentData.length < 2) return false;
        
        // Calculate rate of change
        const oldest = recentData[0];
        const newest = recentData[recentData.length - 1];
        const timeDiff = (newest.timestamp - oldest.timestamp) / 1000; // seconds
        const valueDiff = Math.abs(newest.value - oldest.value);
        
        if (timeDiff === 0) return false;
        
        const rate = valueDiff / timeDiff;
        return rate > this.rateThreshold;
    }

    /**
     * Evaluate timeout condition
     */
    evaluateTimeout(timestamp) {
        if (!this.duration) return false;
        
        const lastDataTime = this.dataHistory.length > 0 ? 
            this.dataHistory[this.dataHistory.length - 1].timestamp : 0;
        
        return (timestamp - lastDataTime) > this.duration;
    }

    /**
     * Evaluate pattern matching condition
     */
    evaluatePattern() {
        if (!this.pattern || this.dataHistory.length < this.patternWindow) {
            return false;
        }
        
        const recentValues = this.dataHistory
            .slice(-this.patternWindow)
            .map(point => point.value);
        
        // Simple pattern matching - can be extended
        switch (this.pattern.type) {
            case 'increasing':
                return this.isIncreasingPattern(recentValues);
            case 'decreasing':
                return this.isDecreasingPattern(recentValues);
            case 'oscillating':
                return this.isOscillatingPattern(recentValues);
            case 'flat':
                return this.isFlatPattern(recentValues);
            default:
                return false;
        }
    }

    /**
     * Evaluate composite condition
     */
    evaluateComposite(data, timestamp) {
        if (this.subConditions.length === 0) return false;
        
        const results = this.subConditions.map(condition => 
            condition.evaluate(data, timestamp)
        );
        
        switch (this.logicOperator) {
            case 'AND':
                return results.every(result => result);
            case 'OR':
                return results.some(result => result);
            case 'XOR':
                return results.filter(result => result).length === 1;
            default:
                return false;
        }
    }

    /**
     * Process condition evaluation result
     */
    processConditionResult(conditionMet, timestamp) {
        const previousStatus = this.status;
        
        if (conditionMet) {
            if (this.status === 'idle') {
                if (this.duration === 0) {
                    // No duration requirement - check cooldown and trigger immediately
                    if ((timestamp - this.lastTriggered) >= this.cooldown) {
                        this.status = 'triggered';
                        this.lastTriggered = timestamp;
                        this.triggerCount++;
                        return true; // Trigger alert
                    } else {
                        this.status = 'cooldown';
                    }
                } else {
                    this.status = 'active';
                    this.persistStartTime = timestamp;
                }
            } else if (this.status === 'active') {
                // Check if duration requirement is met
                if ((timestamp - this.persistStartTime) >= this.duration) {
                    // Check cooldown period
                    if ((timestamp - this.lastTriggered) >= this.cooldown) {
                        this.status = 'triggered';
                        this.lastTriggered = timestamp;
                        this.triggerCount++;
                        return true; // Trigger alert
                    } else {
                        this.status = 'cooldown';
                    }
                }
            } else if (this.status === 'triggered' || this.status === 'cooldown') {
                // Already triggered/in cooldown, check if cooldown has elapsed
                if ((timestamp - this.lastTriggered) >= this.cooldown) {
                    this.status = 'triggered';
                    this.lastTriggered = timestamp;
                    this.triggerCount++;
                    return true; // Trigger alert
                } else {
                    this.status = 'cooldown';
                }
            }
        } else {
            this.status = 'idle';
            this.persistStartTime = 0;
        }
        
        return false; // No alert triggered
    }

    /**
     * Pattern recognition helpers
     */
    isIncreasingPattern(values) {
        for (let i = 1; i < values.length; i++) {
            if (values[i] <= values[i - 1]) return false;
        }
        return true;
    }

    isDecreasingPattern(values) {
        for (let i = 1; i < values.length; i++) {
            if (values[i] >= values[i - 1]) return false;
        }
        return true;
    }

    isOscillatingPattern(values) {
        if (values.length < 4) return false;
        
        let direction = 0;
        let changes = 0;
        
        for (let i = 1; i < values.length; i++) {
            const newDirection = values[i] > values[i - 1] ? 1 : -1;
            if (direction !== 0 && direction !== newDirection) {
                changes++;
            }
            direction = newDirection;
        }
        
        return changes >= 2; // At least 2 direction changes
    }

    isFlatPattern(values) {
        const tolerance = this.tolerance || 0.01;
        const average = values.reduce((sum, val) => sum + val, 0) / values.length;
        
        return values.every(val => Math.abs(val - average) <= tolerance);
    }

    /**
     * Get condition status information
     */
    getStatus() {
        return {
            id: this.id,
            name: this.name,
            enabled: this.enabled,
            status: this.status,
            currentValue: this.currentValue,
            triggerCount: this.triggerCount,
            lastTriggered: this.lastTriggered,
            persistStartTime: this.persistStartTime
        };
    }

    /**
     * Reset condition state
     */
    reset() {
        this.status = 'idle';
        this.persistStartTime = 0;
        this.triggerCount = 0;
        this.lastTriggered = 0;
        this.dataHistory = [];
        this.currentValue = null;
        
        console.log(`Alert condition '${this.name}' reset`);
    }
}

/**
 * Alert Instance Class
 * Represents a triggered alert
 */
class Alert {
    constructor(condition, context = {}) {
        this.id = `alert_${Date.now()}_${Math.random().toString(36).substr(2, 9)}`;
        this.conditionId = condition.id;
        this.conditionName = condition.name;
        this.type = condition.type;
        this.severity = condition.severity;
        this.value = condition.currentValue;
        this.message = this.formatMessage(condition.message, context);
        this.timestamp = Date.now();
        this.pidId = condition.pidId;
        this.parameter = condition.parameter;
        this.actions = condition.actions ? [...condition.actions] : [];
        
        // Status tracking
        this.status = 'active'; // active, acknowledged, resolved
        this.acknowledgedBy = null;
        this.acknowledgedAt = null;
        this.resolvedAt = null;
        this.escalationLevel = 0;
        this.lastEscalated = null;
        
        // Notification tracking
        this.notifications = [];
        this.deliveryAttempts = 0;
        
        console.log(`Alert '${this.message}' created with severity ${this.severity.name}`);
    }

    /**
     * Format alert message with dynamic values
     */
    formatMessage(template, context) {
        let message = template;
        
        // Replace placeholders
        message = message.replace(/\{value\}/g, this.value || 'N/A');
        message = message.replace(/\{pid\}/g, this.pidId || 'N/A');
        message = message.replace(/\{parameter\}/g, this.parameter || 'N/A');
        message = message.replace(/\{timestamp\}/g, new Date().toLocaleString());
        
        // Replace context values
        Object.keys(context).forEach(key => {
            const regex = new RegExp(`\\{${key}\\}`, 'g');
            message = message.replace(regex, context[key]);
        });
        
        return message;
    }

    /**
     * Acknowledge alert
     */
    acknowledge(userId = null) {
        if (this.status === 'active') {
            this.status = 'acknowledged';
            this.acknowledgedBy = userId;
            this.acknowledgedAt = Date.now();
            
            console.log(`Alert '${this.id}' acknowledged${userId ? ` by ${userId}` : ''}`);
            return true;
        }
        return false;
    }

    /**
     * Resolve alert
     */
    resolve() {
        this.status = 'resolved';
        this.resolvedAt = Date.now();
        
        console.log(`Alert '${this.id}' resolved`);
    }

    /**
     * Escalate alert
     */
    escalate() {
        this.escalationLevel++;
        this.lastEscalated = Date.now();
        
        console.log(`Alert '${this.id}' escalated to level ${this.escalationLevel}`);
    }

    /**
     * Add notification record
     */
    addNotification(type, recipient, status, details = {}) {
        const notification = {
            id: `notification_${Date.now()}_${Math.random().toString(36).substr(2, 5)}`,
            type,
            recipient,
            status, // pending, sent, delivered, failed
            timestamp: Date.now(),
            details
        };
        
        this.notifications.push(notification);
        this.deliveryAttempts++;
        
        return notification;
    }

    /**
     * Get alert summary
     */
    getSummary() {
        return {
            id: this.id,
            conditionId: this.conditionId,
            conditionName: this.conditionName,
            type: this.type,
            severity: this.severity,
            message: this.message,
            timestamp: this.timestamp,
            value: this.value,
            status: this.status,
            escalationLevel: this.escalationLevel,
            notificationCount: this.notifications.length,
            acknowledgedBy: this.acknowledgedBy,
            acknowledgedAt: this.acknowledgedAt,
            resolvedAt: this.resolvedAt
        };
    }
}

/**
 * Notification Manager Class
 * Handles delivery of alert notifications
 */
class NotificationManager extends EventEmitter {
    constructor(config = {}) {
        super();
        
        this.config = {
            maxRetries: config.maxRetries || 3,
            retryDelay: config.retryDelay || 5000,
            enableAudio: config.enableAudio !== false,
            enableDesktop: config.enableDesktop !== false,
            emailConfig: config.emailConfig || null,
            smsConfig: config.smsConfig || null,
            webhookConfig: config.webhookConfig || null,
            ...config
        };
        
        this.deliveryQueue = [];
        this.isProcessing = false;
        
        // Notification templates
        this.templates = new Map([
            ['default', {
                title: 'GaugeForge Alert',
                body: '{message}',
                icon: 'alert-icon.png'
            }],
            ['critical', {
                title: '🚨 CRITICAL ALERT - GaugeForge',
                body: 'URGENT: {message}\nValue: {value}\nTime: {timestamp}',
                icon: 'critical-alert-icon.png'
            }],
            ['warning', {
                title: '⚠️ Warning - GaugeForge',
                body: '{message}\nValue: {value}',
                icon: 'warning-icon.png'
            }]
        ]);
        
        console.log('Notification Manager initialized');
    }

    /**
     * Send notification for alert
     */
    async sendNotification(alert, recipients = []) {
        if (recipients.length === 0) {
            recipients = this.getDefaultRecipients(alert.severity);
        }
        
        const template = this.getTemplate(alert.severity);
        const context = {
            message: alert.message,
            value: alert.value,
            timestamp: new Date(alert.timestamp).toLocaleString(),
            severity: alert.severity.name,
            condition: alert.conditionName
        };
        
        for (const recipient of recipients) {
            await this.queueNotification(alert, recipient, template, context);
        }
    }

    /**
     * Queue notification for delivery
     */
    async queueNotification(alert, recipient, template, context) {
        const notification = {
            alert,
            recipient,
            template,
            context,
            attempts: 0,
            maxRetries: this.config.maxRetries,
            nextRetry: Date.now()
        };
        
        this.deliveryQueue.push(notification);
        
        if (!this.isProcessing) {
            this.processDeliveryQueue();
        }
    }

    /**
     * Process notification delivery queue
     */
    async processDeliveryQueue() {
        this.isProcessing = true;
        
        while (this.deliveryQueue.length > 0) {
            const notification = this.deliveryQueue.shift();
            
            if (Date.now() >= notification.nextRetry) {
                await this.deliverNotification(notification);
            } else {
                // Re-queue for later
                this.deliveryQueue.push(notification);
            }
            
            // Small delay to prevent overwhelming
            await new Promise(resolve => setTimeout(resolve, 100));
        }
        
        this.isProcessing = false;
    }

    /**
     * Deliver individual notification
     */
    async deliverNotification(notification) {
        const { alert, recipient, template, context } = notification;
        
        try {
            let result = false;
            
            switch (recipient.type) {
                case NOTIFICATION_TYPES.VISUAL:
                    result = await this.sendVisualNotification(alert, recipient, template, context);
                    break;
                case NOTIFICATION_TYPES.AUDIO:
                    result = await this.sendAudioNotification(alert, recipient, template, context);
                    break;
                case NOTIFICATION_TYPES.EMAIL:
                    result = await this.sendEmailNotification(alert, recipient, template, context);
                    break;
                case NOTIFICATION_TYPES.SMS:
                    result = await this.sendSMSNotification(alert, recipient, template, context);
                    break;
                case NOTIFICATION_TYPES.WEBHOOK:
                    result = await this.sendWebhookNotification(alert, recipient, template, context);
                    break;
                case NOTIFICATION_TYPES.DESKTOP:
                    result = await this.sendDesktopNotification(alert, recipient, template, context);
                    break;
            }
            
            const notificationRecord = alert.addNotification(
                recipient.type,
                recipient.address || recipient.endpoint,
                result ? 'delivered' : 'failed',
                { attempts: notification.attempts + 1 }
            );
            
            if (result) {
                console.log(`Notification delivered: ${recipient.type} to ${recipient.address || recipient.endpoint}`);
                this.emit('notificationDelivered', { alert, recipient, notificationRecord });
            } else {
                throw new Error('Delivery failed');
            }
            
        } catch (error) {
            notification.attempts++;
            
            if (notification.attempts <= notification.maxRetries) {
                // Schedule retry
                notification.nextRetry = Date.now() + (this.config.retryDelay * notification.attempts);
                this.deliveryQueue.push(notification);
                
                console.log(`Notification delivery failed, retrying in ${this.config.retryDelay * notification.attempts}ms: ${error.message}`);
            } else {
                console.error(`Notification delivery failed permanently after ${notification.attempts} attempts:`, error);
                
                alert.addNotification(
                    recipient.type,
                    recipient.address || recipient.endpoint,
                    'failed',
                    { attempts: notification.attempts, error: error.message }
                );
                
                this.emit('notificationFailed', { alert, recipient, error });
            }
        }
    }

    /**
     * Send visual notification (on-screen)
     */
    async sendVisualNotification(alert, recipient, template, context) {
        try {
            const title = this.formatTemplate(template.title, context);
            const body = this.formatTemplate(template.body, context);
            
            // Emit event for UI to handle
            this.emit('visualNotification', {
                id: alert.id,
                title,
                body,
                severity: alert.severity,
                timestamp: alert.timestamp,
                duration: recipient.duration || 5000,
                position: recipient.position || 'top-right'
            });
            
            return true;
        } catch (error) {
            console.error('Visual notification failed:', error);
            return false;
        }
    }

    /**
     * Send audio notification
     */
    async sendAudioNotification(alert, recipient, template, context) {
        try {
            if (!this.config.enableAudio) {
                return true; // Consider successful if audio is disabled
            }
            
            const soundFile = alert.severity.sound || recipient.soundFile;
            if (soundFile && typeof window !== 'undefined') {
                const audio = new Audio(soundFile);
                audio.volume = recipient.volume || 0.8;
                await audio.play();
            }
            
            return true;
        } catch (error) {
            console.error('Audio notification failed:', error);
            return false;
        }
    }

    /**
     * Send email notification
     */
    async sendEmailNotification(alert, recipient, template, context) {
        try {
            if (!this.config.emailConfig) {
                throw new Error('Email configuration not provided');
            }
            
            const subject = this.formatTemplate(template.title, context);
            const body = this.formatTemplate(template.body, context);
            
            // This would integrate with actual email service
            console.log(`Email notification sent to ${recipient.address}: ${subject}`);
            
            // Simulate email sending
            await new Promise(resolve => setTimeout(resolve, 500));
            
            return true;
        } catch (error) {
            console.error('Email notification failed:', error);
            return false;
        }
    }

    /**
     * Send SMS notification
     */
    async sendSMSNotification(alert, recipient, template, context) {
        try {
            if (!this.config.smsConfig) {
                throw new Error('SMS configuration not provided');
            }
            
            const message = this.formatTemplate(template.body, context);
            
            // This would integrate with SMS service
            console.log(`SMS notification sent to ${recipient.address}: ${message}`);
            
            // Simulate SMS sending
            await new Promise(resolve => setTimeout(resolve, 300));
            
            return true;
        } catch (error) {
            console.error('SMS notification failed:', error);
            return false;
        }
    }

    /**
     * Send webhook notification
     */
    async sendWebhookNotification(alert, recipient, template, context) {
        try {
            const payload = {
                alert: alert.getSummary(),
                message: this.formatTemplate(template.body, context),
                timestamp: Date.now(),
                severity: alert.severity.name
            };
            
            // This would make actual HTTP request
            console.log(`Webhook notification sent to ${recipient.endpoint}:`, payload);
            
            // Simulate webhook sending
            await new Promise(resolve => setTimeout(resolve, 1000));
            
            return true;
        } catch (error) {
            console.error('Webhook notification failed:', error);
            return false;
        }
    }

    /**
     * Send desktop notification
     */
    async sendDesktopNotification(alert, recipient, template, context) {
        try {
            if (!this.config.enableDesktop || typeof window === 'undefined' || !window.Notification) {
                return true; // Consider successful if not supported
            }
            
            if (Notification.permission !== 'granted') {
                const permission = await Notification.requestPermission();
                if (permission !== 'granted') {
                    throw new Error('Desktop notification permission denied');
                }
            }
            
            const title = this.formatTemplate(template.title, context);
            const body = this.formatTemplate(template.body, context);
            
            const notification = new Notification(title, {
                body,
                icon: template.icon,
                badge: template.badge,
                tag: `gaugeforge-${alert.severity.name}`,
                renotify: true
            });
            
            // Auto-close after delay
            setTimeout(() => notification.close(), recipient.duration || 8000);
            
            return true;
        } catch (error) {
            console.error('Desktop notification failed:', error);
            return false;
        }
    }

    /**
     * Format template with context values
     */
    formatTemplate(template, context) {
        let formatted = template;
        
        Object.keys(context).forEach(key => {
            const regex = new RegExp(`\\{${key}\\}`, 'g');
            formatted = formatted.replace(regex, context[key] || '');
        });
        
        return formatted;
    }

    /**
     * Get notification template
     */
    getTemplate(severity) {
        const templateName = severity.name.toLowerCase();
        return this.templates.get(templateName) || this.templates.get('default');
    }

    /**
     * Get default recipients for severity level
     */
    getDefaultRecipients(severity) {
        // This would come from user configuration
        const recipients = [
            { type: NOTIFICATION_TYPES.VISUAL, position: 'top-right', duration: 5000 }
        ];
        
        if (severity.level >= 3) { // Critical and above
            recipients.push({ type: NOTIFICATION_TYPES.AUDIO, soundFile: severity.sound });
            
            if (this.config.enableDesktop) {
                recipients.push({ type: NOTIFICATION_TYPES.DESKTOP, duration: 10000 });
            }
        }
        
        return recipients;
    }

    /**
     * Add notification template
     */
    addTemplate(name, template) {
        this.templates.set(name, template);
    }

    /**
     * Get delivery statistics
     */
    getStatistics() {
        return {
            queueLength: this.deliveryQueue.length,
            isProcessing: this.isProcessing,
            templateCount: this.templates.size
        };
    }
}

/**
 * Advanced Alert System Manager
 * Main coordinator for alert system
 */
class AdvancedAlertSystem extends EventEmitter {
    constructor(config = {}) {
        super();
        
        this.config = {
            maxActiveAlerts: config.maxActiveAlerts || 100,
            alertHistorySize: config.alertHistorySize || 1000,
            evaluationInterval: config.evaluationInterval || 1000,
            escalationRules: config.escalationRules || [],
            globalCooldown: config.globalCooldown || 0,
            ...config
        };
        
        // Core components
        this.conditions = new Map();
        this.activeAlerts = new Map();
        this.alertHistory = [];
        this.notificationManager = new NotificationManager(config.notificationConfig);
        
        // Statistics tracking
        this.statistics = {
            totalAlertsGenerated: 0,
            totalConditionEvaluations: 0,
            conditionsActive: 0,
            alertsResolved: 0,
            averageResolutionTime: 0,
            topTriggeredConditions: [],
            severityBreakdown: {
                info: 0,
                warning: 0,
                critical: 0,
                emergency: 0
            }
        };
        
        // Data sources and monitoring
        this.dataSources = new Map();
        this.monitoringActive = false;
        this.evaluationTimer = null;
        
        this.initializeEventHandlers();
        
        console.log('Advanced Alert System initialized');
    }

    /**
     * Initialize event handlers
     */
    initializeEventHandlers() {
        // Notification manager events
        this.notificationManager.on('notificationDelivered', (data) => {
            this.emit('notificationDelivered', data);
        });
        
        this.notificationManager.on('notificationFailed', (data) => {
            this.emit('notificationFailed', data);
        });
        
        this.notificationManager.on('visualNotification', (notification) => {
            this.emit('visualNotification', notification);
        });
    }

    /**
     * Add alert condition
     */
    addCondition(conditionConfig) {
        const condition = new AlertCondition(conditionConfig);
        this.conditions.set(condition.id, condition);
        
        console.log(`Alert condition '${condition.name}' added to system`);
        this.emit('conditionAdded', condition);
        
        return condition.id;
    }

    /**
     * Remove alert condition
     */
    removeCondition(conditionId) {
        const condition = this.conditions.get(conditionId);
        if (condition) {
            this.conditions.delete(conditionId);
            console.log(`Alert condition '${condition.name}' removed from system`);
            this.emit('conditionRemoved', { conditionId, condition });
            return true;
        }
        return false;
    }

    /**
     * Update alert condition
     */
    updateCondition(conditionId, updates) {
        const condition = this.conditions.get(conditionId);
        if (condition) {
            Object.assign(condition, updates);
            console.log(`Alert condition '${condition.name}' updated`);
            this.emit('conditionUpdated', condition);
            return true;
        }
        return false;
    }

    /**
     * Enable/disable condition
     */
    toggleCondition(conditionId, enabled) {
        const condition = this.conditions.get(conditionId);
        if (condition) {
            condition.enabled = enabled;
            console.log(`Alert condition '${condition.name}' ${enabled ? 'enabled' : 'disabled'}`);
            this.emit('conditionToggled', { conditionId, enabled });
            return true;
        }
        return false;
    }

    /**
     * Register data source for monitoring
     */
    registerDataSource(sourceId, source) {
        this.dataSources.set(sourceId, source);
        console.log(`Data source '${sourceId}' registered for alert monitoring`);
        this.emit('dataSourceRegistered', { sourceId, source });
    }

    /**
     * Unregister data source
     */
    unregisterDataSource(sourceId) {
        if (this.dataSources.has(sourceId)) {
            this.dataSources.delete(sourceId);
            console.log(`Data source '${sourceId}' unregistered from alert monitoring`);
            this.emit('dataSourceUnregistered', { sourceId });
            return true;
        }
        return false;
    }

    /**
     * Start monitoring and evaluation
     */
    startMonitoring() {
        if (this.monitoringActive) {
            console.warn('Alert monitoring is already active');
            return;
        }
        
        this.monitoringActive = true;
        this.scheduleEvaluation();
        
        console.log('Alert monitoring started');
        this.emit('monitoringStarted');
    }

    /**
     * Stop monitoring and evaluation
     */
    stopMonitoring() {
        if (!this.monitoringActive) {
            return;
        }
        
        this.monitoringActive = false;
        
        if (this.evaluationTimer) {
            clearTimeout(this.evaluationTimer);
            this.evaluationTimer = null;
        }
        
        console.log('Alert monitoring stopped');
        this.emit('monitoringStopped');
    }

    /**
     * Schedule next evaluation cycle
     */
    scheduleEvaluation() {
        if (!this.monitoringActive) return;
        
        this.evaluationTimer = setTimeout(() => {
            this.evaluateConditions();
            this.scheduleEvaluation();
        }, this.config.evaluationInterval);
    }

    /**
     * Evaluate all active conditions
     */
    async evaluateConditions() {
        const timestamp = Date.now();
        const data = await this.collectCurrentData();
        
        if (!data || Object.keys(data).length === 0) {
            return;
        }
        
        let evaluationCount = 0;
        const triggeredConditions = [];
        
        for (const [conditionId, condition] of this.conditions) {
            if (condition.enabled) {
                try {
                    const triggered = condition.evaluate(data, timestamp);
                    evaluationCount++;
                    
                    if (triggered) {
                        triggeredConditions.push(condition);
                    }
                } catch (error) {
                    console.error(`Error evaluating condition '${condition.name}':`, error);
                }
            }
        }
        
        // Update statistics
        this.statistics.totalConditionEvaluations += evaluationCount;
        this.statistics.conditionsActive = Array.from(this.conditions.values())
            .filter(c => c.enabled && c.status !== 'idle').length;
        
        // Process triggered conditions
        for (const condition of triggeredConditions) {
            await this.handleTriggeredCondition(condition, data, timestamp);
        }
        
        // Process alert escalations
        this.processEscalations(timestamp);
        
        this.emit('evaluationCompleted', {
            evaluationCount,
            triggeredCount: triggeredConditions.length,
            timestamp
        });
    }

    /**
     * Collect current data from all sources
     */
    async collectCurrentData() {
        const data = { timestamp: Date.now() };
        
        for (const [sourceId, source] of this.dataSources) {
            try {
                if (typeof source.getCurrentData === 'function') {
                    const sourceData = await source.getCurrentData();
                    if (sourceData) {
                        data[sourceId] = sourceData;
                        
                        // Also add source data sub-keys at root level for easier access
                        if (sourceData && typeof sourceData === 'object') {
                            Object.keys(sourceData).forEach(key => {
                                if (typeof sourceData[key] === 'object' && sourceData[key] !== null) {
                                    if (!data[key] || typeof data[key] !== 'object') {
                                        data[key] = {};
                                    }
                                    Object.assign(data[key], sourceData[key]);
                                }
                            });
                        }
                    }
                } else if (typeof source === 'object') {
                    data[sourceId] = source;
                }
            } catch (error) {
                console.error(`Error collecting data from source '${sourceId}':`, error);
            }
        }
        
        return data;
    }

    /**
     * Handle triggered condition
     */
    async handleTriggeredCondition(condition, data, timestamp) {
        try {
            // Check global cooldown
            if (this.config.globalCooldown > 0) {
                const lastAlert = this.getLastAlert();
                if (lastAlert && (timestamp - lastAlert.timestamp) < this.config.globalCooldown) {
                    return; // Skip due to global cooldown
                }
            }
            
            // Check if there's already an active alert for this condition
            for (const existingAlert of this.activeAlerts.values()) {
                if (existingAlert.conditionId === condition.id && existingAlert.status === 'active') {
                    return; // Don't create duplicate alert
                }
            }

            // Create alert
            const alert = new Alert(condition, { data, timestamp });
            
            // Check if we've reached max active alerts
            if (this.activeAlerts.size >= this.config.maxActiveAlerts) {
                this.resolveOldestAlert();
            }
            
            this.activeAlerts.set(alert.id, alert);
            this.addToHistory(alert);
            
            // Update statistics
            this.statistics.totalAlertsGenerated++;
            this.statistics.severityBreakdown[alert.severity.name.toLowerCase()]++;
            
            console.log(`Alert triggered: ${alert.message} (${alert.severity.name})`);
            
            // Send notifications
            await this.notificationManager.sendNotification(alert);
            
            // Execute alert actions
            this.executeAlertActions(alert);
            
            this.emit('alertTriggered', alert);
            
        } catch (error) {
            console.error('Error handling triggered condition:', error);
        }
    }

    /**
     * Execute alert actions
     */
    executeAlertActions(alert) {
        if (!alert.actions || alert.actions.length === 0) {
            return;
        }
        
        alert.actions.forEach(action => {
            try {
                switch (action.type) {
                    case 'log':
                        this.logAlertAction(alert, action);
                        break;
                    case 'command':
                        this.executeCommand(alert, action);
                        break;
                    case 'callback':
                        this.executeCallback(alert, action);
                        break;
                    default:
                        console.warn(`Unknown alert action type: ${action.type}`);
                }
            } catch (error) {
                console.error(`Error executing alert action '${action.type}':`, error);
            }
        });
    }

    /**
     * Log alert action
     */
    logAlertAction(alert, action) {
        const logMessage = `Alert Action - ${alert.severity.name}: ${alert.message}`;
        console.log(logMessage);
        
        if (action.destination === 'file' && typeof require !== 'undefined') {
            // In a real implementation, write to file
            console.log(`Would log to file: ${action.filename}`);
        }
    }

    /**
     * Execute command action
     */
    executeCommand(alert, action) {
        // This would execute system commands in a real implementation
        console.log(`Would execute command: ${action.command}`);
        
        // For security, this should be carefully implemented with proper validation
    }

    /**
     * Execute callback action
     */
    executeCallback(alert, action) {
        if (typeof action.callback === 'function') {
            action.callback(alert, action.params);
        } else if (typeof action.callback === 'string') {
            // Named callback lookup
            this.emit('executeCallback', { callbackName: action.callback, alert, params: action.params });
        }
    }

    /**
     * Process alert escalations
     */
    processEscalations(timestamp) {
        if (!this.config.escalationRules || this.config.escalationRules.length === 0) {
            return;
        }
        
        for (const alert of this.activeAlerts.values()) {
            if (alert.status !== 'active') continue;
            
            for (const rule of this.config.escalationRules) {
                if (this.shouldEscalate(alert, rule, timestamp)) {
                    this.escalateAlert(alert, rule);
                }
            }
        }
    }

    /**
     * Check if alert should be escalated
     */
    shouldEscalate(alert, rule, timestamp) {
        // Check severity match
        if (rule.severity && alert.severity.name.toLowerCase() !== rule.severity.toLowerCase()) {
            return false;
        }
        
        // Check minimum time since alert
        if (rule.minAge && (timestamp - alert.timestamp) < rule.minAge) {
            return false;
        }
        
        // Check maximum escalation level
        if (rule.maxLevel && alert.escalationLevel >= rule.maxLevel) {
            return false;
        }
        
        // Check time since last escalation
        if (rule.interval && alert.lastEscalated && 
            (timestamp - alert.lastEscalated) < rule.interval) {
            return false;
        }
        
        return true;
    }

    /**
     * Escalate alert
     */
    async escalateAlert(alert, rule) {
        alert.escalate();
        
        console.log(`Alert '${alert.id}' escalated to level ${alert.escalationLevel}`);
        
        // Send escalation notifications
        if (rule.recipients) {
            await this.notificationManager.sendNotification(alert, rule.recipients);
        }
        
        // Execute escalation actions
        if (rule.actions) {
            alert.actions = [...alert.actions, ...rule.actions];
            this.executeAlertActions(alert);
        }
        
        this.emit('alertEscalated', { alert, rule });
    }

    /**
     * Acknowledge alert
     */
    acknowledgeAlert(alertId, userId = null) {
        const alert = this.activeAlerts.get(alertId);
        if (alert && alert.acknowledge(userId)) {
            console.log(`Alert '${alertId}' acknowledged`);
            this.emit('alertAcknowledged', alert);
            return true;
        }
        return false;
    }

    /**
     * Resolve alert
     */
    resolveAlert(alertId) {
        const alert = this.activeAlerts.get(alertId);
        if (alert) {
            alert.resolve();
            this.activeAlerts.delete(alertId);

            // Update history entry
            const historyIndex = this.alertHistory.findIndex(h => h.id === alertId);
            if (historyIndex !== -1) {
                this.alertHistory[historyIndex].status = 'resolved';
                this.alertHistory[historyIndex].resolvedAt = alert.resolvedAt;
            }
            
            // Update statistics
            this.statistics.alertsResolved++;
            const resolutionTime = alert.resolvedAt - alert.timestamp;
            this.statistics.averageResolutionTime = 
                (this.statistics.averageResolutionTime * (this.statistics.alertsResolved - 1) + resolutionTime) /
                this.statistics.alertsResolved;
            
            console.log(`Alert '${alertId}' resolved`);
            this.emit('alertResolved', alert);
            return true;
        }
        return false;
    }

    /**
     * Resolve oldest alert (when at max capacity)
     */
    resolveOldestAlert() {
        let oldestAlert = null;
        let oldestTime = Infinity;
        
        for (const alert of this.activeAlerts.values()) {
            if (alert.timestamp < oldestTime) {
                oldestTime = alert.timestamp;
                oldestAlert = alert;
            }
        }
        
        if (oldestAlert) {
            this.resolveAlert(oldestAlert.id);
        }
    }

    /**
     * Add alert to history
     */
    addToHistory(alert) {
        this.alertHistory.unshift(alert.getSummary());
        
        // Trim history if too large
        if (this.alertHistory.length > this.config.alertHistorySize) {
            this.alertHistory = this.alertHistory.slice(0, this.config.alertHistorySize);
        }
    }

    /**
     * Get last alert
     */
    getLastAlert() {
        return this.alertHistory.length > 0 ? this.alertHistory[0] : null;
    }

    /**
     * Get active alerts
     */
    getActiveAlerts() {
        return Array.from(this.activeAlerts.values()).map(alert => alert.getSummary());
    }

    /**
     * Get alert history
     */
    getAlertHistory(limit = 50) {
        return this.alertHistory.slice(0, limit);
    }

    /**
     * Get alert statistics
     */
    getStatistics() {
        return {
            ...this.statistics,
            activeAlertsCount: this.activeAlerts.size,
            conditionsCount: this.conditions.size,
            enabledConditionsCount: Array.from(this.conditions.values()).filter(c => c.enabled).length,
            dataSourcesCount: this.dataSources.size,
            monitoringActive: this.monitoringActive
        };
    }

    /**
     * Reset alert system
     */
    reset() {
        this.stopMonitoring();
        this.activeAlerts.clear();
        this.alertHistory = [];
        
        // Clear all conditions
        this.conditions.clear();
        
        // Reset statistics
        Object.keys(this.statistics.severityBreakdown).forEach(key => {
            this.statistics.severityBreakdown[key] = 0;
        });
        
        this.statistics.totalAlertsGenerated = 0;
        this.statistics.totalConditionEvaluations = 0;
        this.statistics.conditionsActive = 0;
        this.statistics.alertsResolved = 0;
        this.statistics.averageResolutionTime = 0;
        
        console.log('Alert system reset');
        this.emit('systemReset');
    }

    /**
     * Export configuration
     */
    exportConfiguration() {
        const config = {
            version: '2.6.0',
            timestamp: new Date().toISOString(),
            conditions: [],
            escalationRules: this.config.escalationRules,
            globalSettings: {
                maxActiveAlerts: this.config.maxActiveAlerts,
                alertHistorySize: this.config.alertHistorySize,
                evaluationInterval: this.config.evaluationInterval,
                globalCooldown: this.config.globalCooldown
            },
            notificationSettings: this.notificationManager.config
        };
        
        // Export conditions
        for (const condition of this.conditions.values()) {
            config.conditions.push({
                id: condition.id,
                name: condition.name,
                description: condition.description,
                type: condition.type,
                enabled: condition.enabled,
                pidId: condition.pidId,
                parameter: condition.parameter,
                dataSource: condition.dataSource,
                threshold: condition.threshold,
                operator: condition.operator,
                range: condition.range,
                tolerance: condition.tolerance,
                duration: condition.duration,
                cooldown: condition.cooldown,
                rateThreshold: condition.rateThreshold,
                rateTimeWindow: condition.rateTimeWindow,
                pattern: condition.pattern,
                patternWindow: condition.patternWindow,
                subConditions: condition.subConditions,
                logicOperator: condition.logicOperator,
                severity: condition.severity,
                message: condition.message,
                actions: condition.actions
            });
        }
        
        return config;
    }

    /**
     * Import configuration
     */
    importConfiguration(config) {
        console.log('Importing alert system configuration...');
        
        // Clear existing
        this.conditions.clear();
        
        // Import global settings
        if (config.globalSettings) {
            Object.assign(this.config, config.globalSettings);
        }
        
        // Import notification settings
        if (config.notificationSettings) {
            Object.assign(this.notificationManager.config, config.notificationSettings);
        }
        
        // Import escalation rules
        if (config.escalationRules) {
            this.config.escalationRules = config.escalationRules;
        }
        
        // Import conditions
        if (config.conditions) {
            for (const conditionConfig of config.conditions) {
                this.addCondition(conditionConfig);
            }
        }
        
        console.log(`Imported ${config.conditions ? config.conditions.length : 0} alert conditions`);
        this.emit('configurationImported', config);
    }

    /**
     * Cleanup and destroy
     */
    destroy() {
        console.log('Destroying Advanced Alert System...');
        
        this.stopMonitoring();
        this.conditions.clear();
        this.activeAlerts.clear();
        this.dataSources.clear();
        this.alertHistory = [];
        this.removeAllListeners();
        
        if (this.notificationManager) {
            this.notificationManager.removeAllListeners();
        }
        
        console.log('Advanced Alert System destroyed');
    }
}

// Export classes and constants
module.exports = {
    AdvancedAlertSystem,
    AlertCondition,
    Alert,
    NotificationManager,
    ALERT_TYPES,
    SEVERITY_LEVELS,
    NOTIFICATION_TYPES
};

console.log('Advanced Alert System module loaded');