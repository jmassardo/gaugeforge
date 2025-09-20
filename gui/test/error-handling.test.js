/**
 * @fileoverview Comprehensive tests for GaugeForge error handling system
 * Tests error classes, logging, recovery mechanisms, and user feedback
 */

const { 
    GaugeForgeError, 
    ConfigurationError, 
    PlatformError, 
    HardwareError, 
    OBDError, 
    I2CError,
    ErrorLogger,
    ErrorHandler
} = require('../error-handling');

// Mock filesystem operations
jest.mock('fs', () => ({
    promises: {
        writeFile: jest.fn(),
        readFile: jest.fn(),
        mkdir: jest.fn(),
        access: jest.fn(),
        stat: jest.fn()
    }
}));

describe('Error Handling System', () => {
    
    describe('GaugeForgeError', () => {
        test('should create basic error with defaults', () => {
            const error = new GaugeForgeError('Test message');
            
            expect(error.message).toBe('Test message');
            expect(error.name).toBe('GaugeForgeError');
            expect(error.code).toBe('UNKNOWN_ERROR');
            expect(error.severity).toBe('error');
            expect(error.timestamp).toBeDefined();
            expect(error.details).toEqual({});
        });

        test('should create error with custom properties', () => {
            const details = { context: 'test', value: 42 };
            const error = new GaugeForgeError(
                'Custom error',
                'CUSTOM_CODE',
                details
            );
            
            expect(error.code).toBe('CUSTOM_CODE');
            expect(error.details).toEqual(details);
        });

        test('should serialize to JSON correctly', () => {
            const error = new GaugeForgeError('Test', 'CODE', { key: 'value' });
            const json = error.toJSON();
            
            expect(json.name).toBe('GaugeForgeError');
            expect(json.message).toBe('Test');
            expect(json.code).toBe('CODE');
            expect(json.details).toEqual({ key: 'value' });
            expect(json.timestamp).toBeDefined();
            expect(json.stack).toBeDefined();
        });

        test('should provide user-friendly messages', () => {
            const error = new GaugeForgeError('Technical error', 'CODE', {
                userMessage: 'User-friendly message'
            });
            
            expect(error.getUserMessage()).toBe('User-friendly message');
        });

        test('should fall back to technical message when no user message', () => {
            const error = new GaugeForgeError('Technical error');
            expect(error.getUserMessage()).toBe('Technical error');
        });
    });

    describe('Specialized Error Classes', () => {
        test('ConfigurationError should have correct defaults', () => {
            const error = new ConfigurationError('Config issue');
            
            expect(error.name).toBe('ConfigurationError');
            expect(error.code).toBe('CONFIG_ERROR');
            expect(error.severity).toBe('error');
        });

        test('PlatformError should have correct defaults', () => {
            const error = new PlatformError('Platform issue');
            
            expect(error.name).toBe('PlatformError');
            expect(error.code).toBe('PLATFORM_ERROR');
            expect(error.severity).toBe('error');
        });

        test('HardwareError should have correct defaults', () => {
            const error = new HardwareError('Hardware issue');
            
            expect(error.name).toBe('HardwareError');
            expect(error.code).toBe('HARDWARE_ERROR');
            expect(error.severity).toBe('error');
        });

        test('OBDError should have warning severity', () => {
            const error = new OBDError('OBD issue');
            
            expect(error.name).toBe('OBDError');
            expect(error.code).toBe('OBD_ERROR');
            expect(error.severity).toBe('warning');
        });

        test('I2CError should have correct defaults', () => {
            const error = new I2CError('I2C issue');
            
            expect(error.name).toBe('I2CError');
            expect(error.code).toBe('I2C_ERROR');
            expect(error.severity).toBe('error');
        });
    });

    describe('ErrorLogger', () => {
        let logger;
        const mockFs = require('fs').promises;

        beforeEach(() => {
            logger = new ErrorLogger();
            jest.clearAllMocks();
            mockFs.writeFile.mockResolvedValue(undefined);
            mockFs.readFile.mockResolvedValue('[]');
            mockFs.mkdir.mockResolvedValue(undefined);
            mockFs.access.mockResolvedValue(undefined);
        });

        test('should initialize with default configuration', () => {
            expect(logger.level).toBe('info');
            expect(logger.maxLogs).toBe(1000);
            expect(logger.logs).toEqual([]);
        });

        test('should log messages with correct format', () => {
            const message = 'Test message';
            const details = { key: 'value' };
            
            logger.log('info', message, details);
            
            expect(logger.logs).toHaveLength(1);
            expect(logger.logs[0].level).toBe('info');
            expect(logger.logs[0].message).toBe(message);
            expect(logger.logs[0].details).toEqual(details);
            expect(logger.logs[0].timestamp).toBeDefined();
        });

        test('should respect log level filtering', () => {
            logger.setLevel('warning');
            
            logger.debug('Debug message');
            logger.info('Info message');
            logger.warning('Warning message');
            logger.error('Error message');
            
            expect(logger.logs).toHaveLength(2);
            expect(logger.logs.map(l => l.level)).toEqual(['warning', 'error']);
        });

        test('should enforce maximum log limit', () => {
            logger.maxLogs = 3;
            
            logger.info('Message 1');
            logger.info('Message 2');
            logger.info('Message 3');
            logger.info('Message 4');
            
            expect(logger.logs).toHaveLength(3);
            expect(logger.logs[0].message).toBe('Message 2');
            expect(logger.logs[2].message).toBe('Message 4');
        });

        test('should emit log events', () => {
            const logSpy = jest.fn();
            logger.on('log', logSpy);
            
            logger.info('Test message');
            
            expect(logSpy).toHaveBeenCalledWith(
                expect.objectContaining({
                    level: 'info',
                    message: 'Test message'
                })
            );
        });

        test('should clear logs', () => {
            logger.info('Test 1');
            logger.info('Test 2');
            
            logger.clear();
            
            expect(logger.logs).toHaveLength(0);
        });

        test('should get logs with filtering options', () => {
            logger.error('Error 1');
            logger.warning('Warning 1');
            logger.info('Info 1');
            logger.error('Error 2');
            
            const errors = logger.getLogs({ level: 'error' });
            expect(errors).toHaveLength(2);
            expect(errors.every(log => log.level === 'error')).toBe(true);
        });

        test('should limit returned logs', () => {
            for (let i = 0; i < 10; i++) {
                logger.info(`Message ${i}`);
            }
            
            const limited = logger.getLogs({ count: 5 });
            expect(limited).toHaveLength(5);
        });

        test('should handle file operations gracefully', async () => {
            mockFs.writeFile.mockRejectedValue(new Error('Write failed'));
            
            await expect(logger.saveToFile()).rejects.toThrow('Write failed');
        });
    });

    describe('ErrorHandler', () => {
        let handler;
        let mockLogger;

        beforeEach(() => {
            mockLogger = new ErrorLogger();
            handler = new ErrorHandler(mockLogger);
            jest.spyOn(mockLogger, 'error').mockImplementation();
            jest.spyOn(mockLogger, 'warning').mockImplementation();
            jest.spyOn(mockLogger, 'info').mockImplementation();
        });

        test('should handle GaugeForge errors with context', () => {
            const error = new ConfigurationError('Config failed', 'INVALID_CONFIG', {
                filename: 'test.yaml'
            });
            
            const result = handler.handleError(error, 'config-loading');
            
            expect(result.success).toBe(false);
            expect(result.error).toBe(error);
            expect(result.context).toBe('config-loading');
            expect(result.userMessage).toBeDefined();
            expect(mockLogger.error).toHaveBeenCalled();
        });

        test('should handle generic JavaScript errors', () => {
            const error = new Error('Generic error');
            
            const result = handler.handleError(error, 'some-operation');
            
            expect(result.success).toBe(false);
            expect(result.error).toBeInstanceOf(GaugeForgeError);
            expect(mockLogger.error).toHaveBeenCalled();
        });

        test('should provide recovery suggestions', () => {
            const error = new ConfigurationError('Invalid pin assignment');
            
            const result = handler.handleError(error);
            
            expect(result.suggestions).toBeDefined();
            expect(Array.isArray(result.suggestions)).toBe(true);
        });

        test('should attempt automatic recovery for recoverable errors', async () => {
            const error = new ConfigurationError('Config file not found', 'CONFIG_NOT_FOUND');
            
            const result = await handler.handleErrorWithRecovery(error, 'config-loading');
            
            // Should attempt to create default config
            expect(result.recovered).toBeDefined();
        });

        test('should format user-friendly error messages', () => {
            const error = new HardwareError('Serial port not available', 'PORT_UNAVAILABLE', {
                port: '/dev/ttyUSB0'
            });
            
            const result = handler.handleError(error);
            
            expect(result.userMessage).toContain('hardware');
            expect(result.userMessage).not.toContain('Serial port not available');
        });

        test('should emit error events', () => {
            const errorSpy = jest.fn();
            handler.on('error', errorSpy);
            
            const error = new GaugeForgeError('Test error');
            handler.handleError(error);
            
            expect(errorSpy).toHaveBeenCalledWith(
                expect.objectContaining({
                    error,
                    context: undefined
                })
            );
        });

        test('should track error statistics', () => {
            handler.handleError(new ConfigurationError('Config 1'));
            handler.handleError(new ConfigurationError('Config 2'));
            handler.handleError(new PlatformError('Platform 1'));
            
            const stats = handler.getErrorStats();
            
            expect(stats.total).toBe(3);
            expect(stats.byType.ConfigurationError).toBe(2);
            expect(stats.byType.PlatformError).toBe(1);
        });
    });

    describe('Integration Tests', () => {
        test('should handle complete error flow', () => {
            const logger = new ErrorLogger();
            const handler = new ErrorHandler(logger);
            
            // Suppress error events during testing
            const originalEmit = handler.emit;
            handler.emit = jest.fn();
            
            const error = new I2CError('Expander communication failed', 'I2C_COMM_FAILED', {
                address: '0x20',
                operation: 'read'
            });
            
            const result = handler.handleError(error, 'i2c-expansion');
            
            expect(result.success).toBe(false);
            expect(result.error).toBe(error);
            expect(logger.logs).toHaveLength(1);
            expect(logger.logs[0].level).toBe('error');
            
            // Restore original emit
            handler.emit = originalEmit;
        });

        test('should support error chaining', () => {
            const rootCause = new Error('Network timeout');
            const configError = new ConfigurationError(
                'Failed to load remote config',
                'REMOTE_CONFIG_FAILED',
                { url: 'https://example.com/config.yaml' },
                rootCause
            );
            
            expect(configError.cause).toBe(rootCause);
            expect(configError.toJSON().cause).toBe('Network timeout');
        });
    });
});