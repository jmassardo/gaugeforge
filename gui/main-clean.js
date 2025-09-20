const { app, ipcMain } = require('electron');
const path = require('path');
const fs = require('fs');
const yaml = require('js-yaml');

// Import our modular components
const SettingsManager = require('./modules/settings-manager');
const WindowManager = require('./modules/window-manager');
const MenuManager = require('./modules/menu-manager');
const ConfigManager = require('./modules/config-manager');

// Import existing complex modules
const EnhancedOBDManager = require('./enhanced-obd-manager');
const CalculatedPIDManager = require('./calculated-pid-manager');

/**
 * Main Application Class - Coordinates all modules
 */
class GaugeForgeApp {
    constructor() {
        this.settingsManager = new SettingsManager();
        this.windowManager = new WindowManager();
        this.configManager = new ConfigManager(this.windowManager, this.settingsManager);
        this.menuManager = new MenuManager(this.windowManager, this.configManager, this.settingsManager);
        
        // OBD and PID managers (to be refactored later)
        this.obdManager = null;
        this.calculatedPIDManager = null;
        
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
    }

    /**
     * Setup main app event handlers
     */
    setupAppEventHandlers() {
        app.whenReady().then(() => {
            const mainWindow = this.windowManager.createMainWindow();
            this.menuManager.createMenu();
            
            // Load last configuration after a short delay to ensure renderer is ready
            setTimeout(() => {
                this.loadLastConfigOrDefault();
            }, 500);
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
                return { success: true, message: 'Connected to OBD port' };
            } catch (error) {
                return { error: error.message };
            }
        });

        ipcMain.handle('disconnect-obd', async () => {
            if (!this.obdManager) {
                return { error: 'OBD Manager not available' };
            }
            try {
                await this.obdManager.disconnect();
                return { success: true, message: 'Disconnected from OBD port' };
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

        // Configuration file operations - THESE WERE MISSING!
        ipcMain.handle('open-configuration', async (event) => {
            return await this.openConfiguration();
        });

        ipcMain.handle('load-example', async (event, examplePath) => {
            return this.loadExample(examplePath);
        });

        ipcMain.handle('reload-current-config', async (event) => {
            const settings = this.settingsManager.loadSettings();
            if (settings.lastConfigPath && fs.existsSync(settings.lastConfigPath)) {
                try {
                    const configData = fs.readFileSync(settings.lastConfigPath, 'utf8');
                    const config = yaml.load(configData);
                    
                    this.windowManager.getMainWindow().webContents.send('load-configuration', {
                        config,
                        filePath: settings.lastConfigPath,
                        isExample: false
                    });
                    
                    return { success: true };
                } catch (error) {
                    return { success: false, error: error.message };
                }
            }
            
            // Fallback to default
            this.loadExample('examples/config-default.yaml');
            return { success: true };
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

        // Auto discovery (to be moved to Auto Discovery module)
        ipcMain.handle('start-auto-discovery', async (event, { vehicleInfo, options }) => {
            return { error: 'Auto discovery module not yet implemented' };
        });
    }

    /**
     * Configuration file operations
     */
    async openConfiguration() {
        const { dialog } = require('electron');
        const mainWindow = this.windowManager.getMainWindow();
        if (!mainWindow) return { error: 'Main window not available' };

        const result = await dialog.showOpenDialog(mainWindow, {
            title: 'Open Configuration File',
            defaultPath: path.join(__dirname, '..', 'config.yaml'),
            filters: [
                { name: 'YAML Files', extensions: ['yaml', 'yml'] },
                { name: 'All Files', extensions: ['*'] }
            ],
            properties: ['openFile']
        });

        if (!result.canceled && result.filePaths.length > 0) {
            try {
                const configPath = result.filePaths[0];
                const configData = fs.readFileSync(configPath, 'utf8');
                const config = yaml.load(configData);
                
                // Save as last opened file
                const settings = this.settingsManager.loadSettings();
                settings.lastConfigPath = configPath;
                this.settingsManager.saveSettings(settings);
                
                mainWindow.webContents.send('load-configuration', {
                    config,
                    filePath: configPath
                });
                
                console.log(`Configuration loaded and saved as last opened: ${configPath}`);
                return { success: true };
            } catch (error) {
                console.error('Error loading configuration:', error);
                const { dialog } = require('electron');
                dialog.showErrorBox('Error', `Failed to load configuration: ${error.message}`);
                return { success: false, error: error.message };
            }
        }
        
        return { success: false, cancelled: true };
    }

    loadExample(examplePath) {
        try {
            const fullPath = path.join(__dirname, examplePath);
            console.log(`Loading example from: ${fullPath}`);
            
            const configData = fs.readFileSync(fullPath, 'utf8');
            const config = yaml.load(configData);
            
            const mainWindow = this.windowManager.getMainWindow();
            if (mainWindow) {
                mainWindow.webContents.send('load-configuration', {
                    config,
                    filePath: null, // No file path for examples
                    isExample: true
                });
            }
            
            console.log(`Successfully loaded example: ${examplePath}`);
            return { success: true };
        } catch (error) {
            console.error(`Failed to load example ${examplePath}:`, error);
            const { dialog } = require('electron');
            dialog.showErrorBox('Error', `Failed to load example: ${error.message}`);
            return { success: false, error: error.message };
        }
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
     * Load last configuration or default
     */
    loadLastConfigOrDefault() {
        const settings = this.settingsManager.loadSettings();
        
        if (settings.lastConfigPath && fs.existsSync(settings.lastConfigPath)) {
            try {
                const configData = fs.readFileSync(settings.lastConfigPath, 'utf8');
                const config = yaml.load(configData);
                
                const mainWindow = this.windowManager.getMainWindow();
                if (mainWindow) {
                    mainWindow.webContents.send('load-configuration', {
                        config,
                        filePath: settings.lastConfigPath,
                        isExample: false
                    });
                }
                
                console.log(`Loaded last configuration: ${settings.lastConfigPath}`);
                return;
            } catch (error) {
                console.warn('Failed to load last configuration, falling back to default:', error.message);
            }
        }
        
        // Load default example
        this.loadExample('examples/config-default.yaml');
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