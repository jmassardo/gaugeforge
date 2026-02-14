/**
 * End-to-End Data Flow Integration Test Suite
 * Tests complete data pipelines from OBD-II acquisition to gauge display
 */

// Mock Electron and external dependencies
jest.mock('electron', () => require('./__mocks__/electron'));
jest.mock('serialport');
jest.mock('fs');
jest.mock('path');

const fs = require('fs');
const path = require('path');
const EventEmitter = require('events');

// Mock SerialPort for OBD-II simulation
const { SerialPort } = require('serialport');

// Import components for end-to-end testing
const EnhancedOBDManager = require('../enhanced-obd-manager');
const ConfigManager = require('../modules/config-manager');
const SettingsManager = require('../modules/settings-manager');
const WindowManager = require('../modules/window-manager');
const { AdvancedAlertSystem } = require('../modules/advanced-alert-system');

describe('End-to-End Data Flow Integration Tests', () => {
    let obdManager;
    let configManager;
    let settingsManager;
    let windowManager;
    let alertSystem;
    let mockSerial;

    beforeEach(() => {
        jest.clearAllMocks();

        // Setup filesystem mocks
        fs.readFileSync.mockReturnValue('{}');
        fs.writeFileSync.mockImplementation(() => {});
        fs.existsSync.mockReturnValue(true);
        path.join.mockImplementation((...args) => args.join('/'));

        // Setup SerialPort mock
        mockSerial = new EventEmitter();
        mockSerial.write = jest.fn();
        mockSerial.close = jest.fn();
        mockSerial.isOpen = true;
        
        SerialPort.mockImplementation(() => mockSerial);
        SerialPort.list = jest.fn().mockResolvedValue([
            { path: '/dev/ttyUSB0', manufacturer: 'FTDI', productId: '6001' }
        ]);

        // Initialize components
        settingsManager = new SettingsManager();
        windowManager = new WindowManager();
        configManager = new ConfigManager(windowManager, settingsManager);
        obdManager = new EnhancedOBDManager();
        alertSystem = new AdvancedAlertSystem();
    });

    describe('Vehicle Data Acquisition Pipeline', () => {
        test('should complete full OBD-II to gauge display pipeline', async () => {
            // 1. Setup configuration
            const testConfig = {
                gauges: [{
                    name: 'RPM',
                    pin_a1: 4,
                    pin_a2: 5,
                    pin_b1: 6,
                    pin_b2: 7,
                    pid: '010C',
                    min: 0,
                    max: 6000,
                    unit: 'RPM'
                }],
                obd_port: '/dev/ttyUSB0',
                baud_rate: 38400
            };

            // Validate configuration
            const validation = configManager.validateConfig(testConfig);
            expect(validation.isValid).toBe(true);

            // 2. Initialize OBD connection
            const connectionPromise = obdManager.connect('/dev/ttyUSB0', { baudRate: 38400 });
            
            // Simulate successful OBD connection
            process.nextTick(() => {
                mockSerial.emit('open');
            });

            await connectionPromise;
            expect(obdManager.isConnected()).toBe(true);

            // 3. Request PID data
            const pidRequestPromise = obdManager.requestPID('010C');
            
            // Simulate OBD-II response for RPM (010C)
            setTimeout(() => {
                // Response: 41 0C 1A F8 (RPM = ((0x1A * 256) + 0xF8) / 4 = 1758 RPM)
                mockSerial.emit('data', Buffer.from('41 0C 1A F8\r\n'));
            }, 10);

            const pidResponse = await pidRequestPromise;
            expect(pidResponse).toMatchObject({
                pid: '010C',
                rawValue: expect.any(Number),
                processedValue: expect.any(Number),
                unit: 'RPM'
            });

            // 4. Verify data processing
            expect(pidResponse.processedValue).toBeCloseTo(1758, 0);

            // 5. Simulate gauge position calculation
            const gaugeConfig = testConfig.gauges[0];
            const gaugePosition = ((pidResponse.processedValue - gaugeConfig.min) / 
                                  (gaugeConfig.max - gaugeConfig.min)) * 315; // 315° arc

            expect(gaugePosition).toBeGreaterThan(0);
            expect(gaugePosition).toBeLessThan(315);

            // 6. Verify data logging
            expect(obdManager.getMetrics().totalRequests).toBe(1);
            expect(obdManager.getMetrics().successfulRequests).toBe(1);
        }, 10000);

        test('should handle multiple PID requests in sequence', async () => {
            const testPIDs = ['010C', '010D', '0105']; // RPM, Speed, Coolant Temp
            
            // Connect to OBD adapter
            const connectionPromise = obdManager.connect('/dev/ttyUSB0');
            process.nextTick(() => mockSerial.emit('open'));
            await connectionPromise;

            const responses = [];
            
            for (const pid of testPIDs) {
                const requestPromise = obdManager.requestPID(pid);
                
                // Simulate response for each PID
                setTimeout(() => {
                    let responseData;
                    switch (pid) {
                        case '010C': // RPM
                            responseData = '41 0C 1A F8'; // 1758 RPM
                            break;
                        case '010D': // Speed
                            responseData = '41 0D 50'; // 80 km/h
                            break;
                        case '0105': // Coolant Temp
                            responseData = '41 05 5F'; // 55°C
                            break;
                    }
                    mockSerial.emit('data', Buffer.from(responseData + '\r\n'));
                }, 10);

                const response = await requestPromise;
                responses.push(response);
            }

            expect(responses).toHaveLength(3);
            expect(responses[0].pid).toBe('010C');
            expect(responses[1].pid).toBe('010D');
            expect(responses[2].pid).toBe('0105');

            // Verify all requests were successful
            const metrics = obdManager.getMetrics();
            expect(metrics.totalRequests).toBe(3);
            expect(metrics.successfulRequests).toBe(3);
        }, 15000);

        test('should handle concurrent PID requests efficiently', async () => {
            // Connect to OBD adapter
            const connectionPromise = obdManager.connect('/dev/ttyUSB0');
            process.nextTick(() => mockSerial.emit('open'));
            await connectionPromise;

            const concurrentPIDs = ['010C', '010D', '0105', '0110', '011F'];
            
            // Make concurrent requests
            const requestPromises = concurrentPIDs.map(pid => 
                obdManager.requestPID(pid)
            );

            // Simulate responses for all PIDs
            setTimeout(() => {
                concurrentPIDs.forEach((pid, index) => {
                    const responseData = `41 ${pid.slice(2)} ${(index + 1).toString(16).padStart(2, '0')}`;
                    mockSerial.emit('data', Buffer.from(responseData + '\r\n'));
                });
            }, 10);

            const responses = await Promise.all(requestPromises);

            expect(responses).toHaveLength(5);
            responses.forEach((response, index) => {
                expect(response.pid).toBe(concurrentPIDs[index]);
                expect(response.success).toBe(true);
            });
        }, 10000);
    });

    describe('Configuration to Arduino Pipeline', () => {
        test('should validate and generate Arduino-compatible configuration', async () => {
            const complexConfig = {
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
                    },
                    {
                        name: 'Fuel Level',
                        pin_a1: 12, pin_a2: 13, pin_b1: 14, pin_b2: 15,
                        pid: '012F',
                        min: 0, max: 100, unit: '%'
                    }
                ],
                illumination: {
                    red: 255,
                    green: 255,
                    blue: 255,
                    brightness: 128,
                    enabled: true
                }
            };

            // Validate configuration
            const validation = configManager.validateConfig(complexConfig);
            expect(validation.isValid).toBe(true);

            // Check pin conflict detection
            const pinMap = new Map();
            let hasConflicts = false;

            complexConfig.gauges.forEach(gauge => {
                const pins = [gauge.pin_a1, gauge.pin_a2, gauge.pin_b1, gauge.pin_b2];
                pins.forEach(pin => {
                    if (pinMap.has(pin)) {
                        hasConflicts = true;
                    }
                    pinMap.set(pin, gauge.name);
                });
            });

            expect(hasConflicts).toBe(false);

            // Test Arduino code generation (mock)
            const arduinoConfig = {
                gaugeCount: complexConfig.gauges.length,
                gauges: complexConfig.gauges.map((gauge, index) => ({
                    id: index,
                    name: gauge.name,
                    pins: [gauge.pin_a1, gauge.pin_a2, gauge.pin_b1, gauge.pin_b2],
                    pid: gauge.pid,
                    range: { min: gauge.min, max: gauge.max },
                    unit: gauge.unit
                })),
                illumination: complexConfig.illumination
            };

            expect(arduinoConfig.gaugeCount).toBe(3);
            expect(arduinoConfig.gauges).toHaveLength(3);
            expect(arduinoConfig.illumination).toBeDefined();
        });

        test('should detect and prevent pin conflicts', () => {
            const conflictingConfig = {
                gauges: [
                    {
                        name: 'RPM',
                        pin_a1: 4, pin_a2: 5, pin_b1: 6, pin_b2: 7,
                        pid: '010C'
                    },
                    {
                        name: 'Speed',
                        pin_a1: 6, pin_a2: 7, pin_b1: 8, pin_b2: 9, // Conflict with RPM
                        pid: '010D'
                    }
                ]
            };

            const validation = configManager.validateConfig(conflictingConfig);
            expect(validation.isValid).toBe(false);
            expect(validation.errors).toContainEqual(
                expect.stringContaining('Pin conflict')
            );
        });

        test('should validate Arduino platform constraints', () => {
            // Test configuration exceeding Nano limits (should fail)
            const nanoExceedingConfig = {
                gauges: Array(5).fill().map((_, i) => ({
                    name: `Gauge${i}`,
                    pin_a1: i * 4 + 2,
                    pin_a2: i * 4 + 3,
                    pin_b1: i * 4 + 4,
                    pin_b2: i * 4 + 5,
                    pid: `01${(10 + i).toString(16).padStart(2, '0').toUpperCase()}`
                })),
                target_platform: 'nano'
            };

            const nanoValidation = configManager.validateConfig(nanoExceedingConfig);
            expect(nanoValidation.isValid).toBe(false);
            expect(nanoValidation.errors).toContainEqual(
                expect.stringContaining('exceeds platform limits')
            );

            // Test same configuration for Mega (should pass)
            nanoExceedingConfig.target_platform = 'mega';
            const megaValidation = configManager.validateConfig(nanoExceedingConfig);
            expect(megaValidation.isValid).toBe(true);
        });
    });

    describe('Real-time Monitoring Pipeline', () => {
        test('should process continuous data stream from OBD to GUI', async () => {
            // Setup monitoring configuration
            const monitoringConfig = {
                gauges: [{
                    name: 'RPM',
                    pin_a1: 4, pin_a2: 5, pin_b1: 6, pin_b2: 7,
                    pid: '010C',
                    min: 0, max: 6000, unit: 'RPM'
                }],
                monitoring: {
                    interval: 100, // 100ms updates
                    enabled: true
                }
            };

            // Connect to OBD
            const connectionPromise = obdManager.connect('/dev/ttyUSB0');
            process.nextTick(() => mockSerial.emit('open'));
            await connectionPromise;

            // Start monitoring
            const dataPoints = [];
            const dataHandler = (data) => {
                dataPoints.push(data);
            };

            obdManager.on('pidData', dataHandler);
            obdManager.startMonitoring(['010C'], 100);

            // Simulate multiple data points over time
            const simulateDataPoints = [
                { time: 0, rpm: 800 },   // Idle
                { time: 100, rpm: 2000 }, // Acceleration
                { time: 200, rpm: 3500 }, // Higher RPM
                { time: 300, rpm: 2500 }, // Deceleration
                { time: 400, rpm: 1000 }  // Back to low RPM
            ];

            for (const point of simulateDataPoints) {
                setTimeout(() => {
                    const rpmHex = (point.rpm * 4).toString(16).padStart(4, '0');
                    const responseData = `41 0C ${rpmHex.slice(0, 2)} ${rpmHex.slice(2)}`;
                    mockSerial.emit('data', Buffer.from(responseData + '\r\n'));
                }, point.time);
            }

            // Wait for all data points to be processed
            await new Promise(resolve => setTimeout(resolve, 500));

            obdManager.stopMonitoring();
            obdManager.off('pidData', dataHandler);

            expect(dataPoints.length).toBeGreaterThanOrEqual(simulateDataPoints.length);
            
            // Verify data progression
            const rpmValues = dataPoints.map(dp => dp.processedValue);
            expect(rpmValues).toContainEqual(expect.closeTo(800, 10));
            expect(rpmValues).toContainEqual(expect.closeTo(2000, 10));
            expect(rpmValues).toContainEqual(expect.closeTo(3500, 10));
        }, 10000);

        test('should trigger alerts based on threshold monitoring', async () => {
            // Setup alert system with thresholds
            const alertConfig = {
                alerts: [{
                    name: 'High RPM Warning',
                    pid: '010C',
                    condition: 'greater_than',
                    threshold: 5000,
                    severity: 'warning'
                }, {
                    name: 'Critical RPM Alert',
                    pid: '010C',
                    condition: 'greater_than',
                    threshold: 6500,
                    severity: 'critical'
                }]
            };

            const triggeredAlerts = [];
            alertSystem.on('alert', (alert) => {
                triggeredAlerts.push(alert);
            });

            // Connect and start monitoring
            const connectionPromise = obdManager.connect('/dev/ttyUSB0');
            process.nextTick(() => mockSerial.emit('open'));
            await connectionPromise;

            obdManager.startMonitoring(['010C'], 100);

            // Configure alert monitoring
            alertSystem.configureAlerts(alertConfig.alerts);

            // Simulate RPM progression that triggers alerts
            const rpmProgression = [
                4000,  // Normal
                5200,  // Warning threshold
                6800,  // Critical threshold
                4500,  // Back to normal
            ];

            for (let i = 0; i < rpmProgression.length; i++) {
                setTimeout(() => {
                    const rpm = rpmProgression[i];
                    const rpmHex = (rpm * 4).toString(16).padStart(4, '0');
                    const responseData = `41 0C ${rpmHex.slice(0, 2)} ${rpmHex.slice(2)}`;
                    mockSerial.emit('data', Buffer.from(responseData + '\r\n'));
                    
                    // Trigger alert processing
                    alertSystem.processValue('010C', rpm);
                }, i * 50);
            }

            // Wait for processing
            await new Promise(resolve => setTimeout(resolve, 300));

            obdManager.stopMonitoring();

            expect(triggeredAlerts.length).toBeGreaterThanOrEqual(2);
            
            const warningAlerts = triggeredAlerts.filter(a => a.severity === 'warning');
            const criticalAlerts = triggeredAlerts.filter(a => a.severity === 'critical');
            
            expect(warningAlerts.length).toBeGreaterThanOrEqual(1);
            expect(criticalAlerts.length).toBeGreaterThanOrEqual(1);
        }, 10000);
    });

    describe('Error Recovery and Resilience Pipeline', () => {
        test('should recover from OBD connection loss', async () => {
            // Initial connection
            let connectionPromise = obdManager.connect('/dev/ttyUSB0');
            process.nextTick(() => mockSerial.emit('open'));
            await connectionPromise;

            expect(obdManager.isConnected()).toBe(true);

            // Simulate connection loss
            mockSerial.emit('close');
            expect(obdManager.isConnected()).toBe(false);

            // Simulate reconnection attempt
            const reconnectionPromise = obdManager.reconnect();
            
            // Setup new mock serial for reconnection
            const newMockSerial = new EventEmitter();
            newMockSerial.write = jest.fn();
            newMockSerial.close = jest.fn();
            newMockSerial.isOpen = true;
            
            SerialPort.mockImplementation(() => newMockSerial);
            
            process.nextTick(() => newMockSerial.emit('open'));
            await reconnectionPromise;

            expect(obdManager.isConnected()).toBe(true);
            
            // Verify system continues to work after recovery
            const pidRequestPromise = obdManager.requestPID('010C');
            setTimeout(() => {
                newMockSerial.emit('data', Buffer.from('41 0C 10 00\r\n'));
            }, 10);

            const response = await pidRequestPromise;
            expect(response.success).toBe(true);
        }, 10000);

        test('should handle malformed OBD responses gracefully', async () => {
            const connectionPromise = obdManager.connect('/dev/ttyUSB0');
            process.nextTick(() => mockSerial.emit('open'));
            await connectionPromise;

            const malformedResponses = [
                'UNABLE TO CONNECT',  // Adapter error
                '?',                  // Unknown command
                '41 0C',              // Incomplete response
                'NO DATA',            // No data available
                'BUS INIT: OK',       // Initialization message
                ''                    // Empty response
            ];

            const results = [];

            for (const malformedResponse of malformedResponses) {
                const requestPromise = obdManager.requestPID('010C');
                
                setTimeout(() => {
                    mockSerial.emit('data', Buffer.from(malformedResponse + '\r\n'));
                }, 10);

                try {
                    const result = await requestPromise;
                    results.push({ response: malformedResponse, result, error: null });
                } catch (error) {
                    results.push({ response: malformedResponse, result: null, error });
                }
            }

            // System should handle all malformed responses without crashing
            expect(results).toHaveLength(malformedResponses.length);
            
            // Should have error handling for invalid responses
            const errorResults = results.filter(r => r.error !== null);
            expect(errorResults.length).toBeGreaterThan(0);
        }, 15000);

        test('should maintain data integrity during system stress', async () => {
            const connectionPromise = obdManager.connect('/dev/ttyUSB0');
            process.nextTick(() => mockSerial.emit('open'));
            await connectionPromise;

            // Simulate high-frequency data requests
            const stressTestPIDs = ['010C', '010D', '0105', '0110', '011F'];
            const requestCount = 50;
            const allRequests = [];

            for (let i = 0; i < requestCount; i++) {
                const pid = stressTestPIDs[i % stressTestPIDs.length];
                const requestPromise = obdManager.requestPID(pid);
                allRequests.push({ pid, promise: requestPromise });

                // Simulate response with delay
                setTimeout(() => {
                    const value = (i + 1).toString(16).padStart(2, '0');
                    const responseData = `41 ${pid.slice(2)} ${value}`;
                    mockSerial.emit('data', Buffer.from(responseData + '\r\n'));
                }, Math.random() * 100); // Random delay up to 100ms
            }

            // Wait for all requests to complete
            const results = await Promise.allSettled(
                allRequests.map(req => req.promise)
            );

            const successful = results.filter(r => r.status === 'fulfilled').length;
            const failed = results.filter(r => r.status === 'rejected').length;

            // Should maintain high success rate even under stress
            expect(successful).toBeGreaterThan(requestCount * 0.8); // >80% success
            expect(successful + failed).toBe(requestCount);

            // Verify data integrity
            const metrics = obdManager.getMetrics();
            expect(metrics.totalRequests).toBe(requestCount);
            expect(metrics.successfulRequests).toBeGreaterThan(requestCount * 0.8);
        }, 20000);
    });
});

module.exports = {
    // Export test utilities for other integration tests
    createMockOBDEnvironment: () => ({
        mockSerial: new EventEmitter(),
        simulateOBDResponse: (pid, value) => {
            const responseData = `41 ${pid.slice(2)} ${value.toString(16).padStart(2, '0')}`;
            return Buffer.from(responseData + '\r\n');
        }
    }),

    createMockConfiguration: (gaugeCount = 1) => ({
        gauges: Array(gaugeCount).fill().map((_, i) => ({
            name: `Gauge${i}`,
            pin_a1: i * 4 + 4,
            pin_a2: i * 4 + 5,
            pin_b1: i * 4 + 6,
            pin_b2: i * 4 + 7,
            pid: `01${(12 + i).toString(16).padStart(2, '0').toUpperCase()}`,
            min: 0,
            max: 1000,
            unit: 'test'
        }))
    })
};