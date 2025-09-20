const fs = require('fs');
const path = require('path');
const os = require('os');

/**
 * Settings Manager - Handles application settings persistence
 */
class SettingsManager {
    constructor() {
        this.settingsPath = path.join(os.homedir(), '.gaugeforge-settings.json');
    }

    /**
     * Load application settings from disk
     * @returns {Object} Settings object with defaults if file doesn't exist
     */
    loadSettings() {
        try {
            if (fs.existsSync(this.settingsPath)) {
                return JSON.parse(fs.readFileSync(this.settingsPath, 'utf8'));
            }
        } catch (error) {
            console.warn('Failed to load settings:', error.message);
        }
        return { lastConfigPath: null };
    }

    /**
     * Save application settings to disk
     * @param {Object} settings - Settings object to save
     */
    saveSettings(settings) {
        try {
            fs.writeFileSync(this.settingsPath, JSON.stringify(settings, null, 2), 'utf8');
        } catch (error) {
            console.warn('Failed to save settings:', error.message);
        }
    }

    /**
     * Get the settings file path
     * @returns {string} Path to settings file
     */
    getSettingsPath() {
        return this.settingsPath;
    }
}

module.exports = SettingsManager;