/**
 * Client-Side Error Handling for Renderer Process
 * Provides error reporting and user feedback mechanisms
 */

class ClientErrorHandler {
    constructor() {
        this.errors = [];
        this.maxErrors = 100;
        this.setupGlobalErrorHandling();
        this.setupUnhandledRejectionHandling();
    }

    /**
     * Setup global error handling
     */
    setupGlobalErrorHandling() {
        window.addEventListener('error', (event) => {
            const error = {
                message: event.message,
                filename: event.filename,
                line: event.lineno,
                column: event.colno,
                stack: event.error?.stack,
                timestamp: new Date().toISOString(),
                type: 'javascript'
            };
            
            this.handleError(error);
        });
    }

    /**
     * Setup unhandled promise rejection handling
     */
    setupUnhandledRejectionHandling() {
        window.addEventListener('unhandledrejection', (event) => {
            const error = {
                message: event.reason?.message || 'Unhandled promise rejection',
                stack: event.reason?.stack,
                timestamp: new Date().toISOString(),
                type: 'promise'
            };
            
            this.handleError(error);
            event.preventDefault(); // Prevent console logging
        });
    }

    /**
     * Handle an error with logging and user notification
     */
    async handleError(error, context = {}) {
        try {
            // Store error locally
            this.errors.unshift({ ...error, context });
            if (this.errors.length > this.maxErrors) {
                this.errors = this.errors.slice(0, this.maxErrors);
            }

            // Report to main process using correct API with safety checks
            let result = null;
            try {
                if (window.gaugeForgeAPI?.errorHandler?.reportError) {
                    result = await window.gaugeForgeAPI.errorHandler.reportError(error);
                } else if (window.electronAPI?.errorHandler?.reportError) {
                    result = await window.electronAPI.errorHandler.reportError(error);
                } else {
                    console.warn('Error reporting API not available, logging locally');
                    result = { 
                        success: false, 
                        error: 'No error reporting API available',
                        userMessage: 'Application error logged locally'
                    };
                }
            } catch (apiError) {
                console.error('Failed to call error reporting API:', apiError);
                result = { 
                    success: false, 
                    error: `API call failed: ${apiError.message}`,
                    userMessage: 'Error reporting temporarily unavailable'
                };
            }
            
            if (result.success) {
                // Show user-friendly message if available
                if (result.userMessage && result.userMessage !== error.message) {
                    this.showUserNotification(result.userMessage, 'error');
                }

                // Handle recovery suggestions
                if (result.recovery && result.recovery.success) {
                    this.handleRecovery(result.recovery);
                }

                return result;
            } else {
                console.error('Failed to report error to main process:', result.error);
                this.showUserNotification('An error occurred', 'error');
            }
        } catch (reportingError) {
            console.error('Error while handling error:', reportingError);
            this.showUserNotification('Multiple errors occurred', 'error');
        }

        return null;
    }

    /**
     * Report a custom error
     */
    async reportError(message, code = 'CLIENT_ERROR', details = {}) {
        const error = {
            message,
            code,
            details,
            stack: new Error().stack,
            timestamp: new Date().toISOString(),
            type: 'custom'
        };

        return await this.handleError(error);
    }

    /**
     * Handle recovery suggestions from main process
     */
    handleRecovery(recovery) {
        if (!recovery.result) return;

        const { action, message, suggestions, troubleshooting } = recovery.result;

        switch (action) {
            case 'suggest_platform_change':
                this.showPlatformSuggestion(message, suggestions);
                break;
                
            case 'connection_troubleshooting':
                this.showTroubleshootingSteps(message, troubleshooting);
                break;
                
            case 'scan_i2c_bus':
                this.suggestI2CScan(message);
                break;
                
            case 'load_backup':
                this.suggestBackupLoad(message);
                break;
        }
    }

    /**
     * Show platform change suggestion
     */
    showPlatformSuggestion(message, suggestions) {
        const notification = this.createNotificationElement('warning');
        notification.innerHTML = `
            <div class="notification-content">
                <strong>Platform Compatibility Issue</strong>
                <p>${message}</p>
                <p>Suggested platforms: ${suggestions.join(', ')}</p>
                <div class="notification-actions">
                    <button class="btn btn-sm btn-primary" onclick="this.switchToPlatformTab()">
                        Go to Platform Settings
                    </button>
                </div>
            </div>
        `;
        this.showNotification(notification);
    }

    /**
     * Show troubleshooting steps
     */
    showTroubleshootingSteps(message, steps) {
        const notification = this.createNotificationElement('info');
        const stepsList = steps.map(step => `<li>${step}</li>`).join('');
        
        notification.innerHTML = `
            <div class="notification-content">
                <strong>Connection Troubleshooting</strong>
                <p>${message}</p>
                <p>Try these steps:</p>
                <ul>${stepsList}</ul>
            </div>
        `;
        this.showNotification(notification);
    }

    /**
     * Suggest I2C bus scan
     */
    suggestI2CScan(message) {
        const notification = this.createNotificationElement('info');
        notification.innerHTML = `
            <div class="notification-content">
                <strong>I2C Issue Detected</strong>
                <p>${message}</p>
                <div class="notification-actions">
                    <button class="btn btn-sm btn-primary" onclick="this.performI2CScan()">
                        Scan I2C Bus
                    </button>
                </div>
            </div>
        `;
        this.showNotification(notification);
    }

    /**
     * Suggest backup configuration load
     */
    suggestBackupLoad(message) {
        const notification = this.createNotificationElement('warning');
        notification.innerHTML = `
            <div class="notification-content">
                <strong>Configuration Issue</strong>
                <p>${message}</p>
                <div class="notification-actions">
                    <button class="btn btn-sm btn-secondary" onclick="this.loadBackupConfig()">
                        Load Backup Configuration
                    </button>
                </div>
            </div>
        `;
        this.showNotification(notification);
    }

    /**
     * Switch to platform management tab
     */
    switchToPlatformTab() {
        const platformTab = document.querySelector('[data-section="platform"]');
        if (platformTab) {
            platformTab.click();
        }
    }

    /**
     * Perform I2C bus scan
     */
    async performI2CScan() {
        if (window.i2cInterface) {
            await window.i2cInterface.scanI2CBus();
        }
    }

    /**
     * Load backup configuration
     */
    async loadBackupConfig() {
        // This would trigger loading of a backup configuration
        if (window.configManager) {
            // Implementation would depend on backup system
            this.showUserNotification('Backup configuration loading not yet implemented', 'info');
        }
    }

    /**
     * Create notification element
     */
    createNotificationElement(type) {
        const notification = document.createElement('div');
        notification.className = `error-notification ${type}`;
        return notification;
    }

    /**
     * Show notification in the UI
     */
    showNotification(element) {
        // Try to use existing notification system
        if (this.showUserNotification) {
            // Extract text content for simple notification
            const text = element.textContent || element.innerHTML;
            this.showUserNotification(text, 'info');
            return;
        }

        // Fallback: append to body
        element.style.cssText = `
            position: fixed;
            top: 20px;
            right: 20px;
            background: var(--secondary-bg-color);
            border: 2px solid var(--warning-color);
            border-radius: 8px;
            padding: 15px;
            max-width: 400px;
            z-index: 10000;
            box-shadow: 0 4px 12px rgba(0, 0, 0, 0.3);
        `;

        document.body.appendChild(element);

        // Auto-remove after 10 seconds
        setTimeout(() => {
            if (element.parentNode) {
                element.parentNode.removeChild(element);
            }
        }, 10000);
    }

    /**
     * Show simple user notification
     */
    showUserNotification(message, type = 'info') {
        // Try to use global notification system
        if (window.showNotification) {
            window.showNotification(message, type);
            return;
        }

        // Fallback to status message
        const statusElement = document.getElementById('status-message');
        if (statusElement) {
            statusElement.textContent = message;
            statusElement.className = `status-${type}`;
            return;
        }

        // Ultimate fallback
        console.log(`${type.toUpperCase()}: ${message}`);
    }

    /**
     * Get local error history
     */
    getErrors() {
        return [...this.errors];
    }

    /**
     * Clear local error history
     */
    clearErrors() {
        this.errors = [];
    }

    /**
     * Get error statistics
     */
    getErrorStats() {
        const stats = {
            total: this.errors.length,
            javascript: 0,
            promise: 0,
            custom: 0,
            recent: 0 // last hour
        };

        const oneHourAgo = new Date(Date.now() - 60 * 60 * 1000);

        this.errors.forEach(error => {
            stats[error.type] = (stats[error.type] || 0) + 1;
            
            if (new Date(error.timestamp) > oneHourAgo) {
                stats.recent++;
            }
        });

        return stats;
    }

    /**
     * Test error handling system
     */
    async testErrorHandling(errorType = 'configuration') {
        try {
            const result = await window.electronAPI.errorHandler.testErrorHandling(errorType);
            if (result.success) {
                this.showUserNotification('Error handling test completed successfully', 'success');
                console.log('Error handling test result:', result);
            } else {
                this.showUserNotification('Error handling test failed', 'error');
            }
            return result;
        } catch (error) {
            this.showUserNotification('Failed to run error handling test', 'error');
            console.error('Test error handling failed:', error);
        }
    }
}

// Initialize client error handler
let clientErrorHandler = null;

function getClientErrorHandler() {
    if (!clientErrorHandler) {
        clientErrorHandler = new ClientErrorHandler();
    }
    return clientErrorHandler;
}

// Auto-initialize when DOM is ready
if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', () => {
        window.clientErrorHandler = getClientErrorHandler();
    });
} else {
    // DOM already loaded
    window.clientErrorHandler = getClientErrorHandler();
}

// Make available globally
window.getClientErrorHandler = getClientErrorHandler;