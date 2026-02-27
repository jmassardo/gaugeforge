/**
 * Configuration Management Page Object
 * Handles all configuration-related workflows
 */

const { BasePage } = require('./base-page');
const { expect } = require('@playwright/test');

class ConfigurationPage extends BasePage {
    constructor(page) {
        super(page);
        
        this.selectors = {
            // General Configuration
            general: {
                projectName: '#project-name',
                arduinoBoard: '#arduino-board',
                baudRate: '#baud-rate',
                maxGauges: '#max-gauges'
            },
            
            // Gauge Configuration
            gauges: {
                container: '.gauges-container',
                addGaugeBtn: '#add-gauge-btn',
                gaugeList: '.gauge-list',
                gaugeItem: '.gauge-item',
                gaugeTypeSelect: '.gauge-type-select',
                gaugePidSelect: '.gauge-pid-select',
                pinAssignmentInputs: '.pin-assignment-input',
                gaugeRangeMin: '.gauge-range-min',
                gaugeRangeMax: '.gauge-range-max',
                deleteGaugeBtn: '.delete-gauge-btn'
            },
            
            // PID Configuration
            pids: {
                pidDatabase: '.pid-database',
                pidSearch: '#pid-search',
                pidFilter: '.pid-filter',
                pidCategory: '.pid-category',
                pidList: '.pid-list',
                pidItem: '.pid-item',
                addCustomPidBtn: '#add-custom-pid-btn',
                pidEditor: '.pid-editor'
            },
            
            // Calculated PIDs
            calculatedPids: {
                container: '.calculated-pids-container',
                addCalculatedPidBtn: '#add-calculated-pid-btn',
                formulaEditor: '.formula-editor',
                formulaInput: '#formula-input',
                testFormulaBtn: '#test-formula-btn',
                formulaResult: '.formula-result',
                saveCalculatedPidBtn: '#save-calculated-pid-btn'
            },
            
            // OBD Settings
            obd: {
                connectionType: '#connection-type',
                serialPort: '#serial-port',
                baudRateObd: '#obd-baud-rate',
                protocol: '#obd-protocol',
                connectionTimeout: '#connection-timeout',
                testConnectionBtn: '#test-connection-btn',
                connectionStatus: '.connection-status'
            }
        };
    }

    /**
     * General Configuration Management
     */
    async setProjectName(name) {
        await this.fillField(this.selectors.general.projectName, name);
        await this.expectConfigurationModified(true);
    }

    async selectArduinoBoard(boardType) {
        await this.selectFromDropdown(this.selectors.general.arduinoBoard, boardType);
        
        // Verify max gauges updated based on board selection
        const maxGauges = await this.page.locator(this.selectors.general.maxGauges).textContent();
        if (boardType === 'mega') {
            expect(parseInt(maxGauges)).toBeGreaterThan(10);
        } else if (boardType === 'nano') {
            expect(parseInt(maxGauges)).toBeLessThan(5);
        }
    }

    async setBaudRate(rate) {
        await this.selectFromDropdown(this.selectors.general.baudRate, rate);
    }

    async getGeneralConfiguration() {
        return {
            projectName: await this.page.locator(this.selectors.general.projectName).inputValue(),
            arduinoBoard: await this.page.locator(this.selectors.general.arduinoBoard).inputValue(),
            baudRate: await this.page.locator(this.selectors.general.baudRate).inputValue()
        };
    }

    /**
     * Gauge Configuration Management
     */
    async addNewGauge(gaugeConfig) {
        await this.clickButton(this.selectors.gauges.addGaugeBtn);
        
        // Wait for new gauge item to appear
        const gaugeItems = this.page.locator(this.selectors.gauges.gaugeItem);
        const initialCount = await gaugeItems.count();
        
        // Wait for count to increase
        await expect(async () => {
            const newCount = await gaugeItems.count();
            expect(newCount).toBe(initialCount + 1);
        }).toPass({ timeout: 5000 });
        
        // Get the newly added gauge (last in list)
        const newGauge = gaugeItems.last();
        
        // Configure the new gauge
        if (gaugeConfig.type) {
            await newGauge.locator(this.selectors.gauges.gaugeTypeSelect).selectOption(gaugeConfig.type);
        }
        
        if (gaugeConfig.pid) {
            await newGauge.locator(this.selectors.gauges.gaugePidSelect).selectOption(gaugeConfig.pid);
        }
        
        if (gaugeConfig.pins) {
            const pinInputs = newGauge.locator(this.selectors.gauges.pinAssignmentInputs);
            for (let i = 0; i < gaugeConfig.pins.length; i++) {
                await pinInputs.nth(i).fill(gaugeConfig.pins[i].toString());
            }
        }
        
        if (gaugeConfig.range) {
            if (gaugeConfig.range.min !== undefined) {
                await newGauge.locator(this.selectors.gauges.gaugeRangeMin).fill(gaugeConfig.range.min.toString());
            }
            if (gaugeConfig.range.max !== undefined) {
                await newGauge.locator(this.selectors.gauges.gaugeRangeMax).fill(gaugeConfig.range.max.toString());
            }
        }
        
        // Verify gauge was added
        await this.expectNoErrors();
        await this.expectConfigurationModified(true);
        
        return newGauge;
    }

    async deleteGauge(gaugeIndex) {
        const gaugeItems = this.page.locator(this.selectors.gauges.gaugeItem);
        const initialCount = await gaugeItems.count();
        
        const targetGauge = gaugeItems.nth(gaugeIndex);
        await targetGauge.locator(this.selectors.gauges.deleteGaugeBtn).click();
        
        // Confirm deletion if dialog appears
        const confirmDialog = this.page.locator('.confirm-dialog');
        if (await confirmDialog.isVisible()) {
            await this.page.locator('.confirm-dialog .btn-confirm').click();
        }
        
        // Verify gauge was removed
        await expect(async () => {
            const newCount = await gaugeItems.count();
            expect(newCount).toBe(initialCount - 1);
        }).toPass({ timeout: 5000 });
    }

    async validatePinConflicts() {
        // Trigger pin validation
        await this.page.evaluate(() => {
            if (window.validatePinAssignments) {
                window.validatePinAssignments();
            }
        });
        
        // Check for pin conflict indicators
        const conflictIndicators = this.page.locator('.pin-conflict, .error-indicator');
        const conflicts = await conflictIndicators.count();
        
        if (conflicts > 0) {
            const conflictMessages = [];
            for (let i = 0; i < conflicts; i++) {
                const message = await conflictIndicators.nth(i).textContent();
                conflictMessages.push(message);
            }
            return { hasConflicts: true, messages: conflictMessages };
        }
        
        return { hasConflicts: false, messages: [] };
    }

    async getAllGauges() {
        const gauges = [];
        const gaugeItems = this.page.locator(this.selectors.gauges.gaugeItem);
        const count = await gaugeItems.count();
        
        for (let i = 0; i < count; i++) {
            const gauge = gaugeItems.nth(i);
            const config = {
                index: i,
                type: await gauge.locator(this.selectors.gauges.gaugeTypeSelect).inputValue(),
                pid: await gauge.locator(this.selectors.gauges.gaugePidSelect).inputValue(),
                pins: [],
                range: {
                    min: await gauge.locator(this.selectors.gauges.gaugeRangeMin).inputValue(),
                    max: await gauge.locator(this.selectors.gauges.gaugeRangeMax).inputValue()
                }
            };
            
            // Get pin assignments
            const pinInputs = gauge.locator(this.selectors.gauges.pinAssignmentInputs);
            const pinCount = await pinInputs.count();
            for (let j = 0; j < pinCount; j++) {
                const pin = await pinInputs.nth(j).inputValue();
                config.pins.push(pin);
            }
            
            gauges.push(config);
        }
        
        return gauges;
    }

    /**
     * PID Management
     */
    async searchPids(searchTerm) {
        await this.fillField(this.selectors.pids.pidSearch, searchTerm);
        
        // Wait for search results to update
        await this.page.waitForTimeout(500);
        
        const pidItems = this.page.locator(this.selectors.pids.pidItem);
        const count = await pidItems.count();
        
        // Verify search results contain the search term
        if (count > 0) {
            const firstResult = await pidItems.first().textContent();
            expect(firstResult.toLowerCase()).toContain(searchTerm.toLowerCase());
        }
        
        return count;
    }

    async filterPidsByCategory(category) {
        await this.selectFromDropdown(this.selectors.pids.pidFilter, category);
        
        // Wait for filter to apply
        await this.page.waitForTimeout(500);
        
        const pidItems = this.page.locator(this.selectors.pids.pidItem);
        return await pidItems.count();
    }

    async selectPid(pidName) {
        const pidItems = this.page.locator(this.selectors.pids.pidItem);
        const count = await pidItems.count();
        
        for (let i = 0; i < count; i++) {
            const item = pidItems.nth(i);
            const text = await item.textContent();
            
            if (text.includes(pidName)) {
                await item.click();
                
                // Verify selection
                await expect(item).toHaveClass(/selected/);
                return true;
            }
        }
        
        throw new Error(`PID '${pidName}' not found`);
    }

    async addCustomPid(pidConfig) {
        await this.clickButton(this.selectors.pids.addCustomPidBtn);
        
        // Wait for PID editor to open
        await this.page.locator(this.selectors.pids.pidEditor).waitFor({ state: 'visible' });
        
        // Fill PID details
        if (pidConfig.name) {
            await this.fillField('#custom-pid-name', pidConfig.name);
        }
        
        if (pidConfig.formula) {
            await this.fillField('#custom-pid-formula', pidConfig.formula);
        }
        
        if (pidConfig.unit) {
            await this.fillField('#custom-pid-unit', pidConfig.unit);
        }
        
        if (pidConfig.range) {
            await this.fillField('#custom-pid-min', pidConfig.range.min.toString());
            await this.fillField('#custom-pid-max', pidConfig.range.max.toString());
        }
        
        // Save custom PID
        await this.clickButton('#save-custom-pid-btn');
        
        // Wait for editor to close
        await this.page.locator(this.selectors.pids.pidEditor).waitFor({ state: 'hidden' });
        
        // Verify PID was added to list
        await this.expectNoErrors();
    }

    /**
     * Calculated PID Management
     */
    async createCalculatedPid(pidConfig) {
        await this.clickButton(this.selectors.calculatedPids.addCalculatedPidBtn);
        
        // Wait for formula editor to open
        await this.page.locator(this.selectors.calculatedPids.formulaEditor).waitFor({ state: 'visible' });
        
        // Enter formula
        await this.fillField(this.selectors.calculatedPids.formulaInput, pidConfig.formula);
        
        // Test formula if test data provided
        if (pidConfig.testData) {
            await this.clickButton(this.selectors.calculatedPids.testFormulaBtn);
            
            // Wait for result
            await this.page.locator(this.selectors.calculatedPids.formulaResult).waitFor({ state: 'visible' });
            
            const result = await this.page.locator(this.selectors.calculatedPids.formulaResult).textContent();
            expect(result).toBeTruthy();
        }
        
        // Save calculated PID
        await this.clickButton(this.selectors.calculatedPids.saveCalculatedPidBtn);
        
        // Verify PID was saved
        await this.waitForNotification('Calculated PID saved successfully');
        await this.expectNoErrors();
    }

    async testCalculatedPidFormula(formula, testValues) {
        await this.fillField(this.selectors.calculatedPids.formulaInput, formula);
        
        // Inject test values
        await this.page.evaluate((values) => {
            window.testData = values;
        }, testValues);
        
        await this.clickButton(this.selectors.calculatedPids.testFormulaBtn);
        
        // Get result
        await this.page.locator(this.selectors.calculatedPids.formulaResult).waitFor({ state: 'visible' });
        const result = await this.page.locator(this.selectors.calculatedPids.formulaResult).textContent();
        
        return parseFloat(result) || result;
    }

    /**
     * OBD Configuration
     */
    async configureOBDConnection(obdConfig) {
        if (obdConfig.connectionType) {
            await this.selectFromDropdown(this.selectors.obd.connectionType, obdConfig.connectionType);
        }
        
        if (obdConfig.serialPort) {
            await this.selectFromDropdown(this.selectors.obd.serialPort, obdConfig.serialPort);
        }
        
        if (obdConfig.baudRate) {
            await this.selectFromDropdown(this.selectors.obd.baudRateObd, obdConfig.baudRate);
        }
        
        if (obdConfig.protocol) {
            await this.selectFromDropdown(this.selectors.obd.protocol, obdConfig.protocol);
        }
        
        if (obdConfig.timeout) {
            await this.fillField(this.selectors.obd.connectionTimeout, obdConfig.timeout.toString());
        }
    }

    async testOBDConnection() {
        await this.clickButton(this.selectors.obd.testConnectionBtn);
        
        // Wait for connection test to complete
        const statusIndicator = this.page.locator(this.selectors.obd.connectionStatus);
        await statusIndicator.waitFor({ state: 'visible', timeout: 10000 });
        
        const status = await statusIndicator.textContent();
        const isConnected = status.includes('Connected') || status.includes('Success');
        
        return {
            connected: isConnected,
            status: status,
            timestamp: new Date().toISOString()
        };
    }

    /**
     * Complete Configuration Workflow Tests
     */
    async createCompleteConfiguration(configSpec) {
        const workflow = [];
        
        // Step 1: Set general configuration
        workflow.push('Setting general configuration...');
        if (configSpec.general) {
            if (configSpec.general.projectName) {
                await this.setProjectName(configSpec.general.projectName);
            }
            if (configSpec.general.arduinoBoard) {
                await this.selectArduinoBoard(configSpec.general.arduinoBoard);
            }
            if (configSpec.general.baudRate) {
                await this.setBaudRate(configSpec.general.baudRate);
            }
        }
        
        // Step 2: Add gauges
        workflow.push(`Adding ${configSpec.gauges?.length || 0} gauges...`);
        if (configSpec.gauges) {
            for (const gaugeConfig of configSpec.gauges) {
                await this.addNewGauge(gaugeConfig);
            }
            
            // Validate pin assignments
            const pinValidation = await this.validatePinConflicts();
            if (pinValidation.hasConflicts) {
                throw new Error(`Pin conflicts detected: ${pinValidation.messages.join(', ')}`);
            }
        }
        
        // Step 3: Configure calculated PIDs
        workflow.push(`Adding ${configSpec.calculatedPids?.length || 0} calculated PIDs...`);
        if (configSpec.calculatedPids) {
            for (const pidConfig of configSpec.calculatedPids) {
                await this.createCalculatedPid(pidConfig);
            }
        }
        
        // Step 4: Configure OBD settings
        workflow.push('Configuring OBD connection...');
        if (configSpec.obd) {
            await this.configureOBDConnection(configSpec.obd);
            
            // Test connection if requested
            if (configSpec.obd.testConnection) {
                const connectionResult = await this.testOBDConnection();
                workflow.push(`OBD connection test: ${connectionResult.status}`);
            }
        }
        
        workflow.push('Configuration creation completed');
        return workflow;
    }

    async validateCompleteConfiguration() {
        const validation = {
            timestamp: new Date().toISOString(),
            general: null,
            gauges: null,
            pids: null,
            obd: null,
            overall: 'pass'
        };
        
        // Validate general configuration
        try {
            const generalConfig = await this.getGeneralConfiguration();
            validation.general = {
                status: 'pass',
                config: generalConfig,
                valid: !!(generalConfig.projectName && generalConfig.arduinoBoard)
            };
        } catch (error) {
            validation.general = { status: 'fail', error: error.message };
            validation.overall = 'fail';
        }
        
        // Validate gauge configuration
        try {
            const gauges = await this.getAllGauges();
            const pinConflicts = await this.validatePinConflicts();
            
            validation.gauges = {
                status: pinConflicts.hasConflicts ? 'fail' : 'pass',
                count: gauges.length,
                conflicts: pinConflicts,
                gauges: gauges
            };
            
            if (pinConflicts.hasConflicts) {
                validation.overall = 'fail';
            }
        } catch (error) {
            validation.gauges = { status: 'fail', error: error.message };
            validation.overall = 'fail';
        }
        
        // Check for any error messages on the page
        const errors = await this.getErrorMessages();
        if (errors.length > 0) {
            validation.errors = errors;
            validation.overall = 'fail';
        }
        
        return validation;
    }
}

module.exports = { ConfigurationPage };