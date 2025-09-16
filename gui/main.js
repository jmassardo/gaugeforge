const { app, BrowserWindow, Menu, dialog, ipcMain } = require('electron');
const path = require('path');
const fs = require('fs');
const yaml = require('js-yaml');
const os = require('os');
const { exec } = require('child_process');
const { SerialPort } = require('serialport');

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

let obdConnection = null;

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

// OBD Connection Management
ipcMain.handle('connect-obd', async (event, { portPath, baudRate }) => {
  try {
    if (obdConnection) {
      obdConnection.close();
    }

    obdConnection = new SerialPort({
      path: portPath,
      baudRate: baudRate || 38400,
      autoOpen: false
    });

    return new Promise((resolve) => {
      obdConnection.open((error) => {
        if (error) {
          console.error('OBD connection error:', error);
          resolve({ success: false, error: error.message });
        } else {
          console.log('OBD connection established');
          resolve({ success: true });
        }
      });
    });
  } catch (error) {
    console.error('OBD connection exception:', error);
    return { success: false, error: error.message };
  }
});

ipcMain.handle('disconnect-obd', async () => {
  try {
    if (obdConnection && obdConnection.isOpen) {
      obdConnection.close();
    }
    obdConnection = null;
    return { success: true };
  } catch (error) {
    console.error('OBD disconnection error:', error);
    return { success: false, error: error.message };
  }
});

ipcMain.handle('test-obd-connection', async () => {
  if (!obdConnection || !obdConnection.isOpen) {
    return { success: false, error: 'Not connected' };
  }

  try {
    return new Promise((resolve) => {
      let responseReceived = false;
      
      // Set timeout for response
      const timeout = setTimeout(() => {
        if (!responseReceived) {
          responseReceived = true;
          resolve({ success: false, error: 'Connection test timeout' });
        }
      }, 5000);

      // Listen for response
      obdConnection.once('data', (data) => {
        if (!responseReceived) {
          responseReceived = true;
          clearTimeout(timeout);
          const response = data.toString().trim();
          resolve({ success: true, data: response });
        }
      });

      // Send test command (ELM327 version request)
      obdConnection.write('ATI\r');
    });
  } catch (error) {
    console.error('OBD test error:', error);
    return { success: false, error: error.message };
  }
});

// PID Reading
ipcMain.handle('read-pid', async (event, pidCode) => {
  if (!obdConnection || !obdConnection.isOpen) {
    return { success: false, error: 'Not connected to OBD-II adapter' };
  }

  try {
    return new Promise((resolve) => {
      let responseReceived = false;
      
      const timeout = setTimeout(() => {
        if (!responseReceived) {
          responseReceived = true;
          resolve({ success: false, error: 'PID read timeout' });
        }
      }, 3000);

      obdConnection.once('data', (data) => {
        if (!responseReceived) {
          responseReceived = true;
          clearTimeout(timeout);
          
          const response = data.toString().trim();
          
          // Parse OBD response (simplified - real implementation would need proper parsing)
          if (response.includes('NO DATA') || response.includes('ERROR')) {
            resolve({ success: false, error: 'PID not supported or error' });
          } else {
            // For demo purposes, return mock data
            const mockValue = Math.random() * 100;
            resolve({ 
              success: true, 
              value: mockValue.toFixed(1),
              units: getUnitsForPID(pidCode)
            });
          }
        }
      });

      // Send PID request (Mode 01 current data)
      obdConnection.write(`01${pidCode}\r`);
    });
  } catch (error) {
    console.error('PID read error:', error);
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