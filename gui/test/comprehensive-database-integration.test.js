/**
 * Database Integration Test Suite
 * 
 * Comprehensive testing of database operations, data persistence,
 * transaction integrity, and data consistency across the GaugeForge system.
 */

const { 
    setupTestEnvironment, 
    teardownTestEnvironment,
    generateTestConfiguration,
    expectValidConfiguration,
    createPerformanceTimer
} = require('./integration-test-utils');

// Database-related imports
const DatabaseManager = require('../modules/database-manager');
const FleetManagementService = require('../modules/fleet-management-service');
const AuditLogger = require('../modules/audit-logger');

describe('Database Integration Test Suite', () => {
    let testEnvironment;
    let databaseManager;
    let fleetService;
    let auditLogger;

    beforeAll(async () => {
        testEnvironment = await setupTestEnvironment({
            database: true,
            mockServices: true
        });

        databaseManager = testEnvironment.services.databaseManager;
        fleetService = new FleetManagementService(databaseManager);
        auditLogger = new AuditLogger(databaseManager);
    });

    afterAll(async () => {
        await teardownTestEnvironment(testEnvironment);
    });

    beforeEach(async () => {
        // Clean up database state before each test
        if (databaseManager && databaseManager.connected) {
            await databaseManager.query('DELETE FROM configurations WHERE test_data = 1');
            await databaseManager.query('DELETE FROM fleet_vehicles WHERE test_data = 1');
            await databaseManager.query('DELETE FROM audit_logs WHERE test_data = 1');
        }
    });

    describe('Database Connection Management', () => {
        test('should establish database connection successfully', async () => {
            expect(databaseManager.connected).toBe(true);
            
            const status = await databaseManager.getConnectionStatus();
            expect(status).toMatchObject({
                connected: true,
                database: expect.any(String),
                host: expect.any(String),
                pool: expect.any(Object)
            });
        });

        test('should handle connection pooling correctly', async () => {
            const concurrentQueries = Array(10).fill().map((_, index) =>
                databaseManager.query('SELECT ? as query_id', [index])
            );

            const results = await Promise.all(concurrentQueries);
            expect(results).toHaveLength(10);
            results.forEach((result, index) => {
                expect(result[0].query_id).toBe(index);
            });
        });

        test('should gracefully handle connection failures', async () => {
            // Simulate connection failure
            const originalConnected = databaseManager.connected;
            databaseManager.connected = false;

            try {
                await databaseManager.query('SELECT 1');
                fail('Expected query to fail with disconnected database');
            } catch (error) {
                expect(error.message).toContain('Database not connected');
            }

            // Restore connection state
            databaseManager.connected = originalConnected;
        });

        test('should implement connection retry logic', async () => {
            const retryCount = 3;
            let attempts = 0;

            const mockQuery = jest.fn().mockImplementation(() => {
                attempts++;
                if (attempts < retryCount) {
                    throw new Error('Connection failed');
                }
                return [{ success: true }];
            });

            // Temporarily replace query method
            const originalQuery = databaseManager.query;
            databaseManager.query = mockQuery;

            try {
                const result = await databaseManager.queryWithRetry('SELECT 1', [], retryCount);
                expect(result[0].success).toBe(true);
                expect(attempts).toBe(retryCount);
            } finally {
                // Restore original method
                databaseManager.query = originalQuery;
            }
        });
    });

    describe('Configuration Data Persistence', () => {
        test('should save and retrieve configuration data', async () => {
            const testConfig = generateTestConfiguration({ gaugeCount: 4 });
            testConfig.metadata = {
                name: 'Test Configuration',
                description: 'Integration test configuration',
                test_data: 1
            };

            // Save configuration
            const configId = await databaseManager.saveConfiguration(testConfig);
            expect(configId).toBeDefined();
            expect(typeof configId).toBe('string');

            // Retrieve configuration
            const retrievedConfig = await databaseManager.getConfiguration(configId);
            expect(retrievedConfig).toBeDefined();
            expectValidConfiguration(retrievedConfig);
            expect(retrievedConfig.metadata.name).toBe('Test Configuration');
            expect(retrievedConfig.gauges).toHaveLength(4);
        });

        test('should handle configuration versioning', async () => {
            const baseConfig = generateTestConfiguration({ gaugeCount: 2 });
            baseConfig.metadata = { name: 'Versioned Config', test_data: 1 };

            // Save initial version
            const configId = await databaseManager.saveConfiguration(baseConfig);
            
            // Update configuration
            const updatedConfig = { ...baseConfig };
            updatedConfig.gauges.push({
                name: 'New Gauge',
                pin_a1: 16, pin_a2: 17, pin_b1: 18, pin_b2: 19,
                pid: '010F',
                min: 0, max: 100
            });

            // Save updated version
            await databaseManager.updateConfiguration(configId, updatedConfig);

            // Retrieve configuration history
            const versions = await databaseManager.getConfigurationVersions(configId);
            expect(versions).toHaveLength(2);
            expect(versions[0].gauges).toHaveLength(2); // Original
            expect(versions[1].gauges).toHaveLength(3); // Updated
        });

        test('should validate configuration data before saving', async () => {
            const invalidConfig = {
                gauges: [
                    {
                        name: 'Invalid Gauge',
                        // Missing required fields
                        pid: 'INVALID_PID'
                    }
                ],
                metadata: { test_data: 1 }
            };

            try {
                await databaseManager.saveConfiguration(invalidConfig);
                fail('Expected validation error for invalid configuration');
            } catch (error) {
                expect(error.message).toContain('validation');
                expect(error.validationErrors).toBeDefined();
                expect(error.validationErrors.length).toBeGreaterThan(0);
            }
        });

        test('should handle concurrent configuration updates', async () => {
            const baseConfig = generateTestConfiguration({ gaugeCount: 2 });
            baseConfig.metadata = { name: 'Concurrent Test', test_data: 1 };

            const configId = await databaseManager.saveConfiguration(baseConfig);

            // Simulate concurrent updates
            const update1 = { ...baseConfig };
            update1.settings.theme = 'light';

            const update2 = { ...baseConfig };
            update2.settings.units = 'imperial';

            const [result1, result2] = await Promise.allSettled([
                databaseManager.updateConfiguration(configId, update1),
                databaseManager.updateConfiguration(configId, update2)
            ]);

            // At least one should succeed
            const successes = [result1, result2].filter(r => r.status === 'fulfilled');
            expect(successes.length).toBeGreaterThan(0);

            // Final config should be consistent
            const finalConfig = await databaseManager.getConfiguration(configId);
            expect(finalConfig.metadata.version).toBeDefined();
        });
    });

    describe('Transaction Management', () => {
        test('should handle database transactions correctly', async () => {
            const config1 = generateTestConfiguration({ gaugeCount: 1 });
            const config2 = generateTestConfiguration({ gaugeCount: 2 });
            config1.metadata = { name: 'Transaction Test 1', test_data: 1 };
            config2.metadata = { name: 'Transaction Test 2', test_data: 1 };

            let savedIds = [];

            await databaseManager.transaction(async (tx) => {
                const id1 = await tx.saveConfiguration(config1);
                const id2 = await tx.saveConfiguration(config2);
                savedIds = [id1, id2];
                
                // Verify configs exist within transaction
                const retrieved1 = await tx.getConfiguration(id1);
                const retrieved2 = await tx.getConfiguration(id2);
                
                expect(retrieved1.metadata.name).toBe('Transaction Test 1');
                expect(retrieved2.metadata.name).toBe('Transaction Test 2');
            });

            // Verify configs persist after transaction commit
            for (const id of savedIds) {
                const config = await databaseManager.getConfiguration(id);
                expect(config).toBeDefined();
            }
        });

        test('should rollback failed transactions', async () => {
            const config = generateTestConfiguration({ gaugeCount: 1 });
            config.metadata = { name: 'Rollback Test', test_data: 1 };

            let configId;

            try {
                await databaseManager.transaction(async (tx) => {
                    configId = await tx.saveConfiguration(config);
                    
                    // Verify config exists within transaction
                    const retrieved = await tx.getConfiguration(configId);
                    expect(retrieved).toBeDefined();
                    
                    // Simulate error to trigger rollback
                    throw new Error('Simulated transaction failure');
                });
                
                fail('Expected transaction to fail and throw error');
            } catch (error) {
                expect(error.message).toBe('Simulated transaction failure');
            }

            // Verify config was rolled back and doesn't exist
            try {
                await databaseManager.getConfiguration(configId);
                fail('Expected configuration to not exist after rollback');
            } catch (error) {
                expect(error.message).toContain('not found');
            }
        });

        test('should handle nested transactions', async () => {
            const outerConfig = generateTestConfiguration({ gaugeCount: 1 });
            const innerConfig = generateTestConfiguration({ gaugeCount: 2 });
            outerConfig.metadata = { name: 'Outer Transaction', test_data: 1 };
            innerConfig.metadata = { name: 'Inner Transaction', test_data: 1 };

            let outerConfigId, innerConfigId;

            await databaseManager.transaction(async (outerTx) => {
                outerConfigId = await outerTx.saveConfiguration(outerConfig);

                await outerTx.transaction(async (innerTx) => {
                    innerConfigId = await innerTx.saveConfiguration(innerConfig);
                    
                    // Both configs should be accessible
                    const outer = await innerTx.getConfiguration(outerConfigId);
                    const inner = await innerTx.getConfiguration(innerConfigId);
                    
                    expect(outer.metadata.name).toBe('Outer Transaction');
                    expect(inner.metadata.name).toBe('Inner Transaction');
                });
            });

            // Both configs should persist after nested transactions
            const outer = await databaseManager.getConfiguration(outerConfigId);
            const inner = await databaseManager.getConfiguration(innerConfigId);
            
            expect(outer).toBeDefined();
            expect(inner).toBeDefined();
        });
    });

    describe('Fleet Management Integration', () => {
        test('should manage fleet vehicles and configurations', async () => {
            // Create test vehicles
            const vehicle1 = {
                name: 'Test Vehicle 1',
                vin: 'TEST123456789ABCD',
                year: 2020,
                make: 'Chevrolet',
                model: 'Cobalt',
                metadata: { test_data: 1 }
            };

            const vehicle2 = {
                name: 'Test Vehicle 2', 
                vin: 'TEST987654321EFGH',
                year: 2019,
                make: 'GM',
                model: 'Cobalt SS',
                metadata: { test_data: 1 }
            };

            // Add vehicles to fleet
            const vehicleId1 = await fleetService.addVehicle(vehicle1);
            const vehicleId2 = await fleetService.addVehicle(vehicle2);

            expect(vehicleId1).toBeDefined();
            expect(vehicleId2).toBeDefined();

            // Create configurations for vehicles
            const config1 = generateTestConfiguration({ gaugeCount: 3 });
            const config2 = generateTestConfiguration({ gaugeCount: 4 });
            
            config1.metadata = { name: 'Vehicle 1 Config', test_data: 1 };
            config2.metadata = { name: 'Vehicle 2 Config', test_data: 1 };

            const configId1 = await databaseManager.saveConfiguration(config1);
            const configId2 = await databaseManager.saveConfiguration(config2);

            // Assign configurations to vehicles
            await fleetService.assignConfiguration(vehicleId1, configId1);
            await fleetService.assignConfiguration(vehicleId2, configId2);

            // Retrieve fleet summary
            const fleetSummary = await fleetService.getFleetSummary();
            
            expect(fleetSummary.totalVehicles).toBeGreaterThanOrEqual(2);
            expect(fleetSummary.vehicles).toContainEqual(
                expect.objectContaining({
                    id: vehicleId1,
                    name: 'Test Vehicle 1',
                    configurationId: configId1
                })
            );
        });

        test('should handle fleet data synchronization', async () => {
            const vehicle = {
                name: 'Sync Test Vehicle',
                vin: 'SYNC123456789ABCD',
                metadata: { test_data: 1 }
            };

            const vehicleId = await fleetService.addVehicle(vehicle);

            // Simulate data updates from vehicle
            const dataUpdate = {
                timestamp: new Date().toISOString(),
                data: {
                    rpm: 2500,
                    speed: 65,
                    coolantTemp: 85,
                    fuelLevel: 75
                },
                location: {
                    latitude: 40.7128,
                    longitude: -74.0060
                }
            };

            await fleetService.updateVehicleData(vehicleId, dataUpdate);

            // Retrieve updated vehicle data
            const vehicleData = await fleetService.getVehicleData(vehicleId);
            
            expect(vehicleData.lastUpdate).toBeDefined();
            expect(vehicleData.data.rpm).toBe(2500);
            expect(vehicleData.data.speed).toBe(65);
            expect(vehicleData.location).toEqual(dataUpdate.location);
        });

        test('should handle fleet reporting and analytics', async () => {
            // Create multiple vehicles with data
            const vehicles = [];
            for (let i = 0; i < 5; i++) {
                const vehicle = {
                    name: `Analytics Vehicle ${i + 1}`,
                    vin: `ANALYTICS${i.toString().padStart(10, '0')}`,
                    metadata: { test_data: 1 }
                };

                const vehicleId = await fleetService.addVehicle(vehicle);
                vehicles.push(vehicleId);

                // Add some historical data
                for (let j = 0; j < 10; j++) {
                    const dataPoint = {
                        timestamp: new Date(Date.now() - j * 3600000).toISOString(), // 1 hour intervals
                        data: {
                            rpm: Math.floor(Math.random() * 6000),
                            speed: Math.floor(Math.random() * 120),
                            fuelLevel: Math.floor(Math.random() * 100)
                        }
                    };

                    await fleetService.updateVehicleData(vehicleId, dataPoint);
                }
            }

            // Generate fleet analytics report
            const analyticsReport = await fleetService.generateAnalyticsReport({
                vehicles,
                timeRange: {
                    start: new Date(Date.now() - 24 * 3600000).toISOString(), // 24 hours ago
                    end: new Date().toISOString()
                },
                metrics: ['rpm', 'speed', 'fuelLevel']
            });

            expect(analyticsReport).toMatchObject({
                summary: {
                    totalVehicles: 5,
                    totalDataPoints: expect.any(Number),
                    timeRange: expect.any(Object)
                },
                metrics: {
                    rpm: expect.objectContaining({
                        average: expect.any(Number),
                        min: expect.any(Number),
                        max: expect.any(Number)
                    }),
                    speed: expect.any(Object),
                    fuelLevel: expect.any(Object)
                },
                trends: expect.any(Array)
            });
        });
    });

    describe('Audit Logging Integration', () => {
        test('should log configuration changes', async () => {
            const config = generateTestConfiguration({ gaugeCount: 2 });
            config.metadata = { name: 'Audit Test Config', test_data: 1 };

            // Save configuration (should generate audit log)
            const configId = await databaseManager.saveConfiguration(config);

            // Verify audit log was created
            const auditLogs = await auditLogger.getAuditLogs({
                entityType: 'configuration',
                entityId: configId,
                limit: 10
            });

            expect(auditLogs.length).toBeGreaterThan(0);
            
            const createLog = auditLogs.find(log => log.action === 'CREATE');
            expect(createLog).toMatchObject({
                action: 'CREATE',
                entityType: 'configuration',
                entityId: configId,
                userId: expect.any(String),
                timestamp: expect.any(String),
                details: expect.any(Object)
            });
        });

        test('should track user activity across operations', async () => {
            const userId = 'test-user-123';
            const sessionId = `session-${Date.now()}`;

            // Perform multiple operations as the user
            const config1 = generateTestConfiguration({ gaugeCount: 1 });
            const config2 = generateTestConfiguration({ gaugeCount: 2 });
            
            config1.metadata = { name: 'User Activity Test 1', test_data: 1 };
            config2.metadata = { name: 'User Activity Test 2', test_data: 1 };

            // Set audit context for tracking
            auditLogger.setContext({ userId, sessionId });

            const configId1 = await databaseManager.saveConfiguration(config1);
            const configId2 = await databaseManager.saveConfiguration(config2);
            
            // Update one of the configurations
            config1.settings.theme = 'light';
            await databaseManager.updateConfiguration(configId1, config1);

            // Retrieve user activity log
            const userActivity = await auditLogger.getUserActivity(userId, {
                timeRange: {
                    start: new Date(Date.now() - 3600000).toISOString(), // 1 hour ago
                    end: new Date().toISOString()
                }
            });

            expect(userActivity.sessions).toContainEqual(
                expect.objectContaining({
                    sessionId,
                    actions: expect.arrayContaining([
                        expect.objectContaining({ action: 'CREATE', entityType: 'configuration' }),
                        expect.objectContaining({ action: 'UPDATE', entityType: 'configuration' })
                    ])
                })
            );

            expect(userActivity.summary.totalActions).toBeGreaterThanOrEqual(3);
        });

        test('should maintain audit trail integrity', async () => {
            const config = generateTestConfiguration({ gaugeCount: 1 });
            config.metadata = { name: 'Integrity Test', test_data: 1 };

            const configId = await databaseManager.saveConfiguration(config);

            // Perform several operations
            config.settings.units = 'imperial';
            await databaseManager.updateConfiguration(configId, config);

            config.gauges[0].name = 'Updated Gauge';
            await databaseManager.updateConfiguration(configId, config);

            // Retrieve complete audit trail
            const auditTrail = await auditLogger.getAuditTrail('configuration', configId);

            expect(auditTrail).toHaveLength(3); // CREATE + 2 UPDATEs
            
            // Verify chronological ordering
            const timestamps = auditTrail.map(log => new Date(log.timestamp));
            const sortedTimestamps = [...timestamps].sort();
            expect(timestamps).toEqual(sortedTimestamps);

            // Verify audit hashes/signatures for integrity
            auditTrail.forEach(log => {
                expect(log.hash).toBeDefined();
                expect(log.previousHash).toBeDefined();
                
                // Verify hash calculation
                const calculatedHash = auditLogger.calculateHash(log);
                expect(log.hash).toBe(calculatedHash);
            });
        });

        test('should support audit log querying and filtering', async () => {
            // Create test data with different types and actions
            const userId1 = 'user1';
            const userId2 = 'user2';

            auditLogger.setContext({ userId: userId1 });
            const config1 = generateTestConfiguration({ gaugeCount: 1 });
            config1.metadata = { name: 'Query Test 1', test_data: 1 };
            const configId1 = await databaseManager.saveConfiguration(config1);

            auditLogger.setContext({ userId: userId2 });
            const config2 = generateTestConfiguration({ gaugeCount: 2 });
            config2.metadata = { name: 'Query Test 2', test_data: 1 };
            const configId2 = await databaseManager.saveConfiguration(config2);

            // Test filtering by user
            const user1Logs = await auditLogger.getAuditLogs({
                userId: userId1,
                limit: 10
            });

            expect(user1Logs.every(log => log.userId === userId1)).toBe(true);

            // Test filtering by action type
            const createLogs = await auditLogger.getAuditLogs({
                action: 'CREATE',
                limit: 10
            });

            expect(createLogs.every(log => log.action === 'CREATE')).toBe(true);

            // Test filtering by time range
            const recentLogs = await auditLogger.getAuditLogs({
                timeRange: {
                    start: new Date(Date.now() - 300000).toISOString(), // 5 minutes ago
                    end: new Date().toISOString()
                },
                limit: 20
            });

            expect(recentLogs.length).toBeGreaterThan(0);
            recentLogs.forEach(log => {
                const logTime = new Date(log.timestamp);
                expect(logTime.getTime()).toBeGreaterThan(Date.now() - 300000);
            });
        });
    });

    describe('Performance and Scalability', () => {
        test('should handle large dataset operations efficiently', async () => {
            const timer = createPerformanceTimer();

            // Create 100 test configurations
            const configs = [];
            for (let i = 0; i < 100; i++) {
                const config = generateTestConfiguration({ 
                    gaugeCount: Math.floor(Math.random() * 6) + 1 
                });
                config.metadata = { 
                    name: `Performance Test Config ${i}`, 
                    index: i,
                    test_data: 1 
                };
                configs.push(config);
            }

            // Batch save configurations
            const configIds = await databaseManager.batchSaveConfigurations(configs);
            
            const saveTime = timer.elapsed();
            expect(saveTime).toBeLessThan(5000); // Should complete within 5 seconds
            expect(configIds).toHaveLength(100);

            // Batch retrieve configurations
            timer.reset();
            const retrievedConfigs = await databaseManager.batchGetConfigurations(configIds);
            
            const retrieveTime = timer.elapsed();
            expect(retrieveTime).toBeLessThan(2000); // Should complete within 2 seconds
            expect(retrievedConfigs).toHaveLength(100);

            // Verify data integrity
            retrievedConfigs.forEach((config, index) => {
                expect(config.metadata.index).toBe(index);
                expectValidConfiguration(config);
            });
        });

        test('should optimize database queries for common operations', async () => {
            // Create test data
            const configs = [];
            for (let i = 0; i < 50; i++) {
                const config = generateTestConfiguration({ gaugeCount: 3 });
                config.metadata = { 
                    name: `Query Optimization Test ${i}`,
                    category: i % 5 === 0 ? 'premium' : 'standard',
                    test_data: 1
                };
                const configId = await databaseManager.saveConfiguration(config);
                configs.push({ id: configId, ...config });
            }

            // Test query optimization for common filters
            const timer = createPerformanceTimer();

            // Search by name (should use index)
            const searchResults = await databaseManager.searchConfigurations({
                nameContains: 'Optimization',
                limit: 20
            });

            const searchTime = timer.elapsed();
            expect(searchTime).toBeLessThan(100); // Should be very fast with index
            expect(searchResults.length).toBe(20); // Limited results

            // Filter by category (should use index)
            timer.reset();
            const categoryResults = await databaseManager.getConfigurationsByCategory('premium');
            
            const categoryTime = timer.elapsed();
            expect(categoryTime).toBeLessThan(100); // Should be very fast
            expect(categoryResults.length).toBeGreaterThan(0);
            
            categoryResults.forEach(config => {
                expect(config.metadata.category).toBe('premium');
            });
        });

        test('should maintain performance under concurrent load', async () => {
            const concurrentOperations = 50;
            const operationsPerType = Math.floor(concurrentOperations / 3);

            // Create mixed concurrent operations
            const operations = [];

            // Read operations
            for (let i = 0; i < operationsPerType; i++) {
                operations.push(async () => {
                    const configs = await databaseManager.getRecentConfigurations(10);
                    return { type: 'read', count: configs.length };
                });
            }

            // Write operations
            for (let i = 0; i < operationsPerType; i++) {
                operations.push(async () => {
                    const config = generateTestConfiguration({ gaugeCount: 2 });
                    config.metadata = { 
                        name: `Concurrent Test ${i}`, 
                        test_data: 1 
                    };
                    const configId = await databaseManager.saveConfiguration(config);
                    return { type: 'write', configId };
                });
            }

            // Update operations
            for (let i = 0; i < operationsPerType; i++) {
                operations.push(async () => {
                    // Get a random existing config to update
                    const configs = await databaseManager.getRecentConfigurations(5);
                    if (configs.length > 0) {
                        const config = configs[0];
                        config.settings.lastModified = new Date().toISOString();
                        await databaseManager.updateConfiguration(config.id, config);
                        return { type: 'update', configId: config.id };
                    }
                    return { type: 'update', skipped: true };
                });
            }

            // Execute all operations concurrently
            const timer = createPerformanceTimer();
            const results = await Promise.allSettled(operations.map(op => op()));
            const totalTime = timer.elapsed();

            // Analyze results
            const successful = results.filter(r => r.status === 'fulfilled').length;
            const failed = results.filter(r => r.status === 'rejected').length;

            expect(successful).toBeGreaterThan(concurrentOperations * 0.9); // 90% success rate
            expect(totalTime).toBeLessThan(10000); // Complete within 10 seconds
            expect(failed).toBeLessThan(concurrentOperations * 0.1); // Less than 10% failures

            console.log(`Concurrent load test: ${successful}/${concurrentOperations} operations successful in ${totalTime}ms`);
        });
    });

    describe('Data Consistency and Recovery', () => {
        test('should maintain referential integrity', async () => {
            // Create vehicle and configuration with relationship
            const vehicle = {
                name: 'Integrity Test Vehicle',
                vin: 'INTEGRITY123456789',
                metadata: { test_data: 1 }
            };

            const config = generateTestConfiguration({ gaugeCount: 2 });
            config.metadata = { name: 'Integrity Test Config', test_data: 1 };

            const vehicleId = await fleetService.addVehicle(vehicle);
            const configId = await databaseManager.saveConfiguration(config);

            // Create relationship
            await fleetService.assignConfiguration(vehicleId, configId);

            // Attempt to delete configuration that has references
            try {
                await databaseManager.deleteConfiguration(configId);
                fail('Expected referential integrity constraint to prevent deletion');
            } catch (error) {
                expect(error.message).toContain('referential integrity');
            }

            // Remove relationship first
            await fleetService.unassignConfiguration(vehicleId);

            // Now deletion should succeed
            await databaseManager.deleteConfiguration(configId);

            // Verify configuration is deleted
            try {
                await databaseManager.getConfiguration(configId);
                fail('Expected configuration to be deleted');
            } catch (error) {
                expect(error.message).toContain('not found');
            }
        });

        test('should handle database backup and restore', async () => {
            // Create test data
            const originalConfig = generateTestConfiguration({ gaugeCount: 3 });
            originalConfig.metadata = { name: 'Backup Test Config', test_data: 1 };
            
            const configId = await databaseManager.saveConfiguration(originalConfig);

            // Create backup
            const backupData = await databaseManager.createBackup({
                tables: ['configurations', 'audit_logs'],
                format: 'json'
            });

            expect(backupData).toBeDefined();
            expect(backupData.metadata.timestamp).toBeDefined();
            expect(backupData.data.configurations.length).toBeGreaterThan(0);

            // Simulate data loss
            await databaseManager.query('DELETE FROM configurations WHERE test_data = 1');

            // Verify data is gone
            try {
                await databaseManager.getConfiguration(configId);
                fail('Expected configuration to be deleted');
            } catch (error) {
                expect(error.message).toContain('not found');
            }

            // Restore from backup
            await databaseManager.restoreFromBackup(backupData);

            // Verify data is restored
            const restoredConfig = await databaseManager.getConfiguration(configId);
            expect(restoredConfig.metadata.name).toBe('Backup Test Config');
            expectValidConfiguration(restoredConfig);
        });

        test('should validate data consistency across related tables', async () => {
            // Create comprehensive test scenario
            const vehicle = {
                name: 'Consistency Test Vehicle',
                vin: 'CONSISTENCY123456',
                metadata: { test_data: 1 }
            };

            const config = generateTestConfiguration({ gaugeCount: 2 });
            config.metadata = { name: 'Consistency Test Config', test_data: 1 };

            const vehicleId = await fleetService.addVehicle(vehicle);
            const configId = await databaseManager.saveConfiguration(config);

            await fleetService.assignConfiguration(vehicleId, configId);

            // Run consistency check
            const consistencyReport = await databaseManager.checkDataConsistency();

            expect(consistencyReport).toMatchObject({
                timestamp: expect.any(String),
                checks: expect.arrayContaining([
                    expect.objectContaining({
                        name: 'referential_integrity',
                        status: 'passed',
                        details: expect.any(Object)
                    }),
                    expect.objectContaining({
                        name: 'data_validation',
                        status: 'passed'
                    })
                ]),
                summary: {
                    totalChecks: expect.any(Number),
                    passed: expect.any(Number),
                    failed: 0,
                    warnings: expect.any(Number)
                }
            });

            expect(consistencyReport.summary.failed).toBe(0);
        });
    });
});

module.exports = {
    // Export test utilities specific to database integration
    setupDatabaseTestEnvironment: async (options = {}) => {
        return await setupTestEnvironment({
            database: true,
            mockServices: true,
            ...options
        });
    }
};