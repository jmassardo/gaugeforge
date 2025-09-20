const { app, ipcMain } = require('electron');
const path = require('path');
const fs = require('fs');
const yaml = require('js-yaml');

// Import our modular components
const SettingsManager = require('./modules/settings-manager');
const WindowManager = require('./modules/window-manager');
const MenuManager = require('./modules/menu-manager');
const ConfigManager = require('./modules/config-manager');

// Enhanced managers
const { PlatformManager } = require('./platform-manager');
const EnhancedOBDManager = require('./enhanced-obd-manager');
const CalculatedPIDManager = require('./calculated-pid-manager');
const { AdvancedAlertSystem } = require('./modules/advanced-alert-system');
const { AlertDashboard } = require('./modules/alert-dashboard');

// Gauge Simulation Engine components
const GaugeSimulationEngine = require('./modules/gauge-simulation-engine');
const GaugeSimulationDashboard = require('./modules/gauge-simulation-dashboard');

// Error handling system
const { getGlobalErrorHandler, getGlobalLogger, ConfigurationError, PlatformError } = require('./error-handling');

/**
 * Main Application Class - Coordinates all modules
 */
class GaugeForgeApp {
    constructor() {
        this.settingsManager = new SettingsManager();
        this.windowManager = new WindowManager();
        this.configManager = new ConfigManager(this.windowManager, this.settingsManager);
        this.menuManager = new MenuManager(this.windowManager, this.configManager, this.settingsManager);
        
        // Error handling system
        this.errorHandler = getGlobalErrorHandler();
        this.logger = getGlobalLogger();
        
        // Platform management
        this.platformManager = new PlatformManager();
        
        // OBD and PID managers (to be refactored later)
        this.obdManager = null;
        this.calculatedPIDManager = null;
        this.alertSystem = null;
        this.alertDashboard = null;
        
        // Gauge simulation components
        this.simulationEngine = null;
        this.simulationDashboard = null;
        
        // Live monitoring state
        this.liveDataInterval = null;
        this.isMonitoring = false;
        
        this.init();
    }

    /**
     * Initialize the application
     */
    init() {
        this.setupAppEventHandlers();
        this.setupRemainingIPCHandlers();
        this.initializeOBDManager();
        this.initializeCalculatedPIDManager();
        this.initializeAdvancedAlertSystem();
        this.setupSimulationEngineIPCHandlers();
    }

    /**
     * Setup main app event handlers
     */
    setupAppEventHandlers() {
        app.whenReady().then(() => {
            const mainWindow = this.windowManager.createMainWindow();
            this.menuManager.createMenu();
            
            // The renderer will request the initial configuration load when it's ready
        });

        app.on('window-all-closed', () => {
            if (process.platform !== 'darwin') {
                app.quit();
            }
        });

        app.on('activate', () => {
            if (this.windowManager.getMainWindow() === null) {
                this.windowManager.createMainWindow();
            }
        });
    }

    /**
     * Initialize OBD Manager
     */
    initializeOBDManager() {
        if (!this.obdManager) {
            this.obdManager = new EnhancedOBDManager();
            
            // Set up event forwarding for alert system
            this.obdManager.on('dataUpdate', (data) => {
                // Forward OBD data updates to alert system
                if (this.alertSystem) {
                    this.alertSystem.handleDataSourceUpdate(data.sourceId, data.data);
                }
            });
            
            // Set up connection status events
            this.obdManager.on('connected', (info) => {
                console.log('OBD Manager connected:', info);
            });
            
            this.obdManager.on('disconnected', (info) => {
                console.log('OBD Manager disconnected:', info);
            });
            
            this.obdManager.on('connectionError', (error) => {
                console.error('OBD Manager connection error:', error);
            });
        }
    }

    /**
     * Initialize Calculated PID Manager
     */
    initializeCalculatedPIDManager() {
        if (!this.calculatedPIDManager) {
            this.calculatedPIDManager = new CalculatedPIDManager();
        }
    }

    /**
     * Initialize Advanced Alert System
     */
    initializeAdvancedAlertSystem() {
        if (!this.alertSystem) {
            this.alertSystem = new AdvancedAlertSystem({
                maxActiveAlerts: 50,
                alertHistorySize: 1000,
                evaluationInterval: 100,
                notificationConfig: {
                    enableAudio: true,
                    enableDesktop: true,
                    enableVisual: true
                }
            });
            
            // Register OBD data source when available
            if (this.obdManager) {
                this.alertSystem.registerDataSource('obd', this.obdManager);
            }
            
            // Register calculated PID data source when available
            if (this.calculatedPIDManager) {
                this.alertSystem.registerDataSource('calculated', this.calculatedPIDManager);
            }
            
            // Setup event listeners for alert system
            this.setupAlertSystemEvents();
            
            this.logger.logInfo('Advanced Alert System initialized');
        }
    }

    /**
     * Setup event listeners for the alert system
     */
    setupAlertSystemEvents() {
        if (!this.alertSystem) return;
        
        // Listen for alerts being triggered
        this.alertSystem.on('alertTriggered', (alert) => {
            this.logger.logInfo(`Alert triggered: ${alert.name} (${alert.severity})`);
            
            // Send alert to renderer process for display
            const mainWindow = this.windowManager.getMainWindow();
            if (mainWindow) {
                mainWindow.webContents.send('alert-triggered', alert);
            }
        });
        
        // Listen for alerts being acknowledged
        this.alertSystem.on('alertAcknowledged', (alert) => {
            this.logger.logInfo(`Alert acknowledged: ${alert.name}`);
            
            const mainWindow = this.windowManager.getMainWindow();
            if (mainWindow) {
                mainWindow.webContents.send('alert-acknowledged', alert);
            }
        });
        
        // Listen for alerts being resolved
        this.alertSystem.on('alertResolved', (alert) => {
            this.logger.logInfo(`Alert resolved: ${alert.name}`);
            
            const mainWindow = this.windowManager.getMainWindow();
            if (mainWindow) {
                mainWindow.webContents.send('alert-resolved', alert);
            }
        });
        
        // Listen for system status changes
        this.alertSystem.on('monitoringStarted', () => {
            this.logger.logInfo('Alert system monitoring started');
            
            const mainWindow = this.windowManager.getMainWindow();
            if (mainWindow) {
                mainWindow.webContents.send('alert-monitoring-status', { active: true });
            }
        });
        
        this.alertSystem.on('monitoringStopped', () => {
            this.logger.logInfo('Alert system monitoring stopped');
            
            const mainWindow = this.windowManager.getMainWindow();
            if (mainWindow) {
                mainWindow.webContents.send('alert-monitoring-status', { active: false });
            }
        });
    }

    /**
     * Initialize Gauge Simulation Engine
     */
    initializeSimulationEngine() {
        if (!this.simulationEngine) {
            // Note: Canvas will be created in the renderer process
            this.simulationEngine = new GaugeSimulationEngine({
                width: 800,
                height: 600,
                backgroundColor: '#1a202c'
            });
            
            this.simulationDashboard = new GaugeSimulationDashboard(this.simulationEngine);
            this.logger.logInfo('Gauge Simulation Engine initialized');
        }
    }

    /**
     * Setup IPC handlers for Gauge Simulation Engine
     */
    setupSimulationEngineIPCHandlers() {
        // Initialize simulation engine
        ipcMain.handle('init-simulation-engine', async (event, config = {}) => {
            try {
                this.initializeSimulationEngine();
                return { success: true, message: 'Simulation engine initialized' };
            } catch (error) {
                this.logger.logError('Failed to initialize simulation engine', error);
                return { error: error.message };
            }
        });

        // Show/hide simulation dashboard
        ipcMain.handle('show-simulation-dashboard', async () => {
            try {
                if (!this.simulationDashboard) {
                    this.initializeSimulationEngine();
                }
                // Dashboard will be shown in renderer process
                return { success: true };
            } catch (error) {
                return { error: error.message };
            }
        });

        // Create gauge
        ipcMain.handle('create-simulation-gauge', async (event, { gaugeId, templateId, options }) => {
            try {
                if (!this.simulationEngine) {
                    this.initializeSimulationEngine();
                }
                
                const gauge = this.simulationEngine.createGauge(gaugeId, templateId, options);
                return { 
                    success: true, 
                    gauge: {
                        id: gauge.id,
                        templateId: gauge.templateId,
                        position: gauge.getPosition(),
                        size: gauge.size
                    }
                };
            } catch (error) {
                return { error: error.message };
            }
        });

        // Remove gauge
        ipcMain.handle('remove-simulation-gauge', async (event, gaugeId) => {
            try {
                if (!this.simulationEngine) {
                    return { error: 'Simulation engine not initialized' };
                }
                
                const removed = this.simulationEngine.removeGauge(gaugeId);
                return { success: removed };
            } catch (error) {
                return { error: error.message };
            }
        });

        // Bind gauge data
        ipcMain.handle('bind-gauge-data', async (event, { gaugeId, sourceId, parameter }) => {
            try {
                if (!this.simulationEngine) {
                    return { error: 'Simulation engine not initialized' };
                }
                
                const result = this.simulationEngine.bindGaugeData(gaugeId, sourceId, parameter);
                return { success: result };
            } catch (error) {
                return { error: error.message };
            }
        });

        // Start simulation
        ipcMain.handle('start-simulation', async () => {
            try {
                if (!this.simulationEngine) {
                    this.initializeSimulationEngine();
                }
                
                this.simulationEngine.start();
                return { success: true, message: 'Simulation started' };
            } catch (error) {
                return { error: error.message };
            }
        });

        // Stop simulation
        ipcMain.handle('stop-simulation', async () => {
            try {
                if (!this.simulationEngine) {
                    return { error: 'Simulation engine not initialized' };
                }
                
                this.simulationEngine.stop();
                return { success: true, message: 'Simulation stopped' };
            } catch (error) {
                return { error: error.message };
            }
        });

        // Get simulation status
        ipcMain.handle('get-simulation-status', async () => {
            try {
                if (!this.simulationEngine) {
                    return { 
                        running: false, 
                        gaugeCount: 0,
                        fps: 0,
                        performance: { renderTime: 0, updateTime: 0 }
                    };
                }
                
                return {
                    running: this.simulationEngine.animation.running,
                    gaugeCount: this.simulationEngine.gauges.size,
                    fps: this.simulationEngine.animation.fps,
                    performance: this.simulationEngine.performance
                };
            } catch (error) {
                return { error: error.message };
            }
        });

        // Export simulation configuration
        ipcMain.handle('export-simulation-config', async (event, filePath) => {
            try {
                if (!this.simulationEngine) {
                    return { error: 'Simulation engine not initialized' };
                }
                
                const config = this.simulationEngine.exportConfiguration();
                const jsonString = JSON.stringify(config, null, 2);
                
                fs.writeFileSync(filePath, jsonString, 'utf8');
                return { success: true, message: 'Simulation configuration exported' };
            } catch (error) {
                return { error: error.message };
            }
        });

        // Import simulation configuration
        ipcMain.handle('import-simulation-config', async (event, filePath) => {
            try {
                if (!this.simulationEngine) {
                    this.initializeSimulationEngine();
                }
                
                const configData = fs.readFileSync(filePath, 'utf8');
                const config = JSON.parse(configData);
                
                this.simulationEngine.importConfiguration(config);
                return { success: true, message: 'Simulation configuration imported' };
            } catch (error) {
                return { error: error.message };
            }
        });

        // Get gauge templates
        ipcMain.handle('get-gauge-templates', async () => {
            try {
                if (!this.simulationEngine) {
                    this.initializeSimulationEngine();
                }
                
                const templates = {};
                for (const [id, template] of this.simulationEngine.gaugeTemplates) {
                    templates[id] = {
                        id,
                        name: template.name,
                        type: template.type,
                        description: template.description || 'Gauge template'
                    };
                }
                
                return { success: true, templates };
            } catch (error) {
                return { error: error.message };
            }
        });

        // Update gauge properties
        ipcMain.handle('update-gauge-properties', async (event, { gaugeId, properties }) => {
            try {
                if (!this.simulationEngine) {
                    return { error: 'Simulation engine not initialized' };
                }
                
                const gauge = this.simulationEngine.getGauge(gaugeId);
                if (!gauge) {
                    return { error: 'Gauge not found' };
                }
                
                // Apply properties
                if (properties.position) {
                    gauge.setPosition(properties.position.x, properties.position.y);
                }
                if (properties.size) {
                    gauge.setSize(properties.size.width, properties.size.height);
                }
                if (properties.rotation !== undefined) {
                    gauge.rotation = properties.rotation;
                }
                if (properties.scale !== undefined) {
                    gauge.scale = properties.scale;
                }
                if (properties.opacity !== undefined) {
                    gauge.opacity = properties.opacity;
                }
                if (properties.visible !== undefined) {
                    gauge.isVisible = properties.visible;
                }
                if (properties.active !== undefined) {
                    gauge.isActive = properties.active;
                }
                
                return { success: true };
            } catch (error) {
                return { error: error.message };
            }
        });

        // Connect simulation to OBD data
        ipcMain.handle('connect-simulation-to-obd', async () => {
            try {
                if (!this.simulationEngine || !this.obdManager) {
                    return { error: 'Simulation engine or OBD manager not initialized' };
                }
                
                // Setup data bridge between OBD manager and simulation engine
                const obdDataSource = this.simulationEngine.dataSources.get('obd');
                if (obdDataSource) {
                    // Connect OBD data updates to simulation
                    this.obdManager.on('dataReceived', (data) => {
                        for (const [pid, value] of Object.entries(data)) {
                            obdDataSource.updateData(pid, value);
                        }
                    });
                    
                    obdDataSource.connected = this.obdManager.isConnected();
                }
                
                return { success: true, message: 'Simulation connected to OBD data' };
            } catch (error) {
                return { error: error.message };
            }
        });
    }

    /**
     * Setup remaining IPC handlers that haven't been moved to modules yet
     */
    setupRemainingIPCHandlers() {
        // Serial ports
        ipcMain.handle('get-serial-ports', async (event) => {
            try {
                const { SerialPort } = require('serialport');
                const ports = await SerialPort.list();
                return { success: true, ports };
            } catch (error) {
                return { error: error.message };
            }
        });

        ipcMain.handle('connect-obd', async (event, { portPath, baudRate }) => {
            if (!this.obdManager) {
                return { error: 'OBD Manager not available' };
            }
            try {
                await this.obdManager.connect(portPath, baudRate || 38400);
                
                // Start data monitoring for alert system with common PIDs
                const commonPIDs = [
                    { pid: '05', name: 'Coolant Temperature', unit: '°C' },
                    { pid: '0C', name: 'Engine RPM', unit: 'rpm' },
                    { pid: '0D', name: 'Vehicle Speed', unit: 'km/h' },
                    { pid: '0F', name: 'Intake Air Temperature', unit: '°C' },
                    { pid: '11', name: 'Throttle Position', unit: '%' },
                    { pid: '23', name: 'Fuel Rail Pressure', unit: 'kPa' },
                    { pid: '2F', name: 'Fuel Level', unit: '%' }
                ];
                
                this.obdManager.startDataMonitoring(commonPIDs, 250);
                
                return { success: true, message: 'Connected to OBD port and started data monitoring' };
            } catch (error) {
                return { error: error.message };
            }
        });

        ipcMain.handle('disconnect-obd', async () => {
            if (!this.obdManager) {
                return { error: 'OBD Manager not available' };
            }
            try {
                // Stop data monitoring first
                this.obdManager.stopDataMonitoring();
                
                // Then disconnect
                await this.obdManager.disconnect();
                return { success: true, message: 'Disconnected from OBD port and stopped data monitoring' };
            } catch (error) {
                return { error: error.message };
            }
        });

        // File operation handlers
        ipcMain.handle('save-file', async (event, options) => {
            const { dialog } = require('electron');
            const mainWindow = this.windowManager.getMainWindow();
            if (!mainWindow) return { error: 'Main window not available' };
            
            try {
                const result = await dialog.showSaveDialog(mainWindow, options);
                return result;
            } catch (error) {
                return { error: error.message };
            }
        });

        ipcMain.handle('write-file', async (event, filePath, content) => {
            try {
                fs.writeFileSync(filePath, content, 'utf8');
                return { success: true };
            } catch (error) {
                return { error: error.message };
            }
        });

        // Export gauge configuration
        ipcMain.handle('export-gauge-config', async (event, filePath, configData) => {
            try {
                const yamlString = yaml.dump(configData, { 
                    indent: 2,
                    lineWidth: 120,
                    noRefs: true
                });
                
                fs.writeFileSync(filePath, yamlString, 'utf8');
                return { success: true };
            } catch (error) {
                console.error('Error exporting gauge config:', error);
                return { error: error.message };
            }
        });

        // Enhanced PID Reading - THIS WAS MISSING!
        ipcMain.handle('read-pid', async (event, pidCode) => {
            try {
                this.initializeOBDManager();
                if (!this.obdManager) {
                    return { success: false, error: 'OBD manager not initialized' };
                }
                
                const result = await this.obdManager.readPID(pidCode);
                
                if (result.success) {
                    // The alert system will automatically evaluate conditions through data source events
                    // No need for manual evaluation here as the alert system monitors data sources
                    
                    return {
                        success: true,
                        value: result.value,
                        units: this.getUnitsForPID(pidCode),
                        rawResponse: result.rawResponse
                    };
                } else {
                    return { success: false, error: result.error };
                }
                
            } catch (error) {
                console.error('Enhanced PID read error:', error);
                return { success: false, error: error.message };
            }
        });

        // Arduino code generation
        ipcMain.handle('generate-arduino-code', async (event, { config }) => {
            try {
                const { dialog } = require('electron');
                
                // Read the base Arduino template file
                const templatePath = path.join(__dirname, '..', 'gaugeforge.ino');
                const templateCode = fs.readFileSync(templatePath, 'utf8');
                
                // Generate custom Arduino code with pin assignments
                const customCode = this.generateCustomArduinoCode(templateCode, config);
                
                // Show save dialog to let user choose where to save
                const mainWindow = this.windowManager.getMainWindow();
                const result = await dialog.showSaveDialog(mainWindow, {
                    title: 'Save Custom Arduino Code',
                    defaultPath: 'gaugeforge-custom.ino',
                    filters: [
                        { name: 'Arduino Sketch', extensions: ['ino'] },
                        { name: 'All Files', extensions: ['*'] }
                    ]
                });

                if (result.canceled) {
                    return { success: false, cancelled: true };
                }

                // Write the custom code to the selected file
                fs.writeFileSync(result.filePath, customCode, 'utf8');
                
                return { 
                    success: true, 
                    filePath: result.filePath,
                    message: 'Custom Arduino code saved successfully'
                };
                
            } catch (error) {
                console.error('Error generating Arduino code:', error);
                return { success: false, error: error.message };
            }
        });

        // Arduino ports and upload functionality
        ipcMain.handle('get-arduino-ports', async (event) => {
            try {
                const { SerialPort } = require('serialport');
                const ports = await SerialPort.list();
                return { 
                    success: true, 
                    ports: ports.map(port => ({
                        path: port.path,
                        manufacturer: port.manufacturer,
                        serialNumber: port.serialNumber,
                        pnpId: port.pnpId,
                        locationId: port.locationId,
                        productId: port.productId,
                        vendorId: port.vendorId
                    }))
                };
            } catch (error) {
                return { success: false, error: error.message };
            }
        });

        ipcMain.handle('update-arduino-controller', async (event, { config, port, board, baudRate }) => {
            try {
                const result = await this.compileAndUploadArduino(config, port, board, baudRate);
                return result;
            } catch (error) {
                return { success: false, error: error.message };
            }
        });

        // Hardware testing (to be moved to Hardware Testing module)
        ipcMain.handle('send-test-value', async (event, { gaugeId, value }) => {
            return { error: 'Hardware testing module not yet implemented' };
        });

        // ================================================================
        // SMART PID FEATURES HANDLERS
        // ================================================================

        // Auto discovery
        ipcMain.handle('start-auto-discovery', async (event, { vehicleInfo, options }) => {
            try {
                const SmartPIDAutoDiscovery = require('./smart-pid-autodiscovery');
                
                if (!this.smartPIDAutoDiscovery) {
                    this.smartPIDAutoDiscovery = new SmartPIDAutoDiscovery({
                        manufacturerLibrary: require('./enhanced-manufacturer-pid-library'),
                        responseValidator: require('./pid-response-validator')
                    });
                }

                const results = await this.smartPIDAutoDiscovery.startDiscovery(vehicleInfo, options);
                return { success: true, results };
            } catch (error) {
                console.error('Error starting auto discovery:', error);
                return { success: false, error: error.message };
            }
        });

        // Stop auto discovery
        ipcMain.handle('stop-auto-discovery', async (event) => {
            try {
                if (this.smartPIDAutoDiscovery) {
                    await this.smartPIDAutoDiscovery.stopDiscovery();
                    return { success: true };
                }
                return { success: false, error: 'Auto discovery not active' };
            } catch (error) {
                console.error('Error stopping auto discovery:', error);
                return { success: false, error: error.message };
            }
        });

        // Get auto discovery status
        ipcMain.handle('get-auto-discovery-status', async (event) => {
            try {
                if (this.smartPIDAutoDiscovery) {
                    const status = this.smartPIDAutoDiscovery.getDiscoveryStatus();
                    return { success: true, status };
                }
                return { success: false, status: { active: false, discovered: [], progress: 0 } };
            } catch (error) {
                console.error('Error getting auto discovery status:', error);
                return { success: false, error: error.message };
            }
        });

        // Start performance profiling
        ipcMain.handle('start-performance-profiling', async (event, pidCodes) => {
            try {
                const IntelligentPIDScheduler = require('./intelligent-pid-scheduler');
                
                if (!this.pidScheduler) {
                    this.pidScheduler = new IntelligentPIDScheduler();
                }

                const results = await this.pidScheduler.startProfiling(pidCodes);
                return { success: true, results };
            } catch (error) {
                console.error('Error starting performance profiling:', error);
                return { success: false, error: error.message };
            }
        });

        // Get performance metrics
        ipcMain.handle('get-performance-metrics', async (event, pidCode) => {
            try {
                if (this.pidScheduler) {
                    const metrics = this.pidScheduler.getPerformanceMetrics(pidCode);
                    return { success: true, metrics };
                }
                return { success: false, error: 'Performance profiler not active' };
            } catch (error) {
                console.error('Error getting performance metrics:', error);
                return { success: false, error: error.message };
            }
        });

        // Set conditional activation
        ipcMain.handle('set-conditional-activation', async (event, { pidCode, conditions }) => {
            try {
                const ConditionalPIDActivationEngine = require('./conditional-pid-activation-engine');
                
                if (!this.conditionalEngine) {
                    this.conditionalEngine = new ConditionalPIDActivationEngine();
                }

                const result = this.conditionalEngine.setConditions(pidCode, conditions);
                return { success: true, result };
            } catch (error) {
                console.error('Error setting conditional activation:', error);
                return { success: false, error: error.message };
            }
        });

        // Get conditional status
        ipcMain.handle('get-conditional-status', async (event, pidCode) => {
            try {
                if (this.conditionalEngine) {
                    const status = this.conditionalEngine.getActivationStatus(pidCode);
                    return { success: true, status };
                }
                return { success: false, error: 'Conditional engine not active' };
            } catch (error) {
                console.error('Error getting conditional status:', error);
                return { success: false, error: error.message };
            }
        });

        // Create PID batch
        ipcMain.handle('create-pid-batch', async (event, { batchConfig, pidCodes }) => {
            try {
                const PIDGroupingBatchingOptimizer = require('./pid-grouping-batching-optimizer');
                
                if (!this.batchOptimizer) {
                    this.batchOptimizer = new PIDGroupingBatchingOptimizer();
                }

                const batch = await this.batchOptimizer.createBatch(batchConfig, pidCodes);
                return { success: true, batch };
            } catch (error) {
                console.error('Error creating PID batch:', error);
                return { success: false, error: error.message };
            }
        });

        // Optimize PID batches
        ipcMain.handle('optimize-pid-batches', async (event, options) => {
            try {
                if (this.batchOptimizer) {
                    const optimizedBatches = await this.batchOptimizer.optimizeAllBatches(options);
                    return { success: true, batches: optimizedBatches };
                }
                return { success: false, error: 'Batch optimizer not active' };
            } catch (error) {
                console.error('Error optimizing PID batches:', error);
                return { success: false, error: error.message };
            }
        });

        // ================================================================
        // I2C EXPANSION HANDLERS
        // ================================================================

        // Initialize I2C expansion manager
        ipcMain.handle('init-i2c-expansion', async (event, config) => {
            try {
                const I2CExpansionManager = require('./i2c-expansion-manager');
                
                if (this.i2cExpansion) {
                    this.i2cExpansion.destroy();
                }

                this.i2cExpansion = new I2CExpansionManager(config);
                return { success: true };
            } catch (error) {
                console.error('Error initializing I2C expansion:', error);
                return { success: false, error: error.message };
            }
        });

        // Add MCP23017 expander
        ipcMain.handle('add-i2c-expander', async (event, { address, config }) => {
            try {
                if (!this.i2cExpansion) {
                    return { success: false, error: 'I2C expansion not initialized' };
                }

                const expander = this.i2cExpansion.addExpander(address, config);
                return { success: true, expander: expander.getStatus() };
            } catch (error) {
                console.error('Error adding I2C expander:', error);
                return { success: false, error: error.message };
            }
        });

        // Remove I2C expander
        ipcMain.handle('remove-i2c-expander', async (event, address) => {
            try {
                if (!this.i2cExpansion) {
                    return { success: false, error: 'I2C expansion not initialized' };
                }

                const removed = this.i2cExpansion.removeExpander(address);
                return { success: removed };
            } catch (error) {
                console.error('Error removing I2C expander:', error);
                return { success: false, error: error.message };
            }
        });

        // Assign pins for gauge via I2C expansion
        ipcMain.handle('assign-i2c-pins', async (event, { gaugeId, pinCount }) => {
            try {
                if (!this.i2cExpansion) {
                    return { success: false, error: 'I2C expansion not initialized' };
                }

                const assignments = this.i2cExpansion.assignPinsForGauge(gaugeId, pinCount);
                return { success: true, assignments };
            } catch (error) {
                console.error('Error assigning I2C pins:', error);
                return { success: false, error: error.message };
            }
        });

        // Release I2C pins for gauge
        ipcMain.handle('release-i2c-pins', async (event, gaugeId) => {
            try {
                if (!this.i2cExpansion) {
                    return { success: false, error: 'I2C expansion not initialized' };
                }

                const released = this.i2cExpansion.releasePinsForGauge(gaugeId);
                return { success: true, released };
            } catch (error) {
                console.error('Error releasing I2C pins:', error);
                return { success: false, error: error.message };
            }
        });

        // Get I2C expansion status
        ipcMain.handle('get-i2c-expansion-status', async (event) => {
            try {
                if (!this.i2cExpansion) {
                    return { success: false, error: 'I2C expansion not initialized' };
                }

                const status = this.i2cExpansion.getAllExpanderStatuses();
                return { success: true, status };
            } catch (error) {
                console.error('Error getting I2C expansion status:', error);
                return { success: false, error: error.message };
            }
        });

        // Scan for I2C expanders
        ipcMain.handle('scan-i2c-expanders', async (event) => {
            try {
                if (!this.i2cExpansion) {
                    return { success: false, error: 'I2C expansion not initialized' };
                }

                await this.i2cExpansion.scanForExpanders();
                const status = this.i2cExpansion.getAllExpanderStatuses();
                return { success: true, status };
            } catch (error) {
                console.error('Error scanning I2C expanders:', error);
                return { success: false, error: error.message };
            }
        });

        // Generate Arduino code for I2C expansion
        ipcMain.handle('generate-i2c-arduino-code', async (event) => {
            try {
                if (!this.i2cExpansion) {
                    return { success: false, error: 'I2C expansion not initialized' };
                }

                const code = this.i2cExpansion.generateArduinoCode();
                return { success: true, code };
            } catch (error) {
                console.error('Error generating I2C Arduino code:', error);
                return { success: false, error: error.message };
            }
        });

        // Assign pins from I2C expanders
        ipcMain.handle('i2c-assign-pins', async (event, { purpose, pinsRequired, preferredExpander }) => {
            try {
                if (!this.i2cExpansion) {
                    return { success: false, error: 'I2C expansion not initialized' };
                }

                const assignment = this.i2cExpansion.assignPins(purpose, pinsRequired, preferredExpander);
                if (assignment) {
                    return { 
                        success: true, 
                        expander: assignment.expander,
                        pins: assignment.pins 
                    };
                } else {
                    return { success: false, error: 'No available pins on I2C expanders' };
                }
            } catch (error) {
                console.error('Error assigning I2C pins:', error);
                return { success: false, error: error.message };
            }
        });

        // ================================================================
        // ADVANCED ALERT SYSTEM HANDLERS
        // ================================================================

        // Create alert condition
        ipcMain.handle('create-alert-condition', async (event, conditionConfig) => {
            try {
                if (!this.alertSystem) {
                    return { success: false, error: 'Alert system not initialized' };
                }
                const conditionId = this.alertSystem.addCondition(conditionConfig);
                return { success: true, conditionId };
            } catch (error) {
                console.error('Error creating alert condition:', error);
                return { success: false, error: error.message };
            }
        });

        // Update alert condition
        ipcMain.handle('update-alert-condition', async (event, { conditionId, updates }) => {
            try {
                if (!this.alertSystem) {
                    return { success: false, error: 'Alert system not initialized' };
                }
                const success = this.alertSystem.updateCondition(conditionId, updates);
                return { success };
            } catch (error) {
                console.error('Error updating alert condition:', error);
                return { success: false, error: error.message };
            }
        });

        // Remove alert condition
        ipcMain.handle('remove-alert-condition', async (event, conditionId) => {
            try {
                if (!this.alertSystem) {
                    return { success: false, error: 'Alert system not initialized' };
                }
                const success = this.alertSystem.removeCondition(conditionId);
                return { success };
            } catch (error) {
                console.error('Error removing alert condition:', error);
                return { success: false, error: error.message };
            }
        });

        // Toggle alert condition
        ipcMain.handle('toggle-alert-condition', async (event, { conditionId, enabled }) => {
            try {
                if (!this.alertSystem) {
                    return { success: false, error: 'Alert system not initialized' };
                }
                this.alertSystem.toggleCondition(conditionId, enabled);
                return { success: true };
            } catch (error) {
                console.error('Error toggling alert condition:', error);
                return { success: false, error: error.message };
            }
        });

        // Get all alert conditions
        ipcMain.handle('get-alert-conditions', async (event) => {
            try {
                if (!this.alertSystem) {
                    return { success: false, error: 'Alert system not initialized' };
                }
                const conditions = Array.from(this.alertSystem.conditions.values());
                return { success: true, conditions };
            } catch (error) {
                console.error('Error getting alert conditions:', error);
                return { success: false, error: error.message };
            }
        });

        // Get active alerts
        ipcMain.handle('get-active-alerts', async (event) => {
            try {
                if (!this.alertSystem) {
                    return { success: false, error: 'Alert system not initialized' };
                }
                const activeAlerts = this.alertSystem.getActiveAlerts();
                return { success: true, activeAlerts };
            } catch (error) {
                console.error('Error getting active alerts:', error);
                return { success: false, error: error.message };
            }
        });

        // Get alert history
        ipcMain.handle('get-alert-history', async (event, options = {}) => {
            try {
                if (!this.alertSystem) {
                    return { success: false, error: 'Alert system not initialized' };
                }
                const limit = options.limit || 100;
                const history = this.alertSystem.getAlertHistory(limit);
                return { success: true, history };
            } catch (error) {
                console.error('Error getting alert history:', error);
                return { success: false, error: error.message };
            }
        });

        // Acknowledge alert
        ipcMain.handle('acknowledge-alert', async (event, { alertId, user }) => {
            try {
                if (!this.alertSystem) {
                    return { success: false, error: 'Alert system not initialized' };
                }
                const success = this.alertSystem.acknowledgeAlert(alertId, user);
                return { success };
            } catch (error) {
                console.error('Error acknowledging alert:', error);
                return { success: false, error: error.message };
            }
        });

        // Resolve alert
        ipcMain.handle('resolve-alert', async (event, alertId) => {
            try {
                if (!this.alertSystem) {
                    return { success: false, error: 'Alert system not initialized' };
                }
                const success = this.alertSystem.resolveAlert(alertId);
                return { success };
            } catch (error) {
                console.error('Error resolving alert:', error);
                return { success: false, error: error.message };
            }
        });

        // Start alert monitoring
        ipcMain.handle('start-alert-monitoring', async (event) => {
            try {
                if (!this.alertSystem) {
                    return { success: false, error: 'Alert system not initialized' };
                }
                this.alertSystem.startMonitoring();
                return { success: true };
            } catch (error) {
                console.error('Error starting alert monitoring:', error);
                return { success: false, error: error.message };
            }
        });

        // Stop alert monitoring
        ipcMain.handle('stop-alert-monitoring', async (event) => {
            try {
                if (!this.alertSystem) {
                    return { success: false, error: 'Alert system not initialized' };
                }
                this.alertSystem.stopMonitoring();
                return { success: true };
            } catch (error) {
                console.error('Error stopping alert monitoring:', error);
                return { success: false, error: error.message };
            }
        });

        // Get alert system statistics
        ipcMain.handle('get-alert-statistics', async (event) => {
            try {
                if (!this.alertSystem) {
                    return { success: false, error: 'Alert system not initialized' };
                }
                const statistics = this.alertSystem.getStatistics();
                return { success: true, statistics };
            } catch (error) {
                console.error('Error getting alert statistics:', error);
                return { success: false, error: error.message };
            }
        });

        // Export alert configuration
        ipcMain.handle('export-alert-configuration', async (event) => {
            try {
                if (!this.alertSystem) {
                    return { success: false, error: 'Alert system not initialized' };
                }
                const configuration = this.alertSystem.exportConfiguration();
                return { success: true, configuration };
            } catch (error) {
                console.error('Error exporting alert configuration:', error);
                return { success: false, error: error.message };
            }
        });

        // Import alert configuration
        ipcMain.handle('import-alert-configuration', async (event, configuration) => {
            try {
                if (!this.alertSystem) {
                    return { success: false, error: 'Alert system not initialized' };
                }
                this.alertSystem.importConfiguration(configuration);
                return { success: true };
            } catch (error) {
                console.error('Error importing alert configuration:', error);
                return { success: false, error: error.message };
            }
        });

        // Show alert dashboard
        ipcMain.handle('show-alert-dashboard', async (event) => {
            try {
                if (!this.alertSystem) {
                    return { success: false, error: 'Alert system not initialized' };
                }
                
                // Send message to renderer to show dashboard
                const mainWindow = this.windowManager.getMainWindow();
                if (mainWindow) {
                    mainWindow.webContents.send('show-alert-dashboard');
                }
                
                return { success: true };
            } catch (error) {
                console.error('Error showing alert dashboard:', error);
                return { success: false, error: error.message };
            }
        });

        // ================================================================
        // PLATFORM MANAGEMENT HANDLERS
        // ================================================================

        // Get all available platforms
        ipcMain.handle('get-platforms', async (event) => {
            try {
                const platforms = this.platformManager.getAllPlatforms();
                const currentPlatform = this.platformManager.getCurrentPlatform();
                return { 
                    success: true, 
                    platforms,
                    currentPlatform: currentPlatform ? currentPlatform.name : null
                };
            } catch (error) {
                console.error('Error getting platforms:', error);
                return { success: false, error: error.message };
            }
        });

        // Set current platform
        ipcMain.handle('set-platform', async (event, platformName) => {
            try {
                const platform = this.platformManager.setPlatform(platformName);
                return { 
                    success: true, 
                    platform: {
                        name: platform.name,
                        displayName: platform.displayName,
                        specifications: platform.specifications,
                        maxGauges: platform.getMaxGauges()
                    }
                };
            } catch (error) {
                console.error('Error setting platform:', error);
                return { success: false, error: error.message };
            }
        });

        // Get current platform
        ipcMain.handle('get-current-platform', async (event) => {
            try {
                const platform = this.platformManager.getCurrentPlatform();
                if (platform) {
                    return { 
                        success: true, 
                        platform: {
                            name: platform.name,
                            displayName: platform.displayName,
                            specifications: platform.specifications,
                            maxGauges: platform.getMaxGauges(),
                            features: Array.from(platform.features)
                        }
                    };
                } else {
                    return { success: false, error: 'No platform selected' };
                }
            } catch (error) {
                console.error('Error getting current platform:', error);
                return { success: false, error: error.message };
            }
        });

        // Validate configuration for current platform
        ipcMain.handle('validate-platform-configuration', async (event, config) => {
            try {
                const validation = this.platformManager.validateConfiguration(config);
                return { success: true, validation };
            } catch (error) {
                console.error('Error validating platform configuration:', error);
                return { success: false, error: error.message };
            }
        });

        // Get recommended pin assignments
        ipcMain.handle('get-recommended-pins', async (event, gaugeCount) => {
            try {
                const recommendations = this.platformManager.getRecommendedPinAssignments(gaugeCount);
                return { success: true, recommendations };
            } catch (error) {
                console.error('Error getting recommended pins:', error);
                return { success: false, error: error.message };
            }
        });

        // Generate platform-specific Arduino code
        ipcMain.handle('generate-platform-code', async (event, config) => {
            try {
                const code = this.platformManager.generatePlatformCode(config);
                return { success: true, code };
            } catch (error) {
                console.error('Error generating platform code:', error);
                return { success: false, error: error.message };
            }
        });

        // ================================================================
        // CALCULATED PID HANDLERS
        // ================================================================

        // Get all calculated PIDs
        ipcMain.handle('get-calculated-pids', async (event) => {
            try {
                if (!this.calculatedPIDManager) {
                    return { success: false, error: 'Calculated PID Manager not available' };
                }
                const pids = this.calculatedPIDManager.getAllPIDs();
                return { success: true, pids };
            } catch (error) {
                console.error('Error getting calculated PIDs:', error);
                return { success: false, error: error.message };
            }
        });

        // Add calculated PID
        ipcMain.handle('add-calculated-pid', async (event, pidDefinition) => {
            try {
                if (!this.calculatedPIDManager) {
                    return { success: false, error: 'Calculated PID Manager not available' };
                }
                const pidId = this.calculatedPIDManager.addCalculatedPID(pidDefinition);
                return { success: true, pidId };
            } catch (error) {
                console.error('Error adding calculated PID:', error);
                return { success: false, error: error.message };
            }
        });

        // Update calculated PID
        ipcMain.handle('update-calculated-pid', async (event, pidId, updates) => {
            try {
                if (!this.calculatedPIDManager) {
                    return { success: false, error: 'Calculated PID Manager not available' };
                }
                this.calculatedPIDManager.updateCalculatedPID(pidId, updates);
                return { success: true };
            } catch (error) {
                console.error('Error updating calculated PID:', error);
                return { success: false, error: error.message };
            }
        });

        // Remove calculated PID
        ipcMain.handle('remove-calculated-pid', async (event, pidId) => {
            try {
                if (!this.calculatedPIDManager) {
                    return { success: false, error: 'Calculated PID Manager not available' };
                }
                this.calculatedPIDManager.removeCalculatedPID(pidId);
                return { success: true };
            } catch (error) {
                console.error('Error removing calculated PID:', error);
                return { success: false, error: error.message };
            }
        });

        // Delete calculated PID (alias for remove)
        ipcMain.handle('delete-calculated-pid', async (event, pidId) => {
            return ipcMain.invoke('remove-calculated-pid', pidId);
        });

        // Clear all calculated PIDs
        ipcMain.handle('clear-calculated-pids', async (event) => {
            try {
                if (!this.calculatedPIDManager) {
                    return { success: false, error: 'Calculated PID Manager not available' };
                }
                const count = this.calculatedPIDManager.clearAllCalculatedPIDs();
                return { success: true, clearedCount: count };
            } catch (error) {
                console.error('Error clearing calculated PIDs:', error);
                return { success: false, error: error.message };
            }
        });

        // Test calculated PID formula
        ipcMain.handle('test-calculated-pid', async (event, formula, inputs) => {
            try {
                if (!this.calculatedPIDManager) {
                    return { success: false, error: 'Calculated PID Manager not available' };
                }
                
                // Create a temporary PID definition for testing
                const testPid = {
                    id: 'test_pid',
                    name: 'Test PID',
                    formula: formula,
                    inputs: inputs,
                    output: { unit: 'test' }
                };
                
                // Validate the formula
                const validation = this.calculatedPIDManager.formulaEngine.validate(formula);
                if (!validation.valid) {
                    return { success: false, error: `Invalid formula: ${validation.error}` };
                }
                
                // Try to evaluate with sample data
                const sampleData = {};
                inputs.forEach(input => {
                    if (input.pid) {
                        sampleData[input.pid] = input.defaultValue || 0;
                    }
                });
                
                const result = this.calculatedPIDManager.formulaEngine.evaluate(formula, sampleData);
                return { success: true, result, validation };
                
            } catch (error) {
                console.error('Error testing calculated PID:', error);
                return { success: false, error: error.message };
            }
        });

        // ================================================================
        // ERROR HANDLING AND LOGGING HANDLERS
        // ================================================================

        // Get error logs
        ipcMain.handle('get-error-logs', async (event, options = {}) => {
            try {
                const { level, count = 100 } = options;
                
                let logs;
                if (level) {
                    logs = this.logger.getLogsByLevel(level);
                } else {
                    logs = this.logger.getRecentLogs(count);
                }

                return { success: true, logs };
            } catch (error) {
                console.error('Error getting logs:', error);
                return { success: false, error: error.message };
            }
        });

        // Clear error logs
        ipcMain.handle('clear-error-logs', async (event) => {
            try {
                this.logger.clearLogs();
                return { success: true };
            } catch (error) {
                console.error('Error clearing logs:', error);
                return { success: false, error: error.message };
            }
        });

        // Set log level
        ipcMain.handle('set-log-level', async (event, level) => {
            try {
                this.logger.setLogLevel(level);
                return { success: true, level };
            } catch (error) {
                console.error('Error setting log level:', error);
                return { success: false, error: error.message };
            }
        });

        // Handle error from renderer
        ipcMain.handle('report-error', async (event, errorData) => {
            try {
                const { message, code, details, stack } = errorData;
                
                // Create appropriate error type
                let error;
                if (code && code.startsWith('CONFIG_')) {
                    error = new ConfigurationError(message, code, details);
                } else if (code && code.startsWith('PLATFORM_')) {
                    error = new PlatformError(message, code, details);
                } else {
                    error = new Error(message);
                    error.code = code;
                    error.details = details;
                }

                if (stack) {
                    error.stack = stack;
                }

                const handledError = await this.errorHandler.handleError(error, { source: 'renderer' });
                
                return { 
                    success: true, 
                    logId: handledError.logEntry.id,
                    userMessage: handledError.userMessage,
                    recovery: handledError.recovery
                };
            } catch (error) {
                console.error('Error handling renderer error:', error);
                return { success: false, error: error.message };
            }
        });

        // Test error handling
        ipcMain.handle('test-error-handling', async (event, errorType) => {
            try {
                let testError;
                
                switch (errorType) {
                    case 'configuration':
                        testError = new ConfigurationError(
                            'Test configuration error', 
                            'TEST_CONFIG_ERROR', 
                            { userMessage: 'This is a test configuration error for demonstration.' }
                        );
                        break;
                    case 'platform':
                        testError = new PlatformError(
                            'Test platform error', 
                            'TEST_PLATFORM_ERROR',
                            { userMessage: 'This is a test platform error for demonstration.' }
                        );
                        break;
                    default:
                        testError = new Error('Generic test error');
                        testError.code = 'TEST_ERROR';
                }

                const handledError = await this.errorHandler.handleError(testError, { source: 'test' });
                
                return { 
                    success: true,
                    result: handledError,
                    message: 'Test error was handled successfully'
                };
            } catch (error) {
                console.error('Error in test error handling:', error);
                return { success: false, error: error.message };
            }
        });

        // Debugging handler to confirm renderer is loaded
        ipcMain.handle('renderer-ready', async (event) => {
            console.log('✅ Renderer is ready and calling main process');
            return { success: true };
        });
    }

    /**
     * Get units for a PID
     */
    getUnitsForPID(pidCode) {
        // Load PID database and get units
        try {
            const pidsPath = path.join(__dirname, '..', 'pids.yaml');
            if (fs.existsSync(pidsPath)) {
                const pidsData = fs.readFileSync(pidsPath, 'utf8');
                const pids = yaml.load(pidsData);
                
                if (pids && pids.pids && pids.pids[pidCode] && pids.pids[pidCode].units) {
                    return pids.pids[pidCode].units;
                }
            }
        } catch (error) {
            console.warn('Could not load units for PID:', pidCode);
        }
        
        return '';
    }

    /**
     * Load last configuration or default - delegated to ConfigManager
     */
    loadLastConfigOrDefault() {
        // This is now handled by the ConfigManager module
        // The module has its own loadLastConfigOrDefault method
        return this.configManager.loadLastConfigOrDefault();
    }

    /**
     * Generate custom Arduino code with pin assignments
     */
    generateCustomArduinoCode(templateCode, config) {
        let customCode = templateCode;
        
        // Get enabled gauges
        const enabledGauges = Object.entries(config.gauges || {})
            .filter(([_, gauge]) => gauge.enabled)
            .map(([name, gauge]) => ({ name, ...gauge }));
            
        if (enabledGauges.length > 0) {
            // Generate pin assignments
            const pinAssignments = this.generatePinAssignments(enabledGauges, config.pins || {});
            
            // Replace pin assignments in code
            customCode = this.replacePinAssignments(customCode, pinAssignments);
            
            // Replace gauge configuration
            const gaugeConfig = this.generateGaugeConfiguration(enabledGauges);
            customCode = this.replaceGaugeConfiguration(customCode, gaugeConfig);
        }
        
        return customCode;
    }

    /**
     * Generate pin assignments for enabled gauges
     */
    generatePinAssignments(enabledGauges, pinsConfig) {
        let assignments = '// Pin Assignments\n';
        enabledGauges.forEach(gauge => {
            if (gauge.pins) {
                assignments += `#define ${gauge.name.toUpperCase()}_A1 ${gauge.pins.a1}\n`;
                assignments += `#define ${gauge.name.toUpperCase()}_A2 ${gauge.pins.a2}\n`;
                assignments += `#define ${gauge.name.toUpperCase()}_B1 ${gauge.pins.b1}\n`;
                assignments += `#define ${gauge.name.toUpperCase()}_B2 ${gauge.pins.b2}\n`;
            }
        });
        return assignments;
    }

    /**
     * Replace pin assignments in template code
     */
    replacePinAssignments(code, pinAssignments) {
        const marker = '// PIN ASSIGNMENTS - GENERATED';
        if (code.includes(marker)) {
            return code.replace(marker, pinAssignments);
        }
        return code;
    }

    /**
     * Generate gauge configuration
     */
    generateGaugeConfiguration(enabledGauges) {
        let config = '';
        enabledGauges.forEach(gauge => {
            config += `// ${gauge.name} configuration\n`;
            config += `// PID: ${gauge.pid}, Min: ${gauge.min}, Max: ${gauge.max}\n`;
        });
        return config;
    }

    /**
     * Replace gauge configuration in template
     */
    replaceGaugeConfiguration(code, config) {
        const marker = '// GAUGE CONFIGURATION - GENERATED';
        if (code.includes(marker)) {
            return code.replace(marker, config);
        }
        return code;
    }

    /**
     * Compile and upload Arduino code
     */
    async compileAndUploadArduino(config, port, board, baudRate) {
        // This would implement actual Arduino compilation and upload
        // For now, return a placeholder
        return { 
            success: false, 
            error: 'Arduino compilation and upload not implemented in this version' 
        };
    }
}

// Create and initialize the application
const gaugeForgeApp = new GaugeForgeApp();