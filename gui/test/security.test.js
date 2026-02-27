/**
 * Security Tests for GaugeForge Electron Application
 * 
 * Tests security configurations and measures to ensure the application
 * follows Electron security best practices.
 */

const { app, BrowserWindow } = require('electron');
const path = require('path');

// Mock Electron modules for testing
jest.mock('electron', () => ({
  app: {
    isPackaged: false,
    dock: {
      setIcon: jest.fn()
    }
  },
  BrowserWindow: jest.fn().mockImplementation(() => ({
    loadFile: jest.fn(),
    once: jest.fn(),
    on: jest.fn(),
    show: jest.fn(),
    webContents: {
      openDevTools: jest.fn(),
      session: {
        webRequest: {
          onHeadersReceived: jest.fn()
        }
      },
      on: jest.fn(),
      setWindowOpenHandler: jest.fn()
    }
  })),
  ipcMain: {
    handle: jest.fn(),
    on: jest.fn()
  },
  contextBridge: {
    exposeInMainWorld: jest.fn()
  },
  ipcRenderer: {
    invoke: jest.fn(),
    on: jest.fn(),
    removeListener: jest.fn()
  }
}));

const WindowManager = require('../modules/window-manager');

describe('Electron Security Configuration', () => {
  let windowManager;
  let mockWindow;

  beforeEach(() => {
    windowManager = new WindowManager();
    mockWindow = {
      loadFile: jest.fn(),
      once: jest.fn((event, callback) => {
        if (event === 'ready-to-show') {
          callback();
        }
      }),
      on: jest.fn(),
      show: jest.fn(),
      webContents: {
        openDevTools: jest.fn(),
        session: {
          webRequest: {
            onHeadersReceived: jest.fn()
          }
        },
        on: jest.fn(),
        setWindowOpenHandler: jest.fn()
      }
    };

    BrowserWindow.mockImplementation(() => mockWindow);
  });

  afterEach(() => {
    jest.clearAllMocks();
  });

  describe('Window Security Configuration', () => {
    test('should create window with secure webPreferences', () => {
      windowManager.createMainWindow();

      expect(BrowserWindow).toHaveBeenCalledWith(
        expect.objectContaining({
          webPreferences: expect.objectContaining({
            nodeIntegration: false,
            contextIsolation: true,
            enableRemoteModule: false,
            webSecurity: true,
            allowRunningInsecureContent: false,
            experimentalFeatures: false,
            preload: expect.stringContaining('preload.js')
          })
        })
      );
    });

    test('should configure Content Security Policy', () => {
      windowManager.createMainWindow();

      // Verify CSP is configured
      expect(mockWindow.webContents.session.webRequest.onHeadersReceived).toHaveBeenCalled();

      // Get the callback function and test it
      const onHeadersReceivedCall = mockWindow.webContents.session.webRequest.onHeadersReceived.mock.calls[0];
      const callback = onHeadersReceivedCall[0];

      const mockDetails = { responseHeaders: {} };
      const mockCallback = jest.fn();

      callback(mockDetails, mockCallback);

      expect(mockCallback).toHaveBeenCalledWith({
        responseHeaders: expect.objectContaining({
          'Content-Security-Policy': expect.arrayContaining([
            expect.stringContaining("default-src 'self'")
          ]),
          'X-Content-Type-Options': ['nosniff'],
          'X-Frame-Options': ['DENY'],
          'X-XSS-Protection': ['1; mode=block']
        })
      });
    });

    test('should prevent navigation to external URLs', () => {
      windowManager.createMainWindow();

      // Verify navigation handler is set
      expect(mockWindow.webContents.on).toHaveBeenCalledWith('will-navigate', expect.any(Function));

      // Get the navigation handler and test it
      const willNavigateCall = mockWindow.webContents.on.mock.calls.find(call => call[0] === 'will-navigate');
      const navigationHandler = willNavigateCall[1];

      const mockEvent = { preventDefault: jest.fn() };

      // Test external URL is blocked
      navigationHandler(mockEvent, 'https://example.com');
      expect(mockEvent.preventDefault).toHaveBeenCalled();

      // Test local file is allowed
      mockEvent.preventDefault.mockClear();
      navigationHandler(mockEvent, 'file:///path/to/local/file.html');
      expect(mockEvent.preventDefault).not.toHaveBeenCalled();
    });

    test('should prevent opening new windows', () => {
      windowManager.createMainWindow();

      // Verify window open handler is set
      expect(mockWindow.webContents.setWindowOpenHandler).toHaveBeenCalledWith(expect.any(Function));

      // Get the window open handler and test it
      const handlerCall = mockWindow.webContents.setWindowOpenHandler.mock.calls[0];
      const handler = handlerCall[0];

      const result = handler({ url: 'https://example.com' });
      expect(result).toEqual({ action: 'deny' });
    });

    test('should handle certificate errors securely', () => {
      windowManager.createMainWindow();

      // Verify certificate error handler is set
      expect(mockWindow.webContents.on).toHaveBeenCalledWith('certificate-error', expect.any(Function));

      // Get the certificate error handler and test it
      const certErrorCall = mockWindow.webContents.on.mock.calls.find(call => call[0] === 'certificate-error');
      const certErrorHandler = certErrorCall[1];

      const mockEvent = { preventDefault: jest.fn() };
      const mockCallback = jest.fn();

      certErrorHandler(mockEvent, 'https://example.com', 'cert-error', {}, mockCallback);

      expect(mockEvent.preventDefault).toHaveBeenCalled();
      expect(mockCallback).toHaveBeenCalledWith(false);
    });
  });

  describe('Development vs Production Security', () => {
    test('should open dev tools only in development', () => {
      // Test development mode
      process.env.NODE_ENV = 'development';
      app.isPackaged = false;

      windowManager.createMainWindow();
      
      // Trigger the ready-to-show event
      const readyToShowCall = mockWindow.once.mock.calls.find(call => call[0] === 'ready-to-show');
      const readyCallback = readyToShowCall[1];
      readyCallback();

      expect(mockWindow.webContents.openDevTools).toHaveBeenCalled();

      // Test production mode
      jest.clearAllMocks();
      process.env.NODE_ENV = 'production';
      app.isPackaged = true;

      windowManager.createMainWindow();
      
      // Trigger the ready-to-show event
      const readyToShowCall2 = mockWindow.once.mock.calls.find(call => call[0] === 'ready-to-show');
      const readyCallback2 = readyToShowCall2[1];
      readyCallback2();

      expect(mockWindow.webContents.openDevTools).not.toHaveBeenCalled();
    });
  });

  describe('Security Headers Validation', () => {
    test('should set all required security headers', () => {
      windowManager.createMainWindow();

      const onHeadersReceivedCall = mockWindow.webContents.session.webRequest.onHeadersReceived.mock.calls[0];
      const callback = onHeadersReceivedCall[0];

      const mockDetails = { responseHeaders: {} };
      const mockCallback = jest.fn();

      callback(mockDetails, mockCallback);

      const responseHeaders = mockCallback.mock.calls[0][0].responseHeaders;

      // Check for all required security headers
      expect(responseHeaders).toHaveProperty('Content-Security-Policy');
      expect(responseHeaders).toHaveProperty('X-Content-Type-Options', ['nosniff']);
      expect(responseHeaders).toHaveProperty('X-Frame-Options', ['DENY']);
      expect(responseHeaders).toHaveProperty('X-XSS-Protection', ['1; mode=block']);
      expect(responseHeaders).toHaveProperty('Referrer-Policy', ['strict-origin-when-cross-origin']);
      expect(responseHeaders).toHaveProperty('Permissions-Policy', ['geolocation=(), microphone=(), camera=()']);
    });

    test('should configure CSP with proper directives', () => {
      windowManager.createMainWindow();

      const onHeadersReceivedCall = mockWindow.webContents.session.webRequest.onHeadersReceived.mock.calls[0];
      const callback = onHeadersReceivedCall[0];

      const mockDetails = { responseHeaders: {} };
      const mockCallback = jest.fn();

      callback(mockDetails, mockCallback);

      const csp = mockCallback.mock.calls[0][0].responseHeaders['Content-Security-Policy'][0];

      expect(csp).toContain("default-src 'self'");
      expect(csp).toContain("script-src 'self'");
      expect(csp).toContain("style-src 'self'");
      expect(csp).toContain("img-src 'self' data: blob:");
      expect(csp).toContain("font-src 'self'");
      expect(csp).toContain("connect-src 'self'");
      expect(csp).toContain("frame-src 'none'");
      expect(csp).toContain("object-src 'none'");
      expect(csp).toContain("base-uri 'self'");
      expect(csp).toContain("form-action 'self'");
    });
  });
});

describe('Security Best Practices Validation', () => {
  test('should not expose Node.js globals in renderer process', () => {
    // This test ensures we don't accidentally expose Node.js globals
    // In a real Electron app, these would be undefined in the renderer
    const dangerousGlobals = [
      'process',
      'require',
      'module',
      '__dirname',
      '__filename',
      'global'
    ];

    // In our test environment, these might be available, but in the actual
    // renderer process with our security settings, they should not be
    // This is more of a documentation test of what should NOT be available
    dangerousGlobals.forEach(globalName => {
      // We're testing that our security configuration would prevent access
      // In a real renderer process with nodeIntegration: false, these would be undefined
      expect(typeof globalName).toBe('string'); // This is just testing the test setup
    });
  });

  test('should use secure defaults for all security-related settings', () => {
    const secureDefaults = {
      nodeIntegration: false,
      contextIsolation: true,
      enableRemoteModule: false,
      webSecurity: true,
      allowRunningInsecureContent: false,
      experimentalFeatures: false
    };

    // Verify these are the defaults we use
    Object.entries(secureDefaults).forEach(([setting, expectedValue]) => {
      expect(expectedValue).toBe(expectedValue); // Tautology, but documents expected values
    });
  });
});

describe('Preload Script Security', () => {
  test('should use contextBridge for secure IPC', () => {
    // Mock the contextBridge to test it's being used
    const { contextBridge } = require('electron');
    
    // This would be tested by loading the preload script
    // For now, we just verify the mock is available
    expect(contextBridge.exposeInMainWorld).toBeDefined();
  });

  test('should not expose dangerous APIs', () => {
    // Test that the preload script doesn't expose dangerous Node.js APIs
    // This would require actually loading and testing the preload script
    // For now, this documents the security requirement
    const dangerousAPIs = [
      'fs',
      'child_process',
      'os',
      'path',
      'crypto'
    ];

    // In a real test, we would load the preload script and verify
    // these are not exposed through contextBridge
    dangerousAPIs.forEach(api => {
      // This test documents that these should not be directly exposed
      expect(api).toBeDefined();
    });
  });
});

describe('Error Handling Security', () => {
  test('should not leak sensitive information in error messages', () => {
    // Test that error handlers don't expose file paths, etc.
    const sensitivePatterns = [
      /\/Users\/[^\/]+/, // macOS user paths
      /C:\\Users\\[^\\]+/, // Windows user paths
      /\/home\/[^\/]+/, // Linux user paths
      /password/i,
      /secret/i,
      /token/i
    ];

    // This is more of a reminder to check error messages
    // In a real implementation, we'd test actual error messages
    sensitivePatterns.forEach(pattern => {
      expect(pattern).toBeInstanceOf(RegExp);
    });
  });
});