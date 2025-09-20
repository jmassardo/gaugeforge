const { app, BrowserWindow, Menu, dialog, ipcMain } = require('electron');
const path = require('path');
const fs = require('fs');
const yaml = require('js-yaml');
const os = require('os');
const { exec } = require('child_process');
const { SerialPort } = require('serialport');
const EnhancedOBDManager = require('./enhanced-obd-manager');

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
      nodeIntegration: false,
      contextIsolation: true,
      enableRemoteModule: false,
      preload: path.join(__dirname, 'preload.js'),
      webSecurity: true,
      allowRunningInsecureContent: false,
      experimentalFeatures: false
    },
    icon: iconPath,
    show: false
  });

  mainWindow.loadFile('renderer/index.html');

  // Add Content Security Policy
  mainWindow.webContents.session.webRequest.onHeadersReceived((details, callback) => {
    callback({
      responseHeaders: {
        ...details.responseHeaders,
        'Content-Security-Policy': [
          "default-src 'self' 'unsafe-inline'; " +
          "script-src 'self' 'unsafe-inline' 'unsafe-eval'; " +
          "style-src 'self' 'unsafe-inline'; " +
          "img-src 'self' data: blob:; " +
          "font-src 'self'; " +
          "connect-src 'self'; " +
          "frame-src 'none'; " +
          "object-src 'none';"
        ]
      }
    });
  });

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
      label: 'Tools',
      submenu: [
        {
          label: 'Formula Builder',
          accelerator: 'CmdOrCtrl+F',
          click: () => openFormulaBuilder()
        },
        {
          label: 'Live Data Monitor',
          accelerator: 'CmdOrCtrl+L',
          click: () => openLiveDataMonitor()
        },
        { type: 'separator' },
        {
          label: 'Calculate PIDs',
          submenu: [
            {
              label: 'View All Calculated PIDs',
              click: () => showCalculatedPIDs()
            },
            {
              label: 'Reset Calculated PIDs',
              click: () => resetCalculatedPIDs()
            }
          ]
        }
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

// =============================================
// FORMULA BUILDER & LIVE DATA WINDOWS
// =============================================

let formulaBuilderWindow = null;
let liveDataWindow = null;

function openFormulaBuilder() {
  if (formulaBuilderWindow) {
    formulaBuilderWindow.focus();
    return;
  }

  formulaBuilderWindow = new BrowserWindow({
    width: 1400,
    height: 900,
    minWidth: 1200,
    minHeight: 700,
    title: 'GaugeForge Formula Builder',
    webPreferences: {
      nodeIntegration: false,
      contextIsolation: true,
      enableRemoteModule: false,
      preload: path.join(__dirname, 'preload.js'),
      webSecurity: true,
      allowRunningInsecureContent: false,
      experimentalFeatures: false
    },
    parent: mainWindow,
    modal: false
  });

  formulaBuilderWindow.loadFile('renderer/formula-builder.html');

  formulaBuilderWindow.on('closed', () => {
    formulaBuilderWindow = null;
  });
}

function openLiveDataMonitor() {
  if (liveDataWindow) {
    liveDataWindow.focus();
    return;
  }

  liveDataWindow = new BrowserWindow({
    width: 1200,
    height: 800,
    minWidth: 800,
    minHeight: 600,
    title: 'GaugeForge Live Data Monitor',
    webPreferences: {
      nodeIntegration: false,
      contextIsolation: true,
      enableRemoteModule: false,
      preload: path.join(__dirname, 'preload.js'),
      webSecurity: true,
      allowRunningInsecureContent: false,
      experimentalFeatures: false
    },
    parent: mainWindow,
    modal: false
  });

  liveDataWindow.loadFile('renderer/live-data.html');

  liveDataWindow.on('closed', () => {
    liveDataWindow = null;
  });
}

async function showCalculatedPIDs() {
  try {
    const manager = initializeCalculatedPIDManager();
    const pids = manager.getAllPIDs();
    const stats = manager.getStatistics();
    
    const message = `Calculated PIDs (${pids.length} total):\n\n` +
      pids.map(pid => `• ${pid.name} (${pid.id}) - ${pid.unit}`).join('\n') +
      `\n\nStatistics:\n` +
      `Total Evaluations: ${stats.totalEvaluations}\n` +
      `Success Rate: ${stats.successRate.toFixed(1)}%`;
    
    dialog.showMessageBox(mainWindow, {
      type: 'info',
      title: 'Calculated PIDs',
      message: 'Current Calculated PIDs',
      detail: message,
      buttons: ['OK', 'Open Formula Builder'],
      defaultId: 0
    }).then(result => {
      if (result.response === 1) {
        openFormulaBuilder();
      }
    });
    
  } catch (error) {
    dialog.showErrorBox('Error', `Failed to get calculated PIDs: ${error.message}`);
  }
}

async function resetCalculatedPIDs() {
  const result = await dialog.showMessageBox(mainWindow, {
    type: 'warning',
    title: 'Reset Calculated PIDs',
    message: 'This will reset all calculated PID statistics and clear the cache.',
    detail: 'Custom calculated PIDs will not be deleted, only their evaluation statistics will be reset.',
    buttons: ['Cancel', 'Reset'],
    defaultId: 0,
    cancelId: 0
  });

  if (result.response === 1) {
    try {
      const manager = initializeCalculatedPIDManager();
      manager.reset();
      
      dialog.showMessageBox(mainWindow, {
        type: 'info',
        title: 'Reset Complete',
        message: 'Calculated PID statistics have been reset.',
        buttons: ['OK']
      });
      
    } catch (error) {
      dialog.showErrorBox('Error', `Failed to reset calculated PIDs: ${error.message}`);
    }
  }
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

// Generate Arduino code with custom pin assignments
ipcMain.handle('generate-arduino-code', async (event, { config }) => {
  try {
    // Read the base Arduino template file
    const templatePath = path.join(__dirname, '..', 'gaugeforge.ino');
    const templateCode = fs.readFileSync(templatePath, 'utf8');
    
    // Generate custom Arduino code with pin assignments
    const customCode = generateCustomArduinoCode(templateCode, config);
    
    // Show save dialog to let user choose where to save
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

function generateCustomArduinoCode(templateCode, config) {
  let customCode = templateCode;
  
  // Add a header comment with generation info
  const timestamp = new Date().toISOString();
  const header = `/*
 * CUSTOM GENERATED GAUGEFORGE CODE
 * Generated from configuration at: ${timestamp}
 * 
 * This file was automatically generated from your GaugeForge configuration.
 * Pin assignments have been customized based on your gauge setup.
 * 
 * WARNING: Manual changes to this file may be overwritten if regenerated.
 */

`;

  customCode = header + customCode;
  
  // Generate pin assignments based on configuration
  if (config.gauges) {
    const gaugeEntries = Object.entries(config.gauges);
    const enabledGauges = gaugeEntries
      .filter(([id, gauge]) => gauge && gauge.enabled !== false)
      .map(([id, gauge]) => ({ id, gauge }))
      .sort((a, b) => {
        const pa = parseInt(a.gauge.position || 0) || 0;
        const pb = parseInt(b.gauge.position || 0) || 0;
        if (pa !== pb) return pa - pb;
        return a.id.localeCompare(b.id);
      });
    const enabledGaugeTuples = enabledGauges.map(item => [item.id, item.gauge]);

    const gaugeInitCode = generateGaugeInitialization(enabledGaugeTuples);
    const functionRegex = /void initializeDefaultGauges\(\) \{[\s\S]*?\n\}/;
    customCode = customCode.replace(functionRegex, gaugeInitCode);

    const activeGaugesRegex = /uint8_t activeGauges = \d+;/;
    customCode = customCode.replace(activeGaugesRegex, `uint8_t activeGauges = ${enabledGaugeTuples.length};`);

    const configLoadCode = generateConfigurationLoader(enabledGaugeTuples, config);
    const configFunctionRegex = /void loadConfigurationFromYAML\(\) \{[\s\S]*?\n\}/;
    customCode = customCode.replace(configFunctionRegex, configLoadCode);

    // PID section regeneration
    customCode = regeneratePidConfigSection(customCode, enabledGaugeTuples, config);
  }
  
  // Update OBD pin assignments if specified
  if (config.obd) {
    if (config.obd.rxPin) {
      customCode = customCode.replace(/#define OBD_RX_PIN \d+/, `#define OBD_RX_PIN ${config.obd.rxPin}`);
    }
    if (config.obd.txPin) {
      customCode = customCode.replace(/#define OBD_TX_PIN \d+/, `#define OBD_TX_PIN ${config.obd.txPin}`);
    }
  }
  
  // Update RGB pin assignments if specified
  if (config.rgb || config.illumination) {
    const illumination = config.rgb || config.illumination;
    if (illumination.illuminatorPin) {
      customCode = customCode.replace(/#define ILLUMINATOR_PIN A\d+/, `#define ILLUMINATOR_PIN ${illumination.illuminatorPin}`);
    }
    if (illumination.rgbPins || illumination.pins) {
      const pins = illumination.rgbPins || illumination.pins;
      if (pins.red || illumination.redPin) {
        customCode = customCode.replace(/#define RGB_RED_PIN \d+/, `#define RGB_RED_PIN ${pins.red || illumination.redPin}`);
      }
      if (pins.green || illumination.greenPin) {
        customCode = customCode.replace(/#define RGB_GREEN_PIN \d+/, `#define RGB_GREEN_PIN ${pins.green || illumination.greenPin}`);
      }
      if (pins.blue || illumination.bluePin) {
        customCode = customCode.replace(/#define RGB_BLUE_PIN \d+/, `#define RGB_BLUE_PIN ${pins.blue || illumination.bluePin}`);
      }
    }
  }
  // Stepper constants
  if (config.stepper) {
    if (!isNaN(parseInt(config.stepper.stepsPerRevolution))) {
      customCode = customCode.replace(/#define X27_STEPS_PER_REVOLUTION \d+/, `#define X27_STEPS_PER_REVOLUTION ${parseInt(config.stepper.stepsPerRevolution)}`);
    }
    if (!isNaN(parseInt(config.stepper.maxAngle))) {
      customCode = customCode.replace(/#define X27_MAX_ANGLE \d+/, `#define X27_MAX_ANGLE ${parseInt(config.stepper.maxAngle)}`);
    }
  }

  // Illumination default color update
  const illum = config.illumination || config.rgb;
  if (illum && illum.defaultColor) {
    const r = parseInt(illum.defaultColor.red || 255);
    const g = parseInt(illum.defaultColor.green || 255);
    const b = parseInt(illum.defaultColor.blue || 255);
    customCode = customCode.replace(/\/\/ BEGIN AUTO-ILLUMINATION-DEFAULT[\s\S]*?\/\/ END AUTO-ILLUMINATION-DEFAULT/, `// BEGIN AUTO-ILLUMINATION-DEFAULT\nIlluminationConfig illumination = {${r}, ${g}, ${b}, 0, ${illum.enabled !== false ? 'true' : 'false'}}; // {R,G,B,Brightness,Enabled}\n// END AUTO-ILLUMINATION-DEFAULT`);
  }
  
  return customCode;
}

function normalizePidCode(pid) {
  if (!pid) return '';
  let p = String(pid).trim().toUpperCase();
  if (/^[0-9A-F]{3}$/.test(p)) p = '0' + p;
  if (/^[0-9A-F]{4}$/.test(p) && !p.startsWith('01')) {
    if (p[0] === '0') p = '01' + p.slice(2);
  }
  return p;
}

function regeneratePidConfigSection(customCode, enabledGaugeTuples, config) {
  const twoByte = new Set(['010C', '0110']);
  const lines = [];
  enabledGaugeTuples.forEach(([id, g], idx) => {
    const pid = normalizePidCode(g.pid);
    if (!pid) return;
    const name = (g.name || id).replace(/"/g, '\\"');
    const minV = isFinite(g.minValue) ? Number(g.minValue) : 0;
    const maxV = isFinite(g.maxValue) ? Number(g.maxValue) : (pid === '010C' ? 8000 : 100);
    const resp = twoByte.has(pid) ? 2 : 1;
    lines.push(`  {"${pid}", "${name}", ${minV}, ${maxV}, ${resp}, ${idx}}`);
  });
  if (!lines.length) return customCode;
  const block = `// BEGIN AUTO-PID-CONFIG\nPIDConfig pidConfigs[] = {\n${lines.join(',\n')}\n};\nconst int NUM_PIDS = sizeof(pidConfigs) / sizeof(pidConfigs[0]);\n// END AUTO-PID-CONFIG`;
  return customCode.replace(/\/\/ BEGIN AUTO-PID-CONFIG[\s\S]*?\/\/ END AUTO-PID-CONFIG/, block);
}

function generateGaugeInitialization(enabledGauges) {
  let code = `void initializeDefaultGauges() {\n  // Custom pin assignments generated from configuration\n`;
  
  enabledGauges.forEach(([gaugeId, gauge], index) => {
    const pins = getGaugePins(gauge);
    const gaugeName = gauge.name || gaugeId;
    
    code += `  // Gauge ${index}: ${gaugeName}\n`;
    code += `  gauges[${index}] = {${pins.a1}, ${pins.a2}, ${pins.b1}, ${pins.b2}, 0, 0, 0, 0, false, 2000, true};\n`;
  });
  
  // Initialize remaining gauges as disabled
  code += `  \n  // Initialize remaining gauges as disabled\n`;
  code += `  for (uint8_t i = ${enabledGauges.length}; i < MAX_GAUGES; i++) {\n`;
  code += `    gauges[i].enabled = false;\n`;
  code += `  }\n`;
  code += `  \n  activeGauges = ${enabledGauges.length};\n`;
  code += `}`;
  
  return code;
}

function generateConfigurationLoader(enabledGauges, config) {
  let code = `void loadConfigurationFromYAML() {\n`;
  code += `  Serial.println("=== Loading Custom Configuration ===");\n`;
  code += `  Serial.println("Applying custom pin assignments...");\n  \n`;
  code += `  activeGauges = ${enabledGauges.length};\n  \n`;
  
  enabledGauges.forEach(([gaugeId, gauge], index) => {
    const pins = getGaugePins(gauge);
    const gaugeName = gauge.name || gaugeId;
    
    code += `  // ${gaugeName} (gauge ${index})\n`;
    code += `  gauges[${index}] = {${pins.a1}, ${pins.a2}, ${pins.b1}, ${pins.b2}, 0, 0, 0, 0, false, 2000, true};\n`;
  });
  
  code += `  \n  // Disable remaining gauges\n`;
  code += `  for (uint8_t i = ${enabledGauges.length}; i < MAX_GAUGES; i++) {\n`;
  code += `    gauges[i].enabled = false;\n`;
  code += `  }\n  \n`;
  
  code += `  Serial.print("Active Gauges: "); Serial.println(activeGauges);\n`;
  code += `  Serial.println("Custom Gauge Pin Assignments:");\n`;
  
  enabledGauges.forEach(([gaugeId, gauge], index) => {
    const pins = getGaugePins(gauge);
    const gaugeName = gauge.name || gaugeId;
    code += `  Serial.println("  ${gaugeName}: ${pins.a1},${pins.a2},${pins.b1},${pins.b2}");\n`;
  });
  
  code += `  Serial.println("Custom configuration loaded successfully!");\n`;
  code += `}`;
  
  return code;
}

function getGaugePins(gauge) {
  // Handle different gauge configuration formats
  let pins = { a1: 0, a2: 0, b1: 0, b2: 0 };
  
  if (gauge.pins) {
    // Direct pin configuration
    pins.a1 = gauge.pins.a1 || 0;
    pins.a2 = gauge.pins.a2 || 0;
    pins.b1 = gauge.pins.b1 || 0;
    pins.b2 = gauge.pins.b2 || 0;
  } else if (gauge.layout && gauge.gauges) {
    // Cluster format - use first gauge's pins as default
    const firstGauge = Object.values(gauge.gauges)[0];
    if (firstGauge && firstGauge.pins) {
      pins.a1 = firstGauge.pins.a1 || 0;
      pins.a2 = firstGauge.pins.a2 || 0;
      pins.b1 = firstGauge.pins.b1 || 0;
      pins.b2 = firstGauge.pins.b2 || 0;
    }
  } else if (gauge.gauge1 && gauge.gauge1.pins) {
    // Legacy format
    pins.a1 = gauge.gauge1.pins.a1 || 0;
    pins.a2 = gauge.gauge1.pins.a2 || 0;
    pins.b1 = gauge.gauge1.pins.b1 || 0;
    pins.b2 = gauge.gauge1.pins.b2 || 0;
  }
  
  return pins;
}

// Arduino port detection
ipcMain.handle('get-arduino-ports', async (event) => {
  try {
    const ports = await SerialPort.list();
    const arduinoPorts = ports.filter(port => {
      // Filter for likely Arduino devices
      const manufacturer = (port.manufacturer || '').toLowerCase();
      const vendorId = (port.vendorId || '').toLowerCase();
      
      return manufacturer.includes('arduino') || 
             manufacturer.includes('ftdi') ||
             manufacturer.includes('silicon labs') ||
             vendorId.includes('2341') || // Arduino VID
             vendorId.includes('1a86'); // CH340 chips
    });
    
    return {
      success: true,
      ports: arduinoPorts.map(port => ({
        path: port.path,
        manufacturer: port.manufacturer || 'Unknown',
        vendorId: port.vendorId,
        productId: port.productId
      }))
    };
  } catch (error) {
    console.error('Error listing serial ports:', error);
    return { success: false, error: error.message, ports: [] };
  }
});

// Arduino controller update
ipcMain.handle('update-arduino-controller', async (event, { config, port, board, baudRate }) => {
  try {
    // Generate custom Arduino code
    const templatePath = path.join(__dirname, '..', 'gaugeforge.ino');
    const templateCode = fs.readFileSync(templatePath, 'utf8');
    const customCode = generateCustomArduinoCode(templateCode, config);
    
    // Create temporary sketch file
    const tempDir = path.join(os.tmpdir(), 'gaugeforge-upload');
    if (!fs.existsSync(tempDir)) {
      fs.mkdirSync(tempDir, { recursive: true });
    }
    
    const sketchPath = path.join(tempDir, 'gaugeforge_custom.ino');
    fs.writeFileSync(sketchPath, customCode, 'utf8');
    
    // Compile and upload using Arduino CLI
    return await compileAndUploadArduino(sketchPath, port, board, baudRate);
    
  } catch (error) {
    console.error('Error updating Arduino controller:', error);
    return { success: false, error: error.message };
  }
});

async function compileAndUploadArduino(sketchPath, port, board, baudRate) {
  return new Promise((resolve) => {
    // Check if Arduino CLI is available
    exec('arduino-cli version', (error) => {
      if (error) {
        resolve({ 
          success: false, 
          error: 'Arduino CLI not found. Please install Arduino CLI or use the manual download option.' 
        });
        return;
      }
      
      // Compile and upload
      const uploadCommand = `arduino-cli compile --upload -p ${port} -b ${board} "${sketchPath}"`;
      
      exec(uploadCommand, { timeout: 60000 }, (error, stdout, stderr) => {
        if (error) {
          console.error('Arduino upload error:', error);
          console.error('Arduino stderr:', stderr);
          resolve({ 
            success: false, 
            error: `Upload failed: ${error.message}\n${stderr}` 
          });
        } else {
          console.log('Arduino upload success:', stdout);
          resolve({ 
            success: true, 
            message: 'Arduino updated successfully',
            output: stdout 
          });
        }
      });
    });
  });
}

// =============================================
// LIVE DATA & TESTING IPC HANDLERS
// =============================================

// EnhancedOBDManager already required at top of file
const CalculatedPIDManager = require('./calculated-pid-manager');

let obdManager = null;
let calculatedPIDManager = null;

// Initialize OBD Manager
function initializeOBDManager() {
  if (!obdManager) {
    obdManager = new EnhancedOBDManager();
    
    // Set up event listeners
    obdManager.on('connected', (details) => {
      console.log('Enhanced OBD connected:', details);
      // Notify renderer process if needed
    });
    
    obdManager.on('disconnected', (details) => {
      console.log('Enhanced OBD disconnected:', details);
    });
    
    obdManager.on('connectionError', (details) => {
      console.error('Enhanced OBD connection error:', details);
    });
    
    obdManager.on('adapterDetected', (details) => {
      console.log('Adapter detected:', details);
    });
    
    obdManager.on('protocolDetected', (details) => {
      console.log('Protocol detected:', details);
    });
    
    obdManager.on('qualityChanged', (details) => {
      console.log('Connection quality changed:', details);
    });
    
    obdManager.on('recoveryStarted', (details) => {
      console.log('Recovery started:', details);
    });
    
    obdManager.on('recoverySuccess', (details) => {
      console.log('Recovery successful:', details);
    });
    
    obdManager.on('recoveryFailed', (details) => {
      console.error('Recovery failed:', details);
    });
  }
  
  return obdManager;
}

// Initialize Calculated PID Manager
function initializeCalculatedPIDManager() {
  if (!calculatedPIDManager) {
    calculatedPIDManager = new CalculatedPIDManager();
    
    // Set up event listeners
    calculatedPIDManager.on('pidAdded', (details) => {
      console.log('Calculated PID added:', details);
      // Notify renderer if a window exists
      if (mainWindow) {
        mainWindow.webContents.send('calculated-pid-added', details);
      }
    });
    
    calculatedPIDManager.on('pidRemoved', (details) => {
      console.log('Calculated PID removed:', details);
      if (mainWindow) {
        mainWindow.webContents.send('calculated-pid-removed', details);
      }
    });
    
    calculatedPIDManager.on('pidUpdated', (details) => {
      console.log('Calculated PID updated:', details);
      if (mainWindow) {
        mainWindow.webContents.send('calculated-pid-updated', details);
      }
    });
    
    calculatedPIDManager.on('evaluationError', (details) => {
      console.warn('Calculated PID evaluation error:', details);
    });
    
    calculatedPIDManager.on('evaluationCompleted', (results) => {
      // Send calculated results to renderer for display
      if (mainWindow) {
        mainWindow.webContents.send('calculated-pid-results', results);
      }
    });
  }
  
  return calculatedPIDManager;
}

// Serial port discovery
ipcMain.handle('get-serial-ports', async () => {
  try {
    const ports = await SerialPort.list();
    return ports.map(port => ({
      path: port.path,
      manufacturer: port.manufacturer,
      productId: port.productId,
      vendorId: port.vendorId
    }));
  } catch (error) {
    console.error('Error listing serial ports:', error);
    throw error;
  }
});

// Enhanced OBD Connection Management
ipcMain.handle('connect-obd', async (event, { portPath, baudRate }) => {
  try {
    const manager = initializeOBDManager();
    
    const result = await manager.connect(portPath, baudRate);
    
    return {
      success: result.success,
      adapterType: result.adapterType,
      protocol: result.protocol,
      details: result.connectionDetails
    };
    
  } catch (error) {
    console.error('Enhanced OBD connection error:', error);
    return { success: false, error: error.message };
  }
});

ipcMain.handle('disconnect-obd', async () => {
  try {
    if (obdManager) {
      const result = await obdManager.disconnect();
      return result;
    }
    return { success: true };
  } catch (error) {
    console.error('Enhanced OBD disconnection error:', error);
    return { success: false, error: error.message };
  }
});

ipcMain.handle('test-obd-connection', async () => {
  try {
    if (!obdManager) {
      return { success: false, error: 'OBD manager not initialized' };
    }
    
    return await obdManager.testConnection();
    
  } catch (error) {
    console.error('Enhanced OBD test error:', error);
    return { success: false, error: error.message };
  }
});

// Enhanced PID Reading
ipcMain.handle('read-pid', async (event, pidCode) => {
  try {
    if (!obdManager) {
      return { success: false, error: 'OBD manager not initialized' };
    }
    
    const result = await obdManager.readPID(pidCode);
    
    if (result.success) {
      return {
        success: true,
        value: result.value,
        units: getUnitsForPID(pidCode),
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

// =============================================
// CALCULATED PID MANAGEMENT IPC HANDLERS  
// =============================================

// Open Formula Builder window
ipcMain.on('open-formula-builder', () => {
  openFormulaBuilder();
});

// Get all calculated PIDs
ipcMain.handle('get-calculated-pids', async () => {
  try {
    const manager = initializeCalculatedPIDManager();
    return { success: true, pids: manager.getAllPIDs() };
  } catch (error) {
    console.error('Error getting calculated PIDs:', error);
    return { success: false, error: error.message };
  }
});

// Add calculated PID
ipcMain.handle('add-calculated-pid', async (event, pidDefinition) => {
  try {
    const manager = initializeCalculatedPIDManager();
    const pidId = manager.addCalculatedPID(pidDefinition);
    return { success: true, pidId };
  } catch (error) {
    console.error('Error adding calculated PID:', error);
    return { success: false, error: error.message };
  }
});

// Update calculated PID
ipcMain.handle('update-calculated-pid', async (event, pidId, updates) => {
  try {
    const manager = initializeCalculatedPIDManager();
    manager.updateCalculatedPID(pidId, updates);
    return { success: true };
  } catch (error) {
    console.error('Error updating calculated PID:', error);
    return { success: false, error: error.message };
  }
});

// Remove calculated PID
ipcMain.handle('remove-calculated-pid', async (event, pidId) => {
  try {
    const manager = initializeCalculatedPIDManager();
    manager.removeCalculatedPID(pidId);
    return { success: true };
  } catch (error) {
    console.error('Error removing calculated PID:', error);
    return { success: false, error: error.message };
  }
});

// Clear all calculated PIDs
ipcMain.handle('clear-calculated-pids', async () => {
  try {
    const manager = initializeCalculatedPIDManager();
    manager.clearAllCalculatedPIDs();
    return { success: true };
  } catch (error) {
    console.error('Error clearing calculated PIDs:', error);
    return { success: false, error: error.message };
  }
});

// Get calculated PID info
ipcMain.handle('get-calculated-pid-info', async (event, pidId) => {
  try {
    const manager = initializeCalculatedPIDManager();
    const info = manager.getPIDInfo(pidId);
    if (info) {
      return { success: true, info };
    } else {
      return { success: false, error: 'Calculated PID not found' };
    }
  } catch (error) {
    console.error('Error getting calculated PID info:', error);
    return { success: false, error: error.message };
  }
});

// Evaluate calculated PIDs with current OBD data
ipcMain.handle('evaluate-calculated-pids', async (event, obdData) => {
  try {
    const manager = initializeCalculatedPIDManager();
    const results = manager.evaluateAll(obdData || {});
    return { success: true, results };
  } catch (error) {
    console.error('Error evaluating calculated PIDs:', error);
    return { success: false, error: error.message };
  }
});

// Get calculated PID statistics
ipcMain.handle('get-calculated-pid-stats', async () => {
  try {
    const manager = initializeCalculatedPIDManager();
    const stats = manager.getStatistics();
    return { success: true, stats };
  } catch (error) {
    console.error('Error getting calculated PID stats:', error);
    return { success: false, error: error.message };
  }
});

// Validate formula
ipcMain.handle('validate-formula', async (event, formula) => {
  try {
    const manager = initializeCalculatedPIDManager();
    const validation = manager.formulaEngine.validate(formula);
    return { success: true, validation };
  } catch (error) {
    console.error('Error validating formula:', error);
    return { success: false, error: error.message };
  }
});

// Test formula evaluation
ipcMain.handle('test-formula', async (event, formula, variables) => {
  try {
    const manager = initializeCalculatedPIDManager();
    const result = manager.formulaEngine.evaluate(formula, variables || {});
    return { success: true, result };
  } catch (error) {
    console.error('Error testing formula:', error);
    return { success: false, error: error.message };
  }
});

// =============================================
// END CALCULATED PID IPC HANDLERS
// =============================================

// =============================================
// AUTO-DISCOVERY IPC HANDLERS
// =============================================

// Start auto-discovery
ipcMain.handle('start-auto-discovery', async (event, { vehicleInfo, options }) => {
  try {
    initializeOBDManager();
    if (!obdManager) {
      return { success: false, error: 'OBD Manager not initialized' };
    }

    // Set up event forwarding to renderer
    const forwardEvent = (eventName) => (data) => {
      if (mainWindow) {
        mainWindow.webContents.send(eventName, data);
      }
    };

    // Set up event listeners if not already set
    if (!obdManager.listenerCount('autoDiscoveryStarted')) {
      obdManager.on('autoDiscoveryStarted', forwardEvent('auto-discovery-started'));
      obdManager.on('vehicleIdentified', forwardEvent('vehicle-identified'));
      obdManager.on('standardPIDsDiscovered', forwardEvent('standard-pids-discovered'));
      obdManager.on('manufacturerPIDsDiscovered', forwardEvent('manufacturer-pids-discovered'));
      obdManager.on('adaptivePIDsDiscovered', forwardEvent('adaptive-pids-discovered'));
      obdManager.on('autoDiscoveryCompleted', forwardEvent('auto-discovery-completed'));
      obdManager.on('autoDiscoveryError', forwardEvent('auto-discovery-error'));
      obdManager.on('autoDiscoveryScanProgress', forwardEvent('auto-discovery-progress'));
      obdManager.on('pidDiscovered', forwardEvent('pid-discovered'));
    }

    const results = await obdManager.startAutoDiscovery(vehicleInfo);
    return { success: true, results };
  } catch (error) {
    console.error('Error starting auto-discovery:', error);
    return { success: false, error: error.message };
  }
});

// Stop auto-discovery
ipcMain.handle('stop-auto-discovery', async () => {
  try {
    initializeOBDManager();
    if (!obdManager) {
      return { success: false, error: 'OBD Manager not initialized' };
    }

    obdManager.stopAutoDiscovery();
    return { success: true };
  } catch (error) {
    console.error('Error stopping auto-discovery:', error);
    return { success: false, error: error.message };
  }
});

// Get auto-discovery state
ipcMain.handle('get-auto-discovery-state', async () => {
  try {
    initializeOBDManager();
    if (!obdManager) {
      return { success: false, error: 'OBD Manager not initialized' };
    }

    const state = obdManager.getAutoDiscoveryState();
    return { success: true, state };
  } catch (error) {
    console.error('Error getting auto-discovery state:', error);
    return { success: false, error: error.message };
  }
});

// Get auto-discovery metrics
ipcMain.handle('get-auto-discovery-metrics', async () => {
  try {
    initializeOBDManager();
    if (!obdManager) {
      return { success: false, error: 'OBD Manager not initialized' };
    }

    const metrics = obdManager.getAutoDiscoveryMetrics();
    return { success: true, metrics };
  } catch (error) {
    console.error('Error getting auto-discovery metrics:', error);
    return { success: false, error: error.message };
  }
});

// Reset auto-discovery
ipcMain.handle('reset-auto-discovery', async () => {
  try {
    initializeOBDManager();
    if (!obdManager) {
      return { success: false, error: 'OBD Manager not initialized' };
    }

    obdManager.resetAutoDiscovery();
    return { success: true };
  } catch (error) {
    console.error('Error resetting auto-discovery:', error);
    return { success: false, error: error.message };
  }
});

// Export discovery results
ipcMain.handle('export-discovery-results', async (event, results) => {
  try {
    const result = await dialog.showSaveDialog(mainWindow, {
      title: 'Export Auto-Discovery Results',
      defaultPath: `discovery-results-${new Date().toISOString().split('T')[0]}.json`,
      filters: [
        { name: 'JSON Files', extensions: ['json'] },
        { name: 'All Files', extensions: ['*'] }
      ]
    });

    if (!result.canceled && result.filePath) {
      const exportData = {
        timestamp: new Date().toISOString(),
        version: '2.3.0',
        discovery: results
      };
      
      fs.writeFileSync(result.filePath, JSON.stringify(exportData, null, 2), 'utf8');
      return { success: true, filePath: result.filePath };
    }
    
    return { success: false, error: 'Export cancelled' };
  } catch (error) {
    console.error('Error exporting discovery results:', error);
    return { success: false, error: error.message };
  }
});

// =============================================
// END AUTO-DISCOVERY IPC HANDLERS
// =============================================

// Get OBD Status and Metrics
ipcMain.handle('get-obd-status', async () => {
  try {
    return { success: true, status: await getOBDStatusInternal() };
  } catch (error) {
    console.error('Error getting OBD status:', error);
    return { success: false, error: error.message };
  }
});

// Mock function to get units for PID (in real implementation this would come from PID database)
function getUnitsForPID(pidCode) {
  const pidUnits = {
    '05': '°C',
    '0C': 'RPM',
    '0D': 'km/h',
    '0F': '°C',
    '10': 'g/s',
    '11': '%',
    '23': 'kPa',
    '2F': '%'
  };
  return pidUnits[pidCode] || '';
}

// =============================================
// LIVE DATA MONITORING WITH CALCULATED PIDS
// =============================================

let liveDataInterval = null;
let isMonitoring = false;

// Start live data monitoring
ipcMain.handle('start-live-monitoring', async (event, config) => {
  try {
    if (isMonitoring) {
      return { success: false, error: 'Monitoring already active' };
    }

    const obdMgr = initializeOBDManager();
    const calcPIDMgr = initializeCalculatedPIDManager();
    
    if (!obdMgr) {
      return { success: false, error: 'OBD manager not available' };
    }

    // Get configuration
    const updateInterval = config.updateInterval || 1000; // Default 1 second
    const monitoredPIDs = config.pids || ['05', '0C', '0D', '0F', '10', '11']; // Default PIDs
    
    isMonitoring = true;
    
    // Start monitoring loop
    liveDataInterval = setInterval(async () => {
      try {
        // Collect OBD data
        const obdData = {};
        
        for (const pidCode of monitoredPIDs) {
          try {
            const result = await obdMgr.readPID(pidCode);
            if (result.success) {
              obdData[pidCode] = result.value;
            }
          } catch (error) {
            console.warn(`Failed to read PID ${pidCode}:`, error.message);
          }
        }

        // Evaluate calculated PIDs with current OBD data
        const calculatedResults = calcPIDMgr.evaluateAll(obdData);
        
        // Combine all data for transmission
        const liveData = {
          timestamp: new Date().toISOString(),
          obd: obdData,
          calculated: calculatedResults.results,
          calculatedErrors: calculatedResults.errors,
          obdStatus: await getOBDStatusInternal()
        };

        // Send to renderer
        if (mainWindow && !mainWindow.isDestroyed()) {
          mainWindow.webContents.send('live-data-update', liveData);
        }

      } catch (error) {
        console.error('Error in live data monitoring loop:', error);
        
        // Send error to renderer
        if (mainWindow && !mainWindow.isDestroyed()) {
          mainWindow.webContents.send('live-data-error', { error: error.message });
        }
      }
    }, updateInterval);

    console.log('Live data monitoring started');
    return { success: true, interval: updateInterval, pids: monitoredPIDs };

  } catch (error) {
    console.error('Error starting live monitoring:', error);
    isMonitoring = false;
    return { success: false, error: error.message };
  }
});

// Stop live data monitoring
ipcMain.handle('stop-live-monitoring', async () => {
  try {
    if (liveDataInterval) {
      clearInterval(liveDataInterval);
      liveDataInterval = null;
    }
    
    isMonitoring = false;
    console.log('Live data monitoring stopped');
    
    return { success: true };
  } catch (error) {
    console.error('Error stopping live monitoring:', error);
    return { success: false, error: error.message };
  }
});

// Get monitoring status
ipcMain.handle('get-monitoring-status', async () => {
  return {
    success: true,
    isMonitoring,
    hasInterval: !!liveDataInterval
  };
});

// Internal function to get OBD status (reusable)
async function getOBDStatusInternal() {
  try {
    if (!obdManager) {
      return { connected: false };
    }
    
    const status = obdManager.getStatus();
    const metrics = obdManager.getMetrics();
    
    return {
      connected: status.state === 'CONNECTED',
      state: status.state,
      adapterType: status.adapterType,
      adapterName: status.adapterName,
      protocol: status.protocol,
      protocolName: status.protocolName,
      connectionQuality: status.connectionQuality,
      metrics: metrics
    };
  } catch (error) {
    return { connected: false, error: error.message };
  }
}

// Hardware Testing Functions
ipcMain.handle('send-test-value', async (event, { gaugeId, value }) => {
  // In real implementation, this would send value to Arduino
  console.log(`Sending test value ${value} to gauge ${gaugeId}`);
  
  // Simulate Arduino communication
  return new Promise((resolve) => {
    setTimeout(() => {
      resolve({ success: true });
    }, 500);
  });
});

ipcMain.handle('run-sweep-test', async (event, { gaugeId }) => {
  console.log(`Running sweep test for gauge ${gaugeId}`);
  
  return new Promise((resolve) => {
    setTimeout(() => {
      resolve({ success: true });
    }, 2000);
  });
});

ipcMain.handle('run-calibration', async (event, { gaugeId }) => {
  console.log(`Running calibration for gauge ${gaugeId}`);
  
  return new Promise((resolve) => {
    setTimeout(() => {
      resolve({ success: true });
    }, 3000);
  });
});

ipcMain.handle('test-stepper-move', async (event, { gaugeId, steps }) => {
  console.log(`Moving stepper ${gaugeId} by ${steps} steps`);
  
  return new Promise((resolve) => {
    setTimeout(() => {
      resolve({ success: true });
    }, 1000);
  });
});

ipcMain.handle('test-stepper-zero', async (event, { gaugeId }) => {
  console.log(`Zeroing stepper ${gaugeId}`);
  
  return new Promise((resolve) => {
    setTimeout(() => {
      resolve({ success: true });
    }, 1500);
  });
});

ipcMain.handle('test-stepper-full-sweep', async (event, { gaugeId }) => {
  console.log(`Running full sweep for stepper ${gaugeId}`);
  
  return new Promise((resolve) => {
    setTimeout(() => {
      resolve({ success: true });
    }, 3000);
  });
});

ipcMain.handle('test-pin-output', async (event, { pin, state }) => {
  console.log(`Setting pin ${pin} to ${state}`);
  
  return new Promise((resolve) => {
    setTimeout(() => {
      resolve({ success: true });
    }, 200);
  });
});

ipcMain.handle('test-pin-pwm', async (event, { pin, value }) => {
  console.log(`Setting pin ${pin} PWM to ${value}`);
  
  return new Promise((resolve) => {
    setTimeout(() => {
      resolve({ success: true });
    }, 200);
  });
});

// =============================================
// END LIVE DATA IPC HANDLERS
// =============================================

// File operations for data export
ipcMain.handle('save-file', async (event, options) => {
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