const fs = require('fs');
const path = require('path');
const os = require('os');
const SettingsManager = require('../modules/settings-manager');

// Mock file system operations
jest.mock('fs');
jest.mock('path');
jest.mock('os');

describe('SettingsManager', () => {
    let settingsManager;
    const mockHomePath = '/mock/home';
    const mockSettingsPath = '/mock/home/.gaugeforge-settings.json';

    beforeEach(() => {
        jest.clearAllMocks();
        
        // Setup mocks
        os.homedir.mockReturnValue(mockHomePath);
        path.join.mockReturnValue(mockSettingsPath);
        
        settingsManager = new SettingsManager();
    });

    describe('constructor', () => {
        test('should initialize with correct settings path', () => {
            expect(os.homedir).toHaveBeenCalled();
            expect(path.join).toHaveBeenCalledWith(mockHomePath, '.gaugeforge-settings.json');
            expect(settingsManager.getSettingsPath()).toBe(mockSettingsPath);
        });
    });

    describe('loadSettings', () => {
        test('should load existing settings file successfully', () => {
            const mockSettings = { lastConfigPath: '/path/to/config.yaml' };
            
            fs.existsSync.mockReturnValue(true);
            fs.readFileSync.mockReturnValue(JSON.stringify(mockSettings));

            const result = settingsManager.loadSettings();

            expect(fs.existsSync).toHaveBeenCalledWith(mockSettingsPath);
            expect(fs.readFileSync).toHaveBeenCalledWith(mockSettingsPath, 'utf8');
            expect(result).toEqual(mockSettings);
        });

        test('should return default settings when file does not exist', () => {
            fs.existsSync.mockReturnValue(false);

            const result = settingsManager.loadSettings();

            expect(fs.existsSync).toHaveBeenCalledWith(mockSettingsPath);
            expect(fs.readFileSync).not.toHaveBeenCalled();
            expect(result).toEqual({ lastConfigPath: null });
        });

        test('should return default settings when file read fails', () => {
            fs.existsSync.mockReturnValue(true);
            fs.readFileSync.mockImplementation(() => {
                throw new Error('File read error');
            });

            const consoleSpy = jest.spyOn(console, 'warn').mockImplementation(() => {});

            const result = settingsManager.loadSettings();

            expect(result).toEqual({ lastConfigPath: null });
            expect(consoleSpy).toHaveBeenCalledWith('Failed to load settings:', 'File read error');
            
            consoleSpy.mockRestore();
        });

        test('should return default settings when JSON parse fails', () => {
            fs.existsSync.mockReturnValue(true);
            fs.readFileSync.mockReturnValue('invalid json');

            const consoleSpy = jest.spyOn(console, 'warn').mockImplementation(() => {});

            const result = settingsManager.loadSettings();

            expect(result).toEqual({ lastConfigPath: null });
            expect(consoleSpy).toHaveBeenCalledWith(
                'Failed to load settings:', 
                expect.stringContaining('Unexpected token')
            );
            
            consoleSpy.mockRestore();
        });
    });

    describe('saveSettings', () => {
        test('should save settings successfully', () => {
            const settings = { lastConfigPath: '/new/path/config.yaml' };
            
            fs.writeFileSync.mockImplementation(() => {});

            settingsManager.saveSettings(settings);

            expect(fs.writeFileSync).toHaveBeenCalledWith(
                mockSettingsPath,
                JSON.stringify(settings, null, 2),
                'utf8'
            );
        });

        test('should handle write errors gracefully', () => {
            const settings = { lastConfigPath: '/new/path/config.yaml' };
            
            fs.writeFileSync.mockImplementation(() => {
                throw new Error('Write permission denied');
            });

            const consoleSpy = jest.spyOn(console, 'warn').mockImplementation(() => {});

            // Should not throw
            expect(() => {
                settingsManager.saveSettings(settings);
            }).not.toThrow();

            expect(consoleSpy).toHaveBeenCalledWith('Failed to save settings:', 'Write permission denied');
            
            consoleSpy.mockRestore();
        });

        test('should format JSON with proper indentation', () => {
            const settings = { 
                lastConfigPath: '/test/path.yaml',
                theme: 'dark',
                autoSave: true
            };
            
            fs.writeFileSync.mockImplementation(() => {});

            settingsManager.saveSettings(settings);

            expect(fs.writeFileSync).toHaveBeenCalledWith(
                mockSettingsPath,
                JSON.stringify(settings, null, 2),
                'utf8'
            );
        });
    });

    describe('getSettingsPath', () => {
        test('should return the constructed settings path', () => {
            const result = settingsManager.getSettingsPath();
            expect(result).toBe(mockSettingsPath);
        });
    });

    describe('integration scenarios', () => {
        test('should handle complete load-modify-save cycle', () => {
            const initialSettings = { lastConfigPath: null };
            const updatedSettings = { lastConfigPath: '/updated/path.yaml' };

            // Mock loading existing settings
            fs.existsSync.mockReturnValue(true);
            fs.readFileSync.mockReturnValue(JSON.stringify(initialSettings));
            fs.writeFileSync.mockImplementation(() => {});

            // Load settings
            const loaded = settingsManager.loadSettings();
            expect(loaded).toEqual(initialSettings);

            // Modify and save
            loaded.lastConfigPath = '/updated/path.yaml';
            settingsManager.saveSettings(loaded);

            expect(fs.writeFileSync).toHaveBeenCalledWith(
                mockSettingsPath,
                JSON.stringify(updatedSettings, null, 2),
                'utf8'
            );
        });

        test('should handle first-time setup (no existing file)', () => {
            fs.existsSync.mockReturnValue(false);
            fs.writeFileSync.mockImplementation(() => {});

            // First load should return defaults
            const settings = settingsManager.loadSettings();
            expect(settings).toEqual({ lastConfigPath: null });

            // Save should work with defaults
            settingsManager.saveSettings(settings);
            expect(fs.writeFileSync).toHaveBeenCalled();
        });
    });
});