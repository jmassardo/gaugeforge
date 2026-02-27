/**
 * Tests for ValidationHelpers utility class
 */

const { ValidationHelpers } = require('../../../renderer/utils/validation-helpers');

describe('ValidationHelpers', () => {
  describe('validatePinNumber', () => {
    test('should accept valid pin numbers', () => {
      expect(ValidationHelpers.validatePinNumber(4)).toBe(true);
      expect(ValidationHelpers.validatePinNumber(53)).toBe(true);
      expect(ValidationHelpers.validatePinNumber(22)).toBe(true);
    });

    test('should reject invalid pin numbers', () => {
      expect(ValidationHelpers.validatePinNumber(1.5)).toBe(false);
      expect(ValidationHelpers.validatePinNumber('4')).toBe(false);
      expect(ValidationHelpers.validatePinNumber(0)).toBe(false);
      expect(ValidationHelpers.validatePinNumber(1)).toBe(false);
      expect(ValidationHelpers.validatePinNumber(54)).toBe(false);
      expect(ValidationHelpers.validatePinNumber(-1)).toBe(false);
    });

    test('should reject excluded pins', () => {
      expect(ValidationHelpers.validatePinNumber(2)).toBe(false); // OBD RX
      expect(ValidationHelpers.validatePinNumber(3)).toBe(false); // OBD TX
    });
  });

  describe('validatePIDFormat', () => {
    test('should accept valid PID formats', () => {
      expect(ValidationHelpers.validatePIDFormat('010C')).toBe(true);
      expect(ValidationHelpers.validatePIDFormat('ABCD')).toBe(true);
      expect(ValidationHelpers.validatePIDFormat('1234')).toBe(true);
    });

    test('should accept lowercase PIDs', () => {
      expect(ValidationHelpers.validatePIDFormat('abcd')).toBe(true);
      expect(ValidationHelpers.validatePIDFormat('01ef')).toBe(true);
    });

    test('should reject invalid PID formats', () => {
      expect(ValidationHelpers.validatePIDFormat('123')).toBe(false); // Too short
      expect(ValidationHelpers.validatePIDFormat('12345')).toBe(false); // Too long
      expect(ValidationHelpers.validatePIDFormat('01XY')).toBe(false); // Invalid characters
      expect(ValidationHelpers.validatePIDFormat(123)).toBe(false); // Not string
      expect(ValidationHelpers.validatePIDFormat('')).toBe(false); // Empty
    });
  });

  describe('validateGaugeRange', () => {
    test('should accept valid ranges', () => {
      expect(ValidationHelpers.validateGaugeRange(0, 100)).toBe(true);
      expect(ValidationHelpers.validateGaugeRange(-50, 50)).toBe(true);
      expect(ValidationHelpers.validateGaugeRange(0.1, 0.9)).toBe(true);
    });

    test('should reject invalid ranges', () => {
      expect(ValidationHelpers.validateGaugeRange(100, 0)).toBe(false); // Min > Max
      expect(ValidationHelpers.validateGaugeRange(50, 50)).toBe(false); // Equal values
      expect(ValidationHelpers.validateGaugeRange('0', '100')).toBe(false); // String values
      expect(ValidationHelpers.validateGaugeRange(NaN, 100)).toBe(false); // NaN values
      expect(ValidationHelpers.validateGaugeRange(0, Infinity)).toBe(false); // Infinite values
    });
  });

  describe('validateGaugeConfig', () => {
    const validConfig = {
      pins: [4, 5, 6, 7],
      pid: '010C',
      min: 0,
      max: 8000,
      label: 'RPM'
    };

    test('should accept valid configuration', () => {
      const result = ValidationHelpers.validateGaugeConfig(validConfig);
      expect(result.valid).toBe(true);
      expect(result.errors).toHaveLength(0);
    });

    test('should reject null or undefined config', () => {
      expect(ValidationHelpers.validateGaugeConfig(null).valid).toBe(false);
      expect(ValidationHelpers.validateGaugeConfig(undefined).valid).toBe(false);
    });

    test('should require all mandatory fields', () => {
      const incompleteConfig = { pins: [4, 5, 6, 7] };
      const result = ValidationHelpers.validateGaugeConfig(incompleteConfig);
      
      expect(result.valid).toBe(false);
      expect(result.errors).toContain('Missing required field: pid');
      expect(result.errors).toContain('Missing required field: min');
      expect(result.errors).toContain('Missing required field: max');
      expect(result.errors).toContain('Missing required field: label');
    });

    test('should validate pin array length', () => {
      const badPinConfig = { ...validConfig, pins: [4, 5, 6] };
      const result = ValidationHelpers.validateGaugeConfig(badPinConfig);
      
      expect(result.valid).toBe(false);
      expect(result.errors).toContain('X27 stepper motors require exactly 4 pins');
    });

    test('should validate individual pin numbers', () => {
      const badPinConfig = { ...validConfig, pins: [4, 5, 6, 0] };
      const result = ValidationHelpers.validateGaugeConfig(badPinConfig);
      
      expect(result.valid).toBe(false);
      expect(result.errors.some(error => error.includes('Invalid pin at index 3'))).toBe(true);
    });

    test('should validate PID format', () => {
      const badPidConfig = { ...validConfig, pid: 'INVALID' };
      const result = ValidationHelpers.validateGaugeConfig(badPidConfig);
      
      expect(result.valid).toBe(false);
      expect(result.errors).toContain('Invalid PID format: INVALID');
    });

    test('should validate gauge range', () => {
      const badRangeConfig = { ...validConfig, min: 100, max: 50 };
      const result = ValidationHelpers.validateGaugeConfig(badRangeConfig);
      
      expect(result.valid).toBe(false);
      expect(result.errors).toContain('Invalid range: min=100, max=50');
    });
  });

  describe('validatePinConflicts', () => {
    test('should accept non-conflicting pins', () => {
      const result = ValidationHelpers.validatePinConflicts([4, 5, 6, 7], [8, 9, 10, 11]);
      expect(result.valid).toBe(true);
      expect(result.errors).toHaveLength(0);
    });

    test('should detect conflicts with existing pins', () => {
      const result = ValidationHelpers.validatePinConflicts([4, 5, 6, 7], [6, 8, 9, 10]);
      expect(result.valid).toBe(false);
      expect(result.errors).toContain('Pin 6 already assigned to another gauge');
    });

    test('should detect duplicate pins in same assignment', () => {
      const result = ValidationHelpers.validatePinConflicts([4, 5, 5, 7], []);
      expect(result.valid).toBe(false);
      expect(result.errors).toContain('Pin 5 assigned multiple times in same gauge');
    });

    test('should handle invalid input types', () => {
      expect(ValidationHelpers.validatePinConflicts('not array', []).valid).toBe(false);
      expect(ValidationHelpers.validatePinConflicts([], 'not array').valid).toBe(false);
    });
  });

  describe('validateConfigFile', () => {
    const validConfig = {
      gauges: [
        {
          pins: [4, 5, 6, 7],
          pid: '010C',
          min: 0,
          max: 8000,
          label: 'RPM'
        }
      ],
      settings: {
        refreshRate: 1000
      }
    };

    test('should accept valid configuration file', () => {
      const result = ValidationHelpers.validateConfigFile(validConfig);
      expect(result.valid).toBe(true);
      expect(result.errors).toHaveLength(0);
    });

    test('should require gauges array', () => {
      const configWithoutGauges = { settings: {} };
      const result = ValidationHelpers.validateConfigFile(configWithoutGauges);
      
      expect(result.valid).toBe(false);
      expect(result.errors).toContain('Configuration must contain a gauges array');
    });

    test('should require settings object', () => {
      const configWithoutSettings = { gauges: [] };
      const result = ValidationHelpers.validateConfigFile(configWithoutSettings);
      
      expect(result.valid).toBe(false);
      expect(result.errors).toContain('Configuration must contain a settings object');
    });

    test('should detect pin conflicts across gauges', () => {
      const configWithConflicts = {
        gauges: [
          { pins: [4, 5, 6, 7], pid: '010C', min: 0, max: 8000, label: 'RPM' },
          { pins: [6, 8, 9, 10], pid: '010D', min: 0, max: 100, label: 'Load' }
        ],
        settings: { refreshRate: 1000 }
      };
      
      const result = ValidationHelpers.validateConfigFile(configWithConflicts);
      expect(result.valid).toBe(false);
      expect(result.errors.some(error => error.includes('Pin 6 already assigned'))).toBe(true);
    });

    test('should validate refresh rate range', () => {
      const configWithBadRate = {
        ...validConfig,
        settings: { refreshRate: 50 } // Too fast
      };
      
      const result = ValidationHelpers.validateConfigFile(configWithBadRate);
      expect(result.valid).toBe(false);
      expect(result.errors).toContain('Refresh rate must be between 100-5000ms');
    });
  });

  describe('sanitizeInput', () => {
    test('should remove HTML tags', () => {
      expect(ValidationHelpers.sanitizeInput('test<script>alert(1)</script>')).toBe('testscriptalert(1)/script');
      expect(ValidationHelpers.sanitizeInput('Hello <b>World</b>')).toBe('Hello bWorld/b');
    });

    test('should trim whitespace', () => {
      expect(ValidationHelpers.sanitizeInput('  test  ')).toBe('test');
    });

    test('should limit length', () => {
      const longString = 'a'.repeat(200);
      expect(ValidationHelpers.sanitizeInput(longString)).toHaveLength(100);
    });

    test('should handle non-string input', () => {
      expect(ValidationHelpers.sanitizeInput(123)).toBe('');
      expect(ValidationHelpers.sanitizeInput(null)).toBe('');
      expect(ValidationHelpers.sanitizeInput(undefined)).toBe('');
    });
  });

  describe('validateNumericRange', () => {
    test('should accept valid numbers in range', () => {
      const result = ValidationHelpers.validateNumericRange(50, 0, 100);
      expect(result.valid).toBe(true);
      expect(result.value).toBe(50);
    });

    test('should accept string numbers', () => {
      const result = ValidationHelpers.validateNumericRange('75.5', 0, 100);
      expect(result.valid).toBe(true);
      expect(result.value).toBe(75.5);
    });

    test('should reject non-numeric values', () => {
      const result = ValidationHelpers.validateNumericRange('abc', 0, 100);
      expect(result.valid).toBe(false);
      expect(result.error).toBe('Value must be a number');
    });

    test('should reject values below minimum', () => {
      const result = ValidationHelpers.validateNumericRange(-10, 0, 100);
      expect(result.valid).toBe(false);
      expect(result.error).toBe('Value must be at least 0');
    });

    test('should reject values above maximum', () => {
      const result = ValidationHelpers.validateNumericRange(150, 0, 100);
      expect(result.valid).toBe(false);
      expect(result.error).toBe('Value must be at most 100');
    });
  });
});