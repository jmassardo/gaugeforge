/**
 * GaugeForge Application - Refactored Main Entry Point
 * This replaces the massive 12,457 line script.js with a clean, modular architecture
 * 
 * Key Improvements:
 * - Modular design with separation of concerns
 * - Comprehensive error handling
 * - Clean code architecture following SOLID principles
 * - Performance optimizations
 * - Better maintainability and testability
 */

// Prevent multiple script execution using IIFE wrapper
(function() {
    'use strict';
    
    // Prevent multiple script execution
    if (window.gaugeForgeScriptLoaded) {
        console.warn('⚠️  Script already loaded, preventing duplicate execution');
        return;
    }
    window.gaugeForgeScriptLoaded = true;
    console.log('🚀 Loading GaugeForge renderer (refactored)...');

    /**
     * Main GaugeForge Application Class
     * Orchestrates all modules and handles initialization
     */
    class GaugeForgeApplication {
        constructor() {
            this.initialized = false;
            this.modules = new Map();
            this.services = new Map();
            this.eventBus = new EventTarget();
            
            // Core modules
            this.errorHandler = null;
            this.configManager = null;
            this.uiController = null;
            
            // API service
            this.api = null;
            
            // Configuration
            this.config = {
                autoSave: true,
                theme: 'auto',
                notifications: true,
                debugMode: false
            };
            
            this.loadConfiguration();
        }
        
        /**
         * Load application configuration
         */
        loadConfiguration() {
            // Load from localStorage
            const savedConfig = localStorage.getItem('gaugeforge-app-config');
            if (savedConfig) {
                try {
                    this.config = { ...this.config, ...JSON.parse(savedConfig) };
                } catch (error) {
                    console.warn('Failed to load app configuration:', error);
                }
            }
            
            // Apply theme
            this.applyTheme(this.config.theme);
        }
        
        /**
         * Save application configuration
         */
        saveConfiguration() {
            try {
                localStorage.setItem('gaugeforge-app-config', JSON.stringify(this.config));
            } catch (error) {
                console.warn('Failed to save app configuration:', error);
            }
        }
        
        /**
         * Apply theme
         */
        applyTheme(theme) {
            if (theme === 'auto') {
                const prefersDark = window.matchMedia('(prefers-color-scheme: dark)').matches;
                theme = prefersDark ? 'dark' : 'light';
            }
            
            document.body.classList.remove('theme-light', 'theme-dark');
            document.body.classList.add(`theme-${theme}`);
        }
        
        /**
         * Initialize the application
         */
        async init() {
            if (this.initialized) {
                console.warn('Application already initialized');
                return;
            }
            
            try {
                console.log('🔄 Initializing GaugeForge Application...');
                
                // Validate API availability
                await this.validateAPI();
                
                // Initialize core modules in order
                await this.initializeErrorHandler();
                await this.initializeUIController();
                await this.initializeConfigurationManager();
                
                // Initialize additional services
                await this.initializeServices();
                
                // Setup application-level event handlers
                this.setupApplicationEvents();
                
                // Load initial data
                await this.loadInitialData();
                
                this.initialized = true;
                console.log('✅ GaugeForge Application initialized successfully');
                
                // Notify application ready
                this.emit('applicationReady');
                
            } catch (error) {
                console.error('❌ Failed to initialize GaugeForge Application:', error);
                this.handleInitializationError(error);
                throw error;
            }
        }
        
        /**
         * Validate API availability
         */
        async validateAPI() {
            console.log('🔍 Validating API availability...');
            
            if (!window.gaugeForgeAPI) {
                throw new Error('GaugeForge API not available. Check preload script.');
            }
            
            this.api = window.gaugeForgeAPI;
            
            // Test API connection
            try {
                await this.api.system.ready();
                console.log('✅ API connection verified');
            } catch (error) {
                throw new Error(`API connection failed: ${error.message}`);
            }
        }
        
        /**
         * Initialize error handler
         */
        async initializeErrorHandler() {
            console.log('🔧 Initializing error handler...');
            
            try {
                this.errorHandler = new ErrorHandler();
                this.modules.set('errorHandler', this.errorHandler);
                
                // Set as global error handler
                window.gaugeForgeErrorHandler = this.errorHandler;
                
                console.log('✅ Error handler initialized');
            } catch (error) {
                console.error('❌ Failed to initialize error handler:', error);
                // Continue without error handler - fallback to console
            }
        }
        
        /**
         * Initialize UI controller
         */
        async initializeUIController() {
            console.log('🔧 Initializing UI controller...');
            
            try {
                this.uiController = new UIController();
                this.modules.set('uiController', this.uiController);
                
                // Setup UI event handlers
                this.setupUIEventHandlers();
                
                console.log('✅ UI controller initialized');
            } catch (error) {
                this.handleError(error, 'Failed to initialize UI controller');
                throw error;
            }
        }
        
        /**
         * Initialize configuration manager
         */
        async initializeConfigurationManager() {
            console.log('🔧 Initializing configuration manager...');
            
            try {
                this.configManager = new ConfigurationManager(this.api);
                this.modules.set('configManager', this.configManager);
                
                // Setup configuration event handlers
                this.setupConfigurationEventHandlers();
                
                console.log('✅ Configuration manager initialized');
            } catch (error) {
                this.handleError(error, 'Failed to initialize configuration manager');
                throw error;
            }
        }
        
        /**
         * Initialize additional services
         */
        async initializeServices() {
            console.log('🔧 Initializing additional services...');
            
            try {
                // Initialize services based on availability
                await this.initializeOptionalServices();
                console.log('✅ Additional services initialized');
            } catch (error) {
                this.handleError(error, 'Failed to initialize some services');
                // Continue - services are optional
            }
        }
        
        /**
         * Initialize optional services
         */
        async initializeOptionalServices() {
            const services = [
                { name: 'pinVisualizer', init: () => this.initializePinVisualizer() },
                { name: 'performanceMonitor', init: () => this.initializePerformanceMonitor() },
                { name: 'diagnosticSystem', init: () => this.initializeDiagnosticSystem() },
                { name: 'alertSystem', init: () => this.initializeAlertSystem() }
            ];
            
            for (const service of services) {
                try {
                    console.log(`🔧 Initializing ${service.name}...`);
                    await service.init();
                    console.log(`✅ ${service.name} initialized`);
                } catch (error) {
                    console.warn(`⚠️ Failed to initialize ${service.name}:`, error);
                    // Continue with other services
                }
            }
        }
        
        /**
         * Initialize pin visualizer
         */
        async initializePinVisualizer() {
            if (typeof PinMappingVisualizer !== 'undefined') {
                const pinVisualizer = new PinMappingVisualizer();
                this.services.set('pinVisualizer', pinVisualizer);
            }
        }
        
        /**
         * Initialize performance monitor
         */
        async initializePerformanceMonitor() {
            // Lightweight performance monitoring
            const performanceMonitor = {
                metrics: new Map(),
                start: (label) => {
                    this.metrics.set(label, { start: performance.now() });
                },
                end: (label) => {
                    const metric = this.metrics.get(label);
                    if (metric) {
                        metric.duration = performance.now() - metric.start;
                        console.log(`⏱️ ${label}: ${metric.duration.toFixed(2)}ms`);
                    }
                }
            };
            
            this.services.set('performanceMonitor', performanceMonitor);
        }
        
        /**
         * Initialize diagnostic system (lightweight)
         */
        async initializeDiagnosticSystem() {
            const diagnosticSystem = {
                enabled: false,
                enable: () => {
                    this.enabled = true;
                    console.log('🔍 Diagnostic system enabled');
                },
                disable: () => {
                    this.enabled = false;
                    console.log('🔍 Diagnostic system disabled');
                }
            };
            
            this.services.set('diagnosticSystem', diagnosticSystem);
        }
        
        /**
         * Initialize alert system (lightweight)
         */
        async initializeAlertSystem() {
            const alertSystem = {
                alerts: [],
                add: (alert) => {
                    this.alerts.push(alert);
                    this.showAlert(alert);
                },
                showAlert: (alert) => {
                    if (this.uiController) {
                        this.uiController.showNotification(alert.message, alert.type);
                    }
                }
            };
            
            this.services.set('alertSystem', alertSystem);
        }
        
        /**
         * Setup application-level event handlers
         */
        setupApplicationEvents() {
            // Configuration events
            window.addEventListener('gaugeforge:triggerSave', () => {
                this.handleSaveConfiguration();
            });
            
            window.addEventListener('gaugeforge:triggerOpen', () => {
                this.handleOpenConfiguration();
            });
            
            window.addEventListener('gaugeforge:triggerNew', () => {
                this.handleNewConfiguration();
            });
            
            // Recovery events
            window.addEventListener('gaugeforge:recoverConfiguration', (event) => {
                this.handleConfigurationRecovery(event.detail);
            });
            
            window.addEventListener('gaugeforge:recoverPidDatabase', (event) => {
                this.handlePidDatabaseRecovery(event.detail);
            });
            
            // Theme change events
            if (window.matchMedia) {
                const mediaQuery = window.matchMedia('(prefers-color-scheme: dark)');
                mediaQuery.addListener((e) => {
                    if (this.config.theme === 'auto') {
                        this.applyTheme('auto');
                    }
                });
            }
            
            // Window lifecycle events
            window.addEventListener('beforeunload', (event) => {
                this.handleBeforeUnload(event);
            });
        }
        
        /**
         * Setup UI event handlers
         */
        setupUIEventHandlers() {
            if (!this.uiController) return;
            
            // Register update callbacks for UI components
            this.uiController.registerUpdateCallback('configuration', (config) => {
                this.handleConfigurationUIUpdate(config);
            });
        }
        
        /**
         * Setup configuration event handlers
         */
        setupConfigurationEventHandlers() {
            if (!this.configManager) return;
            
            // Listen for configuration validation errors
            window.addEventListener('gaugeforge:configChanged', (event) => {
                this.handleConfigurationChanged(event.detail);
            });
        }
        
        /**
         * Load initial data
         */
        async loadInitialData() {
            console.log('📂 Loading initial data...');
            
            try {
                // Request initial configuration load from main process
                await this.api.config.reloadCurrent();
                console.log('✅ Initial configuration loaded');
            } catch (error) {
                console.warn('⚠️ Failed to load initial configuration:', error);
                this.handleError(error, 'Failed to load initial configuration');
            }
        }
        
        /**
         * Handle save configuration
         */
        async handleSaveConfiguration() {
            try {
                if (!this.configManager) {
                    throw new Error('Configuration manager not available');
                }
                
                this.uiController?.showLoading('Saving configuration...');
                await this.configManager.saveConfiguration();
                this.uiController?.updateStatus('Configuration saved successfully', 'success');
                
            } catch (error) {
                this.handleError(error, 'Failed to save configuration');
                this.uiController?.updateStatus('Failed to save configuration', 'error');
            } finally {
                this.uiController?.hideLoading();
            }
        }
        
        /**
         * Handle open configuration
         */
        async handleOpenConfiguration() {
            try {
                if (!this.configManager) {
                    throw new Error('Configuration manager not available');
                }
                
                this.uiController?.showLoading('Opening configuration...');
                const result = await this.configManager.loadConfiguration();
                
                if (result) {
                    this.uiController?.updateStatus('Configuration loaded successfully', 'success');
                } else {
                    this.uiController?.updateStatus('No configuration selected', 'info');
                }
                
            } catch (error) {
                this.handleError(error, 'Failed to open configuration');
                this.uiController?.updateStatus('Failed to open configuration', 'error');
            } finally {
                this.uiController?.hideLoading();
            }
        }
        
        /**
         * Handle new configuration
         */
        handleNewConfiguration() {
            if (!this.configManager) {
                this.handleError(new Error('Configuration manager not available'), 'Cannot create new configuration');
                return;
            }
            
            // Check for unsaved changes
            if (this.configManager.hasUnsavedChanges) {
                const proceed = confirm('You have unsaved changes. Are you sure you want to create a new configuration?');
                if (!proceed) {
                    return;
                }
            }
            
            // Create new configuration
            const defaultConfig = {
                pins: {},
                pids: {},
                gauges: {}
            };
            
            this.configManager.setConfiguration(defaultConfig);
            this.uiController?.updateStatus('New configuration created', 'success');
        }
        
        /**
         * Handle configuration changed
         */
        handleConfigurationChanged(detail) {
            const { config, filePath } = detail;
            console.log('📄 Configuration changed:', filePath || 'Untitled');
            
            // Update UI
            this.uiController?.updateFileName(filePath);
        }
        
        /**
         * Handle configuration UI update
         */
        handleConfigurationUIUpdate(config) {
            // Update any UI components that need to reflect configuration changes
            console.log('🔄 Updating UI for configuration change');
        }
        
        /**
         * Handle configuration recovery
         */
        async handleConfigurationRecovery(detail) {
            const { error, recoveryType } = detail;
            console.log(`🔄 Attempting configuration recovery: ${recoveryType}`);
            
            try {
                if (recoveryType === 'loadDefault') {
                    // Load a basic default configuration
                    const defaultConfig = {
                        pins: {
                            speedometer: { pin1: 2, pin2: 3, pin3: 4, pin4: 5 }
                        },
                        pids: {
                            speedometer: '010D'
                        },
                        gauges: {
                            speedometer: { minValue: 0, maxValue: 120 }
                        }
                    };
                    
                    this.configManager?.setConfiguration(defaultConfig);
                    this.uiController?.updateStatus('Loaded default configuration', 'success');
                }
            } catch (recoveryError) {
                this.handleError(recoveryError, 'Configuration recovery failed');
            }
        }
        
        /**
         * Handle PID database recovery
         */
        async handlePidDatabaseRecovery(detail) {
            const { error, recoveryType } = detail;
            console.log(`🔄 Attempting PID database recovery: ${recoveryType}`);
            
            try {
                if (recoveryType === 'reload' && this.configManager) {
                    await this.configManager.loadPidDatabase();
                    this.uiController?.updateStatus('PID database reloaded', 'success');
                }
            } catch (recoveryError) {
                this.handleError(recoveryError, 'PID database recovery failed');
            }
        }
        
        /**
         * Handle before unload
         */
        handleBeforeUnload(event) {
            // Check for unsaved changes
            if (this.configManager?.hasUnsavedChanges) {
                const message = 'You have unsaved changes. Are you sure you want to leave?';
                event.returnValue = message;
                return message;
            }
            
            // Save application configuration
            this.saveConfiguration();
        }
        
        /**
         * Handle initialization error
         */
        handleInitializationError(error) {
            console.error('💥 Application initialization failed:', error);
            
            // Show error message to user
            const errorDiv = document.createElement('div');
            errorDiv.className = 'initialization-error';
            errorDiv.innerHTML = `
                <div class="error-content">
                    <h2>🚫 Application Failed to Initialize</h2>
                    <p>GaugeForge could not start properly due to the following error:</p>
                    <pre>${error.message}</pre>
                    <div class="error-actions">
                        <button onclick="location.reload()">🔄 Reload Application</button>
                        <button onclick="this.parentElement.parentElement.parentElement.style.display='none'">✖ Dismiss</button>
                    </div>
                </div>
            `;
            
            document.body.appendChild(errorDiv);
        }
        
        /**
         * Generic error handler
         */
        handleError(error, context = 'Unknown error') {
            if (this.errorHandler) {
                this.errorHandler.handleError(error, { context });
            } else {
                console.error(`[${context}]:`, error);
            }
        }
        
        /**
         * Emit application event
         */
        emit(eventName, data = null) {
            const event = new CustomEvent(`gaugeforge:${eventName}`, {
                detail: data
            });
            window.dispatchEvent(event);
        }
        
        /**
         * Get module by name
         */
        getModule(name) {
            return this.modules.get(name);
        }
        
        /**
         * Get service by name
         */
        getService(name) {
            return this.services.get(name);
        }
        
        /**
         * Cleanup application
         */
        destroy() {
            console.log('🔄 Cleaning up application...');
            
            // Cleanup modules
            this.modules.forEach((module, name) => {
                if (typeof module.destroy === 'function') {
                    try {
                        module.destroy();
                        console.log(`✅ Cleaned up ${name}`);
                    } catch (error) {
                        console.warn(`⚠️ Failed to cleanup ${name}:`, error);
                    }
                }
            });
            
            // Clear references
            this.modules.clear();
            this.services.clear();
            
            this.initialized = false;
            console.log('✅ Application cleanup complete');
        }
    }
    
    // Initialize application when DOM is ready
    function initializeApplication() {
        console.log('🚀 Starting GaugeForge Application...');
        
        const app = new GaugeForgeApplication();
        window.gaugeForgeApp = app;
        
        app.init().catch(error => {
            console.error('💥 Failed to initialize application:', error);
        });
    }
    
    // Start application
    if (document.readyState === 'loading') {
        document.addEventListener('DOMContentLoaded', initializeApplication);
    } else {
        initializeApplication();
    }
    
})();