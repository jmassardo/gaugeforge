/**
 * Comprehensive Window Manager Tests
 * Achieving 100% line, branch, and function coverage
 */

const path = require('path');

// Mock dependencies first
const mockFs = {
  existsSync: jest.fn(),
};

const mockBrowserWindow = {
  loadFile: jest.fn().mockResolvedValue(),
  once: jest.fn(),
  on: jest.fn(),
  show: jest.fn(),
  focus: jest.fn(),
  close: jest.fn(),
  isDestroyed: jest.fn().mockReturnValue(false),
  webContents: {
    openDevTools: jest.fn(),
    on: jest.fn(),
    setWindowOpenHandler: jest.fn(),
    session: {
      webRequest: {
        onHeadersReceived: jest.fn(),
      },
    },
  },
};

const mockElectron = {
  BrowserWindow: jest.fn(() => mockBrowserWindow),
  app: {
    isPackaged: false,
    dock: {
      setIcon: jest.fn(),
    },
  },
};

jest.mock('fs', () => mockFs);
jest.mock('electron', () => mockElectron);

const WindowManager = require('../modules/window-manager');

describe('WindowManager - Complete Coverage Suite', () => {
  let windowManager;

  beforeEach(() => {
    // Clear all mocks
    jest.clearAllMocks();
    
    // Reset mock implementations
    mockFs.existsSync.mockReturnValue(true);
    mockBrowserWindow.isDestroyed.mockReturnValue(false);
    
    // Reset app state
    mockElectron.app.isPackaged = false;
    
    // Create fresh instance
    windowManager = new WindowManager();
  });

  afterEach(() => {
    jest.clearAllMocks();
    // Reset process.env
    delete process.env.NODE_ENV;
  });

  describe('Constructor and Initialization', () => {
    test('should initialize with null window references', () => {
      expect(windowManager).toBeInstanceOf(WindowManager);
      expect(windowManager.mainWindow).toBeNull();
      expect(windowManager.formulaBuilderWindow).toBeNull();
      expect(windowManager.liveDataWindow).toBeNull();
    });
  });

  describe('Main Window Creation - Complete Coverage', () => {
    test('should create main window with correct configuration', () => {
      const window = windowManager.createMainWindow();
      
      expect(mockElectron.BrowserWindow).toHaveBeenCalledWith({
        width: 1200,
        height: 800,
        minWidth: 800,
        minHeight: 600,
        title: 'GaugeForge Configuration',
        webPreferences: {
          nodeIntegration: false,
          contextIsolation: true,
          enableRemoteModule: false,
          preload: path.join(__dirname, '..', 'preload.js'),
          webSecurity: true,
          allowRunningInsecureContent: false,
          experimentalFeatures: false
        },
        icon: path.join(__dirname, '..', 'assets', 'icon.png'),
        show: false
      });
      
      expect(mockBrowserWindow.loadFile).toHaveBeenCalledWith('renderer/index.html');
      expect(window).toBe(mockBrowserWindow);
      expect(windowManager.mainWindow).toBe(mockBrowserWindow);
    });

    test('should check icon and preload file existence', () => {
      windowManager.createMainWindow();
      
      expect(mockFs.existsSync).toHaveBeenCalledWith(
        path.join(__dirname, '..', 'assets', 'icon.png')
      );
      expect(mockFs.existsSync).toHaveBeenCalledWith(
        path.join(__dirname, '..', 'preload.js')
      );
    });

    test('should set up security headers on header received', () => {
      windowManager.createMainWindow();
      
      expect(mockBrowserWindow.webContents.session.webRequest.onHeadersReceived)
        .toHaveBeenCalledWith(expect.any(Function));
      
      // Test the callback function
      const headerCallback = mockBrowserWindow.webContents.session.webRequest.onHeadersReceived.mock.calls[0][0];
      const mockCallback = jest.fn();
      const mockDetails = {
        responseHeaders: {
          'existing-header': ['value']
        }
      };
      
      headerCallback(mockDetails, mockCallback);
      
      expect(mockCallback).toHaveBeenCalledWith({
        responseHeaders: {
          'existing-header': ['value'],
          'Content-Security-Policy': [
            "default-src 'self' 'unsafe-inline'; " +
            "script-src 'self' 'unsafe-inline'; " +
            "style-src 'self' 'unsafe-inline'; " +
            "img-src 'self' data: blob:; " +
            "font-src 'self'; " +
            "connect-src 'self'; " +
            "frame-src 'none'; " +
            "object-src 'none'; " +
            "base-uri 'self'; " +
            "form-action 'self';"
          ],
          'X-Content-Type-Options': ['nosniff'],
          'X-Frame-Options': ['DENY'],
          'X-XSS-Protection': ['1; mode=block'],
          'Referrer-Policy': ['strict-origin-when-cross-origin'],
          'Permissions-Policy': ['geolocation=(), microphone=(), camera=()']
        }
      });
    });

    test('should set up ready-to-show event handler', () => {
      windowManager.createMainWindow();
      
      expect(mockBrowserWindow.once).toHaveBeenCalledWith('ready-to-show', expect.any(Function));
      
      // Test the ready-to-show callback
      const readyCallback = mockBrowserWindow.once.mock.calls.find(call => call[0] === 'ready-to-show')[1];
      readyCallback();
      
      expect(mockBrowserWindow.show).toHaveBeenCalled();
    });

    test('should open DevTools in development mode', () => {
      process.env.NODE_ENV = 'development';
      windowManager.createMainWindow();
      
      // Trigger ready-to-show
      const readyCallback = mockBrowserWindow.once.mock.calls.find(call => call[0] === 'ready-to-show')[1];
      readyCallback();
      
      expect(mockBrowserWindow.webContents.openDevTools).toHaveBeenCalled();
    });

    test('should open DevTools when app is not packaged', () => {
      mockElectron.app.isPackaged = false;
      windowManager.createMainWindow();
      
      // Trigger ready-to-show
      const readyCallback = mockBrowserWindow.once.mock.calls.find(call => call[0] === 'ready-to-show')[1];
      readyCallback();
      
      expect(mockBrowserWindow.webContents.openDevTools).toHaveBeenCalled();
    });

    test('should not open DevTools in production when packaged', () => {
      process.env.NODE_ENV = 'production';
      mockElectron.app.isPackaged = true;
      windowManager.createMainWindow();
      
      // Trigger ready-to-show
      const readyCallback = mockBrowserWindow.once.mock.calls.find(call => call[0] === 'ready-to-show')[1];
      readyCallback();
      
      expect(mockBrowserWindow.webContents.openDevTools).not.toHaveBeenCalled();
    });

    test('should set dock icon on macOS platform', () => {
      const originalPlatform = process.platform;
      Object.defineProperty(process, 'platform', { value: 'darwin' });
      
      windowManager.createMainWindow();
      
      // Trigger ready-to-show
      const readyCallback = mockBrowserWindow.once.mock.calls.find(call => call[0] === 'ready-to-show')[1];
      readyCallback();
      
      expect(mockElectron.app.dock.setIcon).toHaveBeenCalledWith(
        path.join(__dirname, '..', 'assets', 'icon.png')
      );
      
      // Restore original platform
      Object.defineProperty(process, 'platform', { value: originalPlatform });
    });

    test('should handle dock icon error on macOS', () => {
      const originalPlatform = process.platform;
      Object.defineProperty(process, 'platform', { value: 'darwin' });
      
      mockElectron.app.dock.setIcon.mockImplementation(() => {
        throw new Error('Dock icon error');
      });
      
      const consoleSpy = jest.spyOn(console, 'warn').mockImplementation(() => {});
      
      windowManager.createMainWindow();
      
      // Trigger ready-to-show
      const readyCallback = mockBrowserWindow.once.mock.calls.find(call => call[0] === 'ready-to-show')[1];
      readyCallback();
      
      expect(consoleSpy).toHaveBeenCalledWith('Failed to set dock icon:', 'Dock icon error');
      
      consoleSpy.mockRestore();
      Object.defineProperty(process, 'platform', { value: originalPlatform });
    });

    test('should not set dock icon on non-macOS platforms', () => {
      const originalPlatform = process.platform;
      Object.defineProperty(process, 'platform', { value: 'win32' });
      
      windowManager.createMainWindow();
      
      // Trigger ready-to-show
      const readyCallback = mockBrowserWindow.once.mock.calls.find(call => call[0] === 'ready-to-show')[1];
      readyCallback();
      
      expect(mockElectron.app.dock.setIcon).not.toHaveBeenCalled();
      
      Object.defineProperty(process, 'platform', { value: originalPlatform });
    });

    test('should set up navigation security handler', () => {
      windowManager.createMainWindow();
      
      expect(mockBrowserWindow.webContents.on).toHaveBeenCalledWith('will-navigate', expect.any(Function));
      
      // Test navigation handler
      const navHandler = mockBrowserWindow.webContents.on.mock.calls.find(
        call => call[0] === 'will-navigate'
      )[1];
      
      const mockEvent = { preventDefault: jest.fn() };
      const consoleSpy = jest.spyOn(console, 'warn').mockImplementation(() => {});
      
      // Test blocked external URL
      navHandler(mockEvent, 'https://external.com');
      expect(mockEvent.preventDefault).toHaveBeenCalled();
      expect(consoleSpy).toHaveBeenCalledWith('Blocked navigation to external URL:', 'https://external.com');
      
      // Reset mocks
      mockEvent.preventDefault.mockClear();
      consoleSpy.mockClear();
      
      // Test allowed file URL
      navHandler(mockEvent, 'file:///local/file.html');
      expect(mockEvent.preventDefault).not.toHaveBeenCalled();
      expect(consoleSpy).not.toHaveBeenCalled();
      
      consoleSpy.mockRestore();
    });

    test('should set up window open handler', () => {
      windowManager.createMainWindow();
      
      expect(mockBrowserWindow.webContents.setWindowOpenHandler).toHaveBeenCalledWith(expect.any(Function));
      
      // Test window open handler
      const openHandler = mockBrowserWindow.webContents.setWindowOpenHandler.mock.calls[0][0];
      const consoleSpy = jest.spyOn(console, 'warn').mockImplementation(() => {});
      
      const result = openHandler({ url: 'https://external.com' });
      
      expect(result).toEqual({ action: 'deny' });
      expect(consoleSpy).toHaveBeenCalledWith('Blocked attempt to open new window:', 'https://external.com');
      
      consoleSpy.mockRestore();
    });

    test('should set up certificate error handler', () => {
      windowManager.createMainWindow();
      
      expect(mockBrowserWindow.webContents.on).toHaveBeenCalledWith('certificate-error', expect.any(Function));
      
      // Test certificate error handler
      const certHandler = mockBrowserWindow.webContents.on.mock.calls.find(
        call => call[0] === 'certificate-error'
      )[1];
      
      const mockEvent = { preventDefault: jest.fn() };
      const mockCallback = jest.fn();
      const consoleSpy = jest.spyOn(console, 'error').mockImplementation(() => {});
      
      certHandler(mockEvent, 'https://test.com', 'CERT_ERROR', {}, mockCallback);
      
      expect(mockEvent.preventDefault).toHaveBeenCalled();
      expect(mockCallback).toHaveBeenCalledWith(false);
      expect(consoleSpy).toHaveBeenCalledWith(
        'Certificate error:', 'CERT_ERROR', 'for URL:', 'https://test.com'
      );
      
      consoleSpy.mockRestore();
    });

    test('should set up close event handler', () => {
      windowManager.createMainWindow();
      
      expect(mockBrowserWindow.on).toHaveBeenCalledWith('closed', expect.any(Function));
      
      // Test close handler
      const closeHandler = mockBrowserWindow.on.mock.calls.find(call => call[0] === 'closed')[1];
      closeHandler();
      
      expect(windowManager.mainWindow).toBeNull();
    });
  });

  describe('Formula Builder Window - Complete Coverage', () => {
    beforeEach(() => {
      // Create main window first
      windowManager.createMainWindow();
    });

    test('should create formula builder window', () => {
      windowManager.openFormulaBuilder();
      
      expect(mockElectron.BrowserWindow).toHaveBeenCalledWith({
        width: 900,
        height: 700,
        minWidth: 800,
        minHeight: 600,
        title: 'Formula Builder',
        parent: windowManager.mainWindow,
        modal: false,
        webPreferences: {
          nodeIntegration: false,
          contextIsolation: true,
          enableRemoteModule: false,
          preload: path.join(__dirname, '..', 'preload.js'),
          webSecurity: true,
          allowRunningInsecureContent: false,
          experimentalFeatures: false
        }
      });
      
      expect(mockBrowserWindow.loadFile).toHaveBeenCalledWith('renderer/formula-builder.html');
      expect(windowManager.formulaBuilderWindow).toBe(mockBrowserWindow);
    });

    test('should focus existing formula builder window if not destroyed', () => {
      // Create first window
      windowManager.openFormulaBuilder();
      const firstWindow = windowManager.formulaBuilderWindow;
      
      // Try to open again
      windowManager.openFormulaBuilder();
      
      expect(firstWindow.focus).toHaveBeenCalled();
      expect(mockElectron.BrowserWindow).toHaveBeenCalledTimes(2); // Main + Formula (only once)
    });

    test('should create new formula builder window if previous was destroyed', () => {
      // Create first window
      windowManager.openFormulaBuilder();
      const firstWindow = windowManager.formulaBuilderWindow;
      
      // Mock window as destroyed
      firstWindow.isDestroyed.mockReturnValue(true);
      
      // Try to open again
      windowManager.openFormulaBuilder();
      
      expect(firstWindow.focus).not.toHaveBeenCalled();
      expect(mockElectron.BrowserWindow).toHaveBeenCalledTimes(3); // Main + Formula + Formula (new)
    });

    test('should set up close event handler for formula builder', () => {
      windowManager.openFormulaBuilder();
      
      expect(mockBrowserWindow.on).toHaveBeenCalledWith('closed', expect.any(Function));
      
      // Test close handler - need to find the right one since there are multiple 'closed' handlers
      const formulaCloseHandler = mockBrowserWindow.on.mock.calls
        .filter(call => call[0] === 'closed')
        .slice(-1)[0][1]; // Get the last 'closed' handler (formula builder)
      
      formulaCloseHandler();
      
      expect(windowManager.formulaBuilderWindow).toBeNull();
    });
  });

  describe('Live Data Monitor Window - Complete Coverage', () => {
    beforeEach(() => {
      // Create main window first
      windowManager.createMainWindow();
    });

    test('should create live data monitor window', () => {
      windowManager.openLiveDataMonitor();
      
      expect(mockElectron.BrowserWindow).toHaveBeenCalledWith({
        width: 1000,
        height: 800,
        minWidth: 900,
        minHeight: 600,
        title: 'Live Data Monitor',
        parent: windowManager.mainWindow,
        modal: false,
        webPreferences: {
          nodeIntegration: false,
          contextIsolation: true,
          enableRemoteModule: false,
          preload: path.join(__dirname, '..', 'preload.js'),
          webSecurity: true,
          allowRunningInsecureContent: false,
          experimentalFeatures: false
        }
      });
      
      expect(mockBrowserWindow.loadFile).toHaveBeenCalledWith('renderer/live-data.html');
      expect(windowManager.liveDataWindow).toBe(mockBrowserWindow);
    });

    test('should focus existing live data window if not destroyed', () => {
      // Create first window
      windowManager.openLiveDataMonitor();
      const firstWindow = windowManager.liveDataWindow;
      
      // Try to open again
      windowManager.openLiveDataMonitor();
      
      expect(firstWindow.focus).toHaveBeenCalled();
      expect(mockElectron.BrowserWindow).toHaveBeenCalledTimes(2); // Main + LiveData (only once)
    });

    test('should create new live data window if previous was destroyed', () => {
      // Create first window
      windowManager.openLiveDataMonitor();
      const firstWindow = windowManager.liveDataWindow;
      
      // Mock window as destroyed
      firstWindow.isDestroyed.mockReturnValue(true);
      
      // Try to open again
      windowManager.openLiveDataMonitor();
      
      expect(firstWindow.focus).not.toHaveBeenCalled();
      expect(mockElectron.BrowserWindow).toHaveBeenCalledTimes(3); // Main + LiveData + LiveData (new)
    });

    test('should set up close event handler for live data window', () => {
      windowManager.openLiveDataMonitor();
      
      expect(mockBrowserWindow.on).toHaveBeenCalledWith('closed', expect.any(Function));
      
      // Test close handler - need to find the right one since there are multiple 'closed' handlers  
      const liveDataCloseHandler = mockBrowserWindow.on.mock.calls
        .filter(call => call[0] === 'closed')
        .slice(-1)[0][1]; // Get the last 'closed' handler (live data)
      
      liveDataCloseHandler();
      
      expect(windowManager.liveDataWindow).toBeNull();
    });
  });

  describe('Window State Management', () => {
    test('should return main window instance', () => {
      windowManager.createMainWindow();
      
      expect(windowManager.getMainWindow()).toBe(windowManager.mainWindow);
    });

    test('should return null when main window not created', () => {
      expect(windowManager.getMainWindow()).toBeNull();
    });

    test('should check if main window is available', () => {
      // No window created - should return false (falsy evaluation)
      expect(windowManager.isMainWindowAvailable()).toBeFalsy();
      
      // Create window
      windowManager.createMainWindow();
      expect(windowManager.isMainWindowAvailable()).toBe(true);
      
      // Mock window as destroyed
      mockBrowserWindow.isDestroyed.mockReturnValue(true);
      expect(windowManager.isMainWindowAvailable()).toBeFalsy();
    });

    test('should handle null main window in availability check', () => {
      windowManager.mainWindow = null;
      expect(windowManager.isMainWindowAvailable()).toBeFalsy();
    });
  });

  describe('Window Cleanup - Complete Coverage', () => {
    test('should close all windows when they exist and are not destroyed', () => {
      // Create all windows
      windowManager.createMainWindow();
      windowManager.openFormulaBuilder();
      windowManager.openLiveDataMonitor();
      
      windowManager.closeAllWindows();
      
      expect(windowManager.formulaBuilderWindow.close).toHaveBeenCalled();
      expect(windowManager.liveDataWindow.close).toHaveBeenCalled();
      expect(windowManager.mainWindow.close).toHaveBeenCalled();
    });

    test('should handle closing windows when they are destroyed', () => {
      // Create all windows
      windowManager.createMainWindow();
      windowManager.openFormulaBuilder();
      windowManager.openLiveDataMonitor();
      
      // Mock all as destroyed
      windowManager.formulaBuilderWindow.isDestroyed.mockReturnValue(true);
      windowManager.liveDataWindow.isDestroyed.mockReturnValue(true);
      windowManager.mainWindow.isDestroyed.mockReturnValue(true);
      
      // Should not throw
      windowManager.closeAllWindows();
      
      expect(windowManager.formulaBuilderWindow.close).not.toHaveBeenCalled();
      expect(windowManager.liveDataWindow.close).not.toHaveBeenCalled();
      expect(windowManager.mainWindow.close).not.toHaveBeenCalled();
    });

    test('should handle closing windows when they are null', () => {
      // Don't create windows
      
      // Should not throw
      windowManager.closeAllWindows();
      
      // No close methods should be called since windows don't exist
    });

    test('should handle mixed window states during close', () => {
      // Create main window only
      windowManager.createMainWindow();
      
      // Set other windows to null (not created)
      windowManager.formulaBuilderWindow = null;
      windowManager.liveDataWindow = null;
      
      // Should not throw
      windowManager.closeAllWindows();
      
      expect(windowManager.mainWindow.close).toHaveBeenCalled();
    });
  });

  describe('Error Handling and Edge Cases', () => {
    test('should handle BrowserWindow constructor throwing error', () => {
      mockElectron.BrowserWindow.mockImplementationOnce(() => {
        throw new Error('Window creation failed');
      });
      
      expect(() => windowManager.createMainWindow()).toThrow('Window creation failed');
    });

    test('should handle loadFile throwing error', () => {
      // Create a new mock window with failing loadFile
      const mockFailingWindow = {
        ...mockBrowserWindow,
        loadFile: jest.fn().mockRejectedValue(new Error('File load failed')),
        once: jest.fn(),
        on: jest.fn(),
        webContents: {
          ...mockBrowserWindow.webContents,
        },
      };
      
      mockElectron.BrowserWindow.mockImplementationOnce(() => mockFailingWindow);
      
      // Should not throw synchronously (loadFile is async)
      expect(() => windowManager.createMainWindow()).not.toThrow();
      
      // Verify the window was created
      expect(windowManager.mainWindow).toBe(mockFailingWindow);
    });

    test('should handle missing files gracefully', () => {
      mockFs.existsSync.mockReturnValue(false);
      
      // Should still create window
      expect(() => windowManager.createMainWindow()).not.toThrow();
      expect(windowManager.mainWindow).toBeTruthy();
    });

    // Test the uncovered lines 154 and 188 (close handlers for formula builder and live data)
    test('should properly handle formula builder window close', () => {
      const mockFormulaWindow = {
        ...mockBrowserWindow,
        on: jest.fn(),
        loadFile: jest.fn().mockResolvedValue(),
      };
      
      mockElectron.BrowserWindow.mockImplementationOnce(() => windowManager.mainWindow || mockBrowserWindow)
                                .mockImplementationOnce(() => mockFormulaWindow);
      
      windowManager.createMainWindow();
      windowManager.openFormulaBuilder();
      
      // Find and execute the close handler for formula builder window
      const closeHandler = mockFormulaWindow.on.mock.calls.find(call => call[0] === 'closed')[1];
      closeHandler();
      
      expect(windowManager.formulaBuilderWindow).toBeNull();
    });

    test('should properly handle live data window close', () => {
      const mockLiveDataWindow = {
        ...mockBrowserWindow,
        on: jest.fn(),
        loadFile: jest.fn().mockResolvedValue(),
      };
      
      mockElectron.BrowserWindow.mockImplementationOnce(() => windowManager.mainWindow || mockBrowserWindow)
                                .mockImplementationOnce(() => mockLiveDataWindow);
      
      windowManager.createMainWindow();
      windowManager.openLiveDataMonitor();
      
      // Find and execute the close handler for live data window
      const closeHandler = mockLiveDataWindow.on.mock.calls.find(call => call[0] === 'closed')[1];
      closeHandler();
      
      expect(windowManager.liveDataWindow).toBeNull();
    });
  });
});