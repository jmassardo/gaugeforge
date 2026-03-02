// Prevent multiple script execution using IIFE wrapper
(function() {
    'use strict';
    
    // Prevent multiple script execution
    if (window.gaugeForgeScriptLoaded) {
        console.warn('⚠️  Script already loaded, preventing duplicate execution');
        return;
    }
    window.gaugeForgeScriptLoaded = true;
    console.log('🚀 Loading GaugeForge renderer script...');

    // Use the secure API provided by the preload script
    // Access the secure API exposed by the preload script
    console.log('🔍 Debug: window.gaugeForgeAPI available?', !!window.gaugeForgeAPI);
    console.log('🔍 Debug: window object keys:', Object.keys(window));

    // Get reference to the API (don't try to modify the read-only property)
    var gaugeForgeAPI = window.gaugeForgeAPI;

    // Check if API is available and provide fallback
    if (!gaugeForgeAPI) {
        console.error('❌ GaugeForge API not available! This will cause functionality to fail.');
        console.error('This usually means the preload script failed to load or expose the API.');
        console.error('🔍 Debug: Available window properties:', Object.keys(window).filter(key => key.includes('gauge') || key.includes('API')));
        
        // Create a mock API to prevent immediate crashes (as local variable)
        gaugeForgeAPI = {
            system: { ready: () => Promise.resolve() },
            config: {
                loadPIDs: () => Promise.reject(new Error('API not available')),
                reloadCurrent: () => Promise.reject(new Error('API not available')),
                open: () => Promise.reject(new Error('API not available'))
            },
            on: {
                configLoaded: () => () => {},
                error: () => () => {}
            }
        };
    } else {
        console.log('✅ GaugeForge API is available!');
    }

// Load required modules through secure API or global references
// For development purposes, we'll include them directly
let PinMappingVisualizer;
try {
    // Use secure API if available, otherwise check for global reference
    if (window.gaugeForgeAPI?.modules?.getPinMappingVisualizer) {
        PinMappingVisualizer = window.gaugeForgeAPI.modules.getPinMappingVisualizer();
    } else if (window.PinMappingVisualizer) {
        PinMappingVisualizer = window.PinMappingVisualizer;
    }
} catch (error) {
    console.warn('⚠️  Pin Mapping Visualizer not available:', error);
}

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
        
        // Auto-save settings
        this.autoSaveEnabled = true;
        this.autoSaveDelay = 2000; // 2 seconds delay after last change
        this.autoSaveTimeout = null;
        
        // Extended pin list for Arduino Mega support
        this.availablePins = [
            2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12, 13, 14, 15, 16, 17, 18, 19, 20, 21, 22, 23, 24, 25, 26, 27, 28, 29, 30, 31,
            32, 33, 34, 35, 36, 37, 38, 39, 40, 41, 42, 43, 44, 45, 46, 47, 48, 49, 50, 51, 52, 53,
            'A0', 'A1', 'A2', 'A3', 'A4', 'A5', 'A6', 'A7', 'A8', 'A9', 'A10', 'A11', 'A12', 'A13', 'A14', 'A15'
        ];
        this.pidDatabase = null;
        this.calculatedPids = []; // Store calculated PIDs
        
        // Initialize pin mapping visualizer
        this.pinVisualizer = null;
        
        this.init();
    }

    async init() {
        // Signal to main process that renderer is starting
        await gaugeForgeAPI.system.ready();
        
        this.setupNavigation();
        this.setupEventListeners();
        this.setupLiveDataFeatures(); // Add Live Data initialization
        this.setupPinMappingVisualizer(); // Initialize pin mapping visualizer
        this.setupUndoRedoSystem(); // Initialize undo/redo system
        this.setupTemplateManager(); // Initialize configuration templates
        this.setupPerformanceMonitor(); // Initialize performance monitoring dashboard
        this.setupDiagnosticSystem(); // Initialize vehicle diagnostics
        this.setupHardwareTestingSystem(); // Initialize hardware testing interface
        this.setupGaugeSimulationSystem(); // Initialize real-time gauge simulation
        this.setupAlertSystem(); // Initialize advanced alert system
        
        // Load PID database first
        await this.loadPidDatabase();
        this.setupPidManagement();
        
        // Then request initial configuration load
        await this.loadInitialConfiguration();
        
        // Initialize file name display
        this.updateCurrentFile();
    }

    /**
     * Load initial configuration from main process
     */
    async loadInitialConfiguration() {
        try {
            console.log('Requesting initial configuration load...');
            await gaugeForgeAPI.config.reloadCurrent();
        } catch (error) {
            console.error('Failed to load initial configuration:', error);
            this.updateStatus('Failed to load initial configuration', 'error');
        }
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
        
        // Trigger auto-save with debounce
        this.triggerAutoSave();
    }

    markChangesSaved() {
        this.hasUnsavedChanges = false;
        this.updateSaveStatus();
        
        // Clear any pending auto-save
        if (this.autoSaveTimeout) {
            clearTimeout(this.autoSaveTimeout);
            this.autoSaveTimeout = null;
        }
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

    /**
     * Trigger auto-save with debounced delay
     */
    triggerAutoSave() {
        if (!this.autoSaveEnabled || !this.currentFilePath) {
            return;
        }

        // Clear any existing auto-save timer
        if (this.autoSaveTimeout) {
            clearTimeout(this.autoSaveTimeout);
        }

        // Set new auto-save timer
        this.autoSaveTimeout = setTimeout(async () => {
            try {
                await this.performAutoSave();
            } catch (error) {
                console.error('Auto-save failed:', error);
                this.updateStatus('Auto-save failed: ' + error.message, 'error');
            }
        }, this.autoSaveDelay);
    }

    /**
     * Perform the actual auto-save operation
     */
    async performAutoSave() {
        if (!this.hasUnsavedChanges || !this.currentFilePath) {
            return;
        }

        try {
            const result = await gaugeForgeAPI.config.save(this.currentConfig);
            
            if (result.success) {
                this.markChangesSaved();
                this.updateStatus('Auto-saved successfully', 'success');
            } else {
                console.error('Auto-save failed:', result.error);
                this.updateStatus('Auto-save failed: ' + result.error, 'error');
            }
        } catch (error) {
            console.error('Auto-save error:', error);
            this.updateStatus('Auto-save error: ' + error.message, 'error');
        }
    }

    /**
     * Enable or disable auto-save
     */
    setAutoSaveEnabled(enabled) {
        this.autoSaveEnabled = enabled;
        
        if (!enabled && this.autoSaveTimeout) {
            clearTimeout(this.autoSaveTimeout);
            this.autoSaveTimeout = null;
        }

        this.updateStatus(`Auto-save ${enabled ? 'enabled' : 'disabled'}`, 'info');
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

        // Configuration event listeners using secure API
        if (gaugeForgeAPI && gaugeForgeAPI.on) {
            // Listen for configuration loaded events
            gaugeForgeAPI.on.configLoaded((data) => {
                this.loadConfiguration(data.config, data.filePath, data.isExample);
            });

            // Listen for save requests
            gaugeForgeAPI.on.configSaved((data) => {
                if (data.success) {
                    this.markChangesSaved();
                    this.updateStatus('Configuration saved successfully', 'ok');
                } else {
                    this.updateStatus(`Save failed: ${data.error}`, 'error');
                }
            });

            // Listen for errors
            gaugeForgeAPI.on.error((error) => {
                this.updateStatus(`Error: ${error.message}`, 'error');
            });
        } else {
            console.warn('GaugeForge API not available - event listeners not set up');
        }
        
        // Calculated PID event listeners (using secure API)
        if (gaugeForgeAPI && gaugeForgeAPI.on) {
            // Note: These event listeners may need to be implemented in the preload script
            console.warn('⚠️  Calculated PID IPC events need to be implemented in secure API');
            
            // Temporary placeholder - these should be implemented in preload.js
            /*
            gaugeForgeAPI.on.calculatedPidAdded?.((details) => {
                console.log('Calculated PID added:', details);
                this.loadCalculatedPids().then(() => {
                    this.populatePidDropdowns();
                    this.renderCalculatedPidsSection();
                });
            });
            
            gaugeForgeAPI.on.calculatedPidRemoved?.((details) => {
                console.log('Calculated PID removed:', details);
                this.loadCalculatedPids().then(() => {
                    this.populatePidDropdowns();
                    this.renderCalculatedPidsSection();
                });
            });
            
            gaugeForgeAPI.on.calculatedPidUpdated?.((details) => {
                console.log('Calculated PID updated:', details);
                this.loadCalculatedPids().then(() => {
                    this.populatePidDropdowns();
                    this.renderCalculatedPidsSection();
                });
            });
            */
        }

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
            gaugeForgeAPI.config.open();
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

        // Auto-save toggle button
        document.getElementById('auto-save-toggle-btn').addEventListener('click', () => {
            this.autoSaveEnabled = !this.autoSaveEnabled;
            const button = document.getElementById('auto-save-toggle-btn');
            
            if (this.autoSaveEnabled) {
                button.classList.add('active');
                button.title = 'Toggle Auto-save (Currently Enabled)';
                button.textContent = '🔄 Auto-save';
            } else {
                button.classList.remove('active');
                button.title = 'Toggle Auto-save (Currently Disabled)';
                button.textContent = '❌ Auto-save';
                
                // Clear any pending auto-save
                if (this.autoSaveTimeout) {
                    clearTimeout(this.autoSaveTimeout);
                    this.autoSaveTimeout = null;
                }
            }
            
            this.updateStatus(`Auto-save ${this.autoSaveEnabled ? 'enabled' : 'disabled'}`, 'info');
        });

        // Alert System Event Listeners
        this.setupAlertSystemEventListeners();
    }

    /**
     * Set up event listeners for the Advanced Alert System
     */
    setupAlertSystemEventListeners() {
        console.log('🚨 Setting up Alert System Event Listeners...');

        // Create PID Alert Modal Event Listeners
        const createPidAlertBtn = document.getElementById('create-pid-alert-btn');
        if (createPidAlertBtn) {
            createPidAlertBtn.addEventListener('click', () => {
                this.showCreatePidAlertModal();
            });
        }

        const createSystemAlertBtn = document.getElementById('create-system-alert-btn');
        if (createSystemAlertBtn) {
            createSystemAlertBtn.addEventListener('click', () => {
                this.showCreateSystemAlertModal();
            });
        }

        const alertSettingsBtn = document.getElementById('alert-settings-btn');
        if (alertSettingsBtn) {
            alertSettingsBtn.addEventListener('click', () => {
                this.showAlertSettingsModal();
            });
        }

        // Modal Close Event Listeners
        const pidAlertCloseBtn = document.getElementById('close-pid-alert-modal');
        if (pidAlertCloseBtn) {
            pidAlertCloseBtn.addEventListener('click', () => {
                this.hideModal('create-pid-alert-modal');
            });
        }

        const systemAlertCloseBtn = document.getElementById('close-system-alert-modal');
        if (systemAlertCloseBtn) {
            systemAlertCloseBtn.addEventListener('click', () => {
                this.hideModal('create-system-alert-modal');
            });
        }

        const alertSettingsCloseBtn = document.getElementById('close-alert-settings-modal');
        if (alertSettingsCloseBtn) {
            alertSettingsCloseBtn.addEventListener('click', () => {
                this.hideModal('alert-settings-modal');
            });
        }

        // Save Button Event Listeners
        const savePidAlertBtn = document.getElementById('save-pid-alert-btn');
        if (savePidAlertBtn) {
            savePidAlertBtn.addEventListener('click', () => {
                this.createPidAlert();
            });
        }

        const saveSystemAlertBtn = document.getElementById('save-system-alert-btn');
        if (saveSystemAlertBtn) {
            saveSystemAlertBtn.addEventListener('click', () => {
                this.createSystemAlert();
            });
        }

        const saveAlertSettingsBtn = document.getElementById('save-alert-settings-btn');
        if (saveAlertSettingsBtn) {
            saveAlertSettingsBtn.addEventListener('click', () => {
                this.saveAlertSettings();
            });
        }

        // Cancel Button Event Listeners
        const cancelPidAlertBtn = document.getElementById('cancel-pid-alert-btn');
        if (cancelPidAlertBtn) {
            cancelPidAlertBtn.addEventListener('click', () => {
                this.hideModal('create-pid-alert-modal');
            });
        }

        const cancelSystemAlertBtn = document.getElementById('cancel-system-alert-btn');
        if (cancelSystemAlertBtn) {
            cancelSystemAlertBtn.addEventListener('click', () => {
                this.hideModal('create-system-alert-modal');
            });
        }

        const cancelAlertSettingsBtn = document.getElementById('cancel-alert-settings-btn');
        if (cancelAlertSettingsBtn) {
            cancelAlertSettingsBtn.addEventListener('click', () => {
                this.hideModal('alert-settings-modal');
            });
        }

        // Alert tab navigation
        document.addEventListener('click', (e) => {
            if (e.target.classList.contains('alert-tab-btn')) {
                const tabId = e.target.dataset.tab;
                this.switchAlertTab(tabId);
            }
        });

        // Alert action buttons (acknowledge, resolve, etc.)
        document.addEventListener('click', (e) => {
            if (e.target.classList.contains('acknowledge-alert-btn')) {
                const alertId = e.target.dataset.alertId;
                this.acknowledgeAlert(alertId);
            } else if (e.target.classList.contains('resolve-alert-btn')) {
                const alertId = e.target.dataset.alertId;
                this.resolveAlert(alertId);
            } else if (e.target.classList.contains('delete-alert-rule-btn')) {
                const ruleId = e.target.dataset.ruleId;
                this.deleteAlertRule(ruleId);
            }
        });

        // Modal overlay click to close
        document.addEventListener('click', (e) => {
            if (e.target.classList.contains('modal')) {
                this.hideModal(e.target.id);
            }
        });

        // Escape key to close modals
        document.addEventListener('keydown', (e) => {
            if (e.key === 'Escape') {
                const openModal = document.querySelector('.modal[style*="display: block"]');
                if (openModal) {
                    this.hideModal(openModal.id);
                }
            }
        });

        // Initialize alert system refresh
        this.refreshAlertSystem();
        
        // Set up periodic alert system updates
        setInterval(() => {
            this.refreshAlertSystem();
        }, 5000); // Update every 5 seconds

        console.log('✅ Alert System Event Listeners setup complete');
    }

    /**
     * Sets up the pin mapping visualizer
     * Initializes visual pin mapping for Arduino boards with real-time assignment tracking
     */
    setupPinMappingVisualizer() {
        console.log('🔌 Setting up Pin Mapping Visualizer...');
        
        if (!PinMappingVisualizer) {
            console.warn('⚠️  PinMappingVisualizer class not available');
            return;
        }

        try {
            // Initialize the pin visualizer
            this.pinVisualizer = new PinMappingVisualizer();

            // Set up event listeners for pin mapping events
            document.addEventListener('pinMapping:pinSelected', (event) => {
                console.log('📍 Pin selected:', event.detail);
                this.handlePinSelection(event.detail);
            });

            document.addEventListener('pinMapping:pinAssignmentRequested', (event) => {
                console.log('📍 Pin assignment requested:', event.detail);
                this.showPinAssignmentModal(event.detail);
            });

            document.addEventListener('pinMapping:pinAssigned', (event) => {
                console.log('📍 Pin assigned:', event.detail);
                this.updateConfigurationFromPinAssignment(event.detail);
            });

            document.addEventListener('pinMapping:pinUnassigned', (event) => {
                console.log('📍 Pin unassigned:', event.detail);
                this.updateConfigurationFromPinUnassignment(event.detail);
            });

            // Add pin mapping visualization to the UI
            this.addPinMappingToInterface();

            console.log('✅ Pin Mapping Visualizer setup complete');
        } catch (error) {
            console.error('❌ Failed to setup Pin Mapping Visualizer:', error);
        }
    }

    /**
     * Adds pin mapping visualization to the configuration interface
     */
    addPinMappingToInterface() {
        // Find or create a container for pin mapping
        let pinMappingSection = document.getElementById('pin-mapping-section');
        
        if (!pinMappingSection) {
            // Create pin mapping section
            pinMappingSection = document.createElement('div');
            pinMappingSection.id = 'pin-mapping-section';
            pinMappingSection.className = 'config-section';
            pinMappingSection.innerHTML = `
                <h2>📍 Pin Mapping Visualization</h2>
                <div class="section-content">
                    <div class="pin-mapping-controls">
                        <label for="board-selector">Arduino Board:</label>
                        <select id="board-selector" class="form-select">
                            <option value="arduino-mega">Arduino Mega 2560</option>
                            <option value="arduino-nano">Arduino Nano</option>
                            <option value="esp32">ESP32 DevKit</option>
                            <option value="stm32">STM32 Blue Pill</option>
                        </select>
                        <button id="refresh-pin-mapping" class="btn btn-secondary">🔄 Refresh</button>
                        <button id="auto-assign-pins" class="btn btn-primary">✨ Auto Assign</button>
                    </div>
                    <div id="pin-mapping-container" class="pin-mapping-container">
                        <!-- Pin mapping visualization will be inserted here -->
                    </div>
                    <div class="pin-mapping-info">
                        <p class="text-muted">Click on pins to assign them to gauges. Visual indicators show pin status and conflicts.</p>
                    </div>
                </div>
            `;

            // Insert after hardware configuration section
            const hardwareSection = document.querySelector('.config-section');
            if (hardwareSection) {
                hardwareSection.parentNode.insertBefore(pinMappingSection, hardwareSection.nextSibling);
            } else {
                // Fallback: append to main content
                document.querySelector('.config-content, #config, main')?.appendChild(pinMappingSection);
            }
        }

        // Set up pin mapping controls
        this.setupPinMappingControls();
        
        // Create initial board visualization
        this.updatePinMappingVisualization();
    }

    /**
     * Sets up control handlers for pin mapping
     */
    setupPinMappingControls() {
        const boardSelector = document.getElementById('board-selector');
        const refreshButton = document.getElementById('refresh-pin-mapping');
        const autoAssignButton = document.getElementById('auto-assign-pins');

        if (boardSelector) {
            boardSelector.addEventListener('change', () => {
                this.updatePinMappingVisualization();
            });
        }

        if (refreshButton) {
            refreshButton.addEventListener('click', () => {
                this.updatePinMappingVisualization();
                this.updateStatus('Pin mapping visualization refreshed', 'ok');
            });
        }

        if (autoAssignButton) {
            autoAssignButton.addEventListener('click', () => {
                this.autoAssignPins();
            });
        }
    }

    /**
     * Updates the pin mapping visualization based on current configuration
     */
    updatePinMappingVisualization() {
        if (!this.pinVisualizer) return;

        const boardSelector = document.getElementById('board-selector');
        const container = document.getElementById('pin-mapping-container');
        
        if (!boardSelector || !container) return;

        const selectedBoard = boardSelector.value;
        
        // Clear existing visualization
        container.innerHTML = '';

        // Create new board visualization
        const boardVisual = this.pinVisualizer.createBoardVisualization(selectedBoard, {
            interactive: true,
            showLabels: true,
            scale: 1
        });

        container.appendChild(boardVisual);

        // Update pin assignments if configuration is loaded
        if (this.currentConfig && this.currentConfig.gauges) {
            this.updatePinMappingFromConfiguration();
        }
    }

    /**
     * Updates pin mapping from current configuration
     */
    updatePinMappingFromConfiguration() {
        if (!this.pinVisualizer || !this.currentConfig) return;

        const assignments = {};
        const conflicts = [];

        // Extract pin assignments from current configuration
        Object.entries(this.currentConfig.gauges || {}).forEach(([gaugeId, gauge]) => {
            if (gauge.pins) {
                assignments[gaugeId] = Object.values(gauge.pins);
            }
        });

        // Detect conflicts
        const detectedConflicts = this.pinVisualizer.detectConflicts(assignments);
        detectedConflicts.forEach(conflict => {
            conflicts.push(conflict.pin);
        });

        // Update visualization
        const boardSelector = document.getElementById('board-selector');
        if (boardSelector) {
            this.pinVisualizer.updatePinAssignments(boardSelector.value, assignments, conflicts);
        }
    }

    /**
     * Handles pin selection events
     */
    handlePinSelection(detail) {
        const { pin, platform, element } = detail;
        
        // Update UI to show selected pin information
        this.updateStatus(`Pin ${pin} selected on ${platform}`, 'info');
        
        // You could also update form fields or show additional pin information here
    }

    /**
     * Shows pin assignment modal
     */
    showPinAssignmentModal(detail) {
        const { pin, currentState } = detail;
        
        // Create a simple assignment dialog
        const gaugeOptions = Object.keys(this.currentConfig?.gauges || {})
            .map(gaugeId => `<option value="${gaugeId}">${this.currentConfig.gauges[gaugeId].name || gaugeId}</option>`)
            .join('');
            
        const pinFunctions = ['a1', 'a2', 'b1', 'b2']
            .map(func => `<option value="${func}">${func.toUpperCase()}</option>`)
            .join('');

        const modalHtml = `
            <div class="modal-overlay" id="pin-assignment-modal">
                <div class="modal-content">
                    <h3>Assign Pin ${pin}</h3>
                    <form id="pin-assignment-form">
                        <div class="form-group">
                            <label for="assign-gauge">Gauge:</label>
                            <select id="assign-gauge" required>${gaugeOptions}</select>
                        </div>
                        <div class="form-group">
                            <label for="assign-function">Pin Function:</label>
                            <select id="assign-function" required>${pinFunctions}</select>
                        </div>
                        <div class="form-actions">
                            <button type="submit" class="btn btn-primary">Assign Pin</button>
                            <button type="button" class="btn btn-secondary" id="cancel-assignment">Cancel</button>
                        </div>
                    </form>
                </div>
            </div>
        `;

        // Add modal to page
        document.body.insertAdjacentHTML('beforeend', modalHtml);
        const modal = document.getElementById('pin-assignment-modal');

        // Handle form submission
        document.getElementById('pin-assignment-form').addEventListener('submit', (e) => {
            e.preventDefault();
            const gaugeId = document.getElementById('assign-gauge').value;
            const pinFunction = document.getElementById('assign-function').value;
            
            this.assignPinToGauge(pin, gaugeId, pinFunction);
            modal.remove();
        });

        // Handle cancel
        document.getElementById('cancel-assignment').addEventListener('click', () => {
            modal.remove();
        });

        // Handle background click
        modal.addEventListener('click', (e) => {
            if (e.target === modal) {
                modal.remove();
            }
        });
    }

    /**
     * Assigns a pin to a gauge in the configuration
     */
    assignPinToGauge(pin, gaugeId, pinFunction) {
        if (!this.currentConfig || !this.currentConfig.gauges) return;

        const gauge = this.currentConfig.gauges[gaugeId];
        if (!gauge) {
            this.updateStatus(`Gauge ${gaugeId} not found`, 'error');
            return;
        }

        // Initialize pins object if it doesn't exist
        if (!gauge.pins) {
            gauge.pins = {};
        }

        // Assign the pin
        gauge.pins[pinFunction] = pin;

        // Update the visualizer
        if (this.pinVisualizer) {
            this.pinVisualizer.assignPin(pin, gaugeId, pinFunction);
        }

        // Mark as changed and update UI
        this.markConfigurationChanged();
        this.updateStatus(`Pin ${pin} assigned to ${gauge.name} (${pinFunction.toUpperCase()})`, 'ok');
        
        // Refresh the configuration form
        this.populateForm();
    }

    /**
     * Auto-assigns pins based on current gauge configuration
     */
    autoAssignPins() {
        if (!this.currentConfig || !this.currentConfig.gauges) {
            this.updateStatus('No configuration loaded for auto-assignment', 'error');
            return;
        }

        const gauges = Object.entries(this.currentConfig.gauges);
        const pinFunctions = ['a1', 'a2', 'b1', 'b2'];
        let nextPin = 2; // Start from pin 2 (avoiding 0,1 for Serial)
        let assignedCount = 0;

        gauges.forEach(([gaugeId, gauge]) => {
            if (!gauge.enabled) return;

            // Initialize pins object
            gauge.pins = {};

            // Assign pins for this gauge
            pinFunctions.forEach(pinFunc => {
                // Skip reserved pins (0, 1 for Serial)
                while ([0, 1].includes(nextPin)) {
                    nextPin++;
                }

                gauge.pins[pinFunc] = nextPin;
                nextPin++;
                assignedCount++;
            });
        });

        // Update visualization
        this.updatePinMappingFromConfiguration();
        
        // Mark configuration as changed
        this.markConfigurationChanged();
        this.populateForm();
        
        this.updateStatus(`Auto-assigned ${assignedCount} pins to ${gauges.length} gauges`, 'ok');
    }

    /**
     * Updates configuration from pin assignment
     */
    updateConfigurationFromPinAssignment(detail) {
        const { pin, gaugeId, pinFunction } = detail;
        this.assignPinToGauge(pin, gaugeId, pinFunction);
    }

    /**
     * Updates configuration from pin unassignment
     */
    updateConfigurationFromPinUnassignment(detail) {
        const { pin, previousState } = detail;
        
        if (!previousState || !this.currentConfig) return;

        // Find and remove the pin assignment
        Object.entries(this.currentConfig.gauges || {}).forEach(([gaugeId, gauge]) => {
            if (gauge.pins) {
                Object.entries(gauge.pins).forEach(([pinFunc, assignedPin]) => {
                    if (assignedPin === pin) {
                        delete gauge.pins[pinFunc];
                    }
                });
            }
        });

        // Mark as changed and update UI
        this.markConfigurationChanged();
        this.populateForm();
        this.updatePinMappingFromConfiguration();
        
        this.updateStatus(`Pin ${pin} unassigned`, 'info');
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

    /**
     * Initialize the Undo/Redo system with configuration change tracking
     */
    setupUndoRedoSystem() {
        try {
            // Initialize the undo/redo manager
            window.undoRedoManager = new UndoRedoManager({
                maxHistorySize: 100
            });

            // Add change listener to update UI state
            window.undoRedoManager.addChangeListener((event) => {
                this.handleUndoRedoStateChange(event);
            });

            // Mark current state as saved initially
            window.undoRedoManager.markSaved();

            console.log('Undo/Redo system initialized successfully');
            this.updateStatus('Undo/Redo system ready', 'info');
        } catch (error) {
            console.error('Failed to initialize undo/redo system:', error);
            this.updateStatus('Undo/Redo system initialization failed', 'warning');
        }
    }

    /**
     * Handle undo/redo state changes and update UI
     * @param {object} event - The state change event
     */
    handleUndoRedoStateChange(event) {
        const { event: eventType, data, state } = event;

        try {
            // Update UI elements based on undo/redo state
            this.updateUndoRedoButtons(state);

            // Update dirty state in main app
            if (eventType === 'dirtyStateChanged') {
                this.hasUnsavedChanges = data;
                this.updateSaveStatus();
            }

            // Show feedback for undo/redo operations
            if (eventType === 'undo' && data) {
                this.updateStatus(`Undone: ${data.description}`, 'ok');
                // Refresh form and dashboard to reflect changes
                this.refreshAfterUndoRedo();
            } else if (eventType === 'redo' && data) {
                this.updateStatus(`Redone: ${data.description}`, 'ok');
                // Refresh form and dashboard to reflect changes
                this.refreshAfterUndoRedo();
            } else if (eventType === 'execute' && data) {
                // Optional: Show feedback for executed commands
                console.log(`Command executed: ${data.description}`);
            }

            // Handle errors
            if (eventType === 'error') {
                console.error('Undo/Redo error:', data.error);
                this.updateStatus('Undo/Redo operation failed', 'error');
            }
        } catch (error) {
            console.error('Error handling undo/redo state change:', error);
        }
    }

    /**
     * Update undo/redo button states
     * @param {object} state - Current undo/redo state
     */
    updateUndoRedoButtons(state) {
        // Update keyboard shortcut manager if it exists
        if (this.keyboardShortcuts) {
            // The shortcuts will automatically check the state when invoked
            // No additional button updates needed as we're handling this through shortcuts
        }

        // Update any undo/redo buttons in the UI if they exist
        const undoButton = document.querySelector('[data-action="undo"]');
        const redoButton = document.querySelector('[data-action="redo"]');

        if (undoButton) {
            undoButton.disabled = !state.canUndo;
            undoButton.title = state.canUndo ? 
                `Undo: ${state.nextUndoCommand}` : 
                'Nothing to undo';
        }

        if (redoButton) {
            redoButton.disabled = !state.canRedo;
            redoButton.title = state.canRedo ? 
                `Redo: ${state.nextRedoCommand}` : 
                'Nothing to redo';
        }
    }

    /**
     * Refresh UI after undo/redo operations
     */
    refreshAfterUndoRedo() {
        try {
            // Refresh the form with current configuration
            this.populateForm();
            
            // Refresh the dashboard
            this.renderDashboard();
            
            // Update pin mapping visualization
            if (this.pinVisualizer) {
                this.updatePinMappingFromConfiguration();
            }
            
            // Update any live data displays
            this.refreshLiveDataDropdowns();
            
        } catch (error) {
            console.error('Error refreshing UI after undo/redo:', error);
        }
    }

    /**
     * Create a command for configuration changes
     * @param {string} description - Description of the change
     * @param {object} target - Target object to modify
     * @param {string} property - Property to change
     * @param {*} newValue - New value
     * @param {*} oldValue - Old value
     * @returns {Promise<boolean>} Success status
     */
    async executeConfigCommand(description, target, property, newValue, oldValue) {
        if (!window.undoRedoManager) {
            console.warn('Undo/Redo system not available');
            return false;
        }

        try {
            const command = new ConfigChangeCommand(target, property, newValue, oldValue);
            command.description = description;
            
            return await window.undoRedoManager.executeCommand(command);
        } catch (error) {
            console.error('Error executing config command:', error);
            return false;
        }
    }

    /**
     * Create a command for pin assignments
     * @param {string} gaugeId - ID of the gauge
     * @param {number} newPin - New pin number
     * @param {number} oldPin - Old pin number
     * @returns {Promise<boolean>} Success status
     */
    async executePinAssignmentCommand(gaugeId, newPin, oldPin) {
        if (!window.undoRedoManager) {
            console.warn('Undo/Redo system not available');
            return false;
        }

        try {
            // Get current pin mappings (we'd need to implement this)
            const pinMappings = this.getCurrentPinMappings();
            
            const command = new PinAssignmentCommand(gaugeId, newPin, oldPin, pinMappings);
            
            return await window.undoRedoManager.executeCommand(command);
        } catch (error) {
            console.error('Error executing pin assignment command:', error);
            return false;
        }
    }

    /**
     * Get current pin mappings for undo/redo operations
     * @returns {object} Current pin mappings
     */
    getCurrentPinMappings() {
        const mappings = {};
        
        if (this.currentConfig && this.currentConfig.gauges) {
            Object.entries(this.currentConfig.gauges).forEach(([gaugeId, gauge]) => {
                if (gauge.pins) {
                    Object.entries(gauge.pins).forEach(([pinType, pin]) => {
                        mappings[pin] = `${gaugeId}.${pinType}`;
                    });
                }
            });
        }
        
        return mappings;
    }

    /**
     * Initialize the Enhanced Configuration Template System
     */
    setupTemplateManager() {
        try {
            // Initialize the enhanced template system
            this.templateSystem = new ConfigurationTemplateSystem();
            this.templateManagerInterface = new TemplateManagerInterface(this.templateSystem, this);
            
            // Keep the old template manager for compatibility
            if (typeof ConfigurationTemplateManager !== 'undefined') {
                this.legacyTemplateManager = new ConfigurationTemplateManager();
            }
            
            // Set up template UI integration
            this.setupEnhancedTemplateUI();
            
            console.log('Enhanced Configuration Template System initialized successfully');
            this.updateStatus('Advanced template system ready', 'info');
        } catch (error) {
            console.error('Failed to initialize enhanced template system:', error);
            this.updateStatus('Template system initialization failed', 'warning');
            
            // Fallback to legacy system
            try {
                if (typeof ConfigurationTemplateManager !== 'undefined') {
                    this.templateManager = new ConfigurationTemplateManager();
                    this.setupTemplateUI();
                    console.log('Fallback: Legacy template manager initialized');
                }
            } catch (fallbackError) {
                console.error('Fallback template system also failed:', fallbackError);
            }
        }
    }

    /**
     * Set up the Enhanced Template UI
     */
    setupEnhancedTemplateUI() {
        // Add template browser button to the main toolbar
        this.addTemplateBrowserButton();
        
        // Set up template-related keyboard shortcuts
        this.setupTemplateKeyboardShortcuts();
        
        // Migrate old template section if it exists
        this.migrateOldTemplateSection();
    }

    /**
     * Add template browser button to main toolbar
     */
    addTemplateBrowserButton() {
        const toolbar = document.querySelector('.toolbar') || document.querySelector('.main-toolbar');
        if (!toolbar) {
            console.warn('No toolbar found to add template browser button');
            return;
        }

        // Check if button already exists
        if (document.getElementById('browse-templates-btn')) return;

        const templateBrowserBtn = document.createElement('button');
        templateBrowserBtn.id = 'browse-templates-btn';
        templateBrowserBtn.className = 'btn btn-primary toolbar-btn';
        templateBrowserBtn.innerHTML = `
            <i class="fas fa-clipboard-list"></i>
            <span>Templates</span>
        `;
        templateBrowserBtn.title = 'Browse Configuration Templates (Ctrl+T)';
        
        templateBrowserBtn.addEventListener('click', () => {
            this.showTemplateBrowser();
        });

        // Insert before the settings button if it exists, otherwise append
        const settingsBtn = document.querySelector('.settings-btn') || document.querySelector('[data-section="settings"]');
        if (settingsBtn) {
            settingsBtn.parentNode.insertBefore(templateBrowserBtn, settingsBtn);
        } else {
            toolbar.appendChild(templateBrowserBtn);
        }
    }

    /**
     * Set up keyboard shortcuts for template system
     */
    setupTemplateKeyboardShortcuts() {
        document.addEventListener('keydown', (e) => {
            // Ctrl+T or Cmd+T - Open template browser
            if ((e.ctrlKey || e.metaKey) && e.key === 't') {
                e.preventDefault();
                this.showTemplateBrowser();
            }
        });
    }

    /**
     * Migrate or enhance old template section
     */
    migrateOldTemplateSection() {
        const oldTemplateSection = document.getElementById('template-section');
        if (oldTemplateSection) {
            // Add link to new template browser
            const sectionHeader = oldTemplateSection.querySelector('.section-header');
            if (sectionHeader) {
                const enhancedBtn = document.createElement('button');
                enhancedBtn.className = 'btn btn-outline btn-sm';
                enhancedBtn.innerHTML = '<i class="fas fa-external-link-alt"></i> Browse All Templates';
                enhancedBtn.addEventListener('click', () => this.showTemplateBrowser());
                sectionHeader.appendChild(enhancedBtn);
            }
        }
    }

    /**
     * Show the enhanced template browser
     */
    showTemplateBrowser() {
        if (this.templateManagerInterface) {
            this.templateManagerInterface.show();
        } else {
            console.warn('Template manager interface not available');
            this.updateStatus('Template browser not available', 'warning');
        }
    }

    /**
     * Get current configuration for template creation
     */
    getCurrentConfiguration() {
        return this.currentConfig;
    }

    /**
     * Load configuration from template result
     */
    loadConfiguration(config) {
        try {
            // Validate configuration structure
            if (!config || typeof config !== 'object') {
                throw new Error('Invalid configuration format');
            }

            // Apply the configuration
            this.currentConfig = JSON.parse(JSON.stringify(config)); // Deep copy
            this.hasUnsavedChanges = true;

            // Update the UI to reflect the new configuration
            this.refreshConfigurationDisplay();
            
            // Update current file info
            this.currentFilePath = null; // Mark as new/unsaved
            this.updateCurrentFile();

            this.updateStatus('Configuration loaded from template', 'success');
            console.log('Configuration loaded from template:', config);

        } catch (error) {
            console.error('Error loading configuration:', error);
            this.updateStatus(`Failed to load configuration: ${error.message}`, 'error');
            throw error;
        }
    }

    /**
     * Refresh the configuration display after loading from template
     */
    refreshConfigurationDisplay() {
        // Update gauges section
        if (this.currentConfig.gauges) {
            this.renderConfiguredGauges();
        }

        // Update platform settings
        if (this.currentConfig.platform) {
            this.updatePlatformSettings(this.currentConfig.platform);
        }

        // Update OBD settings
        if (this.currentConfig.obd) {
            this.updateOBDSettings(this.currentConfig.obd);
        }

        // Update alerts
        if (this.currentConfig.alerts) {
            this.updateAlertsDisplay(this.currentConfig.alerts);
        }

        // Refresh pin mapping visualizer
        if (this.pinVisualizer) {
            this.pinVisualizer.updateFromConfig(this.currentConfig);
        }

        // Refresh any other dependent UI components
        this.refreshDashboard();
    }

    /**
     * Set up the template selection and management UI
     */
    setupTemplateUI() {
        // Add template section to the dashboard if it doesn't exist
        this.addTemplateSection();
        
        // Bind template-related event handlers
        this.bindTemplateEvents();
        
        // Populate template lists
        this.populateTemplateSelectors();
    }

    /**
     * Add template section to the dashboard
     */
    addTemplateSection() {
        const dashboard = document.getElementById('dashboard-content');
        if (!dashboard) return;

        // Check if template section already exists
        if (document.getElementById('template-section')) return;

        const templateSection = document.createElement('div');
        templateSection.id = 'template-section';
        templateSection.className = 'dashboard-section';
        templateSection.innerHTML = `
            <div class="section-header">
                <h3>Configuration Templates</h3>
                <button id="manage-templates-btn" class="btn btn-secondary">Manage Templates</button>
            </div>
            <div class="section-content">
                <div class="template-quick-select">
                    <h4>Quick Select</h4>
                    <div class="template-grid">
                        <div class="template-card featured" data-template="gm-cobalt-2006-2010">
                            <div class="template-thumbnail">
                                <span class="template-icon">🚗</span>
                            </div>
                            <div class="template-info">
                                <h5>GM Cobalt</h5>
                                <p>2006-2010 Chevrolet Cobalt</p>
                                <span class="gauge-count">4 Gauges</span>
                            </div>
                            <button class="template-apply-btn btn btn-primary" data-template="gm-cobalt-2006-2010">Apply</button>
                        </div>
                        <div class="template-card" data-template="generic-obdii-basic">
                            <div class="template-thumbnail">
                                <span class="template-icon">⚙️</span>
                            </div>
                            <div class="template-info">
                                <h5>Generic OBD-II</h5>
                                <p>Basic 3-gauge setup</p>
                                <span class="gauge-count">3 Gauges</span>
                            </div>
                            <button class="template-apply-btn btn btn-primary" data-template="generic-obdii-basic">Apply</button>
                        </div>
                        <div class="template-card" data-template="performance-racing">
                            <div class="template-thumbnail">
                                <span class="template-icon">🏁</span>
                            </div>
                            <div class="template-info">
                                <h5>Racing Setup</h5>
                                <p>Performance monitoring</p>
                                <span class="gauge-count">6 Gauges</span>
                            </div>
                            <button class="template-apply-btn btn btn-primary" data-template="performance-racing">Apply</button>
                        </div>
                        <div class="template-card create-custom">
                            <div class="template-thumbnail">
                                <span class="template-icon">➕</span>
                            </div>
                            <div class="template-info">
                                <h5>Create Custom</h5>
                                <p>From current config</p>
                                <span class="gauge-count">Custom</span>
                            </div>
                            <button class="template-create-btn btn btn-secondary">Create</button>
                        </div>
                    </div>
                </div>
                <div class="template-actions">
                    <select id="template-category-filter" class="form-control">
                        <option value="">All Categories</option>
                        <option value="General Motors">General Motors</option>
                        <option value="Honda/Acura">Honda/Acura</option>
                        <option value="Performance">Performance</option>
                        <option value="Racing">Racing</option>
                        <option value="Custom">Custom</option>
                    </select>
                    <button id="template-import-btn" class="btn btn-secondary">Import Template</button>
                    <button id="template-export-btn" class="btn btn-secondary">Export Template</button>
                </div>
            </div>
        `;

        // Insert template section after the status section
        const statusSection = dashboard.querySelector('.status-section');
        if (statusSection) {
            statusSection.parentNode.insertBefore(templateSection, statusSection.nextSibling);
        } else {
            dashboard.appendChild(templateSection);
        }
    }

    /**
     * Bind template-related event handlers
     */
    bindTemplateEvents() {
        // Template application buttons
        document.addEventListener('click', (event) => {
            if (event.target.classList.contains('template-apply-btn')) {
                const templateId = event.target.dataset.template;
                this.applyTemplate(templateId);
            }
            
            if (event.target.classList.contains('template-create-btn')) {
                this.showCreateTemplateDialog();
            }
        });

        // Template management button
        const manageBtn = document.getElementById('manage-templates-btn');
        if (manageBtn) {
            manageBtn.addEventListener('click', () => {
                this.showTemplateManager();
            });
        }

        // Category filter
        const categoryFilter = document.getElementById('template-category-filter');
        if (categoryFilter) {
            categoryFilter.addEventListener('change', (event) => {
                this.filterTemplatesByCategory(event.target.value);
            });
        }

        // Import/Export buttons
        const importBtn = document.getElementById('template-import-btn');
        const exportBtn = document.getElementById('template-export-btn');
        
        if (importBtn) {
            importBtn.addEventListener('click', () => {
                this.showImportTemplateDialog();
            });
        }
        
        if (exportBtn) {
            exportBtn.addEventListener('click', () => {
                this.showExportTemplateDialog();
            });
        }
    }

    /**
     * Populate template selectors with available templates
     */
    populateTemplateSelectors() {
        if (!this.templateManager) return;

        const templates = this.templateManager.getAllTemplates();
        
        // Update template cards with real data
        templates.forEach(template => {
            const card = document.querySelector(`[data-template="${template.id}"]`);
            if (card && !template.isBuiltIn) {
                // Update custom template cards
                const info = card.querySelector('.template-info');
                if (info) {
                    info.innerHTML = `
                        <h5>${template.name}</h5>
                        <p>${template.description}</p>
                        <span class="gauge-count">${Object.keys(template.config.gauges || {}).length} Gauges</span>
                    `;
                }
            }
        });
    }

    /**
     * Apply a template to the current configuration
     * @param {string} templateId - Template ID to apply
     */
    async applyTemplate(templateId) {
        if (!this.templateManager) {
            this.updateStatus('Template manager not available', 'error');
            return;
        }

        try {
            // Show confirmation dialog
            const template = this.templateManager.getTemplate(templateId);
            if (!template) {
                throw new Error('Template not found');
            }

            const confirmed = confirm(
                `Apply template "${template.name}"?\n\n` +
                `This will replace your current configuration.\n` +
                `Gauge Count: ${Object.keys(template.config.gauges || {}).length}\n` +
                `Category: ${template.category}\n\n` +
                `Current configuration will be lost unless saved.`
            );

            if (!confirmed) return;

            // Apply template
            const config = await this.templateManager.applyTemplate(templateId);
            
            // Update current configuration
            this.currentConfig = config;
            
            // Refresh UI
            this.populateForm();
            this.renderDashboard();
            this.updatePinMappingFromConfiguration();
            
            // Mark as changed
            this.markUnsavedChanges();
            
            this.updateStatus(`Template "${template.name}" applied successfully`, 'ok');
            
        } catch (error) {
            console.error('Failed to apply template:', error);
            this.updateStatus(`Failed to apply template: ${error.message}`, 'error');
        }
    }

    /**
     * Show create template dialog
     */
    showCreateTemplateDialog() {
        if (!this.currentConfig) {
            alert('No configuration loaded to create template from');
            return;
        }

        const name = prompt('Template name:', 'My Custom Template');
        if (!name) return;

        const description = prompt('Template description:', 'Custom template created from current configuration');
        if (description === null) return;

        const category = prompt('Template category:', 'Custom');
        if (category === null) return;

        try {
            const template = this.templateManager.createTemplateFromConfig(this.currentConfig, {
                name,
                description,
                category,
                author: 'User'
            });

            this.updateStatus(`Template "${template.name}" created successfully`, 'ok');
            this.populateTemplateSelectors();
            
        } catch (error) {
            console.error('Failed to create template:', error);
            this.updateStatus(`Failed to create template: ${error.message}`, 'error');
        }
    }

    /**
     * Setup Performance Monitoring System
     */
    setupPerformanceMonitor() {
        console.log('Setting up Performance Monitor...');
        
        // Initialize performance monitor
        this.performanceMonitor = new PerformanceMonitor();
        
        // Initialize performance dashboard
        const mainContent = document.getElementById('content');
        this.performanceDashboard = new PerformanceDashboard(this.performanceMonitor, mainContent);
        
        // Add performance monitor button to navigation
        this.addPerformanceNavigation();
        
        // Set up integration with existing systems
        this.integratePerformanceMonitoring();
        
        console.log('Performance Monitor initialized');
    }

    /**
     * Add performance monitoring navigation
     */
    addPerformanceNavigation() {
        // Add performance tab to navigation
        const nav = document.querySelector('.nav-tabs');
        if (nav) {
            const performanceTab = document.createElement('button');
            performanceTab.className = 'nav-link';
            performanceTab.id = 'performance-tab';
            performanceTab.innerHTML = `
                <i class="fas fa-tachometer-alt"></i>
                <span>Performance</span>
            `;
            performanceTab.addEventListener('click', () => {
                this.showPerformanceDashboard();
            });
            
            nav.appendChild(performanceTab);
        }

        // Add keyboard shortcut
        if (this.keyboardShortcutManager) {
            this.keyboardShortcutManager.addShortcut('ctrl+shift+p', 'Show Performance Dashboard', () => {
                this.showPerformanceDashboard();
            });
        }
    }

    /**
     * Show performance dashboard
     */
    showPerformanceDashboard() {
        // Hide other tabs/sections
        const tabs = document.querySelectorAll('.nav-link');
        tabs.forEach(tab => tab.classList.remove('active'));
        
        const sections = document.querySelectorAll('.tab-pane, .section');
        sections.forEach(section => section.classList.add('hidden'));
        
        // Show performance dashboard
        this.performanceDashboard.show();
        
        // Update active tab
        const performanceTab = document.getElementById('performance-tab');
        if (performanceTab) {
            performanceTab.classList.add('active');
        }
    }

    /**
     * Integrate performance monitoring with existing systems
     */
    integratePerformanceMonitoring() {
        // Monitor PID queries
        if (this.smartPidManager) {
            // Hook into PID query methods
            const originalQueryPid = this.smartPidManager.queryPid?.bind(this.smartPidManager);
            if (originalQueryPid) {
                this.smartPidManager.queryPid = async (pid, ...args) => {
                    const startTime = performance.now();
                    let success = false;
                    let timeout = false;
                    
                    try {
                        const result = await originalQueryPid(pid, ...args);
                        success = true;
                        return result;
                    } catch (error) {
                        if (error.message.includes('timeout')) {
                            timeout = true;
                        }
                        throw error;
                    } finally {
                        const responseTime = performance.now() - startTime;
                        this.performanceMonitor.recordPidQuery(pid, responseTime, success, timeout);
                    }
                };
            }
        }

        // Monitor gauge updates
        const originalUpdateGauge = this.updateGaugeDisplay?.bind(this);
        if (originalUpdateGauge) {
            this.updateGaugeDisplay = (gaugeId, value, ...args) => {
                const startTime = performance.now();
                
                const result = originalUpdateGauge(gaugeId, value, ...args);
                
                const renderTime = performance.now() - startTime;
                this.performanceMonitor.recordGaugeUpdate(gaugeId, renderTime);
                
                return result;
            };
        }

        // Monitor configuration changes for performance impact
        if (this.undoRedoManager) {
            this.undoRedoManager.onExecute((command) => {
                this.performanceMonitor.recordMetric('config_changes', 1);
                
                // Track configuration complexity
                if (command.type === 'ConfigChangeCommand' && this.currentConfig) {
                    const gaugeCount = Object.keys(this.currentConfig.gauges || {}).length;
                    this.performanceMonitor.recordMetric('active_gauges', gaugeCount);
                }
            });
        }

        // Monitor template applications
        if (this.templateManager) {
            const originalApplyTemplate = this.templateManager.applyTemplate?.bind(this.templateManager);
            if (originalApplyTemplate) {
                this.templateManager.applyTemplate = async (templateId, ...args) => {
                    const startTime = performance.now();
                    
                    try {
                        const result = await originalApplyTemplate(templateId, ...args);
                        const applyTime = performance.now() - startTime;
                        
                        this.performanceMonitor.recordEvent('template_applied', {
                            templateId: templateId,
                            applyTime: applyTime,
                            timestamp: Date.now()
                        });
                        
                        return result;
                    } catch (error) {
                        this.performanceMonitor.recordEvent('template_apply_failed', {
                            templateId: templateId,
                            error: error.message,
                            timestamp: Date.now()
                        });
                        throw error;
                    }
                };
            }
        }

        // Start basic monitoring by default
        setTimeout(() => {
            if (!this.performanceMonitor.isMonitoring) {
                this.performanceMonitor.startMonitoring();
            }
        }, 1000);
    }

    /**
     * Get current performance metrics
     */
    getPerformanceMetrics() {
        return this.performanceMonitor ? this.performanceMonitor.getAllMetrics() : {};
    }

    /**
     * Export performance report
     */
    async exportPerformanceReport() {
        if (!this.performanceMonitor) {
            throw new Error('Performance monitor not initialized');
        }
        
        const report = this.performanceMonitor.generateReport();
        return report;
    }

    /**
     * Show template manager interface
     */
    showTemplateManager() {
        // This would open a more comprehensive template management interface
        // For now, show a simple list
        const templates = this.templateManager.getAllTemplates();
        let templateList = 'Available Templates:\n\n';
        
        templates.forEach(template => {
            const gaugeCount = Object.keys(template.config.gauges || {}).length;
            templateList += `${template.name} (${template.category})\n`;
            templateList += `  ${template.description}\n`;
            templateList += `  ${gaugeCount} gauges, ${template.author}\n\n`;
        });

        alert(templateList);
    }

    /**
     * Setup Diagnostic System
     */
    setupDiagnosticSystem() {
        console.log('Setting up Diagnostic System...');
        
        try {
            // Initialize diagnostic trouble code system with mock OBD interface for now
            this.mockOBDInterface = new MockOBDInterface();
            this.diagnosticSystem = new DiagnosticTroubleCodeSystem(this.mockOBDInterface);
            
            // Initialize diagnostic dashboard interface
            this.diagnosticDashboard = new DiagnosticDashboardInterface(this.diagnosticSystem);
            
            // Set up diagnostic button event listener
            this.setupDiagnosticButton();
            
            // Set up diagnostic integration with existing systems
            this.integrateDiagnosticSystem();
            
            console.log('Diagnostic System initialized');
        } catch (error) {
            console.warn('⚠️  Diagnostic System not available:', error);
        }
    }

    /**
     * Setup diagnostic button event listener
     */
    setupDiagnosticButton() {
        const diagnosticButton = document.getElementById('diagnostic-dashboard-btn');
        if (diagnosticButton) {
            diagnosticButton.addEventListener('click', () => {
                this.showDiagnosticDashboard();
            });
        }
    }

    /**
     * Show diagnostic dashboard
     */
    showDiagnosticDashboard() {
        if (this.diagnosticDashboard) {
            this.diagnosticDashboard.show();
        } else {
            console.error('Diagnostic dashboard not available');
            alert('Diagnostic system is not available. Please check the OBD connection.');
        }
    }

    /**
     * Integrate diagnostic system with existing components
     */
    integrateDiagnosticSystem() {
        // Integrate with performance monitor
        if (this.performanceMonitor && this.diagnosticSystem) {
            // Monitor diagnostic scan performance
            const originalPerformScan = this.diagnosticSystem.performInitialScan?.bind(this.diagnosticSystem);
            if (originalPerformScan) {
                this.diagnosticSystem.performInitialScan = async (...args) => {
                    const startTime = performance.now();
                    let success = false;
                    
                    try {
                        const result = await originalPerformScan(...args);
                        success = true;
                        return result;
                    } catch (error) {
                        throw error;
                    } finally {
                        const scanTime = performance.now() - startTime;
                        this.performanceMonitor.recordEvent('diagnostic_scan', {
                            scanTime: scanTime,
                            success: success,
                            timestamp: Date.now()
                        });
                    }
                };
            }
        }

        // Listen for diagnostic events
        if (typeof window !== 'undefined') {
            window.addEventListener('gaugeforge:diagnostic', (event) => {
                this.handleDiagnosticEvent(event.detail);
            });
        }
    }

    /**
     * Handle diagnostic events
     */
    handleDiagnosticEvent(detail) {
        const { eventType, data } = detail;
        
        switch (eventType) {
            case 'new_dtcs_detected':
                this.showDiagnosticNotification(`New DTCs detected: ${data.newDTCs.length} codes found`, 'warning');
                break;
            case 'dtcs_cleared':
                this.showDiagnosticNotification('Diagnostic trouble codes cleared successfully', 'success');
                break;
            case 'scan_completed':
                if (data.activeDTCs > 0) {
                    this.updateDiagnosticBadge(data.activeDTCs);
                } else {
                    this.removeDiagnosticBadge();
                }
                break;
        }
    }

    /**
     * Show diagnostic notification
     */
    showDiagnosticNotification(message, type = 'info') {
        // Use existing notification system or create a simple one
        const notification = document.createElement('div');
        notification.className = `diagnostic-notification ${type}`;
        notification.textContent = message;
        notification.style.cssText = `
            position: fixed;
            top: 20px;
            right: 20px;
            padding: 12px 20px;
            border-radius: 6px;
            color: white;
            font-weight: 500;
            z-index: 10000;
            opacity: 0;
            transition: opacity 0.3s ease;
        `;
        
        // Set background color based on type
        switch (type) {
            case 'success':
                notification.style.backgroundColor = '#4CAF50';
                break;
            case 'warning':
                notification.style.backgroundColor = '#FF9800';
                break;
            case 'error':
                notification.style.backgroundColor = '#f44336';
                break;
            default:
                notification.style.backgroundColor = '#2196F3';
        }
        
        document.body.appendChild(notification);
        
        // Show notification
        setTimeout(() => {
            notification.style.opacity = '1';
        }, 100);
        
        // Hide notification after 5 seconds
        setTimeout(() => {
            notification.style.opacity = '0';
            setTimeout(() => {
                if (notification.parentNode) {
                    document.body.removeChild(notification);
                }
            }, 300);
        }, 5000);
    }

    /**
     * Update diagnostic badge on button
     */
    updateDiagnosticBadge(count) {
        const diagnosticButton = document.getElementById('diagnostic-dashboard-btn');
        if (diagnosticButton) {
            // Remove existing badge
            const existingBadge = diagnosticButton.querySelector('.diagnostic-badge');
            if (existingBadge) {
                existingBadge.remove();
            }
            
            // Add new badge
            const badge = document.createElement('span');
            badge.className = 'diagnostic-badge';
            badge.textContent = count;
            badge.style.cssText = `
                position: absolute;
                top: -5px;
                right: -5px;
                background: #f44336;
                color: white;
                border-radius: 50%;
                width: 20px;
                height: 20px;
                font-size: 11px;
                font-weight: bold;
                display: flex;
                align-items: center;
                justify-content: center;
                line-height: 1;
            `;
            
            diagnosticButton.style.position = 'relative';
            diagnosticButton.appendChild(badge);
        }
    }

    /**
     * Remove diagnostic badge from button
     */
    removeDiagnosticBadge() {
        const diagnosticButton = document.getElementById('diagnostic-dashboard-btn');
        if (diagnosticButton) {
            const existingBadge = diagnosticButton.querySelector('.diagnostic-badge');
            if (existingBadge) {
                existingBadge.remove();
            }
        }
    }

    /**
     * Get diagnostic system status
     */
    getDiagnosticStatus() {
        return this.diagnosticSystem ? this.diagnosticSystem.getStatus() : null;
    }

    /**
     * Setup Hardware Testing System
     */
    setupHardwareTestingSystem() {
        console.log('Setting up Hardware Testing System...');
        
        try {
            // Initialize mock serial interface for hardware testing
            this.mockSerialInterface = {
                connect: async () => ({ success: true }),
                disconnect: async () => ({ success: true }),
                sendCommand: async (command) => {
                    await new Promise(resolve => setTimeout(resolve, 10));
                    return { success: true, command, response: `OK_${command}` };
                }
            };
            
            // Initialize hardware testing interface
            this.hardwareTestInterface = new HardwareTestingInterface(this.mockSerialInterface);
            
            // Initialize hardware testing dashboard
            this.hardwareTestingDashboard = new HardwareTestingDashboard(this.hardwareTestInterface);
            
            // Set up hardware testing button event listener
            this.setupHardwareTestingButton();
            
            // Set up hardware testing integration with existing systems
            this.integrateHardwareTestingSystem();
            
            console.log('Hardware Testing System initialized');
        } catch (error) {
            console.warn('⚠️  Hardware Testing System not available:', error);
        }
    }

    /**
     * Setup hardware testing button event listener
     */
    setupHardwareTestingButton() {
        const hardwareTestingButton = document.getElementById('hardware-testing-btn');
        if (hardwareTestingButton) {
            hardwareTestingButton.addEventListener('click', () => {
                this.showHardwareTestingDashboard();
            });
        }
    }

    /**
     * Show hardware testing dashboard
     */
    showHardwareTestingDashboard() {
        if (this.hardwareTestingDashboard) {
            // Set current configuration for testing
            if (this.currentConfig) {
                window.currentGaugeConfiguration = this.currentConfig;
            }
            
            this.hardwareTestingDashboard.show();
        } else {
            console.error('Hardware testing dashboard not available');
            alert('Hardware testing system is not available. Please check the system configuration.');
        }
    }

    /**
     * Integrate hardware testing system with existing components
     */
    integrateHardwareTestingSystem() {
        // Integrate with performance monitor
        if (this.performanceMonitor && this.hardwareTestInterface) {
            // Monitor hardware test performance
            const originalStartTestSequence = this.hardwareTestInterface.startTestSequence?.bind(this.hardwareTestInterface);
            if (originalStartTestSequence) {
                this.hardwareTestInterface.startTestSequence = async (...args) => {
                    const startTime = performance.now();
                    let success = false;
                    
                    try {
                        const result = await originalStartTestSequence(...args);
                        success = true;
                        return result;
                    } catch (error) {
                        throw error;
                    } finally {
                        const testTime = performance.now() - startTime;
                        this.performanceMonitor.recordEvent('hardware_test', {
                            testTime: testTime,
                            success: success,
                            testSequence: args[0],
                            timestamp: Date.now()
                        });
                    }
                };
            }
        }

        // Listen for hardware test events
        if (typeof window !== 'undefined') {
            window.addEventListener('gaugeforge:hardware_test', (event) => {
                this.handleHardwareTestEvent(event.detail);
            });
            
            // Listen for configuration changes to update hardware test context
            window.addEventListener('gaugeforge:configuration_loaded', () => {
                this.updateHardwareTestConfiguration();
            });
        }
    }

    /**
     * Handle hardware test events
     */
    handleHardwareTestEvent(detail) {
        const { eventType, data } = detail;
        
        switch (eventType) {
            case 'test_started':
                this.showHardwareTestNotification(`Hardware test started: ${data.sequence}`, 'info');
                this.updateHardwareTestStatus('running', `Testing: ${data.sequence}`);
                break;
            case 'test_completed':
                const score = data.result.analysis?.overallScore?.toFixed(1) || 'N/A';
                this.showHardwareTestNotification(`Test completed with score: ${score}%`, 'success');
                this.updateHardwareTestStatus('completed', 'Test completed');
                break;
            case 'test_failed':
                this.showHardwareTestNotification(`Test failed: ${data.error}`, 'error');
                this.updateHardwareTestStatus('failed', 'Test failed');
                break;
            case 'test_step_started':
                this.updateHardwareTestProgress(data.step, data.total, data.description);
                break;
            default:
                console.log('Hardware test event:', eventType, data);
        }
    }

    /**
     * Show hardware test notification
     */
    showHardwareTestNotification(message, type = 'info') {
        // Use existing notification system
        const notification = document.createElement('div');
        notification.className = `hardware-test-notification ${type}`;
        notification.textContent = message;
        notification.style.cssText = `
            position: fixed;
            top: 60px;
            right: 20px;
            padding: 12px 20px;
            border-radius: 6px;
            color: white;
            font-weight: 500;
            z-index: 10000;
            opacity: 0;
            transition: opacity 0.3s ease;
            max-width: 300px;
        `;
        
        // Set background color based on type
        switch (type) {
            case 'success':
                notification.style.backgroundColor = '#4CAF50';
                break;
            case 'warning':
                notification.style.backgroundColor = '#FF9800';
                break;
            case 'error':
                notification.style.backgroundColor = '#f44336';
                break;
            default:
                notification.style.backgroundColor = '#2196F3';
        }
        
        document.body.appendChild(notification);
        
        // Show notification
        setTimeout(() => {
            notification.style.opacity = '1';
        }, 100);
        
        // Hide notification after 4 seconds
        setTimeout(() => {
            notification.style.opacity = '0';
            setTimeout(() => {
                if (notification.parentNode) {
                    document.body.removeChild(notification);
                }
            }, 300);
        }, 4000);
    }

    /**
     * Update hardware test status
     */
    updateHardwareTestStatus(status, text) {
        // This would update any status indicators in the UI
        console.log(`Hardware test status: ${status} - ${text}`);
    }

    /**
     * Update hardware test progress
     */
    updateHardwareTestProgress(currentStep, totalSteps, description) {
        // This would update any progress indicators in the UI
        console.log(`Hardware test progress: ${currentStep}/${totalSteps} - ${description}`);
    }

    /**
     * Update hardware test configuration
     */
    updateHardwareTestConfiguration() {
        if (this.currentConfig && typeof window !== 'undefined') {
            window.currentGaugeConfiguration = this.currentConfig;
        }
    }

    /**
     * Get hardware testing system status
     */
    getHardwareTestingStatus() {
        return this.hardwareTestInterface ? {
            available: true,
            isTestingInProgress: this.hardwareTestInterface.isTestingInProgress,
            currentSession: this.hardwareTestInterface.getCurrentSession()
        } : { available: false };
    }

    /**
     * Setup Gauge Simulation System
     */
    setupGaugeSimulationSystem() {
        console.log('Setting up Gauge Simulation System...');
        
        try {
            // Initialize simulation system
            this.simulationEngine = null;
            this.simulationDashboard = null;
            
            // Set up gauge simulation button event listener
            this.setupGaugeSimulationButton();
            
            console.log('Gauge Simulation System setup complete');
        } catch (error) {
            console.warn('⚠️  Gauge Simulation System not available:', error);
        }
    }

    /**
     * Setup gauge simulation button event listener
     */
    setupGaugeSimulationButton() {
        const simulationButton = document.getElementById('gauge-simulation-btn');
        if (simulationButton) {
            simulationButton.addEventListener('click', () => {
                this.showGaugeSimulation();
            });
        }
    }

    /**
     * Show gauge simulation dashboard
     */
    async showGaugeSimulation() {
        try {
            this.showLoadingMessage('Initializing gauge simulation...');

            // Initialize simulation engine in main process
            const initResult = await gaugeForgeAPI.invoke('init-simulation-engine');
            if (!initResult.success) {
                throw new Error(initResult.error || 'Failed to initialize simulation engine');
            }

            // Create simulation dashboard in renderer
            if (typeof GaugeSimulationEngine !== 'undefined' && typeof GaugeSimulationDashboard !== 'undefined') {
                // Create canvas for simulation
                const canvas = document.createElement('canvas');
                canvas.width = 1200;
                canvas.height = 800;
                canvas.style.border = '1px solid #2d3748';
                canvas.style.borderRadius = '6px';
                
                // Create simulation engine
                this.simulationEngine = new GaugeSimulationEngine({
                    canvas: canvas,
                    width: 1200,
                    height: 800,
                    backgroundColor: '#1a202c'
                });

                // Create dashboard
                this.simulationDashboard = new GaugeSimulationDashboard(this.simulationEngine);
                
                // Show dashboard
                this.simulationDashboard.show();
                
                // Connect to OBD data if available
                try {
                    await gaugeForgeAPI.invoke('connect-simulation-to-obd');
                    this.showSuccessMessage('Simulation connected to OBD data');
                } catch (obdError) {
                    console.warn('Could not connect simulation to OBD:', obdError);
                    this.showInfoMessage('Simulation running in test mode (no OBD connection)');
                }
                
                this.hideLoadingMessage();
                console.log('Gauge simulation dashboard opened');
                
                // Track simulation usage
                if (this.performanceMonitor) {
                    this.performanceMonitor.recordEvent('simulation_opened', {
                        timestamp: Date.now(),
                        canvasSize: { width: 1200, height: 800 }
                    });
                }
                
            } else {
                throw new Error('Simulation engine components not loaded. Please check that all scripts are properly included.');
            }
        } catch (error) {
            this.hideLoadingMessage();
            console.error('Failed to show gauge simulation:', error);
            this.showErrorMessage('Failed to open gauge simulation: ' + error.message);
        }
    }

    /**
     * Close gauge simulation
     */
    closeGaugeSimulation() {
        if (this.simulationDashboard) {
            this.simulationDashboard.hide();
        }
        
        if (this.simulationEngine) {
            this.simulationEngine.stop();
            this.simulationEngine.destroy();
            this.simulationEngine = null;
        }
        
        this.simulationDashboard = null;
        
        // Track simulation closure
        if (this.performanceMonitor) {
            this.performanceMonitor.recordEvent('simulation_closed', {
                timestamp: Date.now()
            });
        }
        
        console.log('Gauge simulation closed');
    }

    /**
     * Get gauge simulation status
     */
    getGaugeSimulationStatus() {
        return {
            available: typeof GaugeSimulationEngine !== 'undefined',
            engineRunning: this.simulationEngine?.animation?.running || false,
            dashboardVisible: this.simulationDashboard?.isVisible || false,
            gaugeCount: this.simulationEngine?.gauges?.size || 0,
            fps: this.simulationEngine?.animation?.fps || 0
        };
    }

    /**
     * Export diagnostic report
     */
    async exportDiagnosticReport(format = 'json') {
        if (!this.diagnosticSystem) {
            throw new Error('Diagnostic system not available');
        }
        
        return this.diagnosticSystem.exportDiagnosticData(format);
    }

    /**
     * Filter templates by category
     * @param {string} category - Category to filter by
     */
    filterTemplatesByCategory(category) {
        const templateCards = document.querySelectorAll('.template-card[data-template]');
        
        templateCards.forEach(card => {
            const templateId = card.dataset.template;
            const template = this.templateManager.getTemplate(templateId);
            
            if (!category || !template || template.category === category) {
                card.style.display = 'block';
            } else {
                card.style.display = 'none';
            }
        });
    }

    /**
     * Show import template dialog
     */
    showImportTemplateDialog() {
        const input = document.createElement('input');
        input.type = 'file';
        input.accept = '.json';
        input.addEventListener('change', (event) => {
            const file = event.target.files[0];
            if (!file) return;

            const reader = new FileReader();
            reader.onload = (e) => {
                try {
                    const template = this.templateManager.importTemplate(e.target.result);
                    this.updateStatus(`Template "${template.name}" imported successfully`, 'ok');
                    this.populateTemplateSelectors();
                } catch (error) {
                    console.error('Failed to import template:', error);
                    this.updateStatus(`Failed to import template: ${error.message}`, 'error');
                }
            };
            reader.readAsText(file);
        });
        input.click();
    }

    /**
     * Show export template dialog
     */
    showExportTemplateDialog() {
        // Simple implementation - in a real app, this might be a proper dialog
        const templates = this.templateManager.getAllTemplates();
        let templateOptions = 'Select template to export:\n\n';
        
        templates.forEach((template, index) => {
            templateOptions += `${index + 1}. ${template.name} (${template.category})\n`;
        });

        const selection = prompt(templateOptions + '\nEnter template number:');
        if (!selection) return;

        const index = parseInt(selection) - 1;
        if (index >= 0 && index < templates.length) {
            const template = templates[index];
            try {
                const json = this.templateManager.exportTemplate(template.id);
                
                // Create download
                const blob = new Blob([json], { type: 'application/json' });
                const url = URL.createObjectURL(blob);
                const a = document.createElement('a');
                a.href = url;
                a.download = `${template.name.replace(/[^a-z0-9]/gi, '_').toLowerCase()}_template.json`;
                a.click();
                URL.revokeObjectURL(url);
                
                this.updateStatus(`Template "${template.name}" exported successfully`, 'ok');
            } catch (error) {
                console.error('Failed to export template:', error);
                this.updateStatus(`Failed to export template: ${error.message}`, 'error');
            }
        }
    }

    async loadPidDatabase() {
        try {
            console.log('Attempting to load PID database...');
            const result = await gaugeForgeAPI.config.loadPIDs();
            console.log('PID database load result:', result);
            
            if (result.success) {
                this.pidDatabase = result.data;
                console.log('PID database loaded successfully:', Object.keys(this.pidDatabase.pids || {}).length, 'PIDs');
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
            const result = await gaugeForgeAPI.calculatedPIDs.get();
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
        // Use the secure API instead of direct ipcRenderer
        console.warn('⚠️  Formula builder opening needs to be implemented via secure API');
        // ipcRenderer.send('open-formula-builder'); // Commented out - needs secure API implementation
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
        this.setupKeyboardDragAndDrop(); // Add keyboard accessibility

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
        gaugeElement.className = 'gauge-cluster individual-gauge gauge-element';
        gaugeElement.dataset.gaugeId = gaugeId;
        gaugeElement.dataset.position = position;
        gaugeElement.dataset.contextMenu = 'gauge';
        gaugeElement.dataset.gaugeType = gaugeConfig.type || 'analog';
        gaugeElement.dataset.pid = gaugeConfig.pid || 'none';
        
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
            <button class="control-btn duplicate-btn" draggable="false" data-gauge-id="${gaugeId}" data-action="duplicate" title="Duplicate">📋</button>
            <button class="control-btn export-btn" draggable="false" data-gauge-id="${gaugeId}" data-action="export" title="Export">📤</button>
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
        cluster.className = `gauge-cluster ${gaugeConfig.layout || 'single'} size-5 gauge-element`;
        cluster.dataset.gaugeId = gaugeId;
        cluster.dataset.position = position;
        cluster.dataset.contextMenu = 'gauge';
        cluster.dataset.gaugeType = 'cluster';
        cluster.dataset.layout = gaugeConfig.layout || 'single';
        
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
            <button class="control-btn duplicate-btn" draggable="false" data-gauge-id="${gaugeId}" data-action="duplicate" title="Duplicate">📋</button>
            <button class="control-btn export-btn" draggable="false" data-gauge-id="${gaugeId}" data-action="export" title="Export">📤</button>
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
            <button class="control-btn duplicate-btn" draggable="false" data-gauge-id="${gaugeId}" data-action="duplicate" title="Duplicate">📋</button>
            <button class="control-btn export-btn" draggable="false" data-gauge-id="${gaugeId}" data-action="export" title="Export">📤</button>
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
                container.appendChild(this.createSingleGaugeDisplay(gaugeConfig.gauge1 || gaugeConfig));
                break;
                
            case 'double-horizontal':
                // Horizontal split - top/bottom like your bottom-right image
                container.appendChild(this.createDualGaugeDisplay(
                    gaugeConfig.gauge1 || gaugeConfig, 
                    'top'
                ));
                break;
                
            case 'double-vertical':
                // Vertical split - left/right like your bottom-left image  
                container.appendChild(this.createDualGaugeDisplay(
                    gaugeConfig.gauge1 || gaugeConfig, 
                    'left'
                ));
                break;
                
            case 'quad':
                // Quad split - 4 quadrants like your top-right image
                container.appendChild(this.createQuadGaugeDisplay(
                    gaugeConfig.gauge1 || gaugeConfig,
                    'top-left'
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
        
        // Load the appropriate gauge icon
        const gaugeIcon = document.createElement('img');
        gaugeIcon.src = '../assets/gauge-icons/single.svg';
        gaugeIcon.className = 'gauge-icon';
        gaugeIcon.alt = 'Single Gauge';
        
        // Add error handling to debug loading issues
        gaugeIcon.onload = function() {
            console.log('Single gauge icon loaded successfully');
        };
        gaugeIcon.onerror = function() {
            console.error('Failed to load single gauge icon from:', gaugeIcon.src);
        };
        
        visual.appendChild(gaugeIcon);
        
        const label = document.createElement('div');
        label.className = 'gauge-label';
        label.textContent = gaugeConfig?.name || 'Unnamed';
        
        const details = document.createElement('div');
        details.className = 'gauge-details';
        const pid = gaugeConfig?.pid;
        if (pid && this.pidDatabase && this.pidDatabase.pids && this.pidDatabase.pids[pid]) {
            details.textContent = `PID: ${pid}`;
        } else {
            details.textContent = 'Not configured';
        }
        
        wrapper.appendChild(visual);
        wrapper.appendChild(label);
        wrapper.appendChild(details);
        
        return wrapper;
    }

    generateMockGaugeValue(gaugeConfig) {
        // Generate realistic mock values based on gauge type
        const name = (gaugeConfig?.name || '').toLowerCase();
        const pid = gaugeConfig?.pid || '';
        
        // Generate realistic values based on gauge name/PID
        if (name.includes('speed') || pid === '010D') {
            return Math.random() * 80 + 20; // 20-100 mph
        } else if (name.includes('tach') || name.includes('rpm') || pid === '010C') {
            return Math.random() * 4000 + 1000; // 1000-5000 RPM
        } else if (name.includes('fuel') || pid === '012F') {
            return Math.random() * 80 + 20; // 20-100%
        } else if (name.includes('temp') || name.includes('coolant')) {
            return Math.random() * 60 + 160; // 160-220°F
        } else if (name.includes('throttle') || name.includes('tps')) {
            return Math.random() * 30 + 10; // 10-40%
        } else if (name.includes('boost') || name.includes('pressure')) {
            return Math.random() * 15 + 0; // 0-15 PSI
        } else if (name.includes('maf') || name.includes('airflow')) {
            return Math.random() * 200 + 50; // 50-250 g/s
        } else if (name.includes('map')) {
            return Math.random() * 80 + 20; // 20-100 kPa
        } else {
            // Default: generate value within gauge's min/max range
            const min = gaugeConfig?.minValue || 0;
            const max = gaugeConfig?.maxValue || 100;
            return Math.random() * (max - min) * 0.8 + min + (max - min) * 0.1;
        }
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
        
        // Load the appropriate dual gauge icon based on split type
        const gaugeIcon = document.createElement('img');
        let iconName = 'dual-left.svg'; // default
        
        switch (splitType) {
            case 'split-horizontal':
                iconName = 'dual-top.svg';
                break;
            case 'split-vertical':
                iconName = 'dual-left.svg';
                break;
            default:
                iconName = 'dual-left.svg';
        }
        
        gaugeIcon.src = `../assets/gauge-icons/${iconName}`;
        gaugeIcon.className = 'gauge-icon';
        gaugeIcon.alt = `Dual Gauge (${splitType})`;
        
        visual.appendChild(gaugeIcon);
        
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
        
        // Load the quad gauge icon (using a generic quad icon for now)
        const gaugeIcon = document.createElement('img');
        gaugeIcon.src = '../assets/gauge-icons/quad-top-left.svg'; // Default quad layout
        gaugeIcon.className = 'gauge-icon';
        gaugeIcon.alt = 'Quad Gauge';
        
        visual.appendChild(gaugeIcon);
        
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
        let gauges = document.querySelectorAll('.gauge-cluster');
        
        console.log('🎯 Setting up enhanced grid drag-and-drop for', gauges.length, 'gauges');
        
        // Enhanced drag state management
        let dragState = {
            isDragging: false,
            draggedElement: null,
            dragOffset: { x: 0, y: 0 },
            sourcePosition: null,
            currentDropTarget: null
        };
        
        // Setup enhanced draggable gauges with both mouse and touch support
        gauges.forEach(gauge => {
            this.setupEnhancedGaugeDragging(gauge, dashboard, dragState);
        });

        // Setup enhanced dashboard drop zones
        this.setupEnhancedDropZones(dashboard, dragState);
        
        console.log('✅ Enhanced drag-and-drop setup complete');
    }

    setupEnhancedGaugeDragging(gauge, dashboard, dragState) {
        gauge.draggable = true;
        
        // Mouse drag events
        gauge.addEventListener('dragstart', (e) => {
            this.handleDragStart(e, gauge, dashboard, dragState);
        });

        gauge.addEventListener('dragend', (e) => {
            this.handleDragEnd(e, gauge, dashboard, dragState);
        });
        
        // Touch drag events for mobile support
        gauge.addEventListener('touchstart', (e) => {
            this.handleTouchStart(e, gauge, dashboard, dragState);
        }, { passive: false });
        
        gauge.addEventListener('touchmove', (e) => {
            this.handleTouchMove(e, gauge, dashboard, dragState);
        }, { passive: false });
        
        gauge.addEventListener('touchend', (e) => {
            this.handleTouchEnd(e, gauge, dashboard, dragState);
        }, { passive: false });
        
        // Enhanced hover effects
        gauge.addEventListener('mouseenter', () => {
            if (!dragState.isDragging) {
                gauge.style.cursor = 'grab';
            }
        });
        
        gauge.addEventListener('mouseleave', () => {
            if (!dragState.isDragging) {
                gauge.style.cursor = 'default';
            }
        });
    }

    handleDragStart(e, gauge, dashboard, dragState) {
        console.log('🚀 Drag started for gauge:', gauge.dataset.gaugeId);
        
        dragState.isDragging = true;
        dragState.draggedElement = gauge;
        dragState.sourcePosition = parseInt(gauge.dataset.position);
        
        // Enhanced visual feedback
        gauge.classList.add('dragging');
        dashboard.classList.add('drag-active');
        
        // Set drag data
        e.dataTransfer.setData('text/plain', JSON.stringify({
            gaugeId: gauge.dataset.gaugeId,
            sourcePosition: dragState.sourcePosition
        }));
        e.dataTransfer.effectAllowed = 'move';
        
        // Create custom drag image with better visual feedback
        this.createCustomDragImage(e, gauge);
        
        // Add visual hints to drop zones
        this.highlightDropZones(dashboard, true);
        
        // Update cursor
        gauge.style.cursor = 'grabbing';
        
        // Emit custom event for other components to listen to
        this.emit('dragStart', {
            gaugeId: gauge.dataset.gaugeId,
            sourcePosition: dragState.sourcePosition
        });
    }

    handleDragEnd(e, gauge, dashboard, dragState) {
        console.log('🏁 Drag ended for gauge:', gauge.dataset.gaugeId);
        
        // Clean up visual states
        gauge.classList.remove('dragging');
        dashboard.classList.remove('drag-active');
        this.highlightDropZones(dashboard, false);
        
        // Remove drag-over states from all elements
        document.querySelectorAll('.drag-over, .collision-detected').forEach(el => {
            el.classList.remove('drag-over', 'collision-detected');
        });
        
        // Reset cursor
        gauge.style.cursor = 'grab';
        
        // Reset drag state
        setTimeout(() => {
            dragState.isDragging = false;
            dragState.draggedElement = null;
            dragState.sourcePosition = null;
            dragState.currentDropTarget = null;
        }, 100);
        
        // Emit custom event
        this.emit('dragEnd', {
            gaugeId: gauge.dataset.gaugeId
        });
    }

    handleTouchStart(e, gauge, dashboard, dragState) {
        if (e.touches.length !== 1) return;
        
        console.log('📱 Touch drag started for gauge:', gauge.dataset.gaugeId);
        
        const touch = e.touches[0];
        const rect = gauge.getBoundingClientRect();
        
        dragState.isDragging = true;
        dragState.draggedElement = gauge;
        dragState.sourcePosition = parseInt(gauge.dataset.position);
        dragState.dragOffset = {
            x: touch.clientX - rect.left,
            y: touch.clientY - rect.top
        };
        
        // Enhanced visual feedback for touch
        gauge.classList.add('dragging');
        dashboard.classList.add('drag-active');
        this.highlightDropZones(dashboard, true);
        
        // Prevent default to avoid scrolling during drag
        e.preventDefault();
        
        // Haptic feedback on supported devices
        if ('vibrate' in navigator) {
            navigator.vibrate(10);
        }
    }

    handleTouchMove(e, gauge, dashboard, dragState) {
        if (!dragState.isDragging || e.touches.length !== 1) return;
        
        e.preventDefault();
        const touch = e.touches[0];
        
        // Visual feedback for current drop target
        const elementBelow = document.elementFromPoint(touch.clientX, touch.clientY);
        const dropTarget = this.findDropTarget(elementBelow);
        
        if (dropTarget !== dragState.currentDropTarget) {
            // Remove old target highlighting
            if (dragState.currentDropTarget) {
                dragState.currentDropTarget.classList.remove('drag-over');
            }
            
            // Add new target highlighting
            if (dropTarget) {
                dropTarget.classList.add('drag-over');
            }
            
            dragState.currentDropTarget = dropTarget;
        }
    }

    handleTouchEnd(e, gauge, dashboard, dragState) {
        if (!dragState.isDragging) return;
        
        console.log('📱 Touch drag ended for gauge:', gauge.dataset.gaugeId);
        
        const touch = e.changedTouches[0];
        const elementBelow = document.elementFromPoint(touch.clientX, touch.clientY);
        const dropTarget = this.findDropTarget(elementBelow);
        
        if (dropTarget) {
            const targetPosition = this.getPositionFromDropTarget(dropTarget, touch, dashboard);
            
            if (targetPosition && targetPosition !== dragState.sourcePosition) {
                console.log(`📱 Touch drop: Moving gauge from ${dragState.sourcePosition} to ${targetPosition}`);
                
                this.performGaugeMove(
                    gauge.dataset.gaugeId,
                    dragState.sourcePosition,
                    targetPosition
                );
                
                // Success feedback
                if ('vibrate' in navigator) {
                    navigator.vibrate([10, 50, 10]);
                }
            }
        }
        
        // Cleanup
        this.handleDragEnd(e, gauge, dashboard, dragState);
    }

    setupEnhancedDropZones(dashboard, dragState) {
        // Enhanced dashboard drop handling
        dashboard.addEventListener('dragover', (e) => {
            e.preventDefault();
            e.dataTransfer.dropEffect = 'move';
            
            // Real-time position feedback
            this.updateDropPreview(e, dashboard);
        });

        dashboard.addEventListener('drop', (e) => {
            e.preventDefault();
            this.handleEnhancedDrop(e, dashboard, dragState);
        });

        // Setup drop zones on individual gauges and placeholders
        const setupElementDropZone = (element) => {
            element.addEventListener('dragover', (e) => {
                e.preventDefault();
                e.stopPropagation();
                e.dataTransfer.dropEffect = 'move';
                
                if (!element.classList.contains('dragging')) {
                    element.classList.add('drag-over');
                }
            });

            element.addEventListener('dragleave', (e) => {
                element.classList.remove('drag-over');
            });

            element.addEventListener('drop', (e) => {
                e.preventDefault();
                e.stopPropagation();
                this.handleElementDrop(e, element);
            });
        };

        // Setup drop zones on all gauge elements and placeholders
        document.querySelectorAll('.gauge-cluster, .grid-placeholder').forEach(setupElementDropZone);
    }

    createCustomDragImage(e, gauge) {
        // Create a custom drag image with enhanced visual feedback
        const dragImage = gauge.cloneNode(true);
        dragImage.style.transform = 'rotate(5deg) scale(0.95)';
        dragImage.style.opacity = '0.8';
        dragImage.style.filter = 'drop-shadow(0 8px 16px rgba(0,0,0,0.6))';
        dragImage.style.position = 'absolute';
        dragImage.style.top = '-1000px';
        dragImage.style.zIndex = '9999';
        
        document.body.appendChild(dragImage);
        
        // Set custom drag image
        e.dataTransfer.setDragImage(dragImage, 
            dragImage.offsetWidth / 2, 
            dragImage.offsetHeight / 2
        );
        
        // Clean up after a short delay
        setTimeout(() => {
            if (document.body.contains(dragImage)) {
                document.body.removeChild(dragImage);
            }
        }, 100);
    }

    highlightDropZones(dashboard, highlight) {
        const placeholders = document.querySelectorAll('.grid-placeholder');
        
        if (highlight) {
            placeholders.forEach(placeholder => {
                placeholder.classList.add('drop-zone-active');
            });
        } else {
            placeholders.forEach(placeholder => {
                placeholder.classList.remove('drop-zone-active', 'drag-over');
            });
        }
    }

    updateDropPreview(e, dashboard) {
        const rect = dashboard.getBoundingClientRect();
        const relativeX = e.clientX - rect.left;
        const relativeY = e.clientY - rect.top;
        
        // Calculate grid position
        const targetPosition = this.calculateGridPosition(relativeX, relativeY, rect);
        
        // Update visual feedback for the target position
        document.querySelectorAll('.grid-position-preview').forEach(el => {
            el.classList.remove('grid-position-preview');
        });
        
        const targetElement = document.querySelector(`[data-position="${targetPosition}"]`);
        if (targetElement && !targetElement.classList.contains('dragging')) {
            targetElement.classList.add('grid-position-preview');
        }
    }

    calculateGridPosition(relativeX, relativeY, dashboardRect) {
        // Account for padding
        const contentX = relativeX - 15;
        const contentY = relativeY - 15;
        
        // Calculate grid position based on mouse position
        const gridWidth = (dashboardRect.width - 30) / 4; // 4 columns minus padding
        const gridHeight = (dashboardRect.height - 30) / 3; // 3 rows minus padding
        
        const col = Math.min(Math.max(Math.ceil(contentX / gridWidth), 1), 4);
        const row = Math.min(Math.max(Math.ceil(contentY / gridHeight), 1), 3);
        
        return (row - 1) * 4 + col;
    }

    handleEnhancedDrop(e, dashboard, dragState) {
        dashboard.classList.remove('drag-active');
        
        try {
            const dragData = JSON.parse(e.dataTransfer.getData('text/plain'));
            const { gaugeId, sourcePosition } = dragData;
            
            // Calculate target position
            const rect = dashboard.getBoundingClientRect();
            const relativeX = e.clientX - rect.left;
            const relativeY = e.clientY - rect.top;
            const targetPosition = this.calculateGridPosition(relativeX, relativeY, rect);
            
            console.log(`🎯 Enhanced drop: Moving gauge ${gaugeId} from position ${sourcePosition} to ${targetPosition}`);
            
            if (sourcePosition !== targetPosition) {
                this.performGaugeMove(gaugeId, sourcePosition, targetPosition);
            }
        } catch (error) {
            console.error('❌ Error handling enhanced drop:', error);
            this.updateStatus('Error during gauge drop operation', 'error');
        }
    }

    handleElementDrop(e, element) {
        element.classList.remove('drag-over');
        
        try {
            const dragData = JSON.parse(e.dataTransfer.getData('text/plain'));
            const { gaugeId: sourceGaugeId, sourcePosition } = dragData;
            const targetPosition = parseInt(element.dataset.position);
            
            console.log(`🔄 Element drop: Swapping ${sourceGaugeId} from position ${sourcePosition} with position ${targetPosition}`);
            
            if (sourcePosition !== targetPosition) {
                this.performGaugeSwap(sourceGaugeId, sourcePosition, targetPosition);
            }
        } catch (error) {
            console.error('❌ Error handling element drop:', error);
            this.updateStatus('Error during gauge swap operation', 'error');
        }
    }

    findDropTarget(element) {
        // Traverse up the DOM to find a valid drop target
        let current = element;
        while (current && current !== document.body) {
            if (current.classList.contains('gauge-cluster') || 
                current.classList.contains('grid-placeholder') ||
                current.id === 'dashboard-container') {
                return current;
            }
            current = current.parentElement;
        }
        return null;
    }

    getPositionFromDropTarget(target, touch, dashboard) {
        if (target.dataset.position) {
            return parseInt(target.dataset.position);
        }
        
        if (target.id === 'dashboard-container') {
            const rect = dashboard.getBoundingClientRect();
            const relativeX = touch.clientX - rect.left;
            const relativeY = touch.clientY - rect.top;
            return this.calculateGridPosition(relativeX, relativeY, rect);
        }
        
        return null;
    }

    performGaugeMove(gaugeId, fromPosition, toPosition) {
        console.log(`🚀 Performing gauge move: ${gaugeId} from ${fromPosition} to ${toPosition}`);
        
        // Add collision detection
        const existingGauge = this.getGaugeAtPosition(toPosition);
        if (existingGauge && existingGauge.id !== gaugeId) {
            console.log(`⚠️ Collision detected at position ${toPosition} with gauge ${existingGauge.id}`);
            this.handleCollision(gaugeId, fromPosition, toPosition, existingGauge);
            return;
        }
        
        // Perform the move
        this.moveGaugeToPosition(gaugeId, fromPosition, toPosition);
        
        // Enhanced feedback
        this.showMoveSuccess(gaugeId, toPosition);
        this.renderDashboard();
        this.markUnsavedChanges();
        this.updateStatus(`🎯 Gauge moved to position ${toPosition}`, 'success');
        
        // Emit custom event for other components
        this.emit('gaugeMoved', {
            gaugeId,
            fromPosition,
            toPosition
        });
    }

    performGaugeSwap(sourceGaugeId, sourcePosition, targetPosition) {
        console.log(`🔄 Performing gauge swap: ${sourceGaugeId} (${sourcePosition}) ⟷ position ${targetPosition}`);
        
        this.swapGaugePositions(sourceGaugeId, sourcePosition, targetPosition);
        
        // Enhanced feedback
        this.showSwapSuccess(sourceGaugeId, targetPosition);
        this.renderDashboard();
        this.markUnsavedChanges();
        this.updateStatus(`🔄 Gauges swapped positions`, 'success');
        
        // Emit custom event
        this.emit('gaugesSwapped', {
            sourceGaugeId,
            sourcePosition,
            targetPosition
        });
    }

    getGaugeAtPosition(position) {
        if (!this.currentConfig || !this.currentConfig.gauges) return null;
        
        const gaugeEntry = Object.entries(this.currentConfig.gauges)
            .find(([id, config]) => parseInt(config.position) === position && config.enabled !== false);
        
        return gaugeEntry ? { id: gaugeEntry[0], config: gaugeEntry[1] } : null;
    }

    handleCollision(movingGaugeId, fromPosition, toPosition, existingGauge) {
        console.log(`⚠️ Handling collision: ${movingGaugeId} trying to move to ${toPosition} where ${existingGauge.id} exists`);
        
        // Offer user choice through visual feedback and auto-resolution
        const moveElement = document.querySelector(`[data-gauge-id="${movingGaugeId}"]`);
        const existingElement = document.querySelector(`[data-gauge-id="${existingGauge.id}"]`);
        
        if (moveElement) moveElement.classList.add('collision-detected');
        if (existingElement) existingElement.classList.add('collision-detected');
        
        // Auto-resolve by swapping positions after a brief delay
        setTimeout(() => {
            this.swapGaugePositions(movingGaugeId, fromPosition, toPosition);
            this.renderDashboard();
            this.markUnsavedChanges();
            this.updateStatus(`🔄 Collision resolved: gauges swapped positions`, 'info');
        }, 500);
    }

    showMoveSuccess(gaugeId, position) {
        const element = document.querySelector(`[data-gauge-id="${gaugeId}"]`);
        if (element) {
            element.classList.add('drop-success');
            setTimeout(() => {
                element.classList.remove('drop-success');
            }, 1200);
        }
    }

    showSwapSuccess(gaugeId, position) {
        // Show success feedback for both affected gauges
        setTimeout(() => {
            const allGauges = document.querySelectorAll('.gauge-cluster');
            allGauges.forEach(gauge => {
                if (gauge.dataset.gaugeId === gaugeId || parseInt(gauge.dataset.position) === position) {
                    gauge.classList.add('drop-success');
                    setTimeout(() => {
                        gauge.classList.remove('drop-success');
                    }, 1200);
                }
            });
        }, 100);
    }

    // Enhanced event system for drag-and-drop
    emit(eventName, data) {
        const event = new CustomEvent(`gaugeforge:${eventName}`, {
            detail: data,
            bubbles: true,
            cancelable: true
        });
        
        document.dispatchEvent(event);
        console.log(`📡 Emitted event: ${eventName}`, data);
    }

    // Keyboard accessibility for drag-and-drop
    setupKeyboardDragAndDrop() {
        const dashboard = document.getElementById('dashboard-container');
        let selectedGauge = null;
        
        // Add tabindex to make gauges focusable
        document.querySelectorAll('.gauge-cluster').forEach((gauge, index) => {
            gauge.setAttribute('tabindex', '0');
            gauge.setAttribute('role', 'button');
            gauge.setAttribute('aria-label', `Gauge ${gauge.dataset.gaugeId}, position ${gauge.dataset.position}. Press Space to select, Arrow keys to move, Enter to place.`);
        });
        
        // Add keyboard event listeners
        dashboard.addEventListener('keydown', (e) => {
            this.handleKeyboardDragNavigation(e, selectedGauge);
        });
        
        // Focus management
        dashboard.addEventListener('focusin', (e) => {
            if (e.target.classList.contains('gauge-cluster')) {
                selectedGauge = e.target;
                this.updateAriaLiveRegion(`Focused on gauge ${e.target.dataset.gaugeId} at position ${e.target.dataset.position}`);
            }
        });
        
        dashboard.addEventListener('focusout', (e) => {
            if (selectedGauge && !selectedGauge.classList.contains('keyboard-selected')) {
                selectedGauge = null;
            }
        });
        
        console.log('⌨️ Keyboard drag-and-drop accessibility enabled');
    }

    handleKeyboardDragNavigation(e, selectedGauge) {
        if (!selectedGauge) return;
        
        const currentPosition = parseInt(selectedGauge.dataset.position);
        let newPosition = currentPosition;
        let handled = false;
        
        switch (e.key) {
            case ' ': // Space to select/deselect
                e.preventDefault();
                this.toggleKeyboardSelection(selectedGauge);
                handled = true;
                break;
                
            case 'ArrowLeft':
                if (selectedGauge.classList.contains('keyboard-selected')) {
                    e.preventDefault();
                    newPosition = Math.max(1, currentPosition - 1);
                    if (newPosition !== currentPosition) {
                        this.performKeyboardMove(selectedGauge, currentPosition, newPosition);
                    }
                    handled = true;
                }
                break;
                
            case 'ArrowRight':
                if (selectedGauge.classList.contains('keyboard-selected')) {
                    e.preventDefault();
                    newPosition = Math.min(12, currentPosition + 1);
                    if (newPosition !== currentPosition) {
                        this.performKeyboardMove(selectedGauge, currentPosition, newPosition);
                    }
                    handled = true;
                }
                break;
                
            case 'ArrowUp':
                if (selectedGauge.classList.contains('keyboard-selected')) {
                    e.preventDefault();
                    newPosition = Math.max(1, currentPosition - 4);
                    if (newPosition !== currentPosition) {
                        this.performKeyboardMove(selectedGauge, currentPosition, newPosition);
                    }
                    handled = true;
                }
                break;
                
            case 'ArrowDown':
                if (selectedGauge.classList.contains('keyboard-selected')) {
                    e.preventDefault();
                    newPosition = Math.min(12, currentPosition + 4);
                    if (newPosition !== currentPosition) {
                        this.performKeyboardMove(selectedGauge, currentPosition, newPosition);
                    }
                    handled = true;
                }
                break;
                
            case 'Enter':
                if (selectedGauge.classList.contains('keyboard-selected')) {
                    e.preventDefault();
                    this.confirmKeyboardSelection(selectedGauge);
                    handled = true;
                }
                break;
                
            case 'Escape':
                if (selectedGauge.classList.contains('keyboard-selected')) {
                    e.preventDefault();
                    this.cancelKeyboardSelection(selectedGauge);
                    handled = true;
                }
                break;
        }
        
        if (handled) {
            this.updateAriaLiveRegion(this.getKeyboardNavigationMessage(e.key, selectedGauge, newPosition));
        }
    }

    toggleKeyboardSelection(gauge) {
        const wasSelected = gauge.classList.contains('keyboard-selected');
        
        // Clear any previous selections
        document.querySelectorAll('.keyboard-selected').forEach(g => {
            g.classList.remove('keyboard-selected');
            g.setAttribute('aria-selected', 'false');
        });
        
        if (!wasSelected) {
            gauge.classList.add('keyboard-selected');
            gauge.setAttribute('aria-selected', 'true');
            gauge.style.outline = '3px solid var(--gf-accent)';
            this.updateAriaLiveRegion(`Gauge ${gauge.dataset.gaugeId} selected for moving. Use arrow keys to choose new position, Enter to confirm, Escape to cancel.`);
        } else {
            this.updateAriaLiveRegion(`Gauge ${gauge.dataset.gaugeId} deselected.`);
        }
    }

    performKeyboardMove(gauge, fromPosition, toPosition) {
        const existingGauge = this.getGaugeAtPosition(toPosition);
        
        if (existingGauge && existingGauge.id !== gauge.dataset.gaugeId) {
            // Collision - offer swap
            this.updateAriaLiveRegion(`Position ${toPosition} occupied by ${existingGauge.id}. Press Enter to swap positions.`);
            gauge.dataset.pendingSwapPosition = toPosition;
        } else {
            // Clear move
            this.moveGaugeToPosition(gauge.dataset.gaugeId, fromPosition, toPosition);
            this.renderDashboard();
            this.markUnsavedChanges();
            this.updateAriaLiveRegion(`Gauge moved to position ${toPosition}.`);
            
            // Update focus to new position
            setTimeout(() => {
                const newGaugeElement = document.querySelector(`[data-gauge-id="${gauge.dataset.gaugeId}"]`);
                if (newGaugeElement) {
                    newGaugeElement.focus();
                }
            }, 100);
        }
    }

    confirmKeyboardSelection(gauge) {
        const pendingSwapPosition = gauge.dataset.pendingSwapPosition;
        
        if (pendingSwapPosition) {
            // Perform swap
            const currentPosition = parseInt(gauge.dataset.position);
            this.swapGaugePositions(gauge.dataset.gaugeId, currentPosition, parseInt(pendingSwapPosition));
            this.renderDashboard();
            this.markUnsavedChanges();
            this.updateAriaLiveRegion(`Gauges swapped. ${gauge.dataset.gaugeId} now at position ${pendingSwapPosition}.`);
            delete gauge.dataset.pendingSwapPosition;
        }
        
        // Clear selection
        gauge.classList.remove('keyboard-selected');
        gauge.setAttribute('aria-selected', 'false');
        gauge.style.outline = '';
    }

    cancelKeyboardSelection(gauge) {
        gauge.classList.remove('keyboard-selected');
        gauge.setAttribute('aria-selected', 'false');
        gauge.style.outline = '';
        delete gauge.dataset.pendingSwapPosition;
        this.updateAriaLiveRegion(`Selection cancelled.`);
    }

    getKeyboardNavigationMessage(key, gauge, newPosition) {
        switch (key) {
            case 'ArrowLeft':
            case 'ArrowRight':
            case 'ArrowUp':
            case 'ArrowDown':
                return `Moving to position ${newPosition}`;
            case 'Enter':
                return 'Position confirmed';
            case 'Escape':
                return 'Movement cancelled';
            default:
                return '';
        }
    }

    updateAriaLiveRegion(message) {
        let liveRegion = document.getElementById('drag-drop-announcements');
        
        if (!liveRegion) {
            liveRegion = document.createElement('div');
            liveRegion.id = 'drag-drop-announcements';
            liveRegion.setAttribute('aria-live', 'polite');
            liveRegion.setAttribute('aria-atomic', 'true');
            liveRegion.style.position = 'absolute';
            liveRegion.style.left = '-10000px';
            liveRegion.style.width = '1px';
            liveRegion.style.height = '1px';
            liveRegion.style.overflow = 'hidden';
            document.body.appendChild(liveRegion);
        }
        
        liveRegion.textContent = message;
        console.log('🔊 Screen reader announcement:', message);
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
        errorCard.textContent = '';
        const errorDiv = document.createElement('div');
        errorDiv.className = 'error';
        errorDiv.textContent = `Error creating gauge ${gaugeId}: ${error.message}`;
        errorCard.appendChild(errorDiv);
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

    async addGauge() {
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

        // Try to automatically assign pins using I2C expansion if available
        const pins = await this.getNextAvailablePins();
        
        this.currentConfig.gauges[newId] = {
            name: `New Gauge`,
            pid: '',
            unit: '',
            minValue: 0,
            maxValue: 100,
            pins: pins,
            position: nextPosition
        };

        this.markUnsavedChanges();
        this.renderDashboard();
        
        // Show notification about pin assignment
        if (pins.source === 'i2c') {
            this.updateStatus(`Gauge added at position ${nextPosition} with I2C pins (unsaved)`, 'success');
        } else if (pins.source === 'arduino') {
            this.updateStatus(`Gauge added at position ${nextPosition} with Arduino pins (unsaved)`, 'warning');
        } else {
            this.updateStatus(`Gauge added at position ${nextPosition} - manual pin assignment required (unsaved)`, 'warning');
        }
    }

    async getNextAvailablePins() {
        try {
            // First try to get pins from I2C expansion
            if (window.i2cInterface && window.i2cInterface.expanders.size > 0) {
                const result = await window.electronAPI.i2cExpansion.assignPins({
                    purpose: 'gauge',
                    pinsRequired: 4,
                    preferredExpander: null // Let the system choose
                });

                if (result.success) {
                    return {
                        a1: `I2C_${result.expander}_${result.pins[0]}`,
                        a2: `I2C_${result.expander}_${result.pins[1]}`,
                        b1: `I2C_${result.expander}_${result.pins[2]}`,
                        b2: `I2C_${result.expander}_${result.pins[3]}`,
                        source: 'i2c',
                        expander: result.expander
                    };
                }
            }

            // Fall back to Arduino pins
            const availableArduinoPins = this.getAvailableArduinoPins();
            if (availableArduinoPins.length >= 4) {
                return {
                    a1: availableArduinoPins[0],
                    a2: availableArduinoPins[1],
                    b1: availableArduinoPins[2],
                    b2: availableArduinoPins[3],
                    source: 'arduino'
                };
            }

            // No pins available - return empty assignment
            return {
                a1: '',
                a2: '',
                b1: '',
                b2: '',
                source: 'manual'
            };

        } catch (error) {
            console.error('Error getting available pins:', error);
            return {
                a1: '',
                a2: '',
                b1: '',
                b2: '',
                source: 'manual'
            };
        }
    }

    getAvailableArduinoPins() {
        if (!this.currentConfig || !this.currentConfig.gauges) return [];

        // Standard Arduino pins used for gauge control
        const allArduinoPins = [
            '2', '3', '4', '5', '6', '7', '8', '9', '10', '11', '12', '13',
            'A0', 'A1', 'A2', 'A3', 'A4', 'A5', 'A6', 'A7', 'A8', 'A9', 'A10', 'A11',
            '22', '23', '24', '25', '26', '27', '28', '29', '30', '31', '32', '33', '34', '35'
        ];

        // Get used pins from current configuration
        const usedPins = new Set();
        Object.values(this.currentConfig.gauges).forEach(gauge => {
            if (gauge.pins) {
                Object.values(gauge.pins).forEach(pin => {
                    if (pin && !pin.startsWith('I2C_')) {
                        usedPins.add(pin);
                    }
                });
            }
        });

        return allArduinoPins.filter(pin => !usedPins.has(pin));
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

    /**
     * Duplicate an existing gauge configuration
     */
    async duplicateGauge(sourceGaugeId) {
        if (!this.currentConfig || !this.currentConfig.gauges || !this.currentConfig.gauges[sourceGaugeId]) {
            this.updateStatus('Error: Source gauge not found', 'error');
            return;
        }

        try {
            // Get the source gauge configuration
            const sourceGauge = this.currentConfig.gauges[sourceGaugeId];
            
            // Generate a new unique gauge ID
            const newGaugeId = this.generateUniqueGaugeId();
            
            // Deep copy the source gauge configuration
            const duplicatedGauge = JSON.parse(JSON.stringify(sourceGauge));
            
            // Modify the copied gauge
            duplicatedGauge.name = `${duplicatedGauge.name} (Copy)`;
            
            // Find the next available position
            const existingPositions = Object.values(this.currentConfig.gauges)
                .filter(g => g.enabled !== false)
                .map(g => parseInt(g.position) || 1);
            
            let nextPosition = 1;
            while (existingPositions.includes(nextPosition) && nextPosition <= 12) {
                nextPosition++;
            }
            
            // If all positions are taken, use position 1 and let the render method handle overlaps
            if (nextPosition > 12) nextPosition = 1;
            duplicatedGauge.position = nextPosition;
            
            // Get new available pins to avoid conflicts
            const newPins = this.getNextAvailablePins(4);
            if (newPins.length >= 4) {
                duplicatedGauge.pins = {
                    a1: newPins[0],
                    a2: newPins[1],
                    b1: newPins[2],
                    b2: newPins[3]
                };
            } else {
                // Clear pins if not enough available - user will need to assign manually
                duplicatedGauge.pins = {
                    a1: null,
                    a2: null,
                    b1: null,
                    b2: null
                };
            }
            
            // Add the duplicated gauge to the configuration
            this.currentConfig.gauges[newGaugeId] = duplicatedGauge;
            
            // Mark changes and update UI
            this.markUnsavedChanges();
            this.renderDashboard();
            this.updateStatus(`Gauge duplicated as "${duplicatedGauge.name}" at position ${nextPosition}`, 'success');
            
        } catch (error) {
            console.error('Error duplicating gauge:', error);
            this.updateStatus(`Error duplicating gauge: ${error.message}`, 'error');
        }
    }

    /**
     * Export individual gauge configuration to file
     */
    async exportGaugeConfiguration(gaugeId) {
        if (!this.currentConfig || !this.currentConfig.gauges || !this.currentConfig.gauges[gaugeId]) {
            this.updateStatus('Error: Gauge not found for export', 'error');
            return;
        }

        try {
            const gaugeConfig = this.currentConfig.gauges[gaugeId];
            
            // Create export object with metadata
            const exportData = {
                version: "1.0",
                type: "gauge-configuration",
                exportDate: new Date().toISOString(),
                sourceGaugeId: gaugeId,
                gauge: {
                    [gaugeId]: gaugeConfig
                },
                // Include calculated PIDs if the gauge uses any
                calculatedPIDs: this.getCalculatedPidsForGauge(gaugeConfig)
            };

            // Send to main process for YAML conversion and saving
            const fileName = `${gaugeConfig.name || gaugeId}_gauge_config.yaml`;
            const result = await gaugeForgeAPI.file.save({
                title: 'Export Gauge Configuration',
                defaultPath: fileName,
                filters: [
                    { name: 'YAML Files', extensions: ['yaml', 'yml'] },
                    { name: 'All Files', extensions: ['*'] }
                ]
            });

            if (result.success && !result.cancelled) {
                // Convert to YAML and write file via main process
                const writeResult = await gaugeForgeAPI.config.exportGaugeConfig(result.filePath, exportData);
                
                if (writeResult.success) {
                    this.updateStatus(`Gauge configuration exported to: ${result.filePath}`, 'success');
                } else {
                    this.updateStatus(`Error writing export file: ${writeResult.error}`, 'error');
                }
            }

        } catch (error) {
            console.error('Error exporting gauge configuration:', error);
            this.updateStatus(`Error exporting gauge: ${error.message}`, 'error');
        }
    }

    /**
     * Get calculated PIDs used by a specific gauge
     */
    getCalculatedPidsForGauge(gaugeConfig) {
        if (!gaugeConfig.pid || !gaugeConfig.pid.startsWith('calc:')) {
            return {};
        }

        const calculatedPidId = gaugeConfig.pid.replace('calc:', '');
        const calculatedPid = this.calculatedPids.find(pid => pid.id === calculatedPidId);
        
        if (calculatedPid) {
            return {
                [calculatedPidId]: calculatedPid
            };
        }

        return {};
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
            const isCustom = pid.custom === true || pid.source === 'custom';
            return `
                <tr class="pid-row" data-context-menu="pid" data-pid-id="${code}" data-custom="${isCustom}" data-command="${pid.command || ''}" data-formula="${pid.formula || ''}" data-units="${pid.unit || ''}">
                    <td><span class="pid-code">${code}</span></td>
                    <td class="pid-name">${pid.name || 'N/A'}</td>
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
        const safeType = String(type).replace(/[^a-zA-Z0-9-_]/g, '');
        statusElement.textContent = '';
        const indicator = document.createElement('span');
        indicator.className = `status-indicator status-${safeType}`;
        statusElement.appendChild(indicator);
        statusElement.appendChild(document.createTextNode(message));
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
        const tsSpan = document.createElement('span');
        tsSpan.className = 'timestamp';
        tsSpan.textContent = `[${timestamp}]`;
        logEntry.appendChild(tsSpan);
        logEntry.appendChild(document.createTextNode(` ${message}`));
        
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
        const tsSpan = document.createElement('span');
        tsSpan.className = 'timestamp';
        tsSpan.textContent = `[${timestamp}]`;
        logEntry.appendChild(tsSpan);
        logEntry.appendChild(document.createTextNode(` ${message}`));
        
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
            } else if (action === 'duplicate') {
                await app.duplicateGauge(gaugeId);
            } else if (action === 'export') {
                await app.exportGaugeConfiguration(gaugeId);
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

// ========================================================================
// AUTO-DISCOVERY FUNCTIONALITY
// ========================================================================

class AutoDiscoveryManager {
    constructor() {
        this.isDiscovering = false;
        this.discoveryStartTime = null;
        this.discoveryTimer = null;
        this.currentResults = null;
        this.cleanupListeners = [];
        this.pollingInterval = null;
        
        this.initializeEventListeners();
    }

    /**
     * Cleanup resources when manager is destroyed
     */
    destroy() {
        // Cleanup event listeners
        if (this.cleanupListeners) {
            this.cleanupListeners.forEach(cleanup => {
                if (typeof cleanup === 'function') {
                    cleanup();
                }
            });
            this.cleanupListeners = [];
        }
        
        // Stop polling
        this.stopPolling();
        
        // Clear discovery timer
        if (this.discoveryTimer) {
            clearTimeout(this.discoveryTimer);
            this.discoveryTimer = null;
        }
    }

    initializeEventListeners() {
        // Discovery control buttons
        document.getElementById('start-discovery')?.addEventListener('click', () => this.startDiscovery());
        document.getElementById('stop-discovery')?.addEventListener('click', () => this.stopDiscovery());
        document.getElementById('clear-discovery')?.addEventListener('click', () => this.clearResults());
        
        // Results actions
        document.getElementById('export-discovery-results')?.addEventListener('click', () => this.exportResults());
        document.getElementById('add-discovered-pids')?.addEventListener('click', () => this.addPIDsToConfig());
        
        // PID category tabs
        document.querySelectorAll('.pid-tab-btn').forEach(btn => {
            btn.addEventListener('click', (e) => this.switchPIDCategory(e.target.dataset.category));
        });

        // IPC event listeners for auto-discovery events from main process
        // Using secure gaugeForgeAPI instead of direct ipcRenderer
        
        if (window.gaugeForgeAPI && window.gaugeForgeAPI.autoDiscovery) {
            // Setup secure IPC event listeners through the preload bridge
            try {
                if (window.gaugeForgeAPI.autoDiscovery.onProgressUpdate) {
                    window.gaugeForgeAPI.autoDiscovery.onProgressUpdate((data) => {
                        this.updateDiscoveryProgress(data);
                    });
                }
                
                if (window.gaugeForgeAPI.autoDiscovery.onPIDDiscovered) {
                    window.gaugeForgeAPI.autoDiscovery.onPIDDiscovered((pidData) => {
                        this.addDiscoveredPID(pidData);
                    });
                }
                
                if (window.gaugeForgeAPI.autoDiscovery.onDiscoveryComplete) {
                    window.gaugeForgeAPI.autoDiscovery.onDiscoveryComplete((results) => {
                        this.handleDiscoveryComplete(results);
                    });
                }
            } catch (error) {
                console.error('Failed to setup auto-discovery IPC listeners:', error);
            }
        } else {
            console.warn('⚠️  Auto-discovery IPC events need to be implemented in secure API');
        }
            /*
            gaugeForgeAPI.on.autoDiscoveryStarted?.((data) => this.onDiscoveryStarted(data));
            gaugeForgeAPI.on.vehicleIdentified?.((data) => this.onVehicleIdentified(data));
            gaugeForgeAPI.on.standardPidsDiscovered?.((data) => this.onStandardPIDsDiscovered(data));
            gaugeForgeAPI.on.manufacturerPidsDiscovered?.((data) => this.onManufacturerPIDsDiscovered(data));
            gaugeForgeAPI.on.adaptivePidsDiscovered?.((data) => this.onAdaptivePIDsDiscovered(data));
            gaugeForgeAPI.on.autoDiscoveryCompleted?.((data) => this.onDiscoveryCompleted(data));
            */
        }
        
        // Use secure gaugeForgeAPI event listeners
        if (window.gaugeForgeAPI && window.gaugeForgeAPI.on) {
            console.info('✅ Setting up secure auto-discovery event listeners');
            
            // Setup event listeners using the secure API
            this.cleanupListeners = [
                window.gaugeForgeAPI.on.autoDiscoveryStarted?.(data => this.onDiscoveryStarted(data)),
                window.gaugeForgeAPI.on.autoDiscoveryProgress?.(progress => this.updateProgress(progress)),
                window.gaugeForgeAPI.on.autoDiscoveryError?.(error => this.onDiscoveryError(error)),
                window.gaugeForgeAPI.on.autoDiscoveryCompleted?.(data => this.onDiscoveryCompleted(data)),
                window.gaugeForgeAPI.on.pidDiscovered?.(pidInfo => this.onPIDDiscovered(pidInfo))
            ].filter(Boolean); // Remove any undefined listeners
            
        } else {
            console.warn('⚠️  GaugeForge API not fully available, using polling fallback');
            // Temporary fallback - use polling for auto-discovery status
            this.setupAutoDiscoveryPolling();
        }
    }

    /**
     * Setup polling for auto-discovery status (temporary fallback)
     */
    setupAutoDiscoveryPolling() {
        // This is a temporary solution until proper IPC events are implemented
        this.pollingInterval = setInterval(async () => {
            if (this.isDiscovering && window.gaugeForgeAPI?.obd?.getStatus) {
                try {
                    const status = await window.gaugeForgeAPI.obd.getStatus();
                    if (status.discovery) {
                        this.updateProgress(status.discovery.progress || 0);
                        
                        if (status.discovery.completed) {
                            this.onDiscoveryCompleted(status.discovery.results);
                            this.stopPolling();
                        }
                        
                        if (status.discovery.error) {
                            this.onDiscoveryError(status.discovery.error);
                            this.stopPolling();
                        }
                    }
                } catch (error) {
                    console.warn('Auto-discovery polling failed:', error);
                }
            }
        }, 1000);
    }
    
    /**
     * Stop auto-discovery polling
     */
    stopPolling() {
        if (this.pollingInterval) {
            clearInterval(this.pollingInterval);
            this.pollingInterval = null;
        }

    async startDiscovery() {
        if (this.isDiscovering) return;
        
        // Gather form data
        const vehicleInfo = {
            manufacturer: document.getElementById('discovery-manufacturer').value || null,
            model: document.getElementById('discovery-model').value || null,
            year: document.getElementById('discovery-year').value ? parseInt(document.getElementById('discovery-year').value) : null,
            engine: document.getElementById('discovery-engine').value || null,
            vin: document.getElementById('discovery-vin').value || null
        };

        const options = {
            enableVINDecoding: document.getElementById('enable-vin-decoding').checked,
            enableManufacturerScanning: document.getElementById('enable-manufacturer-scanning').checked,
            enableAdaptiveScanning: document.getElementById('enable-adaptive-scanning').checked
        };

        try {
            // Send start discovery command to main process
            await ipcRenderer.invoke('start-auto-discovery', { vehicleInfo, options });
            
        } catch (error) {
            console.error('Failed to start auto-discovery:', error);
            this.showError(`Failed to start discovery: ${error.message}`);
        }
    }

    stopDiscovery() {
        if (!this.isDiscovering) return;
        
        try {
            ipcRenderer.invoke('stop-auto-discovery');
        } catch (error) {
            console.error('Failed to stop auto-discovery:', error);
        }
    }

    clearResults() {
        // Reset UI state
        document.getElementById('discovery-progress').style.display = 'none';
        document.getElementById('discovery-results').style.display = 'none';
        
        // Clear results data
        this.currentResults = null;
        
        // Reset progress
        this.updateProgress({ progress: 0, currentAction: 'Ready' });
        
        console.log('Discovery results cleared');
    }

    onDiscoveryStarted(data) {
        this.isDiscovering = true;
        this.discoveryStartTime = Date.now();
        
        // Update UI
        document.getElementById('start-discovery').disabled = true;
        document.getElementById('stop-discovery').disabled = false;
        document.getElementById('discovery-progress').style.display = 'block';
        document.getElementById('discovery-results').style.display = 'none';
        
        // Start timer
        this.startTimer();
        
        this.updateProgress({ 
            progress: 0, 
            currentAction: 'Initializing discovery...',
            phase: 'Initializing'
        });
        
        console.log('Auto-discovery started:', data);
    }

    onVehicleIdentified(vehicleInfo) {
        this.updateVehicleInfoDisplay(vehicleInfo);
        this.updateProgress({ 
            progress: 20, 
            currentAction: `Vehicle identified: ${vehicleInfo.manufacturer || 'Unknown'} ${vehicleInfo.model || ''}`,
            phase: 'Vehicle Identification'
        });
        
        console.log('Vehicle identified:', vehicleInfo);
    }

    onStandardPIDsDiscovered(pids) {
        this.updateProgress({ 
            progress: 50, 
            currentAction: `Found ${pids.length} standard PIDs`,
            phase: 'Standard PID Discovery'
        });
        
        console.log('Standard PIDs discovered:', pids.length);
    }

    onManufacturerPIDsDiscovered(pids) {
        this.updateProgress({ 
            progress: 75, 
            currentAction: `Found ${pids.length} manufacturer-specific PIDs`,
            phase: 'Manufacturer PID Discovery'
        });
        
        console.log('Manufacturer PIDs discovered:', pids.length);
    }

    onAdaptivePIDsDiscovered(pids) {
        this.updateProgress({ 
            progress: 90, 
            currentAction: `Found ${pids.length} adaptive PIDs`,
            phase: 'Adaptive Discovery'
        });
        
        console.log('Adaptive PIDs discovered:', pids.length);
    }

    onDiscoveryCompleted(results) {
        this.isDiscovering = false;
        this.currentResults = results;
        
        // Update UI
        document.getElementById('start-discovery').disabled = false;
        document.getElementById('stop-discovery').disabled = true;
        
        this.updateProgress({ 
            progress: 100, 
            currentAction: 'Discovery completed!',
            phase: 'Completed'
        });
        
        // Stop timer
        this.stopTimer();
        
        // Show results
        this.displayResults(results);
        
        console.log('Auto-discovery completed:', results);
    }

    onDiscoveryError(error) {
        this.isDiscovering = false;
        
        // Update UI
        document.getElementById('start-discovery').disabled = false;
        document.getElementById('stop-discovery').disabled = true;
        
        this.stopTimer();
        this.showError(`Discovery failed: ${error.message || error}`);
        
        console.error('Auto-discovery error:', error);
    }

    onPIDDiscovered(pidInfo) {
        // Update real-time discovery status
        const foundElement = document.getElementById('discovery-found');
        if (foundElement) {
            const currentCount = parseInt(foundElement.textContent.split(' ')[0]) || 0;
            foundElement.textContent = `${currentCount + 1} PIDs found`;
        }
    }

    updateProgress({ progress, currentAction, phase, found }) {
        // Update progress bar
        const progressFill = document.getElementById('discovery-progress-fill');
        if (progressFill) {
            progressFill.style.width = `${progress}%`;
        }
        
        // Update current action
        const actionElement = document.getElementById('discovery-current-action');
        if (actionElement && currentAction) {
            actionElement.textContent = currentAction;
        }
        
        // Update phase
        const phaseElement = document.getElementById('discovery-phase');
        if (phaseElement && phase) {
            phaseElement.textContent = phase;
        }
        
        // Update found count
        if (found !== undefined) {
            const foundElement = document.getElementById('discovery-found');
            if (foundElement) {
                foundElement.textContent = `${found} PIDs found`;
            }
        }
    }

    startTimer() {
        this.discoveryTimer = setInterval(() => {
            if (this.discoveryStartTime) {
                const elapsed = Date.now() - this.discoveryStartTime;
                const minutes = Math.floor(elapsed / 60000);
                const seconds = Math.floor((elapsed % 60000) / 1000);
                const timeString = `${minutes.toString().padStart(2, '0')}:${seconds.toString().padStart(2, '0')}`;
                
                const timeElement = document.getElementById('discovery-time');
                if (timeElement) {
                    timeElement.textContent = timeString;
                }
            }
        }, 1000);
    }

    stopTimer() {
        if (this.discoveryTimer) {
            clearInterval(this.discoveryTimer);
            this.discoveryTimer = null;
        }
    }

    updateVehicleInfoDisplay(vehicleInfo) {
        const container = document.getElementById('vehicle-info-display');
        if (!container) return;
        
        container.innerHTML = `
            <div class="vehicle-info-grid">
                <div class="info-item">
                    <div class="info-label">Manufacturer</div>
                    <div class="info-value">${vehicleInfo.manufacturer || 'Unknown'}</div>
                </div>
                <div class="info-item">
                    <div class="info-label">Model</div>
                    <div class="info-value">${vehicleInfo.model || 'Unknown'}</div>
                </div>
                <div class="info-item">
                    <div class="info-label">Year</div>
                    <div class="info-value">${vehicleInfo.year || 'Unknown'}</div>
                </div>
                <div class="info-item">
                    <div class="info-label">Engine</div>
                    <div class="info-value">${vehicleInfo.engine || 'Unknown'}</div>
                </div>
                <div class="info-item">
                    <div class="info-label">VIN</div>
                    <div class="info-value">${vehicleInfo.vin || 'Not available'}</div>
                </div>
                <div class="info-item">
                    <div class="info-label">Protocol</div>
                    <div class="info-value">${vehicleInfo.obdProtocol?.type || 'Unknown'}</div>
                </div>
            </div>
        `;
    }

    displayResults(results) {
        // Show results section
        document.getElementById('discovery-results').style.display = 'block';
        
        // Update vehicle info
        this.updateVehicleInfoDisplay(results.vehicleInfo);
        
        // Update PID lists
        this.updatePIDLists(results.supportedPIDs);
        
        // Update summary
        this.updateSummary(results.discoveryMetrics, results.supportedPIDs);
    }

    updatePIDLists(supportedPIDs) {
        // Update standard PIDs
        const standardContainer = document.querySelector('#standard-pids-list .pid-list-container');
        if (standardContainer) {
            standardContainer.innerHTML = this.renderPIDList(supportedPIDs.standard || [], 'Standard');
        }
        
        // Update manufacturer PIDs
        const manufacturerContainer = document.querySelector('#manufacturer-pids-list .pid-list-container');
        if (manufacturerContainer) {
            manufacturerContainer.innerHTML = this.renderPIDList(supportedPIDs.manufacturer || [], 'Manufacturer');
        }
        
        // Update all PIDs
        const allContainer = document.querySelector('#all-pids-list .pid-list-container');
        if (allContainer) {
            allContainer.innerHTML = this.renderPIDList(supportedPIDs.all || [], 'All');
        }
    }

    renderPIDList(pids, category) {
        if (!pids || pids.length === 0) {
            return `
                <div class="empty-results">
                    <div class="empty-results-icon">📭</div>
                    <p>No ${category.toLowerCase()} PIDs found</p>
                </div>
            `;
        }
        
        return pids.map(pid => {
            // Get PID info from manufacturer library if available
            const pidInfo = this.getPIDInfo(pid);
            
            return `
                <div class="pid-item">
                    <div class="pid-header">
                        <div class="pid-code">${pid}</div>
                        <div class="pid-category-tag">${pidInfo.category || 'General'}</div>
                    </div>
                    <div class="pid-name">${pidInfo.name || 'Unknown PID'}</div>
                    <div class="pid-description">${pidInfo.description || 'No description available'}</div>
                    <div class="pid-details">
                        ${pidInfo.unit ? `<span class="pid-unit">Unit: ${pidInfo.unit}</span>` : ''}
                        ${pidInfo.range ? `<span class="pid-range">Range: ${pidInfo.range[0]}-${pidInfo.range[1]}</span>` : ''}
                    </div>
                </div>
            `;
        }).join('');
    }

    getPIDInfo(pidCode) {
        // This would typically query the manufacturer library
        // For now, return basic info based on common PIDs
        const standardPIDs = {
            '010C': { name: 'Engine RPM', description: 'Engine revolution per minute', unit: 'rpm', category: 'Engine', range: [0, 8000] },
            '010D': { name: 'Vehicle Speed', description: 'Vehicle speed sensor', unit: 'km/h', category: 'Vehicle', range: [0, 255] },
            '0105': { name: 'Coolant Temperature', description: 'Engine coolant temperature', unit: '°C', category: 'Engine', range: [-40, 215] },
            '0104': { name: 'Engine Load', description: 'Calculated engine load value', unit: '%', category: 'Engine', range: [0, 100] },
            '0110': { name: 'MAF Airflow', description: 'Mass airflow rate', unit: 'g/s', category: 'Engine', range: [0, 655.35] }
        };
        
        return standardPIDs[pidCode] || { 
            name: `PID ${pidCode}`, 
            description: 'Custom or manufacturer-specific PID',
            category: 'Custom'
        };
    }

    updateSummary(metrics, supportedPIDs) {
        const summaryContainer = document.getElementById('discovery-summary');
        if (!summaryContainer) return;
        
        summaryContainer.innerHTML = `
            <div class="summary-grid">
                <div class="summary-item">
                    <div class="summary-value">${supportedPIDs.all?.length || 0}</div>
                    <div class="summary-label">Total PIDs</div>
                </div>
                <div class="summary-item">
                    <div class="summary-value">${supportedPIDs.standard?.length || 0}</div>
                    <div class="summary-label">Standard PIDs</div>
                </div>
                <div class="summary-item">
                    <div class="summary-value">${supportedPIDs.manufacturer?.length || 0}</div>
                    <div class="summary-label">Manufacturer PIDs</div>
                </div>
                <div class="summary-item">
                    <div class="summary-value">${Math.round(metrics.totalTime / 1000)}s</div>
                    <div class="summary-label">Discovery Time</div>
                </div>
            </div>
        `;
    }

    switchPIDCategory(category) {
        // Update tab buttons
        document.querySelectorAll('.pid-tab-btn').forEach(btn => {
            btn.classList.toggle('active', btn.dataset.category === category);
        });
        
        // Update content panels
        document.querySelectorAll('.pid-category').forEach(panel => {
            panel.classList.toggle('active', panel.id === `${category}-pids-list`);
        });
    }

    async exportResults() {
        if (!this.currentResults) {
            this.showError('No results to export');
            return;
        }
        
        try {
            await ipcRenderer.invoke('export-discovery-results', this.currentResults);
        } catch (error) {
            console.error('Failed to export results:', error);
            this.showError(`Export failed: ${error.message}`);
        }
    }

    async addPIDsToConfig() {
        if (!this.currentResults) {
            this.showError('No PIDs to add');
            return;
        }
        
        try {
            // This would integrate with the main configuration system
            // For now, just show a success message
            alert(`${this.currentResults.supportedPIDs.all.length} PIDs ready to be added to configuration`);
        } catch (error) {
            console.error('Failed to add PIDs:', error);
            this.showError(`Failed to add PIDs: ${error.message}`);
        }
    }

    showError(message) {
        // Show error in progress section or create alert
        const actionElement = document.getElementById('discovery-current-action');
        if (actionElement) {
            actionElement.textContent = `Error: ${message}`;
            actionElement.style.color = 'var(--gf-accent)';
            setTimeout(() => {
                actionElement.style.color = '';
            }, 5000);
        } else {
            alert(message);
        }
    }
}

// ===== I2C EXPANSION MANAGER =====

class I2CExpansionInterface {
    constructor() {
        this.expanders = new Map();
        this.selectedAddress = null;
        this.selectedStrategy = 'sequential';
        this.initializeEventHandlers();
        this.loadExpanders();
    }

    async loadExpanders() {
        try {
            const result = await window.electronAPI.i2cExpansion.getExpanders();
            if (result.success) {
                this.updateExpandersDisplay(result.expanders);
            }
        } catch (error) {
            console.error('Failed to load I2C expanders:', error);
        }
    }

    initializeEventHandlers() {
        // Add expander button
        const addExpanderBtn = document.getElementById('add-expander-btn');
        if (addExpanderBtn) {
            addExpanderBtn.addEventListener('click', () => this.showAddExpanderModal());
        }

        // Scan I2C bus button
        const scanBusBtn = document.getElementById('scan-i2c-bus');
        if (scanBusBtn) {
            scanBusBtn.addEventListener('click', () => this.scanI2CBus());
        }

        // Auto-discovery button
        const autoDiscoveryBtn = document.getElementById('auto-discovery-expanders');
        if (autoDiscoveryBtn) {
            autoDiscoveryBtn.addEventListener('click', () => this.autoDiscoverExpanders());
        }

        // Generate Arduino code button
        const generateCodeBtn = document.getElementById('generate-arduino-code');
        if (generateCodeBtn) {
            generateCodeBtn.addEventListener('click', () => this.generateArduinoCode());
        }

        // Modal event handlers
        this.setupModalHandlers();
    }

    setupModalHandlers() {
        const modal = document.getElementById('add-expander-modal');
        const closeBtn = modal?.querySelector('.close-modal');
        const cancelBtn = document.getElementById('cancel-add-expander');
        const confirmBtn = document.getElementById('confirm-add-expander');

        if (closeBtn) closeBtn.addEventListener('click', () => this.hideAddExpanderModal());
        if (cancelBtn) cancelBtn.addEventListener('click', () => this.hideAddExpanderModal());
        if (confirmBtn) confirmBtn.addEventListener('click', () => this.confirmAddExpander());

        // Address selection
        const addressGrid = document.querySelector('.address-selection-grid');
        if (addressGrid) {
            addressGrid.addEventListener('click', (e) => {
                if (e.target.classList.contains('address-option') && !e.target.classList.contains('unavailable')) {
                    this.selectAddress(e.target.dataset.address);
                }
            });
        }

        // Strategy selection
        const strategyOptions = document.querySelector('.strategy-options');
        if (strategyOptions) {
            strategyOptions.addEventListener('click', (e) => {
                if (e.target.classList.contains('strategy-option')) {
                    this.selectStrategy(e.target.dataset.strategy);
                }
            });
        }
    }

    showAddExpanderModal() {
        const modal = document.getElementById('add-expander-modal');
        if (modal) {
            modal.style.display = 'block';
            this.updateAvailableAddresses();
        }
    }

    hideAddExpanderModal() {
        const modal = document.getElementById('add-expander-modal');
        if (modal) {
            modal.style.display = 'none';
            this.selectedAddress = null;
            this.selectedStrategy = 'sequential';
            this.resetModalState();
        }
    }

    resetModalState() {
        // Reset address selection
        document.querySelectorAll('.address-option').forEach(option => {
            option.classList.remove('selected');
        });

        // Reset strategy selection
        document.querySelectorAll('.strategy-option').forEach(option => {
            option.classList.remove('selected');
            if (option.dataset.strategy === 'sequential') {
                option.classList.add('selected');
            }
        });
    }

    updateAvailableAddresses() {
        const usedAddresses = Array.from(this.expanders.keys());
        document.querySelectorAll('.address-option').forEach(option => {
            const address = option.dataset.address;
            if (usedAddresses.includes(address)) {
                option.classList.add('unavailable');
            } else {
                option.classList.remove('unavailable');
            }
        });
    }

    selectAddress(address) {
        this.selectedAddress = address;
        document.querySelectorAll('.address-option').forEach(option => {
            option.classList.remove('selected');
        });
        document.querySelector(`[data-address="${address}"]`).classList.add('selected');
    }

    selectStrategy(strategy) {
        this.selectedStrategy = strategy;
        document.querySelectorAll('.strategy-option').forEach(option => {
            option.classList.remove('selected');
        });
        document.querySelector(`[data-strategy="${strategy}"]`).classList.add('selected');
    }

    async confirmAddExpander() {
        if (!this.selectedAddress) {
            this.showNotification('Please select an I2C address', 'error');
            return;
        }

        try {
            const result = await window.electronAPI.i2cExpansion.addExpander({
                address: this.selectedAddress,
                pinAllocationStrategy: this.selectedStrategy
            });

            if (result.success) {
                this.showNotification('I2C expander added successfully', 'success');
                this.hideAddExpanderModal();
                this.loadExpanders();
            } else {
                this.showNotification(result.error || 'Failed to add expander', 'error');
            }
        } catch (error) {
            console.error('Error adding expander:', error);
            this.showNotification('Failed to add expander', 'error');
        }
    }

    async scanI2CBus() {
        try {
            const result = await window.electronAPI.i2cExpansion.scanBus();
            if (result.success) {
                this.showNotification(`Found ${result.devices.length} I2C device(s)`, 'success');
                this.displayScanResults(result.devices);
            } else {
                this.showNotification(result.error || 'Bus scan failed', 'error');
            }
        } catch (error) {
            console.error('Bus scan error:', error);
            this.showNotification('Bus scan failed', 'error');
        }
    }

    async autoDiscoverExpanders() {
        try {
            const result = await window.electronAPI.i2cExpansion.autoDiscover();
            if (result.success) {
                this.showNotification(`Auto-discovered ${result.discovered.length} expander(s)`, 'success');
                this.loadExpanders();
            } else {
                this.showNotification(result.error || 'Auto-discovery failed', 'error');
            }
        } catch (error) {
            console.error('Auto-discovery error:', error);
            this.showNotification('Auto-discovery failed', 'error');
        }
    }

    async removeExpander(address) {
        if (confirm(`Remove I2C expander at address ${address}?`)) {
            try {
                const result = await window.electronAPI.i2cExpansion.removeExpander(address);
                if (result.success) {
                    this.showNotification('Expander removed successfully', 'success');
                    this.loadExpanders();
                } else {
                    this.showNotification(result.error || 'Failed to remove expander', 'error');
                }
            } catch (error) {
                console.error('Error removing expander:', error);
                this.showNotification('Failed to remove expander', 'error');
            }
        }
    }

    async generateArduinoCode() {
        try {
            const result = await window.electronAPI.i2cExpansion.generateArduinoCode();
            if (result.success) {
                this.showArduinoCodeModal(result.code);
            } else {
                this.showNotification(result.error || 'Code generation failed', 'error');
            }
        } catch (error) {
            console.error('Code generation error:', error);
            this.showNotification('Code generation failed', 'error');
        }
    }

    updateExpandersDisplay(expanders) {
        this.expanders = new Map(Object.entries(expanders));
        const grid = document.getElementById('i2c-expanders-grid');
        if (!grid) return;

        grid.innerHTML = '';

        for (const [address, expander] of this.expanders) {
            const card = this.createExpanderCard(address, expander);
            grid.appendChild(card);
        }

        // Update I2C status
        this.updateI2CStatus();
    }

    createExpanderCard(address, expander) {
        const card = document.createElement('div');
        card.className = `expander-card ${expander.connected ? 'active' : 'error'}`;

        const usedPins = expander.pinAssignments ? Object.keys(expander.pinAssignments).length : 0;
        const availablePins = 16 - usedPins;

        card.innerHTML = `
            <div class="expander-header">
                <h4 class="expander-title">MCP23017 @ ${address}</h4>
                <span class="expander-status ${expander.connected ? 'connected' : 'disconnected'}">
                    ${expander.connected ? 'Connected' : 'Disconnected'}
                </span>
            </div>
            <div class="expander-info">
                <div class="info-item">
                    <span class="info-label">Type:</span>
                    <span class="info-value">MCP23017</span>
                </div>
                <div class="info-item">
                    <span class="info-label">Address:</span>
                    <span class="info-value">${address}</span>
                </div>
                <div class="info-item">
                    <span class="info-label">Used Pins:</span>
                    <span class="info-value">${usedPins}/16</span>
                </div>
                <div class="info-item">
                    <span class="info-label">Available:</span>
                    <span class="info-value">${availablePins}</span>
                </div>
            </div>
            <div class="expander-pins-grid">
                ${this.createPinGrid(expander.pinAssignments)}
            </div>
            <div class="expander-actions">
                <button class="btn btn-danger btn-sm" onclick="window.i2cInterface.removeExpander('${address}')">
                    Remove
                </button>
                <button class="btn btn-secondary btn-sm" onclick="window.i2cInterface.testExpander('${address}')">
                    Test
                </button>
            </div>
        `;

        return card;
    }

    createPinGrid(pinAssignments = {}) {
        let html = '';
        for (let pin = 0; pin < 16; pin++) {
            const assignment = pinAssignments[pin];
            const className = assignment ? 'used' : 'available';
            const title = assignment ? `Pin ${pin}: ${assignment.purpose}` : `Pin ${pin}: Available`;
            
            html += `
                <div class="expander-pin ${className}" title="${title}">
                    ${pin}
                </div>
            `;
        }
        return html;
    }

    updateI2CStatus() {
        const indicator = document.querySelector('.i2c-status-indicator');
        const statusText = document.querySelector('.i2c-status-text');
        
        if (indicator && statusText) {
            const hasExpanders = this.expanders.size > 0;
            const hasConnected = Array.from(this.expanders.values()).some(e => e.connected);
            
            if (hasConnected) {
                indicator.classList.add('active');
                statusText.textContent = `${this.expanders.size} Expander(s) Active`;
            } else if (hasExpanders) {
                indicator.classList.remove('active');
                statusText.textContent = `${this.expanders.size} Expander(s) - No Connection`;
            } else {
                indicator.classList.remove('active');
                statusText.textContent = 'No I2C Expanders';
            }
        }
    }

    async testExpander(address) {
        try {
            const result = await window.electronAPI.i2cExpansion.testExpander(address);
            if (result.success) {
                this.showNotification(`Expander ${address} test passed`, 'success');
            } else {
                this.showNotification(`Expander ${address} test failed: ${result.error}`, 'error');
            }
        } catch (error) {
            console.error('Expander test error:', error);
            this.showNotification('Expander test failed', 'error');
        }
    }

    showArduinoCodeModal(code) {
        // Create modal if it doesn't exist
        let modal = document.getElementById('arduino-code-modal');
        if (!modal) {
            modal = document.createElement('div');
            modal.id = 'arduino-code-modal';
            modal.className = 'modal';
            modal.innerHTML = `
                <div class="modal-content">
                    <div class="modal-header">
                        <h3>Generated Arduino Code</h3>
                        <button class="close-modal">&times;</button>
                    </div>
                    <div class="modal-body">
                        <textarea id="arduino-code-text" readonly></textarea>
                        <div class="modal-actions">
                            <button id="copy-arduino-code" class="btn btn-primary">Copy to Clipboard</button>
                            <button id="save-arduino-code" class="btn btn-secondary">Save to File</button>
                        </div>
                    </div>
                </div>
            `;
            document.body.appendChild(modal);

            // Add event handlers
            modal.querySelector('.close-modal').addEventListener('click', () => {
                modal.style.display = 'none';
            });
            
            modal.querySelector('#copy-arduino-code').addEventListener('click', () => {
                const textarea = document.getElementById('arduino-code-text');
                textarea.select();
                document.execCommand('copy');
                this.showNotification('Code copied to clipboard', 'success');
            });
        }

        // Set code and show modal
        document.getElementById('arduino-code-text').value = code;
        modal.style.display = 'block';
    }

    displayScanResults(devices) {
        console.log('I2C Scan Results:', devices);
        // Could enhance this to show a dedicated results modal
    }

    showNotification(message, type = 'info') {
        // Reuse existing notification system if available
        if (window.showNotification) {
            window.showNotification(message, type);
        } else {
            console.log(`${type.toUpperCase()}: ${message}`);
        }
    }
}

// ===== PLATFORM MANAGEMENT INTERFACE =====

class PlatformInterface {
    constructor() {
        this.platforms = [];
        this.currentPlatform = null;
        this.initializeEventHandlers();
        this.loadPlatforms();
    }

    async loadPlatforms() {
        try {
            const result = await window.electronAPI.platformManager.getPlatforms();
            if (result.success) {
                this.platforms = result.platforms;
                this.currentPlatform = result.currentPlatform;
                this.updatePlatformDisplay();
                this.updateCurrentPlatformInfo();
            }
        } catch (error) {
            console.error('Failed to load platforms:', error);
        }
    }

    initializeEventHandlers() {
        // Platform actions
        const validateBtn = document.getElementById('validate-configuration-btn');
        const recommendedPinsBtn = document.getElementById('get-recommended-pins-btn');
        const generateCodeBtn = document.getElementById('generate-platform-code-btn');

        if (validateBtn) validateBtn.addEventListener('click', () => this.validateConfiguration());
        if (recommendedPinsBtn) recommendedPinsBtn.addEventListener('click', () => this.getRecommendedPins());
        if (generateCodeBtn) generateCodeBtn.addEventListener('click', () => this.generatePlatformCode());

        // Platform code modal handlers
        this.setupPlatformCodeModalHandlers();
    }

    setupPlatformCodeModalHandlers() {
        const modal = document.getElementById('platform-code-modal');
        const closeBtn = modal?.querySelector('.close-modal');
        const cancelBtn = document.getElementById('platform-code-cancel-btn');
        const copyBtn = document.getElementById('copy-platform-code-btn');

        if (closeBtn) closeBtn.addEventListener('click', () => this.hidePlatformCodeModal());
        if (cancelBtn) cancelBtn.addEventListener('click', () => this.hidePlatformCodeModal());
        if (copyBtn) copyBtn.addEventListener('click', () => this.copyPlatformCode());

        // Code tab switching
        const codeTabs = modal?.querySelectorAll('.code-tab');
        if (codeTabs) {
            codeTabs.forEach(tab => {
                tab.addEventListener('click', () => this.switchCodeTab(tab.dataset.tab));
            });
        }
    }

    updatePlatformDisplay() {
        const grid = document.getElementById('platform-grid');
        if (!grid) return;

        grid.innerHTML = '';

        this.platforms.forEach(platform => {
            const card = this.createPlatformCard(platform);
            grid.appendChild(card);
        });
    }

    createPlatformCard(platform) {
        const card = document.createElement('div');
        card.className = `platform-card ${platform.name === this.currentPlatform ? 'selected' : ''}`;
        card.onclick = () => this.selectPlatform(platform.name);

        const features = platform.features.map(feature => 
            `<span class="feature-tag ${feature}">${feature}</span>`
        ).join('');

        card.innerHTML = `
            <h4>${platform.displayName}</h4>
            <div class="platform-specs">
                <div class="spec-item">
                    <span class="spec-label">Max Gauges:</span>
                    <span class="spec-value">${platform.maxGauges}</span>
                </div>
                <div class="spec-item">
                    <span class="spec-label">Flash:</span>
                    <span class="spec-value">${platform.specifications.flashMemory}</span>
                </div>
                <div class="spec-item">
                    <span class="spec-label">SRAM:</span>
                    <span class="spec-value">${platform.specifications.sramMemory}</span>
                </div>
                <div class="spec-item">
                    <span class="spec-label">Speed:</span>
                    <span class="spec-value">${platform.specifications.clockSpeed}</span>
                </div>
            </div>
            <div class="platform-features">
                ${features}
            </div>
        `;

        return card;
    }

    async selectPlatform(platformName) {
        try {
            const result = await window.electronAPI.platformManager.setPlatform(platformName);
            if (result.success) {
                this.currentPlatform = platformName;
                this.updatePlatformDisplay();
                this.updateCurrentPlatformInfo();
                this.showNotification(`Platform changed to ${result.platform.displayName}`, 'success');
                
                // Clear previous validation results
                this.hideValidationResults();
                this.hidePinRecommendations();
            } else {
                this.showNotification(result.error || 'Failed to change platform', 'error');
            }
        } catch (error) {
            console.error('Error selecting platform:', error);
            this.showNotification('Failed to change platform', 'error');
        }
    }

    async updateCurrentPlatformInfo() {
        try {
            const result = await window.electronAPI.platformManager.getCurrentPlatform();
            if (result.success) {
                const platform = result.platform;
                
                document.getElementById('current-platform-name').textContent = platform.displayName;
                document.getElementById('current-max-gauges').textContent = platform.maxGauges;
                document.getElementById('current-flash-memory').textContent = platform.specifications.flashMemory;
                document.getElementById('current-sram-memory').textContent = platform.specifications.sramMemory;
                document.getElementById('current-clock-speed').textContent = platform.specifications.clockSpeed;

                const featuresContainer = document.getElementById('current-platform-features');
                if (featuresContainer && platform.features) {
                    featuresContainer.innerHTML = platform.features.map(feature => 
                        `<span class="feature-tag ${feature}">${feature}</span>`
                    ).join('');
                }
            }
        } catch (error) {
            console.error('Error updating current platform info:', error);
        }
    }

    async validateConfiguration() {
        try {
            const config = window.configManager?.currentConfig;
            if (!config) {
                this.showNotification('No configuration loaded', 'error');
                return;
            }

            const result = await window.electronAPI.platformManager.validateConfiguration(config);
            if (result.success) {
                this.displayValidationResults(result.validation);
            } else {
                this.showNotification(result.error || 'Validation failed', 'error');
            }
        } catch (error) {
            console.error('Error validating configuration:', error);
            this.showNotification('Validation failed', 'error');
        }
    }

    displayValidationResults(validation) {
        const container = document.getElementById('validation-results');
        const content = document.getElementById('validation-content');
        
        if (!container || !content) return;

        container.style.display = 'block';
        container.className = `validation-results ${validation.valid ? 'success' : 'error'}`;

        let html = '';

        if (validation.valid) {
            html += '<div class="validation-item success">✅ Configuration is valid for the current platform</div>';
        } else {
            html += '<div class="validation-item error">❌ Configuration has issues for the current platform</div>';
        }

        if (validation.errors && validation.errors.length > 0) {
            validation.errors.forEach(error => {
                html += `<div class="validation-item error">❌ ${error}</div>`;
            });
        }

        if (validation.warnings && validation.warnings.length > 0) {
            validation.warnings.forEach(warning => {
                html += `<div class="validation-item warning">⚠️ ${warning}</div>`;
            });
        }

        content.innerHTML = html;
    }

    async getRecommendedPins() {
        try {
            const config = window.configManager?.currentConfig;
            const gaugeCount = config ? Object.keys(config.gauges || {}).length : 4;

            const result = await window.electronAPI.platformManager.getRecommendedPins(gaugeCount || 4);
            if (result.success) {
                this.displayPinRecommendations(result.recommendations);
            } else {
                this.showNotification(result.error || 'Failed to get pin recommendations', 'error');
            }
        } catch (error) {
            console.error('Error getting pin recommendations:', error);
            this.showNotification('Failed to get pin recommendations', 'error');
        }
    }

    displayPinRecommendations(recommendations) {
        const container = document.getElementById('pin-recommendations');
        const content = document.getElementById('pin-recommendations-content');
        
        if (!container || !content) return;

        container.style.display = 'block';

        let html = `
            <div class="validation-item success">
                Platform: ${recommendations.platform} - ${recommendations.assignments.length} gauge assignments available
            </div>
        `;

        recommendations.assignments.forEach(assignment => {
            html += `
                <div class="pin-recommendation">
                    <h4>Gauge ${assignment.gaugeIndex}</h4>
                    <div class="pin-assignment-grid">
                        <div class="pin-assignment">
                            <span class="pin-name">A1:</span>
                            <span class="pin-value">${assignment.pins.a1}</span>
                        </div>
                        <div class="pin-assignment">
                            <span class="pin-name">A2:</span>
                            <span class="pin-value">${assignment.pins.a2}</span>
                        </div>
                        <div class="pin-assignment">
                            <span class="pin-name">B1:</span>
                            <span class="pin-value">${assignment.pins.b1}</span>
                        </div>
                        <div class="pin-assignment">
                            <span class="pin-name">B2:</span>
                            <span class="pin-value">${assignment.pins.b2}</span>
                        </div>
                    </div>
                </div>
            `;
        });

        content.innerHTML = html;
    }

    async generatePlatformCode() {
        try {
            const config = window.configManager?.currentConfig;
            if (!config) {
                this.showNotification('No configuration loaded', 'error');
                return;
            }

            const result = await window.electronAPI.platformManager.generatePlatformCode(config);
            if (result.success) {
                this.showPlatformCodeModal(result.code);
            } else {
                this.showNotification(result.error || 'Code generation failed', 'error');
            }
        } catch (error) {
            console.error('Error generating platform code:', error);
            this.showNotification('Code generation failed', 'error');
        }
    }

    showPlatformCodeModal(codeData) {
        const modal = document.getElementById('platform-code-modal');
        if (!modal) return;

        // Update platform info
        const infoDiv = document.getElementById('platform-code-info');
        if (infoDiv) {
            infoDiv.innerHTML = `
                <div class="validation-item">
                    <strong>Platform:</strong> ${codeData.displayName}
                </div>
                <div class="validation-item">
                    <strong>Flash Memory:</strong> ${codeData.specifications.flashMemory}
                </div>
                <div class="validation-item">
                    <strong>Max Gauges:</strong> ${codeData.specifications.maxGauges}
                </div>
            `;
        }

        // Update validation results
        if (codeData.validation) {
            const validationDiv = document.getElementById('platform-validation-results');
            if (validationDiv) {
                let html = '';
                if (codeData.validation.valid) {
                    html += '<div class="validation-item success">✅ Configuration valid</div>';
                } else {
                    html += '<div class="validation-item error">❌ Configuration has issues</div>';
                    if (codeData.validation.errors) {
                        codeData.validation.errors.forEach(error => {
                            html += `<div class="validation-item error">• ${error}</div>`;
                        });
                    }
                }
                validationDiv.innerHTML = html;
            }
        }

        // Update code areas
        document.getElementById('platform-code-includes').value = codeData.code.includes.join('\n') || '// No additional includes required';
        document.getElementById('platform-code-defines').value = codeData.code.defines.join('\n') || '// No additional defines required';
        document.getElementById('platform-code-setup').value = codeData.code.setup.join('\n') || '// No additional setup code required';
        document.getElementById('platform-code-loop').value = codeData.code.loop.join('\n') || '// No additional loop code required';

        modal.style.display = 'block';
    }

    hidePlatformCodeModal() {
        const modal = document.getElementById('platform-code-modal');
        if (modal) {
            modal.style.display = 'none';
        }
    }

    switchCodeTab(tabName) {
        // Update tab buttons
        document.querySelectorAll('.code-tab').forEach(tab => {
            tab.classList.remove('active');
        });
        document.querySelector(`[data-tab="${tabName}"]`).classList.add('active');

        // Update code areas
        document.querySelectorAll('.code-area').forEach(area => {
            area.classList.remove('active');
        });
        document.getElementById(`platform-code-${tabName}`).classList.add('active');
    }

    copyPlatformCode() {
        const includes = document.getElementById('platform-code-includes').value;
        const defines = document.getElementById('platform-code-defines').value;
        const setup = document.getElementById('platform-code-setup').value;
        const loop = document.getElementById('platform-code-loop').value;

        const allCode = `
// Generated Platform-Specific Code

// INCLUDES
${includes}

// DEFINES  
${defines}

// SETUP CODE (add to setup() function)
${setup}

// LOOP CODE (add to loop() function)
${loop}
`.trim();

        navigator.clipboard.writeText(allCode).then(() => {
            this.showNotification('Platform code copied to clipboard', 'success');
        }).catch(err => {
            console.error('Failed to copy code:', err);
            this.showNotification('Failed to copy code', 'error');
        });
    }

    hideValidationResults() {
        const container = document.getElementById('validation-results');
        if (container) {
            container.style.display = 'none';
        }
    }

    hidePinRecommendations() {
        const container = document.getElementById('pin-recommendations');
        if (container) {
            container.style.display = 'none';
        }
    }

    showNotification(message, type = 'info') {
        // Reuse existing notification system if available
        if (window.showNotification) {
            window.showNotification(message, type);
        } else {
            console.log(`${type.toUpperCase()}: ${message}`);
        }
    }
}

// ===== ERROR LOGS AND DIAGNOSTICS INTERFACE =====

class ErrorLogsInterface {
    constructor() {
        this.logs = [];
        this.currentFilter = '';
        this.initializeEventHandlers();
        this.loadErrorLogs();
        this.updateErrorStatistics();
    }

    initializeEventHandlers() {
        // Log controls
        const refreshBtn = document.getElementById('refresh-logs-btn');
        const clearBtn = document.getElementById('clear-logs-btn');
        const exportBtn = document.getElementById('export-logs-btn');
        const levelFilter = document.getElementById('log-level-filter');

        if (refreshBtn) refreshBtn.addEventListener('click', () => this.loadErrorLogs());
        if (clearBtn) clearBtn.addEventListener('click', () => this.clearErrorLogs());
        if (exportBtn) exportBtn.addEventListener('click', () => this.exportErrorLogs());
        if (levelFilter) levelFilter.addEventListener('change', (e) => this.filterLogs(e.target.value));

        // Test error buttons
        const testConfigBtn = document.getElementById('test-config-error-btn');
        const testPlatformBtn = document.getElementById('test-platform-error-btn');
        const testJsBtn = document.getElementById('test-js-error-btn');
        const testPromiseBtn = document.getElementById('test-promise-error-btn');

        if (testConfigBtn) testConfigBtn.addEventListener('click', () => this.testError('configuration'));
        if (testPlatformBtn) testPlatformBtn.addEventListener('click', () => this.testError('platform'));
        if (testJsBtn) testJsBtn.addEventListener('click', () => this.testJavaScriptError());
        if (testPromiseBtn) testPromiseBtn.addEventListener('click', () => this.testPromiseRejection());

        // Log level settings
        const globalLogLevel = document.getElementById('global-log-level');
        if (globalLogLevel) {
            globalLogLevel.addEventListener('change', (e) => this.setLogLevel(e.target.value));
        }
    }

    async loadErrorLogs() {
        try {
            const result = await window.electronAPI.errorHandler.getLogs({ count: 200 });
            if (result.success) {
                this.logs = result.logs;
                this.displayLogs();
                this.updateErrorStatistics();
            } else {
                this.showNotification('Failed to load error logs', 'error');
            }
        } catch (error) {
            console.error('Failed to load error logs:', error);
            this.showNotification('Failed to load error logs', 'error');
        }
    }

    async clearErrorLogs() {
        if (confirm('Are you sure you want to clear all error logs? This action cannot be undone.')) {
            try {
                const result = await window.electronAPI.errorHandler.clearLogs();
                if (result.success) {
                    this.logs = [];
                    this.displayLogs();
                    this.updateErrorStatistics();
                    this.showNotification('Error logs cleared successfully', 'success');
                } else {
                    this.showNotification('Failed to clear error logs', 'error');
                }
            } catch (error) {
                console.error('Failed to clear error logs:', error);
                this.showNotification('Failed to clear error logs', 'error');
            }
        }
    }

    async exportErrorLogs() {
        try {
            const logs = this.getFilteredLogs();
            const exportData = {
                timestamp: new Date().toISOString(),
                count: logs.length,
                logs: logs
            };

            const jsonString = JSON.stringify(exportData, null, 2);
            const blob = new Blob([jsonString], { type: 'application/json' });
            const url = URL.createObjectURL(blob);
            
            const a = document.createElement('a');
            a.href = url;
            a.download = `gaugeforge-error-logs-${new Date().toISOString().split('T')[0]}.json`;
            document.body.appendChild(a);
            a.click();
            document.body.removeChild(a);
            URL.revokeObjectURL(url);

            this.showNotification('Error logs exported successfully', 'success');
        } catch (error) {
            console.error('Failed to export error logs:', error);
            this.showNotification('Failed to export error logs', 'error');
        }
    }

    filterLogs(level) {
        this.currentFilter = level;
        this.displayLogs();
    }

    getFilteredLogs() {
        if (!this.currentFilter) {
            return this.logs;
        }
        return this.logs.filter(log => log.level === this.currentFilter);
    }

    displayLogs() {
        const container = document.getElementById('error-log-container');
        if (!container) return;

        const filteredLogs = this.getFilteredLogs();

        if (filteredLogs.length === 0) {
            container.innerHTML = '<div class="log-placeholder">No error logs found</div>';
            return;
        }

        const logsHtml = filteredLogs.map(log => this.createLogEntry(log)).join('');
        container.innerHTML = logsHtml;
    }

    createLogEntry(log) {
        const timestamp = new Date(log.timestamp).toLocaleString();
        const detailsHtml = log.details && Object.keys(log.details).length > 0 
            ? `<div class="log-details">${JSON.stringify(log.details, null, 2)}</div>`
            : '';

        return `
            <div class="log-entry ${log.level}">
                <div class="log-header">
                    <span class="log-level ${log.level}">${log.level}</span>
                    <span class="log-timestamp">${timestamp}</span>
                </div>
                <div class="log-message">${this.escapeHtml(log.message)}</div>
                ${detailsHtml}
            </div>
        `;
    }

    updateErrorStatistics() {
        const container = document.getElementById('error-statistics');
        if (!container) return;

        const stats = this.calculateStatistics();
        const statsGrid = container.querySelector('.stats-grid');
        
        if (statsGrid) {
            statsGrid.innerHTML = `
                <div class="stat-item">
                    <span class="stat-value">${stats.total}</span>
                    <span class="stat-label">Total Logs</span>
                </div>
                <div class="stat-item error">
                    <span class="stat-value">${stats.error}</span>
                    <span class="stat-label">Errors</span>
                </div>
                <div class="stat-item warning">
                    <span class="stat-value">${stats.warning}</span>
                    <span class="stat-label">Warnings</span>
                </div>
                <div class="stat-item success">
                    <span class="stat-value">${stats.info}</span>
                    <span class="stat-label">Info</span>
                </div>
                <div class="stat-item">
                    <span class="stat-value">${stats.debug}</span>
                    <span class="stat-label">Debug</span>
                </div>
                <div class="stat-item">
                    <span class="stat-value">${stats.recent}</span>
                    <span class="stat-label">Last Hour</span>
                </div>
            `;
        }
    }

    calculateStatistics() {
        const stats = {
            total: this.logs.length,
            error: 0,
            warning: 0,
            info: 0,
            debug: 0,
            recent: 0
        };

        const oneHourAgo = new Date(Date.now() - 60 * 60 * 1000);

        this.logs.forEach(log => {
            stats[log.level] = (stats[log.level] || 0) + 1;
            
            if (new Date(log.timestamp) > oneHourAgo) {
                stats.recent++;
            }
        });

        return stats;
    }

    async testError(errorType) {
        try {
            const result = await window.electronAPI.errorHandler.testErrorHandling(errorType);
            if (result.success) {
                this.showNotification(`${errorType} error test completed successfully`, 'success');
                await this.loadErrorLogs(); // Refresh logs
            } else {
                this.showNotification(`${errorType} error test failed`, 'error');
            }
        } catch (error) {
            console.error('Error testing error handling:', error);
            this.showNotification('Error test failed', 'error');
        }
    }

    testJavaScriptError() {
        // Trigger a JavaScript error
        setTimeout(() => {
            throw new Error('Test JavaScript error - This is intentional for testing error handling');
        }, 100);
        this.showNotification('JavaScript error test triggered', 'info');
    }

    testPromiseRejection() {
        // Trigger an unhandled promise rejection
        Promise.reject(new Error('Test promise rejection - This is intentional for testing error handling'));
        this.showNotification('Promise rejection test triggered', 'info');
    }

    async setLogLevel(level) {
        try {
            const result = await window.electronAPI.errorHandler.setLogLevel(level);
            if (result.success) {
                this.showNotification(`Log level set to ${level}`, 'success');
            } else {
                this.showNotification('Failed to set log level', 'error');
            }
        } catch (error) {
            console.error('Failed to set log level:', error);
            this.showNotification('Failed to set log level', 'error');
        }
    }

    escapeHtml(text) {
        const div = document.createElement('div');
        div.textContent = text;
        return div.innerHTML;
    }

    showNotification(message, type = 'info') {
        // Use existing notification system
        if (window.showNotification) {
            window.showNotification(message, type);
        } else {
            console.log(`${type.toUpperCase()}: ${message}`);
        }
    }
}

// Enhanced Tooltip System
class TooltipManager {
    constructor() {
        this.currentTooltip = null;
        this.showDelay = 500; // ms delay before showing tooltip
        this.hideDelay = 100; // ms delay before hiding tooltip
        this.showTimeout = null;
        this.hideTimeout = null;
        this.isEnabled = true;
        
        this.init();
    }

    init() {
        this.createTooltipElement();
        this.setupEventListeners();
        this.setupPIDTooltips();
        this.setupGaugeTooltips();
        this.setupControlTooltips();
    }

    createTooltipElement() {
        const tooltip = document.createElement('div');
        tooltip.className = 'enhanced-tooltip';
        tooltip.id = 'enhanced-tooltip';
        tooltip.style.cssText = `
            position: absolute;
            background: var(--gf-bg);
            color: var(--gf-text);
            border: 1px solid var(--gf-border);
            border-radius: 8px;
            padding: 12px;
            box-shadow: 0 4px 12px rgba(0, 0, 0, 0.3);
            z-index: 10001;
            max-width: 320px;
            font-size: 13px;
            line-height: 1.4;
            opacity: 0;
            pointer-events: none;
            transition: opacity 0.2s ease;
            backdrop-filter: blur(4px);
        `;
        document.body.appendChild(tooltip);
        this.currentTooltip = tooltip;
    }

    setupEventListeners() {
        document.addEventListener('mouseover', this.handleMouseOver.bind(this));
        document.addEventListener('mouseout', this.handleMouseOut.bind(this));
        document.addEventListener('mousemove', this.handleMouseMove.bind(this));
        
        // Hide tooltip on scroll or window events
        window.addEventListener('scroll', this.hideTooltip.bind(this), true);
        window.addEventListener('resize', this.hideTooltip.bind(this));
    }

    handleMouseOver(e) {
        if (!this.isEnabled) return;

        const target = e.target.closest('[data-tooltip], .tooltip-enabled, .gauge-cluster, .pid-row, .form-group, .btn');
        if (!target) return;

        this.clearTimeouts();
        
        this.showTimeout = setTimeout(() => {
            this.showTooltip(target, e);
        }, this.showDelay);
    }

    handleMouseOut(e) {
        const relatedTarget = e.relatedTarget;
        if (relatedTarget && (relatedTarget === this.currentTooltip || this.currentTooltip.contains(relatedTarget))) {
            return;
        }

        this.clearTimeouts();
        this.hideTimeout = setTimeout(() => {
            this.hideTooltip();
        }, this.hideDelay);
    }

    handleMouseMove(e) {
        if (this.currentTooltip.style.opacity === '1') {
            this.positionTooltip(e.clientX, e.clientY);
        }
    }

    showTooltip(target, mouseEvent) {
        const content = this.generateTooltipContent(target);
        if (!content) return;

        this.currentTooltip.innerHTML = content;
        this.positionTooltip(mouseEvent.clientX, mouseEvent.clientY);
        this.currentTooltip.style.opacity = '1';
    }

    hideTooltip() {
        if (this.currentTooltip) {
            this.currentTooltip.style.opacity = '0';
        }
        this.clearTimeouts();
    }

    positionTooltip(mouseX, mouseY) {
        const tooltip = this.currentTooltip;
        const rect = tooltip.getBoundingClientRect();
        const windowWidth = window.innerWidth;
        const windowHeight = window.innerHeight;
        
        let x = mouseX + 15;
        let y = mouseY - rect.height - 10;

        // Adjust horizontal position if tooltip would go off screen
        if (x + rect.width > windowWidth) {
            x = mouseX - rect.width - 15;
        }

        // Adjust vertical position if tooltip would go off screen
        if (y < 0) {
            y = mouseY + 15;
        }
        if (y + rect.height > windowHeight) {
            y = windowHeight - rect.height - 10;
        }

        tooltip.style.left = Math.max(5, x) + 'px';
        tooltip.style.top = Math.max(5, y) + 'px';
    }

    generateTooltipContent(element) {
        // Check for explicit tooltip data
        if (element.dataset.tooltip) {
            return this.formatTooltipContent(element.dataset.tooltip);
        }

        // Generate content based on element type
        if (element.classList.contains('gauge-cluster')) {
            return this.generateGaugeTooltip(element);
        } else if (element.classList.contains('pid-row')) {
            return this.generatePIDTooltip(element);
        } else if (element.classList.contains('form-group')) {
            return this.generateFormTooltip(element);
        } else if (element.classList.contains('btn')) {
            return this.generateButtonTooltip(element);
        } else if (element.classList.contains('pin-select')) {
            return this.generatePinTooltip(element);
        }

        // Fallback to title attribute
        return element.title || element.getAttribute('aria-label');
    }

    generateGaugeTooltip(gaugeElement) {
        const gaugeName = gaugeElement.querySelector('.gauge-label')?.textContent || 'Unnamed Gauge';
        const pidCode = gaugeElement.dataset.pid || 'No PID assigned';
        const position = gaugeElement.dataset.position || 'Not positioned';
        
        const pins = this.getGaugePinAssignments(gaugeElement);
        const pinInfo = pins.length > 0 ? 
            `<div class="tooltip-section"><strong>Pin Assignments:</strong><br>${pins.join(', ')}</div>` : 
            '<div class="tooltip-warning">⚠️ No pins assigned</div>';

        return `
            <div class="tooltip-header">${gaugeName}</div>
            <div class="tooltip-section">
                <strong>PID:</strong> ${pidCode}<br>
                <strong>Position:</strong> ${position}
            </div>
            ${pinInfo}
            <div class="tooltip-actions">
                Right-click for configuration options
            </div>
        `;
    }

    generatePIDTooltip(pidElement) {
        const pidCode = pidElement.dataset.pidCode || 'Unknown';
        const pidName = pidElement.querySelector('.pid-name')?.textContent || 'Unknown PID';
        const pidDescription = pidElement.dataset.description || 'No description available';
        const unit = pidElement.dataset.unit || '';
        const formula = pidElement.dataset.formula || '';
        
        let formulaSection = '';
        if (formula && formula !== 'raw') {
            formulaSection = `<div class="tooltip-section"><strong>Formula:</strong><br><code>${formula}</code></div>`;
        }

        let unitSection = '';
        if (unit) {
            unitSection = `<div class="tooltip-section"><strong>Unit:</strong> ${unit}</div>`;
        }

        return `
            <div class="tooltip-header">${pidName} (${pidCode})</div>
            <div class="tooltip-section">${pidDescription}</div>
            ${unitSection}
            ${formulaSection}
            <div class="tooltip-actions">
                Click to select • Right-click for options
            </div>
        `;
    }

    generateFormTooltip(formGroup) {
        const label = formGroup.querySelector('label')?.textContent || '';
        const input = formGroup.querySelector('input, select, textarea');
        const helpText = formGroup.querySelector('.help-text, small')?.textContent || '';
        
        if (!label && !helpText) return null;

        let content = '';
        if (label) {
            content += `<div class="tooltip-header">${label}</div>`;
        }
        
        if (input) {
            const inputType = input.type || input.tagName.toLowerCase();
            const required = input.hasAttribute('required') ? ' (Required)' : '';
            content += `<div class="tooltip-section"><strong>Type:</strong> ${inputType}${required}</div>`;
        }
        
        if (helpText) {
            content += `<div class="tooltip-section">${helpText}</div>`;
        }

        return content;
    }

    generateButtonTooltip(button) {
        const text = button.textContent.trim();
        const disabled = button.disabled;
        
        if (disabled && button.dataset.disabledReason) {
            return `
                <div class="tooltip-header">${text}</div>
                <div class="tooltip-warning">⚠️ ${button.dataset.disabledReason}</div>
            `;
        }

        // Generate contextual button help
        if (button.classList.contains('btn-danger')) {
            return `
                <div class="tooltip-header">${text}</div>
                <div class="tooltip-warning">⚠️ This action cannot be undone</div>
            `;
        }

        return button.title || button.getAttribute('aria-label');
    }

    generatePinTooltip(pinSelect) {
        const selectedPin = pinSelect.value;
        const pinType = this.getPinType(selectedPin);
        const conflicts = this.checkPinConflicts(selectedPin);
        
        let content = `<div class="tooltip-header">Pin ${selectedPin}</div>`;
        
        if (pinType) {
            content += `<div class="tooltip-section"><strong>Type:</strong> ${pinType}</div>`;
        }
        
        if (conflicts.length > 0) {
            content += `<div class="tooltip-warning">⚠️ Conflicts with: ${conflicts.join(', ')}</div>`;
        } else if (selectedPin) {
            content += `<div class="tooltip-success">✅ Available</div>`;
        }

        return content;
    }

    getGaugePinAssignments(gaugeElement) {
        const pins = [];
        const pinElements = gaugeElement.querySelectorAll('.pin-select');
        pinElements.forEach(select => {
            if (select.value && select.value !== 'none') {
                const label = select.closest('.pin-group')?.querySelector('label')?.textContent || 'Pin';
                pins.push(`${label}: ${select.value}`);
            }
        });
        return pins;
    }

    getPinType(pin) {
        if (!pin || pin === 'none') return null;
        
        if (pin.startsWith('A')) return 'Analog';
        if (['2', '3', '18', '19', '20', '21'].includes(pin)) return 'Interrupt';
        if (['3', '5', '6', '9', '10', '11', '44', '45', '46'].includes(pin)) return 'PWM';
        return 'Digital';
    }

    checkPinConflicts(pin) {
        // This would integrate with the actual pin conflict detection system
        // For now, return empty array
        return [];
    }

    setupPIDTooltips() {
        // Add enhanced tooltips to PID elements as they're created
        document.addEventListener('DOMContentLoaded', () => {
            this.refreshPIDTooltips();
        });
    }

    setupGaugeTooltips() {
        // Gauge tooltips are handled by the main tooltip system
        // Additional setup if needed
    }

    setupControlTooltips() {
        // Add helpful tooltips to common controls
        const commonTooltips = {
            '[data-action="save"]': 'Save current configuration (Ctrl+S)',
            '[data-action="open"]': 'Open configuration file (Ctrl+O)',
            '[data-action="new"]': 'Create new configuration',
            '[data-action="export"]': 'Export configuration',
            '[data-action="validate"]': 'Validate current configuration',
            '.refresh-btn': 'Refresh data from source',
            '.add-btn': 'Add new item',
            '.delete-btn': 'Delete selected item',
            '.edit-btn': 'Edit selected item'
        };

        Object.entries(commonTooltips).forEach(([selector, tooltip]) => {
            document.querySelectorAll(selector).forEach(element => {
                if (!element.dataset.tooltip && !element.title) {
                    element.dataset.tooltip = tooltip;
                }
            });
        });
    }

    refreshPIDTooltips() {
        // Refresh PID tooltips when PID list changes
        document.querySelectorAll('.pid-row').forEach(row => {
            if (!row.dataset.tooltip) {
                row.classList.add('tooltip-enabled');
            }
        });
    }

    formatTooltipContent(content) {
        // Format markdown-like content
        return content
            .replace(/\*\*(.*?)\*\*/g, '<strong>$1</strong>')
            .replace(/\*(.*?)\*/g, '<em>$1</em>')
            .replace(/`(.*?)`/g, '<code>$1</code>')
            .replace(/\n/g, '<br>');
    }

    clearTimeouts() {
        if (this.showTimeout) {
            clearTimeout(this.showTimeout);
            this.showTimeout = null;
        }
        if (this.hideTimeout) {
            clearTimeout(this.hideTimeout);
            this.hideTimeout = null;
        }
    }

    enable() {
        this.isEnabled = true;
    }

    disable() {
        this.isEnabled = false;
        this.hideTooltip();
    }

    destroy() {
        this.disable();
        if (this.currentTooltip) {
            document.body.removeChild(this.currentTooltip);
        }
        document.removeEventListener('mouseover', this.handleMouseOver);
        document.removeEventListener('mouseout', this.handleMouseOut);
        document.removeEventListener('mousemove', this.handleMouseMove);
        window.removeEventListener('scroll', this.hideTooltip);
        window.removeEventListener('resize', this.hideTooltip);
    }
}

// Advanced Keyboard Shortcuts System
class KeyboardShortcutManager {
    constructor() {
        this.shortcuts = new Map();
        this.isEnabled = true;
        this.currentModifiers = {
            ctrl: false,
            shift: false,
            alt: false,
            meta: false
        };
        
        this.init();
    }

    init() {
        this.setupDefaultShortcuts();
        this.bindEventListeners();
        this.createShortcutOverlay();
    }

    setupDefaultShortcuts() {
        // File operations
        this.register('ctrl+s', 'Save configuration', () => this.saveConfiguration());
        this.register('ctrl+o', 'Open configuration', () => this.openConfiguration());
        this.register('ctrl+n', 'New configuration', () => this.newConfiguration());
        this.register('ctrl+shift+s', 'Save as...', () => this.saveAsConfiguration());
        this.register('ctrl+e', 'Export configuration', () => this.exportConfiguration());
        this.register('ctrl+i', 'Import configuration', () => this.importConfiguration());

        // Edit operations  
        this.register('ctrl+z', 'Undo', () => this.undo());
        this.register('ctrl+y', 'Redo', () => this.redo());
        this.register('ctrl+shift+z', 'Redo (alternative)', () => this.redo());
        this.register('ctrl+a', 'Select all', () => this.selectAll());
        this.register('ctrl+c', 'Copy', () => this.copy());
        this.register('ctrl+v', 'Paste', () => this.paste());
        this.register('ctrl+x', 'Cut', () => this.cut());
        this.register('ctrl+d', 'Duplicate', () => this.duplicate());
        this.register('delete', 'Delete selected', () => this.deleteSelected());
        this.register('backspace', 'Delete selected (alternative)', () => this.deleteSelected());

        // Navigation
        this.register('tab', 'Next section', () => this.navigateNext());
        this.register('shift+tab', 'Previous section', () => this.navigatePrevious());
        this.register('ctrl+1', 'Go to Dashboard', () => this.navigateToSection('dashboard'));
        this.register('ctrl+2', 'Go to Gauge Config', () => this.navigateToSection('gauge-config'));
        this.register('ctrl+3', 'Go to PID Database', () => this.navigateToSection('pid-database'));
        this.register('ctrl+4', 'Go to Live Data', () => this.navigateToSection('live-data'));
        this.register('ctrl+5', 'Go to Auto-Discovery', () => this.navigateToSection('auto-discovery'));
        this.register('home', 'Go to top', () => this.scrollToTop());
        this.register('end', 'Go to bottom', () => this.scrollToBottom());

        // Application operations
        this.register('f5', 'Refresh/Reload', () => this.refresh());
        this.register('ctrl+r', 'Refresh/Reload (alternative)', () => this.refresh());
        this.register('ctrl+shift+r', 'Hard refresh', () => this.hardRefresh());
        this.register('f11', 'Toggle fullscreen', () => this.toggleFullscreen());
        this.register('ctrl+plus', 'Zoom in', () => this.zoomIn());
        this.register('ctrl+minus', 'Zoom out', () => this.zoomOut());
        this.register('ctrl+0', 'Reset zoom', () => this.resetZoom());

        // Gauge operations
        this.register('ctrl+g', 'Add gauge', () => this.addGauge());
        this.register('ctrl+shift+g', 'Add gauge cluster', () => this.addGaugeCluster());
        this.register('f2', 'Rename selected', () => this.renameSelected());
        this.register('enter', 'Edit selected', () => this.editSelected());
        this.register('space', 'Toggle selected', () => this.toggleSelected());

        // Testing and validation
        this.register('f9', 'Test selected gauge', () => this.testSelectedGauge());
        this.register('ctrl+t', 'Run validation', () => this.runValidation());
        this.register('ctrl+shift+t', 'Test all gauges', () => this.testAllGauges());

        // Help and utility
        this.register('f1', 'Show help', () => this.showHelp());
        this.register('ctrl+shift+h', 'Show shortcuts', () => this.showShortcuts());
        this.register('escape', 'Cancel/Close', () => this.cancel());
        this.register('ctrl+/', 'Toggle shortcuts overlay', () => this.toggleShortcutsOverlay());

        // Arrow key navigation for gauge positioning
        this.register('arrowup', 'Move selection up', () => this.moveSelection('up'));
        this.register('arrowdown', 'Move selection down', () => this.moveSelection('down'));
        this.register('arrowleft', 'Move selection left', () => this.moveSelection('left'));
        this.register('arrowright', 'Move selection right', () => this.moveSelection('right'));
        this.register('shift+arrowup', 'Move selection up (grid)', () => this.moveSelection('up', true));
        this.register('shift+arrowdown', 'Move selection down (grid)', () => this.moveSelection('down', true));
        this.register('shift+arrowleft', 'Move selection left (grid)', () => this.moveSelection('left', true));
        this.register('shift+arrowright', 'Move selection right (grid)', () => this.moveSelection('right', true));

        // Advanced operations
        this.register('ctrl+shift+c', 'Copy configuration to clipboard', () => this.copyConfigToClipboard());
        this.register('ctrl+shift+v', 'Paste configuration from clipboard', () => this.pasteConfigFromClipboard());
        this.register('ctrl+shift+e', 'Export to Arduino IDE', () => this.exportToArduino());
        this.register('ctrl+shift+u', 'Update firmware', () => this.updateFirmware());
    }

    bindEventListeners() {
        document.addEventListener('keydown', this.handleKeyDown.bind(this));
        document.addEventListener('keyup', this.handleKeyUp.bind(this));
        
        // Prevent browser shortcuts that conflict with ours
        document.addEventListener('keydown', (e) => {
            if (this.isEnabled && this.shouldPreventDefault(e)) {
                e.preventDefault();
            }
        }, true);
    }

    handleKeyDown(event) {
        if (!this.isEnabled) return;

        // Update modifier state
        this.updateModifiers(event);

        // Skip if user is typing in an input field (unless it's a navigation key)
        if (this.isTypingInField(event.target) && !this.isNavigationKey(event.key)) {
            return;
        }

        const shortcut = this.buildShortcutString(event);
        const handler = this.shortcuts.get(shortcut);

        if (handler) {
            event.preventDefault();
            event.stopPropagation();
            
            try {
                handler.action();
                this.showShortcutFeedback(handler.description);
            } catch (error) {
                console.error(`Error executing shortcut ${shortcut}:`, error);
                this.showNotification(`Error executing "${handler.description}": ${error.message}`, 'error');
            }
        }
    }

    handleKeyUp(event) {
        this.updateModifiers(event, false);
    }

    updateModifiers(event, isDown = true) {
        this.currentModifiers.ctrl = isDown ? (event.ctrlKey || event.metaKey) : false;
        this.currentModifiers.shift = isDown ? event.shiftKey : false;
        this.currentModifiers.alt = isDown ? event.altKey : false;
        this.currentModifiers.meta = isDown ? event.metaKey : false;
    }

    buildShortcutString(event) {
        const parts = [];
        
        if (event.ctrlKey || event.metaKey) parts.push('ctrl');
        if (event.shiftKey) parts.push('shift');
        if (event.altKey) parts.push('alt');
        
        const key = event.key.toLowerCase();
        parts.push(key);
        
        return parts.join('+');
    }

    isTypingInField(element) {
        const inputTypes = ['input', 'textarea', 'select'];
        const isContentEditable = element.contentEditable === 'true';
        const isInputField = inputTypes.includes(element.tagName.toLowerCase());
        
        return isInputField || isContentEditable;
    }

    isNavigationKey(key) {
        const navigationKeys = ['Tab', 'Escape', 'F1', 'F5', 'F9', 'F11', 'Home', 'End'];
        return navigationKeys.includes(key);
    }

    shouldPreventDefault(event) {
        const shortcut = this.buildShortcutString(event);
        return this.shortcuts.has(shortcut);
    }

    register(shortcut, description, action) {
        this.shortcuts.set(shortcut.toLowerCase(), {
            description,
            action,
            shortcut: shortcut.toLowerCase()
        });
    }

    unregister(shortcut) {
        this.shortcuts.delete(shortcut.toLowerCase());
    }

    // Shortcut action implementations
    saveConfiguration() {
        if (window.gaugeForgeConfig && typeof window.gaugeForgeConfig.saveConfig === 'function') {
            window.gaugeForgeConfig.saveConfig();
        } else {
            document.getElementById('save-config')?.click();
        }
    }

    openConfiguration() {
        document.getElementById('open-config')?.click();
    }

    newConfiguration() {
        if (confirm('Create a new configuration? Any unsaved changes will be lost.')) {
            if (window.gaugeForgeConfig && typeof window.gaugeForgeConfig.newConfig === 'function') {
                window.gaugeForgeConfig.newConfig();
            }
        }
    }

    saveAsConfiguration() {
        // Implement save as functionality
        this.showNotification('Save As functionality not yet implemented', 'info');
    }

    exportConfiguration() {
        document.getElementById('export-config')?.click();
    }

    importConfiguration() {
        document.getElementById('import-config')?.click();
    }

    undo() {
        if (window.undoRedoManager) {
            window.undoRedoManager.undo();
        } else {
            this.showNotification('Undo/Redo system not available', 'warning');
        }
    }

    redo() {
        if (window.undoRedoManager) {
            window.undoRedoManager.redo();
        } else {
            this.showNotification('Undo/Redo system not available', 'warning');
        }
    }

    selectAll() {
        const activeSection = document.querySelector('.config-section.active');
        if (activeSection) {
            const selectableItems = activeSection.querySelectorAll('.gauge-cluster, .pid-row');
            selectableItems.forEach(item => item.classList.add('selected'));
        }
    }

    copy() {
        const selectedItems = document.querySelectorAll('.selected');
        if (selectedItems.length > 0) {
            this.copySelectedToClipboard(selectedItems);
            this.showNotification(`Copied ${selectedItems.length} item(s)`, 'success');
        }
    }

    paste() {
        if (this.hasClipboardData()) {
            this.pasteFromClipboard();
            this.showNotification('Pasted items from clipboard', 'success');
        } else {
            this.showNotification('Nothing to paste', 'warning');
        }
    }

    cut() {
        const selectedItems = document.querySelectorAll('.selected');
        if (selectedItems.length > 0) {
            this.copySelectedToClipboard(selectedItems);
            this.deleteSelected();
            this.showNotification(`Cut ${selectedItems.length} item(s)`, 'success');
        }
    }

    duplicate() {
        const selectedItems = document.querySelectorAll('.selected');
        if (selectedItems.length > 0) {
            selectedItems.forEach(item => this.duplicateItem(item));
            this.showNotification(`Duplicated ${selectedItems.length} item(s)`, 'success');
        }
    }

    deleteSelected() {
        const selectedItems = document.querySelectorAll('.selected');
        if (selectedItems.length > 0) {
            if (confirm(`Delete ${selectedItems.length} selected item(s)?`)) {
                selectedItems.forEach(item => {
                    if (item.classList.contains('gauge-cluster')) {
                        this.deleteGauge(item);
                    } else if (item.classList.contains('pid-row')) {
                        this.deletePID(item);
                    }
                });
                this.showNotification(`Deleted ${selectedItems.length} item(s)`, 'success');
            }
        }
    }

    navigateNext() {
        const sections = document.querySelectorAll('.nav-link');
        const activeSection = document.querySelector('.nav-link.active');
        if (activeSection) {
            const currentIndex = Array.from(sections).indexOf(activeSection);
            const nextIndex = (currentIndex + 1) % sections.length;
            sections[nextIndex].click();
        }
    }

    navigatePrevious() {
        const sections = document.querySelectorAll('.nav-link');
        const activeSection = document.querySelector('.nav-link.active');
        if (activeSection) {
            const currentIndex = Array.from(sections).indexOf(activeSection);
            const prevIndex = currentIndex === 0 ? sections.length - 1 : currentIndex - 1;
            sections[prevIndex].click();
        }
    }

    navigateToSection(sectionId) {
        const navLink = document.querySelector(`[href="#${sectionId}"]`);
        if (navLink) {
            navLink.click();
        }
    }

    scrollToTop() {
        window.scrollTo({ top: 0, behavior: 'smooth' });
    }

    scrollToBottom() {
        window.scrollTo({ top: document.body.scrollHeight, behavior: 'smooth' });
    }

    refresh() {
        if (window.gaugeForgeConfig && typeof window.gaugeForgeConfig.refreshData === 'function') {
            window.gaugeForgeConfig.refreshData();
        } else {
            location.reload();
        }
    }

    hardRefresh() {
        location.reload(true);
    }

    toggleFullscreen() {
        if (document.fullscreenElement) {
            document.exitFullscreen();
        } else {
            document.documentElement.requestFullscreen();
        }
    }

    zoomIn() {
        document.body.style.zoom = (parseFloat(document.body.style.zoom || '1') + 0.1).toString();
    }

    zoomOut() {
        document.body.style.zoom = Math.max(0.5, parseFloat(document.body.style.zoom || '1') - 0.1).toString();
    }

    resetZoom() {
        document.body.style.zoom = '1';
    }

    addGauge() {
        document.getElementById('add-gauge-btn')?.click();
    }

    addGaugeCluster() {
        // Implement add gauge cluster functionality
        this.showNotification('Add gauge cluster functionality not yet implemented', 'info');
    }

    renameSelected() {
        const selected = document.querySelector('.selected');
        if (selected) {
            // Focus on the name field for editing
            const nameField = selected.querySelector('.gauge-label, .pid-name');
            if (nameField && nameField.contentEditable !== 'false') {
                nameField.contentEditable = true;
                nameField.focus();
            }
        }
    }

    editSelected() {
        const selected = document.querySelector('.selected');
        if (selected) {
            if (selected.classList.contains('gauge-cluster')) {
                selected.querySelector('.edit-btn')?.click();
            } else if (selected.classList.contains('pid-row')) {
                selected.querySelector('.btn-edit')?.click();
            }
        }
    }

    toggleSelected() {
        const focused = document.activeElement;
        if (focused && (focused.classList.contains('gauge-cluster') || focused.classList.contains('pid-row'))) {
            focused.classList.toggle('selected');
        }
    }

    moveSelection(direction, snap = false) {
        const selected = document.querySelectorAll('.gauge-cluster.selected');
        if (selected.length === 0) return;

        const moveDistance = snap ? 20 : 5; // Grid snap vs. fine movement
        
        selected.forEach(gauge => {
            const rect = gauge.getBoundingClientRect();
            const dashboard = gauge.closest('.dashboard');
            const dashboardRect = dashboard.getBoundingClientRect();
            
            let newX = rect.left - dashboardRect.left;
            let newY = rect.top - dashboardRect.top;

            switch (direction) {
                case 'up':
                    newY = Math.max(0, newY - moveDistance);
                    break;
                case 'down':
                    newY = Math.min(dashboardRect.height - rect.height, newY + moveDistance);
                    break;
                case 'left':
                    newX = Math.max(0, newX - moveDistance);
                    break;
                case 'right':
                    newX = Math.min(dashboardRect.width - rect.width, newX + moveDistance);
                    break;
            }

            gauge.style.left = newX + 'px';
            gauge.style.top = newY + 'px';
        });
    }

    testSelectedGauge() {
        const selected = document.querySelector('.gauge-cluster.selected');
        if (selected) {
            // Implement gauge testing
            this.showNotification('Testing gauge...', 'info');
        }
    }

    runValidation() {
        document.getElementById('validate-config')?.click();
    }

    testAllGauges() {
        this.showNotification('Testing all gauges...', 'info');
    }

    showHelp() {
        // Open help documentation
        window.open('docs/index.html', '_blank');
    }

    showShortcuts() {
        this.showShortcutOverlay();
    }

    cancel() {
        // Close active modal or cancel current operation
        const activeModal = document.querySelector('.modal[style*="display: block"]');
        if (activeModal) {
            activeModal.style.display = 'none';
        } else {
            // Clear selections
            document.querySelectorAll('.selected').forEach(item => {
                item.classList.remove('selected');
            });
        }
    }

    // Helper methods
    copySelectedToClipboard(items) {
        const data = Array.from(items).map(item => this.serializeItem(item));
        localStorage.setItem('gaugeforge-clipboard', JSON.stringify(data));
    }

    pasteFromClipboard() {
        const clipboardData = localStorage.getItem('gaugeforge-clipboard');
        if (clipboardData) {
            const items = JSON.parse(clipboardData);
            items.forEach(item => this.deserializeItem(item));
        }
    }

    hasClipboardData() {
        return localStorage.getItem('gaugeforge-clipboard') !== null;
    }

    serializeItem(item) {
        // Serialize item data for clipboard operations
        return {
            type: item.className,
            data: item.dataset,
            innerHTML: item.innerHTML
        };
    }

    deserializeItem(itemData) {
        // Deserialize and recreate item from clipboard data
        // Implementation depends on specific item types
    }

    duplicateItem(item) {
        const clone = item.cloneNode(true);
        clone.classList.remove('selected');
        
        if (item.classList.contains('gauge-cluster')) {
            // Adjust position for duplicate
            const rect = item.getBoundingClientRect();
            clone.style.left = (parseInt(item.style.left) + 20) + 'px';
            clone.style.top = (parseInt(item.style.top) + 20) + 'px';
            
            item.parentNode.appendChild(clone);
        }
    }

    deleteGauge(gauge) {
        if (gauge && gauge.parentNode) {
            gauge.parentNode.removeChild(gauge);
        }
    }

    deletePID(pidRow) {
        if (pidRow && pidRow.parentNode) {
            pidRow.parentNode.removeChild(pidRow);
        }
    }

    // Shortcut overlay system
    createShortcutOverlay() {
        const overlay = document.createElement('div');
        overlay.id = 'shortcut-overlay';
        overlay.className = 'shortcut-overlay';
        overlay.style.cssText = `
            position: fixed;
            top: 50%;
            left: 50%;
            transform: translate(-50%, -50%);
            background: var(--gf-surface);
            border: 1px solid var(--gf-border);
            border-radius: 8px;
            padding: 20px;
            max-width: 800px;
            max-height: 80vh;
            overflow-y: auto;
            z-index: 10002;
            box-shadow: 0 8px 24px rgba(0, 0, 0, 0.4);
            display: none;
        `;
        
        overlay.innerHTML = this.generateShortcutOverlayContent();
        document.body.appendChild(overlay);
        
        this.shortcutOverlay = overlay;
    }

    generateShortcutOverlayContent() {
        const categories = this.categorizeShortcuts();
        let html = '<div class="shortcut-overlay-header"><h3>Keyboard Shortcuts</h3><button class="close-overlay">×</button></div>';
        
        Object.entries(categories).forEach(([category, shortcuts]) => {
            html += `<div class="shortcut-category"><h4>${category}</h4>`;
            shortcuts.forEach(shortcut => {
                html += `
                    <div class="shortcut-item">
                        <span class="shortcut-keys">${this.formatShortcut(shortcut.shortcut)}</span>
                        <span class="shortcut-desc">${shortcut.description}</span>
                    </div>
                `;
            });
            html += '</div>';
        });
        
        return html;
    }

    categorizeShortcuts() {
        const categories = {
            'File Operations': [],
            'Edit Operations': [],
            'Navigation': [],
            'Application': [],
            'Gauge Operations': [],
            'Testing': [],
            'Help': []
        };

        this.shortcuts.forEach((shortcut, key) => {
            if (key.includes('ctrl+s') || key.includes('ctrl+o') || key.includes('ctrl+n') || key.includes('export') || key.includes('import')) {
                categories['File Operations'].push(shortcut);
            } else if (key.includes('ctrl+z') || key.includes('ctrl+y') || key.includes('ctrl+c') || key.includes('ctrl+v') || key.includes('ctrl+x') || key.includes('delete')) {
                categories['Edit Operations'].push(shortcut);
            } else if (key.includes('tab') || key.includes('ctrl+1') || key.includes('arrow') || key.includes('home') || key.includes('end')) {
                categories['Navigation'].push(shortcut);
            } else if (key.includes('f5') || key.includes('f11') || key.includes('zoom')) {
                categories['Application'].push(shortcut);
            } else if (key.includes('ctrl+g') || key.includes('f2') || key.includes('enter') || key.includes('space')) {
                categories['Gauge Operations'].push(shortcut);
            } else if (key.includes('f9') || key.includes('test') || key.includes('ctrl+t')) {
                categories['Testing'].push(shortcut);
            } else if (key.includes('f1') || key.includes('help') || key.includes('escape')) {
                categories['Help'].push(shortcut);
            }
        });

        return categories;
    }

    formatShortcut(shortcut) {
        return shortcut
            .replace('ctrl', '⌘')
            .replace('shift', '⇧')
            .replace('alt', '⌥')
            .replace('+', ' + ')
            .toUpperCase();
    }

    showShortcutOverlay() {
        if (this.shortcutOverlay) {
            this.shortcutOverlay.style.display = 'block';
            
            // Bind close button
            const closeBtn = this.shortcutOverlay.querySelector('.close-overlay');
            if (closeBtn) {
                closeBtn.onclick = () => this.hideShortcutOverlay();
            }
            
            // Close on background click
            this.shortcutOverlay.onclick = (e) => {
                if (e.target === this.shortcutOverlay) {
                    this.hideShortcutOverlay();
                }
            };
        }
    }

    hideShortcutOverlay() {
        if (this.shortcutOverlay) {
            this.shortcutOverlay.style.display = 'none';
        }
    }

    toggleShortcutsOverlay() {
        if (this.shortcutOverlay.style.display === 'block') {
            this.hideShortcutOverlay();
        } else {
            this.showShortcutOverlay();
        }
    }

    showShortcutFeedback(description) {
        // Show brief feedback when a shortcut is used
        const feedback = document.getElementById('shortcut-feedback') || this.createShortcutFeedback();
        feedback.textContent = description;
        feedback.style.opacity = '1';
        
        setTimeout(() => {
            feedback.style.opacity = '0';
        }, 1500);
    }

    createShortcutFeedback() {
        const feedback = document.createElement('div');
        feedback.id = 'shortcut-feedback';
        feedback.style.cssText = `
            position: fixed;
            bottom: 20px;
            right: 20px;
            background: var(--gf-accent);
            color: white;
            padding: 8px 12px;
            border-radius: 4px;
            font-size: 12px;
            opacity: 0;
            transition: opacity 0.3s ease;
            z-index: 10001;
            pointer-events: none;
        `;
        document.body.appendChild(feedback);
        return feedback;
    }

    showNotification(message, type = 'info') {
        if (window.showNotification) {
            window.showNotification(message, type);
        } else {
            console.log(`${type.toUpperCase()}: ${message}`);
        }
    }

    enable() {
        this.isEnabled = true;
    }

    disable() {
        this.isEnabled = false;
    }

    destroy() {
        document.removeEventListener('keydown', this.handleKeyDown);
        document.removeEventListener('keyup', this.handleKeyUp);
        
        if (this.shortcutOverlay) {
            document.body.removeChild(this.shortcutOverlay);
        }
        
        const feedback = document.getElementById('shortcut-feedback');
        if (feedback) {
            document.body.removeChild(feedback);
        }
    }
}

// Context Menu System
class ContextMenuManager {
    constructor() {
        this.currentMenu = null;
        this.currentTarget = null;
        this.init();
    }

    init() {
        // Hide context menu on clicks outside
        document.addEventListener('click', (e) => {
            if (!e.target.closest('.context-menu')) {
                this.hide();
            }
        });

        // Handle escape key
        document.addEventListener('keydown', (e) => {
            if (e.key === 'Escape') {
                this.hide();
            }
        });

        // Prevent default context menu
        document.addEventListener('contextmenu', (e) => {
            if (e.target.closest('[data-context-menu]')) {
                e.preventDefault();
                this.show(e);
            }
        });

        // Handle context menu actions
        document.addEventListener('click', (e) => {
            const menuItem = e.target.closest('.context-menu li[data-action]');
            if (menuItem && !menuItem.classList.contains('disabled')) {
                const action = menuItem.dataset.action;
                this.handleAction(action, this.currentTarget);
                this.hide();
            }
        });
    }

    show(event) {
        const target = event.target.closest('[data-context-menu]');
        if (!target) return;

        const menuType = target.dataset.contextMenu;
        const menu = document.getElementById(`${menuType}-context-menu`);
        
        if (!menu) {
            console.warn(`Context menu not found: ${menuType}-context-menu`);
            return;
        }

        this.currentTarget = target;
        this.currentMenu = menu;

        // Position menu
        const rect = target.getBoundingClientRect();
        menu.style.left = `${event.clientX}px`;
        menu.style.top = `${event.clientY}px`;

        // Ensure menu stays within viewport
        const menuRect = menu.getBoundingClientRect();
        const viewportWidth = window.innerWidth;
        const viewportHeight = window.innerHeight;

        if (menuRect.right > viewportWidth) {
            menu.style.left = `${viewportWidth - menuRect.width - 5}px`;
        }
        if (menuRect.bottom > viewportHeight) {
            menu.style.top = `${viewportHeight - menuRect.height - 5}px`;
        }

        // Update menu items based on target state
        this.updateMenuItems(menu, target);

        // Show menu
        menu.style.display = 'block';
    }

    hide() {
        if (this.currentMenu) {
            this.currentMenu.style.display = 'none';
            this.currentMenu = null;
            this.currentTarget = null;
        }
    }

    updateMenuItems(menu, target) {
        const items = menu.querySelectorAll('li[data-action]');
        items.forEach(item => {
            const action = item.dataset.action;
            item.classList.remove('disabled');

            // Add specific logic for different menu types and target states
            if (target.classList.contains('gauge-element')) {
                this.updateGaugeMenuItems(item, action, target);
            } else if (target.classList.contains('pid-row')) {
                this.updatePIDMenuItems(item, action, target);
            } else if (target.classList.contains('config-section')) {
                this.updateSectionMenuItems(item, action, target);
            }
        });
    }

    updateGaugeMenuItems(item, action, target) {
        switch (action) {
            case 'test':
                if (!target.dataset.pid || target.dataset.pid === 'none') {
                    item.classList.add('disabled');
                    item.title = 'Assign a PID to test this gauge';
                } else {
                    item.title = 'Send test value to gauge';
                }
                break;
            case 'calibrate':
                item.title = 'Run calibration sequence';
                break;
            case 'reset-position':
                item.title = 'Reset gauge to zero position';
                break;
            case 'duplicate':
                item.title = 'Create copy of this gauge configuration';
                break;
        }
    }

    updatePIDMenuItems(item, action, target) {
        const isCustomPID = target.dataset.custom === 'true';
        
        switch (action) {
            case 'edit':
                item.title = isCustomPID ? 'Edit custom PID' : 'View PID details';
                if (!isCustomPID) {
                    item.innerHTML = '👁️ View Details';
                }
                break;
            case 'delete':
                if (!isCustomPID) {
                    item.classList.add('disabled');
                    item.title = 'Cannot delete built-in PIDs';
                } else {
                    item.title = 'Delete custom PID';
                }
                break;
            case 'test':
                item.title = 'Query this PID from vehicle';
                break;
        }
    }

    updateSectionMenuItems(item, action, target) {
        const hasUnsavedChanges = target.classList.contains('modified');
        
        switch (action) {
            case 'reset-section':
                if (!hasUnsavedChanges) {
                    item.classList.add('disabled');
                    item.title = 'No changes to reset';
                } else {
                    item.title = 'Reset section to last saved state';
                }
                break;
            case 'paste-settings':
                if (!this.hasClipboardData()) {
                    item.classList.add('disabled');
                    item.title = 'No settings in clipboard';
                } else {
                    item.title = 'Paste settings from clipboard';
                }
                break;
        }
    }

    hasClipboardData() {
        return localStorage.getItem('gaugeforge-clipboard') !== null;
    }

    handleAction(action, target) {
        console.log(`Context menu action: ${action} on`, target);

        // Dispatch custom event for action handling
        const event = new CustomEvent('contextMenuAction', {
            detail: { action, target }
        });
        document.dispatchEvent(event);

        // Handle built-in actions
        switch (action) {
            case 'configure':
                this.configureGauge(target);
                break;
            case 'duplicate':
                this.duplicateElement(target);
                break;
            case 'test':
                this.testElement(target);
                break;
            case 'delete':
                this.deleteElement(target);
                break;
            case 'calibrate':
                this.calibrateGauge(target);
                break;
            case 'reset-position':
                this.resetGaugePosition(target);
                break;
            case 'edit':
                this.editPID(target);
                break;
            case 'view-details':
                this.viewPIDDetails(target);
                break;
            case 'export':
                this.exportElement(target);
                break;
            case 'export-section':
                this.exportSection(target);
                break;
            case 'import-section':
                this.importSection(target);
                break;
            case 'reset-section':
                this.resetSection(target);
                break;
            case 'copy-settings':
                this.copySettings(target);
                break;
            case 'paste-settings':
                this.pasteSettings(target);
                break;
        }
    }

    configureGauge(target) {
        const gaugeId = target.dataset.gaugeId || target.id;
        if (window.openConfigModal) {
            window.openConfigModal(gaugeId);
        } else {
            console.warn('Gauge configuration modal not available');
        }
    }

    duplicateElement(target) {
        if (target.classList.contains('gauge-element')) {
            this.duplicateGauge(target);
        } else if (target.classList.contains('pid-row')) {
            this.duplicatePID(target);
        }
    }

    duplicateGauge(target) {
        // Create a copy of the gauge configuration
        const gaugeData = this.extractGaugeData(target);
        gaugeData.name = `${gaugeData.name} (Copy)`;
        
        // Find an available position
        const availablePosition = this.findAvailableGaugePosition();
        if (availablePosition) {
            gaugeData.position = availablePosition;
            this.createGaugeFromData(gaugeData);
            this.showNotification('Gauge duplicated successfully', 'success');
        } else {
            this.showNotification('No available positions for new gauge', 'warning');
        }
    }

    duplicatePID(target) {
        const pidData = this.extractPIDData(target);
        pidData.id = `${pidData.id}_copy_${Date.now()}`;
        pidData.name = `${pidData.name} (Copy)`;
        
        // Add to custom PIDs
        if (window.addCustomPID) {
            window.addCustomPID(pidData);
            this.showNotification('PID duplicated successfully', 'success');
        }
    }

    testElement(target) {
        if (target.classList.contains('gauge-element')) {
            this.testGauge(target);
        } else if (target.classList.contains('pid-row')) {
            this.testPID(target);
        }
    }

    testGauge(target) {
        const gaugeId = target.dataset.gaugeId;
        const testValue = Math.random() * 100; // Random test value
        
        // Send test value to gauge
        if (window.sendGaugeTestValue) {
            window.sendGaugeTestValue(gaugeId, testValue);
            this.showNotification(`Test value ${testValue.toFixed(1)} sent to gauge`, 'info');
        }
    }

    testPID(target) {
        const pidId = target.dataset.pidId;
        
        if (window.testPIDQuery) {
            window.testPIDQuery(pidId).then(result => {
                this.showNotification(`PID test result: ${result}`, 'info');
            }).catch(error => {
                this.showNotification(`PID test failed: ${error.message}`, 'error');
            });
        }
    }

    deleteElement(target) {
        if (confirm('Are you sure you want to delete this item?')) {
            if (target.classList.contains('gauge-element')) {
                this.deleteGauge(target);
            } else if (target.classList.contains('pid-row')) {
                this.deletePID(target);
            }
        }
    }

    deleteGauge(target) {
        const gaugeId = target.dataset.gaugeId;
        if (window.removeGauge) {
            window.removeGauge(gaugeId);
            this.showNotification('Gauge deleted', 'success');
        }
    }

    deletePID(target) {
        const pidId = target.dataset.pidId;
        if (window.removeCustomPID) {
            window.removeCustomPID(pidId);
            this.showNotification('PID deleted', 'success');
        }
    }

    calibrateGauge(target) {
        const gaugeId = target.dataset.gaugeId;
        if (window.startGaugeCalibration) {
            window.startGaugeCalibration(gaugeId);
            this.showNotification('Starting gauge calibration...', 'info');
        }
    }

    resetGaugePosition(target) {
        const gaugeId = target.dataset.gaugeId;
        if (window.resetGaugePosition) {
            window.resetGaugePosition(gaugeId);
            this.showNotification('Gauge position reset', 'success');
        }
    }

    editPID(target) {
        const pidId = target.dataset.pidId;
        if (window.openPIDEditor) {
            window.openPIDEditor(pidId);
        }
    }

    viewPIDDetails(target) {
        const pidId = target.dataset.pidId;
        if (window.showPIDDetails) {
            window.showPIDDetails(pidId);
        }
    }

    exportElement(target) {
        const data = target.classList.contains('gauge-element') ? 
            this.extractGaugeData(target) : this.extractPIDData(target);
        
        this.downloadJSON(data, `${data.name || data.id}_export.json`);
        this.showNotification('Element exported', 'success');
    }

    exportSection(target) {
        const sectionId = target.id;
        const sectionData = this.extractSectionData(sectionId);
        
        this.downloadJSON(sectionData, `${sectionId}_export.json`);
        this.showNotification('Section exported', 'success');
    }

    importSection(target) {
        const input = document.createElement('input');
        input.type = 'file';
        input.accept = '.json';
        input.onchange = (e) => {
            const file = e.target.files[0];
            if (file) {
                this.importSectionFromFile(file, target);
            }
        };
        input.click();
    }

    resetSection(target) {
        if (confirm('Reset this section to default values? Unsaved changes will be lost.')) {
            const sectionId = target.id;
            if (window.resetSectionToDefaults) {
                window.resetSectionToDefaults(sectionId);
                this.showNotification('Section reset to defaults', 'success');
            }
        }
    }

    copySettings(target) {
        const sectionData = this.extractSectionData(target.id);
        localStorage.setItem('gaugeforge-clipboard', JSON.stringify({
            type: 'section',
            data: sectionData,
            timestamp: Date.now()
        }));
        this.showNotification('Settings copied to clipboard', 'success');
    }

    pasteSettings(target) {
        try {
            const clipboardData = JSON.parse(localStorage.getItem('gaugeforge-clipboard'));
            if (clipboardData && clipboardData.type === 'section') {
                this.applySectionData(target.id, clipboardData.data);
                this.showNotification('Settings pasted successfully', 'success');
            }
        } catch (error) {
            this.showNotification('Failed to paste settings', 'error');
        }
    }

    // Helper methods
    extractGaugeData(target) {
        // Extract gauge configuration data from DOM element
        return {
            id: target.dataset.gaugeId,
            name: target.querySelector('.gauge-name')?.textContent || 'Unknown',
            type: target.dataset.gaugeType || 'analog',
            position: target.dataset.position,
            pid: target.dataset.pid
        };
    }

    extractPIDData(target) {
        // Extract PID data from DOM element
        return {
            id: target.dataset.pidId,
            name: target.querySelector('.pid-name')?.textContent || 'Unknown',
            command: target.dataset.command,
            formula: target.dataset.formula,
            units: target.dataset.units
        };
    }

    extractSectionData(sectionId) {
        // Extract section configuration data
        const section = document.getElementById(sectionId);
        const data = {};
        
        // Collect form data from section
        const inputs = section.querySelectorAll('input, select, textarea');
        inputs.forEach(input => {
            data[input.id || input.name] = input.value;
        });
        
        return { sectionId, data };
    }

    findAvailableGaugePosition() {
        // Find an available position in the dashboard
        const usedPositions = Array.from(document.querySelectorAll('.gauge-element'))
            .map(el => parseInt(el.dataset.position))
            .filter(pos => !isNaN(pos));
        
        for (let i = 1; i <= 12; i++) {
            if (!usedPositions.includes(i)) {
                return i;
            }
        }
        return null;
    }

    createGaugeFromData(gaugeData) {
        // Create new gauge element from data
        if (window.addGauge) {
            window.addGauge(gaugeData);
        }
    }

    downloadJSON(data, filename) {
        const blob = new Blob([JSON.stringify(data, null, 2)], { type: 'application/json' });
        const url = URL.createObjectURL(blob);
        const a = document.createElement('a');
        a.href = url;
        a.download = filename;
        a.click();
        URL.revokeObjectURL(url);
    }

    importSectionFromFile(file, target) {
        const reader = new FileReader();
        reader.onload = (e) => {
            try {
                const data = JSON.parse(e.target.result);
                this.applySectionData(target.id, data.data || data);
                this.showNotification('Section imported successfully', 'success');
            } catch (error) {
                this.showNotification('Failed to import section', 'error');
            }
        };
        reader.readAsText(file);
    }

    applySectionData(sectionId, data) {
        const section = document.getElementById(sectionId);
        if (!section) return;
        
        // Apply data to form elements
        Object.keys(data).forEach(key => {
            const element = section.querySelector(`#${key}, [name="${key}"]`);
            if (element) {
                element.value = data[key];
                // Trigger change event
                element.dispatchEvent(new Event('change', { bubbles: true }));
            }
        });
    }

    // Alert System Methods

    /**
     * Show the Create PID Alert modal
     */
    showCreatePidAlertModal() {
        // Populate PID dropdown
        this.populatePidDropdown();
        this.showModal('create-pid-alert-modal');
    }

    /**
     * Show the Create System Alert modal
     */
    showCreateSystemAlertModal() {
        this.showModal('create-system-alert-modal');
    }

    /**
     * Show the Alert Settings modal
     */
    showAlertSettingsModal() {
        // Load current settings
        this.loadAlertSettings();
        this.showModal('alert-settings-modal');
    }

    /**
     * Show a modal
     */
    showModal(modalId) {
        const modal = document.getElementById(modalId);
        if (modal) {
            modal.style.display = 'block';
            document.body.classList.add('modal-open');
        }
    }

    /**
     * Hide a modal
     */
    hideModal(modalId) {
        const modal = document.getElementById(modalId);
        if (modal) {
            modal.style.display = 'none';
            document.body.classList.remove('modal-open');
            this.clearModalForm(modalId);
        }
    }

    /**
     * Clear modal form data
     */
    clearModalForm(modalId) {
        const modal = document.getElementById(modalId);
        if (modal) {
            const inputs = modal.querySelectorAll('input, select, textarea');
            inputs.forEach(input => {
                if (input.type === 'checkbox') {
                    input.checked = input.dataset.defaultChecked === 'true';
                } else {
                    input.value = input.dataset.defaultValue || '';
                }
            });
        }
    }

    /**
     * Populate PID dropdown for alert creation
     */
    async populatePidDropdown() {
        const pidSelect = document.getElementById('alert-pid-select');
        if (!pidSelect) return;

        try {
            // Get available PIDs from the main process
            const pids = await window.electronAPI.invoke('get-available-pids') || [];
            
            // Clear existing options except the first one
            pidSelect.innerHTML = '<option value="">Select PID...</option>';
            
            // Add PIDs to dropdown
            pids.forEach(pid => {
                const option = document.createElement('option');
                option.value = pid.id || pid.pid;
                option.textContent = `${pid.name || pid.description} (${pid.id || pid.pid})`;
                pidSelect.appendChild(option);
            });
        } catch (error) {
            console.error('Failed to populate PID dropdown:', error);
            // Fallback to common PIDs if API call fails
            const commonPids = [
                { id: 'RPM', name: 'Engine RPM' },
                { id: 'SPEED', name: 'Vehicle Speed' },
                { id: 'COOLANT_TEMP', name: 'Coolant Temperature' },
                { id: 'INTAKE_TEMP', name: 'Intake Temperature' },
                { id: 'MAF', name: 'Mass Air Flow' },
                { id: 'THROTTLE_POS', name: 'Throttle Position' }
            ];
            
            commonPids.forEach(pid => {
                const option = document.createElement('option');
                option.value = pid.id;
                option.textContent = pid.name + ` (${pid.id})`;
                pidSelect.appendChild(option);
            });
        }
    }

    /**
     * Create a PID alert rule
     */
    async createPidAlert() {
        const pidId = document.getElementById('alert-pid-select').value;
        const description = document.getElementById('alert-description').value.trim();
        const warningThreshold = parseFloat(document.getElementById('warning-threshold').value);
        const criticalThreshold = parseFloat(document.getElementById('critical-threshold').value);
        const condition = document.getElementById('threshold-condition').value;
        const audioEnabled = document.getElementById('alert-audio-enabled').checked;
        const visualEnabled = document.getElementById('alert-visual-enabled').checked;

        // Validate inputs
        if (!pidId || !description || isNaN(warningThreshold) || isNaN(criticalThreshold)) {
            this.updateStatus('Please fill in all required fields with valid values', 'error');
            return;
        }

        try {
            const alertRule = {
                pidId,
                description,
                warningThreshold,
                criticalThreshold,
                condition,
                audioEnabled,
                visualEnabled
            };

            const result = await window.electronAPI.invoke('create-pid-alert', alertRule);
            
            if (result.success) {
                this.updateStatus('PID alert rule created successfully', 'ok');
                this.hideModal('create-pid-alert-modal');
                this.refreshAlertSystem();
            } else {
                this.updateStatus(`Failed to create PID alert: ${result.error}`, 'error');
            }
        } catch (error) {
            console.error('Error creating PID alert:', error);
            this.updateStatus('Failed to create PID alert rule', 'error');
        }
    }

    /**
     * Create a system alert rule
     */
    async createSystemAlert() {
        const alertType = document.getElementById('system-alert-type').value;
        const description = document.getElementById('system-alert-description').value.trim();
        const threshold = parseFloat(document.getElementById('system-alert-threshold').value);
        const condition = document.getElementById('system-alert-condition').value;

        // Validate inputs
        if (!alertType || !description || isNaN(threshold)) {
            this.updateStatus('Please fill in all required fields with valid values', 'error');
            return;
        }

        try {
            const alertRule = {
                type: alertType,
                description,
                threshold,
                condition
            };

            const result = await window.electronAPI.invoke('create-system-alert', alertRule);
            
            if (result.success) {
                this.updateStatus('System alert rule created successfully', 'ok');
                this.hideModal('create-system-alert-modal');
                this.refreshAlertSystem();
            } else {
                this.updateStatus(`Failed to create system alert: ${result.error}`, 'error');
            }
        } catch (error) {
            console.error('Error creating system alert:', error);
            this.updateStatus('Failed to create system alert rule', 'error');
        }
    }

    /**
     * Save alert system settings
     */
    async saveAlertSettings() {
        const settings = {
            audioEnabled: document.getElementById('global-audio-enabled').checked,
            visualEnabled: document.getElementById('global-visual-enabled').checked,
            systemAlertsEnabled: document.getElementById('system-alerts-enabled').checked,
            debugMode: document.getElementById('debug-mode-enabled').checked,
            notificationTimeout: parseInt(document.getElementById('notification-timeout').value) * 1000, // Convert to ms
            cooldownPeriod: parseInt(document.getElementById('cooldown-period').value) * 1000 // Convert to ms
        };

        try {
            const result = await window.electronAPI.invoke('update-alert-config', settings);
            
            if (result.success) {
                this.updateStatus('Alert settings saved successfully', 'ok');
                this.hideModal('alert-settings-modal');
            } else {
                this.updateStatus(`Failed to save alert settings: ${result.error}`, 'error');
            }
        } catch (error) {
            console.error('Error saving alert settings:', error);
            this.updateStatus('Failed to save alert settings', 'error');
        }
    }

    /**
     * Load current alert settings into the modal
     */
    async loadAlertSettings() {
        try {
            const settings = await window.electronAPI.invoke('get-alert-config');
            
            if (settings) {
                document.getElementById('global-audio-enabled').checked = settings.audioEnabled !== false;
                document.getElementById('global-visual-enabled').checked = settings.visualEnabled !== false;
                document.getElementById('system-alerts-enabled').checked = settings.systemAlertsEnabled !== false;
                document.getElementById('debug-mode-enabled').checked = settings.debugMode === true;
                document.getElementById('notification-timeout').value = Math.floor((settings.notificationTimeout || 5000) / 1000);
                document.getElementById('cooldown-period').value = Math.floor((settings.cooldownPeriod || 30000) / 1000);
            }
        } catch (error) {
            console.error('Error loading alert settings:', error);
        }
    }

    /**
     * Switch alert tabs
     */
    switchAlertTab(tabId) {
        // Hide all tab contents
        document.querySelectorAll('.alert-tab-content').forEach(tab => {
            tab.style.display = 'none';
        });

        // Remove active class from all tab buttons
        document.querySelectorAll('.alert-tab-btn').forEach(btn => {
            btn.classList.remove('active');
        });

        // Show selected tab content
        const selectedTab = document.getElementById(tabId);
        if (selectedTab) {
            selectedTab.style.display = 'block';
        }

        // Mark selected tab button as active
        const selectedBtn = document.querySelector(`[data-tab="${tabId}"]`);
        if (selectedBtn) {
            selectedBtn.classList.add('active');
        }

        // Refresh data for the selected tab
        this.refreshAlertTabData(tabId);
    }

    /**
     * Refresh data for a specific alert tab
     */
    async refreshAlertTabData(tabId) {
        switch (tabId) {
            case 'active-alerts-tab':
                await this.refreshActiveAlerts();
                break;
            case 'alert-rules-tab':
                await this.refreshAlertRules();
                break;
            case 'alert-history-tab':
                await this.refreshAlertHistory();
                break;
        }
    }

    /**
     * Refresh active alerts display
     */
    async refreshActiveAlerts() {
        const container = document.getElementById('active-alerts-list');
        if (!container) return;

        try {
            const activeAlerts = await window.electronAPI.invoke('get-active-alerts');
            
            if (activeAlerts.length === 0) {
                container.innerHTML = '<div class="empty-state">No active alerts</div>';
                return;
            }

            container.innerHTML = activeAlerts.map(alert => `
                <div class="alert-card ${alert.level}">
                    <div class="alert-header">
                        <span class="alert-title">${alert.description || 'Alert'}</span>
                        <span class="alert-time">${new Date(alert.timestamp).toLocaleTimeString()}</span>
                    </div>
                    <div class="alert-body">
                        <p>${alert.message || alert.details}</p>
                        ${alert.pidValue !== undefined ? `<p>Current Value: ${alert.pidValue}</p>` : ''}
                    </div>
                    <div class="alert-actions">
                        <button class="btn btn-sm acknowledge-alert-btn" data-alert-id="${alert.id}">Acknowledge</button>
                        <button class="btn btn-sm resolve-alert-btn" data-alert-id="${alert.id}">Resolve</button>
                    </div>
                </div>
            `).join('');
        } catch (error) {
            console.error('Error refreshing active alerts:', error);
            container.innerHTML = '<div class="error-state">Failed to load active alerts</div>';
        }
    }

    /**
     * Refresh alert rules display
     */
    async refreshAlertRules() {
        const container = document.getElementById('alert-rules-list');
        if (!container) return;

        try {
            const alertRules = await window.electronAPI.invoke('get-alert-rules');
            
            if (alertRules.length === 0) {
                container.innerHTML = '<div class="empty-state">No alert rules configured</div>';
                return;
            }

            container.innerHTML = alertRules.map(rule => `
                <div class="alert-rule-card">
                    <div class="rule-header">
                        <span class="rule-title">${rule.description}</span>
                        <span class="rule-type">${rule.pidId ? 'PID Alert' : 'System Alert'}</span>
                    </div>
                    <div class="rule-body">
                        ${rule.pidId ? `<p>PID: ${rule.pidId}</p>` : `<p>Type: ${rule.type}</p>`}
                        ${rule.warningThreshold !== undefined ? `<p>Warning: ${rule.condition} ${rule.warningThreshold}</p>` : ''}
                        ${rule.criticalThreshold !== undefined ? `<p>Critical: ${rule.condition} ${rule.criticalThreshold}</p>` : ''}
                        ${rule.threshold !== undefined ? `<p>Threshold: ${rule.condition} ${rule.threshold}</p>` : ''}
                    </div>
                    <div class="rule-actions">
                        <button class="btn btn-sm btn-danger delete-alert-rule-btn" data-rule-id="${rule.id}">Delete</button>
                    </div>
                </div>
            `).join('');
        } catch (error) {
            console.error('Error refreshing alert rules:', error);
            container.innerHTML = '<div class="error-state">Failed to load alert rules</div>';
        }
    }

    /**
     * Refresh alert history display
     */
    async refreshAlertHistory() {
        const container = document.getElementById('alert-history-list');
        if (!container) return;

        try {
            const alertHistory = await window.electronAPI.invoke('get-alert-history');
            
            if (alertHistory.length === 0) {
                container.innerHTML = '<div class="empty-state">No alert history</div>';
                return;
            }

            container.innerHTML = alertHistory.slice(0, 50).map(alert => `
                <div class="alert-history-item ${alert.level}">
                    <div class="history-header">
                        <span class="history-title">${alert.description || 'Alert'}</span>
                        <span class="history-time">${new Date(alert.timestamp).toLocaleString()}</span>
                    </div>
                    <div class="history-body">
                        <p>${alert.message || alert.details}</p>
                        ${alert.resolvedAt ? `<p class="resolved">Resolved: ${new Date(alert.resolvedAt).toLocaleString()}</p>` : ''}
                    </div>
                </div>
            `).join('');
        } catch (error) {
            console.error('Error refreshing alert history:', error);
            container.innerHTML = '<div class="error-state">Failed to load alert history</div>';
        }
    }

    /**
     * Acknowledge an alert
     */
    async acknowledgeAlert(alertId) {
        try {
            const result = await window.electronAPI.invoke('acknowledge-alert', alertId);
            
            if (result.success) {
                this.updateStatus('Alert acknowledged', 'ok');
                this.refreshAlertSystem();
            } else {
                this.updateStatus(`Failed to acknowledge alert: ${result.error}`, 'error');
            }
        } catch (error) {
            console.error('Error acknowledging alert:', error);
            this.updateStatus('Failed to acknowledge alert', 'error');
        }
    }

    /**
     * Resolve an alert
     */
    async resolveAlert(alertId) {
        try {
            const result = await window.electronAPI.invoke('resolve-alert', alertId);
            
            if (result.success) {
                this.updateStatus('Alert resolved', 'ok');
                this.refreshAlertSystem();
            } else {
                this.updateStatus(`Failed to resolve alert: ${result.error}`, 'error');
            }
        } catch (error) {
            console.error('Error resolving alert:', error);
            this.updateStatus('Failed to resolve alert', 'error');
        }
    }

    /**
     * Delete an alert rule
     */
    async deleteAlertRule(ruleId) {
        if (!confirm('Are you sure you want to delete this alert rule?')) {
            return;
        }

        try {
            const result = await window.electronAPI.invoke('delete-alert-rule', ruleId);
            
            if (result.success) {
                this.updateStatus('Alert rule deleted', 'ok');
                this.refreshAlertSystem();
            } else {
                this.updateStatus(`Failed to delete alert rule: ${result.error}`, 'error');
            }
        } catch (error) {
            console.error('Error deleting alert rule:', error);
            this.updateStatus('Failed to delete alert rule', 'error');
        }
    }

    /**
     * Setup Advanced Alert System
     */
    setupAlertSystem() {
        console.log('Setting up Advanced Alert System...');
        
        try {
            // The alert system integration is loaded automatically via alert-system-integration.js
            // This setup method can be used for additional configuration if needed
            
            console.log('Advanced Alert System setup complete');
        } catch (error) {
            console.warn('⚠️  Advanced Alert System not available:', error);
        }
    }

    /**
     * Refresh the entire alert system display
     */
    async refreshAlertSystem() {
        const alertsSection = document.getElementById('alerts');
        if (!alertsSection || alertsSection.style.display === 'none') {
            return; // Don't refresh if alerts section is not visible
        }

        // Get active tab and refresh its data
        const activeTab = document.querySelector('.alert-tab-btn.active');
        if (activeTab) {
            const tabId = activeTab.dataset.tab;
            await this.refreshAlertTabData(tabId);
        } else {
            // Default to active alerts tab
            this.switchAlertTab('active-alerts-tab');
        }
    }

    showNotification(message, type = 'info') {
        if (window.showNotification) {
            window.showNotification(message, type);
        } else {
            console.log(`${type.toUpperCase()}: ${message}`);
        }
    }
}

// Initialize auto-discovery when DOM is ready
document.addEventListener('DOMContentLoaded', () => {
    window.autoDiscovery = new AutoDiscoveryManager();
    window.i2cInterface = new I2CExpansionInterface();
    window.platformInterface = new PlatformInterface();
    window.errorLogsInterface = new ErrorLogsInterface();
    window.contextMenuManager = new ContextMenuManager();
    window.tooltipManager = new TooltipManager();
    window.keyboardShortcuts = new KeyboardShortcutManager();
});

})(); // End IIFE wrapper to prevent multiple execution