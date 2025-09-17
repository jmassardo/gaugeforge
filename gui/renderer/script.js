const { ipcRenderer } = require('electron');
const yaml = require('js-yaml');

// Global variables
let currentDashboardLayout = 'dual-split';

class GaugeForgeConfig {
    constructor() {
        this.currentConfig = null;
        this.currentFilePath = null;
        this.hasUnsavedChanges = false; // Track unsaved changes
        this.currentEditingPosition = null; // Track position for new gauge placement
        this.gridSize = 200; // Default grid size matches gauge card dimensions
        this.snapToGrid = true; // Default snap-to-grid enabled
        // Extended pin list for Arduino Mega support
        this.availablePins = [
            2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12, 13, 14, 15, 16, 17, 18, 19, 20, 21, 22, 23, 24, 25, 26, 27, 28, 29, 30, 31,
            32, 33, 34, 35, 36, 37, 38, 39, 40, 41, 42, 43, 44, 45, 46, 47, 48, 49, 50, 51, 52, 53,
            'A0', 'A1', 'A2', 'A3', 'A4', 'A5', 'A6', 'A7', 'A8', 'A9', 'A10', 'A11', 'A12', 'A13', 'A14', 'A15'
        ];
        this.pidDatabase = null;
        this.calculatedPids = []; // Store calculated PIDs
        
        this.init();
    }

    async init() {
        this.setupNavigation();
        this.setupEventListeners();
        this.setupLiveDataFeatures(); // Add Live Data initialization
        // Don't load default config here - main process will load last config or default
        await this.loadPidDatabase();
        this.setupPidManagement();
        
        // Initialize file name display
        this.updateCurrentFile();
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
                
                // Special handling for calculated PIDs section
                if (sectionId === 'calculated-pids') {
                    this.renderCalculatedPidsSection();
                }
            });
        });
    }

    markUnsavedChanges() {
        this.hasUnsavedChanges = true;
        this.updateSaveStatus();
    }

    markChangesSaved() {
        this.hasUnsavedChanges = false;
        this.updateSaveStatus();
    }

    updateSaveStatus() {
        const saveButton = document.getElementById('save-config-btn');
        const discardButton = document.getElementById('discard-changes-btn');
        const unsavedIndicator = document.getElementById('unsaved-indicator');
        const statusElement = document.querySelector('.save-status');
        
        if (saveButton) {
            if (this.hasUnsavedChanges) {
                saveButton.style.fontWeight = 'bold';
                saveButton.style.background = '#0066cc';
            } else {
                saveButton.style.fontWeight = 'normal';
                saveButton.style.background = '#2d2d2d';
            }
        }
        
        if (discardButton) {
            discardButton.style.display = this.hasUnsavedChanges ? 'block' : 'none';
        }
        
        if (unsavedIndicator) {
            if (this.hasUnsavedChanges) {
                unsavedIndicator.classList.remove('hidden');
            } else {
                unsavedIndicator.classList.add('hidden');
            }
        }
        
        // Update window title to show unsaved changes
        const title = this.hasUnsavedChanges ? 
            'GaugeForge Configuration *' : 
            'GaugeForge Configuration';
        document.title = title;
        
        // Update status text
        if (statusElement) {
            if (this.hasUnsavedChanges) {
                statusElement.textContent = 'Unsaved changes';
                statusElement.className = 'save-status unsaved';
            } else {
                statusElement.textContent = 'All changes saved';
                statusElement.className = 'save-status saved';
            }
        }
    }

    setupEventListeners() {
        // Form change handlers
        document.addEventListener('change', (e) => {
            if (e.target.matches('input, select, textarea')) {
                this.updateConfigFromForm();
            }
        });

        // Toolbar button handlers
        this.setupToolbarButtons();

        // Modal event listeners
        this.setupModalEventListeners();

        // Validation
        document.getElementById('validate-config').addEventListener('click', () => {
            this.validateConfiguration();
        });

        // Update Controller
        document.getElementById('update-controller').addEventListener('click', () => {
            this.showArduinoUpdateModal();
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
        
        // Calculated PID event listeners
        ipcRenderer.on('calculated-pid-added', (event, details) => {
            console.log('Calculated PID added:', details);
            this.loadCalculatedPids().then(() => {
                this.populatePidDropdowns();
                this.renderCalculatedPidsSection();
            });
        });
        
        ipcRenderer.on('calculated-pid-removed', (event, details) => {
            console.log('Calculated PID removed:', details);
            this.loadCalculatedPids().then(() => {
                this.populatePidDropdowns();
                this.renderCalculatedPidsSection();
            });
        });
        
        ipcRenderer.on('calculated-pid-updated', (event, details) => {
            console.log('Calculated PID updated:', details);
            this.loadCalculatedPids().then(() => {
                this.populatePidDropdowns();
                this.renderCalculatedPidsSection();
            });
        });

        // Calculated PIDs section handlers
        document.getElementById('add-calculated-pid-btn').addEventListener('click', () => {
            this.openFormulaBuilder();
        });

        document.getElementById('open-formula-builder-btn').addEventListener('click', () => {
            this.openFormulaBuilder();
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

    setupToolbarButtons() {
        // Open configuration button
        document.getElementById('open-config-btn').addEventListener('click', () => {
            ipcRenderer.invoke('open-configuration');
        });

        // Save configuration button
        document.getElementById('save-config-btn').addEventListener('click', () => {
            this.saveConfiguration();
        });

        // Save as configuration button
        document.getElementById('save-as-config-btn').addEventListener('click', () => {
            this.saveConfigurationAs();
        });

        // Load defaults button
        document.getElementById('load-defaults-btn').addEventListener('click', () => {
            if (confirm('This will replace your current configuration with the default. Continue?')) {
                ipcRenderer.invoke('load-example', 'examples/config-default.yaml');
            }
        });

        // Discard changes button
        document.getElementById('discard-changes-btn').addEventListener('click', () => {
            if (confirm('Discard all unsaved changes and reload the last saved configuration?')) {
                if (this.currentFilePath) {
                    // Reload from current file
                    this.reloadConfiguration();
                } else {
                    // Load defaults
                    this.loadDefaultConfiguration();
                }
            }
        });
    }

    loadDefaultConfig() {
        this.currentConfig = {
            version: '1.1',
            description: 'GaugeForge Configuration - X27 Motor Support',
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
                gauge1: {
                    name: 'Speedometer',
                    gaugeType: 'single',
                    pid: '010D',
                    unit: 'mph',
                    minValue: 0,
                    maxValue: 150,
                    position: 1,
                    enabled: true,
                    pins: { a1: 2, a2: 3, b1: 4, b2: 5 }
                },
                gauge2: {
                    name: 'Tachometer',
                    gaugeType: 'dual-top',
                    pid: '010C',
                    unit: 'rpm',
                    minValue: 0,
                    maxValue: 6000,
                    position: 2,
                    enabled: true,
                    pins: { a1: 6, a2: 7, b1: 8, b2: 9 }
                },
                gauge3: {
                    name: 'Fuel Level',
                    gaugeType: 'quad-top-left',
                    pid: '012F',
                    unit: '%',
                    minValue: 0,
                    maxValue: 100,
                    position: 3,
                    enabled: true,
                    pins: { a1: 10, a2: 11, b1: 12, b2: 13 }
                },
                gauge4: {
                    name: 'Engine Temp',
                    gaugeType: 'quad-top',
                    pid: '0105',
                    unit: '°F',
                    minValue: 160,
                    maxValue: 260,
                    position: 4,
                    enabled: true,
                    pins: { a1: 14, a2: 15, b1: 16, b2: 17 }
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
                stepsPerRevolution: 945,
                maxAngle: 315,
                speed: 100
            },
            display: {
                smoothMovement: true,
                selfTestOnStartup: true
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
        this.renderDashboard();
        this.updateCurrentFile(); // Update the file name display
        this.updateStatus('Default configuration loaded', 'ok');
    }

    async loadPidDatabase() {
        try {
            const result = await ipcRenderer.invoke('load-pids');
            if (result.success) {
                this.pidDatabase = result.data;
                console.log('PID database loaded successfully');
            } else {
                console.error('Failed to load PID database:', result.error);
                this.updateStatus('Failed to load PID database', 'error');
                // Fallback to empty database
                this.pidDatabase = { version: '1.0', description: 'Empty PID Database', pids: {} };
            }
            
            // Load calculated PIDs
            await this.loadCalculatedPids();
            
            // Update dropdowns with both regular and calculated PIDs
            this.populatePidDropdowns();
            
            // Render calculated PIDs section
            this.renderCalculatedPidsSection();
            
        } catch (error) {
            console.error('Error loading PID database:', error);
            this.updateStatus('Error loading PID database', 'error');
            // Fallback to empty database
            this.pidDatabase = { version: '1.0', description: 'Empty PID Database', pids: {} };
        }
    }

    async loadCalculatedPids() {
        try {
            const result = await ipcRenderer.invoke('get-calculated-pids');
            if (result.success) {
                this.calculatedPids = result.pids || [];
                console.log(`Loaded ${this.calculatedPids.length} calculated PIDs`);
            } else {
                console.warn('Failed to load calculated PIDs:', result.error);
                this.calculatedPids = [];
            }
        } catch (error) {
            console.error('Error loading calculated PIDs:', error);
            this.calculatedPids = [];
        }
    }

    // Open Formula Builder window
    openFormulaBuilder() {
        ipcRenderer.send('open-formula-builder');
    }

    // Render the calculated PIDs section
    renderCalculatedPidsSection() {
        const container = document.getElementById('calculated-pids-container');
        const countElement = document.getElementById('calculated-pids-count');
        const noCalculatedPids = document.getElementById('no-calculated-pids');

        // Update count
        countElement.textContent = this.calculatedPids.length;

        if (!this.calculatedPids || this.calculatedPids.length === 0) {
            // Show empty state
            noCalculatedPids.style.display = 'block';
            // Hide any existing cards
            const cards = container.querySelectorAll('.calculated-pid-card');
            cards.forEach(card => card.remove());
            return;
        }

        // Hide empty state
        noCalculatedPids.style.display = 'none';

        // Clear existing cards
        const existingCards = container.querySelectorAll('.calculated-pid-card');
        existingCards.forEach(card => card.remove());

        // Create cards for each calculated PID
        this.calculatedPids.forEach(pid => {
            const card = this.createCalculatedPidCard(pid);
            container.appendChild(card);
        });
    }

    // Create a calculated PID card
    createCalculatedPidCard(pid) {
        const card = document.createElement('div');
        card.className = 'calculated-pid-card';
        card.dataset.pidId = pid.id;

        card.innerHTML = `
            <div class="calculated-pid-header">
                <div class="calculated-pid-info">
                    <h4>
                        ${pid.name}
                        <span class="calculated-pid-id">calc:${pid.id}</span>
                    </h4>
                    <p class="calculated-pid-description">${pid.description}</p>
                    <span class="calculated-pid-unit">${pid.unit}</span>
                </div>
                <div class="calculated-pid-actions">
                    <button class="btn btn-edit" onclick="gaugeForgeConfig.editCalculatedPid('${pid.id}')">
                        ✏️ Edit
                    </button>
                    <button class="btn btn-delete" onclick="gaugeForgeConfig.deleteCalculatedPid('${pid.id}', '${pid.name}')">
                        🗑️ Delete
                    </button>
                </div>
            </div>
            <div class="calculated-pid-formula">
                <strong>Formula:</strong> ${pid.formula}
            </div>
        `;

        return card;
    }

    // Edit a calculated PID
    async editCalculatedPid(pidId) {
        console.log('Editing calculated PID:', pidId);
        // For now, just open the formula builder
        // In the future, we could pass the PID ID to pre-fill the form
        this.openFormulaBuilder();
    }

    // Delete a calculated PID
    async deleteCalculatedPid(pidId, pidName) {
        const confirmed = confirm(`Are you sure you want to delete the calculated PID "${pidName}"?\n\nThis action cannot be undone.`);
        if (!confirmed) return;

        try {
            const result = await ipcRenderer.invoke('remove-calculated-pid', pidId);
            if (result.success) {
                console.log(`Calculated PID "${pidName}" deleted successfully`);
                // The calculated-pid-removed event will trigger rerending
            } else {
                alert(`Failed to delete calculated PID: ${result.error}`);
            }
        } catch (error) {
            console.error('Error deleting calculated PID:', error);
            alert('An error occurred while deleting the calculated PID.');
        }
    }

    // Include calculated PIDs in configuration for persistence
    async includeCalculatedPidsInConfig() {
        try {
            // Get current calculated PIDs from the backend
            const result = await ipcRenderer.invoke('get-calculated-pids');
            if (result.success && result.pids && result.pids.length > 0) {
                // Add calculated PIDs to the configuration
                if (!this.currentConfig.calculatedPids) {
                    this.currentConfig.calculatedPids = [];
                }
                this.currentConfig.calculatedPids = result.pids;
                console.log('✅ Included calculated PIDs in configuration:', result.pids.length);
            } else {
                // No calculated PIDs to save, but ensure the property exists
                this.currentConfig.calculatedPids = [];
                console.log('📄 No calculated PIDs to save - cleared configuration');
            }
        } catch (error) {
            console.error('Error including calculated PIDs in config:', error);
            // Don't fail the save operation, just log the error
            this.currentConfig.calculatedPids = [];
        }
    }

    // Load calculated PIDs from configuration
    async loadCalculatedPidsFromConfig() {
        try {
            if (this.currentConfig && this.currentConfig.calculatedPids && this.currentConfig.calculatedPids.length > 0) {
                console.log('🔄 Loading calculated PIDs from configuration:', this.currentConfig.calculatedPids.length);
                
                // Clear existing calculated PIDs in backend first
                await ipcRenderer.invoke('clear-calculated-pids');
                
                // Load each calculated PID from configuration
                for (const pidDef of this.currentConfig.calculatedPids) {
                    const result = await ipcRenderer.invoke('add-calculated-pid', pidDef);
                    if (!result.success) {
                        console.error('Failed to load calculated PID:', pidDef.name, result.error);
                    }
                }
                
                // Refresh the UI
                await this.loadCalculatedPids();
                console.log('✅ Successfully loaded calculated PIDs from configuration');
            } else {
                console.log('📄 No calculated PIDs found in configuration');
            }
        } catch (error) {
            console.error('Error loading calculated PIDs from config:', error);
        }
    }

    loadConfiguration(config, filePath, isExample = false) {
        this.currentConfig = config;
        this.currentFilePath = isExample ? null : filePath;
        
        const updateUI = async () => {
            this.markChangesSaved(); // Mark as saved since we just loaded from file
            this.updateFormFromConfig();
            this.renderDashboard();
            
            // Load calculated PIDs from configuration if present
            await this.loadCalculatedPidsFromConfig();
            
            this.renderCalculatedPidsSection();
            this.updateCurrentFile(); // Update the file name display
            this.refreshLiveDataDropdowns(); // Refresh Live Data dropdowns when config changes
            
            // Better status display
            let status;
            if (isExample) {
                status = '📄 Default Configuration (unsaved)';
            } else if (filePath) {
                const filename = filePath.split('/').pop() || filePath.split('\\').pop();
                status = `📄 ${filename}`;
            } else {
                status = '📄 Untitled Configuration';
            }
            
            this.updateStatus(status, 'ok');
        };

        if (document.readyState === 'loading') {
            document.addEventListener('DOMContentLoaded', updateUI);
        } else {
            updateUI();
        }
    }

    async reloadConfiguration() {
        if (this.currentFilePath) {
            console.log('Reloading configuration from:', this.currentFilePath);
            try {
                const result = await ipcRenderer.invoke('reload-current-config');
                if (result.success) {
                    // The main process will send 'load-configuration' event automatically
                    // so we don't need to manually call loadConfiguration here
                    this.markChangesSaved();
                    this.updateStatus('Configuration reloaded', 'ok');
                } else if (result.error) {
                    console.error('Error reloading configuration:', result.error);
                    this.updateStatus(`Error reloading: ${result.error}`, 'error');
                }
            } catch (error) {
                console.error('Error reloading configuration:', error);
                this.updateStatus('Error reloading configuration', 'error');
            }
        } else {
            // No file path, load defaults
            this.loadDefaultConfiguration();
        }
    }

    loadDefaultConfiguration() {
        console.log('Loading default configuration');
        // Create a basic default configuration
        const defaultConfig = {
            version: '1.0',
            description: 'Default GaugeForge Configuration',
            vehicle: {
                make: 'Generic',
                model: 'Vehicle',
                years: '2000-2024'
            },
            obd: {
                rxPin: 2,
                txPin: 3,
                baudRate: 9600,
                timeout: 3000
            },
            stepper: {
                stepsPerRevolution: 200,
                maxAngle: 270,
                speed: 60,
                microstepping: 4
            },
            display: {
                updateInterval: 100
            },
            gauges: {}
        };
        
        this.loadConfiguration(defaultConfig, null, true);
        this.updateStatus('Default configuration loaded', 'ok');
    }

    renderDashboard() {
        const container = document.getElementById('dashboard-container');
        if (!container) return;
        
        container.innerHTML = '';
        container.className = 'dashboard';

        if (!this.currentConfig || !this.currentConfig.gauges) {
            container.innerHTML = '<div class="empty-dashboard">No gauges configured</div>';
            return;
        }

        const gauges = this.currentConfig.gauges;
        
        const enabledItems = Object.entries(gauges).filter(([id, item]) => item.enabled !== false);
        
        if (enabledItems.length === 0) {
            container.innerHTML = '<div class="empty-dashboard">No gauges enabled</div>';
            return;
        }

        // Add the has-gauges class
        container.classList.add('has-gauges');

        // Create a 4x3 grid (12 positions)
        const gridSize = 12;
        const gaugesByPosition = new Map();
        
        // Sort gauges by position and assign them to grid slots
        enabledItems.forEach(([itemId, itemConfig]) => {
            const position = parseInt(itemConfig.position) || this.findNextAvailablePosition(gaugesByPosition);
            
            // Ensure position is within valid range (1-12)
            const validPosition = Math.max(1, Math.min(position, gridSize));
            
            // If position is taken, find next available
            const finalPosition = gaugesByPosition.has(validPosition) ? 
                this.findNextAvailablePosition(gaugesByPosition) : validPosition;
                
            console.log(`Assigning gauge ${itemId} to position ${finalPosition} (original: ${position})`);
            gaugesByPosition.set(finalPosition, { id: itemId, config: itemConfig });
            
            // Update config with final position
            itemConfig.position = finalPosition;
        });

        // Create gauge elements with explicit grid positioning
        console.log('--- GAUGE BY POSITION MAP ---');
        gaugesByPosition.forEach((value, key) => {
            console.log(`Position ${key}:`, value.id, value.config.name);
        });
        console.log('--- END MAP ---');
        
        // Create gauge elements with grid positioning
        gaugesByPosition.forEach((gaugeData, position) => {
            const { id, config } = gaugeData;
            console.log(`Creating gauge: ${id} at grid position ${position}`);
            
            const gaugeElement = this.createGaugeForGrid(id, config, position);
            container.appendChild(gaugeElement);
        });

        // Create placeholders for empty grid positions
        for (let position = 1; position <= 12; position++) {
            if (!gaugesByPosition.has(position)) {
                const placeholder = this.createGridPlaceholder(position);
                container.appendChild(placeholder);
            }
        }

        this.setupGridDragAndDrop();

        // Check for duplicate pin assignments and highlight errors
        setTimeout(() => {
            const duplicateCount = this.highlightDuplicatePins();
            if (duplicateCount > 0) {
                this.updateStatus(`⚠️ ${duplicateCount} gauge(s) have duplicate pin assignments`, 'error');
            }
        }, 100);
    }

    findNextAvailablePosition(gaugesByPosition) {
        for (let position = 1; position <= 12; position++) {
            if (!gaugesByPosition.has(position)) {
                return position;
            }
        }
        return 1; // Fallback
    }

    createGaugeForGrid(gaugeId, gaugeConfig, position) {
        let gaugeElement;
        
        if (gaugeConfig.layout && gaugeConfig.gauges) {
            // New cluster format
            gaugeElement = this.createGaugeClusterForGrid(gaugeId, gaugeConfig, position);
        } else {
            // Legacy individual gauge format
            gaugeElement = this.createIndividualGaugeForGrid(gaugeId, gaugeConfig, position);
        }
        
        return gaugeElement;
    }

    createGridPlaceholder(position) {
        const placeholder = document.createElement('div');
        // Make placeholder match gauge cluster structure exactly
        placeholder.className = `gauge-cluster single grid-placeholder grid-pos-${position}`;
        placeholder.dataset.position = position;
        
        // Create same internal structure as a gauge but with placeholder content
        const arrangement = document.createElement('div');
        arrangement.className = 'gauge-arrangement individual-arrangement';
        
        const placeholderContent = document.createElement('div');
        placeholderContent.className = 'placeholder-content';
        placeholderContent.innerHTML = `
            <div class="placeholder-icon">+</div>
            <div class="placeholder-text">Position ${position}</div>
            <div class="placeholder-hint">Click to add gauge</div>
        `;
        
        arrangement.appendChild(placeholderContent);
        placeholder.appendChild(arrangement);
        
        // Add click event to open add gauge modal
        placeholder.addEventListener('click', (e) => {
            e.preventDefault();
            e.stopPropagation();
            this.showAddGaugeModal(position);
        });
        
        // Add hover styling
        placeholder.style.cursor = 'pointer';
        
        return placeholder;
    }    createIndividualGaugeForGrid(gaugeId, gaugeConfig, position) {
        console.log('Creating individual gauge for grid:', gaugeId, 'position:', position);
        const gaugeElement = document.createElement('div');
        gaugeElement.className = 'gauge-cluster individual-gauge';
        gaugeElement.dataset.gaugeId = gaugeId;
        gaugeElement.dataset.position = position;
        
        // Calculate grid position (1-12 maps to 4x3 grid)
        // Position 1-4 = row 1, position 5-8 = row 2, position 9-12 = row 3
        const row = Math.ceil(position / 4);
        const col = ((position - 1) % 4) + 1;
        
        console.log(`Positioning gauge ${gaugeId} at grid position row:${row}, col:${col} (position ${position})`);
        
        // Set explicit grid positioning using CSS class
        gaugeElement.classList.add(`grid-pos-${position}`);
        
        const arrangement = document.createElement('div');
        arrangement.className = 'gauge-arrangement individual-arrangement';
        
        // Create gauge display based on gauge type
        const gaugeDisplay = this.createGaugeDisplay(gaugeId, gaugeConfig);
        arrangement.appendChild(gaugeDisplay);
        
        gaugeElement.appendChild(arrangement);
        
        // Add control buttons
        const controls = document.createElement('div');
        controls.className = 'gauge-controls';
        controls.innerHTML = `
            <button class="control-btn edit-btn" draggable="false" data-gauge-id="${gaugeId}" data-action="edit" title="Edit">⚙️</button>
            <button class="control-btn delete-btn" draggable="false" data-gauge-id="${gaugeId}" data-action="delete" title="Delete">×</button>
        `;
        gaugeElement.appendChild(controls);

        // Add click event to open configuration modal (only when not clicking control buttons)
        gaugeElement.addEventListener('click', (e) => {
            if (!gaugeElement.classList.contains('dragging') && !e.target.classList.contains('control-btn')) {
                this.showConfigModal(gaugeId);
            }
        });
        
        return gaugeElement;
    }

    createGaugeClusterForGrid(gaugeId, gaugeConfig, position) {
        console.log('Creating gauge cluster for grid:', gaugeId, 'position:', position);
        const cluster = document.createElement('div');
        cluster.className = `gauge-cluster ${gaugeConfig.layout || 'single'} size-5`;
        cluster.dataset.gaugeId = gaugeId;
        cluster.dataset.position = position;
        
        // Calculate grid position (1-12 maps to 4x3 grid)
        const row = Math.ceil(position / 4);
        const col = ((position - 1) % 4) + 1;
        
        console.log(`Positioning cluster ${gaugeId} at grid position row:${row}, col:${col} (position ${position})`);
        
        // Set explicit grid positioning using CSS class
        cluster.classList.add(`grid-pos-${position}`);
        
        const arrangement = this.createGaugeArrangement(gaugeConfig.layout || 'single', gaugeConfig);
        cluster.appendChild(arrangement);
        
        // Add control buttons
        const controls = document.createElement('div');
        controls.className = 'gauge-controls';
        controls.innerHTML = `
            <button class="control-btn edit-btn" draggable="false" data-gauge-id="${gaugeId}" data-action="edit" title="Edit">⚙️</button>
            <button class="control-btn delete-btn" draggable="false" data-gauge-id="${gaugeId}" data-action="delete" title="Delete">×</button>
        `;
        cluster.appendChild(controls);

        // Add click event to open configuration modal
        cluster.addEventListener('click', (e) => {
            if (!cluster.classList.contains('dragging') && !e.target.classList.contains('control-btn')) {
                this.showConfigModal(gaugeId);
            }
        });

        return cluster;
    }

    createSimpleGaugeCluster(enabledGauges) {
        const cluster = document.createElement('div');
        cluster.className = 'gauge-cluster simple-cluster';
        cluster.dataset.gaugeId = 'main-cluster'; // Add gauge ID for drag and drop
        cluster.style.left = '100px';
        cluster.style.top = '100px';
        
        const arrangement = document.createElement('div');
        arrangement.className = 'gauge-arrangement simple-arrangement';
        
        // Determine layout based on number of gauges
        let layout = 'single';
        if (enabledGauges.length >= 4) layout = 'quad';
        else if (enabledGauges.length >= 2) layout = 'double-horizontal';
        
        // Create visual representation based on layout
        if (layout === 'quad') {
            arrangement.appendChild(this.createQuadDisplay(enabledGauges.slice(0, 4)));
        } else if (layout === 'double-horizontal') {
            arrangement.appendChild(this.createDualDisplay(enabledGauges.slice(0, 2)));
        } else {
            arrangement.appendChild(this.createSingleDisplay(enabledGauges[0]));
        }
        
        cluster.appendChild(arrangement);
        
        // Add configuration button
        const configBtn = document.createElement('button');
        configBtn.className = 'gauge-config-btn';
        configBtn.textContent = '⚙️';
        configBtn.title = 'Configure Gauges';
        configBtn.onclick = () => this.showSimpleConfigModal(enabledGauges);
        cluster.appendChild(configBtn);
        
        return cluster;
    }

    createGaugeDisplay(gaugeId, gaugeConfig) {
        const gaugeType = gaugeConfig.gaugeType || 'single';
        
        switch (gaugeType) {
            case 'single':
                return this.createSingleGaugeDisplay(gaugeConfig);
            case 'dual-left':
                return this.createDualGaugeDisplay(gaugeConfig, 'left');
            case 'dual-right':
                return this.createDualGaugeDisplay(gaugeConfig, 'right');
            case 'dual-top':
                return this.createDualGaugeDisplay(gaugeConfig, 'top');
            case 'dual-bottom':
                return this.createDualGaugeDisplay(gaugeConfig, 'bottom');
            case 'quad-top-left':
                return this.createQuadGaugeDisplay(gaugeConfig, 'top-left');
            case 'quad-top-right':
                return this.createQuadGaugeDisplay(gaugeConfig, 'top-right');
            case 'quad-bottom-left':
                return this.createQuadGaugeDisplay(gaugeConfig, 'bottom-left');
            case 'quad-bottom-right':
                return this.createQuadGaugeDisplay(gaugeConfig, 'bottom-right');
            case 'quad-left':
                return this.createQuadCrossGaugeDisplay(gaugeConfig, 'left');
            case 'quad-right':
                return this.createQuadCrossGaugeDisplay(gaugeConfig, 'right');
            case 'quad-top':
                return this.createQuadCrossGaugeDisplay(gaugeConfig, 'top');
            case 'quad-bottom':
                return this.createQuadCrossGaugeDisplay(gaugeConfig, 'bottom');
            default:
                return this.createSingleGaugeDisplay(gaugeConfig);
        }
    }

    createSingleGaugeDisplay(gaugeConfig) {
        const wrapper = document.createElement('div');
        wrapper.className = 'individual-gauge single-gauge';
        
        const visual = document.createElement('div');
        visual.className = `gauge-visual gauge-svg-container size-5`;
        
        // Load the single gauge SVG icon
        visual.innerHTML = `<object data="../assets/gauge-icons/single.svg" type="image/svg+xml" class="gauge-svg"></object>`;
        
        const name = document.createElement('div');
        name.className = 'gauge-name';
        name.textContent = gaugeConfig.name || 'Unnamed';
        
        const pid = document.createElement('div');
        pid.className = 'gauge-pid';
        pid.textContent = gaugeConfig.pid ? `PID: ${gaugeConfig.pid}` : 'Not configured';
        
        wrapper.appendChild(visual);
        wrapper.appendChild(name);
        wrapper.appendChild(pid);
        
        return wrapper;
    }

    createDualGaugeDisplay(gaugeConfig, activeSection) {
        const wrapper = document.createElement('div');
        wrapper.className = `individual-gauge dual-gauge dual-${activeSection}`;
        
        const visual = document.createElement('div');
        visual.className = `gauge-visual gauge-svg-container size-5`;
        
        // Load the appropriate SVG icon
        const svgPath = `../assets/gauge-icons/dual-${activeSection}.svg`;
        visual.innerHTML = `<object data="${svgPath}" type="image/svg+xml" class="gauge-svg"></object>`;
        
        const name = document.createElement('div');
        name.className = 'gauge-name';
        name.textContent = gaugeConfig.name || 'Unnamed';
        
        const pid = document.createElement('div');
        pid.className = 'gauge-pid';
        pid.textContent = gaugeConfig.pid ? `PID: ${gaugeConfig.pid}` : 'Not configured';
        
        wrapper.appendChild(visual);
        wrapper.appendChild(name);
        wrapper.appendChild(pid);
        
        return wrapper;
    }

    createQuadGaugeDisplay(gaugeConfig, activeSection) {
        const wrapper = document.createElement('div');
        wrapper.className = `individual-gauge quad-gauge quad-${activeSection}`;
        
        const visual = document.createElement('div');
        // Use SVG container for proper visual display
        visual.className = `gauge-visual gauge-svg-container size-5`;
        
        // Load the appropriate quad SVG icon based on active section
        const iconFile = activeSection === 'top-right' ? 'quad-top-right.svg' : 
                       activeSection === 'bottom-right' ? 'quad-bottom-right.svg' :
                       activeSection === 'bottom-left' ? 'quad-bottom-left.svg' :
                       'quad-top-left.svg';
        
        visual.innerHTML = `<object data="../assets/gauge-icons/${iconFile}" type="image/svg+xml" class="gauge-svg"></object>`;
        
        const name = document.createElement('div');
        name.className = 'gauge-name';
        name.textContent = gaugeConfig.name || 'Unnamed';
        
        const pid = document.createElement('div');
        pid.className = 'gauge-pid';
        pid.textContent = gaugeConfig.pid ? `PID: ${gaugeConfig.pid}` : 'Not configured';
        
        wrapper.appendChild(visual);
        wrapper.appendChild(name);
        wrapper.appendChild(pid);
        
        return wrapper;
    }

    createQuadCrossGaugeDisplay(gaugeConfig, activeSection) {
        const wrapper = document.createElement('div');
        wrapper.className = `individual-gauge quad-cross-gauge quad-${activeSection}`;
        
        const visual = document.createElement('div');
        // Use SVG container for proper visual display
        visual.className = `gauge-visual gauge-svg-container size-5`;
        
        // Load the appropriate quad SVG icon based on active section
        const svgPath = `../assets/gauge-icons/quad-${activeSection}.svg`;
        visual.innerHTML = `<object data="${svgPath}" type="image/svg+xml" class="gauge-svg"></object>`;
        
        const name = document.createElement('div');
        name.className = 'gauge-name';
        name.textContent = gaugeConfig.name || 'Unnamed';
        
        const pid = document.createElement('div');
        pid.className = 'gauge-pid';
        pid.textContent = gaugeConfig.pid ? `PID: ${gaugeConfig.pid}` : 'Not configured';
        
        wrapper.appendChild(visual);
        wrapper.appendChild(name);
        wrapper.appendChild(pid);
        
        return wrapper;
    }

    createSingleDisplay(gaugeEntry) {
        const [gaugeId, gaugeConfig] = gaugeEntry;
        const wrapper = document.createElement('div');
        wrapper.className = 'individual-gauge single-gauge';
        
        const visual = document.createElement('div');
        visual.className = 'gauge-visual size-5';
        
        const name = document.createElement('div');
        name.className = 'gauge-name';
        name.textContent = gaugeConfig.name || 'Unnamed';
        
        const pid = document.createElement('div');
        pid.className = 'gauge-pid';
        pid.textContent = gaugeConfig.pid ? `PID: ${gaugeConfig.pid}` : 'Not configured';
        
        wrapper.appendChild(visual);
        wrapper.appendChild(name);
        wrapper.appendChild(pid);
        
        return wrapper;
    }

    createDualDisplay(gaugeEntries) {
        const wrapper = document.createElement('div');
        wrapper.className = 'individual-gauge dual-gauge';
        
        const visual = document.createElement('div');
        visual.className = 'gauge-visual dual-needle split-horizontal size-5';
        
        const labelsContainer = document.createElement('div');
        labelsContainer.className = 'dual-labels';
        
        gaugeEntries.forEach(([gaugeId, gaugeConfig], index) => {
            const label = document.createElement('div');
            label.className = `gauge-label ${index === 0 ? 'primary-label' : 'secondary-label'}`;
            label.textContent = `${gaugeConfig.name || 'Unnamed'} (${gaugeConfig.pid || 'No PID'})`;
            label.style.color = index === 0 ? '#e74c3c' : '#3498db';
            labelsContainer.appendChild(label);
        });
        
        wrapper.appendChild(visual);
        wrapper.appendChild(labelsContainer);
        
        return wrapper;
    }

    createQuadDisplay(gaugeEntries) {
        const wrapper = document.createElement('div');
        wrapper.className = 'individual-gauge quad-gauge';
        
        const visual = document.createElement('div');
        visual.className = 'gauge-visual quad-needle size-5';
        
        const labelsContainer = document.createElement('div');
        labelsContainer.className = 'quad-labels';
        labelsContainer.style.display = 'grid';
        labelsContainer.style.gridTemplateColumns = '1fr 1fr';
        labelsContainer.style.gridTemplateRows = '1fr 1fr';
        labelsContainer.style.gap = '2px';
        
        const colors = ['#e74c3c', '#3498db', '#e67e22', '#9b59b6'];
        const positions = ['top-left', 'top-right', 'bottom-left', 'bottom-right'];
        
        gaugeEntries.forEach(([gaugeId, gaugeConfig], index) => {
            const label = document.createElement('div');
            label.className = `gauge-label ${positions[index]}`;
            label.textContent = gaugeConfig.name ? gaugeConfig.name.substring(0, 6) : 'Unnamed';
            label.style.color = colors[index];
            label.style.fontSize = '0.7rem';
            labelsContainer.appendChild(label);
        });
        
        wrapper.appendChild(visual);
        wrapper.appendChild(labelsContainer);
        
        return wrapper;
    }

    showSimpleConfigModal(enabledGauges) {
        if (enabledGauges.length === 0) {
            alert('No gauges to configure.');
            return;
        }

        // For now, configure the first gauge
        const [gaugeId, gaugeConfig] = enabledGauges[0];
        this.showGaugeConfigModal(gaugeId, gaugeConfig);
    }

    showGaugeConfigModal(gaugeId, gaugeConfig) {
        this.currentEditingGauge = gaugeId;
        
        console.log('Opening gauge config modal for:', gaugeId);
        console.log('Current gauge config:', JSON.stringify(gaugeConfig, null, 2));
        
        const modal = document.getElementById('config-modal');
        const form = document.getElementById('gauge-config-form');
        
        // Set the header title with gauge name and make it red
        const headerTitle = modal.querySelector('.modal-header h3');
        const gaugeName = gaugeConfig.name || `Gauge #${gaugeId}`;
        headerTitle.textContent = `Configure ${gaugeName}`;
        headerTitle.style.color = '#e74c3c'; // Red color
        
        // Create gauge type options
        const gaugeTypeOptions = `
            <option value="single" ${(gaugeConfig.gaugeType || 'single') === 'single' ? 'selected' : ''}>Single - Traditional single needle gauge</option>
            <option value="dual-left" ${gaugeConfig.gaugeType === 'dual-left' ? 'selected' : ''}>Dual Left - Split gauge, left needle active</option>
            <option value="dual-right" ${gaugeConfig.gaugeType === 'dual-right' ? 'selected' : ''}>Dual Right - Split gauge, right needle active</option>
            <option value="dual-top" ${gaugeConfig.gaugeType === 'dual-top' ? 'selected' : ''}>Dual Top - Split gauge, top needle active</option>
            <option value="dual-bottom" ${gaugeConfig.gaugeType === 'dual-bottom' ? 'selected' : ''}>Dual Bottom - Split gauge, bottom needle active</option>
            <option value="quad-top-left" ${gaugeConfig.gaugeType === 'quad-top-left' ? 'selected' : ''}>Quad Top Left - 4-section gauge, top-left active</option>
            <option value="quad-top-right" ${gaugeConfig.gaugeType === 'quad-top-right' ? 'selected' : ''}>Quad Top Right - 4-section gauge, top-right active</option>
            <option value="quad-bottom-left" ${gaugeConfig.gaugeType === 'quad-bottom-left' ? 'selected' : ''}>Quad Bottom Left - 4-section gauge, bottom-left active</option>
            <option value="quad-bottom-right" ${gaugeConfig.gaugeType === 'quad-bottom-right' ? 'selected' : ''}>Quad Bottom Right - 4-section gauge, bottom-right active</option>
            <option value="quad-left" ${gaugeConfig.gaugeType === 'quad-left' ? 'selected' : ''}>Quad Left - Cross-style gauge, left needle active</option>
            <option value="quad-right" ${gaugeConfig.gaugeType === 'quad-right' ? 'selected' : ''}>Quad Right - Cross-style gauge, right needle active</option>
            <option value="quad-top" ${gaugeConfig.gaugeType === 'quad-top' ? 'selected' : ''}>Quad Top - Cross-style gauge, top needle active</option>
            <option value="quad-bottom" ${gaugeConfig.gaugeType === 'quad-bottom' ? 'selected' : ''}>Quad Bottom - Cross-style gauge, bottom needle active</option>
        `;
        
        // Generate configuration form for individual gauge
        form.innerHTML = `
            <div class="form-row">
                <div class="form-group">
                    <label for="gauge-name">Gauge Name:</label>
                    <input type="text" id="gauge-name" value="${gaugeConfig.name || ''}" placeholder="e.g., Speedometer">
                </div>
                <div class="form-group">
                    <label for="gauge-type">Gauge Type:</label>
                    <select id="gauge-type" required>
                        ${gaugeTypeOptions}
                    </select>
                </div>
            </div>
            
            <div class="form-row">
                <div class="form-group">
                    <label for="gauge-pid">OBD-II PID:</label>
                    <input type="text" id="gauge-pid" value="${gaugeConfig.pid || ''}" placeholder="e.g., 010D" pattern="[0-9A-Fa-f]{4}">
                    <small>4-digit hexadecimal code</small>
                </div>
                <div class="form-group">
                    <label for="gauge-unit">Unit:</label>
                    <input type="text" id="gauge-unit" value="${gaugeConfig.unit || ''}" placeholder="mph, rpm, %">
                </div>
            </div>
            
            <div class="form-row">
                <div class="form-group">
                    <label for="gauge-min">Min:</label>
                    <input type="number" id="gauge-min" value="${gaugeConfig.minValue || 0}">
                </div>
                <div class="form-group">
                    <label for="gauge-max">Max:</label>
                    <input type="number" id="gauge-max" value="${gaugeConfig.maxValue || 100}">
                </div>
            </div>
            <div class="pin-group">
                <label>Stepper Motor Pins</label>
                <div class="form-row four-col">
                    <div class="form-group">
                        <label for="gauge-pin-a1">A1:</label>
                        <select id="gauge-pin-a1">
                            <option value="">Select pin</option>
                            ${this.generatePinOptions(gaugeConfig.pins?.a1)}
                        </select>
                    </div>
                    <div class="form-group">
                        <label for="gauge-pin-a2">A2:</label>
                        <select id="gauge-pin-a2">
                            <option value="">Select pin</option>
                            ${this.generatePinOptions(gaugeConfig.pins?.a2)}
                        </select>
                    </div>
                    <div class="form-group">
                        <label for="gauge-pin-b1">B1:</label>
                        <select id="gauge-pin-b1">
                            <option value="">Select pin</option>
                            ${this.generatePinOptions(gaugeConfig.pins?.b1)}
                        </select>
                    </div>
                    <div class="form-group">
                        <label for="gauge-pin-b2">B2:</label>
                        <select id="gauge-pin-b2">
                            <option value="">Select pin</option>
                            ${this.generatePinOptions(gaugeConfig.pins?.b2)}
                        </select>
                    </div>
                </div>
            </div>
            <div class="form-group">
                <label>
                    <input type="checkbox" id="gauge-enabled" ${gaugeConfig.enabled !== false ? 'checked' : ''}>
                    Enable this gauge
                </label>
            </div>
        `;
        
        modal.style.display = 'block';
    }

    showMultiGaugeConfigModal(gaugeIds, layout) {
        this.currentEditingGauges = gaugeIds;
        this.currentEditingLayout = layout;
        
        const modal = document.getElementById('config-modal');
        const form = document.getElementById('gauge-config-form');
        
        // Generate configuration forms for multiple gauges
        let formHTML = `<div class="multi-gauge-config">`;
        
        gaugeIds.forEach((gaugeId, index) => {
            const gaugeConfig = this.currentConfig.gauges[gaugeId];
            const gaugeNumber = index + 1;
            
            // Create gauge type options for this gauge
            const gaugeTypeOptions = `
                <option value="single" ${(gaugeConfig.gaugeType || 'single') === 'single' ? 'selected' : ''}>Single</option>
                <option value="dual-left" ${gaugeConfig.gaugeType === 'dual-left' ? 'selected' : ''}>Dual Left</option>
                <option value="dual-right" ${gaugeConfig.gaugeType === 'dual-right' ? 'selected' : ''}>Dual Right</option>
                <option value="dual-top" ${gaugeConfig.gaugeType === 'dual-top' ? 'selected' : ''}>Dual Top</option>
                <option value="dual-bottom" ${gaugeConfig.gaugeType === 'dual-bottom' ? 'selected' : ''}>Dual Bottom</option>
                <option value="quad-top-left" ${gaugeConfig.gaugeType === 'quad-top-left' ? 'selected' : ''}>Quad Top Left</option>
                <option value="quad-top-right" ${gaugeConfig.gaugeType === 'quad-top-right' ? 'selected' : ''}>Quad Top Right</option>
                <option value="quad-bottom-left" ${gaugeConfig.gaugeType === 'quad-bottom-left' ? 'selected' : ''}>Quad Bottom Left</option>
                <option value="quad-bottom-right" ${gaugeConfig.gaugeType === 'quad-bottom-right' ? 'selected' : ''}>Quad Bottom Right</option>
                <option value="quad-left" ${gaugeConfig.gaugeType === 'quad-left' ? 'selected' : ''}>Quad Left</option>
                <option value="quad-right" ${gaugeConfig.gaugeType === 'quad-right' ? 'selected' : ''}>Quad Right</option>
                <option value="quad-top" ${gaugeConfig.gaugeType === 'quad-top' ? 'selected' : ''}>Quad Top</option>
                <option value="quad-bottom" ${gaugeConfig.gaugeType === 'quad-bottom' ? 'selected' : ''}>Quad Bottom</option>
            `;
            
            formHTML += `
                <div class="gauge-config-section">
                    <h4>Gauge ${gaugeNumber} (${gaugeId})</h4>
                    <div class="form-row">
                        <div class="form-group">
                            <label for="gauge-name-${index}">Gauge Name:</label>
                            <input type="text" id="gauge-name-${index}" value="${gaugeConfig.name || ''}" placeholder="e.g., Speedometer">
                        </div>
                        <div class="form-group">
                            <label for="gauge-type-${index}">Gauge Type:</label>
                            <select id="gauge-type-${index}" required>
                                ${gaugeTypeOptions}
                            </select>
                        </div>
                    </div>
                    
                    <div class="form-row">
                        <div class="form-group">
                            <label for="gauge-pid-${index}">OBD-II PID:</label>
                            <input type="text" id="gauge-pid-${index}" value="${gaugeConfig.pid || ''}" placeholder="e.g., 010D" pattern="[0-9A-Fa-f]{4}">
                            <small>4-digit hexadecimal PID code</small>
                        </div>
                        <div class="form-group">
                            <label for="gauge-unit-${index}">Unit:</label>
                            <input type="text" id="gauge-unit-${index}" value="${gaugeConfig.unit || ''}" placeholder="mph, rpm, %">
                        </div>
                    </div>
                    
                    <div class="form-row">
                        <div class="form-group">
                            <label for="gauge-min-${index}">Min:</label>
                            <input type="number" id="gauge-min-${index}" value="${gaugeConfig.minValue || 0}">
                        </div>
                        <div class="form-group">
                            <label for="gauge-max-${index}">Max:</label>
                            <input type="number" id="gauge-max-${index}" value="${gaugeConfig.maxValue || 100}">
                        </div>
                    </div>
                    <div class="pin-group">
                        <label>Stepper Motor Pins</label>
                        <div class="form-row four-col">
                            <div class="form-group">
                                <label for="gauge-pin-a1-${index}">A1:</label>
                                <select id="gauge-pin-a1-${index}">
                                    <option value="">Select pin</option>
                                    ${this.generatePinOptions(gaugeConfig.pins?.a1)}
                                </select>
                            </div>
                            <div class="form-group">
                                <label for="gauge-pin-a2-${index}">A2:</label>
                                <select id="gauge-pin-a2-${index}">
                                    <option value="">Select pin</option>
                                    ${this.generatePinOptions(gaugeConfig.pins?.a2)}
                                </select>
                            </div>
                            <div class="form-group">
                                <label for="gauge-pin-b1-${index}">B1:</label>
                                <select id="gauge-pin-b1-${index}">
                                    <option value="">Select pin</option>
                                    ${this.generatePinOptions(gaugeConfig.pins?.b1)}
                                </select>
                            </div>
                            <div class="form-group">
                                <label for="gauge-pin-b2-${index}">B2:</label>
                                <select id="gauge-pin-b2-${index}">
                                    <option value="">Select pin</option>
                                    ${this.generatePinOptions(gaugeConfig.pins?.b2)}
                                </select>
                            </div>
                        </div>
                    </div>
                    <div class="form-group">
                        <label>
                            <input type="checkbox" id="gauge-enabled-${index}" ${gaugeConfig.enabled !== false ? 'checked' : ''}>
                            Enable this gauge
                        </label>
                    </div>
                </div>
                ${index < gaugeIds.length - 1 ? '<hr>' : ''}
            `;
        });
        
        form.innerHTML = formHTML;
        
        modal.style.display = 'block';
    }

    showClusterConfigModal(clusterId, clusterConfig) {
        this.currentEditingCluster = clusterId;
        
        const modal = document.getElementById('config-modal');
        const form = document.getElementById('gauge-config-form');
        
        // Generate configuration forms for all gauges in the cluster
        let formHTML = `<div class="cluster-config">`;
        formHTML += `<div class="cluster-info">
            <h4>Cluster: ${clusterConfig.name} (${clusterConfig.layout} layout)</h4>
        </div>`;
        
        Object.entries(clusterConfig.gauges).forEach(([gaugeKey, gaugeConfig], index) => {
            // Create gauge type options for this gauge
            const gaugeTypeOptions = `
                <option value="single" ${(gaugeConfig.gaugeType || 'single') === 'single' ? 'selected' : ''}>Single</option>
                <option value="dual-left" ${gaugeConfig.gaugeType === 'dual-left' ? 'selected' : ''}>Dual Left</option>
                <option value="dual-right" ${gaugeConfig.gaugeType === 'dual-right' ? 'selected' : ''}>Dual Right</option>
                <option value="dual-top" ${gaugeConfig.gaugeType === 'dual-top' ? 'selected' : ''}>Dual Top</option>
                <option value="dual-bottom" ${gaugeConfig.gaugeType === 'dual-bottom' ? 'selected' : ''}>Dual Bottom</option>
                <option value="quad-top-left" ${gaugeConfig.gaugeType === 'quad-top-left' ? 'selected' : ''}>Quad Top Left</option>
                <option value="quad-top-right" ${gaugeConfig.gaugeType === 'quad-top-right' ? 'selected' : ''}>Quad Top Right</option>
                <option value="quad-bottom-left" ${gaugeConfig.gaugeType === 'quad-bottom-left' ? 'selected' : ''}>Quad Bottom Left</option>
                <option value="quad-bottom-right" ${gaugeConfig.gaugeType === 'quad-bottom-right' ? 'selected' : ''}>Quad Bottom Right</option>
                <option value="quad-left" ${gaugeConfig.gaugeType === 'quad-left' ? 'selected' : ''}>Quad Left</option>
                <option value="quad-right" ${gaugeConfig.gaugeType === 'quad-right' ? 'selected' : ''}>Quad Right</option>
                <option value="quad-top" ${gaugeConfig.gaugeType === 'quad-top' ? 'selected' : ''}>Quad Top</option>
                <option value="quad-bottom" ${gaugeConfig.gaugeType === 'quad-bottom' ? 'selected' : ''}>Quad Bottom</option>
            `;
            
            formHTML += `
                <div class="gauge-config-section">
                    <h4>${gaugeKey.toUpperCase()}: ${gaugeConfig.name}</h4>
                    <div class="form-row">
                        <div class="form-group">
                            <label for="gauge-name-${index}">Gauge Name:</label>
                            <input type="text" id="gauge-name-${index}" data-gauge-key="${gaugeKey}" value="${gaugeConfig.name || ''}" placeholder="e.g., Speedometer">
                        </div>
                        <div class="form-group">
                            <label for="gauge-type-${index}">Gauge Type:</label>
                            <select id="gauge-type-${index}" data-gauge-key="${gaugeKey}" required>
                                ${gaugeTypeOptions}
                            </select>
                        </div>
                    </div>
                    
                    <div class="form-row">
                        <div class="form-group">
                            <label for="gauge-pid-${index}">OBD-II PID:</label>
                            <input type="text" id="gauge-pid-${index}" data-gauge-key="${gaugeKey}" value="${gaugeConfig.pid || ''}" placeholder="e.g., 010D" pattern="[0-9A-Fa-f]{4}">
                            <small>4-digit hexadecimal PID code</small>
                        </div>
                        <div class="form-group">
                            <label for="gauge-unit-${index}">Unit:</label>
                            <input type="text" id="gauge-unit-${index}" data-gauge-key="${gaugeKey}" value="${gaugeConfig.unit || ''}" placeholder="mph, rpm, %">
                        </div>
                    </div>
                    
                    <div class="form-row">
                        <div class="form-group">
                            <label for="gauge-min-${index}">Min:</label>
                            <input type="number" id="gauge-min-${index}" data-gauge-key="${gaugeKey}" value="${gaugeConfig.minValue || 0}">
                        </div>
                        <div class="form-group">
                            <label for="gauge-max-${index}">Max:</label>
                            <input type="number" id="gauge-max-${index}" data-gauge-key="${gaugeKey}" value="${gaugeConfig.maxValue || 100}">
                        </div>
                    </div>
                    <div class="pin-group">
                        <label>Stepper Motor Pins</label>
                        <div class="form-row four-col">
                            <div class="form-group">
                                <label for="gauge-pin-a1-${index}">A1:</label>
                                <select id="gauge-pin-a1-${index}" data-gauge-key="${gaugeKey}">
                                    <option value="">Select pin</option>
                                    ${this.generatePinOptions(gaugeConfig.pins?.a1)}
                                </select>
                            </div>
                            <div class="form-group">
                                <label for="gauge-pin-a2-${index}">A2:</label>
                                <select id="gauge-pin-a2-${index}" data-gauge-key="${gaugeKey}">
                                    <option value="">Select pin</option>
                                    ${this.generatePinOptions(gaugeConfig.pins?.a2)}
                                </select>
                            </div>
                            <div class="form-group">
                                <label for="gauge-pin-b1-${index}">B1:</label>
                                <select id="gauge-pin-b1-${index}" data-gauge-key="${gaugeKey}">
                                    <option value="">Select pin</option>
                                    ${this.generatePinOptions(gaugeConfig.pins?.b1)}
                                </select>
                            </div>
                            <div class="form-group">
                                <label for="gauge-pin-b2-${index}">B2:</label>
                                <select id="gauge-pin-b2-${index}" data-gauge-key="${gaugeKey}">
                                    <option value="">Select pin</option>
                                    ${this.generatePinOptions(gaugeConfig.pins?.b2)}
                                </select>
                            </div>
                        </div>
                    </div>
                    <div class="form-group">
                        <label>
                            <input type="checkbox" id="gauge-enabled-${index}" data-gauge-key="${gaugeKey}" ${gaugeConfig.enabled !== false ? 'checked' : ''}>
                            Enable this gauge
                        </label>
                    </div>
                </div>
                ${index < Object.keys(clusterConfig.gauges).length - 1 ? '<hr>' : ''}
            `;
        });
        
        formHTML += `</div>`;
        form.innerHTML = formHTML;
        
        modal.style.display = 'block';
    }

    updateFormFromConfig() {
        if (!this.currentConfig) return;

        try {
            // Wait for the DOM to be fully loaded before updating form values
            if (document.readyState === 'loading') {
                document.addEventListener('DOMContentLoaded', () => this.updateFormFromConfig(), { once: true });
                return;
            }

            const val = (id, v, fallback='') => {
                const el = document.getElementById(id);
                if (el) el.value = v != null ? v : fallback;
            };
            const check = (id, v, defaultChecked=true) => {
                const el = document.getElementById(id);
                if (el) el.checked = v != null ? v : defaultChecked;
            };

            // General settings
            val('version', this.currentConfig.version || '1.0');
            val('description', this.currentConfig.description || '');
            if (this.currentConfig.vehicle) {
                val('vehicle-make', this.currentConfig.vehicle.make || '');
                val('vehicle-model', this.currentConfig.vehicle.model || '');
                val('vehicle-years', this.currentConfig.vehicle.years || '');
            }

            // OBD settings
            if (this.currentConfig.obd) {
                val('obd-rx-pin', this.currentConfig.obd.rxPin || '2');
                val('obd-tx-pin', this.currentConfig.obd.txPin || '3');
                val('obd-baud-rate', this.currentConfig.obd.baudRate || '9600');
                val('obd-timeout', this.currentConfig.obd.timeout || 3000);
            }

            // Stepper settings
            if (this.currentConfig.stepper) {
                val('steps-per-revolution', this.currentConfig.stepper.stepsPerRevolution || 200);
                val('max-angle', this.currentConfig.stepper.maxAngle || 270);
                val('motor-speed', this.currentConfig.stepper.speed || 60);
                val('microstepping', this.currentConfig.stepper.microstepping || 4);
            }

            // Display settings
            if (this.currentConfig.display) {
                val('update-interval', this.currentConfig.display.updateInterval || 100);
                check('smooth-movement', this.currentConfig.display.smoothMovement !== false);
                check('self-test', this.currentConfig.display.selfTestOnStartup !== false);
            }

            // Dashboard layout
            if (this.currentConfig.dashboard && this.currentConfig.dashboard.layout) {
                currentDashboardLayout = this.currentConfig.dashboard.layout;
            }

            // Illumination (supports both legacy rgb and current illumination keys)
            const illum = this.currentConfig.illumination || this.currentConfig.rgb;
            if (illum) {
                check('illumination-enabled', illum.enabled !== false);
                val('illuminator-pin', illum.illuminatorPin || illum.illuminatorPIN || 'A0');
                if (illum.rgbPins) {
                    val('rgb-red-pin', illum.rgbPins.red || 44);
                    val('rgb-green-pin', illum.rgbPins.green || 45);
                    val('rgb-blue-pin', illum.rgbPins.blue || 46);
                } else {
                    // Legacy flat pin fields
                    val('rgb-red-pin', illum.redPin || 44);
                    val('rgb-green-pin', illum.greenPin || 45);
                    val('rgb-blue-pin', illum.bluePin || 46);
                }
                const color = illum.defaultColor || illum.color;
                if (color) {
                    val('rgb-red', color.red || 255);
                    val('rgb-green', color.green || 255);
                    val('rgb-blue', color.blue || 255);
                    val('rgb-red-value', color.red || 255);
                    val('rgb-green-value', color.green || 255);
                    val('rgb-blue-value', color.blue || 255);
                    this.updateColorPreview();
                }
            }

        } catch (err) {
            console.error('updateFormFromConfig error (non-fatal):', err);
        }

        // Always attempt to render dashboard even if some fields failed
        try { this.renderDashboard(); } catch (e) { console.error('renderDashboard error:', e); }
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
        const rxSelect = document.getElementById('obd-rx-pin');
        const txSelect = document.getElementById('obd-tx-pin');
        const baudSelect = document.getElementById('obd-baud-rate');
        const timeoutInput = document.getElementById('obd-timeout');
        
        this.currentConfig.obd.rxPin = rxSelect ? (parseInt(rxSelect.value) || rxSelect.value) : '2';
        this.currentConfig.obd.txPin = txSelect ? (parseInt(txSelect.value) || txSelect.value) : '3';
        this.currentConfig.obd.baudRate = baudSelect ? parseInt(baudSelect.value) : 9600;
        this.currentConfig.obd.timeout = timeoutInput ? parseInt(timeoutInput.value) : 3000;

        // Stepper settings
        if (!this.currentConfig.stepper) this.currentConfig.stepper = {};
        this.currentConfig.stepper.stepsPerRevolution = parseInt(document.getElementById('steps-per-revolution').value);
        this.currentConfig.stepper.maxAngle = parseInt(document.getElementById('max-angle').value);
        this.currentConfig.stepper.speed = parseInt(document.getElementById('motor-speed').value);
        this.currentConfig.stepper.microstepping = parseInt(document.getElementById('microstepping').value);

        // Display settings
        if (!this.currentConfig.display) this.currentConfig.display = {};
        this.currentConfig.display.updateInterval = parseInt(document.getElementById('update-interval').value);
        this.currentConfig.display.smoothMovement = document.getElementById('smooth-movement').checked;
        this.currentConfig.display.selfTestOnStartup = document.getElementById('self-test').checked;

    // Illumination settings (unify storage under illumination)
    if (!this.currentConfig.illumination) this.currentConfig.illumination = {};
    const illum = this.currentConfig.illumination;
    const illumEnabledEl = document.getElementById('illumination-enabled');
    if (illumEnabledEl) illum.enabled = illumEnabledEl.checked;
    const illumPinEl = document.getElementById('illuminator-pin');
    if (illumPinEl) illum.illuminatorPin = illumPinEl.value;
    if (!illum.rgbPins) illum.rgbPins = {};
    const redPinEl = document.getElementById('rgb-red-pin');
    const greenPinEl = document.getElementById('rgb-green-pin');
    const bluePinEl = document.getElementById('rgb-blue-pin');

    // Include calculated PIDs in configuration
    this.includeCalculatedPidsInConfig();
    if (redPinEl) illum.rgbPins.red = parseInt(redPinEl.value) || redPinEl.value;
    if (greenPinEl) illum.rgbPins.green = parseInt(greenPinEl.value) || greenPinEl.value;
    if (bluePinEl) illum.rgbPins.blue = parseInt(bluePinEl.value) || bluePinEl.value;
    if (!illum.defaultColor) illum.defaultColor = {};
    const rEl = document.getElementById('rgb-red');
    const gEl = document.getElementById('rgb-green');
    const bEl = document.getElementById('rgb-blue');
    if (rEl) illum.defaultColor.red = parseInt(rEl.value) || 255;
    if (gEl) illum.defaultColor.green = parseInt(gEl.value) || 255;
    if (bEl) illum.defaultColor.blue = parseInt(bEl.value) || 255;

        // Dashboard settings - save current layout and UI preferences
        if (!this.currentConfig.dashboard) this.currentConfig.dashboard = {};
        this.currentConfig.dashboard.layout = currentDashboardLayout || 'dual-split';
        this.currentConfig.dashboard.theme = 'automotive';
        this.currentConfig.dashboard.gaugeType = '180-degree';
        if (!this.currentConfig.dashboard.position) this.currentConfig.dashboard.position = {};
        this.currentConfig.dashboard.position.x = 100;
        this.currentConfig.dashboard.position.y = 100;

        // UI settings - preserve visual theme and preferences
        if (!this.currentConfig.ui) this.currentConfig.ui = {};
        this.currentConfig.ui.theme = 'dark';
        this.currentConfig.ui.gaugeStyle = 'automotive';
        this.currentConfig.ui.showValues = true;
        this.currentConfig.ui.showUnits = true;
        if (!this.currentConfig.ui.colorScheme) this.currentConfig.ui.colorScheme = {};
        this.currentConfig.ui.colorScheme.background = '#1a1a1a';
        this.currentConfig.ui.colorScheme.primary = '#00ff41';
        this.currentConfig.ui.colorScheme.secondary = '#ff6b00';
        this.currentConfig.ui.colorScheme.danger = '#ff0000';

        // Application settings
        if (!this.currentConfig.settings) this.currentConfig.settings = {};
        this.currentConfig.settings.autoSave = true;
        this.currentConfig.settings.validateOnSave = true;
        this.currentConfig.settings.showTooltips = true;

        // PID Database settings
        if (!this.currentConfig.pidDatabase) this.currentConfig.pidDatabase = {};
        this.currentConfig.pidDatabase.enabled = true;
        if (!this.currentConfig.pidDatabase.customPIDs) {
            this.currentConfig.pidDatabase.customPIDs = [];
        }

        // RGB Illumination settings
        if (!this.currentConfig.rgb) this.currentConfig.rgb = {};
        this.currentConfig.rgb.enabled = document.getElementById('illumination-enabled').checked;
        this.currentConfig.rgb.redPin = document.getElementById('rgb-red-pin').value;
        this.currentConfig.rgb.greenPin = document.getElementById('rgb-green-pin').value;
        this.currentConfig.rgb.bluePin = document.getElementById('rgb-blue-pin').value;
        this.currentConfig.rgb.brightness = parseInt(document.getElementById('rgb-brightness').value) || 255;
        
        if (!this.currentConfig.rgb.color) this.currentConfig.rgb.color = {};
        this.currentConfig.rgb.color.red = parseInt(document.getElementById('rgb-red').value) || 255;
        this.currentConfig.rgb.color.green = parseInt(document.getElementById('rgb-green').value) || 255;
        this.currentConfig.rgb.color.blue = parseInt(document.getElementById('rgb-blue').value) || 255;

        this.markUnsavedChanges();
        this.updateStatus('Configuration modified (unsaved)', 'warning');
        
        // Check for duplicate pins whenever configuration is updated from form
        setTimeout(() => {
            this.highlightDuplicatePins();
        }, 100);
    }

    createGaugeCluster(gaugeId, gaugeConfig) {
        console.log('Creating gauge cluster:', gaugeId, gaugeConfig);
        const cluster = document.createElement('div');
        cluster.className = `gauge-cluster ${gaugeConfig.layout || 'single'} size-5`;
        cluster.dataset.gaugeId = gaugeId;
        
        // Position the cluster using coordinate-based positioning
        // All gauge clusters now have uniform dimensions: 280x240px
        const uniformWidth = 280;
        const uniformHeight = 240;
        
        if (gaugeConfig.position && gaugeConfig.position.x !== undefined && gaugeConfig.position.y !== undefined) {
            // For configured positions, try to use them as-is first
            console.log(`Positioning cluster ${gaugeId} to configured position:`, gaugeConfig.position);
            
            // Check if the configured position collides with other gauges
            const existingBounds = this.getExistingGaugeBounds(gaugeId);
            const proposedBounds = this.getGaugeBounds(gaugeId, gaugeConfig.position.x, gaugeConfig.position.y, uniformWidth, uniformHeight);
            const hasCollision = existingBounds.some(bounds => this.checkCollision(proposedBounds, bounds));
            
            if (!hasCollision) {
                // No collision, use the configured position exactly
                cluster.style.left = gaugeConfig.position.x + 'px';
                cluster.style.top = gaugeConfig.position.y + 'px';
                console.log(`Used exact configured position for cluster ${gaugeId}:`, gaugeConfig.position);
            } else {
                // Only if there's a collision, try to find a nearby safe position
                const snapped = this.snapPositionToGrid(gaugeConfig.position.x, gaugeConfig.position.y);
                const safePosition = this.findNonCollidingPosition(snapped.x, snapped.y, uniformWidth, uniformHeight, gaugeId);
                
                cluster.style.left = safePosition.x + 'px';
                cluster.style.top = safePosition.y + 'px';
                
                // Update config with the adjusted position
                gaugeConfig.position.x = safePosition.x;
                gaugeConfig.position.y = safePosition.y;
                
                console.log(`Adjusted cluster position due to collision for ${gaugeId}:`, { original: gaugeConfig.position, adjusted: safePosition });
            }
        } else {
            // Default positioning for new gauges using smart grid placement with collision detection
            const existingPositions = Object.values(this.currentConfig.gauges || {})
                .map(g => g.position)
                .filter(p => p && p.x !== undefined && p.y !== undefined);
            
            const newPosition = this.findBestPosition(existingPositions, uniformWidth, uniformHeight);
            const safePosition = this.findNonCollidingPosition(newPosition.x, newPosition.y, uniformWidth, uniformHeight, gaugeId);
            
            cluster.style.left = safePosition.x + 'px';
            cluster.style.top = safePosition.y + 'px';
            
            // Update the config with the new position
            if (!gaugeConfig.position) gaugeConfig.position = {};
            gaugeConfig.position.x = safePosition.x;
            gaugeConfig.position.y = safePosition.y;
        }

        // Create the proper gauge arrangement based on your sketches
        const layout = gaugeConfig.layout || 'single';
        const gaugeContainer = this.createGaugeArrangement(layout, gaugeConfig);
        
        cluster.appendChild(gaugeContainer);

        // Add control buttons
        const controls = document.createElement('div');
        controls.className = 'gauge-controls';
        controls.innerHTML = `
            <button class="control-btn edit-btn" draggable="false" data-gauge-id="${gaugeId}" data-action="edit" title="Edit">⚙️</button>
            <button class="control-btn delete-btn" draggable="false" data-gauge-id="${gaugeId}" data-action="delete" title="Delete">×</button>
        `;
        cluster.appendChild(controls);

        console.log('Created control buttons for cluster gauge:', gaugeId);

        // Add click event to open configuration modal (only when not clicking control buttons)
        cluster.addEventListener('click', (e) => {
            if (!cluster.classList.contains('dragging') && !e.target.classList.contains('control-btn')) {
                this.showConfigModal(gaugeId);
            }
        });

        return cluster;
    }

    createGaugeArrangement(layout, gaugeConfig) {
        const container = document.createElement('div');
        container.className = 'gauge-arrangement';
        
        switch (layout) {
            case 'single':
                // Single gauge - full circle, one needle
                container.appendChild(this.createSingleGauge(gaugeConfig.gauge1));
                break;
                
            case 'double-horizontal':
                // Horizontal split - top/bottom like your bottom-right image
                container.appendChild(this.createDualGauge(
                    gaugeConfig.gauge1, 
                    gaugeConfig.gauge2, 
                    'split-horizontal'
                ));
                break;
                
            case 'double-vertical':
                // Vertical split - left/right like your bottom-left image  
                container.appendChild(this.createDualGauge(
                    gaugeConfig.gauge1, 
                    gaugeConfig.gauge2, 
                    'split-vertical'
                ));
                break;
                
            case 'quad':
                // Quad split - 4 quadrants like your top-right image
                container.appendChild(this.createQuadGauge(
                    gaugeConfig.gauge1,
                    gaugeConfig.gauge2, 
                    gaugeConfig.gauge3,
                    gaugeConfig.gauge4
                ));
                break;
        }
        
        return container;
    }

    createSingleGauge(gaugeConfig) {
        const wrapper = document.createElement('div');
        wrapper.className = 'individual-gauge';
        
        const visual = document.createElement('div');
        visual.className = 'gauge-visual size-5';
        
        const label = document.createElement('div');
        label.className = 'gauge-label';
        label.textContent = gaugeConfig?.name || 'Unnamed';
        
        const details = document.createElement('div');
        details.className = 'gauge-details';
        const pid = gaugeConfig?.pid;
        if (pid && this.pidDatabase && this.pidDatabase.pids && this.pidDatabase.pids[pid]) {
            details.textContent = `${pid} - ${this.pidDatabase.pids[pid].unit || ''}`;
        } else {
            details.textContent = 'Not configured';
        }
        
        wrapper.appendChild(visual);
        wrapper.appendChild(label);
        wrapper.appendChild(details);
        
        return wrapper;
    }

    createDualGauge(gauge1Config, gauge2Config, splitType) {
        const wrapper = document.createElement('div');
        wrapper.className = 'individual-gauge dual-gauge';
        
        // Add data attributes for CSS text overlays
        const name1 = (gauge1Config?.name || 'GAUGE1').substr(0, 4).toUpperCase();
        const name2 = (gauge2Config?.name || 'GAUGE2').substr(0, 4).toUpperCase();
        
        wrapper.setAttribute('data-gauge1-name', name1);
        wrapper.setAttribute('data-gauge2-name', name2);
        
        const visual = document.createElement('div');
        visual.className = `gauge-visual dual-needle ${splitType} size-5`;
        
        // Create dual labels for both measurements
        const labelsContainer = document.createElement('div');
        labelsContainer.className = 'dual-labels';
        labelsContainer.setAttribute('data-gauge2-name', name2);
        
        let label1Text, label2Text;
        if (splitType === 'split-horizontal') {
            label1Text = `${gauge1Config?.name || 'Top Half'} (Top)`;
            label2Text = `${gauge2Config?.name || 'Bottom Half'} (Bottom)`;
        } else if (splitType === 'split-vertical') {
            label1Text = `${gauge1Config?.name || 'Left Half'} (Left)`;
            label2Text = `${gauge2Config?.name || 'Right Half'} (Right)`;
        }
        
        const labelTop = document.createElement('div');
        labelTop.className = 'gauge-label primary-label';
        labelTop.textContent = label1Text;
        labelTop.style.color = '#e74c3c'; // Match red needle
        
        const labelBottom = document.createElement('div');
        labelBottom.className = 'gauge-label secondary-label';
        labelBottom.textContent = label2Text;
        labelBottom.style.color = '#3498db'; // Match blue needle
        
        labelsContainer.style.display = 'flex';
        labelsContainer.style.flexDirection = 'column';
        labelsContainer.style.alignItems = 'center';
        labelsContainer.style.gap = '2px';
        
        labelsContainer.appendChild(labelTop);
        labelsContainer.appendChild(labelBottom);
        
        const details = document.createElement('div');
        details.className = 'gauge-details';
        const pid1 = gauge1Config?.pid;
        const pid2 = gauge2Config?.pid;
        let detailsText = '';
        
        if (pid1 && this.pidDatabase && this.pidDatabase.pids && this.pidDatabase.pids[pid1]) {
            detailsText += `${pid1}`;
        }
        if (pid2 && this.pidDatabase && this.pidDatabase.pids && this.pidDatabase.pids[pid2]) {
            detailsText += detailsText ? ` / ${pid2}` : `${pid2}`;
        }
        if (!detailsText) {
            detailsText = 'Not configured';
        }
        
        details.textContent = detailsText;
        
        wrapper.appendChild(visual);
        wrapper.appendChild(labelsContainer);
        wrapper.appendChild(details);
        
        return wrapper;
    }

    createQuadGauge(gauge1Config, gauge2Config, gauge3Config, gauge4Config) {
        const wrapper = document.createElement('div');
        wrapper.className = 'individual-gauge quad-gauge';
        
        // Add data attributes for all 4 gauges
        wrapper.setAttribute('data-gauge1-name', (gauge1Config?.name || 'BOOST').substr(0, 4).toUpperCase());
        wrapper.setAttribute('data-gauge2-name', (gauge2Config?.name || 'FUEL').substr(0, 4).toUpperCase());
        wrapper.setAttribute('data-gauge3-name', (gauge3Config?.name || 'OIL').substr(0, 4).toUpperCase());
        wrapper.setAttribute('data-gauge4-name', (gauge4Config?.name || 'H2O').substr(0, 4).toUpperCase());
        
        const visual = document.createElement('div');
        visual.className = 'gauge-visual quad-needle size-5';
        
        // Create quad labels
        const labelsContainer = document.createElement('div');
        labelsContainer.className = 'quad-labels';
        
        const quadrantLabels = [
            { name: gauge1Config?.name || 'Boost', color: '#e74c3c', position: 'top-left' },
            { name: gauge2Config?.name || 'Fuel Level', color: '#3498db', position: 'top-right' },
            { name: gauge3Config?.name || 'Oil Temp', color: '#e67e22', position: 'bottom-left' },
            { name: gauge4Config?.name || 'Water Temp', color: '#9b59b6', position: 'bottom-right' }
        ];
        
        quadrantLabels.forEach(label => {
            const labelDiv = document.createElement('div');
            labelDiv.className = `gauge-label ${label.position}`;
            labelDiv.textContent = label.name;
            labelDiv.style.color = label.color;
            labelsContainer.appendChild(labelDiv);
        });
        
        labelsContainer.style.display = 'grid';
        labelsContainer.style.gridTemplateColumns = '1fr 1fr';
        labelsContainer.style.gridTemplateRows = '1fr 1fr';
        labelsContainer.style.gap = '2px';
        labelsContainer.style.fontSize = '0.7rem';
        
        const details = document.createElement('div');
        details.className = 'gauge-details';
        details.textContent = 'Quad gauge configuration';
        
        wrapper.appendChild(visual);
        wrapper.appendChild(labelsContainer);
        wrapper.appendChild(details);
        
        return wrapper;
    }

    getGaugeCountForLayout(layout) {
        switch (layout) {
            case 'single': return 1;
            case 'double-horizontal':
            case 'double-vertical': return 2;
            case 'quad': return 4;
            default: return 1;
        }
    }

    findBestPosition(existingPositions, minWidth = 280, minHeight = 240) {
        const maxCols = Math.floor(1200 / this.gridSize); // Increase dashboard width for 200px grid
        const maxRows = Math.floor(800 / this.gridSize); // Increase dashboard height for 200px grid
        
        // Try positions in a grid pattern, starting from top-left
        for (let row = 0; row < maxRows; row++) {
            for (let col = 0; col < maxCols; col++) {
                const x = col * this.gridSize;
                const y = row * this.gridSize;
                
                // Check if this position would overlap with existing gauges
                const hasOverlap = existingPositions.some(pos => {
                    const dx = Math.abs(x - pos.x);
                    const dy = Math.abs(y - pos.y);
                    return dx < minWidth && dy < minHeight;
                });
                
                if (!hasOverlap) {
                    return { x, y };
                }
            }
        }
        
        // Fallback to a safe position if no empty spot found
        return { x: this.gridSize, y: this.gridSize };
    }

    updateGridSize(newSize) {
        this.gridSize = newSize;
        const dashboard = document.getElementById('dashboard-container');
        if (dashboard) {
            dashboard.style.backgroundSize = `${newSize}px ${newSize}px`;
        }
        // Re-render dashboard to apply new grid positioning
        this.renderDashboard();
    }

    snapPositionToGrid(x, y) {
        if (!this.snapToGrid) {
            return { x, y };
        }
        return {
            x: Math.round(x / this.gridSize) * this.gridSize,
            y: Math.round(y / this.gridSize) * this.gridSize
        };
    }

    // Collision detection functions
    getGaugeBounds(gaugeId, x, y, width = 200, height = 200) {
        return {
            left: x,
            right: x + width,
            top: y,
            bottom: y + height,
            id: gaugeId
        };
    }

    checkCollision(bounds1, bounds2) {
        return !(bounds1.right <= bounds2.left || 
                bounds1.left >= bounds2.right || 
                bounds1.bottom <= bounds2.top || 
                bounds1.top >= bounds2.bottom);
    }

    getExistingGaugeBounds(excludeId = null) {
        const bounds = [];
        const gauges = this.currentConfig.gauges || {};
        
        // All gauge clusters now have uniform dimensions
        const uniformWidth = 280;
        const uniformHeight = 240;
        
        for (const [gaugeId, gaugeConfig] of Object.entries(gauges)) {
            if (gaugeId === excludeId || gaugeConfig.enabled === false) continue;
            
            const position = gaugeConfig.position;
            if (position && position.x !== undefined && position.y !== undefined) {
                bounds.push(this.getGaugeBounds(gaugeId, position.x, position.y, uniformWidth, uniformHeight));
            }
        }
        
        return bounds;
    }

    findNonCollidingPosition(x, y, width = 200, height = 200, excludeId = null) {
        const existingBounds = this.getExistingGaugeBounds(excludeId);
        const proposedBounds = this.getGaugeBounds('temp', x, y, width, height);
        
        // Check if proposed position has any collisions
        const hasCollision = existingBounds.some(bounds => 
            this.checkCollision(proposedBounds, bounds)
        );
        
        if (!hasCollision) {
            return { x, y }; // No collision, position is good
        }
        
        // Find alternative position using spiral search
        const maxAttempts = 25; // Reduced for better performance
        const dashboardWidth = 800;
        const dashboardHeight = 600;
        
        for (let attempt = 1; attempt <= maxAttempts; attempt++) {
            // Try positions in expanding spiral around original position
            const radius = attempt * this.gridSize;
            const positions = [
                { x: x + radius, y },           // Right
                { x: x - radius, y },           // Left  
                { x, y: y + radius },           // Down
                { x, y: y - radius },           // Up
                { x: x + radius, y: y + radius }, // Bottom-right
                { x: x - radius, y: y - radius }, // Top-left
                { x: x + radius, y: y - radius }, // Top-right
                { x: x - radius, y: y + radius }  // Bottom-left
            ];
            
            for (const pos of positions) {
                // Keep within dashboard bounds
                if (pos.x < 0 || pos.y < 0 || 
                    pos.x + width > dashboardWidth || 
                    pos.y + height > dashboardHeight) {
                    continue;
                }
                
                // Snap to grid if enabled
                const snappedPos = this.snapPositionToGrid(pos.x, pos.y);
                const testBounds = this.getGaugeBounds('temp', snappedPos.x, snappedPos.y, width, height);
                
                const hasCollision = existingBounds.some(bounds => 
                    this.checkCollision(testBounds, bounds)
                );
                
                if (!hasCollision) {
                    return snappedPos;
                }
            }
        }
        
        // Fallback: find any available position using original algorithm
        return this.findBestPosition(
            existingBounds.map(b => ({ x: b.left, y: b.top })), 
            width, 
            height
        );
    }

    async deleteGaugeCluster(gaugeId) {
        // Remove from config
        if (this.currentConfig.gauges[gaugeId]) {
            delete this.currentConfig.gauges[gaugeId];
            
            // Mark as unsaved but don't auto-save
            this.markUnsavedChanges();
        } else {
            console.error('No gauge config found to delete for:', gaugeId);
            return; // Exit early if gauge not found
        }
        
        // Remove from DOM
        const cluster = document.querySelector(`[data-gauge-id="${gaugeId}"]`);
        if (cluster) {
            cluster.remove();
        }
        
        // Refresh the dashboard to show changes immediately in UI
        this.renderDashboard();
        this.updateStatus('Gauge deleted (unsaved)', 'warning');
    }

    setupModalEventListeners() {
        // Config modal
        const configModal = document.getElementById('config-modal');
        const configSave = document.getElementById('config-save');
        const configCancel = document.getElementById('config-cancel');
        const configDelete = document.getElementById('config-delete');

        // Close buttons
        document.querySelectorAll('.close').forEach(closeBtn => {
            closeBtn.addEventListener('click', (e) => {
                const modal = e.target.closest('.modal');
                if (modal) modal.style.display = 'none';
            });
        });

        // Modal cancel buttons
        configCancel.addEventListener('click', () => {
            configModal.style.display = 'none';
        });

        // Config save
        configSave.addEventListener('click', () => {
            this.saveGaugeConfiguration();
            configModal.style.display = 'none';
        });

        // Config delete
        configDelete.addEventListener('click', async () => {
            if (confirm('Are you sure you want to delete this gauge cluster?')) {
                await this.deleteCurrentCluster();
                configModal.style.display = 'none';
            }
        });
    }

    createNewGauge(gaugeType) {
        if (!this.currentConfig.gauges) {
            this.currentConfig.gauges = {};
        }

        // Find the next available position in the grid (1-12)
        const existingPositions = Object.values(this.currentConfig.gauges)
            .filter(g => g.enabled !== false)
            .map(g => parseInt(g.position) || 1);
        
        let nextPosition = 1;
        while (existingPositions.includes(nextPosition) && nextPosition <= 12) {
            nextPosition++;
        }
        
        // If all positions are taken, replace position 1
        if (nextPosition > 12) nextPosition = 1;

        // Generate unique gauge ID
        const gaugeId = `gauge${Object.keys(this.currentConfig.gauges).length + 1}`;
        
        // Get next available pins
        const pins = this.getNextAvailablePins(4);
        
        // Create the gauge configuration
        this.currentConfig.gauges[gaugeId] = {
            name: `New Gauge`,
            gaugeType: gaugeType, // This determines the visual representation
            pid: '',
            unit: '',
            minValue: 0,
            maxValue: 100,
            position: nextPosition,
            enabled: true,
            pins: {
                a1: pins[0] || null,
                a2: pins[1] || null,
                b1: pins[2] || null,
                b2: pins[3] || null
            }
        };

        this.markUnsavedChanges();
        this.renderDashboard();
        this.updateStatus(`${gaugeType} gauge added at position ${nextPosition}`, 'info');
        
        // Show configuration modal for the new gauge
        this.showGaugeConfigModal(gaugeId, this.currentConfig.gauges[gaugeId]);
    }

    getNextGaugeName() {
        const existingGauges = Object.keys(this.currentConfig.gauges || {});
        const baseNames = ['speedometer', 'tachometer', 'fuel', 'temp', 'oil', 'boost', 'voltage', 'custom'];
        
        for (const baseName of baseNames) {
            if (!existingGauges.includes(baseName)) {
                return baseName;
            }
        }
        
        // If all base names are taken, create numbered custom gauges
        let counter = 1;
        while (existingGauges.includes(`custom${counter}`)) {
            counter++;
        }
        return `custom${counter}`;
    }

    showAddGaugeModal(position) {
        this.currentEditingGauge = null; // We're adding a new gauge
        this.currentEditingPosition = position; // Store the position where gauge will be added
        
        // Show the configuration modal directly with gauge type selection
        this.showConfigurationModal(position);
    }

    showConfigurationModal(position, gaugeType = null) {
        const modal = document.getElementById('config-modal');
        const form = document.getElementById('gauge-config-form');
        
        // Create PID selection dropdown from database
        let pidOptions = '<option value="">Select a PID...</option>';
        
        // Add regular OBD PIDs
        if (this.pidDatabase && this.pidDatabase.pids) {
            const obdOptions = Object.entries(this.pidDatabase.pids)
                .map(([pid, info]) => 
                    `<option value="${pid}">${pid} - ${info.name || 'Unknown'} [OBD]</option>`
                ).join('');
            if (obdOptions) {
                pidOptions += '<optgroup label="OBD PIDs">' + obdOptions + '</optgroup>';
            }
        }
        
        // Add calculated PIDs
        if (this.calculatedPids && this.calculatedPids.length > 0) {
            const calcOptions = this.calculatedPids
                .map(pid => 
                    `<option value="calc:${pid.id}">${pid.name} - ${pid.unit} [Calculated]</option>`
                ).join('');
            if (calcOptions) {
                pidOptions += '<optgroup label="Calculated PIDs">' + calcOptions + '</optgroup>';
            }
        }

        // Create gauge type options
        const gaugeTypeOptions = `
            <option value="single">Single - Traditional single needle gauge</option>
            <option value="dual-left">Dual Left - Split gauge, left needle active</option>
            <option value="dual-right">Dual Right - Split gauge, right needle active</option>
            <option value="dual-top">Dual Top - Split gauge, top needle active</option>
            <option value="dual-bottom">Dual Bottom - Split gauge, bottom needle active</option>
            <option value="quad-top-left">Quad Top Left - 4-section gauge, top-left active</option>
            <option value="quad-top-right">Quad Top Right - 4-section gauge, top-right active</option>
            <option value="quad-bottom-left">Quad Bottom Left - 4-section gauge, bottom-left active</option>
            <option value="quad-bottom-right">Quad Bottom Right - 4-section gauge, bottom-right active</option>
            <option value="quad-left">Quad Left - Cross-style gauge, left needle active</option>
            <option value="quad-right">Quad Right - Cross-style gauge, right needle active</option>
            <option value="quad-top">Quad Top - Cross-style gauge, top needle active</option>
            <option value="quad-bottom">Quad Bottom - Cross-style gauge, bottom needle active</option>
        `;
        
        // Generate form for new gauge with gauge type and PID selection
        form.innerHTML = `
            <div class="form-section">
                <h4>Add New Gauge - Position ${position}</h4>
                <div class="form-row">
                    <div class="form-group">
                        <label for="gauge-type-select">Gauge Type:</label>
                        <select id="gauge-type-select" required>
                            <option value="">Choose gauge type...</option>
                            ${gaugeTypeOptions}
                        </select>
                    </div>
                    <div class="form-group">
                        <label for="gauge-pid-select">PID Selection:</label>
                        <select id="gauge-pid-select">
                            ${pidOptions}
                        </select>
                    </div>
                </div>
                <div id="pid-info" class="pid-info-display">
                    Select a PID to see details
                </div>
            </div>
            
            <div class="form-section">
                <h4>Pin Assignment</h4>
                <div class="form-row">
                    <div class="form-group">
                        <button type="button" id="auto-assign-pins" class="btn btn-primary">
                            Auto-Assign Pins
                        </button>
                        <small>Next 4 available pins</small>
                    </div>
                    <div class="form-group">
                        <button type="button" id="manual-assign-pins" class="btn btn-secondary">
                            Manual Selection
                        </button>
                        <small>Choose specific pins</small>
                    </div>
                </div>
                
                <div class="manual-pin-assignment" style="display: none;">
                    <div class="form-row">
                        <div class="form-group">
                            <label for="gauge-pin-a1">A1 (Coil A):</label>
                            <select id="gauge-pin-a1">
                                <option value="">Select pin</option>
                                ${this.generatePinOptions()}
                            </select>
                        </div>
                        <div class="form-group">
                            <label for="gauge-pin-a2">A2 (Coil A):</label>
                            <select id="gauge-pin-a2">
                                <option value="">Select pin</option>
                                ${this.generatePinOptions()}
                            </select>
                        </div>
                        <div class="form-group">
                            <label for="gauge-pin-b1">B1 (Coil B):</label>
                            <select id="gauge-pin-b1">
                                <option value="">Select pin</option>
                                ${this.generatePinOptions()}
                            </select>
                        </div>
                        <div class="form-group">
                            <label for="gauge-pin-b2">B2 (Coil B):</label>
                            <select id="gauge-pin-b2">
                                <option value="">Select pin</option>
                                ${this.generatePinOptions()}
                            </select>
                        </div>
                    </div>
                </div>
                
                <div id="selected-pins-display" class="selected-pins-display">
                    <!-- Will show selected pins -->
                </div>
            </div>
        `;
        
        // Set up event listeners for the new form elements
        this.setupAddGaugeEventListeners();
        
        document.querySelector('#config-modal .modal-header h3').textContent = `Add New Gauge - Position ${position}`;
        modal.style.display = 'block';
    }

    getGaugeTypeDisplayName(gaugeType) {
        const displayNames = {
            'single': 'Single',
            'dual-left': 'Dual - Left',
            'dual-right': 'Dual - Right', 
            'dual-top': 'Dual - Top',
            'dual-bottom': 'Dual - Bottom',
            'quad-top-left': 'Quad - Top Left',
            'quad-top-right': 'Quad - Top Right',
            'quad-bottom-left': 'Quad - Bottom Left',
            'quad-bottom-right': 'Quad - Bottom Right',
            'quad-left': 'Quad - Left',
            'quad-right': 'Quad - Right',
            'quad-top': 'Quad - Top',
            'quad-bottom': 'Quad - Bottom'
        };
        return displayNames[gaugeType] || gaugeType;
    }

    showConfigModal(gaugeId) {
        this.currentEditingGauge = gaugeId;
        const gaugeConfig = this.currentConfig.gauges[gaugeId];
        
        if (!gaugeConfig) {
            console.error('No gauge config found for:', gaugeId);
            console.log('Available gauges:', this.currentConfig.gauges);
            return;
        }

        // Use the same form generation as showGaugeConfigModal for consistency
        this.showGaugeConfigModal(gaugeId, gaugeConfig);
    }

    generateConfigForm(gaugeId, gaugeConfig) {
        // Check if this is a legacy individual gauge or new cluster format
        const isLegacyFormat = !gaugeConfig.layout && !gaugeConfig.gauges && gaugeConfig.name;
        
        if (isLegacyFormat) {
            // For legacy individual gauges, treat them as single layout
            // Generate form for the single gauge using the legacy data directly
            return this.generateSingleGaugeForm(1, gaugeConfig);
        } else {
            // New cluster format
            const gaugeCount = this.getGaugeCountForLayout(gaugeConfig.layout || 'single');
            let formHTML = '';

            for (let i = 0; i < gaugeCount; i++) {
                const gaugeData = gaugeConfig[`gauge${i + 1}`] || {};
                formHTML += this.generateSingleGaugeForm(i + 1, gaugeData);
            }

            return formHTML;
        }
    }

    generatePinOptions(selectedPin = '') {
        return this.availablePins.map(pin => 
            `<option value="${pin}" ${pin == selectedPin || pin == String(selectedPin) ? 'selected' : ''}>${pin}</option>`
        ).join('');
    }

    generateSingleGaugeForm(gaugeNumber, gaugeData) {
        let availablePids = '<option value="">Select PID...</option>';
        
        // Add OBD PIDs
        if (this.pidDatabase && this.pidDatabase.pids) {
            availablePids += '<optgroup label="[OBD] Standard PIDs">';
            availablePids += Object.entries(this.pidDatabase.pids).map(([pid, info]) => 
                `<option value="${pid}" ${gaugeData.pid == pid ? 'selected' : ''}>${pid} - ${info.name || 'Unknown'}</option>`
            ).join('');
            availablePids += '</optgroup>';
        }
        
        // Add calculated PIDs
        if (this.calculatedPids && this.calculatedPids.length > 0) {
            availablePids += '<optgroup label="[Calculated] Virtual PIDs">';
            availablePids += this.calculatedPids.map(calc => {
                const calcValue = `calc:${calc.id}`;
                return `<option value="${calcValue}" ${gaugeData.pid == calcValue ? 'selected' : ''}>${calc.name} - ${calc.description}</option>`;
            }).join('');
            availablePids += '</optgroup>';
        }

        // Create gauge type options
        const gaugeTypeOptions = `
            <option value="single" ${(gaugeData.gaugeType || 'single') === 'single' ? 'selected' : ''}>Single - Traditional single needle gauge</option>
            <option value="dual-left" ${gaugeData.gaugeType === 'dual-left' ? 'selected' : ''}>Dual Left - Split gauge, left needle active</option>
            <option value="dual-right" ${gaugeData.gaugeType === 'dual-right' ? 'selected' : ''}>Dual Right - Split gauge, right needle active</option>
            <option value="dual-top" ${gaugeData.gaugeType === 'dual-top' ? 'selected' : ''}>Dual Top - Split gauge, top needle active</option>
            <option value="dual-bottom" ${gaugeData.gaugeType === 'dual-bottom' ? 'selected' : ''}>Dual Bottom - Split gauge, bottom needle active</option>
            <option value="quad-top-left" ${gaugeData.gaugeType === 'quad-top-left' ? 'selected' : ''}>Quad Top Left - 4-section gauge, top-left active</option>
            <option value="quad-top-right" ${gaugeData.gaugeType === 'quad-top-right' ? 'selected' : ''}>Quad Top Right - 4-section gauge, top-right active</option>
            <option value="quad-bottom-left" ${gaugeData.gaugeType === 'quad-bottom-left' ? 'selected' : ''}>Quad Bottom Left - 4-section gauge, bottom-left active</option>
            <option value="quad-bottom-right" ${gaugeData.gaugeType === 'quad-bottom-right' ? 'selected' : ''}>Quad Bottom Right - 4-section gauge, bottom-right active</option>
            <option value="quad-left" ${gaugeData.gaugeType === 'quad-left' ? 'selected' : ''}>Quad Left - Cross-style gauge, left needle active</option>
            <option value="quad-right" ${gaugeData.gaugeType === 'quad-right' ? 'selected' : ''}>Quad Right - Cross-style gauge, right needle active</option>
            <option value="quad-top" ${gaugeData.gaugeType === 'quad-top' ? 'selected' : ''}>Quad Top - Cross-style gauge, top needle active</option>
            <option value="quad-bottom" ${gaugeData.gaugeType === 'quad-bottom' ? 'selected' : ''}>Quad Bottom - Cross-style gauge, bottom needle active</option>
        `;

        const generatedHTML = `
            <div class="form-section">
                <div class="form-row">
                    <div class="form-group">
                        <label>Name:</label>
                        <input type="text" data-field="gauge${gaugeNumber}.name" value="${gaugeData.name || ''}" placeholder="Gauge name">
                    </div>
                    <div class="form-group">
                        <label>Gauge Type:</label>
                        <select data-field="gauge${gaugeNumber}.gaugeType" required>
                            ${gaugeTypeOptions}
                        </select>
                    </div>
                </div>
                <div class="form-row">
                    <div class="form-group">
                        <label>PID:</label>
                        <select data-field="gauge${gaugeNumber}.pid">
                            <option value="">Select PID...</option>
                            ${availablePids}
                        </select>
                    </div>
                    <div class="form-group">
                        <label>Unit:</label>
                        <input type="text" data-field="gauge${gaugeNumber}.unit" value="${gaugeData.unit || ''}" placeholder="Unit">
                    </div>
                </div>
                <div class="form-row">
                    <div class="form-group">
                        <label>Min Value:</label>
                        <input type="number" data-field="gauge${gaugeNumber}.minValue" value="${gaugeData.minValue || 0}">
                    </div>
                    <div class="form-group">
                        <label>Max Value:</label>
                        <input type="number" data-field="gauge${gaugeNumber}.maxValue" value="${gaugeData.maxValue || 100}">
                    </div>
                </div>
                <div class="form-section">
                    <h5>Pin Configuration (Direct Stepper Drive)</h5>
                    <div class="form-row">
                        <div class="form-group">
                            <label>A1 Pin (Coil A):</label>
                            <select data-field="gauge${gaugeNumber}.pins.a1" class="pin-select">
                                <option value="">Select Pin...</option>
                                ${this.generatePinOptions(gaugeData.pins?.a1)}
                            </select>
                        </div>
                        <div class="form-group">
                            <label>A2 Pin (Coil A):</label>
                            <select data-field="gauge${gaugeNumber}.pins.a2" class="pin-select">
                                <option value="">Select Pin...</option>
                                ${this.generatePinOptions(gaugeData.pins?.a2)}
                            </select>
                        </div>
                    </div>
                    <div class="form-row">
                        <div class="form-group">
                            <label>B1 Pin (Coil B):</label>
                            <select data-field="gauge${gaugeNumber}.pins.b1" class="pin-select">
                                <option value="">Select Pin...</option>
                                ${this.generatePinOptions(gaugeData.pins?.b1)}
                            </select>
                        </div>
                        <div class="form-group">
                            <label>B2 Pin (Coil B):</label>
                            <select data-field="gauge${gaugeNumber}.pins.b2" class="pin-select">
                                <option value="">Select Pin...</option>
                                ${this.generatePinOptions(gaugeData.pins?.b2)}
                            </select>
                        </div>
                    </div>
                </div>
            </div>
        `;
        
        console.log(`🔧 Generated HTML for gauge ${gaugeNumber}:`, generatedHTML);
        return generatedHTML;
    }

    getLayoutName(layout) {
        const names = {
            'single': 'Single Gauge',
            'double-horizontal': 'Double Horizontal',
            'double-vertical': 'Double Vertical',
            'quad': 'Quad Layout'
        };
        return names[layout] || 'Single Gauge';
    }

    saveGaugeConfiguration() {
        // Handle cluster configuration
        if (this.currentEditingCluster) {
            const clusterConfig = this.currentConfig.gauges[this.currentEditingCluster];
            if (!clusterConfig) return;

            // Update each gauge in the cluster
            const form = document.getElementById('gauge-config-form');
            const inputs = form.querySelectorAll('input, select');
            
            inputs.forEach(input => {
                const gaugeKey = input.dataset.gaugeKey;
                if (!gaugeKey) return;
                
                const gaugeConfig = clusterConfig.gauges[gaugeKey];
                if (!gaugeConfig) return;
                
                // Update based on input ID pattern
                const inputId = input.id;
                if (inputId.includes('gauge-name')) {
                    gaugeConfig.name = input.value;
                } else if (inputId.includes('gauge-type')) {
                    gaugeConfig.gaugeType = input.value;
                } else if (inputId.includes('gauge-pid')) {
                    gaugeConfig.pid = input.value;
                } else if (inputId.includes('gauge-unit')) {
                    gaugeConfig.unit = input.value;
                } else if (inputId.includes('gauge-min')) {
                    gaugeConfig.minValue = parseFloat(input.value) || 0;
                } else if (inputId.includes('gauge-max')) {
                    gaugeConfig.maxValue = parseFloat(input.value) || 100;
                } else if (inputId.includes('gauge-enabled')) {
                    gaugeConfig.enabled = input.checked;
                } else if (inputId.includes('gauge-pin-a1')) {
                    if (!gaugeConfig.pins) gaugeConfig.pins = {};
                    gaugeConfig.pins.a1 = input.value || null;
                } else if (inputId.includes('gauge-pin-a2')) {
                    if (!gaugeConfig.pins) gaugeConfig.pins = {};
                    gaugeConfig.pins.a2 = input.value || null;
                } else if (inputId.includes('gauge-pin-b1')) {
                    if (!gaugeConfig.pins) gaugeConfig.pins = {};
                    gaugeConfig.pins.b1 = input.value || null;
                } else if (inputId.includes('gauge-pin-b2')) {
                    if (!gaugeConfig.pins) gaugeConfig.pins = {};
                    gaugeConfig.pins.b2 = input.value || null;
                }
            });
            
            this.currentEditingCluster = null;
        } else {
            // Handle legacy individual gauge and multi-gauge configuration
            if (this.currentEditingGauges && this.currentEditingGauges.length > 1) {
                this.currentEditingGauges.forEach((gaugeId, index) => {
                    const gaugeConfig = this.currentConfig.gauges[gaugeId];
                    if (!gaugeConfig) return;

                    // Get form values for this gauge
                    const name = document.getElementById(`gauge-name-${index}`)?.value || '';
                    const gaugeType = document.getElementById(`gauge-type-${index}`)?.value || 'single';
                    const pid = document.getElementById(`gauge-pid-${index}`)?.value || '';
                    const unit = document.getElementById(`gauge-unit-${index}`)?.value || '';
                    const minValue = parseFloat(document.getElementById(`gauge-min-${index}`)?.value || 0);
                    const maxValue = parseFloat(document.getElementById(`gauge-max-${index}`)?.value || 100);
                    const enabled = document.getElementById(`gauge-enabled-${index}`)?.checked || false;

                    // Get pin values
                    const pinA1 = document.getElementById(`gauge-pin-a1-${index}`)?.value || null;
                    const pinA2 = document.getElementById(`gauge-pin-a2-${index}`)?.value || null;
                    const pinB1 = document.getElementById(`gauge-pin-b1-${index}`)?.value || null;
                    const pinB2 = document.getElementById(`gauge-pin-b2-${index}`)?.value || null;

                    // Update gauge configuration
                    gaugeConfig.name = name;
                    gaugeConfig.gaugeType = gaugeType;
                    gaugeConfig.pid = pid;
                    gaugeConfig.unit = unit;
                    gaugeConfig.minValue = minValue;
                    gaugeConfig.maxValue = maxValue;
                    gaugeConfig.enabled = enabled;
                    
                    // Update pins
                    if (!gaugeConfig.pins) gaugeConfig.pins = {};
                    gaugeConfig.pins.a1 = pinA1;
                    gaugeConfig.pins.a2 = pinA2;
                    gaugeConfig.pins.b1 = pinB1;
                    gaugeConfig.pins.b2 = pinB2;
                });
                
                this.currentEditingGauges = null;
                this.currentEditingLayout = null;
            } else {
                // Handle single gauge configuration
                if (!this.currentEditingGauge && !this.currentEditingPosition) return;

                // If we're adding a new gauge at a specific position
                if (!this.currentEditingGauge && this.currentEditingPosition) {
                    // Get PID from the dropdown
                    const pidSelect = document.getElementById('gauge-pid-select');
                    const pid = pidSelect ? pidSelect.value : '';
                    
                    // Get gauge type from the dropdown
                    const gaugeTypeSelect = document.getElementById('gauge-type-select');
                    const gaugeType = gaugeTypeSelect ? gaugeTypeSelect.value : '';
                    
                    // Validate that both PID and gauge type are selected
                    if (!pid) {
                        alert('Please select a PID from the database.');
                        return;
                    }
                    
                    if (!gaugeType) {
                        alert('Please select a gauge type.');
                        return;
                    }
                    
                    // Get gauge configuration data from PID database
                    const pidInfo = this.pidDatabase && this.pidDatabase.pids && this.pidDatabase.pids[pid] 
                        ? this.pidDatabase.pids[pid] 
                        : {};
                    
                    // Generate a unique gauge ID
                    if (!this.currentConfig.gauges) {
                        this.currentConfig.gauges = {};
                    }
                    
                    const gaugeId = this.generateUniqueGaugeId();
                    
                    // Create new gauge configuration using data from PID database
                    const newGaugeConfig = {
                        name: pidInfo.name || 'Unknown Gauge',
                        pid: pid,
                        unit: pidInfo.unit || '',
                        minValue: pidInfo.minValue || 0,
                        maxValue: pidInfo.maxValue || 100,
                        enabled: true,
                        position: this.currentEditingPosition,
                        gaugeType: gaugeType, // Use the selected gauge type from dropdown
                        pins: {}
                    };
                    
                    // Apply pin assignments if auto-assigned
                    if (this.selectedPins) {
                        newGaugeConfig.pins = { ...this.selectedPins };
                        // Clear selected pins for next use
                        this.selectedPins = null;
                    } else {
                        // Check for manual pin assignments (fallback for old workflow)
                        const pinA1 = document.getElementById('gauge-pin-a1')?.value || null;
                        const pinA2 = document.getElementById('gauge-pin-a2')?.value || null;
                        const pinB1 = document.getElementById('gauge-pin-b1')?.value || null;
                        const pinB2 = document.getElementById('gauge-pin-b2')?.value || null;
                        
                        newGaugeConfig.pins = {
                            a1: pinA1,
                            a2: pinA2,
                            b1: pinB1,
                            b2: pinB2
                        };
                    }
                    
                    this.currentConfig.gauges[gaugeId] = newGaugeConfig;
                    this.currentEditingPosition = null;
                } else {
                    // Handle editing existing gauge
                    const gaugeConfig = this.currentConfig.gauges[this.currentEditingGauge];
                    if (!gaugeConfig) return;

                    // Get form values
                    const name = document.getElementById('gauge-name')?.value || '';
                    const gaugeType = document.getElementById('gauge-type')?.value || 'single';
                    const pid = document.getElementById('gauge-pid')?.value || '';
                    const unit = document.getElementById('gauge-unit')?.value || '';
                    const minValue = parseFloat(document.getElementById('gauge-min')?.value || 0);
                    const maxValue = parseFloat(document.getElementById('gauge-max')?.value || 100);
                    const enabledCheckbox = document.getElementById('gauge-enabled');
                    const enabled = enabledCheckbox ? enabledCheckbox.checked : true; // Default to true if checkbox missing

                    // Get pin values
                    const pinA1 = document.getElementById('gauge-pin-a1')?.value || null;
                    const pinA2 = document.getElementById('gauge-pin-a2')?.value || null;
                    const pinB1 = document.getElementById('gauge-pin-b1')?.value || null;
                    const pinB2 = document.getElementById('gauge-pin-b2')?.value || null;

                    // Update gauge configuration
                    console.log(`Updating gauge ${this.currentEditingGauge}:`, {
                        name, gaugeType, pid, unit, minValue, maxValue, enabled,
                        pins: { a1: pinA1, a2: pinA2, b1: pinB1, b2: pinB2 }
                    });
                    
                    console.log('Gauge config before update:', JSON.stringify(gaugeConfig, null, 2));
                    
                    gaugeConfig.name = name;
                    gaugeConfig.gaugeType = gaugeType;
                    gaugeConfig.pid = pid;
                    gaugeConfig.unit = unit;
                    gaugeConfig.minValue = minValue;
                    gaugeConfig.maxValue = maxValue;
                    gaugeConfig.enabled = enabled;
                    
                    console.log('Gauge config after update:', JSON.stringify(gaugeConfig, null, 2));
                    
                    // Update pins
                    if (!gaugeConfig.pins) gaugeConfig.pins = {};
                    gaugeConfig.pins.a1 = pinA1;
                    gaugeConfig.pins.a2 = pinA2;
                    gaugeConfig.pins.b1 = pinB1;
                    gaugeConfig.pins.b2 = pinB2;
                }
            }
        }

        // Clear editing references after all save operations are complete
        this.currentEditingGauge = null;
        this.currentEditingCluster = null;
        this.currentEditingGauges = null;

        this.markUnsavedChanges();
        this.renderDashboard();
        this.updateStatus('Configuration updated (unsaved)', 'warning');
    }

    setupAddGaugeEventListeners() {
        // PID selection change handler
        const pidSelect = document.getElementById('gauge-pid-select');
        const pidInfoDisplay = document.getElementById('pid-info');
        
        if (pidSelect) {
            pidSelect.addEventListener('change', (e) => {
                const selectedPid = e.target.value;
                
                if (selectedPid && this.pidDatabase && this.pidDatabase.pids && this.pidDatabase.pids[selectedPid]) {
                    const pidInfo = this.pidDatabase.pids[selectedPid];
                    
                    // Update info display
                    pidInfoDisplay.innerHTML = `
                        <div class="pid-details">
                            <h5>${pidInfo.name}</h5>
                            <p><strong>Description:</strong> ${pidInfo.description || 'No description available'}</p>
                            <p><strong>Unit:</strong> ${pidInfo.unit || 'No unit specified'}</p>
                            <p><strong>Range:</strong> ${pidInfo.minValue || 0} - ${pidInfo.maxValue || 100}</p>
                            <p><strong>Update Rate:</strong> ${pidInfo.updateRate || 'Unknown'}</p>
                        </div>
                    `;
                } else {
                    // Clear info display
                    pidInfoDisplay.textContent = 'Select a PID to see details';
                }
            });
        }
        
        // Auto-assign pins button handler
        const autoAssignBtn = document.getElementById('auto-assign-pins');
        const manualAssignBtn = document.getElementById('manual-assign-pins');
        const selectedPinsDisplay = document.getElementById('selected-pins-display');
        const manualPinAssignment = document.querySelector('.manual-pin-assignment');
        
        if (autoAssignBtn) {
            autoAssignBtn.addEventListener('click', () => {
                const nextPins = this.getNextAvailablePins(4);
                
                if (nextPins.length === 4) {
                    // Store the selected pins for later use
                    this.selectedPins = {
                        a1: nextPins[0],
                        a2: nextPins[1],
                        b1: nextPins[2],
                        b2: nextPins[3]
                    };
                    
                    // Display the selected pins
                    selectedPinsDisplay.innerHTML = `
                        <div class="pins-assigned">
                            <h5>Assigned Pins:</h5>
                            <div class="pin-assignments">
                                <span class="pin-assignment">A1: ${nextPins[0]}</span>
                                <span class="pin-assignment">A2: ${nextPins[1]}</span>
                                <span class="pin-assignment">B1: ${nextPins[2]}</span>
                                <span class="pin-assignment">B2: ${nextPins[3]}</span>
                            </div>
                            <p class="pin-note">These pins will be automatically assigned when you save the gauge.</p>
                        </div>
                    `;
                    
                    autoAssignBtn.textContent = 'Pins Assigned ✓';
                    autoAssignBtn.disabled = true;
                    autoAssignBtn.style.backgroundColor = '#28a745';
                    
                    // Hide manual assignment section
                    manualPinAssignment.style.display = 'none';
                } else {
                    selectedPinsDisplay.innerHTML = `
                        <div class="pins-error">
                            <p style="color: #dc3545;">❌ Not enough available pins! Only ${nextPins.length} pins available, but 4 are needed for a stepper motor.</p>
                            <p>Please review your current gauge configurations or free up some pins.</p>
                        </div>
                    `;
                }
            });
        }
        
        if (manualAssignBtn) {
            manualAssignBtn.addEventListener('click', () => {
                // Show manual pin assignment section
                manualPinAssignment.style.display = 'block';
                
                // Clear any auto-assigned pins
                this.selectedPins = null;
                selectedPinsDisplay.innerHTML = '';
                
                // Reset auto-assign button
                autoAssignBtn.textContent = 'Select Next Available Pins';
                autoAssignBtn.disabled = false;
                autoAssignBtn.style.backgroundColor = '';
                
                // Update manual assign button to show it's active
                manualAssignBtn.textContent = 'Manual Mode Active';
                manualAssignBtn.style.backgroundColor = '#6c757d';
            });
        }
    }

    getNextAvailablePins(count = 4) {
        const usedPins = new Set();
        
        // Collect all currently used pins from all gauges
        if (this.currentConfig && this.currentConfig.gauges) {
            Object.values(this.currentConfig.gauges).forEach(gaugeConfig => {
                if (gaugeConfig.enabled !== false) {
                    // Handle cluster format
                    if (gaugeConfig.layout && gaugeConfig.gauges) {
                        Object.values(gaugeConfig.gauges).forEach(subGauge => {
                            if (subGauge.pins) {
                                ['a1', 'a2', 'b1', 'b2'].forEach(pinType => {
                                    if (subGauge.pins[pinType]) {
                                        usedPins.add(String(subGauge.pins[pinType]));
                                    }
                                });
                            }
                        });
                    }
                    // Handle legacy individual gauge format
                    else if (gaugeConfig.pins) {
                        ['a1', 'a2', 'b1', 'b2'].forEach(pinType => {
                            if (gaugeConfig.pins[pinType]) {
                                usedPins.add(String(gaugeConfig.pins[pinType]));
                            }
                        });
                    }
                }
            });
        }
        
        // Also exclude reserved OBD pins
        if (this.currentConfig && this.currentConfig.obd) {
            if (this.currentConfig.obd.rxPin) usedPins.add(String(this.currentConfig.obd.rxPin));
            if (this.currentConfig.obd.txPin) usedPins.add(String(this.currentConfig.obd.txPin));
        }
        
        // Also exclude RGB pins if configured
        if (this.currentConfig && this.currentConfig.rgb && this.currentConfig.rgb.enabled) {
            if (this.currentConfig.rgb.redPin) usedPins.add(String(this.currentConfig.rgb.redPin));
            if (this.currentConfig.rgb.greenPin) usedPins.add(String(this.currentConfig.rgb.greenPin));
            if (this.currentConfig.rgb.bluePin) usedPins.add(String(this.currentConfig.rgb.bluePin));
        }
        
        console.log('Used pins:', Array.from(usedPins));
        
        // Find the first sequential available pins
        const availablePins = [];
        
        // Prefer digital pins first, then analog pins
        const digitalPins = this.availablePins.filter(pin => typeof pin === 'number' && pin >= 2);
        const analogPins = this.availablePins.filter(pin => typeof pin === 'string' && pin.startsWith('A'));
        
        // Check digital pins first
        for (const pin of digitalPins) {
            if (!usedPins.has(String(pin)) && availablePins.length < count) {
                availablePins.push(pin);
            }
        }
        
        // If we still need more pins, use analog pins
        for (const pin of analogPins) {
            if (!usedPins.has(pin) && availablePins.length < count) {
                availablePins.push(pin);
            }
        }
        
        console.log(`Next ${count} available pins:`, availablePins);
        return availablePins;
    }

    generateUniqueGaugeId() {
        if (!this.currentConfig.gauges) {
            return 'gauge1';
        }
        
        const existingIds = Object.keys(this.currentConfig.gauges);
        let counter = 1;
        let newId = `gauge${counter}`;
        
        while (existingIds.includes(newId)) {
            counter++;
            newId = `gauge${counter}`;
        }
        
        return newId;
    }

    // Method to detect duplicate pin assignments across all gauges
    detectDuplicatePins() {
        const pinUsage = new Map(); // Map of pin -> array of gauge IDs using it
        const duplicates = new Set(); // Set of gauge IDs with duplicate pins

        if (!this.currentConfig?.gauges) return { pinUsage, duplicates };

        // Collect all pin assignments from all gauges
        Object.entries(this.currentConfig.gauges).forEach(([gaugeId, gaugeConfig]) => {
            if (gaugeConfig.enabled === false) return; // Skip disabled gauges

            const pins = [];

            // Handle cluster format (new)
            if (gaugeConfig.layout && gaugeConfig.gauges) {
                Object.entries(gaugeConfig.gauges).forEach(([subGaugeKey, subGauge]) => {
                    if (subGauge.pins) {
                        ['a1', 'a2', 'b1', 'b2'].forEach(pinType => {
                            const rawVal = subGauge.pins[pinType];
                            if (rawVal !== undefined && rawVal !== null) {
                                // Normalize to string (numbers allowed) and trim safely
                                const normalized = (typeof rawVal === 'string') ? rawVal.trim() : String(rawVal);
                                if (normalized !== '') {
                                    pins.push({
                                        pin: normalized,
                                        gaugeId: gaugeId,
                                        subGaugeKey: subGaugeKey,
                                        pinType: pinType
                                    });
                                }
                            }
                        });
                    }
                });
            }
            // Handle legacy individual gauge format
            else if (gaugeConfig.pins) {
                ['a1', 'a2', 'b1', 'b2'].forEach(pinType => {
                    const rawVal = gaugeConfig.pins[pinType];
                    if (rawVal !== undefined && rawVal !== null) {
                        const normalized = (typeof rawVal === 'string') ? rawVal.trim() : String(rawVal);
                        if (normalized !== '') {
                            pins.push({
                                pin: normalized,
                                gaugeId: gaugeId,
                                pinType: pinType
                            });
                        }
                    }
                });
            }

            // Record pin usage
            pins.forEach(pinInfo => {
                if (!pinUsage.has(pinInfo.pin)) {
                    pinUsage.set(pinInfo.pin, []);
                }
                pinUsage.get(pinInfo.pin).push(pinInfo);
            });
        });

        // Find duplicates
        pinUsage.forEach((usages, pin) => {
            if (usages.length > 1) {
                // Mark all gauges using this pin as having duplicates
                usages.forEach(usage => {
                    duplicates.add(usage.gaugeId);
                });
            }
        });

        return { pinUsage, duplicates };
    }

    // Method to apply error styling to gauge cards with duplicate pins
    highlightDuplicatePins() {
        const { pinUsage, duplicates } = this.detectDuplicatePins();
        
        // Remove existing error styling
        document.querySelectorAll('.gauge-cluster').forEach(cluster => {
            cluster.classList.remove('pin-error', 'pin-duplicate');
        });

        // Apply error styling to gauges with duplicate pins
        duplicates.forEach(gaugeId => {
            const cluster = document.querySelector(`[data-gauge-id="${gaugeId}"]`);
            if (cluster) {
                cluster.classList.add('pin-error', 'pin-duplicate');
                cluster.title = 'This gauge has duplicate pin assignments with other gauges';
            }
        });

        // Log duplicate information for debugging
        if (duplicates.size > 0) {
            console.warn('Duplicate pin assignments detected:');
            pinUsage.forEach((usages, pin) => {
                if (usages.length > 1) {
                    console.warn(`Pin ${pin} is used by:`, usages.map(u => `${u.gaugeId}${u.subGaugeKey ? '.' + u.subGaugeKey : ''} (${u.pinType})`));
                }
            });
        } else {
            console.log('✓ No duplicate pin assignments detected');
        }

        return duplicates.size;
    }

    async deleteCurrentCluster() {
        if (this.currentEditingCluster) {
            // Delete cluster
            delete this.currentConfig.gauges[this.currentEditingCluster];
            this.currentEditingCluster = null;
            this.markUnsavedChanges();
            this.updateStatus('Cluster deleted (unsaved)', 'warning');
        } else if (this.currentEditingGauge) {
            // Delete individual gauge
            delete this.currentConfig.gauges[this.currentEditingGauge];
            this.currentEditingGauge = null;
            this.markUnsavedChanges();
            this.updateStatus('Gauge deleted (unsaved)', 'warning');
        }
        
        // Don't auto-save - let user save explicitly
        this.renderDashboard();
    }

    clearDashboard() {
        if (confirm('Are you sure you want to clear all gauges from the dashboard?')) {
            this.currentConfig.gauges = {};
            this.markUnsavedChanges();
            this.renderDashboard();
            this.updateStatus('Dashboard cleared (unsaved)', 'warning');
        }
    }

    setupGridDragAndDrop() {
        const dashboard = document.getElementById('dashboard-container');
        const gauges = document.querySelectorAll('.gauge-cluster');
        
        console.log('Setting up grid drag-and-drop for', gauges.length, 'gauges');
        
        // Setup draggable gauges
        gauges.forEach(gauge => {
            gauge.draggable = true;
            
            gauge.addEventListener('dragstart', (e) => {
                gauge.classList.add('dragging');
                e.dataTransfer.setData('text/plain', JSON.stringify({
                    gaugeId: gauge.dataset.gaugeId,
                    sourcePosition: parseInt(gauge.dataset.position)
                }));
                e.dataTransfer.effectAllowed = 'move';
                dashboard.classList.add('drag-over');
                console.log('Drag started for gauge:', gauge.dataset.gaugeId, 'from position:', gauge.dataset.position);
            });

            gauge.addEventListener('dragend', (e) => {
                gauge.classList.remove('dragging');
                dashboard.classList.remove('drag-over');
                // Remove drag-over class from all gauges
                gauges.forEach(g => g.classList.remove('drag-over'));
                console.log('Drag ended for gauge:', gauge.dataset.gaugeId);
            });
        });

        // Setup drop targets on dashboard and gauges
        dashboard.addEventListener('dragover', (e) => {
            e.preventDefault();
            e.dataTransfer.dropEffect = 'move';
        });

        dashboard.addEventListener('drop', (e) => {
            e.preventDefault();
            dashboard.classList.remove('drag-over');
            
            try {
                const dragData = JSON.parse(e.dataTransfer.getData('text/plain'));
                const { gaugeId, sourcePosition } = dragData;
                
                // Calculate which grid position was dropped on
                const rect = dashboard.getBoundingClientRect();
                const relativeX = e.clientX - rect.left;
                const relativeY = e.clientY - rect.top;
                
                // Account for padding
                const contentX = relativeX - 20;
                const contentY = relativeY - 20;
                
                // Calculate grid position based on mouse position
                const gridWidth = (rect.width - 40) / 4; // 4 columns minus padding
                const gridHeight = (rect.height - 40) / 3; // 3 rows minus padding
                
                const col = Math.min(Math.max(Math.ceil(contentX / gridWidth), 1), 4);
                const row = Math.min(Math.max(Math.ceil(contentY / gridHeight), 1), 3);
                const targetPosition = (row - 1) * 4 + col;
                
                console.log(`Drop: Moving gauge ${gaugeId} from position ${sourcePosition} to ${targetPosition} (col:${col}, row:${row})`);
                
                if (sourcePosition !== targetPosition) {
                    this.moveGaugeToPosition(gaugeId, sourcePosition, targetPosition);
                    this.renderDashboard(); // Re-render to show new positions
                    this.markUnsavedChanges();
                    this.updateStatus(`Gauge moved to position ${targetPosition}`, 'info');
                }
            } catch (error) {
                console.error('Error handling drop:', error);
            }
        });

        // Also setup drop on individual gauges for swapping
        gauges.forEach(gauge => {
            gauge.addEventListener('dragover', (e) => {
                e.preventDefault();
                e.stopPropagation();
                e.dataTransfer.dropEffect = 'move';
                if (!gauge.classList.contains('dragging')) {
                    gauge.classList.add('drag-over');
                }
            });

            gauge.addEventListener('dragleave', (e) => {
                gauge.classList.remove('drag-over');
            });

            gauge.addEventListener('drop', (e) => {
                e.preventDefault();
                e.stopPropagation();
                gauge.classList.remove('drag-over');
                
                try {
                    const dragData = JSON.parse(e.dataTransfer.getData('text/plain'));
                    const { gaugeId: sourceGaugeId, sourcePosition } = dragData;
                    const targetPosition = parseInt(gauge.dataset.position);
                    
                    console.log(`Gauge drop: Swapping ${sourceGaugeId} from position ${sourcePosition} with position ${targetPosition}`);
                    
                    if (sourcePosition !== targetPosition) {
                        this.swapGaugePositions(sourceGaugeId, sourcePosition, targetPosition);
                        this.renderDashboard();
                        this.markUnsavedChanges();
                        this.updateStatus(`Gauges swapped positions`, 'info');
                    }
                } catch (error) {
                    console.error('Error handling gauge drop:', error);
                }
            });
        });
    }

    swapGaugePositions(sourceGaugeId, sourcePosition, targetPosition) {
        const gauges = this.currentConfig.gauges;
        
        // Find the gauge at the target position
        const targetGaugeEntry = Object.entries(gauges)
            .find(([id, config]) => parseInt(config.position) === targetPosition);
        
        if (targetGaugeEntry) {
            const [targetGaugeId, targetGaugeConfig] = targetGaugeEntry;
            
            // Swap positions
            gauges[sourceGaugeId].position = targetPosition;
            targetGaugeConfig.position = sourcePosition;
            
            console.log(`Swapped positions: ${sourceGaugeId} -> ${targetPosition}, ${targetGaugeId} -> ${sourcePosition}`);
        } else {
            // No gauge at target position, just move
            gauges[sourceGaugeId].position = targetPosition;
            console.log(`Moved ${sourceGaugeId} to empty position ${targetPosition}`);
        }
    }

    moveGaugeToPosition(gaugeId, fromPosition, toPosition) {
        console.log(`Moving gauge ${gaugeId} from position ${fromPosition} to ${toPosition}`);
        
        const gauges = this.currentConfig.gauges;
        const targetGauge = gauges[gaugeId];
        
        if (!targetGauge) {
            console.error('Gauge not found:', gaugeId);
            return;
        }
        
        // Get all gauges with their positions
        const gaugePositions = Object.entries(gauges)
            .filter(([id, config]) => config.enabled !== false)
            .map(([id, config]) => ({ id, position: parseInt(config.position) || 1 }))
            .sort((a, b) => a.position - b.position);
        
        // Remove the moving gauge from the list
        const otherGauges = gaugePositions.filter(g => g.id !== gaugeId);
        
        // Insert the gauge at the new position and shift others
        const newOrder = [];
        let insertedTarget = false;
        
        for (let pos = 1; pos <= 12; pos++) {
            if (pos === toPosition && !insertedTarget) {
                // Insert the moving gauge at target position
                newOrder.push({ id: gaugeId, position: pos });
                insertedTarget = true;
            }
            
            // Find any existing gauge at this position (excluding the one we're moving)
            const existingGauge = otherGauges.find(g => g.position === pos);
            if (existingGauge) {
                if (pos >= toPosition && !insertedTarget) {
                    // Insert moving gauge first, then shift this one
                    if (pos === toPosition) {
                        newOrder.push({ id: gaugeId, position: pos });
                        insertedTarget = true;
                    }
                    // Find next available position for the existing gauge
                    let nextPos = pos + 1;
                    while (newOrder.find(g => g.position === nextPos) && nextPos <= 12) {
                        nextPos++;
                    }
                    if (nextPos <= 12) {
                        newOrder.push({ id: existingGauge.id, position: nextPos });
                    }
                } else {
                    newOrder.push(existingGauge);
                }
            }
        }
        
        // Update the configuration with new positions
        newOrder.forEach(({ id, position }) => {
            if (gauges[id]) {
                gauges[id].position = position;
                console.log(`Updated ${id} to position ${position}`);
            }
        });
        
        console.log('Final gauge positions:', newOrder);
    }

    createGaugeCard(gaugeId, gaugeConfig) {
        const card = document.createElement('div');
        card.className = 'gauge-card';
        card.dataset.gaugeId = gaugeId;

        try {
            // Create PID options safely
            let availablePids = '';
            if (this.pidDatabase && this.pidDatabase.pids && typeof this.pidDatabase.pids === 'object') {
                try {
                    // Add regular OBD PIDs
                    const regularPids = Object.entries(this.pidDatabase.pids).map(([pid, info]) => {
                        const selected = gaugeConfig.pid === pid ? 'selected' : '';
                        const name = (info && info.name) ? info.name : 'Unknown';
                        return `<option value="${pid}" ${selected}>${pid} - ${name}</option>`;
                    }).join('');
                    
                    if (regularPids) {
                        availablePids += '<optgroup label="[OBD] Standard PIDs">' + regularPids + '</optgroup>';
                    }
                    
                    // Add calculated PIDs
                    if (this.calculatedPids && this.calculatedPids.length > 0) {
                        const calculatedOptions = this.calculatedPids.map(pid => {
                            const calcValue = `calc:${pid.id}`;
                            const selected = gaugeConfig.pid === calcValue ? 'selected' : '';
                            return `<option value="${calcValue}" ${selected}>${pid.name} - ${pid.description}</option>`;
                        }).join('');
                        
                        if (calculatedOptions) {
                            availablePids += '<optgroup label="[Calculated] Virtual PIDs">' + calculatedOptions + '</optgroup>';
                        }
                    }
                } catch (pidError) {
                    console.error('Error creating PID options:', pidError);
                    availablePids = '<option value="">Error loading PIDs</option>';
                }
            } else {
                availablePids = '<option value="">No PIDs loaded</option>';
            }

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
                        <label>Gauge Type:</label>
                        <select class="gauge-type" data-field="gaugeType">
                            <option value="single" ${(gaugeConfig.gaugeType || 'single') === 'single' ? 'selected' : ''}>Single</option>
                            <option value="dual-left" ${gaugeConfig.gaugeType === 'dual-left' ? 'selected' : ''}>Dual - Left</option>
                            <option value="dual-right" ${gaugeConfig.gaugeType === 'dual-right' ? 'selected' : ''}>Dual - Right</option>
                            <option value="dual-top" ${gaugeConfig.gaugeType === 'dual-top' ? 'selected' : ''}>Dual - Top</option>
                            <option value="dual-bottom" ${gaugeConfig.gaugeType === 'dual-bottom' ? 'selected' : ''}>Dual - Bottom</option>
                            <option value="quad-top-left" ${gaugeConfig.gaugeType === 'quad-top-left' ? 'selected' : ''}>Quad - Top Left</option>
                            <option value="quad-top-right" ${gaugeConfig.gaugeType === 'quad-top-right' ? 'selected' : ''}>Quad - Top Right</option>
                            <option value="quad-bottom-left" ${gaugeConfig.gaugeType === 'quad-bottom-left' ? 'selected' : ''}>Quad - Bottom Left</option>
                            <option value="quad-bottom-right" ${gaugeConfig.gaugeType === 'quad-bottom-right' ? 'selected' : ''}>Quad - Bottom Right</option>
                            <option value="quad-left" ${gaugeConfig.gaugeType === 'quad-left' ? 'selected' : ''}>Quad - Left</option>
                            <option value="quad-right" ${gaugeConfig.gaugeType === 'quad-right' ? 'selected' : ''}>Quad - Right</option>
                            <option value="quad-top" ${gaugeConfig.gaugeType === 'quad-top' ? 'selected' : ''}>Quad - Top</option>
                            <option value="quad-bottom" ${gaugeConfig.gaugeType === 'quad-bottom' ? 'selected' : ''}>Quad - Bottom</option>
                        </select>
                    </div>
                </div>
                <div class="gauge-row">
                    <div class="form-group">
                        <label>Grid Position:</label>
                        <select class="gauge-position" data-field="position">
                            ${Array.from({length: 12}, (_, i) => i + 1).map(pos => 
                                `<option value="${pos}" ${gaugeConfig.position === pos ? 'selected' : ''}>Position ${pos}</option>`
                            ).join('')}
                        </select>
                    </div>
                    <div class="form-group">
                        <label>Position X:</label>
                        <input type="number" class="gauge-position-x" value="${gaugeConfig.position?.x || 100}" data-field="position-x" min="0" step="10">
                    </div>
                    <div class="form-group">
                        <label>Position Y:</label>
                        <input type="number" class="gauge-position-y" value="${gaugeConfig.position?.y || 100}" data-field="position-y" min="0" step="10">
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
                            Select a PID to see description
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
        } catch (error) {
            console.error('Error setting card innerHTML:', error);
            card.innerHTML = '<div class="error">Error creating gauge card</div>';
        }

        // Set current pin values for X27 4-pin configuration
        const a1Pin = card.querySelector('.a1-pin');
        const a2Pin = card.querySelector('.a2-pin');
        const b1Pin = card.querySelector('.b1-pin');
        const b2Pin = card.querySelector('.b2-pin');
        
        if (a1Pin) a1Pin.value = gaugeConfig.pins?.a1 || '';
        if (a2Pin) a2Pin.value = gaugeConfig.pins?.a2 || '';
        if (b1Pin) b1Pin.value = gaugeConfig.pins?.b1 || '';
        if (b2Pin) b2Pin.value = gaugeConfig.pins?.b2 || '';

        // Add event listeners
        card.addEventListener('change', (e) => {
            if (e.target.matches('.gauge-name, .gauge-position-x, .gauge-position-y, .gauge-pid, .gauge-unit, .gauge-min, .gauge-max, .a1-pin, .a2-pin, .b1-pin, .b2-pin')) {
                this.updateGaugeConfig(gaugeId, e.target);
            }
        });

        const removeButton = card.querySelector('.remove-gauge');
        if (removeButton) {
            removeButton.addEventListener('click', () => {
                this.removeGauge(gaugeId);
            });
        }

        // PID change handler for info update
        const pidSelect = card.querySelector('.gauge-pid');
        if (pidSelect) {
            const updatePidInfo = () => {
                const pidInfo = card.querySelector('.pid-info');
                const pid = pidSelect.value;
                if (pidInfo) {
                    if (pid && this.pidDatabase && this.pidDatabase.pids && this.pidDatabase.pids[pid]) {
                        const info = this.pidDatabase.pids[pid];
                        pidInfo.textContent = `${info.description || 'No description'} (${info.unit || 'No unit'})`;
                    } else {
                        pidInfo.textContent = 'Select a PID to see description';
                    }
                }
            };
            
            pidSelect.addEventListener('change', updatePidInfo);
            
            // Set initial PID info if there's a pre-selected PID
            if (gaugeConfig.pid) {
                pidSelect.value = gaugeConfig.pid;
                updatePidInfo();
            }
        }

        return card;
    } catch (error) {
        console.error(`Error in createGaugeCard for ${gaugeId}:`, error);
        // Return a simple error card
        const errorCard = document.createElement('div');
        errorCard.className = 'gauge-card error';
        errorCard.innerHTML = `<div class="error">Error creating gauge ${gaugeId}: ${error.message}</div>`;
        return errorCard;
    }

    updateGaugeConfig(gaugeId, element) {
        if (!this.currentConfig || !this.currentConfig.gauges) return;
        
        const field = element.dataset.field;
        let value = element.type === 'number' ? parseFloat(element.value) : element.value;

        // Handle position coordinates specially
        if (field === 'position-x' || field === 'position-y') {
            if (!this.currentConfig.gauges[gaugeId].position) {
                this.currentConfig.gauges[gaugeId].position = {};
            }
            const coordinate = field === 'position-x' ? 'x' : 'y';
            this.currentConfig.gauges[gaugeId].position[coordinate] = value;
            
            // Update visual position immediately
            const cluster = document.querySelector(`[data-gauge-id="${gaugeId}"]`);
            if (cluster) {
                cluster.style[field === 'position-x' ? 'left' : 'top'] = value + 'px';
            }
        } else if (field.includes('.')) {
            const [parent, child] = field.split('.');
            if (!this.currentConfig.gauges[gaugeId][parent]) {
                this.currentConfig.gauges[gaugeId][parent] = {};
            }
            this.currentConfig.gauges[gaugeId][parent][child] = isNaN(value) ? element.value : value;
        } else {
            this.currentConfig.gauges[gaugeId][field] = value;
        }

        this.markUnsavedChanges();
        this.updateStatus('Configuration modified (unsaved)', 'warning');
        
        // Check for duplicate pins if this was a pin field update
        if (field && (field.includes('pin') || field.includes('pins'))) {
            setTimeout(() => {
                this.highlightDuplicatePins();
            }, 50);
        }
    }

    addGauge() {
        if (!this.currentConfig || !this.currentConfig.gauges) return;
        
        const newId = `gauge${Object.keys(this.currentConfig.gauges).length + 1}`;
        
        // Find the next available position in the grid (1-12)
        const existingPositions = Object.values(this.currentConfig.gauges)
            .filter(g => g.enabled !== false)
            .map(g => parseInt(g.position) || 1);
        
        let nextPosition = 1;
        while (existingPositions.includes(nextPosition) && nextPosition <= 12) {
            nextPosition++;
        }
        
        // If all positions are taken, use position 1 and let the render method handle it
        if (nextPosition > 12) nextPosition = 1;
        
        this.currentConfig.gauges[newId] = {
            name: `New Gauge`,
            pid: '',
            unit: '',
            minValue: 0,
            maxValue: 100,
            pins: { a1: '', a2: '', b1: '', b2: '' },
            position: nextPosition
        };

        this.markUnsavedChanges();
        this.renderDashboard();
        this.updateStatus(`Gauge added at position ${nextPosition} (unsaved)`, 'warning');
    }

    async removeGauge(gaugeId) {
        if (!this.currentConfig || !this.currentConfig.gauges) return;
        
        if (confirm(`Are you sure you want to remove the ${this.currentConfig.gauges[gaugeId]?.name || gaugeId} gauge?`)) {
            delete this.currentConfig.gauges[gaugeId];
            
            // Mark as unsaved but don't auto-save
            this.markUnsavedChanges();
            
            this.renderDashboard();
            this.updateStatus('Gauge removed (unsaved)', 'warning');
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
        // First, run client-side validation for duplicate pins
        const { pinUsage, duplicates } = this.detectDuplicatePins();
        const clientSideErrors = [];
        const clientSideWarnings = [];

        // Add errors for duplicate pin assignments
        if (duplicates.size > 0) {
            const duplicateList = Array.from(duplicates);
            clientSideErrors.push(`Duplicate pin assignments found in gauges: ${duplicateList.join(', ')}`);
            
            // Add details about which pins are duplicated
            pinUsage.forEach((usages, pin) => {
                if (usages.length > 1) {
                    const gaugeList = usages.map(u => `${u.gaugeId}${u.subGaugeKey ? '.' + u.subGaugeKey : ''}`).join(', ');
                    clientSideErrors.push(`Pin ${pin} is used by multiple gauges: ${gaugeList}`);
                }
            });
        }

        // Run server-side validation
        const result = await ipcRenderer.invoke('validate-config', this.currentConfig);
        
        // Merge client-side validation with server-side results
        const combinedErrors = [...clientSideErrors, ...(result.errors || [])];
        const combinedWarnings = [...clientSideWarnings, ...(result.warnings || [])];
        const isValid = result.valid && clientSideErrors.length === 0;
        
        const resultsDiv = document.getElementById('validation-results');
        const updateButton = document.getElementById('update-controller');
        resultsDiv.innerHTML = '';

        if (isValid) {
            resultsDiv.className = 'validation-results validation-success';
            resultsDiv.innerHTML = `
                <h3><i class="status-indicator status-ok"></i>Configuration Valid</h3>
                <p>Your configuration passed all validation checks and is ready for upload!</p>
            `;
            
            // Show the Update Controller button
            updateButton.style.display = 'inline-block';
            
            // Auto-load the configuration preview
            this.loadConfigurationPreview();
            
        } else {
            resultsDiv.className = 'validation-results validation-error';
            resultsDiv.innerHTML = `
                <h3><i class="status-indicator status-error"></i>Configuration Issues Found</h3>
            `;
            
            // Hide the Update Controller button
            updateButton.style.display = 'none';
        }

        if (combinedErrors.length > 0) {
            const errorsList = document.createElement('div');
            errorsList.innerHTML = `
                <h4>Errors:</h4>
                <ul class="validation-list">
                    ${combinedErrors.map(error => `<li>${error}</li>`).join('')}
                </ul>
            `;
            resultsDiv.appendChild(errorsList);
        }

        if (combinedWarnings.length > 0) {
            const warningsList = document.createElement('div');
            warningsList.innerHTML = `
                <h4>Warnings:</h4>
                <ul class="validation-list">
                    ${combinedWarnings.map(warning => `<li>${warning}</li>`).join('')}
                </ul>
            `;
            resultsDiv.appendChild(warningsList);
        }

        this.updateStatus(`Validation ${isValid ? 'passed' : 'failed'}`, isValid ? 'ok' : 'error');
        
        // Highlight duplicate pins in the dashboard
        this.highlightDuplicatePins();
    }

    loadConfigurationPreview() {
        const yamlContent = yaml.dump(this.currentConfig, { 
            lineWidth: -1, 
            noRefs: true,
            sortKeys: false
        });
        
        document.getElementById('preview-content').textContent = yamlContent;
    }

    showArduinoUpdateModal() {
        const modal = document.getElementById('arduino-update-modal');
        
        // Reset modal state
        document.getElementById('upload-progress').style.display = 'none';
        document.getElementById('arduino-update-btn').disabled = false;
        document.getElementById('arduino-cancel-btn').disabled = false;
        
        // Load available ports
        this.loadArduinoPorts();
        
        modal.style.display = 'block';
        
        // Set up event listeners for this modal session
        this.setupArduinoModalListeners();
    }

    async loadArduinoPorts() {
        try {
            const result = await ipcRenderer.invoke('get-arduino-ports');
            const portSelect = document.getElementById('arduino-port');
            
            portSelect.innerHTML = '<option value="">Select a port...</option>';
            
            if (result.success && result.ports.length > 0) {
                result.ports.forEach(port => {
                    const option = document.createElement('option');
                    option.value = port.path;
                    option.textContent = `${port.path} (${port.manufacturer || 'Unknown'})`;
                    portSelect.appendChild(option);
                });
            } else {
                const option = document.createElement('option');
                option.value = '';
                option.textContent = 'No Arduino boards detected';
                option.disabled = true;
                portSelect.appendChild(option);
            }
        } catch (error) {
            console.error('Error loading Arduino ports:', error);
            this.updateStatus('Error loading Arduino ports', 'error');
        }
    }

    setupArduinoModalListeners() {
        const modal = document.getElementById('arduino-update-modal');
        
        // Remove existing listeners to prevent duplicates
        const newModal = modal.cloneNode(true);
        modal.parentNode.replaceChild(newModal, modal);
        
        // Close button
        newModal.querySelector('.close').addEventListener('click', () => {
            newModal.style.display = 'none';
        });
        
        // Refresh ports button
        document.getElementById('refresh-ports').addEventListener('click', () => {
            this.loadArduinoPorts();
        });
        
        // Cancel button
        document.getElementById('arduino-cancel-btn').addEventListener('click', () => {
            newModal.style.display = 'none';
        });
        
        // Update button
        document.getElementById('arduino-update-btn').addEventListener('click', () => {
            this.updateArduinoController();
        });
    }

    async updateArduinoController() {
        const port = document.getElementById('arduino-port').value;
        const board = document.getElementById('arduino-board').value;
        const baud = document.getElementById('arduino-baud').value;
        
        if (!port) {
            alert('Please select an Arduino port');
            return;
        }
        
        // Show progress and disable buttons
        const progressContainer = document.getElementById('upload-progress');
        const progressFill = document.getElementById('progress-fill');
        const progressText = document.getElementById('progress-text');
        const updateBtn = document.getElementById('arduino-update-btn');
        const cancelBtn = document.getElementById('arduino-cancel-btn');
        
        progressContainer.style.display = 'block';
        updateBtn.disabled = true;
        cancelBtn.disabled = true;
        
        try {
            progressText.textContent = 'Generating custom Arduino code...';
            progressFill.style.width = '20%';
            
            const result = await ipcRenderer.invoke('update-arduino-controller', {
                config: this.currentConfig,
                port: port,
                board: board,
                baudRate: baud
            });
            
            if (result.success) {
                progressFill.style.width = '100%';
                progressText.textContent = 'Arduino updated successfully!';
                
                setTimeout(() => {
                    document.getElementById('arduino-update-modal').style.display = 'none';
                    this.updateStatus('Arduino controller updated successfully', 'ok');
                }, 2000);
                
            } else {
                progressText.textContent = `Upload failed: ${result.error}`;
                progressFill.style.width = '0%';
                updateBtn.disabled = false;
                cancelBtn.disabled = false;
                this.updateStatus(`Arduino update failed: ${result.error}`, 'error');
            }
            
        } catch (error) {
            console.error('Error updating Arduino:', error);
            progressText.textContent = `Error: ${error.message}`;
            progressFill.style.width = '0%';
            updateBtn.disabled = false;
            cancelBtn.disabled = false;
            this.updateStatus(`Arduino update error: ${error.message}`, 'error');
        }
    }

    async downloadArduinoCode() {
        if (!this.currentConfig) {
            this.updateStatus('No configuration available to generate Arduino code', 'error');
            return;
        }

        try {
            this.updateStatus('Generating Arduino code...', 'warning');
            
            const result = await ipcRenderer.invoke('generate-arduino-code', {
                config: this.currentConfig
            });

            if (result.success) {
                this.updateStatus('Arduino code generated successfully', 'ok');
            } else {
                this.updateStatus(`Failed to generate Arduino code: ${result.error}`, 'error');
            }
        } catch (error) {
            console.error('Error generating Arduino code:', error);
            this.updateStatus(`Error generating Arduino code: ${error.message}`, 'error');
        }
    }

    async saveConfiguration() {
        console.log('💾 saveConfiguration called with:', {
            currentConfig: this.currentConfig,
            currentFilePath: this.currentFilePath
        });
        
        const result = await ipcRenderer.invoke('save-config', {
            config: this.currentConfig,
            filePath: this.currentFilePath
        });

        console.log('💾 Save result:', result);
        
        if (result.success) {
            this.currentFilePath = result.filePath;
            this.markChangesSaved(); // Mark as saved
            this.updateCurrentFile(); // Update the file name display
            this.updateStatus(`Configuration saved: ${result.filePath}`, 'ok');
            console.log('💾 ✅ Configuration saved successfully');
        } else {
            this.updateStatus(`Save failed: ${result.error}`, 'error');
            console.error('Save failed:', result.error);
            throw new Error(`Save failed: ${result.error}`);
        }
    }

    async saveConfigurationAs() {
        const result = await ipcRenderer.invoke('save-config', {
            config: this.currentConfig,
            filePath: null // Force save-as dialog
        });

        if (result.success) {
            this.currentFilePath = result.filePath;
            this.updateCurrentFile(); // Update the file name display
            this.updateStatus(`Configuration saved as: ${result.filePath}`, 'ok');
        } else {
            this.updateStatus(`Save failed: ${result.error}`, 'error');
        }
    }

    populatePidDropdowns() {
        // Update any existing PID dropdowns in the gauge modals
        const pidSelects = document.querySelectorAll('select[class*="gauge-pid"], select[data-field="pid"]');
        console.log('Found PID dropdowns:', pidSelects.length);
        
        pidSelects.forEach(select => {
            const currentValue = select.value;
            let options = '<option value="">Select PID</option>';
            
            // Add regular OBD PIDs
            if (this.pidDatabase && this.pidDatabase.pids) {
                const regularPids = Object.entries(this.pidDatabase.pids).map(([pid, info]) => {
                    const selected = pid === currentValue ? 'selected' : '';
                    const name = info.name || 'Unknown';
                    return `<option value="${pid}" ${selected}>${pid} - ${name} [OBD]</option>`;
                }).join('');
                
                if (regularPids) {
                    options += '<optgroup label="OBD PIDs">' + regularPids + '</optgroup>';
                }
            }
            
            // Add calculated PIDs
            if (this.calculatedPids && this.calculatedPids.length > 0) {
                const calculatedOptions = this.calculatedPids.map(pid => {
                    const selected = `calc:${pid.id}` === currentValue ? 'selected' : '';
                    return `<option value="calc:${pid.id}" ${selected}>${pid.name} - ${pid.unit} [Calculated]</option>`;
                }).join('');
                
                if (calculatedOptions) {
                    options += '<optgroup label="Calculated PIDs">' + calculatedOptions + '</optgroup>';
                }
            }
            
            select.innerHTML = options;
        });
        
        // Also regenerate any currently visible gauge cards
        this.renderDashboard();
    }

    // PID Database Management Methods
    setupPidManagement() {
        // PID control button handlers
        document.getElementById('add-pid').addEventListener('click', () => this.showPidModal());
        document.getElementById('import-pids').addEventListener('click', () => this.importPids());
        document.getElementById('export-pids').addEventListener('click', () => this.exportPids());
        
        // Global search handler
        document.getElementById('pid-search').addEventListener('input', (e) => this.applyFiltersAndSort());
        document.getElementById('clear-filters').addEventListener('click', () => this.clearAllFilters());
        
        // Sort button handlers
        document.querySelectorAll('.sort-btn').forEach(btn => {
            btn.addEventListener('click', (e) => {
                e.stopPropagation();
                const direction = btn.dataset.direction;
                const column = btn.closest('th').dataset.column;
                this.handleSort(column, direction);
            });
        });
        
        // Filter button handlers
        document.querySelectorAll('.filter-btn').forEach(btn => {
            btn.addEventListener('click', (e) => {
                e.stopPropagation();
                this.toggleColumnFilter(btn.closest('th'));
            });
        });
        
        // Column filter input handlers
        document.querySelectorAll('.column-filter input, .column-filter select').forEach(input => {
            input.addEventListener('input', () => this.applyFiltersAndSort());
            input.addEventListener('change', () => this.applyFiltersAndSort());
        });
        
        // Close filters when clicking outside
        document.addEventListener('click', (e) => {
            if (!e.target.closest('.column-filter') && !e.target.closest('.filter-btn')) {
                this.closeAllColumnFilters();
            }
        });
        
        // PID modal handlers
        const pidModal = document.getElementById('pid-modal');
        const pidForm = document.getElementById('pid-form');
        
        pidModal.querySelector('.close').addEventListener('click', () => this.hidePidModal());
        document.getElementById('pid-cancel').addEventListener('click', () => this.hidePidModal());
        document.getElementById('pid-save').addEventListener('click', () => this.savePid());
        document.getElementById('pid-delete').addEventListener('click', () => this.deletePid());
        
        // Initialize sorting state
        this.currentSort = { column: 'code', direction: 'asc' };
        this.columnFilters = {};
        
        // Initial PID table population
        this.refreshPidTable();
    }

    showPidModal(pidCode = null) {
        const modal = document.getElementById('pid-modal');
        const title = document.getElementById('pid-modal-title');
        const deleteBtn = document.getElementById('pid-delete');
        const form = document.getElementById('pid-form');
        
        // Reset form
        form.reset();
        
        if (pidCode) {
            // Edit mode
            title.textContent = 'Edit PID';
            deleteBtn.style.display = 'inline-block';
            const pid = this.pidDatabase.pids[pidCode];
            if (pid) {
                document.getElementById('pid-code').value = pidCode;
                document.getElementById('pid-name').value = pid.name || '';
                document.getElementById('pid-description').value = pid.description || '';
                document.getElementById('pid-manufacturer').value = pid.manufacturer || 'Universal';
                document.getElementById('pid-unit').value = pid.unit || '';
                document.getElementById('pid-formula').value = pid.formula || '';
                document.getElementById('pid-min-value').value = pid.minValue || 0;
                document.getElementById('pid-max-value').value = pid.maxValue || 100;
                document.getElementById('pid-response-bytes').value = pid.responseBytes || 1;
                document.getElementById('pid-update-rate').value = pid.updateRate || 'medium';
                document.getElementById('pid-notes').value = pid.notes || '';
            }
            this.currentEditingPid = pidCode;
        } else {
            // Add mode
            title.textContent = 'Add New PID';
            deleteBtn.style.display = 'none';
            this.currentEditingPid = null;
        }
        
        modal.style.display = 'flex';
    }

    hidePidModal() {
        document.getElementById('pid-modal').style.display = 'none';
        this.currentEditingPid = null;
    }

    async savePid() {
        const form = document.getElementById('pid-form');
        if (!form.checkValidity()) {
            form.reportValidity();
            return;
        }

        const pidCode = document.getElementById('pid-code').value.toUpperCase();
        const pidData = {
            name: document.getElementById('pid-name').value,
            description: document.getElementById('pid-description').value,
            manufacturer: document.getElementById('pid-manufacturer').value,
            unit: document.getElementById('pid-unit').value,
            formula: document.getElementById('pid-formula').value,
            minValue: parseInt(document.getElementById('pid-min-value').value),
            maxValue: parseInt(document.getElementById('pid-max-value').value),
            responseBytes: parseInt(document.getElementById('pid-response-bytes').value),
            updateRate: document.getElementById('pid-update-rate').value
        };

        const notes = document.getElementById('pid-notes').value;
        if (notes) {
            pidData.notes = notes;
        }

        // Update the PID database
        if (!this.pidDatabase.pids) {
            this.pidDatabase.pids = {};
        }

        this.pidDatabase.pids[pidCode] = pidData;

        // Save to file
        try {
            const result = await ipcRenderer.invoke('save-pids', {
                data: this.pidDatabase,
                filePath: 'pids.yaml' // Always save to the main pids.yaml file
            });

            if (result.success) {
                this.updateStatus('PID saved successfully', 'ok');
                this.applyFiltersAndSort();
                this.hidePidModal();
                this.populatePidDropdowns(); // Update gauge creation dropdowns
            } else {
                this.updateStatus(`Failed to save PID: ${result.error}`, 'error');
            }
        } catch (error) {
            console.error('Error saving PID:', error);
            this.updateStatus(`Error saving PID: ${error.message}`, 'error');
        }
    }

    async deletePid() {
        if (!this.currentEditingPid) return;

        const confirmed = confirm(`Are you sure you want to delete PID ${this.currentEditingPid}?`);
        if (!confirmed) return;

        delete this.pidDatabase.pids[this.currentEditingPid];

        try {
            const result = await ipcRenderer.invoke('save-pids', {
                data: this.pidDatabase,
                filePath: 'pids.yaml'
            });

            if (result.success) {
                this.updateStatus('PID deleted successfully', 'ok');
                this.refreshPidTable();
                this.hidePidModal();
                this.populatePidDropdowns();
            } else {
                this.updateStatus(`Failed to delete PID: ${result.error}`, 'error');
            }
        } catch (error) {
            console.error('Error deleting PID:', error);
            this.updateStatus(`Error deleting PID: ${error.message}`, 'error');
        }
    }

    refreshPidTable(filter = '') {
        this.applyFiltersAndSort();
    }

    applyFiltersAndSort() {
        const tableBody = document.getElementById('pid-table-body');
        
        if (!this.pidDatabase || !this.pidDatabase.pids) {
            tableBody.innerHTML = '<tr><td colspan="9" class="empty-state"><h3>No PIDs Available</h3><p>Click "Add New PID" to get started.</p></td></tr>';
            return;
        }

        const pids = this.pidDatabase.pids;
        let pidEntries = Object.entries(pids);

        // Apply global search filter
        const globalSearch = document.getElementById('pid-search').value.toLowerCase();
        
        // Collect column filters
        this.columnFilters = this.columnFilters || {};
        const currentFilters = {};
        document.querySelectorAll('.column-filter input, .column-filter select').forEach(input => {
            const column = input.closest('.column-filter').dataset.column;
            const value = input.value.toLowerCase().trim();
            if (value) {
                currentFilters[column] = value;
            }
        });
        this.columnFilters = currentFilters;

        // Apply all filters
        if (globalSearch || Object.keys(this.columnFilters).length > 0) {
            pidEntries = pidEntries.filter(([code, pid]) => {
                // Global search filter
                if (globalSearch) {
                    const matchesSearch = code.toLowerCase().includes(globalSearch) ||
                                        (pid.name && pid.name.toLowerCase().includes(globalSearch)) ||
                                        (pid.description && pid.description.toLowerCase().includes(globalSearch));
                    if (!matchesSearch) return false;
                }
                
                // Column-specific filters
                for (const [column, filterValue] of Object.entries(this.columnFilters)) {
                    let cellValue = '';
                    switch (column) {
                        case 'code':
                            cellValue = code.toLowerCase();
                            break;
                        case 'name':
                            cellValue = (pid.name || '').toLowerCase();
                            break;
                        case 'description':
                            cellValue = (pid.description || '').toLowerCase();
                            break;
                        case 'manufacturer':
                            cellValue = (pid.manufacturer || 'Universal').toLowerCase();
                            break;
                        case 'unit':
                            cellValue = (pid.unit || '').toLowerCase();
                            break;
                        case 'updateRate':
                            cellValue = (pid.updateRate || 'medium').toLowerCase();
                            break;
                    }
                    
                    if (column === 'manufacturer' || column === 'updateRate') {
                        // Exact match for dropdowns
                        if (cellValue !== filterValue) return false;
                    } else {
                        // Partial match for text inputs
                        if (!cellValue.includes(filterValue)) return false;
                    }
                }
                
                return true;
            });
        }

        // Update filter indicators
        this.updateFilterIndicators();

        // Apply sorting
        pidEntries.sort((a, b) => {
            const [codeA, pidA] = a;
            const [codeB, pidB] = b;
            
            let valueA, valueB;
            
            switch (this.currentSort.column) {
                case 'code':
                    valueA = codeA;
                    valueB = codeB;
                    break;
                case 'name':
                    valueA = pidA.name || '';
                    valueB = pidB.name || '';
                    break;
                case 'description':
                    valueA = pidA.description || '';
                    valueB = pidB.description || '';
                    break;
                case 'manufacturer':
                    valueA = pidA.manufacturer || 'Universal';
                    valueB = pidB.manufacturer || 'Universal';
                    break;
                case 'unit':
                    valueA = pidA.unit || '';
                    valueB = pidB.unit || '';
                    break;
                case 'minValue':
                    valueA = pidA.minValue !== undefined ? pidA.minValue : -Infinity;
                    valueB = pidB.minValue !== undefined ? pidB.minValue : -Infinity;
                    break;
                case 'maxValue':
                    valueA = pidA.maxValue !== undefined ? pidA.maxValue : -Infinity;
                    valueB = pidB.maxValue !== undefined ? pidB.maxValue : -Infinity;
                    break;
                case 'updateRate':
                    const rateOrder = { 'fast': 3, 'medium': 2, 'slow': 1 };
                    valueA = rateOrder[pidA.updateRate] || 2;
                    valueB = rateOrder[pidB.updateRate] || 2;
                    break;
                default:
                    valueA = codeA;
                    valueB = codeB;
            }
            
            // Handle numeric vs string comparison
            if (typeof valueA === 'number' && typeof valueB === 'number') {
                return this.currentSort.direction === 'asc' ? valueA - valueB : valueB - valueA;
            } else {
                const stringA = String(valueA).toLowerCase();
                const stringB = String(valueB).toLowerCase();
                if (this.currentSort.direction === 'asc') {
                    return stringA.localeCompare(stringB);
                } else {
                    return stringB.localeCompare(stringA);
                }
            }
        });

        if (pidEntries.length === 0) {
            tableBody.innerHTML = '<tr><td colspan="9" class="empty-state"><h3>No Matching PIDs</h3><p>Try adjusting your search terms or filters.</p></td></tr>';
            return;
        }

        tableBody.innerHTML = pidEntries.map(([code, pid]) => {
            return `
                <tr>
                    <td><span class="pid-code">${code}</span></td>
                    <td>${pid.name || 'N/A'}</td>
                    <td>${pid.description || 'N/A'}</td>
                    <td><span class="manufacturer-badge ${(pid.manufacturer || 'Universal').toLowerCase().replace(' ', '-')}">${pid.manufacturer || 'Universal'}</span></td>
                    <td>${pid.unit || 'N/A'}</td>
                    <td>${pid.minValue !== undefined ? pid.minValue : 'N/A'}</td>
                    <td>${pid.maxValue !== undefined ? pid.maxValue : 'N/A'}</td>
                    <td>${pid.updateRate || 'N/A'}</td>
                    <td class="pid-actions">
                        <button class="btn-small btn-edit" onclick="app.showPidModal('${code}')">Edit</button>
                        <button class="btn-small btn-delete-small" onclick="app.deletePidConfirm('${code}')">Delete</button>
                    </td>
                </tr>
            `;
        }).join('');

        // Update row count
        this.updatePidCount(pidEntries.length, Object.keys(pids).length);
    }

    clearAllFilters() {
        // Clear global search
        document.getElementById('pid-search').value = '';
        
        // Clear all column filters
        document.querySelectorAll('.column-filter input, .column-filter select').forEach(input => {
            input.value = '';
        });
        
        // Close all filter dropdowns
        this.closeAllColumnFilters();
        
        // Clear filter state
        this.columnFilters = {};
        
        // Refresh table
        this.applyFiltersAndSort();
    }

    handleSort(column, direction) {
        this.currentSort = { column, direction };
        
        // Update sort button states
        document.querySelectorAll('.sort-btn').forEach(btn => btn.classList.remove('active'));
        document.querySelector(`th[data-column="${column}"] .sort-btn[data-direction="${direction}"]`).classList.add('active');
        
        // Refresh table with new sort
        this.applyFiltersAndSort();
    }

    toggleColumnFilter(headerElement) {
        const column = headerElement.dataset.column;
        const filterElement = headerElement.querySelector('.column-filter');
        const filterBtn = headerElement.querySelector('.filter-btn');
        
        // Close all other filters first
        document.querySelectorAll('.column-filter.show').forEach(filter => {
            if (filter !== filterElement) {
                filter.classList.remove('show');
                filter.parentElement.querySelector('.filter-btn').classList.remove('active');
            }
        });
        
        // Toggle this filter
        if (filterElement.classList.contains('show')) {
            filterElement.classList.remove('show');
            filterBtn.classList.remove('active');
        } else {
            filterElement.classList.add('show');
            filterBtn.classList.add('active');
            // Focus the input
            const input = filterElement.querySelector('input, select');
            if (input) {
                setTimeout(() => input.focus(), 50);
            }
        }
    }

    closeAllColumnFilters() {
        document.querySelectorAll('.column-filter.show').forEach(filter => {
            filter.classList.remove('show');
            filter.parentElement.querySelector('.filter-btn').classList.remove('active');
        });
    }

    updateFilterIndicators() {
        // Update header visual indicators for active filters
        document.querySelectorAll('.filterable').forEach(header => {
            const column = header.dataset.column;
            const hasFilter = this.columnFilters && this.columnFilters[column];
            
            if (hasFilter) {
                header.classList.add('has-filter');
            } else {
                header.classList.remove('has-filter');
            }
        });
    }

    updatePidCount(filtered, total) {
        // Add or update a count display
        let countDisplay = document.getElementById('pid-count-display');
        if (!countDisplay) {
            countDisplay = document.createElement('div');
            countDisplay.id = 'pid-count-display';
            countDisplay.className = 'pid-count-display';
            const tableContainer = document.querySelector('.table-container');
            tableContainer.parentNode.insertBefore(countDisplay, tableContainer);
        }
        
        if (filtered === total) {
            countDisplay.textContent = `Showing ${total} PIDs`;
        } else {
            countDisplay.textContent = `Showing ${filtered} of ${total} PIDs`;
        }
    }

    async deletePidConfirm(pidCode) {
        const confirmed = confirm(`Are you sure you want to delete PID ${pidCode}?`);
        if (!confirmed) return;

        delete this.pidDatabase.pids[pidCode];

        try {
            const result = await ipcRenderer.invoke('save-pids', {
                data: this.pidDatabase,
                filePath: 'pids.yaml'
            });

            if (result.success) {
                this.updateStatus('PID deleted successfully', 'ok');
                this.applyFiltersAndSort();
                this.populatePidDropdowns();
            } else {
                this.updateStatus(`Failed to delete PID: ${result.error}`, 'error');
            }
        } catch (error) {
            console.error('Error deleting PID:', error);
            this.updateStatus(`Error deleting PID: ${error.message}`, 'error');
        }
    }

    async importPids() {
        try {
            const result = await ipcRenderer.invoke('import-pids');
            if (result.success) {
                this.pidDatabase = result.data;
                this.applyFiltersAndSort();
                this.populatePidDropdowns();
                this.updateStatus('PIDs imported successfully', 'ok');
            } else if (!result.cancelled) {
                this.updateStatus(`Import failed: ${result.error}`, 'error');
            }
        } catch (error) {
            console.error('Error importing PIDs:', error);
            this.updateStatus(`Error importing PIDs: ${error.message}`, 'error');
        }
    }

    async exportPids() {
        try {
            const result = await ipcRenderer.invoke('export-pids', this.pidDatabase);
            if (result.success) {
                this.updateStatus('PIDs exported successfully', 'ok');
            } else if (!result.cancelled) {
                this.updateStatus(`Export failed: ${result.error}`, 'error');
            }
        } catch (error) {
            console.error('Error exporting PIDs:', error);
            this.updateStatus(`Error exporting PIDs: ${error.message}`, 'error');
        }
    }

    updateStatus(message, type) {
        const statusElement = document.getElementById('status-message');
        if (!statusElement) {
            // Try again after a short delay if element not found
            setTimeout(() => this.updateStatus(message, type), 100);
            return;
        }
        statusElement.innerHTML = `<span class="status-indicator status-${type}"></span>${message}`;
    }

    // =============================================
    // LIVE DATA & TESTING FUNCTIONALITY
    // =============================================

    setupLiveDataFeatures() {
        this.isOBDConnected = false;
        this.isMonitoring = false;
        this.currentPort = null;
        this.monitoringInterval = null;
        this.activePIDs = [];
        
        // Data logging properties
        this.isRecording = false;
        this.recordingStartTime = null;
        this.sessionData = [];
        this.minMaxValues = new Map();
        this.sessionTimer = null;
        this.dataPointCounter = 0;

        // Setup tab switching
        this.setupLiveDataTabs();
        
        // Setup connection functionality
        this.setupConnectionTab();
        
        // Setup monitoring functionality
        this.setupMonitorTab();
        
        // Setup simulation functionality
        this.setupSimulationTab();
        
        // Setup hardware testing
        this.setupHardwareTab();
        
        // Populate dropdowns with current config data
        this.refreshLiveDataDropdowns();
    }

    setupLiveDataTabs() {
        const tabButtons = document.querySelectorAll('.tab-btn');
        const tabContents = document.querySelectorAll('.tab-content');

        tabButtons.forEach(button => {
            button.addEventListener('click', () => {
                // Remove active class from all tabs
                tabButtons.forEach(btn => btn.classList.remove('active'));
                tabContents.forEach(content => content.classList.remove('active'));
                
                // Add active class to clicked tab
                button.classList.add('active');
                const tabId = button.dataset.tab + '-tab';
                document.getElementById(tabId).classList.add('active');
            });
        });
    }

    setupConnectionTab() {
        // Port refresh functionality
        document.getElementById('refresh-ports').addEventListener('click', () => {
            this.refreshSerialPorts();
        });

        // Connection buttons
        document.getElementById('connect-obd').addEventListener('click', () => {
            this.connectToOBD();
        });

        document.getElementById('disconnect-obd').addEventListener('click', () => {
            this.disconnectFromOBD();
        });

        document.getElementById('test-obd').addEventListener('click', () => {
            this.testOBDConnection();
        });

        // Initialize port list
        this.refreshSerialPorts();
    }

    setupMonitorTab() {
        document.getElementById('start-monitoring').addEventListener('click', () => {
            this.startPIDMonitoring();
        });

        document.getElementById('stop-monitoring').addEventListener('click', () => {
            this.stopPIDMonitoring();
        });

        document.getElementById('clear-log').addEventListener('click', () => {
            this.clearDataLog();
        });
        
        // Data logging controls
        document.getElementById('start-recording').addEventListener('click', () => {
            this.startRecording();
        });

        document.getElementById('stop-recording').addEventListener('click', () => {
            this.stopRecording();
        });

        document.getElementById('export-csv').addEventListener('click', () => {
            this.exportToCSV();
        });

        document.getElementById('reset-minmax').addEventListener('click', () => {
            this.resetMinMaxValues();
        });
        
        // Log controls
        document.getElementById('auto-scroll').addEventListener('change', (e) => {
            this.autoScroll = e.target.checked;
        });
        
        document.getElementById('show-timestamps').addEventListener('change', (e) => {
            this.showTimestamps = e.target.checked;
            this.refreshLogDisplay();
        });
        
        document.getElementById('log-filter').addEventListener('change', (e) => {
            this.logFilter = e.target.value;
            this.refreshLogDisplay();
        });
        
        // Initialize settings
        this.autoScroll = true;
        this.showTimestamps = true;
        this.logFilter = 'all';
    }

    setupSimulationTab() {
        // Gauge simulation controls
        document.getElementById('send-test-value').addEventListener('click', () => {
            this.sendTestValue();
        });

        document.getElementById('run-sweep-test').addEventListener('click', () => {
            this.runSweepTest();
        });

        document.getElementById('run-calibration').addEventListener('click', () => {
            this.runCalibration();
        });

        // Update gauge selection when config changes
        document.getElementById('sim-gauge').addEventListener('change', () => {
            this.updateGaugePreview();
        });
    }

    setupHardwareTab() {
        // Stepper motor testing
        document.getElementById('test-stepper-move').addEventListener('click', () => {
            this.testStepperMove();
        });

        document.getElementById('test-stepper-zero').addEventListener('click', () => {
            this.testStepperZero();
        });

        document.getElementById('test-stepper-full').addEventListener('click', () => {
            this.testStepperFullSweep();
        });

        // Pin testing
        document.getElementById('pin-high').addEventListener('click', () => {
            this.testPinOutput('HIGH');
        });

        document.getElementById('pin-low').addEventListener('click', () => {
            this.testPinOutput('LOW');
        });

        document.getElementById('pin-pwm').addEventListener('click', () => {
            this.testPinPWM();
        });

        // PWM slider
        const pwmSlider = document.getElementById('pwm-value');
        const pwmDisplay = document.getElementById('pwm-display');
        
        pwmSlider.addEventListener('input', (e) => {
            pwmDisplay.textContent = e.target.value;
        });
    }

    refreshLiveDataDropdowns() {
        // Refresh gauge selection dropdown
        this.refreshGaugeSelections();
        
        // Refresh pin selection dropdown
        this.refreshPinSelections();
        
        // Refresh active PIDs for monitoring
        this.refreshActivePIDsList();
    }

    refreshGaugeSelections() {
        const gaugeSelect = document.getElementById('sim-gauge');
        const stepperSelect = document.getElementById('test-stepper');
        
        if (!this.currentConfig || !this.currentConfig.gauges) {
            gaugeSelect.innerHTML = '<option value="">No gauges configured</option>';
            stepperSelect.innerHTML = '<option value="">No gauges configured</option>';
            return;
        }

        // Build gauge options
        let gaugeOptions = '<option value="">Choose a gauge...</option>';
        let stepperOptions = '<option value="">Choose a stepper...</option>';

        for (const [layoutType, layoutGauges] of Object.entries(this.currentConfig.gauges)) {
            if (Array.isArray(layoutGauges)) {
                layoutGauges.forEach((gauge, index) => {
                    const gaugeId = `${layoutType}-${index}`;
                    const gaugeName = `${gauge.name || 'Unnamed'} (${layoutType}-${index})`;
                    gaugeOptions += `<option value="${gaugeId}">${gaugeName}</option>`;
                    stepperOptions += `<option value="${gaugeId}">${gaugeName}</option>`;
                });
            }
        }

        gaugeSelect.innerHTML = gaugeOptions;
        stepperSelect.innerHTML = stepperOptions;
    }

    refreshPinSelections() {
        const pinSelect = document.getElementById('test-pin');
        let options = '<option value="">Select pin...</option>';
        
        this.availablePins.forEach(pin => {
            options += `<option value="${pin}">Pin ${pin}</option>`;
        });
        
        pinSelect.innerHTML = options;
    }

    refreshActivePIDsList() {
        const activeList = document.getElementById('active-pids-list');
        
        if (!this.currentConfig || !this.currentConfig.gauges) {
            activeList.innerHTML = '<p class="no-data">No PIDs selected for monitoring</p>';
            return;
        }

        const allPIDs = new Set();
        
        // Collect all unique PIDs from configured gauges
        for (const [layoutType, layoutGauges] of Object.entries(this.currentConfig.gauges)) {
            if (Array.isArray(layoutGauges)) {
                layoutGauges.forEach(gauge => {
                    if (gauge.pid) {
                        allPIDs.add(gauge.pid);
                    }
                });
            }
        }

        if (allPIDs.size === 0) {
            activeList.innerHTML = '<p class="no-data">No PIDs configured in gauges</p>';
            return;
        }

        let pidHTML = '';
        allPIDs.forEach(pidCode => {
            const pidInfo = this.findPIDInfo(pidCode);
            pidHTML += `
                <div class="pid-item" data-pid="${pidCode}">
                    <div class="pid-info">
                        <div class="pid-name">${pidInfo.name || 'Unknown PID'}</div>
                        <div class="pid-code">${pidCode}</div>
                    </div>
                    <div class="pid-value">--</div>
                </div>
            `;
        });

        activeList.innerHTML = pidHTML;
        this.activePIDs = Array.from(allPIDs);
    }

    findPIDInfo(pidCode) {
        if (!this.pidDatabase || !this.pidDatabase.pids) {
            return { name: pidCode, units: '' };
        }

        for (const category of Object.values(this.pidDatabase.pids)) {
            if (category[pidCode]) {
                return category[pidCode];
            }
        }

        return { name: pidCode, units: '' };
    }

    async refreshSerialPorts() {
        try {
            const ports = await ipcRenderer.invoke('get-serial-ports');
            const portSelect = document.getElementById('serial-ports');
            
            let options = '<option value="">Select a port...</option>';
            ports.forEach(port => {
                options += `<option value="${port.path}">${port.path} (${port.manufacturer || 'Unknown'})</option>`;
            });
            
            portSelect.innerHTML = options;
        } catch (error) {
            console.error('Failed to refresh serial ports:', error);
            this.updateConnectionStatus('Failed to refresh ports', 'error');
        }
    }

    async connectToOBD() {
        const portPath = document.getElementById('serial-ports').value;
        const baudRate = parseInt(document.getElementById('baud-rate').value);
        
        if (!portPath) {
            alert('Please select a serial port');
            return;
        }

        this.updateConnectionStatus('Connecting...', 'connecting');
        
        try {
            const result = await ipcRenderer.invoke('connect-obd', { portPath, baudRate });
            
            if (result.success) {
                this.isOBDConnected = true;
                this.currentPort = portPath;
                this.updateConnectionStatus('Connected', 'connected');
                this.updateConnectionButtons(true);
            } else {
                this.updateConnectionStatus(`Connection failed: ${result.error}`, 'error');
            }
        } catch (error) {
            console.error('Connection error:', error);
            this.updateConnectionStatus(`Connection error: ${error.message}`, 'error');
        }
    }

    async disconnectFromOBD() {
        try {
            this.stopPIDMonitoring();
            
            const result = await ipcRenderer.invoke('disconnect-obd');
            
            this.isOBDConnected = false;
            this.currentPort = null;
            this.updateConnectionStatus('Disconnected', 'disconnected');
            this.updateConnectionButtons(false);
            
        } catch (error) {
            console.error('Disconnection error:', error);
            this.updateConnectionStatus(`Disconnection error: ${error.message}`, 'error');
        }
    }

    async testOBDConnection() {
        if (!this.isOBDConnected) {
            alert('Not connected to OBD-II adapter');
            return;
        }

        try {
            const result = await ipcRenderer.invoke('test-obd-connection');
            
            if (result.success) {
                this.updateConnectionStatus(`Test successful: ${result.data}`, 'connected');
            } else {
                this.updateConnectionStatus(`Test failed: ${result.error}`, 'error');
            }
        } catch (error) {
            console.error('Connection test error:', error);
            this.updateConnectionStatus(`Test error: ${error.message}`, 'error');
        }
    }

    updateConnectionStatus(message, type) {
        const statusIndicator = document.querySelector('.status-indicator');
        const statusText = document.querySelector('.status-text');
        
        if (statusIndicator && statusText) {
            statusIndicator.className = `status-indicator ${type}`;
            statusText.textContent = message;
        }
    }

    updateConnectionButtons(connected) {
        document.getElementById('connect-obd').disabled = connected;
        document.getElementById('disconnect-obd').disabled = !connected;
        document.getElementById('test-obd').disabled = !connected;
        document.getElementById('start-monitoring').disabled = !connected;
    }

    async startPIDMonitoring() {
        if (!this.isOBDConnected) {
            alert('Not connected to OBD-II adapter');
            return;
        }

        if (this.activePIDs.length === 0) {
            alert('No PIDs available for monitoring');
            return;
        }

        this.isMonitoring = true;
        document.getElementById('start-monitoring').disabled = true;
        document.getElementById('stop-monitoring').disabled = false;
        
        this.addLogEntry('Starting PID monitoring...', 'info');
        
        // Start monitoring loop
        this.monitoringInterval = setInterval(async () => {
            await this.monitorPIDs();
        }, 1000); // Monitor every second
    }

    stopPIDMonitoring() {
        if (this.monitoringInterval) {
            clearInterval(this.monitoringInterval);
            this.monitoringInterval = null;
        }
        
        this.isMonitoring = false;
        
        // Also stop recording if active
        if (this.isRecording) {
            this.stopRecording();
        }
        
        document.getElementById('start-monitoring').disabled = !this.isOBDConnected;
        document.getElementById('stop-monitoring').disabled = true;
        
        this.addLogEntry('Stopped PID monitoring', 'info');
    }

    startRecording() {
        if (!this.isMonitoring) {
            this.showNotification('Cannot start recording - monitoring is not active', 'error');
            return;
        }

        if (this.isRecording) {
            this.showNotification('Recording is already active', 'warning');
            return;
        }

        this.isRecording = true;
        this.sessionData.startTime = Date.now();
        this.sessionData.data = [];
        this.resetMinMaxValues();

        // Update UI
        document.getElementById('recording-status').textContent = 'Recording';
        document.getElementById('recording-status').className = 'status-indicator recording';
        document.getElementById('start-recording').disabled = true;
        document.getElementById('stop-recording').disabled = false;

        const startTime = new Date().toLocaleTimeString();
        document.getElementById('session-start-time').textContent = startTime;
        document.getElementById('session-duration').textContent = '00:00:00';
        document.getElementById('session-count').textContent = '0';

        // Start session timer
        this.sessionTimer = setInterval(() => {
            this.updateSessionDuration();
        }, 1000);

        this.addLogEntry('Data recording started', 'info');
        this.showNotification('Data recording started', 'success');
    }

    stopRecording() {
        if (!this.isRecording) return;

        this.isRecording = false;

        // Clear session timer
        if (this.sessionTimer) {
            clearInterval(this.sessionTimer);
            this.sessionTimer = null;
        }

        // Update UI
        document.getElementById('recording-status').textContent = 'Not Recording';
        document.getElementById('recording-status').className = 'status-indicator';
        document.getElementById('start-recording').disabled = false;
        document.getElementById('stop-recording').disabled = true;

        this.addLogEntry(`Data recording stopped - ${this.sessionData.data.length} samples recorded`, 'info');
        this.showNotification(`Recording stopped - ${this.sessionData.data.length} samples saved`, 'success');
    }

    async exportToCSV() {
        if (!this.sessionData.data || this.sessionData.data.length === 0) {
            this.showNotification('No data to export', 'warning');
            return;
        }

        try {
            // Create CSV content
            const headers = ['Timestamp', 'Time_ISO', ...this.activePIDs];
            const csvRows = [headers.join(',')];

            for (const dataPoint of this.sessionData.data) {
                const row = [
                    dataPoint.timestamp,
                    new Date(dataPoint.timestamp).toISOString(),
                    ...this.activePIDs.map(pid => dataPoint.values[pid] || '')
                ];
                csvRows.push(row.join(','));
            }

            const csvContent = csvRows.join('\n');
            const filename = `gaugeforge_data_${new Date().toISOString().replace(/[:.]/g, '-')}.csv`;
            
            // Use Electron's save dialog
            const result = await ipcRenderer.invoke('save-file', {
                defaultPath: filename,
                filters: [
                    { name: 'CSV Files', extensions: ['csv'] },
                    { name: 'All Files', extensions: ['*'] }
                ]
            });

            if (result && !result.canceled) {
                await ipcRenderer.invoke('write-file', result.filePath, csvContent);
                this.showNotification(`Data exported to ${result.filePath}`, 'success');
                this.addLogEntry(`Exported ${this.sessionData.data.length} data points to ${result.filePath}`, 'info');
            }
        } catch (error) {
            this.showNotification(`Export failed: ${error.message}`, 'error');
            this.addLogEntry(`Export error: ${error.message}`, 'error');
        }
    }

    resetMinMaxValues() {
        for (const pid of this.activePIDs) {
            this.minMaxValues[pid] = {
                min: { value: null, timestamp: null },
                max: { value: null, timestamp: null }
            };
        }
        this.updateMinMaxDisplay();
        this.addLogEntry('Min/Max values reset', 'info');
    }

    updateSessionDuration() {
        if (!this.isRecording || !this.sessionData.startTime) return;

        const duration = Date.now() - this.sessionData.startTime;
        const hours = Math.floor(duration / 3600000);
        const minutes = Math.floor((duration % 3600000) / 60000);
        const seconds = Math.floor((duration % 60000) / 1000);

        const timeString = `${hours.toString().padStart(2, '0')}:${minutes.toString().padStart(2, '0')}:${seconds.toString().padStart(2, '0')}`;
        document.getElementById('session-duration').textContent = timeString;
    }

    updateMinMaxDisplay() {
        const container = document.getElementById('minmax-values');
        if (!container) return;

        container.innerHTML = '';

        for (const pid of this.activePIDs) {
            const minMax = this.minMaxValues[pid];
            if (!minMax || (minMax.min.value === null && minMax.max.value === null)) continue;

            const pidDiv = document.createElement('div');
            pidDiv.className = 'minmax-pid';
            pidDiv.innerHTML = `
                <div class="minmax-header">${pid}</div>
                <div class="minmax-values">
                    <span class="minmax-min">Min: ${minMax.min.value !== null ? minMax.min.value : 'N/A'}</span>
                    <span class="minmax-max">Max: ${minMax.max.value !== null ? minMax.max.value : 'N/A'}</span>
                </div>
            `;
            container.appendChild(pidDiv);
        }
    }

    async monitorPIDs() {
        const timestamp = Date.now();
        const sessionData = {};
        
        for (const pidCode of this.activePIDs) {
            try {
                const result = await ipcRenderer.invoke('read-pid', pidCode);
                
                if (result.success) {
                    this.updatePIDValue(pidCode, result.value, result.units);
                    sessionData[pidCode] = result.value;
                    
                    // Track min/max values
                    this.updateMinMaxValue(pidCode, result.value, timestamp);
                    
                    this.addLogEntry(`${pidCode}: ${result.value} ${result.units || ''}`, 'data');
                } else {
                    this.addLogEntry(`${pidCode}: Error - ${result.error}`, 'error');
                }
            } catch (error) {
                this.addLogEntry(`${pidCode}: Exception - ${error.message}`, 'error');
            }
        }
        
        // Record data if recording is active
        if (this.isRecording) {
            this.sessionData.data.push({
                timestamp: timestamp,
                values: sessionData
            });
            
            // Update session count
            document.getElementById('session-count').textContent = this.sessionData.data.length.toString();
        }
    }

    updateMinMaxValue(pidCode, value, timestamp) {
        if (!this.minMaxValues[pidCode]) {
            this.minMaxValues[pidCode] = {
                min: { value: null, timestamp: null },
                max: { value: null, timestamp: null }
            };
        }

        const numValue = parseFloat(value);
        if (isNaN(numValue)) return;

        const pidMinMax = this.minMaxValues[pidCode];
        
        // Update minimum
        if (pidMinMax.min.value === null || numValue < pidMinMax.min.value) {
            pidMinMax.min.value = numValue;
            pidMinMax.min.timestamp = timestamp;
        }
        
        // Update maximum
        if (pidMinMax.max.value === null || numValue > pidMinMax.max.value) {
            pidMinMax.max.value = numValue;
            pidMinMax.max.timestamp = timestamp;
        }
        
        // Update display if needed (throttled to avoid excessive updates)
        if (!this.minMaxUpdatePending) {
            this.minMaxUpdatePending = true;
            setTimeout(() => {
                this.updateMinMaxDisplay();
                this.minMaxUpdatePending = false;
            }, 1000);
        }
    }

    updatePIDValue(pidCode, value, units) {
        const pidItem = document.querySelector(`[data-pid="${pidCode}"] .pid-value`);
        if (pidItem) {
            pidItem.textContent = `${value} ${units || ''}`;
        }
    }

    addLogEntry(message, type = 'info') {
        const logContainer = document.getElementById('data-stream-log');
        const timestamp = new Date().toLocaleTimeString();
        
        const logEntry = document.createElement('div');
        logEntry.className = `log-entry ${type}`;
        logEntry.innerHTML = `<span class="timestamp">[${timestamp}]</span> ${message}`;
        
        logContainer.appendChild(logEntry);
        logContainer.scrollTop = logContainer.scrollHeight;
        
        // Keep only last 100 entries
        const entries = logContainer.querySelectorAll('.log-entry');
        if (entries.length > 100) {
            entries[0].remove();
        }
    }

    clearDataLog() {
        const logContainer = document.getElementById('data-stream-log');
        logContainer.innerHTML = '<p class="no-data">Connect to OBD-II and start monitoring to see live data</p>';
    }

    updateGaugePreview() {
        const gaugeId = document.getElementById('sim-gauge').value;
        const gaugeInfo = document.querySelector('.gauge-info');
        
        if (!gaugeId) {
            gaugeInfo.innerHTML = `
                <div class="gauge-name">No Gauge Selected</div>
                <div class="gauge-value">--</div>
                <div class="gauge-units">--</div>
            `;
            return;
        }

        const gauge = this.getGaugeById(gaugeId);
        if (gauge) {
            const pidInfo = this.findPIDInfo(gauge.pid);
            
            gaugeInfo.innerHTML = `
                <div class="gauge-name">${gauge.name || 'Unnamed Gauge'}</div>
                <div class="gauge-value">0</div>
                <div class="gauge-units">${pidInfo.units || '--'}</div>
            `;
        }
    }

    getGaugeById(gaugeId) {
        if (!this.currentConfig || !this.currentConfig.gauges) return null;
        
        const [layoutType, indexStr] = gaugeId.split('-');
        const index = parseInt(indexStr);
        
        const layoutGauges = this.currentConfig.gauges[layoutType];
        if (Array.isArray(layoutGauges) && layoutGauges[index]) {
            return layoutGauges[index];
        }
        
        return null;
    }

    async sendTestValue() {
        const gaugeId = document.getElementById('sim-gauge').value;
        const testValue = parseFloat(document.getElementById('sim-value').value);
        
        if (!gaugeId) {
            alert('Please select a gauge');
            return;
        }
        
        if (isNaN(testValue)) {
            alert('Please enter a valid test value');
            return;
        }

        try {
            const result = await ipcRenderer.invoke('send-test-value', { gaugeId, value: testValue });
            
            if (result.success) {
                this.animateGaugeNeedle(testValue);
                this.addHardwareLogEntry(`Sent test value ${testValue} to gauge ${gaugeId}`);
            } else {
                alert(`Failed to send test value: ${result.error}`);
            }
        } catch (error) {
            console.error('Test value error:', error);
            alert(`Error sending test value: ${error.message}`);
        }
    }

    async runSweepTest() {
        const gaugeId = document.getElementById('sim-gauge').value;
        
        if (!gaugeId) {
            alert('Please select a gauge');
            return;
        }

        try {
            this.addHardwareLogEntry(`Starting sweep test for gauge ${gaugeId}`);
            const result = await ipcRenderer.invoke('run-sweep-test', { gaugeId });
            
            if (result.success) {
                this.addHardwareLogEntry('Sweep test completed successfully');
            } else {
                alert(`Sweep test failed: ${result.error}`);
            }
        } catch (error) {
            console.error('Sweep test error:', error);
            alert(`Error running sweep test: ${error.message}`);
        }
    }

    async runCalibration() {
        const gaugeId = document.getElementById('sim-gauge').value;
        
        if (!gaugeId) {
            alert('Please select a gauge');
            return;
        }

        const confirmed = confirm('This will calibrate the selected gauge by moving it to zero position and full scale. Continue?');
        if (!confirmed) return;

        try {
            this.addHardwareLogEntry(`Starting calibration for gauge ${gaugeId}`);
            const result = await ipcRenderer.invoke('run-calibration', { gaugeId });
            
            if (result.success) {
                this.addHardwareLogEntry('Calibration completed successfully');
            } else {
                alert(`Calibration failed: ${result.error}`);
            }
        } catch (error) {
            console.error('Calibration error:', error);
            alert(`Error running calibration: ${error.message}`);
        }
    }

    animateGaugeNeedle(value) {
        const needle = document.getElementById('gauge-needle');
        const gaugeValue = document.querySelector('.gauge-value');
        
        // Simple animation: rotate needle based on value (0-100 scale for demo)
        const angle = (value / 100) * 180 - 90; // -90 to +90 degrees
        needle.style.transform = `rotate(${angle}deg)`;
        needle.style.transformOrigin = '100px 100px';
        
        gaugeValue.textContent = value.toFixed(1);
    }

    async testStepperMove() {
        const stepperGauge = document.getElementById('test-stepper').value;
        const steps = parseInt(document.getElementById('stepper-steps').value);
        
        if (!stepperGauge) {
            alert('Please select a stepper motor');
            return;
        }

        try {
            const result = await ipcRenderer.invoke('test-stepper-move', { gaugeId: stepperGauge, steps });
            
            if (result.success) {
                this.addHardwareLogEntry(`Moved stepper ${stepperGauge} by ${steps} steps`);
            } else {
                alert(`Stepper move failed: ${result.error}`);
            }
        } catch (error) {
            console.error('Stepper move error:', error);
            alert(`Error moving stepper: ${error.message}`);
        }
    }

    async testStepperZero() {
        const stepperGauge = document.getElementById('test-stepper').value;
        
        if (!stepperGauge) {
            alert('Please select a stepper motor');
            return;
        }

        try {
            const result = await ipcRenderer.invoke('test-stepper-zero', { gaugeId: stepperGauge });
            
            if (result.success) {
                this.addHardwareLogEntry(`Zeroed stepper ${stepperGauge}`);
            } else {
                alert(`Stepper zero failed: ${result.error}`);
            }
        } catch (error) {
            console.error('Stepper zero error:', error);
            alert(`Error zeroing stepper: ${error.message}`);
        }
    }

    async testStepperFullSweep() {
        const stepperGauge = document.getElementById('test-stepper').value;
        
        if (!stepperGauge) {
            alert('Please select a stepper motor');
            return;
        }

        try {
            this.addHardwareLogEntry(`Starting full sweep test for stepper ${stepperGauge}`);
            const result = await ipcRenderer.invoke('test-stepper-full-sweep', { gaugeId: stepperGauge });
            
            if (result.success) {
                this.addHardwareLogEntry('Full sweep test completed');
            } else {
                alert(`Full sweep test failed: ${result.error}`);
            }
        } catch (error) {
            console.error('Full sweep error:', error);
            alert(`Error running full sweep: ${error.message}`);
        }
    }

    async testPinOutput(state) {
        const pin = document.getElementById('test-pin').value;
        
        if (!pin) {
            alert('Please select a pin');
            return;
        }

        try {
            const result = await ipcRenderer.invoke('test-pin-output', { pin, state });
            
            if (result.success) {
                this.addHardwareLogEntry(`Set pin ${pin} to ${state}`);
            } else {
                alert(`Pin test failed: ${result.error}`);
            }
        } catch (error) {
            console.error('Pin test error:', error);
            alert(`Error testing pin: ${error.message}`);
        }
    }

    async testPinPWM() {
        const pin = document.getElementById('test-pin').value;
        const pwmValue = parseInt(document.getElementById('pwm-value').value);
        
        if (!pin) {
            alert('Please select a pin');
            return;
        }

        try {
            const result = await ipcRenderer.invoke('test-pin-pwm', { pin, value: pwmValue });
            
            if (result.success) {
                this.addHardwareLogEntry(`Set pin ${pin} PWM to ${pwmValue}`);
            } else {
                alert(`PWM test failed: ${result.error}`);
            }
        } catch (error) {
            console.error('PWM test error:', error);
            alert(`Error testing PWM: ${error.message}`);
        }
    }

    addHardwareLogEntry(message) {
        const logContainer = document.getElementById('hardware-log');
        const timestamp = new Date().toLocaleTimeString();
        
        const logEntry = document.createElement('div');
        logEntry.className = 'log-entry';
        logEntry.innerHTML = `<span class="timestamp">[${timestamp}]</span> ${message}`;
        
        logContainer.appendChild(logEntry);
        logContainer.scrollTop = logContainer.scrollHeight;
        
        // Keep only last 50 entries
        const entries = logContainer.querySelectorAll('.log-entry');
        if (entries.length > 50) {
            entries[0].remove();
        }
    }

    // =============================================
    // END LIVE DATA FUNCTIONALITY
    // =============================================

    updateCurrentFile() {
        const currentFileElement = document.getElementById('current-file-name');
        if (!currentFileElement) {
            return;
        }
        // Debug log to verify this fires after load
        console.log('[updateCurrentFile] currentFilePath =', this.currentFilePath);

        if (this.currentFilePath) {
            // Show the full path (user expectation) but shorten visually if extremely long
            const full = this.currentFilePath;
            const MAX_LEN = 80;
            let display = full;
            if (full.length > MAX_LEN) {
                // Keep start and end portions
                const start = full.slice(0, 30);
                const end = full.slice(-40);
                display = `${start}…${end}`;
            }
            currentFileElement.textContent = display;
            currentFileElement.title = full; // Tooltip always has full path
        } else {
            // Keep wording consistent with initial HTML so change is noticeable only on actual load
            currentFileElement.textContent = 'No file loaded';
            currentFileElement.removeAttribute('title');
        }
    }
}

// Initialize the application
let app; // Global reference for onclick handlers
document.addEventListener('DOMContentLoaded', () => {
    app = new GaugeForgeConfig();
    
    // Global event delegation for control buttons
    document.addEventListener('click', async (e) => {
        // Check if clicked element is a control button
        if (e.target.classList.contains('control-btn')) {
            e.preventDefault();
            e.stopPropagation();
            e.stopImmediatePropagation();
            
            const action = e.target.dataset.action;
            const gaugeId = e.target.dataset.gaugeId;
            
            if (action === 'edit') {
                app.showConfigModal(gaugeId);
            } else if (action === 'delete') {
                if (confirm('Delete this gauge?')) {
                    try {
                        await app.deleteGaugeCluster(gaugeId);
                    } catch (error) {
                        console.error('Error in deleteGaugeCluster:', error);
                    }
                }
            }
        }
    });
});