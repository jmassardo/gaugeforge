/**
 * Unit Tests for Window Manager Module
 * Target: Achieve 90%+ coverage for window management functionality
 */

const WindowManager = require('../modules/window-manager');
const path = require('path');
const fs = require('fs');

// Mock electron, path, and fs modules
jest.mock('electron', () => ({
  BrowserWindow: jest.fn().mockImplementation(() => ({
    loadFile: jest.fn().mockResolvedValue(),
    loadURL: jest.fn().mockResolvedValue(),
    show: jest.fn(),
    hide: jest.fn(),
    close: jest.fn(),
    on: jest.fn(),
    once: jest.fn(),
    webContents: {
      send: jest.fn(),
      openDevTools: jest.fn(),
      session: {
        webRequest: {
          onHeadersReceived: jest.fn(),
        },
      },
    },
  })),
  app: {
    on: jest.fn(),
    quit: jest.fn(),
  },
}));

jest.mock('path');
jest.mock('fs');

describe('Window Manager Unit Tests', () => {
  let windowManager;
  let mockBrowserWindow;

  beforeEach(() => {
    // Reset all mocks
    jest.clearAllMocks();
    
    // Set up path mocks
    path.join.mockImplementation((...args) => args.join('/'));
    fs.existsSync.mockReturnValue(true);
    
    // Create a fresh instance
    windowManager = new WindowManager();
    
    // Get the mocked BrowserWindow constructor
    const { BrowserWindow } = require('electron');
    mockBrowserWindow = BrowserWindow;
  });

  describe('Initialization', () => {
    test('should create window manager with null windows', () => {
      expect(windowManager).toBeDefined();
      expect(windowManager.mainWindow).toBeNull();
      expect(windowManager.formulaBuilderWindow).toBeNull();
      expect(windowManager.liveDataWindow).toBeNull();
    });

    test('should have required methods', () => {
      expect(typeof windowManager.createMainWindow).toBe('function');
      expect(typeof windowManager.createFormulaBuilderWindow).toBe('function');
      expect(typeof windowManager.createLiveDataWindow).toBe('function');
      expect(typeof windowManager.getMainWindow).toBe('function');
    });
  });

  describe('Main Window Creation', () => {
    test('should create main window successfully', () => {
      const window = windowManager.createMainWindow();
      
      expect(mockBrowserWindow).toHaveBeenCalledWith({
        width: 1200,
        height: 800,
        minWidth: 800,
        minHeight: 600,
        title: 'GaugeForge Configuration',
        webPreferences: {
          nodeIntegration: false,
          contextIsolation: true,
          enableRemoteModule: false,
          preload: expect.any(String),
          webSecurity: true,
          allowRunningInsecureContent: false,
          experimentalFeatures: false
        },
        icon: expect.any(String),
        show: false
      });
      
      expect(windowManager.mainWindow).toBeDefined();
      expect(window).toBe(windowManager.mainWindow);
    });

    test('should load renderer HTML file', () => {
      const window = windowManager.createMainWindow();
      
      expect(window.loadFile).toHaveBeenCalledWith('renderer/index.html');
    });

    test('should setup security headers', () => {
      const window = windowManager.createMainWindow();
      
      expect(window.webContents.session.webRequest.onHeadersReceived).toHaveBeenCalled();
    });

    test('should use correct paths for icon and preload', () => {
      windowManager.createMainWindow();
      
      expect(path.join).toHaveBeenCalledWith(expect.any(String), '..', 'assets', 'icon.png');
      expect(path.join).toHaveBeenCalledWith(expect.any(String), '..', 'preload.js');
    });

    test('should check if files exist', () => {
      windowManager.createMainWindow();
      
      expect(fs.existsSync).toHaveBeenCalledTimes(2); // icon and preload files
    });

    test('should return existing main window if already created', () => {
      const window1 = windowManager.createMainWindow();
      const window2 = windowManager.createMainWindow();
      
      expect(window1).toBe(window2);
      expect(mockBrowserWindow).toHaveBeenCalledTimes(1); // Only called once
    });
  });

  describe('Formula Builder Window Creation', () => {
    test('should create formula builder window', () => {
      const window = windowManager.createFormulaBuilderWindow();
      
      expect(mockBrowserWindow).toHaveBeenCalled();
      expect(windowManager.formulaBuilderWindow).toBeDefined();
      expect(window).toBe(windowManager.formulaBuilderWindow);
    });

    test('should load formula builder HTML', () => {
      const window = windowManager.createFormulaBuilderWindow();
      
      expect(window.loadFile).toHaveBeenCalledWith('renderer/formula-builder.html');
    });

    test('should return existing formula builder window if already created', () => {
      const window1 = windowManager.createFormulaBuilderWindow();
      const window2 = windowManager.createFormulaBuilderWindow();
      
      expect(window1).toBe(window2);
    });
  });

  describe('Live Data Window Creation', () => {
    test('should create live data window', () => {
      const window = windowManager.createLiveDataWindow();
      
      expect(mockBrowserWindow).toHaveBeenCalled();
      expect(windowManager.liveDataWindow).toBeDefined();
      expect(window).toBe(windowManager.liveDataWindow);
    });

    test('should load live data HTML', () => {
      const window = windowManager.createLiveDataWindow();
      
      expect(window.loadFile).toHaveBeenCalledWith('renderer/live-data.html');
    });

    test('should return existing live data window if already created', () => {
      const window1 = windowManager.createLiveDataWindow();
      const window2 = windowManager.createLiveDataWindow();
      
      expect(window1).toBe(window2);
    });
  });

  describe('Window Access', () => {
    test('should get main window instance', () => {
      expect(windowManager.getMainWindow()).toBeNull();
      
      windowManager.createMainWindow();
      expect(windowManager.getMainWindow()).toBe(windowManager.mainWindow);
    });

    test('should get formula builder window instance', () => {
      expect(windowManager.getFormulaBuilderWindow()).toBeNull();
      
      windowManager.createFormulaBuilderWindow();
      expect(windowManager.getFormulaBuilderWindow()).toBe(windowManager.formulaBuilderWindow);
    });

    test('should get live data window instance', () => {
      expect(windowManager.getLiveDataWindow()).toBeNull();
      
      windowManager.createLiveDataWindow();
      expect(windowManager.getLiveDataWindow()).toBe(windowManager.liveDataWindow);
    });
  });

  describe('Window Management', () => {
    test('should show main window', () => {
      const window = windowManager.createMainWindow();
      windowManager.showMainWindow();
      
      expect(window.show).toHaveBeenCalled();
    });

    test('should handle ready to show event', () => {
      const window = windowManager.createMainWindow();
      
      expect(window.once).toHaveBeenCalledWith('ready-to-show', expect.any(Function));
    });

    test('should handle window closed events', () => {
      const window = windowManager.createMainWindow();
      
      expect(window.on).toHaveBeenCalledWith('closed', expect.any(Function));
    });
  });

  describe('Error Handling', () => {
    test('should handle missing icon file gracefully', () => {
      fs.existsSync.mockReturnValue(false);
      
      expect(() => windowManager.createMainWindow()).not.toThrow();
    });

    test('should handle missing preload file gracefully', () => {
      fs.existsSync.mockImplementation((filePath) => 
        !filePath.includes('preload.js')
      );
      
      expect(() => windowManager.createMainWindow()).not.toThrow();
    });
  });

  describe('Security Configuration', () => {
    test('should use secure web preferences', () => {
      windowManager.createMainWindow();
      
      const callArgs = mockBrowserWindow.mock.calls[0][0];
      expect(callArgs.webPreferences.nodeIntegration).toBe(false);
      expect(callArgs.webPreferences.contextIsolation).toBe(true);
      expect(callArgs.webPreferences.enableRemoteModule).toBe(false);
      expect(callArgs.webPreferences.webSecurity).toBe(true);
      expect(callArgs.webPreferences.allowRunningInsecureContent).toBe(false);
      expect(callArgs.webPreferences.experimentalFeatures).toBe(false);
    });

    test('should include preload script path', () => {
      windowManager.createMainWindow();
      
      const callArgs = mockBrowserWindow.mock.calls[0][0];
      expect(callArgs.webPreferences.preload).toContain('preload.js');
    });
  });
});