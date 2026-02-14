/**
 * Complete User Journey E2E Tests
 * Tests all critical user workflows from start to finish
 */

const { test, expect } = require('@playwright/test');
const { _electron as electron } = require('playwright');
const path = require('path');

const { GaugeForgeApp } = require('../page-objects/gaugeforge-app');
const { ConfigurationPage } = require('../page-objects/configuration-page');

// Test data
const testConfigurations = {
    beginner: {
        general: {
            projectName: 'My First Gauge Cluster',
            arduinoBoard: 'nano',
            baudRate: '9600'
        },
        gauges: [
            {
                type: 'speedometer',
                pid: 'VEHICLE_SPEED',
                pins: [2, 3, 4, 5],
                range: { min: 0, max: 160 }
            }
        ],
        obd: {
            connectionType: 'serial',
            serialPort: 'COM3',
            baudRate: '38400',
            protocol: 'ISO9141',
            testConnection: true
        }
    },
    advanced: {
        general: {
            projectName: 'Professional Racing Dashboard',
            arduinoBoard: 'mega',
            baudRate: '115200'
        },
        gauges: [
            {
                type: 'tachometer',
                pid: 'ENGINE_RPM',
                pins: [2, 3, 4, 5],
                range: { min: 0, max: 8000 }
            },
            {
                type: 'speedometer',
                pid: 'VEHICLE_SPEED',
                pins: [6, 7, 8, 9],
                range: { min: 0, max: 200 }
            },
            {
                type: 'temperature',
                pid: 'ENGINE_COOLANT_TEMP',
                pins: [10, 11, 12, 13],
                range: { min: 60, max: 120 }
            }
        ],
        calculatedPids: [
            {
                name: 'Power_to_Weight',
                formula: '(ENGINE_RPM * THROTTLE_POS) / 100',
                testData: { ENGINE_RPM: 3000, THROTTLE_POS: 75 }
            }
        ],
        obd: {
            connectionType: 'bluetooth',
            baudRate: '38400',
            protocol: 'CAN',
            timeout: 5000,
            testConnection: true
        }
    }
};

test.describe('Complete User Journey Tests', () => {
    let electronApp;
    let page;
    let app;
    let configPage;

    test.beforeAll(async () => {
        // Launch Electron app
        electronApp = await electron.launch({
            args: [path.join(__dirname, '../../main.js')],
            env: {
                NODE_ENV: 'test',
                ELECTRON_IS_DEV: '0',
                PLAYWRIGHT_TEST: '1'
            }
        });
        
        // Get the main window
        page = await electronApp.firstWindow();
        
        // Initialize page objects
        app = new GaugeForgeApp(page);
        configPage = new ConfigurationPage(page);
        
        // Setup console capture
        app.setupConsoleCapture();
        configPage.setupConsoleCapture();
    });

    test.afterAll(async () => {
        if (electronApp) {
            await electronApp.close();
        }
    });

    test.beforeEach(async () => {
        // Clear any existing state
        await page.evaluate(() => {
            localStorage.clear();
            sessionStorage.clear();
        });
        
        // Reset to initial state
        await app.waitForAppReady();
    });

    test.describe('First-Time User Experience', () => {
        test('should provide smooth onboarding for new users', async () => {
            await test.step('Application launches successfully', async () => {
                await app.expectApplicationLaunched();
                await app.takeScreenshot('onboarding-01-launch');
            });

            await test.step('User can access welcome guidance', async () => {
                // Check if welcome tour or getting started guide is available
                const welcomeElements = page.locator('.welcome, .getting-started, .tour');
                const hasWelcome = await welcomeElements.count() > 0;
                
                if (hasWelcome) {
                    await expect(welcomeElements.first()).toBeVisible();
                    await app.takeScreenshot('onboarding-02-welcome');
                }
            });

            await test.step('User can load default configuration', async () => {
                await app.loadDefaults();
                await app.takeScreenshot('onboarding-03-defaults');
                
                // Verify default configuration is loaded
                const fileName = await app.getCurrentFileName();
                expect(fileName).toContain('default');
            });

            await test.step('User can navigate all sections', async () => {
                const navigationResults = await app.testCompleteNavigation();
                
                // Verify all sections are accessible
                for (const [section, result] of Object.entries(navigationResults)) {
                    expect(result.success).toBe(true);
                }
            });

            await test.step('No errors during onboarding', async () => {
                app.expectNoConsoleErrors();
                await app.expectNoErrors();
            });
        });

        test('should handle beginner configuration workflow', async () => {
            const config = testConfigurations.beginner;

            await test.step('Set basic project information', async () => {
                await app.navigateToGeneralSection();
                await configPage.setProjectName(config.general.projectName);
                await configPage.selectArduinoBoard(config.general.arduinoBoard);
                await configPage.setBaudRate(config.general.baudRate);
                
                await app.takeScreenshot('beginner-01-general-config');
            });

            await test.step('Add first gauge', async () => {
                await app.navigateToGaugesSection();
                const gauge = await configPage.addNewGauge(config.gauges[0]);
                
                expect(gauge).toBeTruthy();
                await app.takeScreenshot('beginner-02-gauge-added');
            });

            await test.step('Validate pin assignments', async () => {
                const validation = await configPage.validatePinConflicts();
                expect(validation.hasConflicts).toBe(false);
            });

            await test.step('Configure OBD connection', async () => {
                await app.navigateToOBDSection();
                await configPage.configureOBDConnection(config.obd);
                
                await app.takeScreenshot('beginner-03-obd-config');
            });

            await test.step('Save configuration', async () => {
                await app.saveConfiguration();
                await app.expectConfigurationModified(false);
                
                await app.takeScreenshot('beginner-04-saved');
            });

            await test.step('Validate complete configuration', async () => {
                const validation = await configPage.validateCompleteConfiguration();
                expect(validation.overall).toBe('pass');
            });
        });
    });

    test.describe('Advanced User Workflows', () => {
        test('should handle complex multi-gauge configuration', async () => {
            const config = testConfigurations.advanced;

            await test.step('Create professional-grade configuration', async () => {
                const workflow = await configPage.createCompleteConfiguration(config);
                expect(workflow.length).toBeGreaterThan(4);
                
                // Verify workflow completed successfully
                expect(workflow[workflow.length - 1]).toContain('completed');
            });

            await test.step('Test calculated PID creation', async () => {
                await app.navigateToCalculatedPidsSection();
                
                for (const pidConfig of config.calculatedPids) {
                    await configPage.createCalculatedPid(pidConfig);
                }
                
                await app.takeScreenshot('advanced-01-calculated-pids');
            });

            await test.step('Verify complex pin assignments', async () => {
                await app.navigateToGaugesSection();
                const gauges = await configPage.getAllGauges();
                
                // Should have multiple gauges
                expect(gauges.length).toBe(config.gauges.length);
                
                // Verify no pin conflicts
                const validation = await configPage.validatePinConflicts();
                expect(validation.hasConflicts).toBe(false);
            });

            await test.step('Test real-time preview functionality', async () => {
                // Navigate to live data section
                await app.navigateToLiveDataSection();
                
                // Inject mock data for testing
                await app.injectMockData({
                    ENGINE_RPM: 2500,
                    VEHICLE_SPEED: 65,
                    ENGINE_COOLANT_TEMP: 95
                });
                
                await app.takeScreenshot('advanced-02-live-preview');
                
                // Verify gauges respond to mock data
                const gaugeResponses = await page.evaluate(() => {
                    // This would check if gauges update with mock data
                    return document.querySelectorAll('.gauge-preview .needle').length > 0;
                });
                
                expect(gaugeResponses).toBe(true);
            });
        });

        test('should handle professional diagnostic workflow', async () => {
            await test.step('Access diagnostic dashboard', async () => {
                await app.openDiagnosticDashboard();
                
                // Verify diagnostic tools are available
                const diagnosticTools = page.locator('.diagnostic-tool');
                await expect(diagnosticTools.first()).toBeVisible();
                
                await app.takeScreenshot('professional-01-diagnostics');
            });

            await test.step('Run hardware test sequence', async () => {
                await app.openHardwareTesting();
                
                // Test individual gauge movements
                const testBtn = page.locator('#run-hardware-test-btn');
                if (await testBtn.isVisible()) {
                    await testBtn.click();
                    
                    // Wait for test completion
                    await page.locator('.test-complete-indicator').waitFor({
                        state: 'visible',
                        timeout: 30000
                    });
                }
                
                await app.takeScreenshot('professional-02-hardware-test');
            });

            await test.step('Verify gauge simulation engine', async () => {
                await app.openGaugeSimulation();
                
                // Check simulation controls
                const simulationControls = page.locator('.simulation-controls');
                await expect(simulationControls).toBeVisible();
                
                // Start simulation if controls are available
                const startBtn = page.locator('#start-simulation-btn');
                if (await startBtn.isVisible()) {
                    await startBtn.click();
                    await page.waitForTimeout(2000);
                    
                    // Verify simulation is running
                    const isRunning = await page.locator('.simulation-running').isVisible();
                    expect(isRunning).toBe(true);
                }
                
                await app.takeScreenshot('professional-03-simulation');
            });
        });
    });

    test.describe('Error Handling and Recovery', () => {
        test('should handle configuration file errors gracefully', async () => {
            await test.step('Test invalid configuration handling', async () => {
                // Inject invalid configuration data
                await page.evaluate(() => {
                    window.testInvalidConfig = {
                        invalidFormat: true,
                        corrupted: "malformed data"
                    };
                });

                // Attempt to load invalid configuration
                try {
                    await app.openConfiguration('/invalid/path/config.yaml');
                } catch (error) {
                    // Expected to fail - verify error handling
                    const errors = await app.getErrorMessages();
                    expect(errors.length).toBeGreaterThan(0);
                }
                
                await app.takeScreenshot('error-handling-01-invalid-config');
            });

            await test.step('Test recovery from errors', async () => {
                // Load defaults to recover from error state
                await app.loadDefaults();
                
                // Verify application is functional after recovery
                await app.expectApplicationLaunched();
                await app.expectNoErrors();
            });
        });

        test('should handle pin conflict resolution', async () => {
            await test.step('Create pin conflicts', async () => {
                await app.navigateToGaugesSection();
                
                // Add two gauges with conflicting pins
                await configPage.addNewGauge({
                    type: 'tachometer',
                    pins: [2, 3, 4, 5]
                });
                
                await configPage.addNewGauge({
                    type: 'speedometer',
                    pins: [2, 3, 4, 5] // Same pins - should cause conflict
                });
                
                await app.takeScreenshot('error-handling-02-pin-conflicts');
            });

            await test.step('Verify conflict detection', async () => {
                const validation = await configPage.validatePinConflicts();
                expect(validation.hasConflicts).toBe(true);
                expect(validation.messages.length).toBeGreaterThan(0);
            });

            await test.step('Resolve conflicts', async () => {
                const gauges = await configPage.getAllGauges();
                
                // Modify second gauge to use different pins
                const secondGauge = page.locator('.gauge-item').nth(1);
                const pinInputs = secondGauge.locator('.pin-assignment-input');
                
                await pinInputs.nth(0).fill('6');
                await pinInputs.nth(1).fill('7');
                await pinInputs.nth(2).fill('8');
                await pinInputs.nth(3).fill('9');
                
                // Verify conflicts are resolved
                const newValidation = await configPage.validatePinConflicts();
                expect(newValidation.hasConflicts).toBe(false);
                
                await app.takeScreenshot('error-handling-03-conflicts-resolved');
            });
        });

        test('should handle connection failures gracefully', async () => {
            await test.step('Test OBD connection failure', async () => {
                await app.navigateToOBDSection();
                
                // Configure invalid connection settings
                await configPage.configureOBDConnection({
                    serialPort: 'INVALID_PORT',
                    baudRate: '9600'
                });
                
                // Attempt connection test
                const connectionResult = await configPage.testOBDConnection();
                
                // Should fail gracefully
                expect(connectionResult.connected).toBe(false);
                expect(connectionResult.status).toContain('fail' || 'error' || 'timeout');
                
                await app.takeScreenshot('error-handling-04-connection-failure');
            });

            await test.step('Verify application remains stable after connection failure', async () => {
                // Application should still be functional
                await app.expectApplicationLaunched();
                
                // Navigation should still work
                await app.navigateToGeneralSection();
                await expect(page.locator('#general-section')).toBeVisible();
            });
        });
    });

    test.describe('Cross-Platform Compatibility', () => {
        test('should maintain functionality across screen sizes', async () => {
            const responsiveResults = await app.testResponsiveBreakpoints();
            
            // Verify all breakpoints maintain basic functionality
            for (const [size, result] of Object.entries(responsiveResults)) {
                expect(result.navigation).toBe(true);
                expect(result.content).toBe(true);
            }
        });

        test('should handle keyboard navigation', async () => {
            const keyboardResults = await app.testKeyboardNavigation();
            
            // Should have focusable elements
            expect(keyboardResults.length).toBeGreaterThan(10);
            
            // Should include main navigation and form elements
            const elementTypes = keyboardResults.map(r => r.tagName);
            expect(elementTypes).toContain('button');
            expect(elementTypes).toContain('input');
        });

        test('should meet accessibility standards', async () => {
            const accessibilityResults = await app.runAccessibilityCheck();
            
            // Should have minimal accessibility violations
            if (accessibilityResults.violations) {
                expect(accessibilityResults.violations.length).toBeLessThan(5);
            }
        });
    });

    test.describe('Performance and Reliability', () => {
        test('should maintain acceptable performance', async () => {
            await app.startPerformanceMonitoring();
            
            // Perform typical user workflow
            await app.navigateToGeneralSection();
            await configPage.setProjectName('Performance Test');
            await app.navigateToGaugesSection();
            await configPage.addNewGauge({
                type: 'tachometer',
                pins: [2, 3, 4, 5]
            });
            await app.navigateToLiveDataSection();
            
            const performanceMetrics = await app.endPerformanceMonitoring();
            
            // Performance expectations
            expect(performanceMetrics.duration).toBeLessThan(5000); // < 5 seconds
            
            if (performanceMetrics.memory) {
                expect(performanceMetrics.memory.used).toBeLessThan(200 * 1024 * 1024); // < 200MB
            }
        });

        test('should handle data persistence correctly', async () => {
            const testProjectName = 'Persistence Test Project';
            
            await test.step('Create and save configuration', async () => {
                await app.navigateToGeneralSection();
                await configPage.setProjectName(testProjectName);
                await app.saveConfiguration();
            });

            await test.step('Reload application', async () => {
                // Simulate application restart
                await page.reload();
                await app.waitForAppReady();
            });

            await test.step('Verify data persisted', async () => {
                await app.navigateToGeneralSection();
                const config = await configPage.getGeneralConfiguration();
                expect(config.projectName).toBe(testProjectName);
            });
        });
    });

    test.describe('Business Process Validation', () => {
        test('should support educational use case workflow', async () => {
            await test.step('Create educational demonstration setup', async () => {
                const educationalConfig = {
                    general: {
                        projectName: 'Automotive Technology Class Demo',
                        arduinoBoard: 'mega',
                        baudRate: '9600'
                    },
                    gauges: [
                        {
                            type: 'tachometer',
                            pid: 'ENGINE_RPM',
                            pins: [2, 3, 4, 5],
                            range: { min: 0, max: 6000 }
                        },
                        {
                            type: 'temperature',
                            pid: 'ENGINE_COOLANT_TEMP',
                            pins: [6, 7, 8, 9],
                            range: { min: 40, max: 120 }
                        }
                    ],
                    obd: {
                        connectionType: 'simulator',
                        protocol: 'demo'
                    }
                };

                const workflow = await configPage.createCompleteConfiguration(educationalConfig);
                expect(workflow.length).toBeGreaterThan(0);
            });

            await test.step('Test demonstration mode features', async () => {
                await app.openGaugeSimulation();
                
                // Verify simulation controls are accessible for demonstration
                const simulationPanel = page.locator('.gauge-simulation-dashboard');
                await expect(simulationPanel).toBeVisible();
                
                await app.takeScreenshot('educational-demo-setup');
            });
        });

        test('should support professional technician workflow', async () => {
            await test.step('Setup professional diagnostic configuration', async () => {
                const professionalConfig = {
                    general: {
                        projectName: 'Customer Vehicle #12345',
                        arduinoBoard: 'mega',
                        baudRate: '115200'
                    },
                    gauges: [
                        { type: 'tachometer', pid: 'ENGINE_RPM', pins: [2, 3, 4, 5] },
                        { type: 'speedometer', pid: 'VEHICLE_SPEED', pins: [6, 7, 8, 9] },
                        { type: 'temperature', pid: 'ENGINE_COOLANT_TEMP', pins: [10, 11, 12, 13] },
                        { type: 'pressure', pid: 'INTAKE_PRESSURE', pins: [14, 15, 16, 17] }
                    ],
                    calculatedPids: [
                        {
                            name: 'Engine_Load_Factor',
                            formula: '(ENGINE_RPM * THROTTLE_POS) / 100'
                        }
                    ],
                    obd: {
                        connectionType: 'bluetooth',
                        protocol: 'CAN',
                        testConnection: false // Don't test in professional environment
                    }
                };

                const workflow = await configPage.createCompleteConfiguration(professionalConfig);
                expect(workflow).toBeDefined();
            });

            await test.step('Verify professional features accessibility', async () => {
                // Test diagnostic dashboard
                await app.openDiagnosticDashboard();
                
                // Test hardware testing capabilities
                await app.openHardwareTesting();
                
                // Verify all professional features are accessible
                const diagnosticTools = page.locator('.diagnostic-tool, .professional-feature');
                const toolCount = await diagnosticTools.count();
                expect(toolCount).toBeGreaterThan(3);
                
                await app.takeScreenshot('professional-workflow-complete');
            });
        });
    });

    test.afterEach(async () => {
        // Capture final screenshot for each test
        await app.takeScreenshot(`test-complete-${test.info().title.replace(/[^a-zA-Z0-9]/g, '-')}`);
        
        // Log any console messages for debugging
        const consoleMessages = app.getConsoleMessages();
        if (consoleMessages.length > 0) {
            console.log(`Console messages for test "${test.info().title}":`, consoleMessages);
        }
    });
});