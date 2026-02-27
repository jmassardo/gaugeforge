/**
 * Validation Helper Utilities
 * 
 * Pure utility functions for input validation.
 * Extracted from renderer/script.js to improve maintainability and testability.
 */

'use strict';

class ValidationHelpers {
  /**
   * Validate Arduino pin number for X27 stepper motors
   * @param {any} pin - Pin value to validate
   * @returns {boolean} True if valid pin number
   */
  static validatePinNumber(pin) {
    // Must be integer between 2-53 for Arduino Mega
    // Exclude pins 0,1 (Serial) and OBD pins
    if (!Number.isInteger(pin)) {
      return false;
    }
    
    const excludedPins = [0, 1, 2, 3]; // Serial and OBD pins
    return pin >= 2 && pin <= 53 && !excludedPins.includes(pin);
  }

  /**
   * Validate OBD-II PID format
   * @param {string} pid - PID string to validate
   * @returns {boolean} True if valid PID format
   */
  static validatePIDFormat(pid) {
    if (typeof pid !== 'string') {
      return false;
    }
    // Standard OBD-II PID: 4 hex characters
    return /^[0-9A-F]{4}$/i.test(pid);
  }

  /**
   * Validate gauge value range
   * @param {number} min - Minimum value
   * @param {number} max - Maximum value
   * @returns {boolean} True if valid range
   */
  static validateGaugeRange(min, max) {
    return typeof min === 'number' && 
           typeof max === 'number' && 
           Number.isFinite(min) && 
           Number.isFinite(max) &&
           min < max;
  }

  /**
   * Validate gauge configuration object
   * @param {Object} config - Gauge configuration
   * @returns {Object} Validation result with errors
   */
  static validateGaugeConfig(config) {
    const errors = [];
    
    if (!config || typeof config !== 'object') {
      return { valid: false, errors: ['Configuration must be an object'] };
    }

    // Required fields
    const required = ['pins', 'pid', 'min', 'max', 'label'];
    required.forEach(field => {
      if (!(field in config)) {
        errors.push(`Missing required field: ${field}`);
      }
    });

    // Pin validation
    if (config.pins) {
      if (!Array.isArray(config.pins)) {
        errors.push('Pins must be an array');
      } else if (config.pins.length !== 4) {
        errors.push('X27 stepper motors require exactly 4 pins');
      } else {
        config.pins.forEach((pin, index) => {
          if (!this.validatePinNumber(pin)) {
            errors.push(`Invalid pin at index ${index}: ${pin}`);
          }
        });
      }
    }

    // PID validation
    if (config.pid && !this.validatePIDFormat(config.pid)) {
      errors.push(`Invalid PID format: ${config.pid}`);
    }

    // Range validation
    if (config.min !== undefined && config.max !== undefined) {
      if (!this.validateGaugeRange(config.min, config.max)) {
        errors.push(`Invalid range: min=${config.min}, max=${config.max}`);
      }
    }

    // Label validation
    if (config.label && typeof config.label !== 'string') {
      errors.push('Label must be a string');
    }

    return {
      valid: errors.length === 0,
      errors
    };
  }

  /**
   * Validate pin assignment doesn't conflict with existing pins
   * @param {Array<number>} newPins - Pins to assign
   * @param {Array<number>} usedPins - Already assigned pins
   * @returns {Object} Validation result
   */
  static validatePinConflicts(newPins, usedPins = []) {
    const conflicts = [];
    
    if (!Array.isArray(newPins)) {
      return { valid: false, errors: ['New pins must be an array'] };
    }

    if (!Array.isArray(usedPins)) {
      return { valid: false, errors: ['Used pins must be an array'] };
    }

    // Check for self-conflicts (duplicate pins in new assignment)
    const pinCounts = {};
    newPins.forEach(pin => {
      pinCounts[pin] = (pinCounts[pin] || 0) + 1;
      if (pinCounts[pin] > 1) {
        conflicts.push(`Pin ${pin} assigned multiple times in same gauge`);
      }
    });

    // Check for conflicts with existing assignments
    newPins.forEach(pin => {
      if (usedPins.includes(pin)) {
        conflicts.push(`Pin ${pin} already assigned to another gauge`);
      }
    });

    return {
      valid: conflicts.length === 0,
      errors: conflicts
    };
  }

  /**
   * Validate configuration file structure
   * @param {Object} config - Complete configuration object
   * @returns {Object} Validation result
   */
  static validateConfigFile(config) {
    const errors = [];
    
    if (!config || typeof config !== 'object') {
      return { valid: false, errors: ['Invalid configuration format'] };
    }

    // Check required top-level structure
    if (!config.gauges || !Array.isArray(config.gauges)) {
      errors.push('Configuration must contain a gauges array');
    }

    if (!config.settings || typeof config.settings !== 'object') {
      errors.push('Configuration must contain a settings object');
    }

    // Validate each gauge
    const allUsedPins = [];
    if (config.gauges) {
      config.gauges.forEach((gauge, index) => {
        const gaugeValidation = this.validateGaugeConfig(gauge);
        if (!gaugeValidation.valid) {
          errors.push(`Gauge ${index}: ${gaugeValidation.errors.join(', ')}`);
        }

        // Collect pins for conflict checking
        if (gauge.pins && Array.isArray(gauge.pins)) {
          const conflictCheck = this.validatePinConflicts(gauge.pins, allUsedPins);
          if (!conflictCheck.valid) {
            errors.push(`Gauge ${index}: ${conflictCheck.errors.join(', ')}`);
          }
          allUsedPins.push(...gauge.pins);
        }
      });
    }

    // Validate settings
    if (config.settings) {
      if (config.settings.refreshRate && 
          (!Number.isInteger(config.settings.refreshRate) || 
           config.settings.refreshRate < 100 || 
           config.settings.refreshRate > 5000)) {
        errors.push('Refresh rate must be between 100-5000ms');
      }
    }

    return {
      valid: errors.length === 0,
      errors,
      warnings: [] // Could add warnings for non-critical issues
    };
  }

  /**
   * Sanitize user input for safe display
   * @param {string} input - User input to sanitize
   * @returns {string} Sanitized string
   */
  static sanitizeInput(input) {
    if (typeof input !== 'string') {
      return '';
    }
    
    return input
      .replace(/[<>]/g, '') // Remove potential HTML
      .trim()
      .substring(0, 100); // Limit length
  }

  /**
   * Validate numeric input within range
   * @param {any} value - Value to validate
   * @param {number} min - Minimum allowed value
   * @param {number} max - Maximum allowed value
   * @returns {Object} Validation result
   */
  static validateNumericRange(value, min, max) {
    const num = parseFloat(value);
    
    if (isNaN(num)) {
      return { valid: false, error: 'Value must be a number' };
    }
    
    if (num < min) {
      return { valid: false, error: `Value must be at least ${min}` };
    }
    
    if (num > max) {
      return { valid: false, error: `Value must be at most ${max}` };
    }
    
    return { valid: true, value: num };
  }
}

// For Node.js testing environment
if (typeof module !== 'undefined' && module.exports) {
  module.exports = { ValidationHelpers };
}

// For browser environment
if (typeof window !== 'undefined') {
  window.ValidationHelpers = ValidationHelpers;
}