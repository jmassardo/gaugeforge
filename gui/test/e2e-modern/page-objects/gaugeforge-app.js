/**
 * GaugeForge Application Page Object
 * Main application interface and navigation
 */

const { BasePage } = require('./base-page');
const { expect } = require('@playwright/test');

class GaugeForgeApp extends BasePage {
    constructor(page) {
        super(page);
        
        // Toolbar selectors
        this.selectors = {
            toolbar: {
                openConfig: '#open-config-btn',
                saveConfig: '#save-config-btn',
                saveAsConfig: '#save-as-config-btn',
                loadDefaults: '#load-defaults-btn',
                autoSaveToggle: '#auto-save-toggle-btn',
                discardChanges: '#discard-changes-btn',
                diagnosticDashboard: '#diagnostic-dashboard-btn',
                hardwareTesting: '#hardware-testing-btn',
                gaugeSimulation: '#gauge-simulation-btn'
            },
            navigation: {
                general: '[data-section="general"]',
                gauges: '[data-section="gauges"]',
                pids: '[data-section="pids"]',
                calculatedPids: '[data-section="calculated-pids"]',
                alerts: '[data-section="alerts"]',
                liveData: '[data-section="livedata"]',
                obd: '[data-section="obd"]'
            },
            sections: {
                general: '#general-section',
                gauges: '#gauges-section',
                pids: '#pids-section',
                calculatedPids: '#calculated-pids-section',
                alerts: '#alerts-section',
                liveData: '#livedata-section',
                obd: '#obd-section'
            },
            fileInfo: {
                currentFileName: '#current-file-name',
                modifiedIndicator: '.modified-indicator'
            }
        };
    }

    /**
     * Launch the application and wait for it to be ready
     */
    async launch() {
        await this.page.goto('/'); // This will be handled by Electron launcher
        await this.waitForAppReady();
        await this.expectTitle('GaugeForge Configuration');
        return this;
    }

    /**
     * Verify the application launched successfully
     */
    async expectApplicationLaunched() {
        // Check main UI elements are present
        await expect(this.page.locator('#app')).toBeVisible();
        await expect(this.page.locator('.header-content')).toBeVisible();
        await expect(this.page.locator('.nav-container')).toBeVisible();
        await expect(this.page.locator('.content-area')).toBeVisible();
        
        // Check toolbar buttons are present
        await expect(this.page.locator(this.selectors.toolbar.openConfig)).toBeVisible();
        await expect(this.page.locator(this.selectors.toolbar.saveConfig)).toBeVisible();
        
        // Verify no console errors on startup
        this.expectNoConsoleErrors();
    }

    /**
     * Open configuration file
     */
    async openConfiguration(filePath) {
        await this.clickButton(this.selectors.toolbar.openConfig);
        
        // Handle file dialog (this would need to be mocked in tests)
        await this.page.evaluate((path) => {
            window.electronAPI.openConfigurationFile(path);
        }, filePath);
        
        // Wait for file to load
        await this.waitForNotification('Configuration loaded successfully');
        
        // Verify file name is displayed
        const fileName = await this.getCurrentFileName();
        expect(fileName).toContain(filePath.split('/').pop());
    }

    /**
     * Save current configuration
     */
    async saveConfiguration() {
        await this.clickButton(this.selectors.toolbar.saveConfig);
        await this.waitForNotification('Configuration saved successfully');
        await this.expectConfigurationModified(false);
    }

    /**
     * Save configuration as new file
     */
    async saveConfigurationAs(filePath) {
        await this.clickButton(this.selectors.toolbar.saveAsConfig);
        
        // Handle save dialog
        await this.page.evaluate((path) => {
            window.electronAPI.saveConfigurationAs(path);
        }, filePath);
        
        await this.waitForNotification('Configuration saved as');
    }

    /**
     * Load default configuration
     */
    async loadDefaults() {
        await this.clickButton(this.selectors.toolbar.loadDefaults);
        
        // Confirm dialog if present
        const confirmDialog = this.page.locator('.confirm-dialog');
        if (await confirmDialog.isVisible()) {
            await this.page.locator('.confirm-dialog .btn-confirm').click();
        }
        
        await this.waitForNotification('Default configuration loaded');
    }

    /**
     * Toggle auto-save feature
     */
    async toggleAutoSave() {
        const autoSaveBtn = this.page.locator(this.selectors.toolbar.autoSaveToggle);
        const wasActive = await autoSaveBtn.evaluate(el => el.classList.contains('active'));
        
        await this.clickButton(this.selectors.toolbar.autoSaveToggle);
        
        // Verify state changed
        const isActive = await autoSaveBtn.evaluate(el => el.classList.contains('active'));
        expect(isActive).toBe(!wasActive);
        
        return isActive;
    }

    /**
     * Discard unsaved changes
     */
    async discardChanges() {
        await this.clickButton(this.selectors.toolbar.discardChanges);
        
        // Handle confirmation dialog
        const confirmDialog = this.page.locator('.confirm-dialog');
        await expect(confirmDialog).toBeVisible();
        await this.page.locator('.confirm-dialog .btn-confirm').click();
        
        await this.waitForNotification('Changes discarded');
        await this.expectConfigurationModified(false);
    }

    /**
     * Open diagnostic dashboard
     */
    async openDiagnosticDashboard() {
        await this.clickButton(this.selectors.toolbar.diagnosticDashboard);
        
        // Wait for diagnostic dashboard to open
        await this.page.locator('.diagnostic-dashboard').waitFor({ state: 'visible' });
        await expect(this.page.locator('.diagnostic-dashboard')).toBeVisible();
    }

    /**
     * Open hardware testing interface
     */
    async openHardwareTesting() {
        await this.clickButton(this.selectors.toolbar.hardwareTesting);
        
        // Wait for hardware testing interface
        await this.page.locator('.hardware-testing-panel').waitFor({ state: 'visible' });
        await expect(this.page.locator('.hardware-testing-panel')).toBeVisible();
    }

    /**
     * Open gauge simulation dashboard
     */
    async openGaugeSimulation() {
        await this.clickButton(this.selectors.toolbar.gaugeSimulation);
        
        // Wait for simulation dashboard
        await this.page.locator('.gauge-simulation-dashboard').waitFor({ state: 'visible' });
        await expect(this.page.locator('.gauge-simulation-dashboard')).toBeVisible();
    }

    /**
     * Navigate to specific configuration section
     */
    async navigateToGeneralSection() {
        await this.navigateToSection('general');
        await expect(this.page.locator(this.selectors.sections.general)).toBeVisible();
        await expect(this.page.locator(this.selectors.sections.general)).toHaveClass(/active/);
    }

    async navigateToGaugesSection() {
        await this.navigateToSection('gauges');
        await expect(this.page.locator(this.selectors.sections.gauges)).toBeVisible();
        await expect(this.page.locator(this.selectors.sections.gauges)).toHaveClass(/active/);
    }

    async navigateToPidsSection() {
        await this.navigateToSection('pids');
        await expect(this.page.locator(this.selectors.sections.pids)).toBeVisible();
        await expect(this.page.locator(this.selectors.sections.pids)).toHaveClass(/active/);
    }

    async navigateToCalculatedPidsSection() {
        await this.navigateToSection('calculated-pids');
        await expect(this.page.locator(this.selectors.sections.calculatedPids)).toBeVisible();
        await expect(this.page.locator(this.selectors.sections.calculatedPids)).toHaveClass(/active/);
    }

    async navigateToAlertsSection() {
        await this.navigateToSection('alerts');
        await expect(this.page.locator(this.selectors.sections.alerts)).toBeVisible();
        await expect(this.page.locator(this.selectors.sections.alerts)).toHaveClass(/active/);
    }

    async navigateToLiveDataSection() {
        await this.navigateToSection('livedata');
        await expect(this.page.locator(this.selectors.sections.liveData)).toBeVisible();
        await expect(this.page.locator(this.selectors.sections.liveData)).toHaveClass(/active/);
    }

    async navigateToOBDSection() {
        await this.navigateToSection('obd');
        await expect(this.page.locator(this.selectors.sections.obd)).toBeVisible();
        await expect(this.page.locator(this.selectors.sections.obd)).toHaveClass(/active/);
    }

    /**
     * Complete navigation test - verify all sections are accessible
     */
    async testCompleteNavigation() {
        const sections = [
            { name: 'general', method: 'navigateToGeneralSection' },
            { name: 'gauges', method: 'navigateToGaugesSection' },
            { name: 'pids', method: 'navigateToPidsSection' },
            { name: 'calculated-pids', method: 'navigateToCalculatedPidsSection' },
            { name: 'alerts', method: 'navigateToAlertsSection' },
            { name: 'livedata', method: 'navigateToLiveDataSection' },
            { name: 'obd', method: 'navigateToOBDSection' }
        ];

        const results = {};

        for (const section of sections) {
            try {
                await this[section.method]();
                results[section.name] = { success: true, error: null };
                
                // Take screenshot of each section
                results[section.name].screenshot = await this.takeScreenshot(`section-${section.name}`);
            } catch (error) {
                results[section.name] = { success: false, error: error.message };
            }
        }

        return results;
    }

    /**
     * Test all toolbar functionality
     */
    async testToolbarFunctionality() {
        const results = {};

        // Test auto-save toggle
        try {
            const autoSaveState = await this.toggleAutoSave();
            results.autoSave = { success: true, state: autoSaveState };
        } catch (error) {
            results.autoSave = { success: false, error: error.message };
        }

        // Test diagnostic dashboard
        try {
            await this.openDiagnosticDashboard();
            results.diagnosticDashboard = { success: true };
            
            // Close the dashboard
            await this.page.keyboard.press('Escape');
        } catch (error) {
            results.diagnosticDashboard = { success: false, error: error.message };
        }

        // Test hardware testing
        try {
            await this.openHardwareTesting();
            results.hardwareTesting = { success: true };
            
            // Close the panel
            await this.page.keyboard.press('Escape');
        } catch (error) {
            results.hardwareTesting = { success: false, error: error.message };
        }

        // Test gauge simulation
        try {
            await this.openGaugeSimulation();
            results.gaugeSimulation = { success: true };
            
            // Close the simulation
            await this.page.keyboard.press('Escape');
        } catch (error) {
            results.gaugeSimulation = { success: false, error: error.message };
        }

        return results;
    }

    /**
     * Test file operations workflow
     */
    async testFileOperationsWorkflow(testConfigPath) {
        const workflow = [];

        // Step 1: Load defaults
        workflow.push('Loading defaults...');
        await this.loadDefaults();
        
        // Step 2: Make some changes to trigger modified state
        workflow.push('Making changes...');
        await this.navigateToGeneralSection();
        await this.fillField('#project-name', 'E2E Test Project');
        
        // Verify modified state
        await this.expectConfigurationModified(true);
        
        // Step 3: Save configuration
        workflow.push('Saving configuration...');
        await this.saveConfiguration();
        
        // Step 4: Open a different configuration
        workflow.push('Opening test configuration...');
        await this.openConfiguration(testConfigPath);
        
        // Step 5: Verify configuration loaded correctly
        const fileName = await this.getCurrentFileName();
        expect(fileName).toContain('test');

        return workflow;
    }

    /**
     * Comprehensive application health check
     */
    async runApplicationHealthCheck() {
        const healthCheck = {
            timestamp: new Date().toISOString(),
            startup: null,
            navigation: null,
            toolbar: null,
            fileOperations: null,
            performance: null,
            accessibility: null,
            console: null
        };

        // Test startup
        try {
            await this.expectApplicationLaunched();
            healthCheck.startup = { status: 'pass', message: 'Application launched successfully' };
        } catch (error) {
            healthCheck.startup = { status: 'fail', message: error.message };
        }

        // Test navigation
        try {
            const navResults = await this.testCompleteNavigation();
            const navFailures = Object.values(navResults).filter(r => !r.success);
            healthCheck.navigation = {
                status: navFailures.length === 0 ? 'pass' : 'fail',
                results: navResults,
                message: `${Object.keys(navResults).length - navFailures.length} of ${Object.keys(navResults).length} sections accessible`
            };
        } catch (error) {
            healthCheck.navigation = { status: 'fail', message: error.message };
        }

        // Test toolbar
        try {
            const toolbarResults = await this.testToolbarFunctionality();
            const toolbarFailures = Object.values(toolbarResults).filter(r => !r.success);
            healthCheck.toolbar = {
                status: toolbarFailures.length === 0 ? 'pass' : 'fail',
                results: toolbarResults,
                message: `${Object.keys(toolbarResults).length - toolbarFailures.length} of ${Object.keys(toolbarResults).length} toolbar functions working`
            };
        } catch (error) {
            healthCheck.toolbar = { status: 'fail', message: error.message };
        }

        // Check console errors
        const consoleErrors = this.getConsoleMessages('error');
        healthCheck.console = {
            status: consoleErrors.length === 0 ? 'pass' : 'warn',
            errorCount: consoleErrors.length,
            errors: consoleErrors
        };

        return healthCheck;
    }
}

module.exports = { GaugeForgeApp };