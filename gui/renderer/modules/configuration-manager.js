/**
 * Configuration Manager - Handles configuration state and validation
 * Extracted from massive script.js file for better maintainability
 */

class ConfigurationManager {
    constructor(apiService) {
        this.api = apiService;
        this.currentConfig = null;
        this.currentFilePath = null;
        this.hasUnsavedChanges = false;
        this.pidDatabase = null;
        this.availablePins = this.initializeAvailablePins();
        this.validationErrors = [];
        
        // Auto-save configuration
        this.autoSaveEnabled = true;
        this.autoSaveDelay = 2000;
        this.autoSaveTimeout = null;
        
        this.init();
    }
    
    /**
     * Initialize available pins for Arduino Mega and Nano
     */
    initializeAvailablePins() {
        return {
            digital: Array.from({ length: 52 }, (_, i) => i + 2), // 2-53
            analog: ['A0', 'A1', 'A2', 'A3', 'A4', 'A5', 'A6', 'A7', 'A8', 'A9', 'A10', 'A11', 'A12', 'A13', 'A14', 'A15']
        };
    }
    
    /**
     * Initialize configuration manager
     */
    async init() {
        await this.loadPidDatabase();
        this.setupEventListeners();
    }
    
    /**
     * Load PID database
     */
    async loadPidDatabase() {
        try {
            this.pidDatabase = await this.api.config.loadPIDs();
            console.log('✅ PID database loaded successfully');
        } catch (error) {
            console.error('❌ Failed to load PID database:', error);
            throw new Error(`Failed to load PID database: ${error.message}`);
        }
    }
    
    /**
     * Validate complete configuration
     */
    validateConfig(config) {
        this.validationErrors = [];
        
        if (!config) {
            this.addValidationError('Configuration is required');
            return { valid: false, errors: this.validationErrors };
        }
        
        this.validatePins(config.pins);
        this.validatePids(config.pids);
        this.validateGaugeConfiguration(config.gauges);
        
        return {
            valid: this.validationErrors.length === 0,
            errors: this.validationErrors
        };
    }
    
    /**
     * Validate pin assignments
     */
    validatePins(pins) {
        if (!pins) {
            this.addValidationError('Pin configuration is required');
            return;
        }
        
        const usedPins = new Set();
        
        Object.entries(pins).forEach(([gaugeName, gaugeConfig]) => {
            if (!gaugeConfig || typeof gaugeConfig !== 'object') {
                this.addValidationError(`Invalid pin configuration for gauge: ${gaugeName}`);
                return;
            }
            
            // Validate each pin in the gauge configuration
            Object.entries(gaugeConfig).forEach(([pinName, pinValue]) => {
                if (!this.isValidPin(pinValue)) {
                    this.addValidationError(`Invalid pin value: ${pinValue} for ${gaugeName}.${pinName}`);
                    return;
                }
                
                if (usedPins.has(pinValue)) {
                    this.addValidationError(`Duplicate pin assignment: ${pinValue} used in ${gaugeName}.${pinName}`);
                    return;
                }
                
                usedPins.add(pinValue);
            });
        });
    }
    
    /**
     * Validate PID assignments
     */
    validatePids(pids) {
        if (!pids) {
            this.addValidationError('PID configuration is required');
            return;
        }
        
        if (!this.pidDatabase) {
            this.addValidationError('PID database not loaded - cannot validate PIDs');
            return;
        }
        
        Object.entries(pids).forEach(([gaugeName, pidValue]) => {
            if (!this.isValidPid(pidValue)) {
                this.addValidationError(`Invalid PID: ${pidValue} for gauge: ${gaugeName}`);
            }
        });
    }
    
    /**
     * Validate gauge configuration
     */
    validateGaugeConfiguration(gauges) {
        if (!gauges) {
            return; // Gauges configuration is optional
        }
        
        Object.entries(gauges).forEach(([gaugeName, gaugeConfig]) => {
            if (!gaugeConfig || typeof gaugeConfig !== 'object') {
                this.addValidationError(`Invalid gauge configuration for: ${gaugeName}`);
                return;
            }
            
            // Validate gauge range
            if (gaugeConfig.minValue !== undefined && gaugeConfig.maxValue !== undefined) {
                if (gaugeConfig.minValue >= gaugeConfig.maxValue) {
                    this.addValidationError(`Invalid range for ${gaugeName}: min (${gaugeConfig.minValue}) must be less than max (${gaugeConfig.maxValue})`);
                }
            }
        });
    }
    
    /**
     * Check if pin is valid
     */
    isValidPin(pin) {
        if (typeof pin === 'number') {
            return this.availablePins.digital.includes(pin);
        }
        
        if (typeof pin === 'string') {
            return this.availablePins.analog.includes(pin);
        }
        
        return false;
    }
    
    /**
     * Check if PID is valid
     */
    isValidPid(pid) {
        if (!pid || typeof pid !== 'string') {
            return false;
        }
        
        // Basic PID format validation (hex format)
        if (!/^[0-9A-Fa-f]{4}$/.test(pid)) {
            return false;
        }
        
        // Check if PID exists in database
        if (this.pidDatabase && this.pidDatabase.pids) {
            return Object.values(this.pidDatabase.pids).some(dbPid => 
                dbPid.pid === pid.toUpperCase()
            );
        }
        
        return true; // Allow if database not available
    }
    
    /**
     * Add validation error
     */
    addValidationError(error) {
        this.validationErrors.push(error);
    }
    
    /**
     * Load configuration
     */
    async loadConfiguration() {
        try {
            const result = await this.api.config.open();
            if (result && result.config) {
                this.setConfiguration(result.config, result.filePath);
                return result;
            }
            return null;
        } catch (error) {
            console.error('Failed to load configuration:', error);
            throw error;
        }
    }
    
    /**
     * Save configuration
     */
    async saveConfiguration(filePath = null) {
        try {
            if (!this.currentConfig) {
                throw new Error('No configuration to save');
            }
            
            const validation = this.validateConfig(this.currentConfig);
            if (!validation.valid) {
                throw new Error(`Configuration validation failed: ${validation.errors.join(', ')}`);
            }
            
            const result = await this.api.config.save(this.currentConfig, filePath || this.currentFilePath);
            
            if (result.success) {
                this.currentFilePath = result.filePath;
                this.markChangesSaved();
                return result;
            } else {
                throw new Error(result.error || 'Save failed');
            }
        } catch (error) {
            console.error('Failed to save configuration:', error);
            throw error;
        }
    }
    
    /**
     * Set current configuration
     */
    setConfiguration(config, filePath = null) {
        this.currentConfig = config;
        this.currentFilePath = filePath;
        this.markChangesSaved();
        this.notifyConfigurationChanged();
    }
    
    /**
     * Update configuration
     */
    updateConfiguration(updates) {
        if (!this.currentConfig) {
            this.currentConfig = {};
        }
        
        // Deep merge updates
        this.currentConfig = { ...this.currentConfig, ...updates };
        this.markUnsavedChanges();
        this.notifyConfigurationChanged();
        this.triggerAutoSave();
    }
    
    /**
     * Mark changes as unsaved
     */
    markUnsavedChanges() {
        this.hasUnsavedChanges = true;
        this.notifyUnsavedChanges(true);
    }
    
    /**
     * Mark changes as saved
     */
    markChangesSaved() {
        this.hasUnsavedChanges = false;
        this.notifyUnsavedChanges(false);
        
        if (this.autoSaveTimeout) {
            clearTimeout(this.autoSaveTimeout);
            this.autoSaveTimeout = null;
        }
    }
    
    /**
     * Trigger auto-save
     */
    triggerAutoSave() {
        if (!this.autoSaveEnabled) return;
        
        if (this.autoSaveTimeout) {
            clearTimeout(this.autoSaveTimeout);
        }
        
        this.autoSaveTimeout = setTimeout(async () => {
            try {
                if (this.hasUnsavedChanges && this.currentFilePath) {
                    await this.saveConfiguration();
                    console.log('✅ Auto-saved configuration');
                }
            } catch (error) {
                console.warn('⚠️ Auto-save failed:', error);
            }
        }, this.autoSaveDelay);
    }
    
    /**
     * Setup event listeners
     */
    setupEventListeners() {
        // Listen for configuration events from main process
        this.api.on.configLoaded((config, filePath) => {
            this.setConfiguration(config, filePath);
        });
        
        this.api.on.error((error) => {
            console.error('Configuration API error:', error);
        });
    }
    
    /**
     * Notify configuration changed
     */
    notifyConfigurationChanged() {
        const event = new CustomEvent('gaugeforge:configChanged', {
            detail: {
                config: this.currentConfig,
                filePath: this.currentFilePath
            }
        });
        window.dispatchEvent(event);
    }
    
    /**
     * Notify unsaved changes status
     */
    notifyUnsavedChanges(hasChanges) {
        const event = new CustomEvent('gaugeforge:unsavedChanges', {
            detail: { hasUnsavedChanges: hasChanges }
        });
        window.dispatchEvent(event);
    }
    
    /**
     * Get current configuration
     */
    getConfiguration() {
        return this.currentConfig;
    }
    
    /**
     * Get current file path
     */
    getFilePath() {
        return this.currentFilePath;
    }
    
    /**
     * Check if has unsaved changes
     */
    hasUnsavedChanges() {
        return this.hasUnsavedChanges;
    }
    
    /**
     * Get PID database
     */
    getPidDatabase() {
        return this.pidDatabase;
    }
    
    /**
     * Get validation errors
     */
    getValidationErrors() {
        return [...this.validationErrors];
    }
}

// Export for module systems
if (typeof module !== 'undefined' && module.exports) {
    module.exports = ConfigurationManager;
} else {
    // Global assignment for browser
    window.ConfigurationManager = ConfigurationManager;
}