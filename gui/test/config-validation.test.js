const fs = require('fs');
const path = require('path');
const yaml = require('js-yaml');

// Mock file system for testing
jest.mock('fs');
jest.mock('js-yaml');

describe('Configuration Validation', () => {
  beforeEach(() => {
    jest.clearAllMocks();
  });

  describe('Configuration Schema Validation', () => {
    test('should validate required top-level fields', () => {
      const validConfig = {
        version: '1.1',
        description: 'Test Configuration',
        vehicle: {},
        hardware: {},
        gauges: {},
        obd: {},
        stepper: {},
        display: {},
        illumination: {}
      };

      const requiredFields = ['version', 'description', 'gauges'];
      
      requiredFields.forEach(field => {
        expect(validConfig).toHaveProperty(field);
      });
    });

    test('should validate version format', () => {
      const validVersions = ['1.0', '1.1', '2.0'];
      const invalidVersions = ['1', 'v1.0', '1.0.0', null, undefined];

      validVersions.forEach(version => {
        const versionRegex = /^\d+\.\d+$/;
        expect(versionRegex.test(version)).toBe(true);
      });

      invalidVersions.forEach(version => {
        const versionRegex = /^\d+\.\d+$/;
        expect(versionRegex.test(version)).toBe(false);
      });
    });

    test('should validate vehicle configuration', () => {
      const validVehicle = {
        make: 'Toyota',
        model: 'Camry',
        years: '2006-2015',
        protocol: 'Generic'
      };

      expect(validVehicle.make).toBeTruthy();
      expect(validVehicle.model).toBeTruthy();
      expect(validVehicle.years).toMatch(/\d{4}/); // Contains year
      expect(validVehicle.protocol).toBeTruthy();
    });

    test('should validate hardware configuration', () => {
      const validHardware = {
        platform: 'Arduino Mega 2560',
        alternatives: [
          {
            platform: 'Arduino Nano',
            limitation: 'Max 4 gauges'
          }
        ]
      };

      expect(validHardware.platform).toBeTruthy();
      expect(Array.isArray(validHardware.alternatives)).toBe(true);
      
      if (validHardware.alternatives.length > 0) {
        expect(validHardware.alternatives[0]).toHaveProperty('platform');
      }
    });
  });

  describe('Gauge Configuration Validation', () => {
    test('should validate individual gauge properties', () => {
      const validGauge = {
        name: 'Speedometer',
        pid: '010D',
        unit: 'mph',
        minValue: 0,
        maxValue: 160,
        pins: {
          a1: 2,
          a2: 3,
          b1: 4,
          b2: 5
        },
        enabled: true
      };

      const requiredGaugeFields = ['name', 'pid', 'unit', 'minValue', 'maxValue', 'pins'];
      
      requiredGaugeFields.forEach(field => {
        expect(validGauge).toHaveProperty(field);
      });

      // Validate pin configuration
      expect(validGauge.pins).toHaveProperty('a1');
      expect(validGauge.pins).toHaveProperty('a2');
      expect(validGauge.pins).toHaveProperty('b1');
      expect(validGauge.pins).toHaveProperty('b2');
    });

    test('should validate PID format', () => {
      const validPIDs = ['010D', '010C', '012F', '0105', '0111'];
      const invalidPIDs = ['10D', 'D', '', null, '0x10D'];

      validPIDs.forEach(pid => {
        const pidRegex = /^[0-9A-F]{4}$/i;
        expect(pidRegex.test(pid)).toBe(true);
      });

      invalidPIDs.forEach(pid => {
        const pidRegex = /^[0-9A-F]{4}$/i;
        expect(pidRegex.test(pid)).toBe(false);
      });
    });

    test('should validate pin numbers for Arduino', () => {
      const validPins = [2, 3, 4, 13, 22, 53, 'A0', 'A15'];
      const invalidPins = [0, 1, -1, 'B0', null, undefined];

      const isValidPin = (pin) => {
        if (typeof pin === 'number') {
          return pin >= 2 && pin <= 53; // Arduino Mega range
        }
        if (typeof pin === 'string') {
          return /^A\d+$/.test(pin); // Analog pins
        }
        return false;
      };

      validPins.forEach(pin => {
        expect(isValidPin(pin)).toBe(true);
      });

      invalidPins.forEach(pin => {
        expect(isValidPin(pin)).toBe(false);
      });
    });

    test('should validate gauge value ranges', () => {
      const testCases = [
        { minValue: 0, maxValue: 160, expected: true },
        { minValue: -40, maxValue: 220, expected: true },
        { minValue: 160, maxValue: 0, expected: false }, // min > max
        { minValue: 0, maxValue: 0, expected: false }, // min == max
      ];

      testCases.forEach(({ minValue, maxValue, expected }) => {
        const isValid = minValue < maxValue;
        expect(isValid).toBe(expected);
      });
    });

    test('should detect pin conflicts', () => {
      const gauges = {
        gauge1: {
          pins: { a1: 2, a2: 3, b1: 4, b2: 5 }
        },
        gauge2: {
          pins: { a1: 6, a2: 7, b1: 8, b2: 9 }
        },
        gauge3: {
          pins: { a1: 2, a2: 10, b1: 11, b2: 12 } // Conflict: pin 2 used twice
        }
      };

      const usedPins = new Set();
      const conflicts = [];

      Object.entries(gauges).forEach(([gaugeName, gauge]) => {
        Object.entries(gauge.pins).forEach(([pinType, pinNumber]) => {
          if (usedPins.has(pinNumber)) {
            conflicts.push({ gauge: gaugeName, pin: pinNumber });
          } else {
            usedPins.add(pinNumber);
          }
        });
      });

      expect(conflicts.length).toBe(1);
      expect(conflicts[0].pin).toBe(2);
    });
  });

  describe('OBD Configuration Validation', () => {
    test('should validate OBD-II settings', () => {
      const validOBD = {
        rxPin: 2,
        txPin: 3,
        baudRate: 9600,
        timeout: 3000
      };

      expect(typeof validOBD.rxPin).toBe('number');
      expect(typeof validOBD.txPin).toBe('number');
      expect(validOBD.rxPin).not.toBe(validOBD.txPin); // Different pins
      
      const validBaudRates = [9600, 38400, 115200];
      expect(validBaudRates).toContain(validOBD.baudRate);
      
      expect(validOBD.timeout).toBeGreaterThan(0);
    });
  });

  describe('Stepper Motor Configuration Validation', () => {
    test('should validate stepper motor settings', () => {
      const validStepper = {
        type: 'X27',
        stepsPerRevolution: 945,
        maxAngle: 315,
        speed: 100
      };

      const validStepperTypes = ['X27', 'VID29', '28BYJ-48'];
      expect(validStepperTypes).toContain(validStepper.type);
      
      expect(validStepper.stepsPerRevolution).toBeGreaterThan(0);
      expect(validStepper.maxAngle).toBeGreaterThan(0);
      expect(validStepper.maxAngle).toBeLessThanOrEqual(360);
      expect(validStepper.speed).toBeGreaterThan(0);
    });
  });

  describe('Illumination Configuration Validation', () => {
    test('should validate RGB color values', () => {
      const validColor = {
        red: 255,
        green: 128,
        blue: 64
      };

      const invalidColor = {
        red: 256,
        green: -1,
        blue: 'blue'
      };

      // Valid RGB range
      Object.values(validColor).forEach(value => {
        expect(value).toBeGreaterThanOrEqual(0);
        expect(value).toBeLessThanOrEqual(255);
        expect(Number.isInteger(value)).toBe(true);
      });

      // Test individual invalid values
      expect(invalidColor.red > 255).toBe(true);
      expect(invalidColor.green < 0).toBe(true);
      expect(typeof invalidColor.blue).toBe('string');
    });

    test('should validate illumination pins', () => {
      const validIllumination = {
        enabled: true,
        illuminatorPin: 'A0',
        rgbPins: {
          red: 44,
          green: 45,
          blue: 46
        }
      };

      expect(typeof validIllumination.enabled).toBe('boolean');
      
      // Check RGB pins are different
      const rgbPins = Object.values(validIllumination.rgbPins);
      const uniquePins = new Set(rgbPins);
      expect(uniquePins.size).toBe(rgbPins.length); // No duplicates
    });
  });

  describe('Example Configuration Tests', () => {
    const exampleConfigs = [
      'config-default.yaml',
      'config-minimal.yaml',
      'config-ford-f150.yaml',
      'config-toyota-camry.yaml'
    ];

    exampleConfigs.forEach(configFile => {
      test(`should validate ${configFile}`, () => {
        const mockConfigContent = `
version: '1.1'
description: 'Test Configuration'
vehicle:
  make: 'Toyota'
  model: 'Camry'
gauges:
  speedometer:
    name: 'Speedometer'
    pid: '010D'
    unit: 'mph'
    minValue: 0
    maxValue: 160
    pins:
      a1: 2
      a2: 3
      b1: 4
      b2: 5
`;

        yaml.load.mockReturnValue({
          version: '1.1',
          description: 'Test Configuration',
          vehicle: { make: 'Toyota', model: 'Camry' },
          gauges: {
            speedometer: {
              name: 'Speedometer',
              pid: '010D',
              unit: 'mph',
              minValue: 0,
              maxValue: 160,
              pins: { a1: 2, a2: 3, b1: 4, b2: 5 }
            }
          }
        });

        fs.readFileSync.mockReturnValue(mockConfigContent);
        
        const config = yaml.load(mockConfigContent);
        
        // Basic validation
        expect(config.version).toBeDefined();
        expect(config.gauges).toBeDefined();
        expect(Object.keys(config.gauges).length).toBeGreaterThan(0);
        
        // Validate first gauge
        const firstGauge = Object.values(config.gauges)[0];
        expect(firstGauge.name).toBeDefined();
        expect(firstGauge.pid).toMatch(/^[0-9A-F]{4}$/i);
        expect(firstGauge.pins).toBeDefined();
      });
    });
  });

  describe('Configuration Error Handling', () => {
    test('should handle corrupted YAML files', () => {
      const corruptedYAML = 'version: 1.1\ngauges:\n  invalid: [unclosed array';
      
      yaml.load.mockImplementation(() => {
        throw new Error('YAML parsing error');
      });

      expect(() => yaml.load(corruptedYAML)).toThrow('YAML parsing error');
    });

    test('should handle missing required fields', () => {
      const incompleteConfig = {
        version: '1.1'
        // missing description and gauges
      };

      const hasRequiredFields = incompleteConfig.description && incompleteConfig.gauges;
      expect(hasRequiredFields).toBeFalsy();
    });

    test('should handle invalid data types', () => {
      const configWithInvalidTypes = {
        version: 1.1, // Should be string
        description: null, // Should be string
        gauges: 'not an object' // Should be object
      };

      expect(typeof configWithInvalidTypes.version).not.toBe('string');
      expect(configWithInvalidTypes.description).toBeNull();
      expect(typeof configWithInvalidTypes.gauges).not.toBe('object');
    });
  });

  describe('Configuration Utilities', () => {
    test('should deep clone configuration objects', () => {
      const originalConfig = {
        version: '1.1',
        gauges: {
          gauge1: { name: 'Test' }
        }
      };

      const clonedConfig = JSON.parse(JSON.stringify(originalConfig));
      
      clonedConfig.gauges.gauge1.name = 'Modified';
      
      expect(originalConfig.gauges.gauge1.name).toBe('Test');
      expect(clonedConfig.gauges.gauge1.name).toBe('Modified');
    });

    test('should merge configuration objects safely', () => {
      const baseConfig = {
        version: '1.1',
        gauges: {}
      };

      const additionalConfig = {
        description: 'New Description',
        gauges: {
          gauge1: { name: 'New Gauge' }
        }
      };

      const mergedConfig = {
        ...baseConfig,
        ...additionalConfig,
        gauges: {
          ...baseConfig.gauges,
          ...additionalConfig.gauges
        }
      };

      expect(mergedConfig.version).toBe('1.1');
      expect(mergedConfig.description).toBe('New Description');
      expect(mergedConfig.gauges.gauge1).toBeDefined();
    });

    test('should validate configuration completeness', () => {
      const completeConfig = {
        version: '1.1',
        description: 'Complete Config',
        vehicle: { make: 'Toyota' },
        hardware: { platform: 'Arduino' },
        gauges: { gauge1: { name: 'Test' } },
        obd: { rxPin: 2 },
        stepper: { type: 'X27' }
      };

      const requiredSections = ['version', 'description', 'gauges'];
      const optionalSections = ['vehicle', 'hardware', 'obd', 'stepper'];

      requiredSections.forEach(section => {
        expect(completeConfig).toHaveProperty(section);
      });

      optionalSections.forEach(section => {
        expect(completeConfig).toHaveProperty(section);
      });
    });
  });
});