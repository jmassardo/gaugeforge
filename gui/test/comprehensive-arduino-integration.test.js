/**
 * Arduino Firmware Communication Integration Tests
 * 
 * Comprehensive testing of communication between the GUI application
 * and Arduino firmware, including OBD-II protocol handling, serial
 * communication, error recovery, and real-time data streaming.
 */

const EventEmitter = require('events');
const { SerialPort } = require('serialport');
const { 
    setupTestEnvironment, 
    teardownTestEnvironment,
    generateTestConfiguration,
    createPerformanceTimer 
} = require('./integration-test-utils');

// Arduino and OBD-related imports
const EnhancedOBDManager = require('../enhanced-obd-manager');
const { PlatformManager } = require('../platform-manager');
const ConfigManager = require('../modules/config-manager');

// Mock SerialPort for testing
jest.mock('serialport', () => ({
    SerialPort: jest.fn(),
    SerialPortMock: jest.fn()
}));

describe('Arduino Firmware Communication Integration Tests', () => {
    let testEnvironment;
    let obdManager;
    let platformManager;
    let configManager;
    let mockSerialPort;

    beforeAll(async () => {
        testEnvironment = await setupTestEnvironment({
            mockServices: true,
            obdManager: false // We'll create our own for testing
        });

        platformManager = new PlatformManager();
        configManager = testEnvironment.services.configManager;

        // Setup mock serial port
        setupMockSerialPort();
        
        obdManager = new EnhancedOBDManager();
    });

    afterAll(async () => {
        if (obdManager && obdManager.connected) {
            await obdManager.disconnect();
        }
        await teardownTestEnvironment(testEnvironment);
    });

    beforeEach(() => {
        jest.clearAllMocks();
        setupMockSerialPort();
    });

    function setupMockSerialPort() {
        mockSerialPort = new EventEmitter();
        mockSerialPort.write = jest.fn();
        mockSerialPort.close = jest.fn();
        mockSerialPort.isOpen = true;
        mockSerialPort.path = '/dev/mock-serial';
        
        // Mock successful responses
        mockSerialPort.write.mockImplementation((data, callback) => {
            setTimeout(() => {
                // Simulate Arduino/ELM327 responses based on commands
                const command = data.toString().trim();
                let response = '';

                switch (command) {
                    case 'ATZ':
                        response = 'ELM327 v1.5\r\r>';
                        break;
                    case 'ATI':
                        response = 'ELM327 v1.5\r\r>';
                        break;
                    case 'ATSP0':
                        response = 'OK\r\r>';
                        break;
                    case 'ATH1':
                        response = 'OK\r\r>';
                        break;
                    case '0100':
                        response = '41 00 BE 1F B8 10\r\r>'; // Supported PIDs
                        break;
                    case '010C':
                        response = '41 0C 1A F8\r\r>'; // RPM: ((0x1A * 256) + 0xF8) / 4 = 1726 RPM
                        break;
                    case '010D':
                        response = '41 0D 40\r\r>'; // Speed: 64 km/h
                        break;
                    case '0105':
                        response = '41 05 5C\r\r>'; // Coolant temp: 92 - 40 = 52°C
                        break;
                    default:
                        response = 'NO DATA\r\r>';
                }

                mockSerialPort.emit('data', Buffer.from(response));
                if (callback) callback();
            }, 50); // Simulate response delay
        });

        SerialPort.mockImplementation((options) => {
            mockSerialPort.options = options;
            return mockSerialPort;
        });

        // Mock SerialPort.list for adapter discovery
        SerialPort.list = jest.fn().mockResolvedValue([
            { path: '/dev/ttyUSB0', manufacturer: 'FTDI', serialNumber: 'A12345' },
            { path: '/dev/ttyUSB1', manufacturer: 'Prolific', serialNumber: 'B67890' },
            { path: '/dev/mock-serial', manufacturer: 'Mock', serialNumber: 'TEST123' }
        ]);
    }

    describe('OBD Adapter Discovery and Connection', () => {
        test('should discover available OBD adapters', async () => {
            const adapters = await obdManager.discoverAdapters();

            expect(adapters).toHaveLength(3);
            expect(adapters).toContainEqual(
                expect.objectContaining({
                    path: '/dev/ttyUSB0',
                    manufacturer: 'FTDI',
                    type: 'USB-Serial'
                })
            );
            expect(adapters).toContainEqual(
                expect.objectContaining({
                    path: '/dev/mock-serial',
                    manufacturer: 'Mock'
                })
            );
        });

        test('should connect to OBD adapter successfully', async () => {
            const connectionPromise = obdManager.connect('/dev/mock-serial');
            
            // Simulate successful connection
            setTimeout(() => {
                mockSerialPort.emit('open');
            }, 100);

            const result = await connectionPromise;

            expect(result).toBe(true);
            expect(obdManager.connected).toBe(true);
            expect(obdManager.currentAdapter).toMatchObject({
                path: '/dev/mock-serial',
                baudRate: expect.any(Number)
            });
        });

        test('should handle connection failures gracefully', async () => {
            // Setup mock to simulate connection failure
            SerialPort.mockImplementation(() => {
                const failingPort = new EventEmitter();
                failingPort.write = jest.fn();
                failingPort.close = jest.fn();
                failingPort.isOpen = false;
                
                setTimeout(() => {
                    failingPort.emit('error', new Error('Port not found'));
                }, 50);
                
                return failingPort;
            });

            try {
                await obdManager.connect('/dev/nonexistent');
                fail('Expected connection to fail');
            } catch (error) {
                expect(error.message).toContain('Port not found');
                expect(obdManager.connected).toBe(false);
            }
        });

        test('should auto-detect adapter type and protocol', async () => {
            await obdManager.connect('/dev/mock-serial');
            
            // Simulate connection opening
            mockSerialPort.emit('open');
            
            // Wait for initialization sequence
            await new Promise(resolve => setTimeout(resolve, 200));

            // Verify initialization commands were sent
            expect(mockSerialPort.write).toHaveBeenCalledWith('ATZ\r', expect.any(Function));
            expect(mockSerialPort.write).toHaveBeenCalledWith('ATI\r', expect.any(Function));
            expect(mockSerialPort.write).toHaveBeenCalledWith('ATSP0\r', expect.any(Function));

            expect(obdManager.currentProtocol).toBeDefined();
            expect(obdManager.adapterType).toBeDefined();
        });

        test('should handle multiple adapter connection attempts', async () => {
            const adapters = ['/dev/nonexistent1', '/dev/nonexistent2', '/dev/mock-serial'];
            
            // Setup failures for first two adapters
            let attemptCount = 0;
            SerialPort.mockImplementation((options) => {
                attemptCount++;
                if (attemptCount <= 2) {
                    const failingPort = new EventEmitter();
                    failingPort.close = jest.fn();
                    setTimeout(() => {
                        failingPort.emit('error', new Error('Connection failed'));
                    }, 50);
                    return failingPort;
                } else {
                    // Third attempt succeeds
                    return mockSerialPort;
                }
            });

            const result = await obdManager.connectToFirstAvailable(adapters);

            expect(result).toBe(true);
            expect(obdManager.currentAdapter.path).toBe('/dev/mock-serial');
            expect(attemptCount).toBe(3);
        });
    });

    describe('OBD-II Protocol Communication', () => {
        beforeEach(async () => {
            await obdManager.connect('/dev/mock-serial');
            mockSerialPort.emit('open');
            await new Promise(resolve => setTimeout(resolve, 100)); // Wait for initialization
        });

        test('should query supported PIDs successfully', async () => {
            const supportedPids = await obdManager.getSupportedPids();

            expect(mockSerialPort.write).toHaveBeenCalledWith('0100\r', expect.any(Function));
            expect(supportedPids).toBeInstanceOf(Array);
            expect(supportedPids.length).toBeGreaterThan(0);
            
            // Verify PID format
            supportedPids.forEach(pid => {
                expect(pid).toMatch(/^[0-9A-F]{4}$/);
            });
        });

        test('should query individual PID values', async () => {
            const rpmResponse = await obdManager.queryPID('010C');

            expect(mockSerialPort.write).toHaveBeenCalledWith('010C\r', expect.any(Function));
            expect(rpmResponse).toMatchObject({
                pid: '010C',
                value: expect.any(Number),
                unit: expect.any(String),
                timestamp: expect.any(Number),
                raw: expect.any(String)
            });

            // Verify RPM calculation: ((0x1A * 256) + 0xF8) / 4 = 1726
            expect(rpmResponse.value).toBeCloseTo(1726, 0);
        });

        test('should handle multiple PID queries efficiently', async () => {
            const pids = ['010C', '010D', '0105'];
            const timer = createPerformanceTimer();

            const responses = await Promise.all(
                pids.map(pid => obdManager.queryPID(pid))
            );

            const elapsed = timer.elapsed();

            expect(responses).toHaveLength(3);
            expect(elapsed).toBeLessThan(1000); // Should complete within 1 second

            responses.forEach((response, index) => {
                expect(response.pid).toBe(pids[index]);
                expect(response.value).toBeGreaterThanOrEqual(0);
                expect(response.timestamp).toBeDefined();
            });
        });

        test('should parse PID responses according to formulas', async () => {
            // Test RPM parsing (((A*256)+B)/4)
            const rpmResponse = await obdManager.queryPID('010C');
            expect(rpmResponse.value).toBeCloseTo(1726, 0);

            // Test Speed parsing (A)
            const speedResponse = await obdManager.queryPID('010D');
            expect(speedResponse.value).toBe(64);

            // Test Temperature parsing (A-40)
            const tempResponse = await obdManager.queryPID('0105');
            expect(tempResponse.value).toBe(52); // 0x5C - 40 = 92 - 40 = 52
        });

        test('should handle unsupported PID queries', async () => {
            // Mock "NO DATA" response for unsupported PID
            mockSerialPort.write.mockImplementationOnce((data, callback) => {
                setTimeout(() => {
                    mockSerialPort.emit('data', Buffer.from('NO DATA\r\r>'));
                    if (callback) callback();
                }, 50);
            });

            try {
                await obdManager.queryPID('01FF'); // Unsupported PID
                fail('Expected query to fail for unsupported PID');
            } catch (error) {
                expect(error.message).toContain('NO DATA');
            }
        });

        test('should implement PID query caching', async () => {
            // Enable caching
            obdManager.setCachingEnabled(true, 1000); // 1 second cache

            // First query
            const response1 = await obdManager.queryPID('010C');
            const writeCallCount = mockSerialPort.write.mock.calls.length;

            // Second query within cache period
            const response2 = await obdManager.queryPID('010C');
            
            // Should not make additional serial write
            expect(mockSerialPort.write.mock.calls.length).toBe(writeCallCount);
            expect(response2.value).toBe(response1.value);
            expect(response2.cached).toBe(true);

            // Wait for cache to expire
            await new Promise(resolve => setTimeout(resolve, 1100));

            // Third query after cache expiry
            const response3 = await obdManager.queryPID('010C');
            expect(mockSerialPort.write.mock.calls.length).toBeGreaterThan(writeCallCount);
            expect(response3.cached).toBeFalsy();
        });
    });

    describe('Configuration Upload to Arduino', () => {
        beforeEach(async () => {
            await obdManager.connect('/dev/mock-serial');
            mockSerialPort.emit('open');
            await new Promise(resolve => setTimeout(resolve, 100));
        });

        test('should upload gauge configuration to Arduino', async () => {
            const config = generateTestConfiguration({ gaugeCount: 3 });

            // Mock Arduino configuration protocol
            mockSerialPort.write.mockImplementation((data, callback) => {
                const command = data.toString();
                let response = '';

                if (command.startsWith('CONFIG_START')) {
                    response = 'CONFIG_READY\n';
                } else if (command.startsWith('GAUGE_')) {
                    response = 'GAUGE_OK\n';
                } else if (command.startsWith('CONFIG_END')) {
                    response = 'CONFIG_COMPLETE\n';
                } else {
                    response = 'OK\n';
                }

                setTimeout(() => {
                    mockSerialPort.emit('data', Buffer.from(response));
                    if (callback) callback();
                }, 30);
            });

            const result = await obdManager.uploadConfiguration(config);

            expect(result.success).toBe(true);
            expect(result.gaugesConfigured).toBe(3);
            
            // Verify configuration upload sequence
            expect(mockSerialPort.write).toHaveBeenCalledWith(
                expect.stringContaining('CONFIG_START'), 
                expect.any(Function)
            );
            expect(mockSerialPort.write).toHaveBeenCalledWith(
                expect.stringContaining('CONFIG_END'), 
                expect.any(Function)
            );
        });

        test('should validate pin assignments before upload', async () => {
            const invalidConfig = {
                gauges: [
                    {
                        name: 'Test Gauge',
                        pin_a1: 4, pin_a2: 5, pin_b1: 6, pin_b2: 7,
                        pid: '010C'
                    },
                    {
                        name: 'Conflicting Gauge',
                        pin_a1: 6, pin_a2: 7, pin_b1: 8, pin_b2: 9, // Pin conflict
                        pid: '010D'
                    }
                ]
            };

            try {
                await obdManager.uploadConfiguration(invalidConfig);
                fail('Expected configuration upload to fail due to pin conflicts');
            } catch (error) {
                expect(error.message).toContain('pin conflict');
                expect(error.conflicts).toBeDefined();
                expect(error.conflicts).toContain(6);
                expect(error.conflicts).toContain(7);
            }
        });

        test('should handle configuration upload failures', async () => {
            const config = generateTestConfiguration({ gaugeCount: 2 });

            // Mock Arduino rejection
            mockSerialPort.write.mockImplementation((data, callback) => {
                if (data.toString().startsWith('CONFIG_START')) {
                    setTimeout(() => {
                        mockSerialPort.emit('data', Buffer.from('CONFIG_ERROR: Memory full\n'));
                        if (callback) callback();
                    }, 50);
                }
            });

            try {
                await obdManager.uploadConfiguration(config);
                fail('Expected configuration upload to fail');
            } catch (error) {
                expect(error.message).toContain('Memory full');
            }
        });

        test('should support incremental configuration updates', async () => {
            const originalConfig = generateTestConfiguration({ gaugeCount: 2 });
            
            // Upload initial configuration
            await obdManager.uploadConfiguration(originalConfig);

            // Modify one gauge
            const updatedConfig = { ...originalConfig };
            updatedConfig.gauges[0].name = 'Updated Gauge';
            updatedConfig.gauges[0].max = 8000; // Change max value

            // Mock incremental update responses
            mockSerialPort.write.mockImplementation((data, callback) => {
                const command = data.toString();
                let response = '';

                if (command.startsWith('UPDATE_GAUGE_0')) {
                    response = 'GAUGE_UPDATED\n';
                } else {
                    response = 'OK\n';
                }

                setTimeout(() => {
                    mockSerialPort.emit('data', Buffer.from(response));
                    if (callback) callback();
                }, 30);
            });

            const updateResult = await obdManager.updateConfiguration(updatedConfig, {
                incremental: true,
                changedGauges: [0]
            });

            expect(updateResult.success).toBe(true);
            expect(updateResult.updatedGauges).toEqual([0]);
            
            // Should only update changed gauge, not re-upload everything
            expect(mockSerialPort.write).toHaveBeenCalledWith(
                expect.stringContaining('UPDATE_GAUGE_0'),
                expect.any(Function)
            );
        });
    });

    describe('Real-time Data Streaming', () => {
        beforeEach(async () => {
            await obdManager.connect('/dev/mock-serial');
            mockSerialPort.emit('open');
            await new Promise(resolve => setTimeout(resolve, 100));
        });

        test('should start and stop real-time data streaming', async () => {
            const streamConfig = {
                pids: ['010C', '010D'],
                interval: 100 // 100ms between readings
            };

            const dataEvents = [];
            obdManager.on('data', (data) => {
                dataEvents.push(data);
            });

            // Start streaming
            await obdManager.startStreaming(streamConfig);
            expect(obdManager.isStreaming).toBe(true);

            // Wait for several data points
            await new Promise(resolve => setTimeout(resolve, 500));

            // Stop streaming
            await obdManager.stopStreaming();
            expect(obdManager.isStreaming).toBe(false);

            // Verify data was received
            expect(dataEvents.length).toBeGreaterThan(3);
            dataEvents.forEach(event => {
                expect(event).toMatchObject({
                    timestamp: expect.any(Number),
                    values: expect.any(Object)
                });
                expect(['010C', '010D']).toContain(Object.keys(event.values)[0]);
            });
        });

        test('should handle streaming errors gracefully', async () => {
            const streamConfig = {
                pids: ['010C', '01FF'], // Include unsupported PID
                interval: 100,
                continueOnError: true
            };

            const dataEvents = [];
            const errorEvents = [];

            obdManager.on('data', (data) => dataEvents.push(data));
            obdManager.on('streamError', (error) => errorEvents.push(error));

            await obdManager.startStreaming(streamConfig);
            await new Promise(resolve => setTimeout(resolve, 300));
            await obdManager.stopStreaming();

            // Should receive data for supported PID despite errors
            expect(dataEvents.length).toBeGreaterThan(0);
            expect(errorEvents.length).toBeGreaterThan(0);

            // Verify error handling
            errorEvents.forEach(error => {
                expect(error).toMatchObject({
                    pid: '01FF',
                    error: expect.any(String),
                    timestamp: expect.any(Number)
                });
            });
        });

        test('should adapt streaming rate based on performance', async () => {
            const adaptiveConfig = {
                pids: ['010C'],
                adaptiveRate: true,
                targetLatency: 150 // Target 150ms response time
            };

            let rateAdjustments = [];
            obdManager.on('rateAdjusted', (adjustment) => {
                rateAdjustments.push(adjustment);
            });

            // Mock slow responses to trigger rate adaptation
            let responseDelay = 200; // Start with slow responses
            mockSerialPort.write.mockImplementation((data, callback) => {
                setTimeout(() => {
                    mockSerialPort.emit('data', Buffer.from('41 0C 1A F8\r\r>'));
                    if (callback) callback();
                    
                    // Gradually improve response time
                    responseDelay = Math.max(50, responseDelay - 20);
                }, responseDelay);
            });

            await obdManager.startStreaming(adaptiveConfig);
            await new Promise(resolve => setTimeout(resolve, 1000));
            await obdManager.stopStreaming();

            // Should have adjusted rate based on performance
            expect(rateAdjustments.length).toBeGreaterThan(0);
            
            const finalRate = rateAdjustments[rateAdjustments.length - 1];
            expect(finalRate.interval).toBeGreaterThan(adaptiveConfig.targetLatency);
        });

        test('should buffer data during temporary connection issues', async () => {
            const streamConfig = {
                pids: ['010C'],
                interval: 100,
                bufferSize: 10
            };

            await obdManager.startStreaming(streamConfig);

            // Simulate connection interruption
            mockSerialPort.isOpen = false;
            mockSerialPort.emit('close');

            // Wait during disconnection
            await new Promise(resolve => setTimeout(resolve, 300));

            // Reconnect
            mockSerialPort.isOpen = true;
            mockSerialPort.emit('open');

            // Wait for recovery
            await new Promise(resolve => setTimeout(resolve, 200));

            const bufferStatus = obdManager.getBufferStatus();
            expect(bufferStatus.bufferedData).toBeGreaterThan(0);
            expect(bufferStatus.recovered).toBe(true);

            await obdManager.stopStreaming();
        });
    });

    describe('Error Handling and Recovery', () => {
        beforeEach(async () => {
            await obdManager.connect('/dev/mock-serial');
            mockSerialPort.emit('open');
            await new Promise(resolve => setTimeout(resolve, 100));
        });

        test('should detect and recover from communication timeout', async () => {
            // Mock timeout scenario
            mockSerialPort.write.mockImplementationOnce((data, callback) => {
                // Don't emit response, causing timeout
                if (callback) callback();
            });

            const timeoutPromise = obdManager.queryPID('010C');
            
            // Should timeout and attempt recovery
            try {
                await timeoutPromise;
                fail('Expected query to timeout');
            } catch (error) {
                expect(error.message).toContain('timeout');
            }

            // Verify recovery attempt was made
            expect(obdManager.connectionHealth.consecutiveFailures).toBeGreaterThan(0);
            
            // Next query should work normally
            setupMockSerialPort(); // Reset mock behavior
            const recoveredResponse = await obdManager.queryPID('010C');
            expect(recoveredResponse.value).toBeDefined();
        });

        test('should handle serial port disconnection and reconnection', async () => {
            const disconnectionEvents = [];
            const reconnectionEvents = [];

            obdManager.on('disconnected', (event) => disconnectionEvents.push(event));
            obdManager.on('reconnected', (event) => reconnectionEvents.push(event));

            // Simulate disconnection
            mockSerialPort.isOpen = false;
            mockSerialPort.emit('close');

            await new Promise(resolve => setTimeout(resolve, 100));

            expect(disconnectionEvents.length).toBe(1);
            expect(obdManager.connected).toBe(false);

            // Simulate reconnection
            mockSerialPort.isOpen = true;
            mockSerialPort.emit('open');

            await new Promise(resolve => setTimeout(resolve, 100));

            expect(reconnectionEvents.length).toBe(1);
            expect(obdManager.connected).toBe(true);
        });

        test('should implement exponential backoff for retry attempts', async () => {
            let attemptCount = 0;
            const attemptTimes = [];

            // Mock consistent failures
            mockSerialPort.write.mockImplementation((data, callback) => {
                attemptCount++;
                attemptTimes.push(Date.now());
                
                // Fail first 3 attempts, succeed on 4th
                if (attemptCount <= 3) {
                    setTimeout(() => {
                        mockSerialPort.emit('error', new Error('Communication error'));
                        if (callback) callback();
                    }, 50);
                } else {
                    setTimeout(() => {
                        mockSerialPort.emit('data', Buffer.from('41 0C 1A F8\r\r>'));
                        if (callback) callback();
                    }, 50);
                }
            });

            const result = await obdManager.queryPIDWithRetry('010C', {
                maxRetries: 5,
                exponentialBackoff: true,
                baseDelay: 100
            });

            expect(result.value).toBeDefined();
            expect(attemptCount).toBe(4);

            // Verify exponential backoff timing
            for (let i = 1; i < attemptTimes.length; i++) {
                const delay = attemptTimes[i] - attemptTimes[i - 1];
                const expectedMinDelay = 100 * Math.pow(2, i - 1); // 100, 200, 400, 800...
                expect(delay).toBeGreaterThanOrEqual(expectedMinDelay * 0.8); // Allow some tolerance
            }
        });

        test('should monitor connection health continuously', async () => {
            const healthReports = [];
            
            obdManager.on('healthUpdate', (report) => {
                healthReports.push(report);
            });

            // Enable continuous health monitoring
            await obdManager.startHealthMonitoring(500); // Check every 500ms

            // Perform various operations to generate health data
            await obdManager.queryPID('010C');
            await obdManager.queryPID('010D');
            
            // Simulate some failures
            mockSerialPort.write.mockImplementationOnce(() => {
                // Timeout simulation
            });

            try {
                await obdManager.queryPID('01FF');
            } catch (error) {
                // Expected failure
            }

            // Wait for health updates
            await new Promise(resolve => setTimeout(resolve, 1200));

            await obdManager.stopHealthMonitoring();

            expect(healthReports.length).toBeGreaterThan(0);
            
            const latestReport = healthReports[healthReports.length - 1];
            expect(latestReport).toMatchObject({
                timestamp: expect.any(Number),
                connectionQuality: expect.any(String),
                responseTime: expect.any(Object),
                errorRate: expect.any(Number),
                successRate: expect.any(Number)
            });
        });
    });

    describe('Performance Optimization', () => {
        beforeEach(async () => {
            await obdManager.connect('/dev/mock-serial');
            mockSerialPort.emit('open');
            await new Promise(resolve => setTimeout(resolve, 100));
        });

        test('should optimize PID query batching', async () => {
            const pids = ['010C', '010D', '0105', '010F'];
            
            // Mock batch query support
            mockSerialPort.write.mockImplementation((data, callback) => {
                const command = data.toString().trim();
                
                if (command.includes(' ')) {
                    // Batch query
                    const batchPids = command.split(' ');
                    const responses = batchPids.map(pid => {
                        switch (pid) {
                            case '010C': return '41 0C 1A F8';
                            case '010D': return '41 0D 40';
                            case '0105': return '41 05 5C';
                            case '010F': return '41 0F 4F';
                            default: return 'NO DATA';
                        }
                    }).join(' ');
                    
                    setTimeout(() => {
                        mockSerialPort.emit('data', Buffer.from(`${responses}\r\r>`));
                        if (callback) callback();
                    }, 80);
                } else {
                    // Individual query (fallback)
                    setTimeout(() => {
                        mockSerialPort.emit('data', Buffer.from('41 0C 1A F8\r\r>'));
                        if (callback) callback();
                    }, 50);
                }
            });

            const timer = createPerformanceTimer();
            const batchResult = await obdManager.queryPIDBatch(pids);
            const batchTime = timer.elapsed();

            // Compare with individual queries
            timer.reset();
            const individualResults = await Promise.all(
                pids.map(pid => obdManager.queryPID(pid))
            );
            const individualTime = timer.elapsed();

            expect(batchResult).toHaveLength(4);
            expect(batchTime).toBeLessThan(individualTime * 0.7); // Batch should be significantly faster
            
            batchResult.forEach((result, index) => {
                expect(result.pid).toBe(pids[index]);
                expect(result.value).toBeDefined();
            });
        });

        test('should implement intelligent PID scheduling', async () => {
            const criticalPids = ['010C']; // RPM - high priority
            const normalPids = ['010D', '0105']; // Speed, temp - normal priority
            const lowPriorityPids = ['010F']; // Intake air temp - low priority

            const scheduler = obdManager.createPIDScheduler({
                critical: { pids: criticalPids, interval: 50 },
                normal: { pids: normalPids, interval: 200 },
                low: { pids: lowPriorityPids, interval: 1000 }
            });

            const queryHistory = [];
            
            mockSerialPort.write.mockImplementation((data, callback) => {
                const pid = data.toString().trim();
                queryHistory.push({ pid, timestamp: Date.now() });
                
                setTimeout(() => {
                    mockSerialPort.emit('data', Buffer.from('41 0C 1A F8\r\r>'));
                    if (callback) callback();
                }, 30);
            });

            await scheduler.start();
            await new Promise(resolve => setTimeout(resolve, 1500));
            await scheduler.stop();

            // Analyze query frequency
            const rpmQueries = queryHistory.filter(q => q.pid === '010C');
            const speedQueries = queryHistory.filter(q => q.pid === '010D');
            const lowPriorityQueries = queryHistory.filter(q => q.pid === '010F');

            expect(rpmQueries.length).toBeGreaterThan(speedQueries.length);
            expect(speedQueries.length).toBeGreaterThan(lowPriorityQueries.length);
        });

        test('should measure and optimize communication performance', async () => {
            const performanceMetrics = [];

            obdManager.on('performanceMetric', (metric) => {
                performanceMetrics.push(metric);
            });

            // Enable performance monitoring
            obdManager.setPerformanceMonitoring(true);

            // Perform various operations
            for (let i = 0; i < 10; i++) {
                await obdManager.queryPID('010C');
                await new Promise(resolve => setTimeout(resolve, 50));
            }

            expect(performanceMetrics.length).toBeGreaterThan(0);

            const avgMetric = performanceMetrics.reduce((acc, metric) => {
                acc.responseTime += metric.responseTime;
                acc.throughput += metric.throughput;
                return acc;
            }, { responseTime: 0, throughput: 0 });

            avgMetric.responseTime /= performanceMetrics.length;
            avgMetric.throughput /= performanceMetrics.length;

            expect(avgMetric.responseTime).toBeLessThan(200); // Should be under 200ms
            expect(avgMetric.throughput).toBeGreaterThan(5); // Should handle >5 queries/sec
        });
    });
});

module.exports = {
    setupMockSerialPort: () => {
        // Export setup function for reuse in other tests
        const mockPort = new EventEmitter();
        mockPort.write = jest.fn();
        mockPort.close = jest.fn();
        mockPort.isOpen = true;
        return mockPort;
    }
};