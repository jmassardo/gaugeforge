/**
 * @fileoverview Platform Management System for GaugeForge
 * Provides comprehensive support for multiple Arduino platforms including configuration validation,
 * pin management, code generation, and platform-specific optimizations
 * 
 * @module PlatformManager
 * @version 1.0.0
 * @author GaugeForge Development Team
 */

const EventEmitter = require('events');

/**
 * Base Platform Configuration Class
 * Defines the common interface and functionality for all supported Arduino platforms
 * 
 * @class PlatformConfig
 * @abstract
 * @example
 * // Extend for specific platforms
 * class ArduinoMegaPlatform extends PlatformConfig {
 *   constructor() {
 *     super('mega2560', 'Arduino Mega 2560', {
 *       maxGauges: 12,
 *       digitalPins: Array.from({length: 54}, (_, i) => i)
 *     });
 *   }
 * }
 */
class PlatformConfig {
    /**
     * Creates a new platform configuration
     * 
     * @param {string} name - Platform identifier (e.g., 'mega2560', 'nano', 'esp32')
     * @param {string} displayName - Human-readable platform name
     * @param {Object} [specifications={}] - Platform-specific specifications
     * @param {number} [specifications.maxGauges=4] - Maximum supported gauge count
     * @param {Array<number>} [specifications.digitalPins=[]] - Available digital pins
     * @param {Array<string>} [specifications.analogPins=[]] - Available analog pins
     * @param {boolean} [specifications.i2cSupport=true] - I2C bus support
     * @param {boolean} [specifications.spiSupport=false] - SPI bus support
     * @param {boolean} [specifications.wifiSupport=false] - WiFi connectivity support
     * @param {boolean} [specifications.bluetoothSupport=false] - Bluetooth support
     * @param {string} [specifications.flashMemory='32KB'] - Flash memory capacity
     * @param {string} [specifications.sramMemory='2KB'] - SRAM capacity
     * @param {string} [specifications.clockSpeed='16MHz'] - CPU clock speed
     */
    constructor(name, displayName, specifications = {}) {
        this.name = name;
        this.displayName = displayName;
        this.specifications = {
            maxGauges: 4,
            digitalPins: [],
            analogPins: [],
            i2cSupport: true,
            spiSupport: false,
            wifiSupport: false,
            bluetoothSupport: false,
            flashMemory: '32KB',
            sramMemory: '2KB',
            clockSpeed: '16MHz',
            ...specifications
        };
        this.pinMappings = new Map();
        this.features = new Set();
    }

    /**
     * Gets all available pins that can be used for gauge control
     * Combines digital and analog pins into a single array
     * 
     * @returns {Array<number|string>} Array of available pin identifiers
     * @example
     * const pins = platform.getAvailablePins();
     * // Returns: [2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12, 13, 'A0', 'A1', 'A2', 'A3']
     */
    getAvailablePins() {
        return [...this.specifications.digitalPins, ...this.specifications.analogPins];
    }

    /**
     * Calculates the maximum number of gauges supported by this platform
     * Based on available pins (each gauge requires 4 pins) and platform limits
     * 
     * @returns {number} Maximum gauge count
     * @example
     * const maxGauges = platform.getMaxGauges();
     * // For Arduino Nano: returns 3 (limited by pins and memory)
     * // For Arduino Mega: returns 12 (limited by configuration)
     */
    getMaxGauges() {
        return Math.min(
            this.specifications.maxGauges,
            Math.floor(this.getAvailablePins().length / 4)
        );
    }

    /**
     * Validates a pin assignment configuration for this platform
     * Checks for conflicts, invalid pins, and platform-specific constraints
     * 
     * @param {Object} config - Configuration to validate
     * @param {Array<Object>} config.gauges - Array of gauge configurations
     * @param {Array<number>} config.gauges[].pins - Pin assignments for each gauge
     * @returns {Object} Validation result
     * @returns {boolean} returns.valid - Whether configuration is valid
     * @returns {Array<string>} returns.errors - Array of validation errors
     * @returns {Array<string>} returns.warnings - Array of validation warnings
     * @example
     * const result = platform.validateConfig({
     *   gauges: [
     *     { pins: [2, 3, 4, 5] },
     *     { pins: [6, 7, 8, 9] }
     *   ]
     * });
     * 
     * if (!result.valid) {
     *   console.error('Validation errors:', result.errors);
     * }
     */
    validatePinAssignment(pins) {
        const availablePins = this.getAvailablePins();
        const usedPins = Object.values(pins).filter(pin => pin && !pin.startsWith('I2C_'));
        
        // Check if all pins are valid for this platform
        const invalidPins = usedPins.filter(pin => !availablePins.includes(pin));
        if (invalidPins.length > 0) {
            return { valid: false, error: `Invalid pins for ${this.displayName}: ${invalidPins.join(', ')}` };
        }

        // Check for duplicate pins
        const duplicates = usedPins.filter((pin, index) => usedPins.indexOf(pin) !== index);
        if (duplicates.length > 0) {
            return { valid: false, error: `Duplicate pin assignments: ${duplicates.join(', ')}` };
        }

        return { valid: true };
    }

    /**
     * Generates platform-specific Arduino code including includes, defines, setup, and loop sections
     */
    generatePlatformCode() {
        return {
            includes: this._getPlatformIncludes(),
            defines: this._getPlatformDefines(),
            setup: this._getPlatformSetup(),
            loop: this._getPlatformLoop()
        };
    }

    /**
     * Validate a gauge configuration against this platform
     * @param {Object} config - Configuration with gauges array
     * @returns {Object} Validation result with valid, errors, warnings
     */
    validateConfig(config) {
        const errors = [];
        const warnings = [];
        const gauges = config.gauges || [];
        const maxGauges = this.getMaxGauges();

        if (gauges.length > maxGauges) {
            errors.push(`Exceeds maximum gauge count: ${gauges.length} configured but platform supports ${maxGauges}`);
        }

        // Check for pin conflicts
        const allPins = [];
        gauges.forEach((gauge, idx) => {
            if (gauge.pins) {
                gauge.pins.forEach(pin => {
                    if (allPins.includes(pin)) {
                        errors.push(`Pin conflict on pin ${pin}`);
                    }
                    allPins.push(pin);
                });
            }
        });

        return { valid: errors.length === 0, errors, warnings };
    }

    /**
     * Generate Arduino code string for this platform
     * @param {Object} config - Configuration with gauges
     * @returns {string} Generated Arduino code
     */
    generateCode(config) {
        const gauges = config.gauges || [];
        let code = `// ${this.displayName} - GaugeForge Generated Code\n`;
        code += '#include <SwitecX25.h>\n\n';

        gauges.forEach(gauge => {
            if (gauge.pins) {
                const pinsStr = gauge.pins.join(', ');
                const name = (gauge.name || 'gauge').toLowerCase().replace(/[^a-z0-9]/g, '');
                const min = gauge.min || 0;
                const max = gauge.max || 315;
                code += `SwitecX25 ${name}(${max - min}, ${pinsStr});\n`;
            }
        });

        code += '\nvoid setup() {\n';
        gauges.forEach(gauge => {
            const name = (gauge.name || 'gauge').toLowerCase().replace(/[^a-z0-9]/g, '');
            code += `  ${name}.zero();\n`;
        });
        code += '}\n';

        code += '\nvoid loop() {\n';
        gauges.forEach(gauge => {
            const name = (gauge.name || 'gauge').toLowerCase().replace(/[^a-z0-9]/g, '');
            code += `  ${name}.update();\n`;
        });
        code += '}\n';

        return code;
    }

    /**
     * Gets platform-specific include statements for Arduino code generation
     * 
     * @protected
     * @returns {string[]} Array of #include statements required by this platform
     * @since 1.0.0
     */
    _getPlatformIncludes() {
        return [];
    }

    /**
     * Gets platform-specific #define statements for Arduino code generation
     * 
     * @protected
     * @returns {string[]} Array of #define statements required by this platform
     * @since 1.0.0
     */
    _getPlatformDefines() {
        return [];
    }

    /**
     * Gets platform-specific setup() function code for Arduino code generation
     * 
     * @protected
     * @returns {string[]} Array of code lines for setup() function
     * @since 1.0.0
     */
    _getPlatformSetup() {
        return [];
    }

    /**
     * Gets platform-specific loop() function code for Arduino code generation
     * 
     * @protected
     * @returns {string[]} Array of code lines for loop() function
     * @since 1.0.0
     */
    _getPlatformLoop() {
        return [];
    }
}

/**
 * Arduino Mega 2560 Platform Configuration
 * 
 * Provides configuration and code generation support for Arduino Mega 2560 boards.
 * The Mega 2560 is the recommended platform for GaugeForge due to its extensive
 * pin availability and memory capacity.
 * 
 * @class ArduinoMegaPlatform
 * @extends PlatformConfig
 * 
 * @example
 * const megaPlatform = new ArduinoMegaPlatform();
 * console.log(megaPlatform.maxGauges); // 12
 * console.log(megaPlatform.digitalPins.length); // 42 available digital pins
 * 
 * @since 1.0.0
 */
class ArduinoMegaPlatform extends PlatformConfig {
    /**
     * Creates a new Arduino Mega 2560 platform configuration
     * 
     * Initializes the platform with full pin availability, maximum gauge support,
     * and all communication features enabled.
     * 
     * @constructor
     * 
     * @example
     * const platform = new ArduinoMegaPlatform();
     * console.log(platform.specifications.maxGauges); // 12
     * console.log(platform.features.has('large-memory')); // true
     * 
     * @since 1.0.0
     */
    constructor() {
        super('mega2560', 'Arduino Mega 2560', {
            maxGauges: 12,
            digitalPins: [
                '2', '3', '4', '5', '6', '7', '8', '9', '10', '11', '12', '13',
                '14', '15', '16', '17', '18', '19', '20', '21',
                '22', '23', '24', '25', '26', '27', '28', '29', '30', '31', '32', '33',
                '34', '35', '36', '37', '38', '39', '40', '41', '42', '43', '44', '45',
                '46', '47', '48', '49', '50', '51', '52', '53'
            ],
            analogPins: ['A0', 'A1', 'A2', 'A3', 'A4', 'A5', 'A6', 'A7', 'A8', 'A9', 'A10', 'A11', 'A12', 'A13', 'A14', 'A15'],
            i2cSupport: true,
            spiSupport: true,
            flashMemory: '256KB',
            sramMemory: '8KB',
            clockSpeed: '16MHz'
        });

        this.features.add('large-memory');
        this.features.add('many-pins');
        this.features.add('multiple-serial');
    }
}

/**
 * Arduino Nano Platform Configuration
 * 
 * Provides configuration and code generation support for Arduino Nano boards.
 * The Nano has limited pins and memory compared to the Mega, supporting fewer gauges
 * but suitable for basic gauge cluster implementations.
 * 
 * @class ArduinoNanoPlatform
 * @extends PlatformConfig
 * 
 * @example
 * const nanoPlatform = new ArduinoNanoPlatform();
 * console.log(nanoPlatform.maxGauges); // 3
 * console.log(nanoPlatform.features.has('compact')); // true
 * 
 * @since 1.0.0
 */
class ArduinoNanoPlatform extends PlatformConfig {
    /**
     * Creates a new Arduino Nano platform configuration
     * 
     * Initializes the platform with limited pins and memory, suitable for
     * basic gauge cluster implementations with up to 3 gauges.
     * 
     * @constructor
     * 
     * @example
     * const platform = new ArduinoNanoPlatform();
     * console.log(platform.specifications.maxGauges); // 3
     * console.log(platform.features.has('compact')); // true
     * 
     * @since 1.0.0
     */
    constructor() {
        super('nano', 'Arduino Nano', {
            maxGauges: 3,
            digitalPins: ['2', '3', '4', '5', '6', '7', '8', '9', '10', '11', '12', '13'],
            analogPins: ['A0', 'A1', 'A2', 'A3', 'A4', 'A5', 'A6', 'A7'],
            i2cSupport: true,
            spiSupport: true,
            flashMemory: '32KB',
            sramMemory: '2KB',
            clockSpeed: '16MHz'
        });

        this.features.add('compact');
        this.features.add('low-power');
    }
}

/**
 * ESP32 Platform Configuration
 * 
 * Provides configuration and code generation support for ESP32 development boards.
 * The ESP32 offers wireless connectivity (WiFi/Bluetooth) and high processing power,
 * making it suitable for advanced gauge cluster implementations with remote monitoring.
 * 
 * @class ESP32Platform
 * @extends PlatformConfig
 * 
 * @example
 * const esp32Platform = new ESP32Platform();
 * console.log(esp32Platform.maxGauges); // 8
 * console.log(esp32Platform.features.has('wifi')); // true
 * console.log(esp32Platform.features.has('bluetooth')); // true
 * 
 * @since 1.0.0
 */
class ESP32Platform extends PlatformConfig {
    /**
     * Creates a new ESP32 platform configuration
     * 
     * Initializes the platform with wireless capabilities, high-speed processing,
     * and advanced features like OTA updates and web-based configuration.
     * 
     * @constructor
     * 
     * @example
     * const platform = new ESP32Platform();
     * console.log(platform.specifications.wifiSupport); // true
     * console.log(platform.features.has('ota-updates')); // true
     * console.log(platform.pinRestrictions['0']); // 'Boot button, avoid using'
     * 
     * @since 1.0.0
     */
    constructor() {
        super('esp32', 'ESP32 DevKit', {
            maxGauges: 8,
            digitalPins: [
                '2', '4', '5', '12', '13', '14', '15', '16', '17', '18', '19', '21', '22', '23',
                '25', '26', '27', '32', '33'
            ],
            analogPins: ['A0', 'A3', 'A4', 'A5', 'A6', 'A7', 'A10', 'A11', 'A12', 'A13', 'A14', 'A15'],
            i2cSupport: true,
            spiSupport: true,
            wifiSupport: true,
            bluetoothSupport: true,
            flashMemory: '4MB',
            sramMemory: '520KB',
            clockSpeed: '240MHz'
        });

        this.features.add('wifi');
        this.features.add('bluetooth');
        this.features.add('high-speed');
        this.features.add('ota-updates');
        this.features.add('web-config');

        // ESP32-specific pin restrictions
        this.pinRestrictions = {
            '0': 'Boot button, avoid using',
            '1': 'TX pin, avoid if using serial',
            '3': 'RX pin, avoid if using serial',
            '6-11': 'Connected to flash memory, do not use',
            '34-39': 'Input only pins'
        };
    }

    _getPlatformIncludes() {
        return [
            '#include <WiFi.h>',
            '#include <WebServer.h>',
            '#include <ArduinoOTA.h>',
            '#include <Preferences.h>'
        ];
    }

    _getPlatformDefines() {
        return [
            '#define WIFI_SSID_MAX_LENGTH 32',
            '#define WIFI_PASS_MAX_LENGTH 64',
            '#define WEB_SERVER_PORT 80',
            '#define OTA_HOSTNAME "gaugeforge-esp32"'
        ];
    }

    _getPlatformSetup() {
        return [
            '// Initialize WiFi and web server',
            'setupWiFi();',
            'setupWebServer();',
            'setupOTA();',
            '',
            '// Initialize preferences for configuration storage',
            'preferences.begin("gaugeforge", false);'
        ];
    }

    _getPlatformLoop() {
        return [
            '// Handle OTA updates',
            'ArduinoOTA.handle();',
            '',
            '// Handle web server requests',
            'webServer.handleClient();'
        ];
    }
}

/**
 * STM32 Platform Configuration
 * 
 * Provides configuration and code generation support for STM32 microcontrollers.
 * The STM32 Blue Pill offers high performance, many pins, and low cost,
 * making it an excellent alternative to Arduino for advanced gauge clusters.
 * 
 * @class STM32Platform
 * @extends PlatformConfig
 * 
 * @example
 * const stm32Platform = new STM32Platform();
 * console.log(stm32Platform.maxGauges); // 10
 * console.log(stm32Platform.features.has('high-speed')); // true
 * console.log(stm32Platform.features.has('low-cost')); // true
 * 
 * @since 1.0.0
 */
class STM32Platform extends PlatformConfig {
    /**
     * Creates a new STM32 platform configuration
     * 
     * Initializes the platform with high-speed processing, extensive pin availability,
     * and cost-effective design suitable for professional gauge cluster implementations.
     * 
     * @constructor
     * 
     * @example
     * const platform = new STM32Platform();
     * console.log(platform.specifications.clockSpeed); // '72MHz'
     * console.log(platform.specifications.digitalPins.includes('PA0')); // true
     * 
     * @since 1.0.0
     */
    constructor() {
        super('stm32', 'STM32 Blue Pill', {
            maxGauges: 10,
            digitalPins: [
                'PA0', 'PA1', 'PA2', 'PA3', 'PA4', 'PA5', 'PA6', 'PA7', 'PA8', 'PA9', 'PA10',
                'PB0', 'PB1', 'PB3', 'PB4', 'PB5', 'PB6', 'PB7', 'PB8', 'PB9', 'PB10', 'PB11',
                'PC13', 'PC14', 'PC15'
            ],
            analogPins: ['PA0', 'PA1', 'PA2', 'PA3', 'PA4', 'PA5', 'PA6', 'PA7', 'PB0', 'PB1'],
            i2cSupport: true,
            spiSupport: true,
            flashMemory: '64KB',
            sramMemory: '20KB',
            clockSpeed: '72MHz'
        });

        this.features.add('high-speed');
        this.features.add('many-pins');
        this.features.add('low-cost');
    }
}

/**
 * Platform Manager - Central management system for all supported hardware platforms
 * 
 * The PlatformManager provides a unified interface for managing multiple hardware
 * platforms including Arduino Mega, Arduino Nano, ESP32, and STM32. It handles
 * platform registration, selection, validation, and code generation.
 * 
 * @class PlatformManager
 * @extends EventEmitter
 * 
 * @fires PlatformManager#platformRegistered - When a new platform is registered
 * @fires PlatformManager#platformSelected - When a platform is selected for use
 * @fires PlatformManager#platformValidated - When platform configuration is validated
 * @fires PlatformManager#codeGenerated - When platform-specific code is generated
 * 
 * @example
 * const manager = new PlatformManager();
 * 
 * // Listen for platform events
 * manager.on('platformSelected', (platform) => {
 *   console.log(`Selected platform: ${platform.name}`);
 * });
 * 
 * // Select and use a platform
 * manager.selectPlatform('arduino-mega');
 * const validation = manager.validateConfiguration(config);
 * 
 * @since 1.0.0
 */
class PlatformManager extends EventEmitter {
    /**
     * Creates a new PlatformManager instance
     * 
     * Initializes the manager and registers all supported platforms including
     * Arduino Mega, Arduino Nano, ESP32, and STM32 configurations.
     * 
     * @constructor
     * 
     * @example
     * const manager = new PlatformManager();
     * console.log(manager.getAvailablePlatforms()); // ['arduino-mega', 'arduino-nano', 'esp32', 'stm32']
     * 
     * @since 1.0.0
     */
    constructor() {
        super();
        this.platforms = new Map();
        this.currentPlatform = null;
        this.initializePlatforms();
    }

    /**
     * Initializes all supported hardware platforms
     * 
     * Registers platform instances and makes them available for selection.
     * Emits 'platformRegistered' event for each platform added.
     * 
     * @private
     * @fires PlatformManager#platformRegistered
     * 
     * @example
     * // Called automatically during construction
     * manager.initializePlatforms();
     * 
     * @since 1.0.0
     */
    initializePlatforms() {
        const platforms = [
            new ArduinoMegaPlatform(),
            new ArduinoNanoPlatform(),
            new ESP32Platform(),
            new STM32Platform()
        ];

        platforms.forEach(platform => {
            this.platforms.set(platform.name, platform);
            this.emit('platformRegistered', platform);
        });

        // Register short name aliases for convenience
        this._aliases = {
            'arduino-mega': 'mega2560',
            'arduino-nano': 'nano',
            'esp32': 'esp32',
            'stm32': 'stm32'
        };

        // Default to Arduino Mega
        this.currentPlatform = this.platforms.get('mega2560');
    }

    /**
     * Gets all available hardware platforms with their specifications
     * 
     * Returns comprehensive information about each platform including
     * capabilities, features, and hardware specifications.
     * 
     * @returns {Object[]} Array of platform information objects
     * @returns {string} returns[].name - Platform identifier
     * @returns {string} returns[].displayName - Human-readable platform name
     * @returns {Object} returns[].specifications - Hardware specifications
     * @returns {string[]} returns[].features - Supported features
     * @returns {number} returns[].maxGauges - Maximum supported gauges
     * 
     * @example
     * const manager = new PlatformManager();
     * const platforms = manager.getAllPlatforms();
     * 
     * platforms.forEach(platform => {
     *   console.log(`${platform.displayName}: ${platform.maxGauges} gauges`);
     *   console.log('Features:', platform.features);
     * });
     * 
     * @since 1.0.0
     */
    getAllPlatforms() {
        return Array.from(this.platforms.values()).map(platform => ({
            name: platform.name,
            displayName: platform.displayName,
            specifications: platform.specifications,
            features: Array.from(platform.features),
            maxGauges: platform.getMaxGauges()
        }));
    }

    /**
     * Gets supported platforms (alias for getAllPlatforms)
     * Returns platform objects that include the short name
     */
    getSupportedPlatforms() {
        return Array.from(this.platforms.values());
    }

    /**
     * Sets the current active platform for configuration and code generation
     * 
     * Changes the active platform and emits events to notify listeners of the change.
     * All subsequent operations will use the selected platform's specifications.
     * 
     * @param {string} platformName - The platform identifier to set as active
     * @returns {PlatformConfig} The selected platform instance
     * @throws {Error} When the specified platform is not found
     * @fires PlatformManager#platformSelected
     * 
     * @example
     * const manager = new PlatformManager();
     * 
     * try {
     *   const platform = manager.setPlatform('esp32');
     *   console.log(`Now using: ${platform.displayName}`);
     * } catch (error) {
     *   console.error('Platform not found:', error.message);
     * }
     * 
     * @since 1.0.0
     */
    setPlatform(platformName) {
        if (!this.platforms.has(platformName)) {
            throw new Error(`Platform '${platformName}' not found`);
        }

        this.currentPlatform = this.platforms.get(platformName);
        this.emit('platform-changed', {
            platform: platformName,
            specifications: this.currentPlatform.specifications
        });
        
        console.log(`Platform changed to: ${this.currentPlatform.displayName}`);
        return this.currentPlatform;
    }

    /**
     * Gets the currently active platform instance
     * 
     * Returns the platform that is currently selected for configuration
     * and code generation operations.
     * 
     * @returns {PlatformConfig|null} The current platform instance, or null if none selected
     * 
     * @example
     * const manager = new PlatformManager();
     * const current = manager.getCurrentPlatform();
     * 
     * if (current) {
     *   console.log(`Current platform: ${current.displayName}`);
     *   console.log(`Max gauges: ${current.getMaxGauges()}`);
     * }
     * 
     * @since 1.0.0
     */
    getCurrentPlatform() {
        return this.currentPlatform;
    }

    /**
     * Gets a specific platform instance by name
     * 
     * Retrieves a platform configuration by its identifier without
     * changing the currently active platform.
     * 
     * @param {string} name - The platform identifier to retrieve
     * @returns {PlatformConfig|undefined} The platform instance, or undefined if not found
     * 
     * @example
     * const manager = new PlatformManager();
     * const esp32 = manager.getPlatform('esp32');
     * 
     * if (esp32) {
     *   console.log(`ESP32 max gauges: ${esp32.getMaxGauges()}`);
     *   console.log(`WiFi support: ${esp32.specifications.wifiSupport}`);
     * }
     * 
     * @since 1.0.0
     */
    getPlatform(name) {
        // Direct lookup first
        if (this.platforms.has(name)) {
            return this.platforms.get(name);
        }
        // Try alias lookup
        if (this._aliases && this._aliases[name]) {
            return this.platforms.get(this._aliases[name]) || null;
        }
        return null;
    }

    /**
     * Validates a configuration against the current platform's capabilities
     * 
     * Performs comprehensive validation including gauge count limits, pin assignments,
     * platform-specific restrictions, and hardware compatibility checks.
     * 
     * @param {Object} config - The configuration object to validate
     * @param {Object} config.gauges - Gauge definitions with pin assignments
     * @returns {Object} Validation result object
     * @returns {boolean} returns.valid - Whether the configuration is valid
     * @returns {string[]} returns.errors - Array of validation errors
     * @returns {string[]} returns.warnings - Array of validation warnings
     * @fires PlatformManager#platformValidated
     * 
     * @example
     * const manager = new PlatformManager();
     * manager.setPlatform('arduino-mega');
     * 
     * const config = {
     *   gauges: {
     *     speedometer: { pins: { a1: '2', a2: '3', b1: '4', b2: '5' } },
     *     tachometer: { pins: { a1: '6', a2: '7', b1: '8', b2: '9' } }
     *   }
     * };
     * 
     * const validation = manager.validateConfiguration(config);
     * if (!validation.valid) {
     *   console.error('Validation errors:', validation.errors);
     * }
     * 
     * @since 1.0.0
     */
    validateConfiguration(config) {
        if (!this.currentPlatform) {
            return { valid: false, error: 'No platform selected' };
        }

        const errors = [];
        const warnings = [];

        // Validate gauge count
        const gaugeCount = Object.keys(config.gauges || {}).length;
        const maxGauges = this.currentPlatform.getMaxGauges();
        
        if (gaugeCount > maxGauges) {
            errors.push(`Configuration has ${gaugeCount} gauges but ${this.currentPlatform.displayName} supports maximum ${maxGauges}`);
        }

        // Validate pin assignments
        if (config.gauges) {
            Object.entries(config.gauges).forEach(([gaugeId, gaugeConfig]) => {
                if (gaugeConfig.pins) {
                    const validation = this.currentPlatform.validatePinAssignment(gaugeConfig.pins);
                    if (!validation.valid) {
                        errors.push(`Gauge ${gaugeId}: ${validation.error}`);
                    }
                }
            });
        }

        // Platform-specific validations
        if (this.currentPlatform.name === 'esp32') {
            // Check for ESP32-specific restrictions
            this._validateESP32Configuration(config, warnings, errors);
        }

        return {
            valid: errors.length === 0,
            errors,
            warnings
        };
    }

    /**
     * Performs ESP32-specific configuration validation
     * 
     * Validates ESP32 pin restrictions and provides warnings for pins that
     * have special functions or limitations.
     * 
     * @private
     * @param {Object} config - Configuration object to validate
     * @param {string[]} warnings - Array to append warnings to
     * @param {string[]} errors - Array to append errors to
     * 
     * @example
     * // Called internally during validateConfiguration()
     * this._validateESP32Configuration(config, warnings, errors);
     * 
     * @since 1.0.0
     */
    _validateESP32Configuration(config, warnings, errors) {
        if (config.gauges) {
            Object.entries(config.gauges).forEach(([gaugeId, gaugeConfig]) => {
                if (gaugeConfig.pins) {
                    Object.values(gaugeConfig.pins).forEach(pin => {
                        if (pin && this.currentPlatform.pinRestrictions && this.currentPlatform.pinRestrictions[pin]) {
                            warnings.push(`Gauge ${gaugeId}, Pin ${pin}: ${this.currentPlatform.pinRestrictions[pin]}`);
                        }
                    });
                }
            });
        }
    }

    /**
     * Generates platform-specific Arduino code with validation
     * 
     * Creates platform-optimized Arduino code including includes, defines,
     * setup, and loop sections, along with comprehensive validation results.
     * 
     * @param {Object} config - Configuration object for code generation
     * @returns {Object} Generated code and validation results
     * @returns {string} returns.platform - Platform identifier
     * @returns {string} returns.displayName - Platform display name
     * @returns {Object} returns.validation - Configuration validation results
     * @returns {Object} returns.code - Generated Arduino code sections
     * @returns {Object} returns.specifications - Platform hardware specifications
     * @throws {Error} When no platform is selected
     * @fires PlatformManager#codeGenerated
     * 
     * @example
     * const manager = new PlatformManager();
     * manager.setPlatform('esp32');
     * 
     * const config = { gauges: { speedo: { pins: { a1: '2', a2: '4', b1: '5', b2: '12' } } } };
     * const result = manager.generatePlatformCode(config);
     * 
     * console.log(result.code.includes); // ['#include <WiFi.h>', ...]
     * console.log(result.validation.valid); // true/false
     * 
     * @since 1.0.0
     */
    generatePlatformCode(config) {
        if (!this.currentPlatform) {
            throw new Error('No platform selected');
        }

        const platformCode = this.currentPlatform.generatePlatformCode();
        const validation = this.validateConfiguration(config);

        this.emit('codeGenerated', {
            platform: this.currentPlatform.name,
            validation: validation.valid
        });

        return {
            platform: this.currentPlatform.name,
            displayName: this.currentPlatform.displayName,
            validation,
            code: platformCode,
            specifications: this.currentPlatform.specifications
        };
    }

    /**
     * Gets recommended pin assignments for the current platform
     * 
     * Generates optimal pin assignments based on the platform's available pins
     * and hardware requirements, ensuring no conflicts and following best practices.
     * 
     * @param {number} gaugeCount - Number of gauges to assign pins for
     * @returns {Object} Recommended pin assignments
     * @returns {string} returns.platform - Current platform identifier
     * @returns {Object[]} returns.assignments - Array of pin assignment objects
     * @returns {number} returns.assignments[].gaugeIndex - Gauge number (1-based)
     * @returns {Object} returns.assignments[].pins - Pin assignments (a1, a2, b1, b2)
     * @returns {number} returns.maxPossible - Maximum gauges that can be assigned
     * 
     * @example
     * const manager = new PlatformManager();
     * manager.setPlatform('arduino-mega');
     * 
     * const recommendations = manager.getRecommendedPinAssignments(3);
     * console.log(`Platform: ${recommendations.platform}`);
     * 
     * recommendations.assignments.forEach(assignment => {
     *   console.log(`Gauge ${assignment.gaugeIndex}:`);
     *   console.log(`  A1: ${assignment.pins.a1}, A2: ${assignment.pins.a2}`);
     *   console.log(`  B1: ${assignment.pins.b1}, B2: ${assignment.pins.b2}`);
     * });
     * 
     * @since 1.0.0
     */
    getRecommendedPinAssignments(gaugeCount) {
        if (!this.currentPlatform) {
            return { assignments: [], error: 'No platform selected' };
        }

        const availablePins = this.currentPlatform.getAvailablePins();
        const assignments = [];

        for (let i = 0; i < Math.min(gaugeCount, this.currentPlatform.getMaxGauges()); i++) {
            const baseIndex = i * 4;
            if (baseIndex + 3 < availablePins.length) {
                assignments.push({
                    gaugeIndex: i + 1,
                    pins: {
                        a1: availablePins[baseIndex],
                        a2: availablePins[baseIndex + 1],
                        b1: availablePins[baseIndex + 2],
                        b2: availablePins[baseIndex + 3]
                    }
                });
            }
        }

        return {
            platform: this.currentPlatform.name,
            assignments,
            maxPossible: assignments.length
        };
    }

    /**
     * Validate a configuration (convenience method with platform selection from config)
     * Accepts config.platform as platform identifier (supporting aliases)
     * Accepts config.gauges as array of {name, pins} objects
     */
    validateConfig(config) {
        // Select platform from config if specified
        const platformName = config.platform;
        const platform = platformName ? this.getPlatform(platformName) : this.currentPlatform;

        if (!platform) {
            return { valid: false, errors: [`Unknown platform: ${platformName}`], warnings: [] };
        }

        return platform.validateConfig(config);
    }

    /**
     * Generate Arduino code string (convenience method)
     * Uses platform from config or current platform
     */
    generateCode(config) {
        const platformName = config.platform;
        const platform = platformName ? this.getPlatform(platformName) : this.currentPlatform;

        if (!platform) {
            throw new Error(`Unknown platform: ${platformName}`);
        }

        return platform.generateCode(config);
    }
}

/**
 * Platform Management Module Exports
 * 
 * Exports all platform-related classes for use in other modules.
 * 
 * @module PlatformManager
 * @exports {PlatformManager} PlatformManager - Main platform management class
 * @exports {PlatformConfig} PlatformConfig - Base platform configuration class
 * @exports {ArduinoMegaPlatform} ArduinoMegaPlatform - Arduino Mega 2560 platform
 * @exports {ArduinoNanoPlatform} ArduinoNanoPlatform - Arduino Nano platform
 * @exports {ESP32Platform} ESP32Platform - ESP32 DevKit platform
 * @exports {STM32Platform} STM32Platform - STM32 Blue Pill platform
 * 
 * @example
 * const { PlatformManager, ESP32Platform } = require('./platform-manager');
 * 
 * // Use the manager
 * const manager = new PlatformManager();
 * manager.setPlatform('esp32');
 * 
 * // Or use platforms directly
 * const esp32 = new ESP32Platform();
 * console.log(esp32.specifications.wifiSupport); // true
 * 
 * @since 1.0.0
 */
module.exports = {
    PlatformManager,
    PlatformConfig,
    ArduinoMegaPlatform,
    ArduinoNanoPlatform,
    ESP32Platform,
    STM32Platform
};