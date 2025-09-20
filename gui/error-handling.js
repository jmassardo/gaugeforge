/**
 * Standardized Error Handling System for GaugeForge
 * Provides consistent error classes, logging, and user feedback mechanisms
 */

const EventEmitter = require('events');

/**
 * Base Error Class for GaugeForge
 */
class GaugeForgeError extends Error {
    constructor(message, code = 'UNKNOWN_ERROR', details = {}) {
        super(message);
        this.name = 'GaugeForgeError';
        this.code = code;
        this.details = details;
        this.timestamp = new Date().toISOString();
        this.severity = 'error';
        
        // Capture stack trace
        if (Error.captureStackTrace) {
            Error.captureStackTrace(this, this.constructor);
        }
    }

    /**
     * Convert error to JSON for logging/transmission
     */
    toJSON() {
        return {
            name: this.name,
            message: this.message,
            code: this.code,
            details: this.details,
            timestamp: this.timestamp,
            severity: this.severity,
            stack: this.stack
        };
    }

    /**
     * Get user-friendly message
     */
    getUserMessage() {
        return this.details.userMessage || this.message;
    }
}

/**
 * Configuration-related errors
 */
class ConfigurationError extends GaugeForgeError {
    constructor(message, code = 'CONFIG_ERROR', details = {}) {
        super(message, code, details);
        this.name = 'ConfigurationError';
        this.severity = 'error';
    }
}

/**
 * Platform-specific errors
 */
class PlatformError extends GaugeForgeError {
    constructor(message, code = 'PLATFORM_ERROR', details = {}) {
        super(message, code, details);
        this.name = 'PlatformError';
        this.severity = 'error';
    }
}

/**
 * Hardware communication errors
 */
class HardwareError extends GaugeForgeError {
    constructor(message, code = 'HARDWARE_ERROR', details = {}) {
        super(message, code, details);
        this.name = 'HardwareError';
        this.severity = 'error';
    }
}

/**
 * OBD/PID related errors
 */
class OBDError extends GaugeForgeError {
    constructor(message, code = 'OBD_ERROR', details = {}) {
        super(message, code, details);
        this.name = 'OBDError';
        this.severity = 'warning';
    }
}

/**
 * I2C Expansion errors
 */
class I2CError extends GaugeForgeError {
    constructor(message, code = 'I2C_ERROR', details = {}) {
        super(message, code, details);
        this.name = 'I2CError';
        this.severity = 'error';
    }
}

/**
 * Validation errors for user input and configuration validation
 * 
 * @class ValidationError
 * @extends GaugeForgeError
 * @example
 * throw new ValidationError('Invalid gauge configuration', 'INVALID_GAUGE_CONFIG', {
 *   field: 'pins',
 *   value: [1, 2, 3], // Invalid - needs 4 pins
 *   expected: '4 pins required for gauge motor'
 * });
 */
class ValidationError extends GaugeForgeError {
    /**
     * Creates a new validation error
     * 
     * @param {string} message - Human-readable validation error message
     * @param {string} [code='VALIDATION_ERROR'] - Machine-readable error code
     * @param {Object} [details={}] - Additional validation context (field, value, expected, etc.)
     */
    constructor(message, code = 'VALIDATION_ERROR', details = {}) {
        super(message, code, details);
        this.name = 'ValidationError';
        this.severity = 'warning';
    }
}

/**
 * Warning class for non-critical issues that don't prevent operation
 * Used for notifications, recommendations, and advisory messages
 * 
 * @class GaugeForgeWarning
 * @extends GaugeForgeError
 * @example
 * const warning = new GaugeForgeWarning('Using serial pins may interfere with debugging', 'SERIAL_PIN_WARNING', {
 *   pins: [0, 1],
 *   suggestion: 'Consider using pins 2-13 instead'
 * });
 */
class GaugeForgeWarning extends GaugeForgeError {
    /**
     * Creates a new warning
     * 
     * @param {string} message - Human-readable warning message
     * @param {string} [code='WARNING'] - Machine-readable warning code
     * @param {Object} [details={}] - Additional warning context
     */
    constructor(message, code = 'WARNING', details = {}) {
        super(message, code, details);
        this.name = 'GaugeForgeWarning';
        this.severity = 'warning';
    }
}

/**
 * Centralized logging system for all application events and errors
 * Provides structured logging with multiple severity levels, automatic log rotation,
 * file persistence, and event emission for real-time log monitoring
 * 
 * @class ErrorLogger
 * @extends EventEmitter
 * @example
 * const logger = new ErrorLogger();
 * logger.setLevel('debug');
 * logger.info('Application started', { version: '1.0.0', platform: 'electron' });
 * logger.error('Configuration failed', { file: 'config.yaml', reason: 'Parse error' });
 */
class ErrorLogger extends EventEmitter {
    /**
     * Creates a new error logger instance
     * Initializes with default configuration and empty log buffer
     */
    constructor() {
        super();
        this.logs = [];
        this.maxLogs = 1000;
        this.logLevel = 'info'; // debug, info, warning, error
    }

    /**
     * Logs an event with specified severity level
     * Automatically manages log rotation and emits events for real-time monitoring
     * 
     * @param {string} level - Log severity level ('debug', 'info', 'warning', 'error')
     * @param {string} message - Human-readable log message
     * @param {Object} [details={}] - Additional context and metadata
     * @fires ErrorLogger#log
     * @example
     * logger.log('error', 'Database connection failed', {
     *   host: 'localhost',
     *   port: 5432,
     *   timeout: 5000,
     *   retryCount: 3
     * });
     */
    log(level, message, details = {}) {
        const logEntry = {
            level,
            message,
            details,
            timestamp: new Date().toISOString(),
            id: this.generateLogId()
        };

        this.logs.unshift(logEntry);
        
        // Rotate logs if over limit
        if (this.logs.length > this.maxLogs) {
            this.logs = this.logs.slice(0, this.maxLogs);
        }

        /**
        /**
         * Log event emitted when new log entry is created
         * 
         * @event ErrorLogger#log
         * @type {Object}
         * @property {string} level - Log level
         * @property {string} message - Log message
         * @property {Object} details - Additional details
         * @property {string} timestamp - ISO timestamp
         * @property {string} id - Unique log entry ID
         */
        this.emit('log', logEntry);
        
        // Rotate logs if over limit
        if (this.logs.length > this.maxLogs) {
            this.logs = this.logs.slice(0, this.maxLogs);
        }

        // Console output for development
        if (this.consoleOutput) {
            const timestamp = new Date().toLocaleTimeString();
            console.log(`[${timestamp}] [${level.toUpperCase()}] ${message}`, details);
        }

        return logEntry;
    }

    /**
     * Logs error objects with additional context and stack traces
     * Automatically extracts error properties and formats stack traces
     * 
     * @param {Error|GaugeForgeError} error - Error object to log
     * @param {Object} [context={}] - Additional context information
     * @example
     * try {
     *   // Some operation
     * } catch (error) {
     *   logger.logError(error, { operation: 'saveConfig', file: 'config.yaml' });
     * }
     */
    logError(error, context = {}) {
        const details = {
            context,
            errorDetails: error instanceof GaugeForgeError ? error.toJSON() : {
                name: error.name,
                message: error.message,
                stack: error.stack
            }
        };

        return this.log('error', error.message, details);
    }

    /**
     * Convenience method for logging warning messages
     * 
     * @param {string} message - Warning message
     * @param {Object} [details={}] - Additional warning context
     * @returns {Object} Created log entry
     * @example
     * logger.logWarning('Configuration file not found, using defaults', {
     *   file: 'config.yaml',
     *   fallback: 'default-config.yaml'
     * });
     */
    logWarning(message, details = {}) {
        return this.log('warning', message, details);
    }

    /**
     * Convenience method for logging informational messages
     * 
     * @param {string} message - Information message
     * @param {Object} [details={}] - Additional context
     * @returns {Object} Created log entry
     * @example
     * logger.logInfo('Application started successfully', {
     *   version: '1.0.0',
     *   startupTime: 1500
     * });
     */
    logInfo(message, details = {}) {
        return this.log('info', message, details);
    }

    /**
     * Convenience method for logging debug messages
     * Only logged when log level is set to 'debug'
     * 
     * @param {string} message - Debug message
     * @param {Object} [details={}] - Debug context and data
     * @returns {Object} Created log entry
     * @example
     * logger.logDebug('Processing gauge configuration', {
     *   gaugeIndex: 2,
     *   pins: [6, 7, 8, 9],
     *   validationState: 'pending'
     * });
     */
    logDebug(message, details = {}) {
        return this.log('debug', message, details);
    }

    /**
     * Outputs log entries to console based on current log level
     * Provides colored output and formatted timestamps
     * 
     * @private
     * @param {Object} logEntry - Log entry to output
     * @param {string} logEntry.level - Log level
     * @param {string} logEntry.message - Log message
     * @param {string} logEntry.timestamp - ISO timestamp
     * @param {Object} logEntry.details - Additional details
     */
    consoleOutput(logEntry) {
        const shouldLog = this.shouldLogLevel(logEntry.level);
        if (!shouldLog) return;

        const timestamp = new Date(logEntry.timestamp).toLocaleTimeString();
        const prefix = `[${timestamp}] [${logEntry.level.toUpperCase()}]`;

        switch (logEntry.level) {
            case 'error':
                console.error(prefix, logEntry.message, logEntry.details);
                break;
            case 'warning':
                console.warn(prefix, logEntry.message, logEntry.details);
                break;
            case 'debug':
                console.debug(prefix, logEntry.message, logEntry.details);
                break;
            default:
                console.log(prefix, logEntry.message, logEntry.details);
        }
    }

    /**
     * Determines if a log level should be output based on current log level setting
     * Uses hierarchical logging levels: debug < info < warning < error
     * 
     * @private
     * @param {string} level - Log level to check ('debug', 'info', 'warning', 'error')
     * @returns {boolean} True if the level should be logged
     * @example
     * // If log level is set to 'warning'
     * logger.shouldLogLevel('debug');   // false
     * logger.shouldLogLevel('info');    // false
     * logger.shouldLogLevel('warning'); // true
     * logger.shouldLogLevel('error');   // true
     */
    shouldLogLevel(level) {
        const levels = ['debug', 'info', 'warning', 'error'];
        const currentIndex = levels.indexOf(this.logLevel);
        const messageIndex = levels.indexOf(level);
        return messageIndex >= currentIndex;
    }

    /**
     * Generates a unique identifier for log entries
     * Combines timestamp and random string for uniqueness
     * 
     * @private
     * @returns {string} Unique log entry ID
     * @example
     * // Returns something like: "l5x2c8k9m3n"
     * const id = logger.generateLogId();
     */
    generateLogId() {
        return Date.now().toString(36) + Math.random().toString(36).substr(2);
    }

    /**
     * Retrieves all log entries with the specified severity level
     * 
     * @param {string} level - Log level to filter by ('debug', 'info', 'warning', 'error')
     * @returns {Array<Object>} Array of log entries matching the level
     * @example
     * const errors = logger.getLogsByLevel('error');
     * const warnings = logger.getLogsByLevel('warning');
     */
    getLogsByLevel(level) {
        return this.logs.filter(log => log.level === level);
    }

    /**
     * Retrieves the most recent log entries up to the specified count
     * Returns logs in chronological order (newest first)
     * 
     * @param {number} [count=100] - Maximum number of logs to retrieve
     * @returns {Array<Object>} Array of recent log entries
     * @example
     * const recentErrors = logger.getRecentLogs(50);
     * const lastTenLogs = logger.getRecentLogs(10);
     */
    getRecentLogs(count = 100) {
        return this.logs.slice(0, count);
    }

    /**
     * Clears all stored log entries and emits a logs-cleared event
     * This operation cannot be undone
     * 
     * @fires ErrorLogger#logs-cleared
     * @example
     * logger.clearLogs(); // All logs are removed
     */
    clearLogs() {
        this.logs = [];
        /**
         * Logs cleared event
         * @event ErrorLogger#logs-cleared
         */
        this.emit('logs-cleared');
    }

    /**
     * Sets the minimum log level that will be processed and stored
     * Levels: 'debug' < 'info' < 'warning' < 'error'
     * 
     * @param {string} level - New log level ('debug', 'info', 'warning', 'error')
     * @example
     * logger.setLogLevel('warning'); // Only warnings and errors will be logged
     * logger.setLogLevel('debug');   // All messages will be logged
     */
    setLogLevel(level) {
        if (['debug', 'info', 'warning', 'error'].includes(level)) {
            this.logLevel = level;
            this.logInfo(`Log level set to: ${level}`);
        }
    }
}

/**
 * Error Handler - Provides error recovery mechanisms, user feedback, and error processing
 * Works in conjunction with ErrorLogger to provide comprehensive error management
 * 
 * @class ErrorHandler
 * @extends EventEmitter
 * @example
 * const logger = new ErrorLogger();
 * const handler = new ErrorHandler(logger);
 * 
 * // Handle an error with automatic recovery
 * const result = handler.handleError(new ConfigurationError('Invalid config'));
 * if (!result.success && result.suggestions) {
 *   // Show recovery suggestions to user
 * }
 */
class ErrorHandler extends EventEmitter {
    /**
     * Creates a new error handler instance
     * 
     * @param {ErrorLogger} logger - Logger instance for error logging
     */
    constructor(logger) {
        super();
        this.logger = logger || new ErrorLogger();
        this.recoveryStrategies = new Map();
        this.setupDefaultRecoveryStrategies();
    }

    /**
     * Handles an error with logging, recovery strategies, and user feedback generation
     * This is the primary method for processing errors throughout the application
     * 
     * @param {Error|GaugeForgeError} error - Error to handle
     * @param {string|Object} [context] - Additional context about where the error occurred
     * @returns {Promise<Object>} Result object with success flag, error details, and recovery info
     * @fires ErrorHandler#error
     * @example
     * const result = await handler.handleError(
     *   new ConfigurationError('Invalid pin assignment'),
     *   'gauge-configuration'
     * );
     * 
     * if (!result.success) {
     *   console.log('User message:', result.userMessage);
     *   console.log('Suggestions:', result.suggestions);
     * }
     */
    async handleError(error, context = {}) {
        // Log the error
        const logEntry = this.logger.logError(error, context);

        // Emit error event
        this.emit('error', { error, context, logEntry });

        // Attempt recovery
        const recoveryResult = await this.attemptRecovery(error, context);

        return {
            error,
            logEntry,
            recovery: recoveryResult,
            userMessage: this.getUserMessage(error)
        };
    }

    /**
     * Attempt error recovery using registered strategies
     */
    async attemptRecovery(error, context) {
        const errorCode = error.code || error.constructor.name;
        const strategy = this.recoveryStrategies.get(errorCode);

        if (strategy) {
            try {
                this.logger.logInfo(`Attempting recovery for error: ${errorCode}`);
                const result = await strategy(error, context);
                this.logger.logInfo(`Recovery successful for error: ${errorCode}`, { result });
                return { success: true, result };
            } catch (recoveryError) {
                this.logger.logError(recoveryError, { originalError: error, context });
                return { success: false, error: recoveryError };
            }
        }

        return { success: false, reason: 'No recovery strategy available' };
    }

    /**
     * Register a recovery strategy for an error code
     */
    registerRecoveryStrategy(errorCode, strategy) {
        this.recoveryStrategies.set(errorCode, strategy);
        this.logger.logDebug(`Recovery strategy registered for: ${errorCode}`);
    }

    /**
     * Get user-friendly message from error
     */
    getUserMessage(error) {
        if (error instanceof GaugeForgeError) {
            return error.getUserMessage();
        }

        // Default user messages for common errors
        const userMessages = {
            'ENOENT': 'File not found. Please check if the file exists.',
            'EACCES': 'Permission denied. Please check file permissions.',
            'ECONNREFUSED': 'Connection refused. Please check if the service is running.',
            'TIMEOUT': 'Operation timed out. Please try again.',
            'INVALID_CONFIG': 'Configuration file is invalid. Please check your settings.',
            'PLATFORM_UNSUPPORTED': 'This platform is not supported. Please select a different platform.'
        };

        return userMessages[error.code] || 'An unexpected error occurred. Please try again.';
    }

    /**
     * Setup default recovery strategies
     */
    setupDefaultRecoveryStrategies() {
        // Configuration error recovery
        this.registerRecoveryStrategy('CONFIG_ERROR', async (error, context) => {
            if (error.code === 'INVALID_CONFIG') {
                // Try to load a backup configuration
                return { action: 'load_backup', message: 'Attempting to load backup configuration' };
            }
            return { action: 'none', message: 'No automatic recovery available' };
        });

        // Platform error recovery
        this.registerRecoveryStrategy('PLATFORM_ERROR', async (error, context) => {
            if (error.code === 'PLATFORM_VALIDATION_FAILED') {
                // Suggest switching to a compatible platform
                return { 
                    action: 'suggest_platform_change', 
                    message: 'Current configuration is incompatible with selected platform',
                    suggestions: ['arduino-mega', 'esp32']
                };
            }
            return { action: 'none' };
        });

        // Hardware error recovery
        this.registerRecoveryStrategy('HARDWARE_ERROR', async (error, context) => {
            if (error.code === 'CONNECTION_FAILED') {
                // Suggest connection troubleshooting
                return {
                    action: 'connection_troubleshooting',
                    message: 'Hardware connection failed',
                    troubleshooting: [
                        'Check cable connections',
                        'Verify device power',
                        'Try a different USB port',
                        'Restart the application'
                    ]
                };
            }
            return { action: 'none' };
        });

        // I2C error recovery
        this.registerRecoveryStrategy('I2C_ERROR', async (error, context) => {
            if (error.code === 'EXPANDER_NOT_FOUND') {
                // Suggest scanning for expanders
                return {
                    action: 'scan_i2c_bus',
                    message: 'I2C expander not found. Scanning for available devices...'
                };
            }
            return { action: 'none' };
        });
    }

    /**
     * Handle async function with error catching
     */
    async safeExecute(asyncFunction, context = {}) {
        try {
            return await asyncFunction();
        } catch (error) {
            const handledError = await this.handleError(error, context);
            throw handledError.error; // Re-throw after handling
        }
    }

    /**
     * Wrap a function with error handling
     */
    wrapWithErrorHandling(func, context = {}) {
        return async (...args) => {
            try {
                return await func(...args);
            } catch (error) {
                const handledError = await this.handleError(error, context);
                
                // If recovery was successful, might want to retry
                if (handledError.recovery.success && handledError.recovery.result.action === 'retry') {
                    return await func(...args);
                }
                
                throw handledError.error;
            }
        };
    }
}

/**
 * Create global error handling instance
 */
let globalErrorHandler = null;
let globalLogger = null;

function getGlobalErrorHandler() {
    if (!globalErrorHandler) {
        globalLogger = new ErrorLogger();
        globalErrorHandler = new ErrorHandler(globalLogger);
    }
    return globalErrorHandler;
}

function getGlobalLogger() {
    if (!globalLogger) {
        getGlobalErrorHandler(); // This will initialize both
    }
    return globalLogger;
}

module.exports = {
    // Error classes
    GaugeForgeError,
    ConfigurationError,
    PlatformError,
    HardwareError,
    OBDError,
    I2CError,
    ValidationError,
    GaugeForgeWarning,
    
    // Handling systems
    ErrorLogger,
    ErrorHandler,
    
    // Global instances
    getGlobalErrorHandler,
    getGlobalLogger
};