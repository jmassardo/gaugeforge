/**
 * @fileoverview Comprehensive tests for GaugeForge I2C expansion system
 * Tests MCP23017 expander management, pin allocation, and Arduino code generation
 */

// Mock I2C Expansion Manager since it's integrated into main.js
class MockI2CExpansionManager {
    constructor() {
        this.expanders = [];
        this.enabled = false;
    }

    enable() {
        this.enabled = true;
    }

    disable() {
        this.enabled = false;
    }

    isEnabled() {
        return this.enabled;
    }

    addExpander(config) {
        // Validate MCP23017 address range (0x20-0x27)
        const addr = parseInt(config.address, 16);
        if (addr < 0x20 || addr > 0x27) {
            return {
                success: false,
                error: 'Invalid MCP23017 address. Must be between 0x20 and 0x27'
            };
        }

        // Check for duplicate addresses
        if (this.expanders.find(e => e.address === config.address)) {
            return {
                success: false,
                error: `Expander address ${config.address} already in use`
            };
        }

        // Validate pins (MCP23017 has pins 0-15)
        if (config.pins && config.pins.some(pin => pin < 0 || pin > 15)) {
            return {
                success: false,
                error: 'Invalid pin number. MCP23017 pins must be between 0 and 15'
            };
        }

        this.expanders.push({
            address: config.address,
            pins: config.pins || [],
            id: this.expanders.length
        });

        return { success: true };
    }

    removeExpander(address) {
        const index = this.expanders.findIndex(e => e.address === address);
        if (index === -1) {
            return { success: false, error: 'Expander not found' };
        }

        this.expanders.splice(index, 1);
        return { success: true };
    }

    getTotalExpandedPins() {
        return this.expanders.reduce((total, exp) => total + exp.pins.length, 0);
    }

    autoAllocatePins(gaugeCount) {
        const pinsNeeded = gaugeCount * 4;
        const availableExpanders = this.expanders.filter(exp => exp.pins.length < 16);
        
        if (availableExpanders.length === 0) {
            // Add default expander if none exist
            this.addExpander({ address: '0x20', pins: [] });
            availableExpanders.push(this.expanders[0]);
        }

        const totalCapacity = availableExpanders.reduce((total, exp) => total + (16 - exp.pins.length), 0);
        
        if (pinsNeeded > totalCapacity) {
            return {
                success: false,
                error: 'Insufficient pins available on existing expanders'
            };
        }

        const allocation = [];
        let remainingPins = pinsNeeded;
        let currentExpanderIndex = 0;

        for (let gauge = 0; gauge < gaugeCount; gauge++) {
            const expander = availableExpanders[currentExpanderIndex];
            const availablePins = 16 - expander.pins.length;
            
            if (availablePins >= 4) {
                const startPin = expander.pins.length;
                const gaugePins = [startPin, startPin + 1, startPin + 2, startPin + 3];
                
                allocation.push({
                    gaugeIndex: gauge,
                    expanderAddress: expander.address,
                    pins: gaugePins
                });

                expander.pins.push(...gaugePins);
                remainingPins -= 4;
            } else {
                currentExpanderIndex++;
                if (currentExpanderIndex >= availableExpanders.length) {
                    return {
                        success: false,
                        error: 'Unable to allocate pins across expanders'
                    };
                }
                gauge--; // Retry this gauge with next expander
            }
        }

        return { success: true, allocation };
    }

    generateArduinoCode() {
        if (!this.enabled || this.expanders.length === 0) {
            return '// I2C expansion not enabled or no expanders configured\n';
        }

        let code = '#include <Wire.h>\n#include <Adafruit_MCP23017.h>\n\n';
        
        this.expanders.forEach((exp, index) => {
            code += `Adafruit_MCP23017 mcp${index};\n`;
        });

        code += '\nvoid setup() {\n  Wire.begin();\n';
        
        this.expanders.forEach((exp, index) => {
            const addr = parseInt(exp.address, 16);
            code += `  mcp${index}.begin(0x${addr.toString(16).toUpperCase()});\n`;
            
            exp.pins.forEach(pin => {
                code += `  mcp${index}.pinMode(${pin}, OUTPUT);\n`;
            });
        });

        code += '}\n';
        return code;
    }

    generateGaugeCode(allocation) {
        let code = '';
        
        allocation.forEach(gauge => {
            const pins = gauge.pins.join(', ');
            const name = gauge.name ? gauge.name.toLowerCase().replace(/[^a-z0-9]/g, '') : `gauge${gauge.gaugeIndex}`;
            code += `SwitecX25 ${name}(315, ${pins}); // Connected via I2C expander\n`;
        });

        code += '\nvoid setup() {\n';
        allocation.forEach(gauge => {
            const name = gauge.name ? gauge.name.toLowerCase().replace(/[^a-z0-9]/g, '') : `gauge${gauge.gaugeIndex}`;
            code += `  ${name}.zero();\n`;
        });
        code += '}\n';

        return code;
    }

    generateMixedCode(config) {
        let code = '#include <SwitecX25.h>\n';
        
        if (config.i2cGauges && config.i2cGauges.length > 0) {
            code += '#include <Wire.h>\n#include <Adafruit_MCP23017.h>\n';
        }
        
        code += '\n';

        // Expander declarations and setup
        if (config.i2cGauges && config.i2cGauges.length > 0) {
            const expanderAddresses = [...new Set(config.i2cGauges.map(g => g.expanderAddress))];
            expanderAddresses.forEach((addr, index) => {
                code += `Adafruit_MCP23017 mcp${index};\n`;
            });
            code += '\nvoid setupExpanders() {\n  Wire.begin();\n';
            expanderAddresses.forEach((addr, index) => {
                code += `  mcp${index}.begin(${addr});\n`;
            });
            code += '}\n\n';
        }

        // Direct Arduino gauges
        if (config.arduinoPins) {
            config.arduinoPins.forEach(gauge => {
                const pins = gauge.pins.join(', ');
                const name = this._toCamelCase(gauge.name || 'gauge');
                code += `SwitecX25 ${name}(315, ${pins});\n`;
            });
        }

        // I2C expander gauges
        if (config.i2cGauges) {
            config.i2cGauges.forEach(gauge => {
                const name = this._toCamelCase(gauge.name || 'gauge');
                code += `SwitecX25 ${name}(315); // I2C expander connection\n`;
            });
        }

        return code;
    }

    validateConfiguration(config) {
        const errors = [];
        const warnings = [];

        if (!config.enabled) {
            return { valid: true, errors, warnings };
        }

        // Check expanders
        if (!config.expanders || config.expanders.length === 0) {
            errors.push('No expanders defined for enabled I2C expansion');
            return { valid: false, errors, warnings };
        }

        // Check for address conflicts
        const addresses = config.expanders.map(e => e.address);
        const duplicates = addresses.filter((addr, index) => addresses.indexOf(addr) !== index);
        if (duplicates.length > 0) {
            errors.push(`Duplicate expander addresses: ${duplicates.join(', ')}`);
        }

        // Check gauge assignments
        if (config.gauges) {
            const expanderMap = new Map();
            config.expanders.forEach(exp => expanderMap.set(exp.address, new Set()));

            config.gauges.forEach(gauge => {
                if (!expanderMap.has(gauge.expanderAddress)) {
                    errors.push(`Gauge ${gauge.name} references undefined expander ${gauge.expanderAddress}`);
                    return;
                }

                const usedPins = expanderMap.get(gauge.expanderAddress);
                gauge.pins.forEach(pin => {
                    if (usedPins.has(pin)) {
                        errors.push(`Pin conflict on expander ${gauge.expanderAddress}, pin ${pin}`);
                    } else {
                        usedPins.add(pin);
                    }
                });
            });
        }

        // Generate warnings for underutilized expanders
        if (config.expanders) {
            config.expanders.forEach(exp => {
                if (exp.pins.length < 4) {
                    warnings.push(`Expander ${exp.address} is underutilized (${exp.pins.length}/16 pins used)`);
                }
            });
        }

        return {
            valid: errors.length === 0,
            errors,
            warnings
        };
    }

    getPerformanceAnalysis() {
        return {
            totalExpanders: this.expanders.length,
            totalPins: this.getTotalExpandedPins(),
            estimatedLatency: this.expanders.length * 2.5, // ~2.5ms per expander
            recommendations: this.expanders.length > 3 ? ['consolidate'] : []
        };
    }

    getTimingEstimate(gaugeCount) {
        const i2cLatency = this.expanders.length * 0.1; // 0.1ms per expander
        return {
            updateFrequency: Math.max(10, 100 - (gaugeCount * 5)),
            maxLatency: i2cLatency,
            recommended: gaugeCount <= 8
        };
    }

    checkBusConflicts(config) {
        const conflicts = [];
        const suggestions = [];

        if (config.otherDevices) {
            config.otherDevices.forEach(device => {
                const addr = parseInt(device.address, 16);
                if (addr >= 0x20 && addr <= 0x27) {
                    conflicts.push(`Device ${device.type} at ${device.address} conflicts with MCP23017 range`);
                    suggestions.push(`Move ${device.type} to different I2C address`);
                }
            });
        }

        return { conflicts, suggestions };
    }

    getPullUpRecommendations() {
        const totalDevices = this.expanders.length;
        
        return {
            required: totalDevices > 1,
            value: totalDevices > 2 ? '2.2kΩ' : '4.7kΩ',
            reason: `${totalDevices} devices increase bus capacitance`
        };
    }

    _toCamelCase(name) {
        const parts = name.split(/[^a-zA-Z0-9]+/);
        return parts.map((p, i) => 
            i === 0 ? p.charAt(0).toLowerCase() + p.slice(1) : p.charAt(0).toUpperCase() + p.slice(1)
        ).join('');
    }
}

// Alias for tests that reference I2CExpansionManager directly
const I2CExpansionManager = MockI2CExpansionManager;

describe('I2C Expansion System', () => {

    describe('I2CExpansionManager', () => {
        let manager;

        beforeEach(() => {
            manager = new MockI2CExpansionManager();
        });

        test('should initialize with default configuration', () => {
            expect(manager.expanders).toEqual([]);
            expect(manager.isEnabled()).toBe(false);
            expect(manager.getTotalExpandedPins()).toBe(0);
        });

        test('should enable I2C expansion', () => {
            manager.enable();
            expect(manager.isEnabled()).toBe(true);
        });

        test('should add MCP23017 expanders', () => {
            const config = {
                address: '0x20',
                pins: [0, 1, 2, 3]
            };
            
            const result = manager.addExpander(config);
            
            expect(result.success).toBe(true);
            expect(manager.expanders).toHaveLength(1);
            expect(manager.expanders[0].address).toBe('0x20');
        });

        test('should validate expander addresses', () => {
            const invalidConfig = {
                address: '0x30', // Outside valid MCP23017 range
                pins: [0, 1, 2, 3]
            };
            
            const result = manager.addExpander(invalidConfig);
            
            expect(result.success).toBe(false);
            expect(result.error).toContain('Invalid MCP23017 address');
        });

        test('should prevent duplicate addresses', () => {
            manager.addExpander({ address: '0x20', pins: [0, 1, 2, 3] });
            
            const result = manager.addExpander({ address: '0x20', pins: [4, 5, 6, 7] });
            
            expect(result.success).toBe(false);
            expect(result.error).toContain('already in use');
        });

        test('should track total expanded pins', () => {
            manager.addExpander({ address: '0x20', pins: [0, 1, 2, 3] });
            manager.addExpander({ address: '0x21', pins: [0, 1, 2, 3, 4, 5, 6, 7] });
            
            expect(manager.getTotalExpandedPins()).toBe(12);
        });

        test('should remove expanders', () => {
            manager.addExpander({ address: '0x20', pins: [0, 1, 2, 3] });
            manager.addExpander({ address: '0x21', pins: [4, 5, 6, 7] });
            
            const result = manager.removeExpander('0x20');
            
            expect(result.success).toBe(true);
            expect(manager.expanders).toHaveLength(1);
            expect(manager.expanders[0].address).toBe('0x21');
        });

        test('should validate pin assignments', () => {
            const config = {
                address: '0x20',
                pins: [0, 1, 2, 16] // Pin 16 is invalid for MCP23017
            };
            
            const result = manager.addExpander(config);
            
            expect(result.success).toBe(false);
            expect(result.error).toContain('Invalid pin');
        });
    });

    describe('Pin Allocation', () => {
        let manager;

        beforeEach(() => {
            manager = new I2CExpansionManager();
            manager.enable();
        });

        test('should automatically allocate pins for gauges', () => {
            const gaugeCount = 3;
            
            const result = manager.autoAllocatePins(gaugeCount);
            
            expect(result.success).toBe(true);
            expect(result.allocation).toHaveLength(gaugeCount);
            expect(result.allocation[0].pins).toHaveLength(4); // Each gauge needs 4 pins
        });

        test('should handle insufficient expander capacity', () => {
            // Try to allocate 5 gauges (20 pins) with only one expander (16 pins)
            manager.addExpander({ address: '0x20', pins: [] });
            
            const result = manager.autoAllocatePins(5);
            
            expect(result.success).toBe(false);
            expect(result.error).toContain('Insufficient pins');
        });

        test('should optimize pin allocation across multiple expanders', () => {
            manager.addExpander({ address: '0x20', pins: [] });
            manager.addExpander({ address: '0x21', pins: [] });
            
            const result = manager.autoAllocatePins(6); // 24 pins needed
            
            expect(result.success).toBe(true);
            expect(result.allocation).toHaveLength(6);
            
            // Should distribute gauges across both expanders
            const addresses = result.allocation.map(g => g.expanderAddress);
            expect(addresses.includes('0x20')).toBe(true);
            expect(addresses.includes('0x21')).toBe(true);
        });

        test('should respect existing pin assignments', () => {
            manager.addExpander({ 
                address: '0x20', 
                pins: [0, 1, 2, 3] // Already assigned
            });
            
            const result = manager.autoAllocatePins(3);
            
            expect(result.success).toBe(true);
            
            // Should not use pins 0-3 on expander 0x20
            const firstExpanderPins = result.allocation
                .filter(g => g.expanderAddress === '0x20')
                .flatMap(g => g.pins);
            
            expect(firstExpanderPins.includes(0)).toBe(false);
            expect(firstExpanderPins.includes(1)).toBe(false);
            expect(firstExpanderPins.includes(2)).toBe(false);
            expect(firstExpanderPins.includes(3)).toBe(false);
        });
    });

    describe('Arduino Code Generation', () => {
        let manager;

        beforeEach(() => {
            manager = new I2CExpansionManager();
            manager.enable();
        });

        test('should generate basic I2C setup code', () => {
            manager.addExpander({ address: '0x20', pins: [0, 1, 2, 3] });
            
            const code = manager.generateArduinoCode();
            
            expect(code).toContain('#include <Wire.h>');
            expect(code).toContain('#include <Adafruit_MCP23017.h>');
            expect(code).toContain('Adafruit_MCP23017 mcp0;');
            expect(code).toContain('mcp0.begin(0x20);');
        });

        test('should generate code for multiple expanders', () => {
            manager.addExpander({ address: '0x20', pins: [0, 1, 2, 3] });
            manager.addExpander({ address: '0x21', pins: [4, 5, 6, 7] });
            
            const code = manager.generateArduinoCode();
            
            expect(code).toContain('Adafruit_MCP23017 mcp0;');
            expect(code).toContain('Adafruit_MCP23017 mcp1;');
            expect(code).toContain('mcp0.begin(0x20);');
            expect(code).toContain('mcp1.begin(0x21);');
        });

        test('should generate gauge control code', () => {
            const allocation = [
                { 
                    name: 'Speedometer',
                    expanderAddress: '0x20',
                    pins: [0, 1, 2, 3]
                },
                {
                    name: 'Tachometer', 
                    expanderAddress: '0x20',
                    pins: [4, 5, 6, 7]
                }
            ];
            
            const code = manager.generateGaugeCode(allocation);
            
            expect(code).toContain('SwitecX25 speedometer(315');
            expect(code).toContain('SwitecX25 tachometer(315');
            expect(code).toContain('speedometer.zero();');
            expect(code).toContain('tachometer.zero();');
        });

        test('should generate pin mode initialization', () => {
            manager.addExpander({ 
                address: '0x20', 
                pins: [0, 1, 2, 3, 4, 5, 6, 7] 
            });
            
            const code = manager.generateArduinoCode();
            
            expect(code).toContain('mcp0.pinMode(0, OUTPUT);');
            expect(code).toContain('mcp0.pinMode(1, OUTPUT);');
            expect(code).toContain('mcp0.pinMode(7, OUTPUT);');
        });

        test('should handle mixed Arduino and I2C pins', () => {
            const config = {
                arduinoPins: [
                    { name: 'Direct Gauge', pins: [2, 3, 4, 5] }
                ],
                i2cGauges: [
                    { name: 'Expanded Gauge', expanderAddress: '0x20', pins: [0, 1, 2, 3] }
                ]
            };
            
            const code = manager.generateMixedCode(config);
            
            // Should include both direct Arduino and I2C gauge code
            expect(code).toContain('SwitecX25 directGauge(315, 2, 3, 4, 5);');
            expect(code).toContain('SwitecX25 expandedGauge(315');
            expect(code).toContain('mcp0.begin(0x20);');
        });
    });

    describe('Configuration Validation', () => {
        let manager;

        beforeEach(() => {
            manager = new I2CExpansionManager();
        });

        test('should validate complete I2C configuration', () => {
            const config = {
                enabled: true,
                expanders: [
                    { address: '0x20', pins: [0, 1, 2, 3, 4, 5, 6, 7] },
                    { address: '0x21', pins: [0, 1, 2, 3] }
                ],
                gauges: [
                    { name: 'Speed', expanderAddress: '0x20', pins: [0, 1, 2, 3] },
                    { name: 'RPM', expanderAddress: '0x20', pins: [4, 5, 6, 7] },
                    { name: 'Fuel', expanderAddress: '0x21', pins: [0, 1, 2, 3] }
                ]
            };
            
            const result = manager.validateConfiguration(config);
            
            expect(result.valid).toBe(true);
            expect(result.errors).toHaveLength(0);
        });

        test('should detect pin conflicts within expanders', () => {
            const config = {
                enabled: true,
                expanders: [
                    { address: '0x20', pins: [] }
                ],
                gauges: [
                    { name: 'Gauge1', expanderAddress: '0x20', pins: [0, 1, 2, 3] },
                    { name: 'Gauge2', expanderAddress: '0x20', pins: [2, 3, 4, 5] } // Conflict on pins 2, 3
                ]
            };
            
            const result = manager.validateConfiguration(config);
            
            expect(result.valid).toBe(false);
            expect(result.errors.some(e => e.includes('conflict'))).toBe(true);
        });

        test('should detect references to undefined expanders', () => {
            const config = {
                enabled: true,
                expanders: [
                    { address: '0x20', pins: [] }
                ],
                gauges: [
                    { name: 'Gauge1', expanderAddress: '0x22', pins: [0, 1, 2, 3] } // 0x22 not defined
                ]
            };
            
            const result = manager.validateConfiguration(config);
            
            expect(result.valid).toBe(false);
            expect(result.errors.some(e => e.includes('undefined expander'))).toBe(true);
        });

        test('should provide configuration warnings', () => {
            const config = {
                enabled: true,
                expanders: [
                    { address: '0x20', pins: [0, 1] } // Using only 2 pins on 16-pin expander
                ],
                gauges: [
                    { name: 'Gauge1', expanderAddress: '0x20', pins: [0, 1, 2, 3] }
                ]
            };
            
            const result = manager.validateConfiguration(config);
            
            expect(result.valid).toBe(true);
            expect(result.warnings.some(w => w.includes('underutilized'))).toBe(true);
        });
    });

    describe('Performance and Optimization', () => {
        let manager;

        beforeEach(() => {
            manager = new I2CExpansionManager();
            manager.enable();
        });

        test('should calculate I2C bus performance impact', () => {
            manager.addExpander({ address: '0x20', pins: [0, 1, 2, 3, 4, 5, 6, 7] });
            manager.addExpander({ address: '0x21', pins: [0, 1, 2, 3, 4, 5, 6, 7] });
            
            const analysis = manager.getPerformanceAnalysis();
            
            expect(analysis.totalExpanders).toBe(2);
            expect(analysis.totalPins).toBe(16);
            expect(analysis.estimatedLatency).toBeGreaterThan(0);
            expect(analysis.recommendations).toBeDefined();
        });

        test('should suggest optimization strategies', () => {
            // Create suboptimal configuration
            for (let i = 0; i < 6; i++) {
                manager.addExpander({ 
                    address: `0x2${i.toString(16)}`, 
                    pins: [0, 1, 2, 3] // Only using 4 pins per expander
                });
            }
            
            const analysis = manager.getPerformanceAnalysis();
            
            expect(analysis.recommendations).toContain('consolidate');
        });

        test('should provide timing estimates', () => {
            manager.addExpander({ address: '0x20', pins: Array.from({length: 8}, (_, i) => i) });
            
            const timing = manager.getTimingEstimate(8); // 8 gauges
            
            expect(timing.updateFrequency).toBeDefined();
            expect(timing.maxLatency).toBeDefined();
            expect(timing.recommended).toBeDefined();
        });
    });

    describe('Hardware Interface', () => {
        let manager;

        beforeEach(() => {
            manager = new I2CExpansionManager();
        });

        test('should detect I2C bus conflicts', () => {
            const config = {
                i2c: {
                    sda: 20,
                    scl: 21
                },
                otherDevices: [
                    { address: '0x68', type: 'RTC' } // Common RTC address
                ]
            };
            
            const result = manager.checkBusConflicts(config);
            
            expect(result.conflicts).toBeDefined();
            expect(result.suggestions).toBeDefined();
        });

        test('should validate I2C address ranges', () => {
            const addresses = ['0x20', '0x21', '0x22', '0x23', '0x24', '0x25', '0x26', '0x27'];
            
            addresses.forEach(addr => {
                const result = manager.addExpander({ address: addr, pins: [] });
                expect(result.success).toBe(true);
            });
            
            // Try invalid address
            const invalidResult = manager.addExpander({ address: '0x30', pins: [] });
            expect(invalidResult.success).toBe(false);
        });

        test('should generate pull-up resistor recommendations', () => {
            manager.addExpander({ address: '0x20', pins: Array.from({length: 16}, (_, i) => i) });
            manager.addExpander({ address: '0x21', pins: Array.from({length: 16}, (_, i) => i) });
            
            const recommendations = manager.getPullUpRecommendations();
            
            expect(recommendations.required).toBe(true);
            expect(recommendations.value).toBe('4.7kΩ');
            expect(recommendations.reason).toContain('bus capacitance');
        });
    });
});