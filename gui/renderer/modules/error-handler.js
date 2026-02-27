/**
 * Error Handler - Centralized error handling for the renderer process
 * Provides comprehensive error management with user feedback
 */

class ErrorHandler {
    constructor() {
        this.errorQueue = [];
        this.errorMetrics = new Map();
        this.maxQueueSize = 100;
        this.notificationService = null;
        
        this.init();
    }
    
    /**
     * Initialize error handler
     */
    init() {
        this.setupGlobalErrorHandlers();
        this.setupNotificationService();
    }
    
    /**
     * Setup global error handlers
     */
    setupGlobalErrorHandlers() {
        // Handle unhandled promise rejections
        window.addEventListener('unhandledrejection', (event) => {
            this.handleError(new Error(event.reason), {
                type: 'unhandledRejection',
                promise: event.promise
            });
            event.preventDefault(); // Prevent console logging
        });
        
        // Handle uncaught errors
        window.addEventListener('error', (event) => {
            this.handleError(event.error || new Error(event.message), {
                type: 'uncaughtError',
                filename: event.filename,
                lineno: event.lineno,
                colno: event.colno
            });
        });
        
        // Handle console errors for development
        if (typeof console !== 'undefined') {
            const originalError = console.error;
            console.error = (...args) => {
                // Still show in console
                originalError.apply(console, args);
                
                // Also handle as error if first argument is Error object
                if (args[0] instanceof Error) {
                    this.handleError(args[0], { type: 'consoleError', args });
                }
            };
        }
    }
    
    /**
     * Setup notification service
     */
    setupNotificationService() {
        this.notificationService = {
            showError: (message) => {
                this.createErrorNotification(message, 'error');
            },
            showWarning: (message) => {
                this.createErrorNotification(message, 'warning');
            },
            showInfo: (message) => {
                this.createErrorNotification(message, 'info');
            }
        };
    }
    
    /**
     * Main error handling method
     */
    handleError(error, context = {}) {
        try {
            // Create error object if not already one
            const errorObj = this.normalizeError(error);
            
            // Add context information
            const enrichedError = this.enrichError(errorObj, context);
            
            // Log error
            this.logError(enrichedError);
            
            // Update metrics
            this.updateErrorMetrics(enrichedError);
            
            // Add to queue
            this.addToQueue(enrichedError);
            
            // Determine user notification
            this.handleUserNotification(enrichedError);
            
            // Attempt recovery
            this.attemptRecovery(enrichedError);
            
            return enrichedError;
        } catch (handlerError) {
            // Fallback for errors in error handler
            console.error('Error in error handler:', handlerError);
            console.error('Original error:', error);
        }
    }
    
    /**
     * Normalize error to standard format
     */
    normalizeError(error) {
        if (error instanceof Error) {
            return error;
        }
        
        if (typeof error === 'string') {
            return new Error(error);
        }
        
        if (typeof error === 'object' && error.message) {
            const err = new Error(error.message);
            Object.assign(err, error);
            return err;
        }
        
        return new Error('Unknown error occurred');
    }
    
    /**
     * Enrich error with context and metadata
     */
    enrichError(error, context) {
        // Add timestamp
        error.timestamp = Date.now();
        error.iso8601 = new Date().toISOString();
        
        // Add context
        error.context = context;
        
        // Add user agent and environment info
        error.userAgent = navigator.userAgent;
        error.url = window.location.href;
        error.viewport = {
            width: window.innerWidth,
            height: window.innerHeight
        };
        
        // Determine severity
        error.severity = this.determineSeverity(error, context);
        
        // Add recovery suggestions
        error.recoverySuggestions = this.getRecoverySuggestions(error);
        
        // Generate user-friendly message
        error.userMessage = this.generateUserMessage(error);
        
        return error;
    }
    
    /**
     * Determine error severity
     */
    determineSeverity(error, context) {
        // Critical errors that break core functionality
        const criticalPatterns = [
            /configuration.*failed/i,
            /cannot.*load.*pid/i,
            /api.*not.*available/i,
            /main.*process.*error/i
        ];
        
        // High severity errors
        const highPatterns = [
            /validation.*failed/i,
            /save.*failed/i,
            /connection.*failed/i
        ];
        
        // Medium severity errors
        const mediumPatterns = [
            /warning/i,
            /deprecated/i,
            /fallback/i
        ];
        
        const message = error.message.toLowerCase();
        
        if (criticalPatterns.some(pattern => pattern.test(message))) {
            return 'critical';
        }
        
        if (highPatterns.some(pattern => pattern.test(message))) {
            return 'high';
        }
        
        if (mediumPatterns.some(pattern => pattern.test(message))) {
            return 'medium';
        }
        
        return 'low';
    }
    
    /**
     * Get recovery suggestions
     */
    getRecoverySuggestions(error) {
        const suggestions = [];
        const message = error.message.toLowerCase();
        
        if (message.includes('configuration')) {
            suggestions.push('Try loading a different configuration file');
            suggestions.push('Check configuration file format and structure');
        }
        
        if (message.includes('pid')) {
            suggestions.push('Verify PID database is accessible');
            suggestions.push('Check PID format and validity');
        }
        
        if (message.includes('api')) {
            suggestions.push('Restart the application');
            suggestions.push('Check main process connection');
        }
        
        if (message.includes('save') || message.includes('file')) {
            suggestions.push('Check file permissions');
            suggestions.push('Try saving to a different location');
        }
        
        if (message.includes('connection')) {
            suggestions.push('Check OBD-II adapter connection');
            suggestions.push('Verify device drivers are installed');
        }
        
        // Default suggestions
        if (suggestions.length === 0) {
            suggestions.push('Try refreshing the page');
            suggestions.push('Restart the application');
            suggestions.push('Check the help documentation');
        }
        
        return suggestions;
    }
    
    /**
     * Generate user-friendly message
     */
    generateUserMessage(error) {
        const message = error.message;
        
        // Configuration errors
        if (message.includes('validation failed')) {
            return 'Configuration validation failed. Please check your pin assignments and PID mappings.';
        }
        
        if (message.includes('PID database')) {
            return 'Unable to load PID database. Some features may not be available.';
        }
        
        if (message.includes('API not available')) {
            return 'Connection to main application lost. Please restart GaugeForge.';
        }
        
        if (message.includes('save failed')) {
            return 'Failed to save configuration. Please check file permissions and try again.';
        }
        
        // Generic user-friendly message
        if (error.severity === 'critical') {
            return 'A critical error occurred. Please restart the application.';
        }
        
        if (error.severity === 'high') {
            return 'An error occurred that may affect functionality. Please try again.';
        }
        
        return 'An unexpected error occurred. The application will attempt to continue.';
    }
    
    /**
     * Log error to console and potential external services
     */
    logError(error) {
        const logData = {
            timestamp: error.iso8601,
            severity: error.severity,
            message: error.message,
            stack: error.stack,
            context: error.context,
            userAgent: error.userAgent,
            url: error.url
        };
        
        // Console logging with severity-based styling
        switch (error.severity) {
            case 'critical':
                console.error('🔴 CRITICAL ERROR:', logData);
                break;
            case 'high':
                console.error('🟠 HIGH SEVERITY ERROR:', logData);
                break;
            case 'medium':
                console.warn('🟡 MEDIUM SEVERITY ERROR:', logData);
                break;
            default:
                console.info('🟢 LOW SEVERITY ERROR:', logData);
                break;
        }
        
        // Send to main process for logging
        if (window.gaugeForgeAPI && window.gaugeForgeAPI.system && window.gaugeForgeAPI.system.logError) {
            try {
                window.gaugeForgeAPI.system.logError(logData);
            } catch (apiError) {
                console.warn('Failed to send error to main process:', apiError);
            }
        }
    }
    
    /**
     * Update error metrics
     */
    updateErrorMetrics(error) {
        const key = `${error.severity}_${error.message.substring(0, 50)}`;
        
        if (this.errorMetrics.has(key)) {
            const existing = this.errorMetrics.get(key);
            existing.count++;
            existing.lastOccurred = error.timestamp;
        } else {
            this.errorMetrics.set(key, {
                count: 1,
                firstOccurred: error.timestamp,
                lastOccurred: error.timestamp,
                severity: error.severity,
                message: error.message
            });
        }
        
        // Clean up old metrics (keep last 24 hours)
        const oneDayAgo = Date.now() - (24 * 60 * 60 * 1000);
        for (const [key, metric] of this.errorMetrics.entries()) {
            if (metric.lastOccurred < oneDayAgo) {
                this.errorMetrics.delete(key);
            }
        }
    }
    
    /**
     * Add error to queue
     */
    addToQueue(error) {
        this.errorQueue.push(error);
        
        // Maintain queue size
        if (this.errorQueue.length > this.maxQueueSize) {
            this.errorQueue.shift();
        }
    }
    
    /**
     * Handle user notification
     */
    handleUserNotification(error) {
        // Only show notifications for high and critical errors
        if (error.severity === 'critical' || error.severity === 'high') {
            this.notificationService.showError(error.userMessage);
        } else if (error.severity === 'medium') {
            this.notificationService.showWarning(error.userMessage);
        }
        
        // Always update status bar for any error
        this.updateStatusBar(error);
    }
    
    /**
     * Create error notification
     */
    createErrorNotification(message, type) {
        const notification = document.createElement('div');
        notification.className = `error-notification error-notification-${type}`;
        notification.innerHTML = `
            <div class="error-notification-content">
                <div class="error-notification-icon">
                    ${this.getNotificationIcon(type)}
                </div>
                <div class="error-notification-message">${message}</div>
                <button class="error-notification-close" aria-label="Close notification">&times;</button>
            </div>
        `;
        
        // Add to container
        let container = document.querySelector('.error-notifications-container');
        if (!container) {
            container = document.createElement('div');
            container.className = 'error-notifications-container';
            document.body.appendChild(container);
        }
        
        container.appendChild(notification);
        
        // Auto-remove after delay based on severity
        const delay = type === 'error' ? 10000 : 5000;
        setTimeout(() => {
            if (notification.parentElement) {
                notification.remove();
            }
        }, delay);
        
        // Close button handler
        const closeButton = notification.querySelector('.error-notification-close');
        if (closeButton) {
            closeButton.addEventListener('click', () => {
                notification.remove();
            });
        }
    }
    
    /**
     * Get notification icon
     */
    getNotificationIcon(type) {
        switch (type) {
            case 'error': return '⚠️';
            case 'warning': return '⚠️';
            case 'info': return 'ℹ️';
            default: return '📢';
        }
    }
    
    /**
     * Update status bar
     */
    updateStatusBar(error) {
        const statusBar = document.querySelector('.status-bar');
        if (statusBar) {
            statusBar.textContent = error.userMessage;
            statusBar.className = `status-bar status-${error.severity}`;
        }
    }
    
    /**
     * Attempt error recovery
     */
    attemptRecovery(error) {
        const message = error.message.toLowerCase();
        
        // Configuration recovery
        if (message.includes('configuration') && message.includes('failed')) {
            this.recoverFromConfigurationError(error);
        }
        
        // PID database recovery
        if (message.includes('pid database')) {
            this.recoverFromPidDatabaseError(error);
        }
        
        // API connection recovery
        if (message.includes('api') && message.includes('not available')) {
            this.recoverFromApiError(error);
        }
    }
    
    /**
     * Configuration error recovery
     */
    recoverFromConfigurationError(error) {
        console.log('Attempting configuration recovery...');
        
        // Try to load default configuration
        const event = new CustomEvent('gaugeforge:recoverConfiguration', {
            detail: { error, recoveryType: 'loadDefault' }
        });
        window.dispatchEvent(event);
    }
    
    /**
     * PID database error recovery
     */
    recoverFromPidDatabaseError(error) {
        console.log('Attempting PID database recovery...');
        
        // Try to reload PID database
        const event = new CustomEvent('gaugeforge:recoverPidDatabase', {
            detail: { error, recoveryType: 'reload' }
        });
        window.dispatchEvent(event);
    }
    
    /**
     * API error recovery
     */
    recoverFromApiError(error) {
        console.log('Attempting API recovery...');
        
        // Try to reconnect to main process
        const event = new CustomEvent('gaugeforge:recoverAPI', {
            detail: { error, recoveryType: 'reconnect' }
        });
        window.dispatchEvent(event);
    }
    
    /**
     * Get error queue
     */
    getErrorQueue() {
        return [...this.errorQueue];
    }
    
    /**
     * Get error metrics
     */
    getErrorMetrics() {
        return new Map(this.errorMetrics);
    }
    
    /**
     * Clear error queue
     */
    clearErrorQueue() {
        this.errorQueue = [];
    }
    
    /**
     * Clear error metrics
     */
    clearErrorMetrics() {
        this.errorMetrics.clear();
    }
    
    /**
     * Get error summary
     */
    getErrorSummary() {
        const summary = {
            totalErrors: this.errorQueue.length,
            criticalErrors: 0,
            highSeverityErrors: 0,
            mediumSeverityErrors: 0,
            lowSeverityErrors: 0,
            lastError: null,
            topErrors: []
        };
        
        // Count by severity
        this.errorQueue.forEach(error => {
            switch (error.severity) {
                case 'critical':
                    summary.criticalErrors++;
                    break;
                case 'high':
                    summary.highSeverityErrors++;
                    break;
                case 'medium':
                    summary.mediumSeverityErrors++;
                    break;
                default:
                    summary.lowSeverityErrors++;
                    break;
            }
        });
        
        // Get last error
        if (this.errorQueue.length > 0) {
            summary.lastError = this.errorQueue[this.errorQueue.length - 1];
        }
        
        // Get top errors by frequency
        const sortedMetrics = Array.from(this.errorMetrics.entries())
            .sort((a, b) => b[1].count - a[1].count)
            .slice(0, 5);
        
        summary.topErrors = sortedMetrics.map(([key, metric]) => ({
            message: metric.message,
            count: metric.count,
            severity: metric.severity,
            lastOccurred: metric.lastOccurred
        }));
        
        return summary;
    }
}

// Export for module systems
if (typeof module !== 'undefined' && module.exports) {
    module.exports = ErrorHandler;
} else {
    // Global assignment for browser
    window.ErrorHandler = ErrorHandler;
}