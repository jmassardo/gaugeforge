const {
    GaugeForgeError,
    ConfigurationError,
    PlatformError,
    ErrorLogger,
    getGlobalErrorHandler,
    getGlobalLogger
} = require('../error-handling');

describe('Error Handling System', () => {
    describe('GaugeForgeError', () => {
        test('should create basic error with message', () => {
            const error = new GaugeForgeError('Test error message');
            
            expect(error.message).toBe('Test error message');
            expect(error.code).toBe('GAUGEFORGE_ERROR');
            expect(error.severity).toBe('error');
            expect(error.timestamp).toBeDefined();
        });

        test('should create error with custom options', () => {
            const error = new GaugeForgeError('Custom error', {
                code: 'CUSTOM_ERROR',
                severity: 'warning',
                details: { customData: 'test' }
            });

            expect(error.message).toBe('Custom error');
            expect(error.code).toBe('CUSTOM_ERROR');
            expect(error.severity).toBe('warning');
            expect(error.details).toEqual({ customData: 'test' });
        });

        test('should convert to JSON format', () => {
            const error = new GaugeForgeError('JSON test', {
                code: 'JSON_TEST',
                details: { data: 'value' }
            });

            const json = error.toJSON();

            expect(json).toHaveProperty('name', 'GaugeForgeError');
            expect(json).toHaveProperty('message', 'JSON test');
            expect(json).toHaveProperty('code', 'JSON_TEST');
            expect(json).toHaveProperty('severity', 'error');
            expect(json).toHaveProperty('timestamp');
            expect(json).toHaveProperty('details', { data: 'value' });
            expect(json).toHaveProperty('stack');
        });
    });

    describe('ConfigurationError', () => {
        test('should create configuration error with defaults', () => {
            const error = new ConfigurationError('Config error');

            expect(error.message).toBe('Config error');
            expect(error.code).toBe('CONFIG_ERROR');
            expect(error.category).toBe('configuration');
        });

        test('should create configuration error with custom options', () => {
            const error = new ConfigurationError('Invalid YAML', {
                code: 'YAML_PARSE_ERROR',
                details: { file: 'config.yaml', line: 15 }
            });

            expect(error.code).toBe('YAML_PARSE_ERROR');
            expect(error.details).toEqual({ file: 'config.yaml', line: 15 });
        });
    });

    describe('PlatformError', () => {
        test('should create platform error with defaults', () => {
            const error = new PlatformError('Platform specific error');

            expect(error.message).toBe('Platform specific error');
            expect(error.code).toBe('PLATFORM_ERROR');
            expect(error.category).toBe('platform');
        });

        test('should create platform error with platform info', () => {
            const error = new PlatformError('Electron version issue', {
                code: 'ELECTRON_VERSION',
                details: { platform: 'darwin', electronVersion: '28.0.0' }
            });

            expect(error.details.platform).toBe('darwin');
            expect(error.details.electronVersion).toBe('28.0.0');
        });
    });

    describe('ErrorLogger', () => {
        let logger;

        beforeEach(() => {
            logger = new ErrorLogger({
                maxLogs: 100,
                consoleOutput: false  // Disable for tests
            });
        });

        describe('Basic Logging', () => {
            test('should log message with default level', () => {
                const entry = logger.log('info', 'Test message');

                expect(entry.level).toBe('info');
                expect(entry.message).toBe('Test message');
                expect(entry.timestamp).toBeDefined();
                expect(entry.id).toBeDefined();
            });

            test('should log message with details', () => {
                const details = { key: 'value', number: 42 };
                const entry = logger.log('debug', 'Debug message', details);

                expect(entry.details).toEqual(details);
            });

            test('should store logs in memory', () => {
                logger.log('info', 'First message');
                logger.log('warning', 'Second message');

                const logs = logger.getLogs();
                expect(logs).toHaveLength(2);
                expect(logs[0].message).toBe('Second message'); // Most recent first
                expect(logs[1].message).toBe('First message');
            });
        });

        describe('Log Rotation', () => {
            test('should limit logs to maxLogs', () => {
                const smallLogger = new ErrorLogger({ maxLogs: 3, consoleOutput: false });

                smallLogger.log('info', 'Message 1');
                smallLogger.log('info', 'Message 2');
                smallLogger.log('info', 'Message 3');
                smallLogger.log('info', 'Message 4');

                const logs = smallLogger.getLogs();
                expect(logs).toHaveLength(3);
                expect(logs[0].message).toBe('Message 4');
                expect(logs[1].message).toBe('Message 3');
                expect(logs[2].message).toBe('Message 2');
            });
        });

        describe('Error Logging', () => {
            test('should log standard Error objects', () => {
                const error = new Error('Standard error message');
                const entry = logger.logError(error);

                expect(entry.level).toBe('error');
                expect(entry.message).toBe('Standard error message');
                expect(entry.details.errorDetails.name).toBe('Error');
                expect(entry.details.errorDetails.stack).toBeDefined();
            });

            test('should log GaugeForgeError objects', () => {
                const error = new GaugeForgeError('Custom error', {
                    code: 'CUSTOM_ERROR',
                    details: { custom: 'data' }
                });
                
                const entry = logger.logError(error);

                expect(entry.level).toBe('error');
                expect(entry.details.errorDetails.code).toBe('CUSTOM_ERROR');
                expect(entry.details.errorDetails.details).toEqual({ custom: 'data' });
            });

            test('should include context in error logging', () => {
                const error = new Error('Test error');
                const context = { operation: 'test', file: 'test.js' };
                
                const entry = logger.logError(error, context);

                expect(entry.details.context).toEqual(context);
            });
        });

        describe('Convenience Methods', () => {
            test('should log warning messages', () => {
                const entry = logger.logWarning('Warning message', { type: 'config' });

                expect(entry.level).toBe('warning');
                expect(entry.message).toBe('Warning message');
                expect(entry.details).toEqual({ type: 'config' });
            });

            test('should log info messages', () => {
                const entry = logger.logInfo('Info message', { startup: true });

                expect(entry.level).toBe('info');
                expect(entry.message).toBe('Info message');
                expect(entry.details).toEqual({ startup: true });
            });
        });

        describe('Log Retrieval', () => {
            beforeEach(() => {
                logger.log('error', 'Error message');
                logger.log('warning', 'Warning message'); 
                logger.log('info', 'Info message');
                logger.log('debug', 'Debug message');
            });

            test('should get all logs', () => {
                const logs = logger.getLogs();
                expect(logs).toHaveLength(4);
            });

            test('should filter logs by level', () => {
                const errorLogs = logger.getLogs('error');
                expect(errorLogs).toHaveLength(1);
                expect(errorLogs[0].level).toBe('error');

                const warningLogs = logger.getLogs('warning');
                expect(warningLogs).toHaveLength(1);
                expect(warningLogs[0].level).toBe('warning');
            });

            test('should limit number of returned logs', () => {
                const limitedLogs = logger.getLogs(null, 2);
                expect(limitedLogs).toHaveLength(2);
                expect(limitedLogs[0].message).toBe('Debug message'); // Most recent first
            });

            test('should combine level filter and limit', () => {
                logger.log('error', 'Second error');
                logger.log('error', 'Third error');
                
                const limitedErrorLogs = logger.getLogs('error', 2);
                expect(limitedErrorLogs).toHaveLength(2);
                expect(limitedErrorLogs[0].message).toBe('Third error');
                expect(limitedErrorLogs[1].message).toBe('Second error');
            });
        });

        describe('Clear Logs', () => {
            test('should clear all logs', () => {
                logger.log('info', 'Test message');
                expect(logger.getLogs()).toHaveLength(1);

                logger.clearLogs();
                expect(logger.getLogs()).toHaveLength(0);
            });
        });
    });

    describe('Global Instances', () => {
        test('should provide global error handler', () => {
            const handler1 = getGlobalErrorHandler();
            const handler2 = getGlobalErrorHandler();

            expect(handler1).toBeDefined();
            expect(handler1).toBe(handler2); // Should be singleton
        });

        test('should provide global logger', () => {
            const logger1 = getGlobalLogger();
            const logger2 = getGlobalLogger();

            expect(logger1).toBeDefined();
            expect(logger1).toBe(logger2); // Should be singleton
            expect(logger1).toBeInstanceOf(ErrorLogger);
        });

        test('should use global logger for logging', () => {
            const logger = getGlobalLogger();
            
            // Clear any existing logs
            logger.clearLogs();
            
            logger.logInfo('Global logger test');
            
            const logs = logger.getLogs();
            expect(logs).toHaveLength(1);
            expect(logs[0].message).toBe('Global logger test');
        });
    });

    describe('Error Event Emission', () => {
        test('should emit log events when logging', (done) => {
            const logger = new ErrorLogger({ consoleOutput: false });
            
            logger.on('log', (logEntry) => {
                expect(logEntry.level).toBe('info');
                expect(logEntry.message).toBe('Event test message');
                expect(logEntry.details).toEqual({ test: 'data' });
                done();
            });

            logger.log('info', 'Event test message', { test: 'data' });
        });
    });

    describe('Integration Scenarios', () => {
        test('should handle complex error logging workflow', () => {
            const logger = new ErrorLogger({ consoleOutput: false });
            
            // Simulate application workflow
            logger.logInfo('Application starting', { version: '1.0.0' });
            
            try {
                throw new ConfigurationError('Invalid gauge config', {
                    code: 'INVALID_GAUGE',
                    details: { gauge: 'rpm', pin: 'invalid' }
                });
            } catch (error) {
                logger.logError(error, { operation: 'loadConfig' });
            }
            
            logger.logWarning('Using default configuration', { fallback: true });
            logger.logInfo('Application ready', { gauges: 3 });
            
            const logs = logger.getLogs();
            expect(logs).toHaveLength(4);
            
            const errorLog = logs.find(log => log.level === 'error');
            expect(errorLog.details.errorDetails.code).toBe('INVALID_GAUGE');
            expect(errorLog.details.context.operation).toBe('loadConfig');
        });
    });
});