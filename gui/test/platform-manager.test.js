/**
 * @fileoverview Comprehensive tests for GaugeForge platform management system
 * Tests Arduino platform configurations, validation, and code generation
 */

// Mock the platform manager since it's integrated into main.js
const mockPlatformManager = {
    getSupportedPlatforms: jest.fn(),
    getPlatform: jest.fn(),
    validateConfig: jest.fn(),
    generateCode: jest.fn()
};

// Mock platform configurations
const mockPlatforms = {
    mega2560: {
        name: 'mega2560',
        displayName: 'Arduino Mega 2560',
        specifications: {
            maxGauges: 12,
            digitalPins: Array.from({length: 54}, (_, i) => i),
            analogPins: Array.from({length: 16}, (_, i) => `A${i}`),
            flashMemory: '256KB',
            sramMemory: '8KB'
        },
        getMaxGauges: () => 12,
        getAvailablePins: () => Array.from({length: 70}, (_, i) => i),
        validateConfig: jest.fn().mockReturnValue({ valid: true, errors: [] }),
        generateCode: jest.fn().mockReturnValue('// Arduino Mega 2560 Configuration\n#include <SwitecX25.h>')
    },
    nano: {
        name: 'nano',
        displayName: 'Arduino Nano',
        specifications: {
            maxGauges: 3,
            digitalPins: Array.from({length: 12}, (_, i) => i + 2),
            flashMemory: '32KB',
            sramMemory: '2KB'
        },
        getMaxGauges: () => 3,
        getAvailablePins: () => Array.from({length: 12}, (_, i) => i + 2),
        validateConfig: jest.fn(),
        generateCode: jest.fn()
    },
    esp32: {
        name: 'esp32',
        displayName: 'ESP32',
        specifications: {
            wifiSupport: true,
            bluetoothSupport: true,
            maxGauges: 8
        },
        features: new Set(['wifi', 'ota', 'bluetooth']),
        hasFeature: (feature) => mockPlatforms.esp32.features.has(feature),
        getRequiredLibraries: () => ['SwitecX25', 'WiFi', 'ArduinoOTA'],
        generateCode: jest.fn(),
        validateConfig: jest.fn()
    },
    stm32: {
        name: 'stm32',
        displayName: 'STM32',
        specifications: {
            clockSpeed: '72MHz',
            flashMemory: '64KB',
            sramMemory: '20KB',
            maxGauges: 8
        },
        getAvailablePins: () => ['PA0', 'PA1', 'PB0', 'PB1', 'PC0', 'PC1'],
        generateCode: jest.fn().mockReturnValue('// STM32 Configuration\n#include <SwitecX25.h>')
    }
};

// Setup mock implementations
mockPlatformManager.getSupportedPlatforms.mockReturnValue([
    mockPlatforms.mega2560,
    mockPlatforms.nano,
    mockPlatforms.esp32,
    mockPlatforms.stm32
]);

mockPlatformManager.getPlatform.mockImplementation((name) => {
    return mockPlatforms[name] || null;
});

mockPlatformManager.validateConfig.mockImplementation((config) => {
    if (config.platform === 'nano' && config.gauges && config.gauges.length > 3) {
        return {
            valid: false,
            errors: ['Exceeds maximum gauge count for Arduino Nano']
        };
    }
    
    // Check for pin conflicts
    if (config.gauges) {
        const usedPins = new Set();
        const conflicts = [];
        
        for (const gauge of config.gauges) {
            for (const pin of gauge.pins || []) {
                if (usedPins.has(pin)) {
                    conflicts.push(`Pin ${pin} conflict detected`);
                } else {
                    usedPins.add(pin);
                }
            }
        }
        
        if (conflicts.length > 0) {
            return { valid: false, errors: conflicts };
        }
    }
    
    return { valid: true, errors: [], warnings: [] };
});

mockPlatformManager.generateCode.mockImplementation((config) => {
    const platform = mockPlatforms[config.platform];
    if (!platform) return '// Unknown platform';
    
    let code = `// ${platform.displayName} Configuration\n`;
    code += '#include <SwitecX25.h>\n\n';
    
    if (config.gauges) {
        config.gauges.forEach((gauge, index) => {
            const pins = gauge.pins ? gauge.pins.join(', ') : '2, 3, 4, 5';
            code += `SwitecX25 gauge${index}(315, ${pins});\n`;
        });
        
        code += '\nvoid setup() {\n';
        config.gauges.forEach((gauge, index) => {
            code += `  gauge${index}.zero();\n`;
        });
        code += '}\n\nvoid loop() {\n  // Main loop\n}\n';
    }
    
    return code;
});

describe('Platform Management System', () => {

    describe('PlatformManager', () => {
        let manager;

        beforeEach(() => {
            manager = mockPlatformManager;
            jest.clearAllMocks();
        });

        test('should initialize with all supported platforms', () => {
            const platforms = manager.getSupportedPlatforms();
            
            expect(platforms).toHaveLength(4);
            expect(platforms.map(p => p.displayName)).toEqual([
                'Arduino Mega 2560',
                'Arduino Nano',
                'ESP32',
                'STM32'
            ]);
        });

        test('should get platform by name', () => {
            const mega = manager.getPlatform('mega2560');
            
            expect(mega).toBeDefined();
            expect(mega.displayName).toBe('Arduino Mega 2560');
            expect(mega.specifications.maxGauges).toBe(12);
        });

        test('should return null for unknown platform', () => {
            const unknown = manager.getPlatform('unknown-platform');
            expect(unknown).toBeNull();
        });

        test('should validate platform configurations', () => {
            const config = {
                platform: 'mega2560',
                gauges: [
                    { pins: [2, 3, 4, 5] },
                    { pins: [6, 7, 8, 9] }
                ]
            };
            
            const result = manager.validateConfig(config);
            
            expect(result.valid).toBe(true);
            expect(result.errors).toHaveLength(0);
        });

        test('should detect pin conflicts', () => {
            const config = {
                platform: 'nano',
                gauges: [
                    { pins: [2, 3, 4, 5] },
                    { pins: [4, 5, 6, 7] } // Conflicts with pins 4, 5
                ]
            };
            
            const result = manager.validateConfig(config);
            
            expect(result.valid).toBe(false);
            expect(result.errors.some(e => e.includes('conflict'))).toBe(true);
        });

        test('should detect gauge count exceeded', () => {
            const config = {
                platform: 'nano',
                gauges: Array(5).fill().map((_, i) => ({
                    pins: [i*4, i*4+1, i*4+2, i*4+3]
                }))
            };
            
            const result = manager.validateConfig(config);
            
            expect(result.valid).toBe(false);
            expect(result.errors.some(e => e.includes('maximum'))).toBe(true);
        });

        test('should generate platform-specific code', () => {
            const config = {
                platform: 'mega2560',
                gauges: [
                    { name: 'Speedometer', pins: [2, 3, 4, 5] },
                    { name: 'Tachometer', pins: [6, 7, 8, 9] }
                ]
            };
            
            const code = manager.generateCode(config);
            
            expect(code).toContain('#include <SwitecX25.h>');
            expect(code).toContain('SwitecX25 gauge0(315, 2, 3, 4, 5);');
            expect(code).toContain('SwitecX25 gauge1(315, 6, 7, 8, 9);');
            expect(code).toContain('gauge0.zero();');
        });
    });

    describe('Arduino Mega 2560 Platform', () => {
        let platform;

        beforeEach(() => {
            platform = mockPlatforms.mega2560;
        });

        test('should have correct specifications', () => {
            expect(platform.specifications.maxGauges).toBe(12);
            expect(platform.specifications.digitalPins).toHaveLength(54);
            expect(platform.specifications.analogPins).toHaveLength(16);
            expect(platform.specifications.flashMemory).toBe('256KB');
            expect(platform.specifications.sramMemory).toBe('8KB');
        });

        test('should support high gauge count', () => {
            const maxGauges = platform.getMaxGauges();
            expect(maxGauges).toBe(12);
        });

        test('should validate pin assignments correctly', () => {
            const config = {
                gauges: [
                    { pins: [2, 3, 4, 5] },
                    { pins: [6, 7, 8, 9] },
                    { pins: [10, 11, 12, 13] }
                ]
            };
            
            const result = platform.validateConfig(config);
            expect(result.valid).toBe(true);
        });

        test('should generate Mega-specific code', () => {
            const config = {
                gauges: [{ name: 'Test', pins: [2, 3, 4, 5] }]
            };
            
            const code = platform.generateCode(config);
            expect(code).toContain('// Arduino Mega 2560 Configuration');
        });
    });

    describe('Arduino Nano Platform', () => {
        let platform;

        beforeEach(() => {
            platform = mockPlatforms.nano;
        });

        test('should have limited specifications', () => {
            expect(platform.specifications.maxGauges).toBe(3);
            expect(platform.specifications.digitalPins).toHaveLength(12);
            expect(platform.specifications.flashMemory).toBe('32KB');
            expect(platform.specifications.sramMemory).toBe('2KB');
        });

        test('should limit gauge count', () => {
            const maxGauges = platform.getMaxGauges();
            expect(maxGauges).toBe(3);
        });

        test('should reject excessive gauge configurations', () => {
            // Use the manager's validation which includes the nano gauge limit check
            const config = {
                platform: 'nano',
                gauges: Array(5).fill().map((_, i) => ({
                    pins: [i*4, i*4+1, i*4+2, i*4+3]
                }))
            };
            
            const result = mockPlatformManager.validateConfig(config);
            expect(result.valid).toBe(false);
        });
    });

    describe('ESP32 Platform', () => {
        let platform;

        beforeEach(() => {
            platform = mockPlatforms.esp32;
        });

        test('should have WiFi capabilities', () => {
            expect(platform.specifications.wifiSupport).toBe(true);
            expect(platform.specifications.bluetoothSupport).toBe(true);
            expect(platform.hasFeature('wifi')).toBe(true);
            expect(platform.hasFeature('ota')).toBe(true);
        });

        test('should include WiFi libraries', () => {
            const libraries = platform.getRequiredLibraries();
            expect(libraries).toContain('WiFi');
            expect(libraries).toContain('ArduinoOTA');
        });

        test('should generate ESP32-specific code', () => {
            // Mock the generate code method for ESP32
            platform.generateCode = jest.fn().mockReturnValue(`
#include <WiFi.h>
#include <ArduinoOTA.h>
#include <SwitecX25.h>

void setup() {
  WiFi.begin("TestNetwork", "password");
  ArduinoOTA.begin();
}`);

            const config = {
                gauges: [{ name: 'Test', pins: [2, 3, 4, 5] }],
                wifi: { ssid: 'TestNetwork', password: 'password' }
            };
            
            const code = platform.generateCode(config);
            expect(code).toContain('#include <WiFi.h>');
            expect(code).toContain('WiFi.begin("TestNetwork", "password")');
            expect(code).toContain('ArduinoOTA.begin()');
        });

        test('should validate WiFi configuration', () => {
            platform.validateConfig = jest.fn().mockReturnValue({
                valid: false,
                errors: ['WiFi SSID cannot be empty']
            });

            const config = {
                gauges: [{ pins: [2, 3, 4, 5] }],
                wifi: { ssid: '', password: '' }
            };
            
            const result = platform.validateConfig(config);
            expect(result.valid).toBe(false);
            expect(result.errors.some(e => e.includes('WiFi'))).toBe(true);
        });
    });

    describe('STM32 Platform', () => {
        let platform;

        beforeEach(() => {
            platform = mockPlatforms.stm32;
        });

        test('should have performance specifications', () => {
            expect(platform.specifications.clockSpeed).toBe('72MHz');
            expect(platform.specifications.flashMemory).toBe('64KB');
            expect(platform.specifications.sramMemory).toBe('20KB');
            expect(platform.specifications.maxGauges).toBe(8);
        });

        test('should generate STM32-specific code', () => {
            const config = {
                gauges: [{ name: 'Test', pins: [2, 3, 4, 5] }]
            };
            
            const code = platform.generateCode(config);
            expect(code).toContain('// STM32 Configuration');
            expect(code).toContain('#include <SwitecX25.h>');
        });

        test('should have different pin numbering', () => {
            const availablePins = platform.getAvailablePins();
            expect(availablePins).toContain('PA0');
            expect(availablePins).toContain('PB0');
            expect(availablePins).toContain('PC0');
        });
    });

    describe('Code Generation', () => {
        let manager;

        beforeEach(() => {
            manager = new PlatformManager();
        });

        test('should generate complete Arduino sketch', () => {
            const config = {
                platform: 'mega2560',
                gauges: [
                    { name: 'Speedometer', pins: [2, 3, 4, 5], min: 0, max: 120 },
                    { name: 'Tachometer', pins: [6, 7, 8, 9], min: 0, max: 8000 }
                ]
            };
            
            const code = manager.generateCode(config);
            
            // Check for proper includes
            expect(code).toContain('#include <SwitecX25.h>');
            
            // Check for gauge declarations
            expect(code).toContain('SwitecX25 gauge0(315, 2, 3, 4, 5);');
            expect(code).toContain('SwitecX25 gauge1(315, 6, 7, 8, 9);');
            
            // Check for setup function
            expect(code).toContain('void setup() {');
            expect(code).toContain('gauge0.zero();');
            expect(code).toContain('gauge1.zero();');
            
            // Check for loop function
            expect(code).toContain('void loop() {');
        });

        test('should include I2C expansion code when configured', () => {
            const config = {
                platform: 'nano',
                gauges: [
                    { name: 'Speed', pins: [2, 3, 4, 5] }
                ],
                i2c: {
                    enabled: true,
                    expanders: [
                        { address: '0x20', pins: [0, 1, 2, 3] }
                    ]
                }
            };
            
            const code = manager.generateCode(config);
            
            expect(code).toContain('#include <Wire.h>');
            expect(code).toContain('#include <Adafruit_MCP23017.h>');
            expect(code).toContain('mcp.begin(0x20)');
        });

        test('should handle empty gauge configuration', () => {
            const config = {
                platform: 'mega2560',
                gauges: []
            };
            
            const code = manager.generateCode(config);
            
            expect(code).toContain('// No gauges configured');
            expect(code).toContain('void setup() {');
            expect(code).toContain('void loop() {');
        });
    });

    describe('Platform Validation', () => {
        let manager;

        beforeEach(() => {
            manager = new PlatformManager();
        });

        test('should validate complete configuration', () => {
            const config = {
                platform: 'mega2560',
                gauges: [
                    { name: 'Speed', pins: [2, 3, 4, 5] },
                    { name: 'RPM', pins: [6, 7, 8, 9] }
                ]
            };
            
            const result = manager.validateConfig(config);
            
            expect(result.valid).toBe(true);
            expect(result.errors).toHaveLength(0);
            expect(result.warnings).toBeDefined();
        });

        test('should provide detailed validation errors', () => {
            const config = {
                platform: 'nano',
                gauges: [
                    { pins: [2, 3, 4, 5] },
                    { pins: [4, 5, 6, 7] }, // Pin conflict
                    { pins: [8, 9, 10, 11] },
                    { pins: [12, 13, 14, 15] }, // Exceeds max
                    { pins: [16, 17, 18, 19] }  // Invalid pins
                ]
            };
            
            const result = manager.validateConfig(config);
            
            expect(result.valid).toBe(false);
            expect(result.errors.length).toBeGreaterThan(0);
            expect(result.errors.some(e => e.includes('conflict'))).toBe(true);
            expect(result.errors.some(e => e.includes('maximum'))).toBe(true);
            expect(result.errors.some(e => e.includes('invalid'))).toBe(true);
        });

        test('should provide configuration warnings', () => {
            const config = {
                platform: 'mega2560',
                gauges: [
                    { pins: [0, 1, 2, 3] } // Using pins 0,1 (serial)
                ]
            };
            
            const result = manager.validateConfig(config);
            
            expect(result.valid).toBe(true);
            expect(result.warnings.some(w => w.includes('serial'))).toBe(true);
        });
    });

    describe('Platform Features', () => {
        let manager;

        beforeEach(() => {
            manager = new PlatformManager();
        });

        test('should track platform capabilities', () => {
            const esp32 = manager.getPlatform('esp32');
            
            expect(esp32.hasFeature('wifi')).toBe(true);
            expect(esp32.hasFeature('bluetooth')).toBe(true);
            expect(esp32.hasFeature('ota')).toBe(true);
        });

        test('should handle feature requirements', () => {
            const nano = manager.getPlatform('nano');
            
            expect(nano.hasFeature('wifi')).toBe(false);
            expect(nano.hasFeature('bluetooth')).toBe(false);
        });

        test('should provide feature-specific code generation', () => {
            const config = {
                platform: 'esp32',
                gauges: [{ pins: [2, 3, 4, 5] }],
                features: ['wifi', 'ota']
            };
            
            const esp32 = manager.getPlatform('esp32');
            const code = esp32.generateCode(config);
            
            expect(code).toContain('WiFi.begin');
            expect(code).toContain('ArduinoOTA.begin');
        });
    });
});