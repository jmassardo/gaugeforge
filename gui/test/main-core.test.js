/**
 * Critical Path Coverage Tests for main.js
 * Focuses on core Electron application lifecycle and critical functions
 */

const path = require('path');
const fs = require('fs');
const { app, BrowserWindow, ipcMain } = require('electron');

// Mock Electron before importing main
jest.mock('electron', () => ({
  app: {
    whenReady: jest.fn(() => Promise.resolve()),
    on: jest.fn(),
    quit: jest.fn(),
    setName: jest.fn(),
    getName: jest.fn(() => 'GaugeForge Config'),
    getVersion: jest.fn(() => '1.1.0'),
    getPath: jest.fn((name) => {
      const paths = {
        'userData': '/tmp/test-userdata',
        'documents': '/tmp/test-documents',
        'home': '/tmp/test-home'
      };
      return paths[name] || `/tmp/test-${name}`;
    })
  },
  BrowserWindow: jest.fn().mockImplementation(() => ({
    loadFile: jest.fn(() => Promise.resolve()),
    webContents: {
      openDevTools: jest.fn(),
      on: jest.fn()
    },
    on: jest.fn(),
    show: jest.fn(),
    focus: jest.fn(),
    close: jest.fn(),
    isDestroyed: jest.fn(() => false),
    destroy: jest.fn()
  })),
  ipcMain: {
    handle: jest.fn(),
    on: jest.fn()
  },
  Menu: {
    setApplicationMenu: jest.fn(),
    buildFromTemplate: jest.fn(() => ({}))
  },
  dialog: {
    showOpenDialog: jest.fn(() => Promise.resolve({ canceled: false, filePaths: ['/tmp/test-config.yaml'] })),
    showSaveDialog: jest.fn(() => Promise.resolve({ canceled: false, filePath: '/tmp/test-save.yaml' })),
    showMessageBox: jest.fn(() => Promise.resolve({ response: 0 }))
  }
}));

// Mock fs operations
jest.mock('fs', () => ({
  ...jest.requireActual('fs'),
  promises: {
    readFile: jest.fn(),
    writeFile: jest.fn(),
    access: jest.fn(),
    mkdir: jest.fn()
  },
  existsSync: jest.fn(() => true),
  readFileSync: jest.fn(() => '# Test config file\ngauges: []\npins: {}'),
  writeFileSync: jest.fn()
}));

// Mock js-yaml
jest.mock('js-yaml', () => ({
  load: jest.fn(() => ({ gauges: [], pins: {} })),
  dump: jest.fn(() => '# Test yaml output')
}));

describe('Main Process Core Functions', () => {
  let mockWindow;
  
  beforeEach(() => {
    jest.clearAllMocks();
    mockWindow = {
      loadFile: jest.fn(() => Promise.resolve()),
      webContents: {
        openDevTools: jest.fn(),
        on: jest.fn()
      },
      on: jest.fn(),
      show: jest.fn(),
      focus: jest.fn(),
      close: jest.fn(),
      isDestroyed: jest.fn(() => false),
      destroy: jest.fn()
    };
    BrowserWindow.mockImplementation(() => mockWindow);
  });

  afterEach(() => {
    // Clean up any loaded modules
    delete require.cache[require.resolve('../main.js')];
  });

  describe('Application Initialization', () => {
    test('should initialize application when ready', async () => {
      // Import main.js to trigger initialization
      require('../main.js');
      
      expect(app.whenReady).toHaveBeenCalled();
      expect(app.on).toHaveBeenCalledWith('activate', expect.any(Function));
      expect(app.on).toHaveBeenCalledWith('window-all-closed', expect.any(Function));
    });

    test('should create main window with correct configuration', () => {
      require('../main.js');
      
      expect(BrowserWindow).toHaveBeenCalledWith(
        expect.objectContaining({
          width: expect.any(Number),
          height: expect.any(Number),
          webPreferences: expect.objectContaining({
            nodeIntegration: expect.any(Boolean),
            contextIsolation: expect.any(Boolean),
            preload: expect.stringContaining('preload.js')
          })
        })
      );
    });
  });

  describe('IPC Handlers', () => {
    test('should register core IPC handlers', () => {
      require('../main.js');
      
      // Verify critical IPC handlers are registered
      expect(ipcMain.handle).toHaveBeenCalledWith('load-config', expect.any(Function));
      expect(ipcMain.handle).toHaveBeenCalledWith('save-config', expect.any(Function));
      expect(ipcMain.handle).toHaveBeenCalledWith('validate-pins', expect.any(Function));
    });

    test('should handle config loading', async () => {
      require('../main.js');
      
      // Get the load-config handler
      const loadConfigCall = ipcMain.handle.mock.calls.find(call => call[0] === 'load-config');
      expect(loadConfigCall).toBeDefined();
      
      const loadConfigHandler = loadConfigCall[1];
      
      // Mock fs.readFileSync to return valid YAML
      fs.readFileSync.mockReturnValue(`
gauges:
  - name: "Speedometer"
    type: "linear"
    min: 0
    max: 160
pins:
  speedometer: [2, 3, 4, 5]
`);

      const result = await loadConfigHandler({}, '/tmp/test-config.yaml');
      
      expect(fs.readFileSync).toHaveBeenCalledWith('/tmp/test-config.yaml', 'utf8');
      expect(result).toMatchObject({
        success: true,
        config: expect.objectContaining({
          gauges: expect.any(Array),
          pins: expect.any(Object)
        })
      });
    });

    test('should handle config saving', async () => {
      require('../main.js');
      
      // Get the save-config handler
      const saveConfigCall = ipcMain.handle.mock.calls.find(call => call[0] === 'save-config');
      expect(saveConfigCall).toBeDefined();
      
      const saveConfigHandler = saveConfigCall[1];
      
      const testConfig = {
        gauges: [{ name: 'Test Gauge', type: 'linear' }],
        pins: { testGauge: [2, 3, 4, 5] }
      };

      const result = await saveConfigHandler({}, '/tmp/test-save.yaml', testConfig);
      
      expect(fs.writeFileSync).toHaveBeenCalledWith(
        '/tmp/test-save.yaml',
        expect.stringContaining('Test'),
        'utf8'
      );
      expect(result).toMatchObject({
        success: true
      });
    });
  });

  describe('Pin Validation', () => {
    test('should validate pin assignments correctly', async () => {
      require('../main.js');
      
      // Get the validate-pins handler
      const validatePinsCall = ipcMain.handle.mock.calls.find(call => call[0] === 'validate-pins');
      expect(validatePinsCall).toBeDefined();
      
      const validatePinsHandler = validatePinsCall[1];
      
      // Test valid pin assignment
      const validPins = {
        speedometer: [2, 3, 4, 5],
        tachometer: [6, 7, 8, 9]
      };

      const validResult = await validatePinsHandler({}, validPins);
      expect(validResult).toMatchObject({
        valid: true,
        conflicts: []
      });
      
      // Test conflicting pin assignment
      const conflictingPins = {
        speedometer: [2, 3, 4, 5],
        tachometer: [4, 5, 6, 7] // Pins 4,5 conflict
      };

      const conflictResult = await validatePinsHandler({}, conflictingPins);
      expect(conflictResult).toMatchObject({
        valid: false,
        conflicts: expect.arrayContaining([
          expect.objectContaining({
            pin: expect.any(Number),
            gauges: expect.arrayContaining(['speedometer', 'tachometer'])
          })
        ])
      });
    });
  });

  describe('Error Handling', () => {
    test('should handle file read errors gracefully', async () => {
      require('../main.js');
      
      const loadConfigCall = ipcMain.handle.mock.calls.find(call => call[0] === 'load-config');
      const loadConfigHandler = loadConfigCall[1];
      
      // Mock file read error
      fs.readFileSync.mockImplementation(() => {
        throw new Error('File not found');
      });

      const result = await loadConfigHandler({}, '/nonexistent/config.yaml');
      
      expect(result).toMatchObject({
        success: false,
        error: expect.stringContaining('File not found')
      });
    });

    test('should handle file write errors gracefully', async () => {
      require('../main.js');
      
      const saveConfigCall = ipcMain.handle.mock.calls.find(call => call[0] === 'save-config');
      const saveConfigHandler = saveConfigCall[1];
      
      // Mock file write error
      fs.writeFileSync.mockImplementation(() => {
        throw new Error('Permission denied');
      });

      const result = await saveConfigHandler({}, '/readonly/config.yaml', {});
      
      expect(result).toMatchObject({
        success: false,
        error: expect.stringContaining('Permission denied')
      });
    });
  });

  describe('Window Management', () => {
    test('should handle window lifecycle events', () => {
      require('../main.js');
      
      // Verify window event handlers are set up
      expect(mockWindow.on).toHaveBeenCalledWith('closed', expect.any(Function));
    });

    test('should handle app activation on macOS', () => {
      require('../main.js');
      
      // Get the activate handler
      const activateCall = app.on.mock.calls.find(call => call[0] === 'activate');
      expect(activateCall).toBeDefined();
      
      const activateHandler = activateCall[1];
      
      // Simulate activation with no windows
      BrowserWindow.getAllWindows = jest.fn(() => []);
      
      activateHandler();
      
      // Should create a new window
      expect(BrowserWindow).toHaveBeenCalled();
    });

    test('should quit app when all windows closed on non-macOS', () => {
      require('../main.js');
      
      // Get the window-all-closed handler
      const windowClosedCall = app.on.mock.calls.find(call => call[0] === 'window-all-closed');
      expect(windowClosedCall).toBeDefined();
      
      const windowClosedHandler = windowClosedCall[1];
      
      // Mock non-macOS platform
      Object.defineProperty(process, 'platform', {
        value: 'win32'
      });

      windowClosedHandler();
      
      expect(app.quit).toHaveBeenCalled();
    });
  });
});