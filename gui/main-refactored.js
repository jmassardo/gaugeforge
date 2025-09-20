const { app, ipcMain } = require('electron');
const path = require('path');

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
            
            // Load last configuration after window is ready
            mainWindow.once('ready-to-show', () => {
                setTimeout(() => {
                    this.configManager.loadLastConfigOrDefault();
                }, 500);
            });
        });

        app.on('window-all-closed', () => {
            if (process.platform !== 'darwin') {
                app.quit();
            }
        });

        app.on('activate', () => {
            if (!this.windowManager.isMainWindowAvailable()) {
                this.windowManager.createMainWindow();
            }
        });
    }

    /**
     * Initialize OBD Manager
     */
    initializeOBDManager() {
        try {
            this.obdManager = new EnhancedOBDManager();
            console.log('Enhanced OBD Manager initialized');
        } catch (error) {
            console.warn('Failed to initialize Enhanced OBD Manager:', error.message);
            this.obdManager = null;
        }
    }

    /**
     * Initialize Calculated PID Manager
     */
    initializeCalculatedPIDManager() {
        try {
            this.calculatedPIDManager = new CalculatedPIDManager();
            console.log('Calculated PID Manager initialized');
        } catch (error) {
            console.warn('Failed to initialize Calculated PID Manager:', error.message);
            this.calculatedPIDManager = null;
        }
    }

    /**
     * Setup remaining IPC handlers (to be moved to appropriate modules)
     * TODO: Move these to dedicated modules
     */
    setupRemainingIPCHandlers() {
        // Formula Builder IPC handlers
        ipcMain.on('open-formula-builder', () => {
            this.windowManager.openFormulaBuilder();
        });

        // Calculated PID handlers
        ipcMain.handle('get-calculated-pids', async () => {
            if (!this.calculatedPIDManager) {
                return { error: 'Calculated PID Manager not available' };
            }
            try {
                return { success: true, pids: this.calculatedPIDManager.getAllPIDs() };
            } catch (error) {
                return { error: error.message };
            }
        });

        ipcMain.handle('add-calculated-pid', async (event, pidDefinition) => {
            if (!this.calculatedPIDManager) {
                return { error: 'Calculated PID Manager not available' };
            }
            try {
                const result = this.calculatedPIDManager.addPID(pidDefinition);
                return { success: true, pid: result };
            } catch (error) {
                return { error: error.message };
            }
        });

        // Live monitoring handlers
        ipcMain.handle('start-live-monitoring', async (event, config) => {
            return this.startLiveMonitoring(config);
        });

        ipcMain.handle('stop-live-monitoring', async () => {
            return this.stopLiveMonitoring();
        });

        ipcMain.handle('get-monitoring-status', async () => {
            return this.getMonitoringStatus();
        });

        // OBD connection handlers
        ipcMain.handle('get-serial-ports', async () => {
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
            const fs = require('fs');
            try {
                fs.writeFileSync(filePath, content, 'utf8');
                return { success: true };
            } catch (error) {
                return { error: error.message };
            }
        });

        // Placeholder for other handlers that need to be modularized
        this.setupPlaceholderHandlers();
    }

    /**
     * Setup placeholder handlers for complex functionality
     * TODO: Move these to dedicated modules
     */
    setupPlaceholderHandlers() {
        // Arduino code generation (to be moved to Arduino module)
        ipcMain.handle('generate-arduino-code', async (event, { config }) => {
            return { error: 'Arduino code generation module not yet implemented' };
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
     * Start live data monitoring
     */
    startLiveMonitoring(config) {
        if (this.isMonitoring) {
            return { error: 'Monitoring already in progress' };
        }

        if (!this.obdManager) {
            return { error: 'OBD connection required for live monitoring' };
        }

        try {
            this.isMonitoring = true;
            
            // Get enabled gauges and their PIDs
            const enabledGauges = Object.entries(config.gauges || {})
                .filter(([_, gauge]) => gauge.enabled)
                .map(([name, gauge]) => ({ name, ...gauge }));

            if (enabledGauges.length === 0) {
                this.isMonitoring = false;
                return { error: 'No enabled gauges found' };
            }

            // Start monitoring interval
            this.liveDataInterval = setInterval(async () => {
                const mainWindow = this.windowManager.getMainWindow();
                if (!mainWindow) return;

                const monitoringData = {};
                
                for (const gauge of enabledGauges) {
                    try {
                        const pidData = await this.obdManager.queryPID(gauge.pid);
                        if (pidData && pidData.value !== undefined) {
                            monitoringData[gauge.name] = {
                                value: pidData.value,
                                units: pidData.units || '',
                                timestamp: Date.now()
                            };
                        }
                    } catch (error) {
                        console.warn(`Failed to read PID for ${gauge.name}:`, error.message);
                    }
                }

                mainWindow.webContents.send('live-data-update', monitoringData);
            }, 1000); // 1 second interval

            return { 
                success: true, 
                message: 'Live monitoring started',
                gaugeCount: enabledGauges.length
            };

        } catch (error) {
            this.isMonitoring = false;
            return { error: error.message };
        }
    }

    /**
     * Stop live data monitoring
     */
    stopLiveMonitoring() {
        try {
            if (this.liveDataInterval) {
                clearInterval(this.liveDataInterval);
                this.liveDataInterval = null;
            }
            
            this.isMonitoring = false;
            
            const mainWindow = this.windowManager.getMainWindow();
            if (mainWindow) {
                mainWindow.webContents.send('live-monitoring-stopped');
            }

            return { success: true, message: 'Live monitoring stopped' };

        } catch (error) {
            return { error: error.message };
        }
    }

    /**
     * Get monitoring status
     */
    getMonitoringStatus() {
        return {
            success: true,
            isMonitoring: this.isMonitoring,
            hasOBDConnection: this.obdManager ? this.obdManager.isConnected() : false,
            intervalActive: !!this.liveDataInterval
        };
    }
}

// Create and initialize the application
const gaugeForgeApp = new GaugeForgeApp();