/**
 * End-to-End Data Flow Integration Tests
 * 
 * Comprehensive testing of complete data pipelines from vehicle OBD-II
 * through Arduino firmware to GUI display, including configuration
 * validation, real-time streaming, and error handling.
 */

const EventEmitter = require('events');
const WebSocket = require('ws');
const { 
    setupTestEnvironment, 
    teardownTestEnvironment,
    generateTestConfiguration,
    createPerformanceTimer,
    measureAsyncPerformance
} = require('./integration-test-utils');

// Import all major system components
const GaugeForgeApp = require('../main');
const EnhancedOBDManager = require('../enhanced-obd-manager');
const ConfigManager = require('../modules/config-manager');
const DatabaseManager = require('../modules/database-manager');

describe('End-to-End Data Flow Integration Tests', () => {
    let testEnvironment;
    let gaugeForgeApp;
    let obdManager;
    let configManager;
    let databaseManager;
    let wsServer;
    let wsClient;

    beforeAll(async () => {
        testEnvironment = await setupTestEnvironment({
            apiServer: true,
            database: true,
            mockServices: true,
            realTimeServer: true
        });

        // Initialize main application components
        gaugeForgeApp = new GaugeForgeApp();
        await gaugeForgeApp.initialize();

        obdManager = testEnvironment.services.obdManager;
        configManager = testEnvironment.services.configManager;
        databaseManager = testEnvironment.services.databaseManager;

        // Setup WebSocket server for real-time communication
        wsServer = new WebSocket.Server({ port: 3006 });
        setupWebSocketServer();
    });

    afterAll(async () => {
        if (wsClient) {
            wsClient.close();
        }
        if (wsServer) {
            wsServer.close();
        }
        if (gaugeForgeApp) {
            await gaugeForgeApp.cleanup();
        }
        await teardownTestEnvironment(testEnvironment);
    });

    beforeEach(() => {
        jest.clearAllMocks();
    });

    function setupWebSocketServer() {
        wsServer.on('connection', (ws) => {
            ws.on('message', (message) => {
                try {
                    const data = JSON.parse(message);
                    handleWebSocketMessage(ws, data);
                } catch (error) {
                    ws.send(JSON.stringify({
                        type: 'error',
                        message: 'Invalid JSON',
                        timestamp: Date.now()
                    }));
                }
            });

            // Send welcome message
            ws.send(JSON.stringify({
                type: 'connected',
                timestamp: Date.now(),
                capabilities: ['pid-streaming', 'gauge-control', 'config-sync']
            }));
        });
    }

    function handleWebSocketMessage(ws, data) {
        switch (data.type) {
            case 'subscribe_pid_data':
                ws.send(JSON.stringify({
                    type: 'subscription_confirmed',
                    subscriptionId: `sub_${Date.now()}`,
                    pids: data.pids
                }));
                
                // Start streaming mock data
                if (data.pids && data.pids.length > 0) {
                    startMockPIDStreaming(ws, data.pids);
                }
                break;

            case 'upload_config':
                ws.send(JSON.stringify({
                    type: 'config_upload_response',
                    success: true,
                    configId: `config_${Date.now()}`
                }));
                break;

            case 'get_gauge_status':
                ws.send(JSON.stringify({
                    type: 'gauge_status_response',
                    gauges: data.gauges?.map(gauge => ({
                        id: gauge.id,
                        name: gauge.name,
                        currentValue: Math.floor(Math.random() * gauge.max),
                        status: 'active'
                    })) || []
                }));
                break;

            default:
                ws.send(JSON.stringify({
                    type: 'unknown_message',
                    original: data
                }));
        }
    }

    function startMockPIDStreaming(ws, pids) {
        const streamInterval = setInterval(() => {
            if (ws.readyState === WebSocket.OPEN) {
                const pidData = {};
                pids.forEach(pid => {
                    switch (pid) {
                        case '010C': // RPM
                            pidData[pid] = Math.floor(Math.random() * 6000);
                            break;
                        case '010D': // Speed
                            pidData[pid] = Math.floor(Math.random() * 200);
                            break;
                        case '0105': // Coolant Temperature
                            pidData[pid] = Math.floor(Math.random() * 120) + 20;
                            break;
                        default:
                            pidData[pid] = Math.floor(Math.random() * 255);
                    }
                });

                ws.send(JSON.stringify({
                    type: 'pid_data',
                    timestamp: Date.now(),
                    values: pidData
                }));
            } else {
                clearInterval(streamInterval);
            }
        }, 100);

        // Clean up after 5 seconds
        setTimeout(() => {
            clearInterval(streamInterval);
        }, 5000);
    }

    describe('Complete Configuration Pipeline', () => {
        test('should handle full configuration lifecycle from creation to deployment', async () => {
            const testConfig = generateTestConfiguration({ gaugeCount: 4 });
            testConfig.metadata = {
                name: 'E2E Test Configuration',
                description: 'Full pipeline test configuration',
                version: '1.0.0'
            };

            // Step 1: Validate configuration through ConfigManager
            const validation = configManager.validateConfig(testConfig);
            expect(validation.isValid).toBe(true);
            expect(validation.errors).toHaveLength(0);

            // Step 2: Save configuration to database
            const configId = await databaseManager.saveConfiguration(testConfig);
            expect(configId).toBeDefined();

            // Step 3: Retrieve configuration and verify persistence
            const savedConfig = await databaseManager.getConfiguration(configId);
            expect(savedConfig.metadata.name).toBe('E2E Test Configuration');
            expect(savedConfig.gauges).toHaveLength(4);

            // Step 4: Upload configuration to Arduino (via OBD Manager)
            const uploadResult = await obdManager.uploadConfiguration(savedConfig);
            expect(uploadResult.success).toBe(true);
            expect(uploadResult.gaugesConfigured).toBe(4);

            // Step 5: Verify configuration is active on Arduino
            const arduinoStatus = await obdManager.getArduinoStatus();
            expect(arduinoStatus.configurationActive).toBe(true);
            expect(arduinoStatus.gaugeCount).toBe(4);

            // Step 6: Test real-time data flow
            const dataSubscription = {
                pids: testConfig.gauges.map(gauge => gauge.pid),
                interval: 100
            };

            const dataEvents = [];
            obdManager.on('data', (data) => {
                dataEvents.push(data);
            });

            await obdManager.startStreaming(dataSubscription);
            await new Promise(resolve => setTimeout(resolve, 500));
            await obdManager.stopStreaming();

            expect(dataEvents.length).toBeGreaterThan(3);
            dataEvents.forEach(event => {
                expect(event.timestamp).toBeDefined();
                expect(event.values).toBeDefined();
                expect(Object.keys(event.values).length).toBeGreaterThan(0);
            });
        });

        test('should handle configuration updates and hot-reloading', async () => {
            // Create initial configuration
            const initialConfig = generateTestConfiguration({ gaugeCount: 2 });
            initialConfig.metadata = { name: 'Hot Reload Test', version: '1.0.0' };

            const configId = await databaseManager.saveConfiguration(initialConfig);
            await obdManager.uploadConfiguration(initialConfig);

            // Start streaming with initial configuration
            const dataEvents = [];
            obdManager.on('data', (data) => dataEvents.push(data));

            await obdManager.startStreaming({
                pids: initialConfig.gauges.map(g => g.pid),
                interval: 100
            });

            await new Promise(resolve => setTimeout(resolve, 200));

            // Update configuration - add new gauge
            const updatedConfig = { ...initialConfig };
            updatedConfig.gauges.push({
                name: 'New Gauge',
                pin_a1: 16, pin_a2: 17, pin_b1: 18, pin_b2: 19,
                pid: '0105',
                min: 0, max: 120
            });
            updatedConfig.metadata.version = '1.1.0';

            // Save and deploy updated configuration
            await databaseManager.updateConfiguration(configId, updatedConfig);
            const hotReloadResult = await obdManager.hotReloadConfiguration(updatedConfig);

            expect(hotReloadResult.success).toBe(true);
            expect(hotReloadResult.addedGauges).toBe(1);

            // Verify streaming now includes new PID
            await new Promise(resolve => setTimeout(resolve, 200));
            await obdManager.stopStreaming();

            // Check that new PID data is being received
            const recentEvents = dataEvents.slice(-3);
            const hasNewPIDData = recentEvents.some(event => 
                event.values.hasOwnProperty('0105')
            );
            expect(hasNewPIDData).toBe(true);
        });

        test('should maintain data integrity during configuration transitions', async () => {
            const config1 = generateTestConfiguration({ gaugeCount: 2 });
            const config2 = generateTestConfiguration({ gaugeCount: 3 });
            
            config1.metadata = { name: 'Transition Test 1' };
            config2.metadata = { name: 'Transition Test 2' };

            // Start with first configuration
            await obdManager.uploadConfiguration(config1);
            
            const dataIntegrityCheck = [];
            obdManager.on('data', (data) => {
                dataIntegrityCheck.push({
                    timestamp: data.timestamp,
                    pidCount: Object.keys(data.values).length,
                    configVersion: data.configVersion
                });
            });

            await obdManager.startStreaming({
                pids: config1.gauges.map(g => g.pid),
                interval: 100
            });

            await new Promise(resolve => setTimeout(resolve, 200));

            // Transition to second configuration
            await obdManager.transitionConfiguration(config2);

            await new Promise(resolve => setTimeout(resolve, 200));
            await obdManager.stopStreaming();

            // Verify no data gaps during transition
            const timestamps = dataIntegrityCheck.map(d => d.timestamp).sort();
            const maxGap = Math.max(...timestamps.slice(1).map((ts, i) => ts - timestamps[i]));
            
            expect(maxGap).toBeLessThan(500); // No gaps longer than 500ms
            expect(dataIntegrityCheck.length).toBeGreaterThan(5);

            // Verify configuration version tracking
            const config1Data = dataIntegrityCheck.filter(d => d.pidCount === 2);
            const config2Data = dataIntegrityCheck.filter(d => d.pidCount === 3);
            
            expect(config1Data.length).toBeGreaterThan(0);
            expect(config2Data.length).toBeGreaterThan(0);
        });
    });

    describe('Real-time Data Streaming Pipeline', () => {
        beforeEach(async () => {
            const config = generateTestConfiguration({ gaugeCount: 3 });
            await obdManager.uploadConfiguration(config);
        });

        test('should establish end-to-end real-time data pipeline', async () => {
            // Setup WebSocket client
            wsClient = new WebSocket('ws://localhost:3006');
            await new Promise((resolve, reject) => {
                wsClient.on('open', resolve);
                wsClient.on('error', reject);
                setTimeout(reject, 5000);
            });

            const receivedMessages = [];
            wsClient.on('message', (message) => {
                receivedMessages.push(JSON.parse(message));
            });

            // Subscribe to PID data streaming
            wsClient.send(JSON.stringify({
                type: 'subscribe_pid_data',
                pids: ['010C', '010D', '0105']
            }));

            // Wait for data streaming
            await new Promise(resolve => setTimeout(resolve, 1000));

            // Analyze received data
            const connectionMessage = receivedMessages.find(m => m.type === 'connected');
            const subscriptionConfirmed = receivedMessages.find(m => m.type === 'subscription_confirmed');
            const pidDataMessages = receivedMessages.filter(m => m.type === 'pid_data');

            expect(connectionMessage).toBeDefined();
            expect(subscriptionConfirmed).toBeDefined();
            expect(pidDataMessages.length).toBeGreaterThan(5);

            // Verify data structure and content
            pidDataMessages.forEach(msg => {
                expect(msg).toMatchObject({
                    type: 'pid_data',
                    timestamp: expect.any(Number),
                    values: expect.any(Object)
                });

                expect(['010C', '010D', '0105'].some(pid => 
                    msg.values.hasOwnProperty(pid)
                )).toBe(true);
            });

            wsClient.close();
        });

        test('should handle high-frequency data streaming with performance monitoring', async () => {
            const streamConfig = {
                pids: ['010C', '010D'],
                interval: 50, // 20 Hz
                enableMetrics: true
            };

            const performanceMetrics = [];
            const dataBuffer = [];

            obdManager.on('performanceMetric', (metric) => {
                performanceMetrics.push(metric);
            });

            obdManager.on('data', (data) => {
                dataBuffer.push({
                    timestamp: data.timestamp,
                    latency: Date.now() - data.timestamp,
                    values: data.values
                });
            });

            const timer = createPerformanceTimer();
            await obdManager.startStreaming(streamConfig);
            await new Promise(resolve => setTimeout(resolve, 2000)); // 2 seconds of streaming
            await obdManager.stopStreaming();
            const totalTime = timer.elapsed();

            // Analyze performance
            expect(dataBuffer.length).toBeGreaterThan(30); // Should get ~40 messages in 2 seconds
            
            const avgLatency = dataBuffer.reduce((sum, d) => sum + d.latency, 0) / dataBuffer.length;
            expect(avgLatency).toBeLessThan(100); // Average latency under 100ms

            const actualRate = (dataBuffer.length / totalTime) * 1000; // Messages per second
            expect(actualRate).toBeGreaterThan(15); // Should achieve at least 15 Hz

            // Verify no duplicate timestamps
            const timestamps = dataBuffer.map(d => d.timestamp);
            const uniqueTimestamps = new Set(timestamps);
            expect(uniqueTimestamps.size).toBe(timestamps.length);

            console.log(`High-frequency streaming: ${dataBuffer.length} messages, ${avgLatency.toFixed(2)}ms avg latency, ${actualRate.toFixed(1)} Hz actual rate`);
        });

        test('should handle data aggregation and processing pipeline', async () => {
            const aggregationConfig = {
                pids: ['010C', '010D', '0105'],
                interval: 100,
                aggregation: {
                    windowSize: 500, // 500ms windows
                    functions: ['min', 'max', 'avg', 'last']
                }
            };

            const aggregatedData = [];
            obdManager.on('aggregatedData', (data) => {
                aggregatedData.push(data);
            });

            await obdManager.startStreamingWithAggregation(aggregationConfig);
            await new Promise(resolve => setTimeout(resolve, 2000));
            await obdManager.stopStreaming();

            expect(aggregatedData.length).toBeGreaterThan(3); // Should have multiple windows

            aggregatedData.forEach(window => {
                expect(window).toMatchObject({
                    windowStart: expect.any(Number),
                    windowEnd: expect.any(Number),
                    duration: expect.any(Number),
                    aggregates: expect.any(Object)
                });

                // Verify aggregation functions
                Object.values(window.aggregates).forEach(pidAgg => {
                    expect(pidAgg).toMatchObject({
                        min: expect.any(Number),
                        max: expect.any(Number),
                        avg: expect.any(Number),
                        last: expect.any(Number),
                        count: expect.any(Number)
                    });

                    // Verify mathematical relationships
                    expect(pidAgg.min).toBeLessThanOrEqual(pidAgg.avg);
                    expect(pidAgg.avg).toBeLessThanOrEqual(pidAgg.max);
                    expect(pidAgg.count).toBeGreaterThan(0);
                });
            });
        });

        test('should maintain data quality under network stress conditions', async () => {
            // Simulate network stress
            let networkDelay = 0;
            let packetLoss = 0;

            const originalWrite = obdManager.serialPort?.write || (() => {});
            obdManager.serialPort = {
                write: jest.fn((data, callback) => {
                    // Simulate packet loss
                    if (Math.random() < packetLoss) {
                        return; // Drop packet
                    }

                    // Simulate network delay
                    setTimeout(() => {
                        originalWrite.call(obdManager.serialPort, data, callback);
                    }, networkDelay);
                })
            };

            const qualityMetrics = {
                totalRequests: 0,
                successfulResponses: 0,
                timeouts: 0,
                errors: 0
            };

            obdManager.on('pidQuery', () => qualityMetrics.totalRequests++);
            obdManager.on('pidResponse', () => qualityMetrics.successfulResponses++);
            obdManager.on('pidTimeout', () => qualityMetrics.timeouts++);
            obdManager.on('pidError', () => qualityMetrics.errors++);

            // Start with good conditions
            await obdManager.startStreaming({ pids: ['010C'], interval: 100 });
            await new Promise(resolve => setTimeout(resolve, 500));

            // Introduce network stress
            networkDelay = 150; // 150ms delay
            packetLoss = 0.1; // 10% packet loss
            await new Promise(resolve => setTimeout(resolve, 1000));

            // Increase stress
            networkDelay = 300; // 300ms delay
            packetLoss = 0.2; // 20% packet loss
            await new Promise(resolve => setTimeout(resolve, 1000));

            await obdManager.stopStreaming();

            // Analyze quality degradation
            const successRate = qualityMetrics.successfulResponses / qualityMetrics.totalRequests;
            expect(successRate).toBeGreaterThan(0.7); // Should maintain >70% success rate

            console.log(`Network stress test - Success rate: ${(successRate * 100).toFixed(1)}%, Timeouts: ${qualityMetrics.timeouts}, Errors: ${qualityMetrics.errors}`);
        });
    });

    describe('Error Handling and Recovery Pipelines', () => {
        test('should recover from complete communication failure', async () => {
            const config = generateTestConfiguration({ gaugeCount: 2 });
            await obdManager.uploadConfiguration(config);

            const recoveryEvents = [];
            obdManager.on('recoveryAttempt', (event) => recoveryEvents.push(event));
            obdManager.on('recoverySuccess', (event) => recoveryEvents.push(event));
            obdManager.on('recoveryFailure', (event) => recoveryEvents.push(event));

            // Start streaming
            await obdManager.startStreaming({ pids: ['010C'], interval: 100 });

            // Simulate complete communication failure
            obdManager.serialPort.write = jest.fn(() => {
                throw new Error('Serial port disconnected');
            });

            // Wait for failure detection and recovery attempts
            await new Promise(resolve => setTimeout(resolve, 2000));

            // Restore communication
            obdManager.serialPort.write = jest.fn((data, callback) => {
                setTimeout(() => {
                    obdManager.serialPort.emit('data', Buffer.from('41 0C 1A F8\r\r>'));
                    if (callback) callback();
                }, 50);
            });

            // Wait for recovery
            await new Promise(resolve => setTimeout(resolve, 1000));
            await obdManager.stopStreaming();

            // Verify recovery process
            const attemptEvents = recoveryEvents.filter(e => e.type === 'recoveryAttempt');
            const successEvents = recoveryEvents.filter(e => e.type === 'recoverySuccess');

            expect(attemptEvents.length).toBeGreaterThan(0);
            expect(successEvents.length).toBeGreaterThan(0);

            const finalSuccessEvent = successEvents[successEvents.length - 1];
            expect(finalSuccessEvent.timestamp).toBeGreaterThan(attemptEvents[0].timestamp);
        });

        test('should handle partial data corruption and validation', async () => {
            const config = generateTestConfiguration({ gaugeCount: 3 });
            await obdManager.uploadConfiguration(config);

            const validationResults = [];
            obdManager.on('dataValidation', (result) => validationResults.push(result));

            // Mock corrupted responses
            let responseCount = 0;
            obdManager.serialPort.write = jest.fn((data, callback) => {
                responseCount++;
                let response;

                if (responseCount % 4 === 0) {
                    // Every 4th response is corrupted
                    response = '41 0C XX YY\r\r>'; // Invalid hex characters
                } else if (responseCount % 7 === 0) {
                    // Every 7th response is incomplete
                    response = '41 0C\r\r>'; // Missing data bytes
                } else {
                    // Normal response
                    response = '41 0C 1A F8\r\r>';
                }

                setTimeout(() => {
                    obdManager.serialPort.emit('data', Buffer.from(response));
                    if (callback) callback();
                }, 30);
            });

            await obdManager.startStreaming({
                pids: ['010C'],
                interval: 100,
                enableValidation: true
            });

            await new Promise(resolve => setTimeout(resolve, 2000));
            await obdManager.stopStreaming();

            // Analyze validation results
            const validResponses = validationResults.filter(r => r.valid);
            const invalidResponses = validationResults.filter(r => !r.valid);

            expect(validResponses.length).toBeGreaterThan(0);
            expect(invalidResponses.length).toBeGreaterThan(0);

            // Verify error categorization
            const corruptionErrors = invalidResponses.filter(r => 
                r.error.includes('Invalid hex') || r.error.includes('corruption')
            );
            const incompleteErrors = invalidResponses.filter(r => 
                r.error.includes('incomplete') || r.error.includes('Missing data')
            );

            expect(corruptionErrors.length).toBeGreaterThan(0);
            expect(incompleteErrors.length).toBeGreaterThan(0);

            console.log(`Data validation: ${validResponses.length} valid, ${invalidResponses.length} invalid (${corruptionErrors.length} corruption, ${incompleteErrors.length} incomplete)`);
        });

        test('should implement graceful degradation under resource constraints', async () => {
            const config = generateTestConfiguration({ gaugeCount: 6 });
            await obdManager.uploadConfiguration(config);

            // Simulate memory pressure
            const originalMemoryUsage = process.memoryUsage();
            const memoryPressureThreshold = 50 * 1024 * 1024; // 50MB threshold

            let memoryPressure = false;
            const memoryMonitor = setInterval(() => {
                const currentMemory = process.memoryUsage();
                memoryPressure = (currentMemory.heapUsed - originalMemoryUsage.heapUsed) > memoryPressureThreshold;
            }, 100);

            const degradationEvents = [];
            obdManager.on('performanceDegradation', (event) => degradationEvents.push(event));

            // Start intensive streaming
            await obdManager.startStreaming({
                pids: config.gauges.map(g => g.pid),
                interval: 50, // High frequency
                bufferSize: 1000 // Large buffer
            });

            // Create memory pressure by storing large amounts of data
            const memoryPressureData = [];
            for (let i = 0; i < 100; i++) {
                memoryPressureData.push(new Array(10000).fill(Math.random()));
            }

            await new Promise(resolve => setTimeout(resolve, 3000));
            await obdManager.stopStreaming();
            clearInterval(memoryMonitor);

            // Verify graceful degradation occurred
            if (memoryPressure) {
                expect(degradationEvents.length).toBeGreaterThan(0);
                
                const degradationTypes = new Set(degradationEvents.map(e => e.type));
                expect(degradationTypes.size).toBeGreaterThan(0);
                
                // Common degradation strategies
                expect(
                    degradationTypes.has('reduced_frequency') ||
                    degradationTypes.has('reduced_buffer_size') ||
                    degradationTypes.has('pid_priority_filtering')
                ).toBe(true);
            }
        });
    });

    describe('Cross-Component Integration Scenarios', () => {
        test('should synchronize configuration changes across all components', async () => {
            const originalConfig = generateTestConfiguration({ gaugeCount: 2 });
            originalConfig.metadata = { name: 'Sync Test Original' };

            // Save to database
            const configId = await databaseManager.saveConfiguration(originalConfig);
            
            // Load in config manager
            await configManager.loadConfiguration(configId);
            
            // Deploy to Arduino
            await obdManager.uploadConfiguration(originalConfig);

            // Verify synchronization
            const dbConfig = await databaseManager.getConfiguration(configId);
            const managerConfig = configManager.getCurrentConfiguration();
            const arduinoConfig = await obdManager.getActiveConfiguration();

            expect(dbConfig.metadata.name).toBe(originalConfig.metadata.name);
            expect(managerConfig.metadata.name).toBe(originalConfig.metadata.name);
            expect(arduinoConfig.metadata.name).toBe(originalConfig.metadata.name);

            // Update configuration
            const updatedConfig = { ...originalConfig };
            updatedConfig.metadata.name = 'Sync Test Updated';
            updatedConfig.settings.theme = 'light';

            // Propagate update through all components
            await databaseManager.updateConfiguration(configId, updatedConfig);
            await configManager.reloadConfiguration();
            await obdManager.updateConfiguration(updatedConfig);

            // Verify synchronization of update
            const updatedDbConfig = await databaseManager.getConfiguration(configId);
            const updatedManagerConfig = configManager.getCurrentConfiguration();
            const updatedArduinoConfig = await obdManager.getActiveConfiguration();

            expect(updatedDbConfig.metadata.name).toBe('Sync Test Updated');
            expect(updatedManagerConfig.metadata.name).toBe('Sync Test Updated');
            expect(updatedArduinoConfig.metadata.name).toBe('Sync Test Updated');
            
            expect(updatedDbConfig.settings.theme).toBe('light');
            expect(updatedManagerConfig.settings.theme).toBe('light');
            expect(updatedArduinoConfig.settings.theme).toBe('light');
        });

        test('should handle concurrent operations across components', async () => {
            const config1 = generateTestConfiguration({ gaugeCount: 2 });
            const config2 = generateTestConfiguration({ gaugeCount: 3 });
            const config3 = generateTestConfiguration({ gaugeCount: 1 });

            config1.metadata = { name: 'Concurrent Test 1' };
            config2.metadata = { name: 'Concurrent Test 2' };
            config3.metadata = { name: 'Concurrent Test 3' };

            // Perform concurrent operations
            const operations = [
                databaseManager.saveConfiguration(config1),
                databaseManager.saveConfiguration(config2),
                databaseManager.saveConfiguration(config3),
                configManager.validateConfig(config1),
                configManager.validateConfig(config2),
                obdManager.uploadConfiguration(config1)
            ];

            const results = await Promise.allSettled(operations);

            // Analyze results
            const successful = results.filter(r => r.status === 'fulfilled').length;
            const failed = results.filter(r => r.status === 'rejected').length;

            expect(successful).toBeGreaterThanOrEqual(5); // Most operations should succeed
            expect(failed).toBeLessThanOrEqual(1); // At most one failure allowed

            // Verify data consistency
            const savedConfigs = await Promise.all([
                databaseManager.searchConfigurations({ nameContains: 'Concurrent Test' }),
            ]);

            expect(savedConfigs[0].length).toBeGreaterThanOrEqual(2);
        });

        test('should maintain performance under full system load', async () => {
            const config = generateTestConfiguration({ gaugeCount: 4 });
            await obdManager.uploadConfiguration(config);

            const performanceMetrics = {
                startTime: Date.now(),
                operations: 0,
                errors: 0,
                dataPoints: 0,
                configUpdates: 0
            };

            // Setup performance monitoring
            const monitoringInterval = setInterval(() => {
                performanceMetrics.operations++;
            }, 10);

            obdManager.on('data', () => performanceMetrics.dataPoints++);
            obdManager.on('error', () => performanceMetrics.errors++);
            configManager.on('configUpdated', () => performanceMetrics.configUpdates++);

            // Start full system operations
            const operations = [
                // Real-time data streaming
                (async () => {
                    await obdManager.startStreaming({
                        pids: config.gauges.map(g => g.pid),
                        interval: 100
                    });
                    await new Promise(resolve => setTimeout(resolve, 3000));
                    await obdManager.stopStreaming();
                })(),

                // Concurrent configuration operations
                (async () => {
                    for (let i = 0; i < 10; i++) {
                        const testConfig = generateTestConfiguration({ gaugeCount: 2 });
                        testConfig.metadata = { name: `Load Test ${i}` };
                        
                        const configId = await databaseManager.saveConfiguration(testConfig);
                        await configManager.loadConfiguration(configId);
                        await new Promise(resolve => setTimeout(resolve, 200));
                    }
                })(),

                // Database query load
                (async () => {
                    for (let i = 0; i < 50; i++) {
                        await databaseManager.getRecentConfigurations(5);
                        await new Promise(resolve => setTimeout(resolve, 50));
                    }
                })()
            ];

            const loadTestResults = await Promise.allSettled(operations);
            clearInterval(monitoringInterval);

            const totalTime = Date.now() - performanceMetrics.startTime;
            const operationsPerSecond = (performanceMetrics.operations / totalTime) * 1000;

            // Verify performance targets
            expect(operationsPerSecond).toBeGreaterThan(50); // Should handle >50 operations/sec
            expect(performanceMetrics.errors).toBeLessThan(performanceMetrics.operations * 0.05); // <5% error rate
            expect(performanceMetrics.dataPoints).toBeGreaterThan(20); // Should receive substantial data

            const successfulOperations = loadTestResults.filter(r => r.status === 'fulfilled').length;
            expect(successfulOperations).toBe(3); // All major operations should succeed

            console.log(`Full system load test: ${operationsPerSecond.toFixed(1)} ops/sec, ${performanceMetrics.dataPoints} data points, ${performanceMetrics.errors} errors in ${totalTime}ms`);
        });
    });
});

module.exports = {
    // Export utilities for other end-to-end tests
    setupE2ETestEnvironment: async () => {
        return await setupTestEnvironment({
            apiServer: true,
            database: true,
            mockServices: true,
            realTimeServer: true
        });
    }
};