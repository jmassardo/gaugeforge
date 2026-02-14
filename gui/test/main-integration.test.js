// Integration tests for main.js - testing real module interactions
const path = require('path');
const fs = require('fs');

// Mock Electron before importing main modules
jest.mock('electron', () => require('./__mocks__/electron'));

// Mock filesystem operations
jest.mock('fs');
jest.mock('path');
jest.mock('os');

// Import after mocking
const SettingsManager = require('../modules/settings-manager');

describe('Main Application Integration', () => {
    beforeEach(() => {
        jest.clearAllMocks();
        
        // Setup common mocks
        require('os').homedir.mockReturnValue('/mock/home');
        require('path').join.mockImplementation((...args) => args.join('/'));
        fs.existsSync.mockReturnValue(false);
        fs.readFileSync.mockReturnValue('{}');
        fs.writeFileSync.mockImplementation(() => {});
    });

    describe('Settings Manager Integration', () => {
        test('should create settings manager instance', () => {
            const settingsManager = new SettingsManager();
            expect(settingsManager).toBeInstanceOf(SettingsManager);
            expect(settingsManager.getSettingsPath()).toBeDefined();
        });

        test('should load and save settings in integration scenario', () => {
            const settingsManager = new SettingsManager();
            
            // Mock existing settings file
            fs.existsSync.mockReturnValue(true);
            fs.readFileSync.mockReturnValue('{"lastConfigPath": "/old/path.yaml"}');
            
            // Load settings
            const settings = settingsManager.loadSettings();
            expect(settings.lastConfigPath).toBe('/old/path.yaml');
            
            // Update and save
            settings.lastConfigPath = '/new/path.yaml';
            settingsManager.saveSettings(settings);
            
            // Verify save was called with correct data
            expect(fs.writeFileSync).toHaveBeenCalledWith(
                expect.any(String),
                JSON.stringify(settings, null, 2),
                'utf8'
            );
        });
    });

    describe('Module Loading', () => {
        test('should be able to load core modules without errors', () => {
            expect(() => {
                require('../modules/settings-manager');
            }).not.toThrow();

            expect(() => {
                require('../formula-engine');
            }).not.toThrow();
        });
    });

    describe('Error Handling', () => {
        test('should handle missing dependencies gracefully', () => {
            // Test that modules can be instantiated even with limited mocking
            expect(() => {
                new SettingsManager();
            }).not.toThrow();
        });
    });
});