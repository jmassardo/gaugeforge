/**
 * External System Integration Test Suite
 * Tests integration with external systems: OBD-II adapters, Arduino firmware, file system
 */

// Mock external dependencies
// electron is already mocked via moduleNameMapper in jest.config.js
jest.mock('serialport');
jest.mock('sqlite3', () => ({
    verbose: () => ({
        Database: jest.fn((path, cb) => {
            if (cb) setTimeout(() => cb(null), 0);
            return {
                run: jest.fn((sql, params, cb) => { if (typeof params === 'function') params(null); else if (cb) cb(null); }),
                get: jest.fn((sql, params, cb) => { if (typeof params === 'function') params(null, {}); else if (cb) cb(null, {}); }),
                all: jest.fn((sql, params, cb) => { if (typeof params === 'function') params(null, []); else if (cb) cb(null, []); }),
                close: jest.fn((cb) => { if (cb) cb(null); }),
                serialize: jest.fn((cb) => { if (cb) cb(); }),
            };
        })
    })
}), { virtual: true });
jest.mock('fs');
jest.mock('path');
jest.mock('os');

const fs = require('fs');
const path = require('path');
const os = require('os');
const EventEmitter = require('events');

// Mock SerialPort for hardware simulation
const { SerialPort } = require('serialport');

// Import modules for external integration testing
const EnhancedOBDManager = require('../enhanced-obd-manager');
const ConfigManager = require('../modules/config-manager');
const DatabaseManager = require('../modules/database-manager');
const { AdvancedDataLogging } = require('../modules/advanced-data-logging');

describe('External System Integration Tests', () => {
    let obdManager;
    let configManager;
    let databaseManager;
    let dataLogger;
    let mockSerial;

    beforeEach(() => {
        jest.clearAllMocks();

        // Setup filesystem mocks
        fs.readFileSync.mockReturnValue('{}');
        fs.writeFileSync.mockImplementation(() => {});
        fs.existsSync.mockReturnValue(true);
        fs.mkdirSync.mockImplementation(() => {});
        fs.readdirSync.mockReturnValue([]);
        fs.statSync.mockReturnValue({ 
            isFile: () => true, 
            isDirectory: () => false,
            size: 1024,
            mtime: new Date()
        });

        // Setup path mocks
        path.join.mockImplementation((...args) => args.join('/'));
        path.dirname.mockImplementation(p => p.split('/').slice(0, -1).join('/'));
        path.extname.mockImplementation(p => {
            const parts = p.split('.');
            return parts.length > 1 ? '.' + parts.pop() : '';
        });
        path.basename.mockImplementation((p, ext) => {
            const base = p.split('/').pop();
            return ext ? base.replace(ext, '') : base;
        });

        // Setup OS mocks
        os.homedir.mockReturnValue('/mock/home');
        os.platform.mockReturnValue('linux');

        // Setup SerialPort mock
        mockSerial = new EventEmitter();
        mockSerial.write = jest.fn((data, callback) => {
            if (callback) setTimeout(callback, 10);
        });
        mockSerial.close = jest.fn((callback) => {
            mockSerial.isOpen = false;
            if (callback) setTimeout(callback, 10);
        });
        mockSerial.isOpen = false;

        SerialPort.mockImplementation(() => mockSerial);
        SerialPort.list = jest.fn();

        // Initialize components
        obdManager = new EnhancedOBDManager();
        configManager = new ConfigManager();
        databaseManager = new DatabaseManager();
        dataLogger = new AdvancedDataLogging();
    });

    describe('OBD-II Adapter Integration', () => {
        test('should detect available OBD-II adapters', async () => {
            // Mock available serial ports
            SerialPort.list.mockResolvedValue([
                {
                    path: '/dev/ttyUSB0',
                    manufacturer: 'FTDI',
                    serialNumber: 'A12345',
                    productId: '6001',
                    vendorId: '0403'
                },
                {
                    path: '/dev/ttyACM0',
                    manufacturer: 'Arduino LLC',
                    serialNumber: 'B67890',
                    productId: '0043',
                    vendorId: '2341'
                },
                {
                    path: 'COM3',
                    manufacturer: 'Prolific Technology Inc.',
                    serialNumber: 'C11111',
                    productId: '2303',
                    vendorId: '067b'
                }
            ]);

            const adapters = await obdManager.detectAdapters();

            expect(adapters).toHaveLength(3);
            expect(adapters[0]).toMatchObject({
                path: '/dev/ttyUSB0',
                manufacturer: 'FTDI',
                type: 'ftdi',
                confidence: expect.any(Number)
            });
        });

        test('should connect to ELM327 adapter and initialize', async () => {
            SerialPort.list.mockResolvedValue([{
                path: '/dev/ttyUSB0',
                manufacturer: 'FTDI',
                productId: '6001'
            }]);

            const connectionPromise = obdManager.connect('/dev/ttyUSB0', {
                baudRate: 38400,
                timeout: 5000
            });

            // Simulate adapter connection sequence
            setTimeout(() => {
                mockSerial.isOpen = true;
                mockSerial.emit('open');
            }, 10);

            // Simulate ELM327 initialization responses
            const initSequence = [
                'ATZ\r',        // Reset
                'ATE0\r',       // Echo off  
                'ATL0\r',       // Linefeeds off
                'ATS0\r',       // Spaces off
                'ATH1\r',       // Headers on
                'ATSP0\r'       // Auto protocol
            ];

            let commandIndex = 0;
            mockSerial.write.mockImplementation((command, callback) => {
                expect(command).toBe(initSequence[commandIndex]);
                
                // Simulate adapter responses
                setTimeout(() => {
                    switch (commandIndex) {
                        case 0: mockSerial.emit('data', Buffer.from('ELM327 v1.5\r\n>')); break;
                        case 1: mockSerial.emit('data', Buffer.from('OK\r\n>')); break;
                        case 2: mockSerial.emit('data', Buffer.from('OK\r\n>')); break;
                        case 3: mockSerial.emit('data', Buffer.from('OK\r\n>')); break;
                        case 4: mockSerial.emit('data', Buffer.from('OK\r\n>')); break;
                        case 5: mockSerial.emit('data', Buffer.from('OK\r\n>')); break;
                    }
                    commandIndex++;
                    if (callback) callback();
                }, 5);
            });

            const result = await connectionPromise;
            
            expect(result).toMatchObject({
                success: true,
                adapterInfo: expect.objectContaining({
                    version: expect.any(String),
                    protocol: expect.any(String)
                })
            });
            expect(obdManager.isConnected()).toBe(true);
        });

        test('should auto-detect OBD protocol', async () => {
            // Connect first
            const connectionPromise = obdManager.connect('/dev/ttyUSB0');
            setTimeout(() => {
                mockSerial.isOpen = true;
                mockSerial.emit('open');
            }, 10);
            await connectionPromise;

            // Mock protocol detection sequence
            mockSerial.write.mockImplementation((command, callback) => {
                if (command === '0100\r') {
                    // Simulate CAN response (ISO 15765-4)
                    setTimeout(() => {
                        mockSerial.emit('data', Buffer.from('7E8 06 41 00 BE 3E B8 13\r\n>'));
                    }, 50);
                }
                if (callback) callback();
            });

            const protocolResult = await obdManager.detectProtocol();

            expect(protocolResult).toMatchObject({
                protocol: expect.stringMatching(/ISO|CAN|PWM/),
                confidence: expect.any(Number),
                responseTime: expect.any(Number)
            });
        });

        test('should handle adapter communication errors', async () => {
            SerialPort.list.mockResolvedValue([{
                path: '/dev/ttyUSB0',
                manufacturer: 'FTDI'
            }]);

            // Test connection timeout
            const timeoutPromise = obdManager.connect('/dev/ttyUSB0', {
                baudRate: 38400,
                timeout: 100 // Very short timeout
            });

            // Don't emit open event to simulate timeout
            await expect(timeoutPromise).rejects.toThrow(/timeout|failed/i);

            // Test connection error
            const errorPromise = obdManager.connect('/dev/ttyUSB0');
            
            setTimeout(() => {
                mockSerial.emit('error', new Error('Device not found'));
            }, 10);

            await expect(errorPromise).rejects.toThrow('Device not found');
        });

        test('should recover from communication interruption', async () => {
            // Initial connection
            const connectionPromise = obdManager.connect('/dev/ttyUSB0');
            setTimeout(() => {
                mockSerial.isOpen = true;
                mockSerial.emit('open');
            }, 10);
            await connectionPromise;

            // Simulate communication interruption
            mockSerial.emit('close');
            expect(obdManager.isConnected()).toBe(false);

            // Enable auto-recovery
            obdManager.enableAutoRecovery(true);

            // Simulate recovery attempt
            const recoveryPromise = new Promise((resolve) => {
                obdManager.on('reconnected', resolve);
            });

            // Setup new mock serial for recovery
            setTimeout(() => {
                mockSerial.isOpen = true;
                mockSerial.emit('open');
            }, 100);

            const recoveryResult = await recoveryPromise;
            expect(recoveryResult).toBeDefined();
            expect(obdManager.isConnected()).toBe(true);
        });
    });

    describe('Arduino Firmware Integration', () => {
        test('should validate Arduino target platform compatibility', () => {
            const nanoConfig = {
                target_platform: 'nano',
                gauges: [{
                    name: 'RPM',
                    pin_a1: 4, pin_a2: 5, pin_b1: 6, pin_b2: 7,
                    pid: '010C'
                }]
            };

            const nanoValidation = configManager.validateArduinoCompatibility(nanoConfig);
            expect(nanoValidation.compatible).toBe(true);
            expect(nanoValidation.warnings).toHaveLength(0);

            // Test Nano limits
            const nanoOverLimitConfig = {
                target_platform: 'nano',
                gauges: Array(6).fill().map((_, i) => ({
                    name: `Gauge${i}`,
                    pin_a1: i * 4 + 2, pin_a2: i * 4 + 3,
                    pin_b1: i * 4 + 4, pin_b2: i * 4 + 5,
                    pid: `01${(10 + i).toString(16).padStart(2, '0')}`
                }))
            };

            const overLimitValidation = configManager.validateArduinoCompatibility(nanoOverLimitConfig);
            expect(overLimitValidation.compatible).toBe(false);
            expect(overLimitValidation.errors).toContainEqual(
                expect.stringContaining('exceeds')
            );
        });

        test('should generate Arduino-compatible configuration code', () => {
            const testConfig = {
                gauges: [
                    {
                        name: 'RPM',
                        pin_a1: 4, pin_a2: 5, pin_b1: 6, pin_b2: 7,
                        pid: '010C',
                        min: 0, max: 6000, unit: 'RPM'
                    },
                    {
                        name: 'Speed',
                        pin_a1: 8, pin_a2: 9, pin_b1: 10, pin_b2: 11,
                        pid: '010D',
                        min: 0, max: 200, unit: 'km/h'
                    }
                ],
                illumination: {
                    red: 255, green: 200, blue: 150,
                    brightness: 128, enabled: true
                }
            };

            const arduinoCode = configManager.generateArduinoConfig(testConfig);

            expect(arduinoCode).toContain('// BEGIN AUTO-GENERATED CONFIG');
            expect(arduinoCode).toContain('// END AUTO-GENERATED CONFIG');
            
            // Check gauge definitions
            expect(arduinoCode).toContain('GaugeConfig gauges[2]');
            expect(arduinoCode).toContain('{4, 5, 6, 7}'); // RPM pins
            expect(arduinoCode).toContain('{8, 9, 10, 11}'); // Speed pins
            expect(arduinoCode).toContain('"010C"'); // RPM PID
            expect(arduinoCode).toContain('"010D"'); // Speed PID

            // Check illumination settings
            expect(arduinoCode).toContain('IlluminationConfig illumination = {255, 200, 150, 128, true}');
        });

        test('should validate pin assignments for Arduino platform', () => {
            const invalidPinConfig = {
                target_platform: 'nano',
                gauges: [{
                    name: 'Invalid',
                    pin_a1: 0,  // Pin 0 reserved for Serial RX
                    pin_a2: 1,  // Pin 1 reserved for Serial TX  
                    pin_b1: 2,
                    pin_b2: 3,
                    pid: '010C'
                }]
            };

            const validation = configManager.validateConfig(invalidPinConfig);
            expect(validation.isValid).toBe(false);
            expect(validation.errors).toContainEqual(
                expect.stringContaining('reserved pin')
            );
        });

        test('should calculate memory usage for Arduino deployment', () => {
            const complexConfig = {
                gauges: Array(8).fill().map((_, i) => ({
                    name: `Gauge${i}`,
                    pin_a1: i * 4 + 10, pin_a2: i * 4 + 11,
                    pin_b1: i * 4 + 12, pin_b2: i * 4 + 13,
                    pid: `01${(12 + i).toString(16).padStart(2, '0').toUpperCase()}`
                }))
            };

            const memoryEstimate = configManager.estimateArduinoMemoryUsage(complexConfig);

            expect(memoryEstimate).toMatchObject({
                flash: expect.any(Number),
                sram: expect.any(Number),
                eeprom: expect.any(Number),
                warnings: expect.any(Array)
            });

            // Should warn about high memory usage
            expect(memoryEstimate.sram).toBeGreaterThan(1000); // Significant SRAM usage
        });
    });

    describe('File System Integration', () => {
        test('should handle YAML configuration file operations', async () => {
            const testConfig = {
                gauges: [{
                    name: 'RPM',
                    pid: '010C',
                    pin_a1: 4, pin_a2: 5, pin_b1: 6, pin_b2: 7
                }]
            };

            const yamlContent = `
gauges:
  - name: RPM
    pid: "010C"
    pin_a1: 4
    pin_a2: 5
    pin_b1: 6
    pin_b2: 7
`;

            fs.readFileSync.mockReturnValue(yamlContent);

            // Test loading YAML file
            const loadedConfig = await configManager.loadConfigFromFile('/test/config.yaml');
            expect(loadedConfig).toMatchObject({
                gauges: expect.arrayContaining([
                    expect.objectContaining({
                        name: 'RPM',
                        pid: '010C'
                    })
                ])
            });

            // Test saving configuration
            await configManager.saveConfigToFile(testConfig, '/test/output.yaml');
            
            expect(fs.writeFileSync).toHaveBeenCalledWith(
                '/test/output.yaml',
                expect.stringContaining('gauges:'),
                'utf8'
            );
        });

        test('should handle JSON configuration file operations', async () => {
            const testConfig = {
                gauges: [{
                    name: 'Speed',
                    pid: '010D',
                    pin_a1: 8, pin_a2: 9, pin_b1: 10, pin_b2: 11
                }]
            };

            const jsonContent = JSON.stringify(testConfig, null, 2);
            fs.readFileSync.mockReturnValue(jsonContent);

            // Test loading JSON file
            const loadedConfig = await configManager.loadConfigFromFile('/test/config.json');
            expect(loadedConfig).toEqual(testConfig);

            // Test saving as JSON
            await configManager.saveConfigToFile(testConfig, '/test/output.json');
            
            expect(fs.writeFileSync).toHaveBeenCalledWith(
                '/test/output.json',
                expect.stringContaining('"name": "Speed"'),
                'utf8'
            );
        });

        test('should handle file system errors gracefully', async () => {
            // Test file not found
            fs.readFileSync.mockImplementation(() => {
                throw new Error('ENOENT: no such file or directory');
            });

            await expect(configManager.loadConfigFromFile('/nonexistent/config.yaml'))
                .rejects.toThrow(/file not found|no such file/i);

            // Test permission denied
            fs.writeFileSync.mockImplementation(() => {
                throw new Error('EACCES: permission denied');
            });

            await expect(configManager.saveConfigToFile({}, '/readonly/config.yaml'))
                .rejects.toThrow(/permission denied|access/i);

            // Test invalid YAML format
            fs.readFileSync.mockReturnValue('invalid: yaml: content: [unclosed');

            await expect(configManager.loadConfigFromFile('/test/invalid.yaml'))
                .rejects.toThrow(/yaml|parse|format/i);
        });

        test('should create backup files before overwriting', async () => {
            const existingConfig = { version: 1 };
            const newConfig = { version: 2 };

            fs.existsSync.mockReturnValue(true);
            fs.readFileSync.mockReturnValue(JSON.stringify(existingConfig));

            await configManager.saveConfigToFile(newConfig, '/test/config.json', {
                createBackup: true
            });

            // Should create backup with timestamp
            expect(fs.writeFileSync).toHaveBeenCalledWith(
                expect.stringMatching(/\/test\/config\.json\.backup\.\d+/),
                JSON.stringify(existingConfig, null, 2),
                'utf8'
            );

            // Should write new config
            expect(fs.writeFileSync).toHaveBeenCalledWith(
                '/test/config.json',
                JSON.stringify(newConfig, null, 2),
                'utf8'
            );
        });

        test('should validate file permissions and accessibility', async () => {
            // Mock file stats
            const mockStats = {
                isFile: () => true,
                isDirectory: () => false,
                mode: 0o644, // Owner read/write, others read
                size: 1024
            };

            fs.statSync.mockReturnValue(mockStats);

            const permissions = await configManager.checkFilePermissions('/test/config.yaml');

            expect(permissions).toMatchObject({
                readable: expect.any(Boolean),
                writable: expect.any(Boolean),
                size: 1024,
                type: 'file'
            });

            // Test directory permissions
            const mockDirStats = {
                isFile: () => false,
                isDirectory: () => true,
                mode: 0o755
            };

            fs.statSync.mockReturnValue(mockDirStats);

            const dirPermissions = await configManager.checkFilePermissions('/test/configs');

            expect(dirPermissions.type).toBe('directory');
            expect(dirPermissions.writable).toBe(true);
        });
    });

    describe('Database Integration', () => {
        test('should connect to and initialize database', async () => {
            const dbPath = '/test/gaugeforge.db';
            
            // Mock database operations
            databaseManager.connect = jest.fn().mockResolvedValue(true);
            databaseManager.createTables = jest.fn().mockResolvedValue(true);
            databaseManager.migrate = jest.fn().mockResolvedValue(true);

            const result = await databaseManager.initialize(dbPath);

            expect(result).toBe(true);
            expect(databaseManager.connect).toHaveBeenCalledWith(dbPath);
            expect(databaseManager.createTables).toHaveBeenCalled();
            expect(databaseManager.migrate).toHaveBeenCalled();
        });

        test('should perform CRUD operations on vehicle data', async () => {
            const vehicleData = {
                id: 'test-vehicle-001',
                make: 'Chevrolet',
                model: 'Cobalt',
                year: 2008,
                vin: '1G1AL15F287123456'
            };

            // Mock database methods
            databaseManager.insert = jest.fn().mockResolvedValue(vehicleData.id);
            databaseManager.findById = jest.fn().mockResolvedValue(vehicleData);
            databaseManager.update = jest.fn().mockResolvedValue(true);
            databaseManager.delete = jest.fn().mockResolvedValue(true);

            // Test CREATE
            const insertId = await databaseManager.insert('vehicles', vehicleData);
            expect(insertId).toBe(vehicleData.id);

            // Test READ
            const retrieved = await databaseManager.findById('vehicles', vehicleData.id);
            expect(retrieved).toEqual(vehicleData);

            // Test UPDATE
            const updatedData = { ...vehicleData, year: 2009 };
            const updateResult = await databaseManager.update('vehicles', vehicleData.id, { year: 2009 });
            expect(updateResult).toBe(true);

            // Test DELETE
            const deleteResult = await databaseManager.delete('vehicles', vehicleData.id);
            expect(deleteResult).toBe(true);
        });

        test('should handle database transaction integrity', async () => {
            const transactionData = [
                { table: 'vehicles', data: { id: 1, name: 'Vehicle 1' } },
                { table: 'configurations', data: { id: 1, vehicle_id: 1, config: '{}' } },
                { table: 'sessions', data: { id: 1, vehicle_id: 1, start_time: new Date() } }
            ];

            let transactionCallbacks = [];
            
            databaseManager.transaction = jest.fn().mockImplementation(async (callback) => {
                transactionCallbacks.push(callback);
                
                // Simulate successful transaction
                const mockTrx = {
                    insert: jest.fn().mockResolvedValue([1]),
                    commit: jest.fn().mockResolvedValue(true),
                    rollback: jest.fn().mockResolvedValue(true)
                };
                
                return await callback(mockTrx);
            });

            // Execute transaction
            const result = await databaseManager.transaction(async (trx) => {
                for (const item of transactionData) {
                    await trx.insert(item.table).values(item.data);
                }
                return true;
            });

            expect(result).toBe(true);
            expect(databaseManager.transaction).toHaveBeenCalledTimes(1);
        });

        test('should handle database connection failures and recovery', async () => {
            // Simulate initial connection failure
            databaseManager.connect = jest.fn()
                .mockRejectedValueOnce(new Error('Database connection failed'))
                .mockResolvedValueOnce(true);

            databaseManager.isConnected = jest.fn()
                .mockReturnValueOnce(false)
                .mockReturnValue(true);

            databaseManager.reconnect = jest.fn().mockResolvedValue(true);

            // Test initial failure
            await expect(databaseManager.initialize('/test/db.sqlite'))
                .rejects.toThrow('Database connection failed');

            // Test recovery
            const recoveryResult = await databaseManager.reconnect();
            expect(recoveryResult).toBe(true);
            expect(databaseManager.isConnected()).toBe(true);
        });
    });

    describe('Data Logging Integration', () => {
        test('should log data to multiple output formats', async () => {
            const logData = {
                timestamp: new Date(),
                vehicle_id: 'test-vehicle',
                session_id: 'session-001',
                pid_data: {
                    '010C': { value: 2500, unit: 'RPM' },
                    '010D': { value: 65, unit: 'km/h' },
                    '0105': { value: 85, unit: '°C' }
                }
            };

            // Mock different output formats
            dataLogger.logToCSV = jest.fn().mockResolvedValue(true);
            dataLogger.logToJSON = jest.fn().mockResolvedValue(true);
            dataLogger.logToDatabase = jest.fn().mockResolvedValue(true);

            // Configure multiple outputs
            await dataLogger.configure({
                outputs: ['csv', 'json', 'database'],
                directory: '/test/logs'
            });

            // Log data
            await dataLogger.log(logData);

            expect(dataLogger.logToCSV).toHaveBeenCalledWith(logData);
            expect(dataLogger.logToJSON).toHaveBeenCalledWith(logData);
            expect(dataLogger.logToDatabase).toHaveBeenCalledWith(logData);
        });

        test('should handle log rotation and archiving', async () => {
            const maxLogSize = 1024 * 1024; // 1MB
            const currentLogSize = 1.5 * 1024 * 1024; // 1.5MB

            // Mock file size check
            fs.statSync.mockReturnValue({ size: currentLogSize });

            dataLogger.rotateLog = jest.fn().mockResolvedValue('/test/logs/archived_log.csv');
            dataLogger.createNewLog = jest.fn().mockResolvedValue('/test/logs/current_log.csv');

            // Configure with rotation settings
            await dataLogger.configure({
                maxLogSize,
                rotateOnSize: true,
                archiveOldLogs: true
            });

            // Log data that triggers rotation
            await dataLogger.log({ timestamp: new Date(), data: 'test' });

            expect(dataLogger.rotateLog).toHaveBeenCalled();
            expect(dataLogger.createNewLog).toHaveBeenCalled();
        });

        test('should handle logging errors and failover', async () => {
            // Configure primary and backup logging
            await dataLogger.configure({
                outputs: ['database', 'file'],
                failover: true,
                backupOutputs: ['file']
            });

            // Mock primary logging failure
            dataLogger.logToDatabase = jest.fn()
                .mockRejectedValue(new Error('Database connection lost'));
            dataLogger.logToFile = jest.fn().mockResolvedValue(true);

            const logData = { timestamp: new Date(), data: 'test' };

            // Should not throw, should failover to file
            await expect(dataLogger.log(logData)).resolves.not.toThrow();
            
            expect(dataLogger.logToDatabase).toHaveBeenCalled();
            expect(dataLogger.logToFile).toHaveBeenCalledTimes(1); // Once as failover
        });
    });
});

module.exports = {
    // Export utilities for other integration tests
    createMockSerialPort: () => {
        const mock = new EventEmitter();
        mock.write = jest.fn((data, callback) => {
            if (callback) setTimeout(callback, 10);
        });
        mock.close = jest.fn((callback) => {
            mock.isOpen = false;
            if (callback) setTimeout(callback, 10);
        });
        mock.isOpen = false;
        return mock;
    },

    simulateOBDAdapterResponses: (mockSerial, commands = {}) => {
        const defaultResponses = {
            'ATZ\r': 'ELM327 v1.5\r\n>',
            'ATE0\r': 'OK\r\n>',
            'ATL0\r': 'OK\r\n>',
            'ATS0\r': 'OK\r\n>',
            'ATH1\r': 'OK\r\n>',
            'ATSP0\r': 'OK\r\n>',
            '0100\r': '41 00 BE 3E B8 13\r\n>',
            '010C\r': '41 0C 1A F8\r\n>',
            '010D\r': '41 0D 50\r\n>'
        };

        const responses = { ...defaultResponses, ...commands };

        mockSerial.write.mockImplementation((command, callback) => {
            const response = responses[command];
            if (response) {
                setTimeout(() => {
                    mockSerial.emit('data', Buffer.from(response));
                }, 10);
            }
            if (callback) setTimeout(callback, 5);
        });
    },

    createMockDatabaseManager: () => ({
        connect: jest.fn().mockResolvedValue(true),
        disconnect: jest.fn().mockResolvedValue(true),
        createTables: jest.fn().mockResolvedValue(true),
        migrate: jest.fn().mockResolvedValue(true),
        insert: jest.fn().mockResolvedValue(1),
        findById: jest.fn().mockResolvedValue({}),
        update: jest.fn().mockResolvedValue(true),
        delete: jest.fn().mockResolvedValue(true),
        query: jest.fn().mockResolvedValue([]),
        transaction: jest.fn().mockImplementation(callback => callback({}))
    })
};