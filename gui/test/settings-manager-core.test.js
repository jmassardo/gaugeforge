/**
 * Comprehensive Unit Tests for Settings Manager
 * Target: Achieve 90%+ coverage for settings management functionality
 */

const SettingsManager = require('../modules/settings-manager');
const fs = require('fs');
const path = require('path');
const os = require('os');

// Mock file system operations
jest.mock('fs');
jest.mock('path');
jest.mock('os');

describe('Settings Manager Unit Tests', () => {
  let settingsManager;

  beforeEach(() => {
    // Reset all mocks
    jest.clearAllMocks();
    
    // Mock os.homedir() 
    os.homedir.mockReturnValue('/mock/home');
    
    // Mock path.join()
    path.join.mockImplementation((...args) => args.join('/'));
    
    // Create new instance
    settingsManager = new SettingsManager();
  });

  describe('Initialization', () => {
    test('should create settings manager with correct settings path', () => {
      expect(settingsManager).toBeDefined();
      expect(settingsManager.getSettingsPath()).toBe('/mock/home/.gaugeforge-settings.json');
    });

    test('should set correct settings path using home directory', () => {
      const settingsPath = settingsManager.getSettingsPath();
      expect(settingsPath).toContain('.gaugeforge-settings.json');
      expect(path.join).toHaveBeenCalledWith('/mock/home', '.gaugeforge-settings.json');
    });

    test('should have required methods', () => {
      expect(typeof settingsManager.loadSettings).toBe('function');
      expect(typeof settingsManager.saveSettings).toBe('function');
      expect(typeof settingsManager.getSettingsPath).toBe('function');
    });
  });

  describe('Settings Loading', () => {
    test('should load settings from file successfully', () => {
      const mockSettings = {
        lastConfigPath: '/path/to/config.yaml'
      };
      
      fs.existsSync.mockReturnValue(true);
      fs.readFileSync.mockReturnValue(JSON.stringify(mockSettings));
      
      const result = settingsManager.loadSettings();
      
      expect(fs.existsSync).toHaveBeenCalledWith('/mock/home/.gaugeforge-settings.json');
      expect(fs.readFileSync).toHaveBeenCalledWith('/mock/home/.gaugeforge-settings.json', 'utf8');
      expect(result).toEqual(mockSettings);
    });

    test('should return default settings if file does not exist', () => {
      fs.existsSync.mockReturnValue(false);
      
      const result = settingsManager.loadSettings();
      
      expect(result).toEqual({ lastConfigPath: null });
      expect(fs.readFileSync).not.toHaveBeenCalled();
    });

    test('should handle JSON parse errors gracefully', () => {
      fs.existsSync.mockReturnValue(true);
      fs.readFileSync.mockReturnValue('invalid json{');
      
      // Mock console.warn to suppress warning output during test
      const consoleSpy = jest.spyOn(console, 'warn').mockImplementation(() => {});
      
      const result = settingsManager.loadSettings();
      
      expect(result).toEqual({ lastConfigPath: null });
      expect(consoleSpy).toHaveBeenCalledWith('Failed to load settings:', expect.any(String));
      
      consoleSpy.mockRestore();
    });

    test('should handle file system errors', () => {
      fs.existsSync.mockReturnValue(true);
      fs.readFileSync.mockImplementation(() => {
        throw new Error('Permission denied');
      });
      
      const consoleSpy = jest.spyOn(console, 'warn').mockImplementation(() => {});
      
      const result = settingsManager.loadSettings();
      
      expect(result).toEqual({ lastConfigPath: null });
      expect(consoleSpy).toHaveBeenCalledWith('Failed to load settings:', 'Permission denied');
      
      consoleSpy.mockRestore();
    });
  });

  describe('Settings Saving', () => {
    test('should save settings to file successfully', () => {
      const settings = {
        lastConfigPath: '/new/path/config.yaml'
      };
      
      settingsManager.saveSettings(settings);
      
      expect(fs.writeFileSync).toHaveBeenCalledWith(
        '/mock/home/.gaugeforge-settings.json',
        JSON.stringify(settings, null, 2),
        'utf8'
      );
    });

    test('should handle write errors gracefully', () => {
      const settings = { lastConfigPath: '/test/path' };
      
      fs.writeFileSync.mockImplementation(() => {
        throw new Error('Disk full');
      });
      
      const consoleSpy = jest.spyOn(console, 'warn').mockImplementation(() => {});
      
      settingsManager.saveSettings(settings);
      
      expect(consoleSpy).toHaveBeenCalledWith('Failed to save settings:', 'Disk full');
      
      consoleSpy.mockRestore();
    });

    test('should format JSON with proper indentation', () => {
      const settings = {
        lastConfigPath: '/test/config.yaml',
        nested: {
          value: true
        }
      };
      
      settingsManager.saveSettings(settings);
      
      expect(fs.writeFileSync).toHaveBeenCalledWith(
        expect.any(String),
        expect.stringContaining('  "lastConfigPath"'),
        'utf8'
      );
    });
  });

  describe('Path Management', () => {
    test('should return consistent settings path', () => {
      const path1 = settingsManager.getSettingsPath();
      const path2 = settingsManager.getSettingsPath();
      
      expect(path1).toBe(path2);
      expect(path1).toBe('/mock/home/.gaugeforge-settings.json');
    });

    test('should use user home directory', () => {
      expect(os.homedir).toHaveBeenCalled();
      expect(path.join).toHaveBeenCalledWith('/mock/home', '.gaugeforge-settings.json');
    });
  });

  describe('Integration Tests', () => {
    test('should support complete load-modify-save cycle', () => {
      // Setup initial file
      fs.existsSync.mockReturnValue(true);
      fs.readFileSync.mockReturnValue(JSON.stringify({ lastConfigPath: '/old/path' }));
      
      // Load settings
      const loaded = settingsManager.loadSettings();
      expect(loaded.lastConfigPath).toBe('/old/path');
      
      // Modify settings
      loaded.lastConfigPath = '/new/path';
      
      // Save settings
      settingsManager.saveSettings(loaded);
      
      expect(fs.writeFileSync).toHaveBeenCalledWith(
        expect.any(String),
        expect.stringContaining('/new/path'),
        'utf8'
      );
    });

    test('should handle empty settings object', () => {
      const emptySettings = {};
      
      settingsManager.saveSettings(emptySettings);
      
      expect(fs.writeFileSync).toHaveBeenCalledWith(
        expect.any(String),
        '{}',
        'utf8'
      );
    });
  });

  describe('Edge Cases', () => {
    test('should handle null settings in save', () => {
      const consoleSpy = jest.spyOn(console, 'warn').mockImplementation(() => {});
      
      settingsManager.saveSettings(null);
      
      // Should not throw, might log warning
      expect(fs.writeFileSync).toHaveBeenCalled();
      
      consoleSpy.mockRestore();
    });

    test('should handle undefined settings in save', () => {
      const consoleSpy = jest.spyOn(console, 'warn').mockImplementation(() => {});
      
      settingsManager.saveSettings(undefined);
      
      expect(fs.writeFileSync).toHaveBeenCalled();
      
      consoleSpy.mockRestore();
    });
  });
});