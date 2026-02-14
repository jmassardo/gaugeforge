/**
 * Component Integration Test Suite
 * Tests interactions between core application components
 */

// Mock Electron with inline mock to avoid circular dependencies
jest.mock('electron', () => ({
    app: {
        whenReady: jest.fn().mockResolvedValue(),
        on: jest.fn(),
        quit: jest.fn(),
        getPath: jest.fn().mockReturnValue('/mock/path')
    },
    BrowserWindow: jest.fn(() => ({
        loadFile: jest.fn(),
        on: jest.fn(),
        webContents: {
            send: jest.fn(),
            on: jest.fn()
        },
        show: jest.fn(),
        close: jest.fn(),
        isDestroyed: jest.fn().mockReturnValue(false)
    })),
    ipcMain: {
        handle: jest.fn(),
        on: jest.fn()
    },
    dialog: {
        showOpenDialog: jest.fn().mockResolvedValue({ canceled: false, filePaths: ['/test.yaml'] }),
        showSaveDialog: jest.fn().mockResolvedValue({ canceled: false, filePath: '/test.yaml' })
    },
    Menu: {
        setApplicationMenu: jest.fn(),
        buildFromTemplate: jest.fn().mockReturnValue({ popup: jest.fn() })
    }
}));

// Mock file system operations
jest.mock('fs');
jest.mock('path');
jest.mock('os');

const fs = require('fs');
const path = require('path');
const os = require('os');

// Import components to test
const SettingsManager = require('../modules/settings-manager');
const ConfigManager = require('../modules/config-manager');
const WindowManager = require('../modules/window-manager');
const MenuManager = require('../modules/menu-manager');
const { PlatformManager } = require('../platform-manager');

describe('Component Integration Tests', () => {
    let settingsManager;
    let windowManager;
    let configManager;
    let menuManager;
    let platformManager;

    beforeEach(() => {
        jest.clearAllMocks();
        
        // Setup common filesystem mocks
        os.homedir.mockReturnValue('/mock/home');
        path.join.mockImplementation((...args) => args.join('/'));
        path.dirname.mockImplementation(p => p.split('/').slice(0, -1).join('/'));
        path.basename.mockImplementation(p => p.split('/').pop());
        path.extname.mockImplementation(p => {
            const parts = p.split('.');
            return parts.length > 1 ? '.' + parts.pop() : '';
        });
        fs.existsSync.mockReturnValue(false);
        fs.readFileSync.mockReturnValue('{}');
        fs.writeFileSync.mockImplementation(() => {});
        fs.mkdirSync.mockImplementation(() => {});
        
        // Initialize components in dependency order
        settingsManager = new SettingsManager();
        windowManager = new WindowManager();
        configManager = new ConfigManager(windowManager, settingsManager);
        menuManager = new MenuManager(windowManager, configManager, settingsManager);
        platformManager = new PlatformManager();
    });

    describe('Manager Dependency Integration', () => {
        test('should initialize all managers without errors', () => {
            expect(settingsManager).toBeInstanceOf(SettingsManager);
            expect(windowManager).toBeInstanceOf(WindowManager);
            expect(configManager).toBeInstanceOf(ConfigManager);
            expect(menuManager).toBeInstanceOf(MenuManager);
            expect(platformManager).toBeInstanceOf(PlatformManager);
        });

        test('should have proper dependency injection', () => {
            // ConfigManager should have references to its dependencies
            expect(configManager.windowManager).toBe(windowManager);
            expect(configManager.settingsManager).toBe(settingsManager);
            
            // MenuManager should have references to its dependencies
            expect(menuManager.windowManager).toBe(windowManager);
            expect(menuManager.configManager).toBe(configManager);
            expect(menuManager.settingsManager).toBe(settingsManager);
        });

        test('should handle circular dependency prevention', () => {
            // This test ensures no circular dependencies cause stack overflow
            expect(() => {
                const cm1 = new ConfigManager(windowManager, settingsManager);
                const mm1 = new MenuManager(windowManager, cm1, settingsManager);
                // Attempting to create another ConfigManager should not cause issues
                const cm2 = new ConfigManager(windowManager, settingsManager);
            }).not.toThrow();
        });
    });

    describe('Settings and Config Integration', () => {
        test('should coordinate settings and configuration operations', async () => {
            // Mock a valid YAML configuration
            const mockConfig = {
                gauges: [{
                    name: 'RPM',
                    pin_a1: 4,
                    pin_a2: 5,
                    pin_b1: 6,
                    pin_b2: 7,
                    pid: '010C'
                }]
            };
            
            fs.readFileSync.mockReturnValueOnce(JSON.stringify({ lastConfigPath: '/test/config.yaml' }));
            fs.readFileSync.mockReturnValueOnce(`gauges:\n  - name: RPM\n    pin_a1: 4`);
            
            // Load settings through settings manager
            const settings = settingsManager.loadSettings();
            expect(settings.lastConfigPath).toBe('/test/config.yaml');
            
            // Validate configuration through config manager
            const validation = configManager.validateConfig(mockConfig);
            expect(validation.isValid).toBe(true);
            
            // Update settings with new config path
            settings.lastConfigPath = '/new/config.yaml';
            settingsManager.saveSettings(settings);
            
            expect(fs.writeFileSync).toHaveBeenCalled();
        });

        test('should handle configuration validation errors properly', () => {
            const invalidConfig = {
                gauges: [{
                    name: 'Invalid',
                    // Missing required pin assignments
                    pid: '010C'
                }]
            };
            
            const validation = configManager.validateConfig(invalidConfig);
            expect(validation.isValid).toBe(false);
            expect(validation.errors).toBeDefined();
            expect(validation.errors.length).toBeGreaterThan(0);
        });
    });

    describe('Window and Menu Integration', () => {
        test('should coordinate window and menu operations', () => {
            // Mock BrowserWindow creation
            const mockWindow = {
                webContents: {
                    send: jest.fn(),
                    on: jest.fn()
                },
                on: jest.fn(),
                show: jest.fn(),
                close: jest.fn(),
                isDestroyed: jest.fn().mockReturnValue(false)
            };
            
            require('electron').BrowserWindow.mockReturnValue(mockWindow);
            
            // Create main window through window manager
            const mainWindow = windowManager.createMainWindow();
            expect(mainWindow).toBeDefined();
            
            // Create menu through menu manager (should reference window manager)
            menuManager.createMenu();
            
            // Menu manager should be able to access window manager
            expect(menuManager.windowManager).toBe(windowManager);
            expect(windowManager.getMainWindow()).toBe(mainWindow);
        });

        test('should handle window events and menu updates', () => {
            const mockWindow = {
                webContents: {
                    send: jest.fn(),
                    on: jest.fn()
                },
                on: jest.fn(),
                show: jest.fn(),
                close: jest.fn(),
                isDestroyed: jest.fn().mockReturnValue(false)
            };
            
            require('electron').BrowserWindow.mockReturnValue(mockWindow);
            
            // Create window and menu
            const mainWindow = windowManager.createMainWindow();
            menuManager.createMenu();
            
            // Simulate window ready event
            const readyCallback = mockWindow.webContents.on.mock.calls
                .find(call => call[0] === 'did-finish-load');
            if (readyCallback) {
                readyCallback[1](); // Call the callback
            }
            
            // Menu should be created and window should be accessible
            expect(mockWindow.webContents.on).toHaveBeenCalledWith('did-finish-load', expect.any(Function));
        });
    });

    describe('Platform Manager Integration', () => {
        test('should provide platform information to other components', () => {
            const platformInfo = platformManager.getCurrentPlatform();
            expect(platformInfo).toBeDefined();
            expect(platformInfo.os).toBeDefined();
            expect(platformInfo.arch).toBeDefined();
        });

        test('should validate platform compatibility', () => {
            const isSupported = platformManager.isPlatformSupported();
            expect(typeof isSupported).toBe('boolean');
            
            const supportedPlatforms = platformManager.getSupportedPlatforms();
            expect(Array.isArray(supportedPlatforms)).toBe(true);
        });
    });

    describe('Error Propagation Integration', () => {
        test('should handle errors across component boundaries', () => {
            // Mock a filesystem error
            fs.readFileSync.mockImplementation(() => {
                throw new Error('File not found');
            });
            
            // Settings manager should handle the error gracefully
            expect(() => {
                settingsManager.loadSettings();
            }).not.toThrow();
            
            // Should return default settings instead
            const settings = settingsManager.loadSettings();
            expect(settings).toBeDefined();
            expect(typeof settings).toBe('object');
        });

        test('should validate configuration with proper error handling', () => {
            // Test with null/undefined config
            const nullValidation = configManager.validateConfig(null);
            expect(nullValidation.isValid).toBe(false);
            expect(nullValidation.errors).toBeDefined();
            
            const undefinedValidation = configManager.validateConfig(undefined);
            expect(undefinedValidation.isValid).toBe(false);
            expect(undefinedValidation.errors).toBeDefined();
        });
    });

    describe('State Consistency Integration', () => {
        test('should maintain consistent state across components', () => {
            const initialSettings = settingsManager.loadSettings();
            expect(initialSettings).toBeDefined();
            
            // Modify settings
            initialSettings.theme = 'dark';
            initialSettings.lastConfigPath = '/test/new-config.yaml';
            
            // Save settings
            settingsManager.saveSettings(initialSettings);
            
            // Verify state consistency by reloading
            fs.readFileSync.mockReturnValue(JSON.stringify(initialSettings));
            const reloadedSettings = settingsManager.loadSettings();
            
            expect(reloadedSettings.theme).toBe('dark');
            expect(reloadedSettings.lastConfigPath).toBe('/test/new-config.yaml');
        });

        test('should handle concurrent operations safely', () => {
            const config1 = { gauges: [{ name: 'Test1', pin_a1: 1, pin_a2: 2, pin_b1: 3, pin_b2: 4, pid: '010C' }] };
            const config2 = { gauges: [{ name: 'Test2', pin_a1: 5, pin_a2: 6, pin_b1: 7, pin_b2: 8, pid: '010D' }] };
            
            // Simulate concurrent validation operations
            const validation1 = configManager.validateConfig(config1);
            const validation2 = configManager.validateConfig(config2);
            
            expect(validation1.isValid).toBe(true);
            expect(validation2.isValid).toBe(true);
            
            // Neither operation should interfere with the other
            expect(validation1).not.toBe(validation2);
        });
    });

    describe('Resource Management Integration', () => {
        test('should properly initialize and cleanup resources', () => {
            // Test that all managers initialize without resource leaks
            const managers = [
                new SettingsManager(),
                new WindowManager(),
                new ConfigManager(windowManager, settingsManager),
                new MenuManager(windowManager, configManager, settingsManager)
            ];
            
            // All should be created successfully
            expect(managers).toHaveLength(4);
            managers.forEach(manager => {
                expect(manager).toBeDefined();
            });
            
            // Test cleanup (if implemented)
            managers.forEach(manager => {
                if (typeof manager.cleanup === 'function') {
                    expect(() => manager.cleanup()).not.toThrow();
                }
            });
        });

        test('should handle memory management across components', () => {
            const largeMockData = {
                gauges: Array(100).fill().map((_, i) => ({
                    name: `Gauge${i}`,
                    pin_a1: i * 4,
                    pin_a2: i * 4 + 1,
                    pin_b1: i * 4 + 2,
                    pin_b2: i * 4 + 3,
                    pid: `0${(100 + i).toString(16).toUpperCase()}`
                }))
            };
            
            // Should handle large configurations without issues
            expect(() => {
                const validation = configManager.validateConfig(largeMockData);
                expect(validation).toBeDefined();
            }).not.toThrow();
        });
    });
});

module.exports = {
    // Export test utilities for use in other integration tests
    createMockManagers: () => ({
        settingsManager: new SettingsManager(),
        windowManager: new WindowManager(),
        configManager: null, // Will be created with dependencies
        menuManager: null,    // Will be created with dependencies
        platformManager: new PlatformManager()
    }),
    
    setupMockEnvironment: () => {
        os.homedir.mockReturnValue('/mock/home');
        path.join.mockImplementation((...args) => args.join('/'));
        fs.existsSync.mockReturnValue(false);
        fs.readFileSync.mockReturnValue('{}');
        fs.writeFileSync.mockImplementation(() => {});
        fs.mkdirSync.mockImplementation(() => {});
    }
};