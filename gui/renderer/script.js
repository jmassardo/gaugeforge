const { ipcRenderer } = require('electron');
const yaml = require('js-yaml');

class GoblinGaugeConfig {
    constructor() {
        this.currentConfig = null;
        this.currentFilePath = null;
        // Extended pin list for Arduino Mega support
        this.availablePins = [
            2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12, 13, 14, 15, 16, 17, 18, 19, 20, 21, 22, 23, 24, 25, 26, 27, 28, 29, 30, 31,
            32, 33, 34, 35, 36, 37, 38, 39, 40, 41, 42, 43, 44, 45, 46, 47, 48, 49, 50, 51, 52, 53,
            'A0', 'A1', 'A2', 'A3', 'A4', 'A5', 'A6', 'A7', 'A8', 'A9', 'A10', 'A11', 'A12', 'A13', 'A14', 'A15'
        ];
        this.pidDatabase = null;
        
        this.init();
    }

    async init() {
        this.setupNavigation();
        this.setupEventListeners();
        this.loadDefaultConfig();
        await this.loadPidDatabase();
    }

    setupNavigation() {
        const navLinks = document.querySelectorAll('.nav-link');
        const sections = document.querySelectorAll('.config-section');

        navLinks.forEach(link => {
            link.addEventListener('click', (e) => {
                e.preventDefault();
                
                // Remove active class from all links and sections
                navLinks.forEach(l => l.classList.remove('active'));
                sections.forEach(s => s.classList.remove('active'));
                
                // Add active class to clicked link
                link.classList.add('active');
                
                // Show corresponding section
                const sectionId = link.dataset.section;
                document.getElementById(sectionId).classList.add('active');
            });
        });
    }

    setupEventListeners() {
        // Form change handlers
        document.addEventListener('change', (e) => {
            if (e.target.matches('input, select, textarea')) {
                this.updateConfigFromForm();
            }
        });

        // Gauge management
        document.getElementById('add-gauge').addEventListener('click', () => {
            this.addGauge();
        });

        document.getElementById('remove-gauge').addEventListener('click', () => {
            this.removeSelectedGauge();
        });

        // Validation
        document.getElementById('validate-config').addEventListener('click', () => {
            this.validateConfiguration();
        });

        document.getElementById('export-config').addEventListener('click', () => {
            this.exportConfiguration();
        });

        // IPC listeners
        ipcRenderer.on('load-configuration', (event, data) => {
            this.loadConfiguration(data.config, data.filePath, data.isExample);
        });

        ipcRenderer.on('request-save', () => {
            this.saveConfiguration();
        });

        ipcRenderer.on('request-save-as', () => {
            this.saveConfigurationAs();
        });

        // RGB color controls
        this.setupRGBControls();
    }

    setupRGBControls() {
        const redSlider = document.getElementById('rgb-red');
        const greenSlider = document.getElementById('rgb-green');
        const blueSlider = document.getElementById('rgb-blue');
        const redValue = document.getElementById('rgb-red-value');
        const greenValue = document.getElementById('rgb-green-value');
        const blueValue = document.getElementById('rgb-blue-value');
        const colorPreview = document.getElementById('color-preview');

        // Sync sliders with number inputs
        redSlider.addEventListener('input', (e) => {
            redValue.value = e.target.value;
            this.updateColorPreview();
            this.updateConfigFromForm();
        });

        greenSlider.addEventListener('input', (e) => {
            greenValue.value = e.target.value;
            this.updateColorPreview();
            this.updateConfigFromForm();
        });

        blueSlider.addEventListener('input', (e) => {
            blueValue.value = e.target.value;
            this.updateColorPreview();
            this.updateConfigFromForm();
        });

        redValue.addEventListener('input', (e) => {
            redSlider.value = e.target.value;
            this.updateColorPreview();
        });

        greenValue.addEventListener('input', (e) => {
            greenSlider.value = e.target.value;
            this.updateColorPreview();
        });

        blueValue.addEventListener('input', (e) => {
            blueSlider.value = e.target.value;
            this.updateColorPreview();
        });

        // Color preset buttons
        document.querySelectorAll('.preset-buttons .btn').forEach(button => {
            button.addEventListener('click', (e) => {
                const color = e.target.dataset.color.split(',');
                redSlider.value = redValue.value = color[0];
                greenSlider.value = greenValue.value = color[1];
                blueSlider.value = blueValue.value = color[2];
                this.updateColorPreview();
                this.updateConfigFromForm();
            });
        });

        // Initial color preview
        this.updateColorPreview();
    }

    updateColorPreview() {
        const red = document.getElementById('rgb-red').value;
        const green = document.getElementById('rgb-green').value;
        const blue = document.getElementById('rgb-blue').value;
        
        const colorPreview = document.getElementById('color-preview');
        const color = `rgb(${red}, ${green}, ${blue})`;
        colorPreview.style.backgroundColor = color;
        
        // Update text color for better contrast
        const brightness = (parseInt(red) * 299 + parseInt(green) * 587 + parseInt(blue) * 114) / 1000;
        colorPreview.style.color = brightness > 128 ? '#000' : '#fff';
        colorPreview.textContent = `RGB(${red}, ${green}, ${blue})`;
    }

    loadDefaultConfig() {
        this.currentConfig = {
            version: '1.1',
            description: 'Goblin Gauge Configuration - X27 Motor Support',
            hardware: {
                platform: 'Arduino Mega 2560',
                alternatives: [
                    {
                        platform: 'Arduino Nano',
                        limitation: 'Max 4 gauges without I2C expansion'
                    }
                ]
            },
            vehicle: {
                make: 'Chevrolet',
                model: 'Cobalt',
                years: '2006-2010',
                protocol: 'GM'
            },
            gauges: {
                speedometer: {
                    name: 'Speedometer',
                    pid: '010D',
                    unit: 'mph',
                    minValue: 0,
                    maxValue: 150,
                    pins: { a1: 4, a2: 5, b1: 6, b2: 7 },
                    position: 'left'
                },
                tachometer: {
                    name: 'Tachometer',
                    pid: '010C',
                    unit: 'rpm',
                    minValue: 0,
                    maxValue: 6000,
                    pins: { a1: 8, a2: 9, b1: 10, b2: 11 },
                    position: 'right'
                },
                fuelGauge: {
                    name: 'Fuel Level',
                    pid: '012F',
                    unit: '%',
                    minValue: 0,
                    maxValue: 100,
                    pins: { a1: 12, a2: 13, b1: 22, b2: 23 },
                    position: 'center'
                }
            },
            obd: {
                rxPin: 2,
                txPin: 3,
                baudRate: 9600,
                timeout: 3000
            },
            stepper: {
                type: 'X27',
                stepsPerRevolution: 940,
                maxAngle: 315,
                stepDelay: 2000,
                controlMethod: 'direct'
            },
            display: {
                updateInterval: 100,
                smoothMovement: true,
                selfTestOnStartup: true,
                maxGauges: 12
            },
            illumination: {
                enabled: true,
                illuminatorPin: 'A0',
                rgbPins: {
                    red: 44,
                    green: 45,
                    blue: 46
                },
                defaultColor: {
                    red: 255,
                    green: 255,
                    blue: 255
                }
            }
        };
        
        this.updateFormFromConfig();
        this.renderGauges();
        this.updateStatus('Default configuration loaded', 'ok');
    }

    async loadPidDatabase() {
        // In a real implementation, this would load from pids.yaml
        // For now, we'll use a simplified version
        this.pidDatabase = {
            '010C': {
                name: 'Engine RPM',
                description: 'Engine speed in revolutions per minute',
                unit: 'rpm',
                minValue: 0,
                maxValue: 6000
            },
            '010D': {
                name: 'Vehicle Speed',
                description: 'Vehicle speed sensor reading',
                unit: 'km/h',
                minValue: 0,
                maxValue: 255
            },
            '0111': {
                name: 'Throttle Position',
                description: 'Absolute throttle position',
                unit: '%',
                minValue: 0,
                maxValue: 100
            },
            '012F': {
                name: 'Fuel Tank Level',
                description: 'Fuel tank level input',
                unit: '%',
                minValue: 0,
                maxValue: 100
            },
            '0105': {
                name: 'Engine Coolant Temperature',
                description: 'Engine coolant temperature',
                unit: '°C',
                minValue: -40,
                maxValue: 215
            }
        };
    }

    loadConfiguration(config, filePath, isExample = false) {
        this.currentConfig = config;
        this.currentFilePath = isExample ? null : filePath;
        
        this.updateFormFromConfig();
        this.renderGauges();
        
        const status = isExample ? 
            'Example configuration loaded (not saved)' : 
            `Configuration loaded: ${filePath}`;
        this.updateStatus(status, 'ok');
    }

    updateFormFromConfig() {
        if (!this.currentConfig) return;

        // General settings
        document.getElementById('version').value = this.currentConfig.version || '1.0';
        document.getElementById('description').value = this.currentConfig.description || '';
        
        if (this.currentConfig.vehicle) {
            document.getElementById('vehicle-make').value = this.currentConfig.vehicle.make || '';
            document.getElementById('vehicle-model').value = this.currentConfig.vehicle.model || '';
            document.getElementById('vehicle-years').value = this.currentConfig.vehicle.years || '';
        }

        // OBD settings
        if (this.currentConfig.obd) {
            document.getElementById('obd-rx-pin').value = this.currentConfig.obd.rxPin || 2;
            document.getElementById('obd-tx-pin').value = this.currentConfig.obd.txPin || 3;
            document.getElementById('obd-baud-rate').value = this.currentConfig.obd.baudRate || 9600;
            document.getElementById('obd-timeout').value = this.currentConfig.obd.timeout || 3000;
        }

        // Stepper settings
        if (this.currentConfig.stepper) {
            document.getElementById('steps-per-revolution').value = this.currentConfig.stepper.stepsPerRevolution || 200;
            document.getElementById('max-angle').value = this.currentConfig.stepper.maxAngle || 270;
            document.getElementById('motor-speed').value = this.currentConfig.stepper.speed || 60;
            document.getElementById('microstepping').value = this.currentConfig.stepper.microstepping || 4;
            document.getElementById('driver-type').value = this.currentConfig.stepper.driver || 'A4988';
        }

        // Display settings
        if (this.currentConfig.display) {
            document.getElementById('update-interval').value = this.currentConfig.display.updateInterval || 100;
            document.getElementById('smooth-movement').checked = this.currentConfig.display.smoothMovement !== false;
            document.getElementById('self-test').checked = this.currentConfig.display.selfTestOnStartup !== false;
        }
    }

    updateConfigFromForm() {
        if (!this.currentConfig) return;

        // General settings
        this.currentConfig.description = document.getElementById('description').value;
        
        if (!this.currentConfig.vehicle) this.currentConfig.vehicle = {};
        this.currentConfig.vehicle.make = document.getElementById('vehicle-make').value;
        this.currentConfig.vehicle.model = document.getElementById('vehicle-model').value;
        this.currentConfig.vehicle.years = document.getElementById('vehicle-years').value;

        // OBD settings
        if (!this.currentConfig.obd) this.currentConfig.obd = {};
        this.currentConfig.obd.rxPin = parseInt(document.getElementById('obd-rx-pin').value) || document.getElementById('obd-rx-pin').value;
        this.currentConfig.obd.txPin = parseInt(document.getElementById('obd-tx-pin').value) || document.getElementById('obd-tx-pin').value;
        this.currentConfig.obd.baudRate = parseInt(document.getElementById('obd-baud-rate').value);
        this.currentConfig.obd.timeout = parseInt(document.getElementById('obd-timeout').value);

        // Stepper settings
        if (!this.currentConfig.stepper) this.currentConfig.stepper = {};
        this.currentConfig.stepper.stepsPerRevolution = parseInt(document.getElementById('steps-per-revolution').value);
        this.currentConfig.stepper.maxAngle = parseInt(document.getElementById('max-angle').value);
        this.currentConfig.stepper.speed = parseInt(document.getElementById('motor-speed').value);
        this.currentConfig.stepper.microstepping = parseInt(document.getElementById('microstepping').value);
        this.currentConfig.stepper.driver = document.getElementById('driver-type').value;

        // Display settings
        if (!this.currentConfig.display) this.currentConfig.display = {};
        this.currentConfig.display.updateInterval = parseInt(document.getElementById('update-interval').value);
        this.currentConfig.display.smoothMovement = document.getElementById('smooth-movement').checked;
        this.currentConfig.display.selfTestOnStartup = document.getElementById('self-test').checked;

        this.updateStatus('Configuration modified', 'warning');
    }

    renderGauges() {
        const container = document.getElementById('gauges-container');
        container.innerHTML = '';

        if (!this.currentConfig || !this.currentConfig.gauges) return;

        Object.entries(this.currentConfig.gauges).forEach(([gaugeId, gaugeConfig]) => {
            const gaugeCard = this.createGaugeCard(gaugeId, gaugeConfig);
            container.appendChild(gaugeCard);
        });
    }

    createGaugeCard(gaugeId, gaugeConfig) {
        const card = document.createElement('div');
        card.className = 'gauge-card';
        card.dataset.gaugeId = gaugeId;

        const availablePids = Object.entries(this.pidDatabase).map(([pid, info]) => 
            `<option value="${pid}" ${gaugeConfig.pid === pid ? 'selected' : ''}>${pid} - ${info.name}</option>`
        ).join('');

        const pinOptions = this.availablePins.map(pin => 
            `<option value="${pin}">${pin}</option>`
        ).join('');

        card.innerHTML = `
            <div class="gauge-header">
                <h3>${gaugeConfig.name || gaugeId}</h3>
                <button class="btn btn-danger btn-sm remove-gauge" data-gauge-id="${gaugeId}">Remove</button>
            </div>
            <div class="gauge-body">
                <div class="gauge-row">
                    <div class="form-group">
                        <label>Gauge Name:</label>
                        <input type="text" class="gauge-name" value="${gaugeConfig.name || ''}" data-field="name">
                    </div>
                    <div class="form-group">
                        <label>Position:</label>
                        <select class="gauge-position" data-field="position">
                            <option value="left" ${gaugeConfig.position === 'left' ? 'selected' : ''}>Left</option>
                            <option value="center" ${gaugeConfig.position === 'center' ? 'selected' : ''}>Center</option>
                            <option value="right" ${gaugeConfig.position === 'right' ? 'selected' : ''}>Right</option>
                        </select>
                    </div>
                </div>

                <div class="pin-assignment">
                    <h4>X27 Motor Pin Assignment</h4>
                    <div class="pin-row">
                        <div class="form-group">
                            <label>Coil A1 Pin:</label>
                            <select class="a1-pin" data-field="pins.a1">
                                ${pinOptions}
                            </select>
                        </div>
                        <div class="form-group">
                            <label>Coil A2 Pin:</label>
                            <select class="a2-pin" data-field="pins.a2">
                                ${pinOptions}
                            </select>
                        </div>
                    </div>
                    <div class="pin-row">
                        <div class="form-group">
                            <label>Coil B1 Pin:</label>
                            <select class="b1-pin" data-field="pins.b1">
                                ${pinOptions}
                            </select>
                        </div>
                        <div class="form-group">
                            <label>Coil B2 Pin:</label>
                            <select class="b2-pin" data-field="pins.b2">
                                ${pinOptions}
                            </select>
                        </div>
                    </div>
                </div>

                <div class="pid-selection">
                    <h4>PID Assignment</h4>
                    <div class="form-group">
                        <label>PID:</label>
                        <select class="gauge-pid" data-field="pid">
                            <option value="">Select PID...</option>
                            ${availablePids}
                        </select>
                        <div class="pid-info">
                            ${this.pidDatabase[gaugeConfig.pid] ? 
                                `${this.pidDatabase[gaugeConfig.pid].description} (${this.pidDatabase[gaugeConfig.pid].unit})` : 
                                'Select a PID to see description'
                            }
                        </div>
                    </div>
                </div>

                <div class="gauge-row">
                    <div class="form-group">
                        <label>Unit:</label>
                        <input type="text" class="gauge-unit" value="${gaugeConfig.unit || ''}" data-field="unit">
                    </div>
                    <div class="form-group">
                        <label>Min Value:</label>
                        <input type="number" class="gauge-min" value="${gaugeConfig.minValue || 0}" data-field="minValue">
                    </div>
                </div>
                <div class="gauge-row">
                    <div class="form-group">
                        <label>Max Value:</label>
                        <input type="number" class="gauge-max" value="${gaugeConfig.maxValue || 100}" data-field="maxValue">
                    </div>
                    <div></div>
                </div>
            </div>
        `;

        // Set current pin values for X27 4-pin configuration
        const a1Pin = card.querySelector('.a1-pin');
        const a2Pin = card.querySelector('.a2-pin');
        const b1Pin = card.querySelector('.b1-pin');
        const b2Pin = card.querySelector('.b2-pin');
        
        a1Pin.value = gaugeConfig.pins?.a1 || '';
        a2Pin.value = gaugeConfig.pins?.a2 || '';
        b1Pin.value = gaugeConfig.pins?.b1 || '';
        b2Pin.value = gaugeConfig.pins?.b2 || '';

        // Add event listeners
        card.addEventListener('change', (e) => {
            if (e.target.matches('.gauge-name, .gauge-position, .gauge-pid, .gauge-unit, .gauge-min, .gauge-max, .a1-pin, .a2-pin, .b1-pin, .b2-pin')) {
                this.updateGaugeConfig(gaugeId, e.target);
            }
        });

        card.querySelector('.remove-gauge').addEventListener('click', () => {
            this.removeGauge(gaugeId);
        });

        // PID change handler for info update
        card.querySelector('.gauge-pid').addEventListener('change', (e) => {
            const pidInfo = card.querySelector('.pid-info');
            const pid = e.target.value;
            if (pid && this.pidDatabase[pid]) {
                pidInfo.textContent = `${this.pidDatabase[pid].description} (${this.pidDatabase[pid].unit})`;
            } else {
                pidInfo.textContent = 'Select a PID to see description';
            }
        });

        return card;
    }

    updateGaugeConfig(gaugeId, element) {
        if (!this.currentConfig || !this.currentConfig.gauges) return;
        
        const field = element.dataset.field;
        let value = element.type === 'number' ? parseFloat(element.value) : element.value;

        if (field.includes('.')) {
            const [parent, child] = field.split('.');
            if (!this.currentConfig.gauges[gaugeId][parent]) {
                this.currentConfig.gauges[gaugeId][parent] = {};
            }
            this.currentConfig.gauges[gaugeId][parent][child] = isNaN(value) ? element.value : value;
        } else {
            this.currentConfig.gauges[gaugeId][field] = value;
        }

        this.updateStatus('Configuration modified', 'warning');
    }

    addGauge() {
        if (!this.currentConfig || !this.currentConfig.gauges) return;
        
        const newId = `gauge${Object.keys(this.currentConfig.gauges).length + 1}`;
        this.currentConfig.gauges[newId] = {
            name: `New Gauge`,
            pid: '',
            unit: '',
            minValue: 0,
            maxValue: 100,
            pins: { a1: '', a2: '', b1: '', b2: '' },
            position: 'left'
        };

        this.renderGauges();
        this.updateStatus('Gauge added', 'ok');
    }

    removeGauge(gaugeId) {
        if (!this.currentConfig || !this.currentConfig.gauges) return;
        
        if (confirm(`Are you sure you want to remove the ${this.currentConfig.gauges[gaugeId]?.name || gaugeId} gauge?`)) {
            delete this.currentConfig.gauges[gaugeId];
            this.renderGauges();
            this.updateStatus('Gauge removed', 'ok');
        }
    }

    removeSelectedGauge() {
        if (!this.currentConfig || !this.currentConfig.gauges) return;
        
        // For simplicity, remove the last gauge
        const gaugeIds = Object.keys(this.currentConfig.gauges);
        if (gaugeIds.length > 0) {
            this.removeGauge(gaugeIds[gaugeIds.length - 1]);
        }
    }

    async validateConfiguration() {
        const result = await ipcRenderer.invoke('validate-config', this.currentConfig);
        
        const resultsDiv = document.getElementById('validation-results');
        resultsDiv.innerHTML = '';

        if (result.valid) {
            resultsDiv.className = 'validation-results validation-success';
            resultsDiv.innerHTML = `
                <h3><i class="status-indicator status-ok"></i>Configuration Valid</h3>
                <p>Your configuration passed all validation checks!</p>
            `;
        } else {
            resultsDiv.className = 'validation-results validation-error';
            resultsDiv.innerHTML = `
                <h3><i class="status-indicator status-error"></i>Configuration Issues Found</h3>
            `;
        }

        if (result.errors && result.errors.length > 0) {
            const errorsList = document.createElement('div');
            errorsList.innerHTML = `
                <h4>Errors:</h4>
                <ul class="validation-list">
                    ${result.errors.map(error => `<li>${error}</li>`).join('')}
                </ul>
            `;
            resultsDiv.appendChild(errorsList);
        }

        if (result.warnings && result.warnings.length > 0) {
            const warningsList = document.createElement('div');
            warningsList.innerHTML = `
                <h4>Warnings:</h4>
                <ul class="validation-list">
                    ${result.warnings.map(warning => `<li>${warning}</li>`).join('')}
                </ul>
            `;
            resultsDiv.appendChild(warningsList);
        }

        this.updateStatus(`Validation ${result.valid ? 'passed' : 'failed'}`, result.valid ? 'ok' : 'error');
    }

    exportConfiguration() {
        const yamlContent = yaml.dump(this.currentConfig, { 
            lineWidth: -1, 
            noRefs: true,
            sortKeys: false
        });
        
        document.getElementById('preview-content').textContent = yamlContent;
        this.updateStatus('Configuration exported to preview', 'ok');
    }

    async saveConfiguration() {
        const result = await ipcRenderer.invoke('save-config', {
            config: this.currentConfig,
            filePath: this.currentFilePath
        });

        if (result.success) {
            this.currentFilePath = result.filePath;
            this.updateStatus(`Configuration saved: ${result.filePath}`, 'ok');
        } else {
            this.updateStatus(`Save failed: ${result.error}`, 'error');
        }
    }

    async saveConfigurationAs() {
        const result = await ipcRenderer.invoke('save-config', {
            config: this.currentConfig,
            filePath: null // Force save-as dialog
        });

        if (result.success) {
            this.currentFilePath = result.filePath;
            this.updateStatus(`Configuration saved as: ${result.filePath}`, 'ok');
        } else {
            this.updateStatus(`Save failed: ${result.error}`, 'error');
        }
    }

    updateStatus(message, type) {
        const statusElement = document.getElementById('file-status');
        statusElement.innerHTML = `<span class="status-indicator status-${type}"></span>${message}`;
    }
}

// Initialize the application
document.addEventListener('DOMContentLoaded', () => {
    new GoblinGaugeConfig();
});