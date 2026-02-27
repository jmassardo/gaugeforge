/**
 * Comprehensive Settings Manager Tests
 * Achieving 100% line, branch, and function coverage
 * Tests the actual SettingsManager implementation
 */

const path = require('path');
const os = require('os');

// Mock dependencies first
jest.mock('fs', () => ({
  existsSync: jest.fn(),
  readFileSync: jest.fn(),
  writeFileSync: jest.fn(),
}));

const SettingsManager = require('../modules/settings-manager');

describe('SettingsManager - Complete Coverage Suite', () => {
  let settingsManager;
  let mockFs;

  beforeEach(() => {
    // Clear all mocks
    jest.clearAllMocks();
    
    // Setup fs mocks
    mockFs = require('fs');
    mockFs.existsSync.mockReturnValue(false);
    mockFs.readFileSync.mockReturnValue('{}');
    mockFs.writeFileSync.mockImplementation(() => {});

    // Create fresh instance
    settingsManager = new SettingsManager();
  });

  afterEach(() => {
    jest.clearAllMocks();
  });

  describe('Constructor and Initialization', () => {
    test('should initialize with correct settings path', () => {
      expect(settingsManager).toBeInstanceOf(SettingsManager);
      expect(settingsManager.settingsPath).toBe(
        path.join(os.homedir(), '.gaugeforge-settings.json')
      );
    });

    test('should return settings path via getter', () => {
      const settingsPath = settingsManager.getSettingsPath();
      expect(settingsPath).toBe(path.join(os.homedir(), '.gaugeforge-settings.json'));
      expect(settingsPath).toBe(settingsManager.settingsPath);
    });
  });

  describe('Loading Settings - Complete Coverage', () => {
    test('should load existing settings from disk', () => {
      const mockSettings = { 
        lastConfigPath: '/path/to/config.yaml',
        theme: 'dark',
        autoSave: true 
      };
      
      // Mock file exists and has valid content
      mockFs.existsSync.mockReturnValue(true);
      mockFs.readFileSync.mockReturnValue(JSON.stringify(mockSettings));
      
      const loadedSettings = settingsManager.loadSettings();
      
      expect(mockFs.existsSync).toHaveBeenCalledWith(settingsManager.settingsPath);
      expect(mockFs.readFileSync).toHaveBeenCalledWith(settingsManager.settingsPath, 'utf8');
      expect(loadedSettings).toEqual(mockSettings);
    });

    test('should return defaults when settings file does not exist', () => {
      // Mock file doesn't exist
      mockFs.existsSync.mockReturnValue(false);
      
      const loadedSettings = settingsManager.loadSettings();
      
      expect(mockFs.existsSync).toHaveBeenCalledWith(settingsManager.settingsPath);
      expect(mockFs.readFileSync).not.toHaveBeenCalled();
      expect(loadedSettings).toEqual({ lastConfigPath: null });
    });

    test('should handle corrupted settings file gracefully', () => {
      // Mock file exists but contains invalid JSON
      mockFs.existsSync.mockReturnValue(true);
      mockFs.readFileSync.mockReturnValue('{ invalid json }');
      
      // Mock console.warn to verify error handling
      const consoleSpy = jest.spyOn(console, 'warn').mockImplementation(() => {});
      
      const loadedSettings = settingsManager.loadSettings();
      
      expect(mockFs.existsSync).toHaveBeenCalled();
      expect(mockFs.readFileSync).toHaveBeenCalled();
      expect(consoleSpy).toHaveBeenCalledWith(
        'Failed to load settings:', 
        expect.any(String)
      );
      expect(loadedSettings).toEqual({ lastConfigPath: null });
      
      consoleSpy.mockRestore();
    });

    test('should handle file read errors gracefully', () => {
      // Mock file exists but read throws error
      mockFs.existsSync.mockReturnValue(true);
      mockFs.readFileSync.mockImplementation(() => {
        throw new Error('File read error');
      });
      
      const consoleSpy = jest.spyOn(console, 'warn').mockImplementation(() => {});
      
      const loadedSettings = settingsManager.loadSettings();
      
      expect(consoleSpy).toHaveBeenCalledWith(
        'Failed to load settings:', 
        'File read error'
      );
      expect(loadedSettings).toEqual({ lastConfigPath: null });
      
      consoleSpy.mockRestore();
    });

    test('should handle existsSync throwing error', () => {
      // Mock existsSync throws error
      mockFs.existsSync.mockImplementation(() => {
        throw new Error('Permission denied');
      });
      
      const consoleSpy = jest.spyOn(console, 'warn').mockImplementation(() => {});
      
      const loadedSettings = settingsManager.loadSettings();
      
      expect(consoleSpy).toHaveBeenCalledWith(
        'Failed to load settings:', 
        'Permission denied'
      );
      expect(loadedSettings).toEqual({ lastConfigPath: null });
      
      consoleSpy.mockRestore();
    });

    test('should handle empty settings file', () => {
      mockFs.existsSync.mockReturnValue(true);
      mockFs.readFileSync.mockReturnValue('');
      
      const consoleSpy = jest.spyOn(console, 'warn').mockImplementation(() => {});
      
      const loadedSettings = settingsManager.loadSettings();
      
      expect(consoleSpy).toHaveBeenCalled();
      expect(loadedSettings).toEqual({ lastConfigPath: null });
      
      consoleSpy.mockRestore();
    });

    test('should handle null/undefined JSON content', () => {
      mockFs.existsSync.mockReturnValue(true);
      mockFs.readFileSync.mockReturnValue('null');
      
      const loadedSettings = settingsManager.loadSettings();
      
      // JSON.parse('null') returns null, should handle gracefully
      expect(loadedSettings).toBeNull();
    });

    test('should handle large settings file', () => {
      const largeSettings = {};
      for (let i = 0; i < 1000; i++) {
        largeSettings[`setting${i}`] = `value${i}`;
      }
      
      mockFs.existsSync.mockReturnValue(true);
      mockFs.readFileSync.mockReturnValue(JSON.stringify(largeSettings));
      
      const loadedSettings = settingsManager.loadSettings();
      
      expect(loadedSettings).toEqual(largeSettings);
      expect(Object.keys(loadedSettings).length).toBe(1000);
    });
  });

  describe('Saving Settings - Complete Coverage', () => {
    test('should save settings to disk successfully', () => {
      const settingsToSave = {
        lastConfigPath: '/new/path/config.yaml',
        theme: 'light',
        recentFiles: ['/file1.yaml', '/file2.yaml']
      };
      
      settingsManager.saveSettings(settingsToSave);
      
      expect(mockFs.writeFileSync).toHaveBeenCalledWith(
        settingsManager.settingsPath,
        JSON.stringify(settingsToSave, null, 2),
        'utf8'
      );
    });

    test('should handle write errors gracefully', () => {
      const settingsToSave = { lastConfigPath: '/test/path' };
      
      // Mock writeFileSync to throw error
      mockFs.writeFileSync.mockImplementation(() => {
        throw new Error('Write permission denied');
      });
      
      const consoleSpy = jest.spyOn(console, 'warn').mockImplementation(() => {});
      
      // Should not throw
      expect(() => {
        settingsManager.saveSettings(settingsToSave);
      }).not.toThrow();
      
      expect(consoleSpy).toHaveBeenCalledWith(
        'Failed to save settings:', 
        'Write permission denied'
      );
      
      consoleSpy.mockRestore();
    });

    test('should handle saving null settings', () => {
      settingsManager.saveSettings(null);
      
      expect(mockFs.writeFileSync).toHaveBeenCalledWith(
        settingsManager.settingsPath,
        JSON.stringify(null, null, 2),
        'utf8'
      );
    });

    test('should handle saving undefined settings', () => {
      settingsManager.saveSettings(undefined);
      
      expect(mockFs.writeFileSync).toHaveBeenCalledWith(
        settingsManager.settingsPath,
        JSON.stringify(undefined, null, 2),
        'utf8'
      );
    });

    test('should handle saving empty object', () => {
      settingsManager.saveSettings({});
      
      expect(mockFs.writeFileSync).toHaveBeenCalledWith(
        settingsManager.settingsPath,
        JSON.stringify({}, null, 2),
        'utf8'
      );
    });

    test('should handle saving complex nested objects', () => {
      const complexSettings = {
        ui: {
          theme: 'dark',
          sidebar: {
            collapsed: true,
            width: 250,
            panels: ['files', 'search', 'git']
          }
        },
        editor: {
          fontSize: 14,
          fontFamily: 'Monaco',
          preferences: {
            autoSave: true,
            tabSize: 2,
            insertSpaces: true
          }
        },
        recentFiles: [
          { path: '/file1.yaml', lastOpened: '2023-01-01' },
          { path: '/file2.yaml', lastOpened: '2023-01-02' }
        ]
      };
      
      settingsManager.saveSettings(complexSettings);
      
      expect(mockFs.writeFileSync).toHaveBeenCalledWith(
        settingsManager.settingsPath,
        JSON.stringify(complexSettings, null, 2),
        'utf8'
      );
    });

    test('should handle disk full error scenario', () => {
      const settingsToSave = { test: true };
      
      mockFs.writeFileSync.mockImplementation(() => {
        const error = new Error('ENOSPC: no space left on device');
        error.code = 'ENOSPC';
        throw error;
      });
      
      const consoleSpy = jest.spyOn(console, 'warn').mockImplementation(() => {});
      
      settingsManager.saveSettings(settingsToSave);
      
      expect(consoleSpy).toHaveBeenCalledWith(
        'Failed to save settings:', 
        'ENOSPC: no space left on device'
      );
      
      consoleSpy.mockRestore();
    });
  });

  describe('Edge Cases and Error Conditions', () => {
    test('should handle circular reference in settings object', () => {
      const circularSettings = { test: true };
      circularSettings.self = circularSettings;
      
      // JSON.stringify should throw on circular reference
      const consoleSpy = jest.spyOn(console, 'warn').mockImplementation(() => {});
      
      settingsManager.saveSettings(circularSettings);
      
      expect(consoleSpy).toHaveBeenCalled();
      
      consoleSpy.mockRestore();
    });

    test('should handle settings with functions (which JSON.stringify ignores)', () => {
      const settingsWithFunctions = {
        normalKey: 'value',
        functionKey: function() { return 'test'; },
        arrowFunction: () => 'test',
        nested: {
          func: function() {}
        }
      };
      
      settingsManager.saveSettings(settingsWithFunctions);
      
      // Functions should be ignored by JSON.stringify
      expect(mockFs.writeFileSync).toHaveBeenCalledWith(
        settingsManager.settingsPath,
        expect.stringContaining('"normalKey": "value"'),
        'utf8'
      );
    });

    test('should handle settings with symbols (which JSON.stringify ignores)', () => {
      const symbolKey = Symbol('test');
      const settingsWithSymbols = {
        normalKey: 'value',
        [symbolKey]: 'symbolValue',
        symbolValue: Symbol('value')
      };
      
      settingsManager.saveSettings(settingsWithSymbols);
      
      // Symbols should be ignored by JSON.stringify
      expect(mockFs.writeFileSync).toHaveBeenCalledWith(
        settingsManager.settingsPath,
        expect.stringContaining('"normalKey": "value"'),
        'utf8'
      );
    });

    test('should handle settings with dates', () => {
      const settingsWithDates = {
        lastModified: new Date('2023-01-01T12:00:00Z'),
        created: new Date('2023-01-01T10:00:00Z')
      };
      
      settingsManager.saveSettings(settingsWithDates);
      
      expect(mockFs.writeFileSync).toHaveBeenCalledWith(
        settingsManager.settingsPath,
        expect.stringContaining('"lastModified": "2023-01-01T12:00:00.000Z"'),
        'utf8'
      );
    });
  });

  describe('Path Handling', () => {
    test('should handle different home directory paths', () => {
      // Mock different OS home directories
      jest.spyOn(os, 'homedir').mockReturnValue('/different/home/path');
      
      const differentSettingsManager = new SettingsManager();
      
      expect(differentSettingsManager.settingsPath).toBe(
        '/different/home/path/.gaugeforge-settings.json'
      );
      
      os.homedir.mockRestore();
    });

    test('should handle home directory with spaces', () => {
      jest.spyOn(os, 'homedir').mockReturnValue('/home/user with spaces');
      
      const settingsManagerWithSpaces = new SettingsManager();
      
      expect(settingsManagerWithSpaces.settingsPath).toBe(
        '/home/user with spaces/.gaugeforge-settings.json'
      );
      
      os.homedir.mockRestore();
    });

    test('should handle Windows-style paths', () => {
      jest.spyOn(os, 'homedir').mockReturnValue('C:\\Users\\TestUser');
      
      const windowsSettingsManager = new SettingsManager();
      
      expect(windowsSettingsManager.settingsPath).toBe(
        path.join('C:\\Users\\TestUser', '.gaugeforge-settings.json')
      );
      
      os.homedir.mockRestore();
    });
  });

  describe('Integration and Performance', () => {
    test('should handle rapid successive save calls', () => {
      const settings1 = { test: 1 };
      const settings2 = { test: 2 };
      const settings3 = { test: 3 };
      
      settingsManager.saveSettings(settings1);
      settingsManager.saveSettings(settings2);
      settingsManager.saveSettings(settings3);
      
      expect(mockFs.writeFileSync).toHaveBeenCalledTimes(3);
      expect(mockFs.writeFileSync).toHaveBeenLastCalledWith(
        settingsManager.settingsPath,
        JSON.stringify(settings3, null, 2),
        'utf8'
      );
    });

    test('should handle large settings objects efficiently', () => {
      const largeSettings = {};
      for (let i = 0; i < 10000; i++) {
        largeSettings[`key${i}`] = `value${i}`;
      }
      
      const startTime = Date.now();
      settingsManager.saveSettings(largeSettings);
      const endTime = Date.now();
      
      // Should complete reasonably quickly
      expect(endTime - startTime).toBeLessThan(5000); // 5 seconds
      expect(mockFs.writeFileSync).toHaveBeenCalledWith(
        settingsManager.settingsPath,
        expect.any(String),
        'utf8'
      );
    });

    test('should work with load/save cycle', () => {
      const originalSettings = {
        lastConfigPath: '/test/config.yaml',
        theme: 'dark',
        version: '1.0.0'
      };
      
      // Save settings
      settingsManager.saveSettings(originalSettings);
      
      // Mock file system to return what we saved
      mockFs.existsSync.mockReturnValue(true);
      mockFs.readFileSync.mockReturnValue(JSON.stringify(originalSettings));
      
      // Load settings
      const loadedSettings = settingsManager.loadSettings();
      
      expect(loadedSettings).toEqual(originalSettings);
    });
  });
});