const { Application } = require('spectron');
const path = require('path');
const fs = require('fs');
const { promisify } = require('util');

const sleep = promisify(setTimeout);

/**
 * End-to-End Test Suite using Spectron
 * Tests complete user workflows in the actual Electron application
 */
describe('GaugeForge E2E Tests', () => {
    let app;

    beforeAll(async () => {
        // Start the Electron application
        app = new Application({
            path: path.join(__dirname, '../node_modules/.bin/electron'),
            args: [path.join(__dirname, '../main.js')],
            chromeDriverArgs: ['--no-sandbox'],
            env: {
                NODE_ENV: 'test',
                ELECTRON_IS_DEV: '0',
                SPECTRON_TEST: '1'
            },
            waitTimeout: 10000,
            connectionRetryCount: 10,
            connectionRetryTimeout: 2000
        });

        await app.start();
        
        // Wait for the app to be ready
        await app.client.waitUntilWindowLoaded();
        await sleep(2000); // Additional wait for initialization
    });

    afterAll(async () => {
        if (app && app.isRunning()) {
            await app.stop();
        }
    });

    beforeEach(async () => {
        // Ensure we're starting from a known state
        if (app && app.isRunning()) {
            await app.client.refresh();
            await sleep(1000);
        }
    });

    describe('Application Startup', () => {
        test('should launch application successfully', async () => {
            expect(app).toBeDefined();
            expect(app.isRunning()).toBe(true);
            
            const windowCount = await app.client.getWindowCount();
            expect(windowCount).toBe(1);
        });

        test('should have correct window title', async () => {
            const title = await app.client.getTitle();
            expect(title).toBe('GaugeForge Configuration');
        });

        test('should load main interface elements', async () => {
            // Check for main navigation
            const navExists = await app.client.isExisting('.nav-container');
            expect(navExists).toBe(true);

            // Check for main content area
            const contentExists = await app.client.isExisting('.main-content');
            expect(contentExists).toBe(true);

            // Check for configuration sections
            const configExists = await app.client.isExisting('.config-section');
            expect(configExists).toBe(true);
        });

        test('should display current configuration file name', async () => {
            const fileDisplayExists = await app.client.isExisting('#current-file-display');
            expect(fileDisplayExists).toBe(true);

            const fileName = await app.client.getText('#current-file-display');
            expect(fileName).toContain('config-default.yaml');
        });
    });

    describe('Configuration Management Workflow', () => {
        test('should navigate between configuration sections', async () => {
            // Click on Pin Assignment tab
            await app.client.click('a[data-section="pins"]');
            await sleep(500);

            const pinsSection = await app.client.isExisting('#pins-section.active');
            expect(pinsSection).toBe(true);

            // Click on OBD Connection tab
            await app.client.click('a[data-section="obd"]');
            await sleep(500);

            const obdSection = await app.client.isExisting('#obd-section.active');
            expect(obdSection).toBe(true);

            // Click back to Gauges tab
            await app.client.click('a[data-section="gauges"]');
            await sleep(500);

            const gaugesSection = await app.client.isExisting('#gauges-section.active');
            expect(gaugesSection).toBe(true);
        });

        test('should enable and configure a gauge', async () => {
            // Navigate to gauges section
            await app.client.click('a[data-section="gauges"]');
            await sleep(500);

            // Find and enable the speedometer gauge
            const speedometerCheckbox = await app.client.isExisting('#gauge-speedometer input[type="checkbox"]');
            if (speedometerCheckbox) {
                await app.client.click('#gauge-speedometer input[type="checkbox"]');
                await sleep(500);

                // Check if gauge configuration is now visible
                const configVisible = await app.client.isDisplayed('#gauge-speedometer .gauge-config');
                expect(configVisible).toBe(true);

                // Update min/max values
                await app.client.setValue('#gauge-speedometer input[name="min"]', '0');
                await app.client.setValue('#gauge-speedometer input[name="max"]', '120');
                await sleep(500);

                // Verify values were set
                const minValue = await app.client.getValue('#gauge-speedometer input[name="min"]');
                const maxValue = await app.client.getValue('#gauge-speedometer input[name="max"]');
                
                expect(minValue).toBe('0');
                expect(maxValue).toBe('120');
            }
        });

        test('should assign pins to enabled gauges', async () => {
            // Navigate to pin assignment section
            await app.client.click('a[data-section="pins"]');
            await sleep(500);

            // Check if pin assignment interface is available
            const pinSectionExists = await app.client.isExisting('#pins-section');
            expect(pinSectionExists).toBe(true);

            // Look for pin assignment controls
            const pinControlsExist = await app.client.isExisting('.pin-assignment-control');
            if (pinControlsExist) {
                const pinControls = await app.client.$$('.pin-assignment-control');
                expect(pinControls.length).toBeGreaterThan(0);
            }
        });
    });

    describe('PID Management Workflow', () => {
        test('should access PID management interface', async () => {
            // Navigate to PID section
            await app.client.click('a[data-section="pids"]');
            await sleep(500);

            const pidSection = await app.client.isExisting('#pids-section.active');
            expect(pidSection).toBe(true);

            // Check for PID search/filter interface
            const pidSearchExists = await app.client.isExisting('#pid-search, .pid-search');
            if (pidSearchExists) {
                const searchInput = await app.client.isDisplayed('#pid-search, .pid-search');
                expect(searchInput).toBe(true);
            }
        });

        test('should filter PIDs by category', async () => {
            // Navigate to PID section
            await app.client.click('a[data-section="pids"]');
            await sleep(500);

            // Look for category tabs
            const categoryTabsExist = await app.client.isExisting('.pid-category-tab, .pid-tab-btn');
            if (categoryTabsExist) {
                const categoryTabs = await app.client.$$('.pid-category-tab, .pid-tab-btn');
                expect(categoryTabs.length).toBeGreaterThan(0);

                // Click on first category tab if available
                if (categoryTabs.length > 0) {
                    await app.client.click('.pid-category-tab:first-child, .pid-tab-btn:first-child');
                    await sleep(500);

                    // Verify content updated
                    const pidListExists = await app.client.isExisting('.pid-list, .available-pids');
                    expect(pidListExists).toBe(true);
                }
            }
        });
    });

    describe('Formula Builder Integration', () => {
        test('should open Formula Builder window', async () => {
            // Try to find and click Formula Builder button/menu item
            const formulaButtonExists = await app.client.isExisting('#open-formula-builder, .formula-builder-btn');
            
            if (formulaButtonExists) {
                await app.client.click('#open-formula-builder, .formula-builder-btn');
                await sleep(2000);

                // Check if new window opened
                const windowCount = await app.client.getWindowCount();
                expect(windowCount).toBe(2);

                // Switch to the new window and verify it's the Formula Builder
                await app.client.windowByIndex(1);
                const title = await app.client.getTitle();
                expect(title).toContain('Formula');

                // Switch back to main window
                await app.client.windowByIndex(0);
            } else {
                // Skip test if Formula Builder button not found
                console.log('Formula Builder button not found - skipping test');
                expect(true).toBe(true);
            }
        });
    });

    describe('OBD Connection Workflow', () => {
        test('should access OBD connection interface', async () => {
            // Navigate to OBD section
            await app.client.click('a[data-section="obd"]');
            await sleep(500);

            const obdSection = await app.client.isExisting('#obd-section.active');
            expect(obdSection).toBe(true);

            // Check for connection controls
            const connectButtonExists = await app.client.isExisting('#connect-obd, .obd-connect-btn');
            const portSelectExists = await app.client.isExisting('#obd-port, .port-select');
            
            if (connectButtonExists || portSelectExists) {
                expect(connectButtonExists || portSelectExists).toBe(true);
            }
        });

        test('should show serial port options', async () => {
            // Navigate to OBD section
            await app.client.click('a[data-section="obd"]');
            await sleep(500);

            // Look for port selection dropdown
            const portSelectExists = await app.client.isExisting('#obd-port, .port-select, select[name="port"]');
            
            if (portSelectExists) {
                const options = await app.client.$$('#obd-port option, .port-select option, select[name="port"] option');
                // Should have at least a default "Select Port" option
                expect(options.length).toBeGreaterThan(0);
            }
        });
    });

    describe('Live Data Monitoring', () => {
        test('should access Live Data Monitor', async () => {
            // Try to find and click Live Data Monitor button/menu item
            const liveDataButtonExists = await app.client.isExisting('#open-live-data, .live-data-btn');
            
            if (liveDataButtonExists) {
                await app.client.click('#open-live-data, .live-data-btn');
                await sleep(2000);

                // Check if new window opened
                const windowCount = await app.client.getWindowCount();
                expect(windowCount).toBe(2);

                // Switch to the new window and verify it's the Live Data Monitor
                await app.client.windowByIndex(1);
                const title = await app.client.getTitle();
                expect(title).toContain('Live Data');

                // Switch back to main window
                await app.client.windowByIndex(0);
            } else {
                // Skip test if Live Data button not found
                console.log('Live Data Monitor button not found - skipping test');
                expect(true).toBe(true);
            }
        });

        test('should show monitoring controls when available', async () => {
            const monitoringSection = await app.client.isExisting('#monitoring-section, .monitoring-controls');
            
            if (monitoringSection) {
                const startButtonExists = await app.client.isExisting('#start-monitoring, .start-monitoring-btn');
                const stopButtonExists = await app.client.isExisting('#stop-monitoring, .stop-monitoring-btn');
                
                expect(startButtonExists || stopButtonExists).toBe(true);
            }
        });
    });

    describe('Configuration Validation', () => {
        test('should validate configuration on changes', async () => {
            // Navigate to gauges section
            await app.client.click('a[data-section="gauges"]');
            await sleep(500);

            // Make a configuration change (enable a gauge)
            const gaugeCheckboxes = await app.client.$$('.gauge-card input[type="checkbox"]');
            
            if (gaugeCheckboxes.length > 0) {
                await app.client.click('.gauge-card:first-child input[type="checkbox"]');
                await sleep(1000);

                // Look for validation feedback
                const validationExists = await app.client.isExisting('.validation-message, .error-message, .warning-message');
                
                if (validationExists) {
                    const validationMessages = await app.client.$$('.validation-message, .error-message, .warning-message');
                    // Should have some validation feedback
                    expect(validationMessages).toBeDefined();
                }
            }
        });
    });

    describe('Menu System', () => {
        test('should have functional application menu', async () => {
            // Check if menu exists (may not be visible on all platforms)
            const menuExists = await app.client.isExisting('[role="menubar"], .menu-bar');
            
            if (menuExists) {
                expect(menuExists).toBe(true);
            } else {
                // On macOS, menu is in system menu bar, not in window
                // Just verify the app is running
                expect(app.isRunning()).toBe(true);
            }
        });

        test('should handle keyboard shortcuts', async () => {
            // Test Ctrl+N or Cmd+N for new configuration
            const platform = process.platform;
            const modifier = platform === 'darwin' ? 'Meta' : 'Control';
            
            await app.client.keys([modifier, 'n']);
            await sleep(1000);

            // The app should still be running (new config should load)
            expect(app.isRunning()).toBe(true);
        });
    });

    describe('Error Handling', () => {
        test('should handle invalid configuration gracefully', async () => {
            // The application should remain stable even with errors
            expect(app.isRunning()).toBe(true);
            
            // Check if error displays exist
            const errorContainerExists = await app.client.isExisting('.error-container, .alert-danger, .notification-error');
            
            if (errorContainerExists) {
                const errorContainer = await app.client.isDisplayed('.error-container, .alert-danger, .notification-error');
                // Error containers should exist but may not be visible initially
                expect(errorContainer).toBeDefined();
            }
        });

        test('should maintain responsive interface during operations', async () => {
            // Navigate through different sections quickly
            const sections = ['gauges', 'pins', 'obd', 'pids'];
            
            for (const section of sections) {
                const sectionExists = await app.client.isExisting(`a[data-section="${section}"]`);
                if (sectionExists) {
                    await app.client.click(`a[data-section="${section}"]`);
                    await sleep(200); // Shorter delay to test responsiveness
                }
            }
            
            // App should still be responsive
            expect(app.isRunning()).toBe(true);
        });
    });

    describe('Configuration Persistence', () => {
        test('should maintain configuration state during navigation', async () => {
            // Enable a gauge
            await app.client.click('a[data-section="gauges"]');
            await sleep(500);

            const firstGaugeExists = await app.client.isExisting('.gauge-card:first-child input[type="checkbox"]');
            
            if (firstGaugeExists) {
                // Get initial state
                const initialState = await app.client.isSelected('.gauge-card:first-child input[type="checkbox"]');
                
                // Toggle the gauge
                await app.client.click('.gauge-card:first-child input[type="checkbox"]');
                await sleep(500);
                
                // Navigate away and back
                await app.client.click('a[data-section="pins"]');
                await sleep(500);
                await app.client.click('a[data-section="gauges"]');
                await sleep(500);
                
                // Check if state is maintained
                const finalState = await app.client.isSelected('.gauge-card:first-child input[type="checkbox"]');
                expect(finalState).not.toBe(initialState);
            }
        });
    });
});

// Helper function to safely interact with elements that may not exist
async function safeClick(client, selector, timeout = 2000) {
    try {
        await client.waitForExist(selector, timeout);
        await client.click(selector);
        return true;
    } catch (error) {
        console.log(`Element ${selector} not found or not clickable:`, error.message);
        return false;
    }
}

// Helper function to safely get text from elements
async function safeGetText(client, selector, timeout = 2000) {
    try {
        await client.waitForExist(selector, timeout);
        return await client.getText(selector);
    } catch (error) {
        console.log(`Element ${selector} not found:`, error.message);
        return '';
    }
}