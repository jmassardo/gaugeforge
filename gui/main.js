const { app, BrowserWindow, Menu, dialog, ipcMain } = require('electron');
const path = require('path');
const fs = require('fs');
const yaml = require('js-yaml');

let mainWindow;

function createWindow() {
  mainWindow = new BrowserWindow({
    width: 1200,
    height: 800,
    minWidth: 800,
    minHeight: 600,
    webPreferences: {
      nodeIntegration: true,
      contextIsolation: false
    },
    icon: path.join(__dirname, 'assets', 'icon.png'),
    show: false
  });

  mainWindow.loadFile('renderer/index.html');

  // Show window when ready
  mainWindow.once('ready-to-show', () => {
    mainWindow.show();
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
      
      mainWindow.webContents.send('load-configuration', {
        config,
        filePath: configPath
      });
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

function showAbout() {
  dialog.showMessageBox(mainWindow, {
    type: 'info',
    title: 'About Goblin Gauge Config',
    message: 'Goblin Gauge Configuration Tool',
    detail: 'Cross-platform GUI for configuring Goblin Gauge pin-to-PID associations.\n\nVersion 1.0.0\n\nFor hardware setup and documentation, see the Help menu.'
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
    const yamlData = yaml.dump(config, { 
      lineWidth: -1, 
      noRefs: true,
      sortKeys: false
    });
    
    fs.writeFileSync(targetPath, yamlData, 'utf8');
    return { success: true, filePath: targetPath };
  } catch (error) {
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