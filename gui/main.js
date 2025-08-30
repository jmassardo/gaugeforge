const { app, BrowserWindow, Menu, dialog, ipcMain } = require('electron');
const path = require('path');
const fs = require('fs');
const yaml = require('js-yaml');
const os = require('os');

let mainWindow;

// Settings management
const settingsPath = path.join(os.homedir(), '.gaugeforge-settings.json');

function loadSettings() {
  try {
    if (fs.existsSync(settingsPath)) {
      return JSON.parse(fs.readFileSync(settingsPath, 'utf8'));
    }
  } catch (error) {
    console.warn('Failed to load settings:', error.message);
  }
  return { lastConfigPath: null };
}

function saveSettings(settings) {
  try {
    fs.writeFileSync(settingsPath, JSON.stringify(settings, null, 2), 'utf8');
  } catch (error) {
    console.warn('Failed to save settings:', error.message);
  }
}

function createWindow() {
  const iconPath = path.join(__dirname, 'assets', 'icon.png');
  console.log('Using icon path:', iconPath);
  console.log('Icon file exists:', fs.existsSync(iconPath));
  
  mainWindow = new BrowserWindow({
    width: 1200,
    height: 800,
    minWidth: 800,
    minHeight: 600,
    title: 'GaugeForge Configuration',
    webPreferences: {
      nodeIntegration: true,
      contextIsolation: false
    },
    icon: iconPath,
    show: false
  });

  mainWindow.loadFile('renderer/index.html');

  // Show window when ready
  mainWindow.once('ready-to-show', () => {
    mainWindow.show();
    
    // Try to set the dock icon on macOS
    if (process.platform === 'darwin') {
      const iconPath = path.join(__dirname, 'assets', 'icon.png');
      try {
        app.dock.setIcon(iconPath);
        console.log('Dock icon set to:', iconPath);
      } catch (error) {
        console.warn('Failed to set dock icon:', error.message);
      }
    }
    
    // Load last configuration or default after a short delay to ensure renderer is ready
    setTimeout(() => {
      loadLastConfigOrDefault();
    }, 500);
  });

  mainWindow.on('closed', () => {
    mainWindow = null;
  });

  // Set up menu
  createMenu();
}

function createMenu() {
  const template = [
    {
      label: 'File',
      submenu: [
        {
          label: 'Open Configuration',
          accelerator: 'CmdOrCtrl+O',
          click: () => openConfiguration()
        },
        {
          label: 'Save Configuration',
          accelerator: 'CmdOrCtrl+S',
          click: () => saveConfiguration()
        },
        {
          label: 'Save As...',
          accelerator: 'CmdOrCtrl+Shift+S',
          click: () => saveConfigurationAs()
        },
        { type: 'separator' },
        {
          label: 'Load Example',
          submenu: [
            {
              label: 'Default Configuration',
              click: () => loadExample('examples/config-default.yaml')
            },
            {
              label: 'Alternative Configuration',
              click: () => loadExample('examples/config-alternative.yaml')
            }
          ]
        },
        { type: 'separator' },
        {
          label: 'Exit',
          accelerator: process.platform === 'darwin' ? 'Cmd+Q' : 'Ctrl+Q',
          click: () => app.quit()
        }
      ]
    },
    {
      label: 'Edit',
      submenu: [
        { role: 'undo' },
        { role: 'redo' },
        { type: 'separator' },
        { role: 'cut' },
        { role: 'copy' },
        { role: 'paste' }
      ]
    },
    {
      label: 'View',
      submenu: [
        { role: 'reload' },
        { role: 'forceReload' },
        { role: 'toggleDevTools' },
        { type: 'separator' },
        { role: 'resetZoom' },
        { role: 'zoomIn' },
        { role: 'zoomOut' },
        { type: 'separator' },
        { role: 'togglefullscreen' }
      ]
    },
    {
      label: 'Help',
      submenu: [
        {
          label: 'About',
          click: () => showAbout()
        },
        {
          label: 'Hardware Guide',
          click: () => showHardwareGuide()
        }
      ]
    }
  ];

  const menu = Menu.buildFromTemplate(template);
  Menu.setApplicationMenu(menu);
}

async function openConfiguration() {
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
      const settings = loadSettings();
      settings.lastConfigPath = configPath;
      saveSettings(settings);
      
      mainWindow.webContents.send('load-configuration', {
        config,
        filePath: configPath
      });
      
      console.log(`Configuration loaded and saved as last opened: ${configPath}`);
    } catch (error) {
      dialog.showErrorBox('Error', `Failed to load configuration: ${error.message}`);
    }
  }
}

async function saveConfiguration() {
  // Request current configuration from renderer
  mainWindow.webContents.send('request-save');
}

async function saveConfigurationAs() {
  // Request save-as from renderer  
  mainWindow.webContents.send('request-save-as');
}

function loadExample(examplePath) {
  try {
    const fullPath = path.join(__dirname, examplePath);
    console.log(`Loading example from: ${fullPath}`);
    
    const configData = fs.readFileSync(fullPath, 'utf8');
    const config = yaml.load(configData);
    
    mainWindow.webContents.send('load-configuration', {
      config,
      filePath: null, // No file path for examples
      isExample: true
    });
    
    console.log(`Successfully loaded example: ${examplePath}`);
  } catch (error) {
    console.error(`Failed to load example ${examplePath}:`, error);
    dialog.showErrorBox('Error', `Failed to load example: ${error.message}`);
  }
}

function loadLastConfigOrDefault() {
  const settings = loadSettings();
  
  // Try to load last opened configuration
  if (settings.lastConfigPath && fs.existsSync(settings.lastConfigPath)) {
    try {
      console.log(`Loading last configuration: ${settings.lastConfigPath}`);
      const configData = fs.readFileSync(settings.lastConfigPath, 'utf8');
      const config = yaml.load(configData);
      
      mainWindow.webContents.send('load-configuration', {
        config,
        filePath: settings.lastConfigPath,
        isExample: false
      });
      
      console.log('Successfully loaded last configuration');
      return;
    } catch (error) {
      console.warn(`Failed to load last configuration: ${error.message}`);
    }
  }
  
  // Fallback to default example
  console.log('Loading default configuration');
  loadExample('examples/config-default.yaml');
}

function showAbout() {
  dialog.showMessageBox(mainWindow, {
    type: 'info',
    title: 'About GaugeForge Config',
    message: 'GaugeForge Configuration Tool',
    detail: 'Cross-platform GUI for configuring GaugeForge pin-to-PID associations.\n\nVersion 1.0.0\n\nFor hardware setup and documentation, see the Help menu.'
  });
}

function showHardwareGuide() {
  dialog.showMessageBox(mainWindow, {
    type: 'info', 
    title: 'Hardware Guide',
    message: 'Hardware Setup Information',
    detail: 'See HARDWARE.md in the project directory for detailed wiring diagrams and setup instructions.\n\nKey components:\n• Arduino Nano\n• ELM327 OBD-II interface\n• A4988 stepper motor drivers\n• Stepper motors (200 steps/rev)'
  });
}

// IPC handlers
ipcMain.handle('save-config', async (event, { config, filePath }) => {
  let targetPath = filePath;
  
  console.log('💾 save-config handler called with:', {
    targetPath,
    configKeys: Object.keys(config || {}),
    gaugeKeys: Object.keys(config?.gauges || {})
  });
  
  if (!targetPath) {
    const result = await dialog.showSaveDialog(mainWindow, {
      title: 'Save Configuration',
      defaultPath: path.join(__dirname, '..', 'config.yaml'),
      filters: [
        { name: 'YAML Files', extensions: ['yaml', 'yml'] },
        { name: 'All Files', extensions: ['*'] }
      ]
    });
    
    if (result.canceled) return { success: false };
    targetPath = result.filePath;
  }
  
  try {
    console.log('💾 About to dump YAML for config:', JSON.stringify(config, null, 2));
    
    const yamlData = yaml.dump(config, { 
      lineWidth: -1, 
      noRefs: true,
      sortKeys: false,
      quotingType: '"',
      forceQuotes: false
    });
    
    console.log('💾 Generated YAML data:', yamlData);
    console.log('💾 Writing to file:', targetPath);
    
    fs.writeFileSync(targetPath, yamlData, 'utf8');
    
    console.log('💾 File written successfully, verifying...');
    const verifyData = fs.readFileSync(targetPath, 'utf8');
    console.log('💾 Verification - file contains:', verifyData.substring(0, 200) + '...');
    
    // Save as last opened file
    const settings = loadSettings();
    settings.lastConfigPath = targetPath;
    saveSettings(settings);
    
    console.log(`Configuration saved and set as last opened: ${targetPath}`);
    return { success: true, filePath: targetPath };
  } catch (error) {
    console.error('💾 Error in save-config:', error);
    return { success: false, error: error.message };
  }
});

ipcMain.handle('validate-config', async (event, config) => {
  try {
    const errors = [];
    const warnings = [];
    
    // Basic validation
    if (!config.version) errors.push('Missing version field');
    if (!config.gauges) errors.push('Missing gauges configuration');
    if (!config.obd) errors.push('Missing OBD configuration');
    if (!config.stepper) errors.push('Missing stepper configuration');
    
    // Gauge validation
    if (config.gauges) {
      const usedPins = new Set();
      
      for (const [gaugeName, gaugeConfig] of Object.entries(config.gauges)) {
        if (!gaugeConfig.pins) {
          errors.push(`Gauge ${gaugeName}: Missing pins configuration`);
          continue;
        }
        
        if (!gaugeConfig.pins.a1) {
          errors.push(`Gauge ${gaugeName}: Missing A1 pin`);
        } else {
          const a1Pin = gaugeConfig.pins.a1;
          if (usedPins.has(a1Pin)) {
            errors.push(`Pin conflict: A1 pin ${a1Pin} used multiple times`);
          } else {
            usedPins.add(a1Pin);
          }
        }
        
        if (!gaugeConfig.pins.a2) {
          errors.push(`Gauge ${gaugeName}: Missing A2 pin`);
        } else {
          const a2Pin = gaugeConfig.pins.a2;
          if (usedPins.has(a2Pin)) {
            errors.push(`Pin conflict: A2 pin ${a2Pin} used multiple times`);
          } else {
            usedPins.add(a2Pin);
          }
        }
        
        if (!gaugeConfig.pins.b1) {
          errors.push(`Gauge ${gaugeName}: Missing B1 pin`);
        } else {
          const b1Pin = gaugeConfig.pins.b1;
          if (usedPins.has(b1Pin)) {
            errors.push(`Pin conflict: B1 pin ${b1Pin} used multiple times`);
          } else {
            usedPins.add(b1Pin);
          }
        }
        
        if (!gaugeConfig.pins.b2) {
          errors.push(`Gauge ${gaugeName}: Missing B2 pin`);
        } else {
          const b2Pin = gaugeConfig.pins.b2;
          if (usedPins.has(b2Pin)) {
            errors.push(`Pin conflict: B2 pin ${b2Pin} used multiple times`);
          } else {
            usedPins.add(b2Pin);
          }
        }
        
        if (!gaugeConfig.pid) {
          warnings.push(`Gauge ${gaugeName}: No PID assigned`);
        }
        
        if (gaugeConfig.minValue >= gaugeConfig.maxValue) {
          errors.push(`Gauge ${gaugeName}: minValue must be less than maxValue`);
        }
      }
    }
    
    return { valid: errors.length === 0, errors, warnings };
  } catch (error) {
    return { valid: false, errors: [error.message], warnings: [] };
  }
});

// Handle PID database loading
ipcMain.handle('load-pids', async (event) => {
  const pidPath = path.resolve(__dirname, '..', 'pids.yaml');
  
  try {
    if (!fs.existsSync(pidPath)) {
      return { success: false, error: 'pids.yaml file not found' };
    }
    
    const yamlContent = fs.readFileSync(pidPath, 'utf8');
    const data = yaml.load(yamlContent);
    return { success: true, data };
  } catch (error) {
    console.error('Error loading PIDs:', error);
    return { success: false, error: error.message };
  }
});

// Handle PID database import
ipcMain.handle('import-pids', async (event) => {
  const result = await dialog.showOpenDialog(mainWindow, {
    title: 'Import PID Database',
    filters: [
      { name: 'YAML Files', extensions: ['yaml', 'yml'] },
      { name: 'All Files', extensions: ['*'] }
    ],
    properties: ['openFile']
  });

  if (result.canceled) {
    return { success: false, cancelled: true };
  }

  try {
    const filePath = result.filePaths[0];
    const yamlContent = fs.readFileSync(filePath, 'utf8');
    const data = yaml.load(yamlContent);
    
    // Validate that it's a PID database
    if (!data.pids || typeof data.pids !== 'object') {
      return { success: false, error: 'Invalid PID database format' };
    }

    return { success: true, data };
  } catch (error) {
    console.error('Error importing PIDs:', error);
    return { success: false, error: error.message };
  }
});

// Handle PID database export
ipcMain.handle('export-pids', async (event, pidData) => {
  const result = await dialog.showSaveDialog(mainWindow, {
    title: 'Export PID Database',
    defaultPath: 'pids-export.yaml',
    filters: [
      { name: 'YAML Files', extensions: ['yaml', 'yml'] },
      { name: 'All Files', extensions: ['*'] }
    ]
  });

  if (result.canceled) {
    return { success: false, cancelled: true };
  }

  try {
    const yamlData = yaml.dump(pidData, { 
      lineWidth: -1, 
      noRefs: true,
      sortKeys: false
    });
    
    fs.writeFileSync(result.filePath, yamlData, 'utf8');
    return { success: true, filePath: result.filePath };
  } catch (error) {
    console.error('Error exporting PIDs:', error);
    return { success: false, error: error.message };
  }
});

// Handle PID database saving
ipcMain.handle('save-pids', async (event, { data, filePath }) => {
  let targetPath = filePath;
  
  if (!path.isAbsolute(targetPath)) {
    // Resolve relative paths from the project root
    targetPath = path.resolve(__dirname, '..', targetPath);
  }
  
  try {
    const yamlData = yaml.dump(data, { 
      lineWidth: -1, 
      noRefs: true,
      sortKeys: false
    });
    
    fs.writeFileSync(targetPath, yamlData, 'utf8');
    return { success: true, filePath: targetPath };
  } catch (error) {
    console.error('Error saving PIDs:', error);
    return { success: false, error: error.message };
  }
});

// Toolbar button handlers
ipcMain.handle('open-configuration', async (event) => {
  return await openConfiguration();
});

ipcMain.handle('load-example', async (event, examplePath) => {
  return loadExample(examplePath);
});

ipcMain.handle('reload-current-config', async (event) => {
  const settings = loadSettings();
  if (settings.lastConfigPath && fs.existsSync(settings.lastConfigPath)) {
    try {
      const configData = fs.readFileSync(settings.lastConfigPath, 'utf8');
      const config = yaml.load(configData);
      
      mainWindow.webContents.send('load-configuration', {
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
  loadExample('examples/config-default.yaml');
  return { success: true };
});

app.whenReady().then(createWindow);

app.on('window-all-closed', () => {
  if (process.platform !== 'darwin') {
    app.quit();
  }
});

app.on('activate', () => {
  if (mainWindow === null) {
    createWindow();
  }
});