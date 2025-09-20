/**
 * Alert System Integration Test
 * Tests the integration between OBD Manager and Alert System
 * Run with: node test-alert-integration.js
 */

const { AdvancedAlertSystem } = require('./modules/advanced-alert-system');
const EnhancedOBDManager = require('./enhanced-obd-manager');

class AlertIntegrationTest {
    constructor() {
        this.alertSystem = null;
        this.obdManager = null;
        this.testResults = [];
    }

    async runAllTests() {
        console.log('🚀 Starting Alert System Integration Tests...\n');

        await this.testDataSourceRegistration();
        await this.testRealTimeAlertTriggering();
        await this.testAlertConditionManagement();
        await this.testDataMonitoringIntegration();

        this.printResults();
    }

    async testDataSourceRegistration() {
        console.log('📊 Test 1: Data Source Registration');
        
        try {
            // Initialize components
            this.alertSystem = new AdvancedAlertSystem({
                maxActiveAlerts: 10,
                evaluationInterval: 100
            });

            this.obdManager = new EnhancedOBDManager();

            // Register OBD manager as data source
            this.alertSystem.registerDataSource('obd', this.obdManager);

            // Verify registration (check internal dataSources map)
            const isRegistered = this.alertSystem.dataSources.has('obd');

            if (isRegistered) {
                this.logTest('Data Source Registration', true, 'OBD Manager successfully registered');
            } else {
                this.logTest('Data Source Registration', false, 'OBD Manager not found in registered sources');
            }

        } catch (error) {
            this.logTest('Data Source Registration', false, error.message);
        }
    }

    async testRealTimeAlertTriggering() {
        console.log('⚠️  Test 2: Real-time Alert Triggering');
        
        try {
            // Create a high coolant temperature alert using addCondition
            const alertCondition = {
                id: 'high-coolant-temp',
                name: 'High Coolant Temperature',
                description: 'Coolant temperature exceeds safe limit',
                pidId: '05',
                dataSource: 'obd',
                type: 'threshold',
                operator: '>',
                threshold: 90,
                severity: 'warning',
                enabled: true,
                message: 'Coolant temperature is critically high'
            };

            // Add condition to alert system
            this.alertSystem.addCondition(alertCondition);
            
            // Verify condition was added
            const hasCondition = this.alertSystem.conditions.has('high-coolant-temp');
            
            if (hasCondition) {
                this.logTest('Alert Condition Creation', true, 'Coolant temperature alert created');
                
                // Mock the OBD manager to return high temperature data
                this.obdManager.getCurrentData = () => {
                    return {
                        '05': {
                            pid: '05',
                            name: 'Coolant Temperature',
                            value: 95, // Above threshold of 90
                            unit: '°C',
                            timestamp: Date.now()
                        }
                    };
                };
                
                // Start monitoring
                this.alertSystem.startMonitoring();
                
                // Wait for one evaluation cycle
                await this.delay(this.alertSystem.config.evaluationInterval + 100);

                // Check if any alerts are active
                const activeAlertsCount = this.alertSystem.activeAlerts.size;

                // Stop monitoring
                this.alertSystem.stopMonitoring();

                if (activeAlertsCount > 0) {
                    this.logTest('Real-time Alert Triggering', true, `${activeAlertsCount} alert(s) triggered by mock data`);
                } else {
                    this.logTest('Real-time Alert Triggering', false, 'No alerts were triggered - check threshold evaluation');
                }

            } else {
                this.logTest('Real-time Alert Triggering', false, 'Failed to add alert condition');
            }

        } catch (error) {
            this.logTest('Real-time Alert Triggering', false, error.message);
        }
    }

    async testAlertConditionManagement() {
        console.log('⚙️  Test 3: Alert Condition Management');
        
        try {
            // Test creating multiple conditions using addCondition
            const conditions = [
                {
                    id: 'high-rpm',
                    name: 'High RPM',
                    pidId: '0C',
                    dataSource: 'obd',
                    type: 'threshold',
                    operator: '>',
                    threshold: 6000,
                    severity: 'warning'
                },
                {
                    id: 'low-fuel',
                    name: 'Low Fuel Level',
                    pidId: '2F',
                    dataSource: 'obd',
                    type: 'threshold',
                    operator: '<',
                    threshold: 10,
                    severity: 'critical'
                }
            ];

            let addedCount = 0;
            for (const condition of conditions) {
                try {
                    this.alertSystem.addCondition(condition);
                    addedCount++;
                } catch (error) {
                    console.warn(`Failed to add condition ${condition.id}:`, error.message);
                }
            }

            // Check internal conditions map
            const totalConditions = this.alertSystem.conditions.size;
            
            if (addedCount === conditions.length && totalConditions >= conditions.length) {
                this.logTest('Alert Condition Management', true, `Added ${addedCount} conditions successfully (${totalConditions} total)`);
            } else {
                this.logTest('Alert Condition Management', false, `Only added ${addedCount}/${conditions.length} conditions`);
            }

        } catch (error) {
            this.logTest('Alert Condition Management', false, error.message);
        }
    }

    async testDataMonitoringIntegration() {
        console.log('📡 Test 4: Data Monitoring Integration');
        
        try {
            // Test OBD manager data source capabilities
            const dataSourceInfo = this.obdManager.getDataSourceInfo();
            const availableDataPoints = this.obdManager.getAvailableDataPoints();

            if (dataSourceInfo && availableDataPoints.length > 0) {
                this.logTest('Data Source Info', true, `Data source provides ${availableDataPoints.length} data points`);
                
                // Test data monitoring start
                const mockPIDs = [
                    { pid: '05', name: 'Coolant Temperature', unit: '°C' },
                    { pid: '0C', name: 'Engine RPM', unit: 'rpm' }
                ];

                this.obdManager.startDataMonitoring(mockPIDs, 500);
                
                if (this.obdManager.dataSource.isMonitoring) {
                    this.logTest('Data Monitoring Start', true, 'Data monitoring started successfully');
                    
                    // Stop monitoring
                    this.obdManager.stopDataMonitoring();
                    
                    if (!this.obdManager.dataSource.isMonitoring) {
                        this.logTest('Data Monitoring Stop', true, 'Data monitoring stopped successfully');
                    } else {
                        this.logTest('Data Monitoring Stop', false, 'Failed to stop data monitoring');
                    }
                } else {
                    this.logTest('Data Monitoring Start', false, 'Failed to start data monitoring');
                }

            } else {
                this.logTest('Data Monitoring Integration', false, 'Data source info or data points not available');
            }

        } catch (error) {
            this.logTest('Data Monitoring Integration', false, error.message);
        }
    }

    logTest(testName, passed, message) {
        const status = passed ? '✅ PASS' : '❌ FAIL';
        console.log(`  ${status}: ${testName} - ${message}`);
        this.testResults.push({ testName, passed, message });
    }

    printResults() {
        console.log('\n📋 Test Results Summary:');
        console.log('========================');
        
        const passed = this.testResults.filter(t => t.passed).length;
        const total = this.testResults.length;
        
        console.log(`Total Tests: ${total}`);
        console.log(`Passed: ${passed}`);
        console.log(`Failed: ${total - passed}`);
        console.log(`Success Rate: ${Math.round((passed / total) * 100)}%`);
        
        if (passed === total) {
            console.log('\n🎉 All tests passed! Alert system integration is working correctly.');
        } else {
            console.log('\n⚠️  Some tests failed. Please check the implementation.');
        }
    }

    delay(ms) {
        return new Promise(resolve => setTimeout(resolve, ms));
    }
}

// Run tests if called directly
if (require.main === module) {
    const test = new AlertIntegrationTest();
    test.runAllTests().catch(error => {
        console.error('Test execution failed:', error);
        process.exit(1);
    });
}

module.exports = AlertIntegrationTest;