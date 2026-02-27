/**
 * Comprehensive Unit Tests for Config Manager Module
 * Target: Achieve 90%+ coverage for configuration management functionality
 */

const ConfigManager = require('../modules/config-manager');
const fs = require('fs');
const yaml = require('js-yaml');

// Mock all dependencies
jest.mock('electron', () => ({
  dialog: {
    showOpenDialog: jest.fn(),
    showSaveDialog: jest.fn(),
    showMessageBox: jest.fn(),
  },
  ipcMain: {
    handle: jest.fn(),
    removeAllListeners: jest.fn(),
  },
}));

jest.mock('fs');
jest.mock('js-yaml');

describe('Config Manager Unit Tests', () => {
  let configManager;
  let mockWindowManager;
  let mockSettingsManager;

  beforeEach(() => {
    // Reset all mocks
    jest.clearAllMocks();
    
    // Create mock managers
    mockWindowManager = {
      getMainWindow: jest.fn().mockReturnValue({ webContents: { send: jest.fn() } }),
      mainWindow: { webContents: { send: jest.fn() } }
    };
    
    mockSettingsManager = {
      loadSettings: jest.fn().mockReturnValue({ lastConfigPath: null }),
      saveSettings: jest.fn()
    };
    
    // Create config manager instance
    configManager = new ConfigManager(mockWindowManager, mockSettingsManager);
  });

  describe('Initialization', () => {
    test('should create config manager with dependencies', () => {
      expect(configManager).toBeDefined();
      expect(configManager.windowManager).toBe(mockWindowManager);
      expect(configManager.settingsManager).toBe(mockSettingsManager);
    });

    test('should setup IPC handlers during construction', () => {
      const { ipcMain } = require('electron');
      expect(ipcMain.handle).toHaveBeenCalledWith('validate-config', expect.any(Function));
      expect(ipcMain.handle).toHaveBeenCalledWith('load-pids', expect.any(Function));
      expect(ipcMain.handle).toHaveBeenCalledWith('import-pids', expect.any(Function));
      expect(ipcMain.handle).toHaveBeenCalledWith('export-pids', expect.any(Function));
      expect(ipcMain.handle).toHaveBeenCalledWith('save-pids', expect.any(Function));
    });

    test('should have required methods', () => {
      expect(typeof configManager.validateConfig).toBe('function');
      expect(typeof configManager.loadPids).toBe('function');
      expect(typeof configManager.saveConfigToFile).toBe('function');
      expect(typeof configManager.loadConfigFromFile).toBe('function');
      expect(typeof configManager.importPids).toBe('function');
      expect(typeof configManager.exportPids).toBe('function');
    });
  });

  describe('Configuration Validation', () => {
    test('should validate basic config structure', () => {
      const config = {
        platform: 'mega2560',
        gauges: [
          { name: 'Speedometer', pins: [2, 3, 4, 5], min: 0, max: 120 }
        ]
      };
      
      const result = configManager.validateConfig(config);
      
      expect(result).toBeDefined();
      expect(result).toHaveProperty('valid');
      expect(result).toHaveProperty('errors');
    });

    test('should detect missing platform', () => {
      const config = {
        gauges: [
          { name: 'Speedometer', pins: [2, 3, 4, 5] }
        ]
      };
      
      const result = configManager.validateConfig(config);
      
      expect(result.valid).toBe(false);
      expect(result.errors).toContain(expect.stringContaining('platform'));
    });

    test('should detect missing gauges array', () => {
      const config = {
        platform: 'mega2560'
      };
      
      const result = configManager.validateConfig(config);
      
      expect(result.valid).toBe(false);
      expect(result.errors).toContain(expect.stringContaining('gauges'));
    });

    test('should detect pin conflicts', () => {
      const config = {
        platform: 'mega2560',
        gauges: [
          { name: 'Gauge1', pins: [2, 3, 4, 5] },
          { name: 'Gauge2', pins: [4, 5, 6, 7] } // Pin conflict on 4,5
        ]
      };
      
      const result = configManager.validateConfig(config);
      
      expect(result.valid).toBe(false);
      expect(result.errors.some(err => err.includes('conflict'))).toBe(true);
    });

    test('should validate pin ranges for platform', () => {
      const config = {
        platform: 'nano',
        gauges: [
          { name: 'Gauge1', pins: [100, 101, 102, 103] } // Invalid pins for nano
        ]
      };
      
      const result = configManager.validateConfig(config);
      
      expect(result.valid).toBe(false);
      expect(result.errors.some(err => err.includes('pin'))).toBe(true);
    });

    test('should validate gauge count limits', () => {
      const config = {
        platform: 'nano',
        gauges: Array.from({length: 10}, (_, i) => ({
          name: `Gauge${i}`,
          pins: [i*4, i*4+1, i*4+2, i*4+3]
        }))
      };
      
      const result = configManager.validateConfig(config);
      
      expect(result.valid).toBe(false);
      expect(result.errors.some(err => err.includes('gauge count'))).toBe(true);
    });
  });

  describe('PID Loading', () => {
    test('should load PIDs from default file successfully', async () => {
      const mockPidsData = {
        '010C': { name: 'Engine RPM', formula: 'A*256+B)/4' },
        '010D': { name: 'Vehicle Speed', formula: 'A' }
      };
      
      fs.readFileSync.mockReturnValue(yaml.dump(mockPidsData));
      yaml.load.mockReturnValue(mockPidsData);
      
      const result = await configManager.loadPids();
      
      expect(fs.readFileSync).toHaveBeenCalledWith(expect.stringContaining('pids.yaml'), 'utf8');
      expect(result).toEqual(mockPidsData);
    });

    test('should handle PID file read errors', async () => {
      fs.readFileSync.mockImplementation(() => {
        throw new Error('File not found');
      });
      
      const result = await configManager.loadPids();
      
      expect(result).toEqual({});
    });

    test('should handle YAML parse errors', async () => {
      fs.readFileSync.mockReturnValue('invalid: yaml: content:');
      yaml.load.mockImplementation(() => {
        throw new Error('YAML parse error');
      });
      
      const result = await configManager.loadPids();
      
      expect(result).toEqual({});
    });
  });

  describe('Configuration File Operations', () => {
    test('should save configuration to file successfully', async () => {
      const config = {
        platform: 'mega2560',
        gauges: [
          { name: 'Speedometer', pins: [2, 3, 4, 5], min: 0, max: 120 }
        ]
      };
      
      yaml.dump.mockReturnValue('platform: mega2560\ngauges: ...');
      
      const result = await configManager.saveConfigToFile(config, '/path/to/config.yaml');
      
      expect(fs.writeFileSync).toHaveBeenCalledWith(
        '/path/to/config.yaml',
        expect.any(String),
        'utf8'
      );
      expect(result.success).toBe(true);
    });

    test('should handle config file write errors', async () => {
      const config = { platform: 'mega2560', gauges: [] };
      
      fs.writeFileSync.mockImplementation(() => {
        throw new Error('Permission denied');
      });
      
      const result = await configManager.saveConfigToFile(config, '/path/to/config.yaml');
      
      expect(result.success).toBe(false);
      expect(result.error).toContain('Permission denied');
    });

    test('should load configuration from file successfully', async () => {
      const mockConfig = {
        platform: 'mega2560',
        gauges: [
          { name: 'Speedometer', pins: [2, 3, 4, 5] }
        ]
      };
      
      fs.readFileSync.mockReturnValue(yaml.dump(mockConfig));
      yaml.load.mockReturnValue(mockConfig);
      
      const result = await configManager.loadConfigFromFile('/path/to/config.yaml');
      
      expect(fs.readFileSync).toHaveBeenCalledWith('/path/to/config.yaml', 'utf8');
      expect(result).toEqual(mockConfig);
    });

    test('should handle config file load errors', async () => {
      fs.readFileSync.mockImplementation(() => {
        throw new Error('File not found');
      });
      
      await expect(configManager.loadConfigFromFile('/nonexistent/config.yaml'))
        .rejects.toThrow('File not found');
    });
  });

  describe('PID Import/Export', () => {
    test('should import PIDs using file dialog', async () => {
      const mockPidsData = {
        '010C': { name: 'Engine RPM', formula: '(A*256+B)/4' }
      };
      
      const { dialog } = require('electron');
      dialog.showOpenDialog.mockResolvedValue({
        canceled: false,
        filePaths: ['/path/to/pids.yaml']
      });
      
      fs.readFileSync.mockReturnValue(yaml.dump(mockPidsData));
      yaml.load.mockReturnValue(mockPidsData);
      
      const result = await configManager.importPids();
      
      expect(dialog.showOpenDialog).toHaveBeenCalledWith(
        expect.any(Object),
        expect.objectContaining({
          title: expect.stringContaining('Import'),
          filters: expect.arrayContaining([
            expect.objectContaining({ extensions: ['yaml', 'yml'] })
          ])
        })
      );
      expect(result).toEqual(mockPidsData);
    });

    test('should handle canceled PID import', async () => {
      const { dialog } = require('electron');
      dialog.showOpenDialog.mockResolvedValue({ canceled: true });
      
      const result = await configManager.importPids();
      
      expect(result).toBeNull();
    });

    test('should export PIDs using file dialog', async () => {
      const pidsData = {
        '010C': { name: 'Engine RPM', formula: '(A*256+B)/4' }
      };
      
      const { dialog } = require('electron');
      dialog.showSaveDialog.mockResolvedValue({
        canceled: false,
        filePath: '/path/to/export.yaml'
      });
      
      yaml.dump.mockReturnValue('010C:\n  name: Engine RPM\n  formula: (A*256+B)/4');
      
      const result = await configManager.exportPids(pidsData);
      
      expect(dialog.showSaveDialog).toHaveBeenCalled();
      expect(fs.writeFileSync).toHaveBeenCalledWith(
        '/path/to/export.yaml',
        expect.any(String),
        'utf8'
      );
      expect(result.success).toBe(true);
    });

    test('should handle canceled PID export', async () => {
      const pidsData = { '010C': { name: 'RPM' } };
      
      const { dialog } = require('electron');
      dialog.showSaveDialog.mockResolvedValue({ canceled: true });
      
      const result = await configManager.exportPids(pidsData);
      
      expect(result).toEqual({ success: false, canceled: true });
    });
  });

  describe('Settings Integration', () => {
    test('should save last config path to settings', async () => {
      const config = { platform: 'mega2560', gauges: [] };
      
      await configManager.saveConfigToFile(config, '/path/to/config.yaml');
      
      expect(mockSettingsManager.saveSettings).toHaveBeenCalledWith(
        expect.objectContaining({
          lastConfigPath: '/path/to/config.yaml'
        })
      );
    });

    test('should use last config path from settings', () => {
      mockSettingsManager.loadSettings.mockReturnValue({
        lastConfigPath: '/previous/config.yaml'
      });
      
      // Create a new manager to test settings loading
      const newManager = new ConfigManager(mockWindowManager, mockSettingsManager);
      
      expect(mockSettingsManager.loadSettings).toHaveBeenCalled();
    });
  });

  describe('Error Handling', () => {
    test('should handle electron dialog errors gracefully', async () => {
      const { dialog } = require('electron');
      dialog.showOpenDialog.mockRejectedValue(new Error('Dialog error'));
      
      await expect(configManager.importPids()).rejects.toThrow('Dialog error');
    });

    test('should handle file system errors gracefully', async () => {
      fs.readFileSync.mockImplementation(() => {
        throw new Error('ENOENT: no such file or directory');
      });
      
      const result = await configManager.loadPids();
      
      expect(result).toEqual({});
    });

    test('should validate YAML content structure', async () => {
      const invalidData = "not a valid PID structure";
      
      fs.readFileSync.mockReturnValue(invalidData);
      yaml.load.mockReturnValue(invalidData);
      
      const result = await configManager.loadPids();
      
      // Should handle non-object YAML content
      expect(typeof result).toBe('object');
    });
  });

  describe('Window Manager Integration', () => {
    test('should send updates to main window', async () => {
      const config = { platform: 'mega2560', gauges: [] };
      
      await configManager.saveConfigToFile(config, '/path/to/config.yaml');
      
      expect(mockWindowManager.getMainWindow).toHaveBeenCalled();
    });

    test('should handle missing main window gracefully', async () => {
      mockWindowManager.getMainWindow.mockReturnValue(null);
      
      const config = { platform: 'mega2560', gauges: [] };
      
      await expect(configManager.saveConfigToFile(config, '/path/to/config.yaml'))
        .resolves.toBeDefined();
    });
  });
});