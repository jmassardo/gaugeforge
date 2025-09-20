const { dialog, ipcMain } = require('electron');
const fs = require('fs');
const path = require('path');
const yaml = require('js-yaml');

/**
 * Configuration Manager - Handles configuration file operations
 */
class ConfigManager {
    constructor(windowManager, settingsManager) {
        this.windowManager = windowManager;
        this.settingsManager = settingsManager;
        
        console.log('ConfigManager: Constructor called, registering IPC handlers...');
        this.setupIpcHandlers();
    }

    /**
     * Register IPC handlers for configuration operations
     */
    registerIPCHandlers() {
        ipcMain.handle('save-config', async (event, { config, filePath }) => {
            return await this.saveConfigToFile(config, filePath);
        });
    }

    setupIpcHandlers() {
        console.log('ConfigManager: Setting up IPC handlers...');
        
        ipcMain.handle('validate-config', async (event, config) => {
            return this.validateConfig(config);
        });

        ipcMain.handle('load-pids', async (event) => {
            console.log('ConfigManager: load-pids handler called');
            return await this.loadPids();
        });

        ipcMain.handle('import-pids', async (event) => {
            return await this.importPids();
        });

        ipcMain.handle('export-pids', async (event, pidData) => {
            return await this.exportPids(pidData);
        });

        ipcMain.handle('save-pids', async (event, { data, filePath }) => {
            return await this.savePids(data, filePath);
        });

        ipcMain.handle('open-configuration', async (event) => {
            return await this.openConfiguration();
        });

        ipcMain.handle('load-example', async (event, examplePath) => {
            return this.loadExample(examplePath);
        });

        ipcMain.handle('reload-current-config', async (event) => {
            return await this.loadLastConfigOrDefault();
        });
    }

    /**
     * Save configuration to file
     */
    async saveConfigToFile(config, filePath) {
        try {
            const yamlContent = yaml.dump(config, { 
                defaultFlowStyle: false,
                quotingType: '"',
                forceQuotes: false
            });

            fs.writeFileSync(filePath, yamlContent, 'utf8');

            // Update last config path in settings
            const settings = this.settingsManager.loadSettings();
            settings.lastConfigPath = filePath;
            this.settingsManager.saveSettings(settings);

            // Notify main window of successful save
            const mainWindow = this.windowManager.getMainWindow();
            if (mainWindow) {
                mainWindow.webContents.send('config-saved', { 
                    success: true, 
                    filePath,
                    message: 'Configuration saved successfully'
                });
            }

            return { success: true, filePath };
        } catch (error) {
            console.error('Failed to save configuration:', error);
            
            const mainWindow = this.windowManager.getMainWindow();
            if (mainWindow) {
                mainWindow.webContents.send('config-saved', { 
                    success: false, 
                    error: error.message 
                });
            }

            return { error: error.message };
        }
    }

    /**
     * Validate configuration structure
     */
    validateConfig(config) {
        const errors = [];
        const warnings = [];

        try {
            // Check required sections
            if (!config.gauges || typeof config.gauges !== 'object') {
                errors.push('Missing or invalid gauges section');
            }

            if (!config.pins || typeof config.pins !== 'object') {
                errors.push('Missing or invalid pins section');
            }

            // Validate gauges
            if (config.gauges) {
                Object.entries(config.gauges).forEach(([gaugeName, gauge]) => {
                    if (!gauge.enabled && gauge.enabled !== false) {
                        warnings.push(`Gauge '${gaugeName}' missing enabled property`);
                    }

                    if (gauge.enabled) {
                        if (!gauge.pid) {
                            errors.push(`Enabled gauge '${gaugeName}' missing PID`);
                        }

                        if (!gauge.min && gauge.min !== 0) {
                            warnings.push(`Gauge '${gaugeName}' missing min value`);
                        }

                        if (!gauge.max && gauge.max !== 0) {
                            warnings.push(`Gauge '${gaugeName}' missing max value`);
                        }
                    }
                });
            }

            // Validate pin assignments
            if (config.pins && config.gauges) {
                const usedPins = new Set();
                const pinConflicts = [];

                Object.entries(config.gauges).forEach(([gaugeName, gauge]) => {
                    if (gauge.enabled && config.pins[gaugeName]) {
                        const gaugePins = config.pins[gaugeName];
                        
                        ['A1', 'A2', 'B1', 'B2'].forEach(pinType => {
                            const pin = gaugePins[pinType];
                            if (pin !== undefined && pin !== null && pin !== '') {
                                if (usedPins.has(pin)) {
                                    pinConflicts.push(`Pin ${pin} is used by multiple gauges`);
                                } else {
                                    usedPins.add(pin);
                                }
                            }
                        });
                    }
                });

                errors.push(...pinConflicts);
            }

            return { 
                valid: errors.length === 0,
                errors,
                warnings
            };

        } catch (error) {
            return {
                valid: false,
                errors: [`Validation error: ${error.message}`],
                warnings: []
            };
        }
    }

    /**
     * Load PIDs database
     */
    async loadPids() {
        console.log('ConfigManager: loadPids() called');
        try {
            const pidsPath = path.join(__dirname, '..', '..', 'pids.yaml');
            console.log('ConfigManager: Looking for PIDs at:', pidsPath);
            
            if (!fs.existsSync(pidsPath)) {
                throw new Error('PIDs database not found');
            }

            const pidsContent = fs.readFileSync(pidsPath, 'utf8');
            const pidsData = yaml.load(pidsContent);
            
            console.log('ConfigManager: PIDs loaded,', Object.keys(pidsData.pids || {}).length, 'PIDs found');
            return { success: true, data: pidsData };
        } catch (error) {
            console.error('ConfigManager: Failed to load PIDs:', error);
            return { error: error.message };
        }
    }

    /**
     * Import PIDs from file
     */
    async importPids() {
        const mainWindow = this.windowManager.getMainWindow();
        if (!mainWindow) return { error: 'Main window not available' };

        try {
            const result = await dialog.showOpenDialog(mainWindow, {
                title: 'Import PIDs',
                defaultPath: path.join(__dirname, '..', '..'),
                filters: [
                    { name: 'YAML Files', extensions: ['yaml', 'yml'] },
                    { name: 'All Files', extensions: ['*'] }
                ],
                properties: ['openFile']
            });

            if (result.canceled) {
                return { canceled: true };
            }

            const filePath = result.filePaths[0];
            const content = fs.readFileSync(filePath, 'utf8');
            const pidsData = yaml.load(content);

            return { 
                success: true, 
                data: pidsData,
                filePath: filePath
            };

        } catch (error) {
            console.error('Failed to import PIDs:', error);
            return { error: error.message };
        }
    }

    /**
     * Export PIDs to file
     */
    async exportPids(pidData) {
        const mainWindow = this.windowManager.getMainWindow();
        if (!mainWindow) return { error: 'Main window not available' };

        try {
            const result = await dialog.showSaveDialog(mainWindow, {
                title: 'Export PIDs',
                defaultPath: path.join(__dirname, '..', '..', 'pids-export.yaml'),
                filters: [
                    { name: 'YAML Files', extensions: ['yaml', 'yml'] },
                    { name: 'All Files', extensions: ['*'] }
                ]
            });

            if (result.canceled) {
                return { canceled: true };
            }

            const yamlContent = yaml.dump(pidData, { 
                defaultFlowStyle: false,
                quotingType: '"',
                forceQuotes: false
            });

            fs.writeFileSync(result.filePath, yamlContent, 'utf8');

            return { 
                success: true, 
                filePath: result.filePath 
            };

        } catch (error) {
            console.error('Failed to export PIDs:', error);
            return { error: error.message };
        }
    }

    /**
     * Save PIDs to specific file
     */
    async savePids(data, filePath) {
        try {
            const yamlContent = yaml.dump(data, { 
                defaultFlowStyle: false,
                quotingType: '"',
                forceQuotes: false
            });

            fs.writeFileSync(filePath, yamlContent, 'utf8');

            return { 
                success: true, 
                filePath 
            };

        } catch (error) {
            console.error('Failed to save PIDs:', error);
            return { error: error.message };
        }
    }

    /**
     * Open configuration file dialog
     */
    async openConfiguration() {
        const mainWindow = this.windowManager.getMainWindow();
        if (!mainWindow) return;

        try {
            const result = await dialog.showOpenDialog(mainWindow, {
                title: 'Open Configuration',
                defaultPath: path.join(__dirname, '..', 'examples'),
                filters: [
                    { name: 'YAML Files', extensions: ['yaml', 'yml'] },
                    { name: 'All Files', extensions: ['*'] }
                ],
                properties: ['openFile']
            });

            if (!result.canceled && result.filePaths.length > 0) {
                const filePath = result.filePaths[0];
                await this.loadConfigurationFromFile(filePath);
            }

        } catch (error) {
            console.error('Failed to open configuration:', error);
            dialog.showErrorBox('Error', `Failed to open configuration: ${error.message}`);
        }
    }

    /**
     * Load configuration from file
     */
    async loadConfigurationFromFile(filePath) {
        try {
            const content = fs.readFileSync(filePath, 'utf8');
            const config = yaml.load(content);

            // Update last config path in settings
            const settings = this.settingsManager.loadSettings();
            settings.lastConfigPath = filePath;
            this.settingsManager.saveSettings(settings);

            // Send configuration to renderer
            const mainWindow = this.windowManager.getMainWindow();
            if (mainWindow) {
                mainWindow.webContents.send('load-configuration', { 
                    config, 
                    filePath: path.basename(filePath),
                    isExample: false
                });
            }

            console.log(`Configuration loaded: ${filePath}`);
            return { success: true, config, filePath };

        } catch (error) {
            console.error('Failed to load configuration:', error);
            throw error;
        }
    }

    /**
     * Load example configuration
     */
    loadExample(examplePath) {
        try {
            const fullPath = path.join(__dirname, '..', examplePath);
            
            if (!fs.existsSync(fullPath)) {
                throw new Error(`Example file not found: ${examplePath}`);
            }

            const content = fs.readFileSync(fullPath, 'utf8');
            const config = yaml.load(content);

            // Send configuration to renderer
            const mainWindow = this.windowManager.getMainWindow();
            if (mainWindow) {
                mainWindow.webContents.send('load-configuration', { 
                    config, 
                    filePath: path.basename(examplePath),
                    isExample: true
                });
            }

            console.log(`Example loaded: ${examplePath}`);
            return { success: true, config, filePath: examplePath };

        } catch (error) {
            console.error('Failed to load example:', error);
            
            const mainWindow = this.windowManager.getMainWindow();
            if (mainWindow) {
                dialog.showErrorBox('Error', `Failed to load example: ${error.message}`);
            }
            
            return { error: error.message };
        }
    }

    /**
     * Load last configuration or default
     */
    async loadLastConfigOrDefault() {
        const settings = this.settingsManager.loadSettings();
        
        try {
            if (settings.lastConfigPath && fs.existsSync(settings.lastConfigPath)) {
                console.log('Loading last configuration:', settings.lastConfigPath);
                return await this.loadConfigurationFromFile(settings.lastConfigPath);
            } else {
                // Load default example
                console.log('Loading default configuration');
                return this.loadExample('examples/config-default.yaml');
            }
        } catch (error) {
            console.error('Failed to load configuration:', error);
            // Fallback to default example
            return this.loadExample('examples/config-default.yaml');
        }
    }

    /**
     * Save configuration (prompt for file if needed)
     */
    async saveConfiguration() {
        const mainWindow = this.windowManager.getMainWindow();
        if (mainWindow) {
            mainWindow.webContents.send('save-configuration-request');
        }
    }

    /**
     * Save configuration as (always prompt for file)
     */
    async saveConfigurationAs() {
        const mainWindow = this.windowManager.getMainWindow();
        if (mainWindow) {
            mainWindow.webContents.send('save-configuration-as-request');
        }
    }
}

module.exports = ConfigManager;