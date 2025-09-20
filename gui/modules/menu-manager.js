const { Menu, dialog, shell } = require('electron');
const path = require('path');
const fs = require('fs');

/**
 * Menu Manager - Handles application menu creation and actions
 */
class MenuManager {
    constructor(windowManager, configManager, settingsManager) {
        this.windowManager = windowManager;
        this.configManager = configManager;
        this.settingsManager = settingsManager;
    }

    /**
     * Create and set the application menu
     */
    createMenu() {
        const template = [
            {
                label: 'File',
                submenu: [
                    {
                        label: 'New Configuration',
                        accelerator: 'CmdOrCtrl+N',
                        click: () => this.newConfiguration()
                    },
                    {
                        label: 'Open Configuration...',
                        accelerator: 'CmdOrCtrl+O',
                        click: () => this.openConfiguration()
                    },
                    {
                        label: 'Save Configuration',
                        accelerator: 'CmdOrCtrl+S',
                        click: () => this.saveConfiguration()
                    },
                    {
                        label: 'Save Configuration As...',
                        accelerator: 'CmdOrCtrl+Shift+S',
                        click: () => this.saveConfigurationAs()
                    },
                    { type: 'separator' },
                    {
                        label: 'Load Example',
                        submenu: [
                            {
                                label: 'Default Configuration',
                                click: () => this.loadExample('examples/config-default.yaml')
                            },
                            {
                                label: 'Alternative Configuration',
                                click: () => this.loadExample('examples/config-alternative.yaml')
                            }
                        ]
                    },
                    { type: 'separator' },
                    {
                        label: 'Exit',
                        accelerator: process.platform === 'darwin' ? 'Cmd+Q' : 'Ctrl+Q',
                        click: () => {
                            if (process.platform !== 'darwin') {
                                require('electron').app.quit();
                            }
                        }
                    }
                ]
            },
            {
                label: 'Tools',
                submenu: [
                    {
                        label: 'Formula Builder',
                        accelerator: 'CmdOrCtrl+F',
                        click: () => this.windowManager.openFormulaBuilder()
                    },
                    {
                        label: 'Live Data Monitor',
                        accelerator: 'CmdOrCtrl+L',
                        click: () => this.windowManager.openLiveDataMonitor()
                    },
                    { type: 'separator' },
                    {
                        label: 'Show Calculated PIDs',
                        click: () => this.showCalculatedPIDs()
                    },
                    {
                        label: 'Reset Calculated PIDs',
                        click: () => this.resetCalculatedPIDs()
                    }
                ]
            },
            {
                label: 'View',
                submenu: [
                    { role: 'reload' },
                    { role: 'forcereload' },
                    { role: 'toggledevtools' },
                    { type: 'separator' },
                    { role: 'resetzoom' },
                    { role: 'zoomin' },
                    { role: 'zoomout' },
                    { type: 'separator' },
                    { role: 'togglefullscreen' }
                ]
            },
            {
                label: 'Help',
                submenu: [
                    {
                        label: 'Hardware Guide',
                        click: () => this.showHardwareGuide()
                    },
                    {
                        label: 'Quick Start Guide',
                        click: () => this.showQuickStartGuide()
                    },
                    { type: 'separator' },
                    {
                        label: 'About GaugeForge',
                        click: () => this.showAbout()
                    }
                ]
            }
        ];

        // macOS specific menu adjustments
        if (process.platform === 'darwin') {
            template.unshift({
                label: 'GaugeForge',
                submenu: [
                    {
                        label: 'About GaugeForge',
                        click: () => this.showAbout()
                    },
                    { type: 'separator' },
                    { role: 'services', submenu: [] },
                    { type: 'separator' },
                    { role: 'hide' },
                    { role: 'hideothers' },
                    { role: 'unhide' },
                    { type: 'separator' },
                    { role: 'quit' }
                ]
            });

            // Window menu
            template[4] = {
                label: 'Window',
                submenu: [
                    { role: 'close' },
                    { role: 'minimize' },
                    { role: 'zoom' },
                    { type: 'separator' },
                    { role: 'front' }
                ]
            };
        }

        const menu = Menu.buildFromTemplate(template);
        Menu.setApplicationMenu(menu);
    }

    /**
     * Create a new configuration
     */
    async newConfiguration() {
        const mainWindow = this.windowManager.getMainWindow();
        if (mainWindow) {
            mainWindow.webContents.send('new-configuration');
        }
    }

    /**
     * Open configuration file dialog
     */
    async openConfiguration() {
        if (this.configManager) {
            await this.configManager.openConfiguration();
        }
    }

    /**
     * Save current configuration
     */
    async saveConfiguration() {
        if (this.configManager) {
            await this.configManager.saveConfiguration();
        }
    }

    /**
     * Save configuration with file dialog
     */
    async saveConfigurationAs() {
        if (this.configManager) {
            await this.configManager.saveConfigurationAs();
        }
    }

    /**
     * Load an example configuration
     */
    loadExample(examplePath) {
        if (this.configManager) {
            this.configManager.loadExample(examplePath);
        }
    }

    /**
     * Show calculated PIDs dialog
     */
    async showCalculatedPIDs() {
        const mainWindow = this.windowManager.getMainWindow();
        if (mainWindow) {
            mainWindow.webContents.send('show-calculated-pids');
        }
    }

    /**
     * Reset calculated PIDs
     */
    async resetCalculatedPIDs() {
        const mainWindow = this.windowManager.getMainWindow();
        if (mainWindow) {
            const result = await dialog.showMessageBox(mainWindow, {
                type: 'warning',
                title: 'Reset Calculated PIDs',
                message: 'This will delete all calculated PIDs and cannot be undone.',
                buttons: ['Cancel', 'Reset All PIDs'],
                defaultId: 0,
                cancelId: 0
            });

            if (result.response === 1) {
                mainWindow.webContents.send('reset-calculated-pids');
            }
        }
    }

    /**
     * Show hardware guide
     */
    showHardwareGuide() {
        const hardwarePath = path.join(__dirname, '..', '..', 'HARDWARE.md');
        if (fs.existsSync(hardwarePath)) {
            shell.openPath(hardwarePath);
        } else {
            dialog.showErrorBox('File Not Found', 'HARDWARE.md file not found in the project root.');
        }
    }

    /**
     * Show quick start guide
     */
    showQuickStartGuide() {
        const quickStartPath = path.join(__dirname, '..', '..', 'QUICKSTART.md');
        if (fs.existsSync(quickStartPath)) {
            shell.openPath(quickStartPath);
        } else {
            dialog.showErrorBox('File Not Found', 'QUICKSTART.md file not found in the project root.');
        }
    }

    /**
     * Show about dialog
     */
    showAbout() {
        const mainWindow = this.windowManager.getMainWindow();
        if (mainWindow) {
            dialog.showMessageBox(mainWindow, {
                type: 'info',
                title: 'About GaugeForge',
                message: 'GaugeForge Configuration Tool',
                detail: 'Arduino-based gauge cluster configuration for DF Goblin sports cars.\\n\\nVersion 1.1.0\\nBuilt with Electron and Node.js'
            });
        }
    }
}

module.exports = MenuManager;