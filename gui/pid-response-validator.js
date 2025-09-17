/**
 * PID Response Validation System
 * GaugeForge Phase 2.2 - Advanced PID Management
 * 
 * Comprehensive validation system for OBD-II PID responses including:
 * - Data integrity verification using checksums and patterns
 * - Corruption detection through statistical analysis
 * - Temporal validation (rate of change analysis)
 * - Protocol-specific validation rules
 * - Automatic error correction and data recovery
 * - Performance monitoring and alerting
 */

const EventEmitter = require('events');

/**
 * Validation error types
 */
const VALIDATION_ERRORS = {
  CHECKSUM_FAILURE: 'checksum_failure',
  INVALID_FORMAT: 'invalid_format',
  OUT_OF_RANGE: 'out_of_range',
  RAPID_CHANGE: 'rapid_change',
  STUCK_VALUE: 'stuck_value',
  PROTOCOL_VIOLATION: 'protocol_violation',
  DATA_CORRUPTION: 'data_corruption',
  TIMEOUT: 'timeout',
  INVALID_LENGTH: 'invalid_length',
  MISSING_DATA: 'missing_data'
};

/**
 * Validation severity levels
 */
const SEVERITY_LEVELS = {
  LOW: 1,
  MEDIUM: 2,
  HIGH: 3,
  CRITICAL: 4
};

/**
 * Statistical analysis for data validation
 */
class DataStatistics {
  constructor(windowSize = 20) {
    this.windowSize = windowSize;
    this.values = [];
    this.timestamps = [];
    this.statistics = {};
  }

  /**
   * Add new value for statistical analysis
   */
  addValue(value, timestamp = Date.now()) {
    this.values.push(value);
    this.timestamps.push(timestamp);

    // Keep only the recent values within window
    if (this.values.length > this.windowSize) {
      this.values.shift();
      this.timestamps.shift();
    }

    // Update statistics
    this.updateStatistics();
  }

  /**
   * Update statistical measures
   */
  updateStatistics() {
    if (this.values.length === 0) {
      this.statistics = {};
      return;
    }

    const sortedValues = [...this.values].sort((a, b) => a - b);
    const sum = this.values.reduce((acc, val) => acc + val, 0);
    const mean = sum / this.values.length;
    
    let variance = 0;
    let absoluteDeviations = [];
    
    for (const value of this.values) {
      variance += Math.pow(value - mean, 2);
      absoluteDeviations.push(Math.abs(value - mean));
    }
    
    variance /= this.values.length;
    const standardDeviation = Math.sqrt(variance);
    
    // Calculate rate of change
    let rateOfChange = 0;
    if (this.values.length >= 2 && this.timestamps.length >= 2) {
      const timespan = this.timestamps[this.timestamps.length - 1] - this.timestamps[0];
      const valueChange = this.values[this.values.length - 1] - this.values[0];
      rateOfChange = timespan > 0 ? (valueChange / timespan) * 1000 : 0; // per second
    }

    this.statistics = {
      count: this.values.length,
      min: Math.min(...this.values),
      max: Math.max(...this.values),
      mean: mean,
      median: this.getMedian(sortedValues),
      mode: this.getMode(this.values),
      range: Math.max(...this.values) - Math.min(...this.values),
      variance: variance,
      standardDeviation: standardDeviation,
      rateOfChange: rateOfChange,
      outliers: this.detectOutliers(mean, standardDeviation),
      trend: this.detectTrend()
    };
  }

  /**
   * Get median value
   */
  getMedian(sortedValues) {
    const middle = Math.floor(sortedValues.length / 2);
    
    if (sortedValues.length % 2 === 0) {
      return (sortedValues[middle - 1] + sortedValues[middle]) / 2;
    }
    
    return sortedValues[middle];
  }

  /**
   * Get mode (most frequent value)
   */
  getMode(values) {
    const frequency = {};
    let maxFreq = 0;
    let mode = null;

    for (const value of values) {
      frequency[value] = (frequency[value] || 0) + 1;
      if (frequency[value] > maxFreq) {
        maxFreq = frequency[value];
        mode = value;
      }
    }

    return maxFreq > 1 ? mode : null;
  }

  /**
   * Detect outliers using standard deviation method
   */
  detectOutliers(mean, standardDeviation, threshold = 2) {
    const outliers = [];
    
    for (let i = 0; i < this.values.length; i++) {
      const value = this.values[i];
      const deviations = Math.abs(value - mean) / standardDeviation;
      
      if (deviations > threshold) {
        outliers.push({
          index: i,
          value: value,
          timestamp: this.timestamps[i],
          deviations: deviations
        });
      }
    }
    
    return outliers;
  }

  /**
   * Detect trend in data
   */
  detectTrend() {
    if (this.values.length < 3) {
      return 'insufficient_data';
    }

    const firstThird = this.values.slice(0, Math.floor(this.values.length / 3));
    const lastThird = this.values.slice(-Math.floor(this.values.length / 3));
    
    const firstAvg = firstThird.reduce((sum, val) => sum + val, 0) / firstThird.length;
    const lastAvg = lastThird.reduce((sum, val) => sum + val, 0) / lastThird.length;
    
    const changePercent = ((lastAvg - firstAvg) / firstAvg) * 100;
    
    if (Math.abs(changePercent) < 5) {
      return 'stable';
    } else if (changePercent > 5) {
      return 'increasing';
    } else {
      return 'decreasing';
    }
  }

  /**
   * Check if current value is likely valid based on history
   */
  validateValue(newValue, tolerance = 2) {
    if (this.values.length < 3) {
      return { valid: true, reason: 'insufficient_history' };
    }

    const { mean, standardDeviation } = this.statistics;
    const deviations = Math.abs(newValue - mean) / standardDeviation;

    if (deviations > tolerance) {
      return {
        valid: false,
        reason: 'statistical_outlier',
        deviations: deviations,
        expected: mean,
        tolerance: tolerance
      };
    }

    return { valid: true, deviations: deviations };
  }

  /**
   * Reset statistics
   */
  reset() {
    this.values = [];
    this.timestamps = [];
    this.statistics = {};
  }
}

/**
 * PID Response Validator
 */
class PIDResponseValidator extends EventEmitter {
  constructor(options = {}) {
    super();

    this.options = {
      statisticalWindowSize: options.statisticalWindowSize || 20,
      checksumValidation: options.checksumValidation !== false,
      temporalValidation: options.temporalValidation !== false,
      statisticalValidation: options.statisticalValidation !== false,
      maxRateOfChange: options.maxRateOfChange || {},
      validationTimeout: options.validationTimeout || 5000,
      ...options
    };

    // Data structures
    this.pidStatistics = new Map(); // PID -> DataStatistics
    this.validationRules = new Map(); // PID -> validation rules
    this.lastValidValues = new Map(); // PID -> last known good value
    this.validationHistory = new Map(); // PID -> validation results history
    this.performanceMetrics = {
      totalValidations: 0,
      failedValidations: 0,
      correctedValues: 0,
      falsePositives: 0,
      averageValidationTime: 0
    };

    // Initialize default rules
    this.initializeDefaultRules();

    console.log('PID Response Validation System initialized');
  }

  /**
   * Initialize default validation rules for common PIDs
   */
  initializeDefaultRules() {
    // Engine RPM validation
    this.setValidationRules('010C', {
      range: [0, 8000],
      maxRateOfChange: 2000, // RPM per second
      stuckValueThreshold: 10, // seconds
      checksumRequired: false,
      temporalValidation: true,
      statisticalValidation: true,
      dataFormat: /^41\s?0C\s?([0-9A-F]{2})\s?([0-9A-F]{2})$/i
    });

    // Vehicle Speed validation
    this.setValidationRules('010D', {
      range: [0, 255],
      maxRateOfChange: 50, // km/h per second
      stuckValueThreshold: 5, // seconds
      checksumRequired: false,
      temporalValidation: true,
      statisticalValidation: true,
      dataFormat: /^41\s?0D\s?([0-9A-F]{2})$/i
    });

    // Engine Load validation
    this.setValidationRules('0104', {
      range: [0, 100],
      maxRateOfChange: 30, // % per second
      stuckValueThreshold: 8, // seconds
      checksumRequired: false,
      temporalValidation: true,
      statisticalValidation: true,
      dataFormat: /^41\s?04\s?([0-9A-F]{2})$/i
    });

    // Coolant Temperature validation
    this.setValidationRules('0105', {
      range: [-40, 215],
      maxRateOfChange: 5, // degrees C per second
      stuckValueThreshold: 15, // seconds
      checksumRequired: false,
      temporalValidation: true,
      statisticalValidation: true,
      dataFormat: /^41\s?05\s?([0-9A-F]{2})$/i
    });

    // Fuel Level validation
    this.setValidationRules('012F', {
      range: [0, 100],
      maxRateOfChange: 2, // % per second
      stuckValueThreshold: 30, // seconds
      checksumRequired: false,
      temporalValidation: true,
      statisticalValidation: false, // Fuel level can be stable for long periods
      dataFormat: /^41\s?2F\s?([0-9A-F]{2})$/i
    });
  }

  /**
   * Set validation rules for a specific PID
   */
  setValidationRules(pidCode, rules) {
    const pidKey = pidCode.toUpperCase();
    this.validationRules.set(pidKey, {
      ...rules,
      pidCode: pidKey,
      createdAt: Date.now()
    });

    // Initialize statistics tracking for this PID
    if (!this.pidStatistics.has(pidKey)) {
      this.pidStatistics.set(pidKey, new DataStatistics(this.options.statisticalWindowSize));
    }

    console.log(`Validation rules set for PID ${pidKey}`);
  }

  /**
   * Comprehensive validation of PID response
   */
  async validatePIDResponse(pidCode, rawResponse, parsedValue, options = {}) {
    const startTime = Date.now();
    const pidKey = pidCode.toUpperCase();
    
    try {
      // Get validation rules
      const rules = this.validationRules.get(pidKey);
      if (!rules && !options.skipRulesCheck) {
        return this.createValidationResult(pidKey, false, 'No validation rules defined', SEVERITY_LEVELS.LOW);
      }

      // Initialize validation result
      const validation = {
        pidCode: pidKey,
        rawResponse,
        parsedValue,
        timestamp: startTime,
        valid: true,
        errors: [],
        warnings: [],
        correctedValue: null,
        confidence: 1.0,
        validationSteps: []
      };

      // Step 1: Format validation
      if (rules && rules.dataFormat) {
        const formatResult = this.validateFormat(rawResponse, rules.dataFormat);
        validation.validationSteps.push(formatResult);
        if (!formatResult.passed) {
          validation.valid = false;
          validation.errors.push({
            type: VALIDATION_ERRORS.INVALID_FORMAT,
            message: formatResult.message,
            severity: SEVERITY_LEVELS.HIGH
          });
        }
      }

      // Step 2: Range validation
      if (rules && rules.range && parsedValue !== null && parsedValue !== undefined) {
        const rangeResult = this.validateRange(parsedValue, rules.range);
        validation.validationSteps.push(rangeResult);
        if (!rangeResult.passed) {
          validation.valid = false;
          validation.errors.push({
            type: VALIDATION_ERRORS.OUT_OF_RANGE,
            message: rangeResult.message,
            severity: SEVERITY_LEVELS.MEDIUM,
            expectedRange: rules.range,
            actualValue: parsedValue
          });
        }
      }

      // Step 3: Temporal validation (rate of change)
      if (rules && rules.temporalValidation && rules.maxRateOfChange) {
        const temporalResult = await this.validateTemporal(pidKey, parsedValue, rules.maxRateOfChange);
        validation.validationSteps.push(temporalResult);
        if (!temporalResult.passed) {
          validation.errors.push({
            type: VALIDATION_ERRORS.RAPID_CHANGE,
            message: temporalResult.message,
            severity: SEVERITY_LEVELS.MEDIUM,
            rateOfChange: temporalResult.rateOfChange,
            maxAllowed: rules.maxRateOfChange
          });
          
          // Don't mark as invalid for temporal issues, but add warning
          validation.warnings.push('Rapid value change detected - may indicate sensor issue');
        }
      }

      // Step 4: Statistical validation
      if (rules && rules.statisticalValidation && parsedValue !== null) {
        const statisticalResult = this.validateStatistical(pidKey, parsedValue);
        validation.validationSteps.push(statisticalResult);
        if (!statisticalResult.passed) {
          validation.warnings.push({
            type: 'statistical_anomaly',
            message: statisticalResult.message,
            severity: SEVERITY_LEVELS.LOW,
            deviations: statisticalResult.deviations
          });
          validation.confidence *= 0.7; // Reduce confidence but don't invalidate
        }
      }

      // Step 5: Stuck value detection
      if (rules && rules.stuckValueThreshold) {
        const stuckResult = this.validateStuckValue(pidKey, parsedValue, rules.stuckValueThreshold);
        validation.validationSteps.push(stuckResult);
        if (!stuckResult.passed) {
          validation.warnings.push({
            type: VALIDATION_ERRORS.STUCK_VALUE,
            message: stuckResult.message,
            severity: SEVERITY_LEVELS.MEDIUM,
            stuckDuration: stuckResult.duration
          });
          validation.confidence *= 0.8;
        }
      }

      // Step 6: Checksum validation (if required)
      if (rules && rules.checksumRequired) {
        const checksumResult = this.validateChecksum(rawResponse);
        validation.validationSteps.push(checksumResult);
        if (!checksumResult.passed) {
          validation.valid = false;
          validation.errors.push({
            type: VALIDATION_ERRORS.CHECKSUM_FAILURE,
            message: checksumResult.message,
            severity: SEVERITY_LEVELS.HIGH
          });
        }
      }

      // Step 7: Attempt correction if validation failed
      if (!validation.valid && options.attemptCorrection !== false) {
        const correctionResult = await this.attemptCorrection(pidKey, rawResponse, parsedValue, validation.errors);
        if (correctionResult.success) {
          validation.correctedValue = correctionResult.correctedValue;
          validation.valid = true;
          validation.confidence = correctionResult.confidence;
          validation.warnings.push('Value was automatically corrected');
          this.performanceMetrics.correctedValues++;
        }
      }

      // Update statistics if value is valid
      if (validation.valid && parsedValue !== null) {
        this.updatePIDStatistics(pidKey, validation.correctedValue || parsedValue);
        this.lastValidValues.set(pidKey, {
          value: validation.correctedValue || parsedValue,
          timestamp: startTime,
          rawResponse
        });
      }

      // Update performance metrics
      this.performanceMetrics.totalValidations++;
      if (!validation.valid) {
        this.performanceMetrics.failedValidations++;
      }
      
      const validationTime = Date.now() - startTime;
      this.performanceMetrics.averageValidationTime = 
        (this.performanceMetrics.averageValidationTime + validationTime) / 2;

      // Store validation history
      this.storeValidationHistory(pidKey, validation);

      // Emit validation events
      this.emit('validationComplete', validation);
      if (!validation.valid) {
        this.emit('validationFailed', validation);
      }
      if (validation.warnings.length > 0) {
        this.emit('validationWarning', validation);
      }

      return validation;

    } catch (error) {
      console.error(`Validation error for PID ${pidCode}:`, error);
      return this.createValidationResult(pidKey, false, `Validation error: ${error.message}`, SEVERITY_LEVELS.CRITICAL);
    }
  }

  /**
   * Validate data format using regex pattern
   */
  validateFormat(rawResponse, formatPattern) {
    const result = {
      step: 'format_validation',
      passed: false,
      message: '',
      pattern: formatPattern.source
    };

    if (!rawResponse || typeof rawResponse !== 'string') {
      result.message = 'Invalid response type - expected string';
      return result;
    }

    const cleanResponse = rawResponse.replace(/\s/g, '').toUpperCase();
    
    if (formatPattern.test(cleanResponse)) {
      result.passed = true;
      result.message = 'Format validation passed';
    } else {
      result.message = `Response format does not match expected pattern: ${formatPattern.source}`;
    }

    return result;
  }

  /**
   * Validate value range
   */
  validateRange(value, expectedRange) {
    const result = {
      step: 'range_validation',
      passed: false,
      message: '',
      value,
      range: expectedRange
    };

    if (!Array.isArray(expectedRange) || expectedRange.length !== 2) {
      result.message = 'Invalid range definition';
      return result;
    }

    const [min, max] = expectedRange;
    
    if (value >= min && value <= max) {
      result.passed = true;
      result.message = `Value ${value} within expected range [${min}, ${max}]`;
    } else {
      result.message = `Value ${value} outside expected range [${min}, ${max}]`;
    }

    return result;
  }

  /**
   * Validate temporal characteristics (rate of change)
   */
  validateTemporal(pidKey, currentValue, maxRateOfChange) {
    const result = {
      step: 'temporal_validation',
      passed: true,
      message: '',
      rateOfChange: 0
    };

    const lastValue = this.lastValidValues.get(pidKey);
    if (!lastValue) {
      result.message = 'No previous value for temporal validation';
      return result;
    }

    const timeDelta = (Date.now() - lastValue.timestamp) / 1000; // seconds
    if (timeDelta === 0) {
      result.message = 'No time elapsed for rate calculation';
      return result;
    }

    const valueDelta = Math.abs(currentValue - lastValue.value);
    const rateOfChange = valueDelta / timeDelta;
    
    result.rateOfChange = rateOfChange;

    if (rateOfChange <= maxRateOfChange) {
      result.message = `Rate of change ${rateOfChange.toFixed(2)}/sec within limit ${maxRateOfChange}/sec`;
    } else {
      result.passed = false;
      result.message = `Rate of change ${rateOfChange.toFixed(2)}/sec exceeds limit ${maxRateOfChange}/sec`;
    }

    return result;
  }

  /**
   * Statistical validation using historical data
   */
  validateStatistical(pidKey, value) {
    const result = {
      step: 'statistical_validation',
      passed: true,
      message: '',
      deviations: 0
    };

    const statistics = this.pidStatistics.get(pidKey);
    if (!statistics || statistics.values.length < 5) {
      result.message = 'Insufficient historical data for statistical validation';
      return result;
    }

    const validationResult = statistics.validateValue(value, 2.5); // 2.5 standard deviations
    result.passed = validationResult.valid;
    result.deviations = validationResult.deviations || 0;

    if (validationResult.valid) {
      result.message = `Value passes statistical validation (${result.deviations.toFixed(2)} std dev)`;
    } else {
      result.message = validationResult.reason || 'Statistical validation failed';
    }

    return result;
  }

  /**
   * Validate for stuck values
   */
  validateStuckValue(pidKey, value, thresholdSeconds) {
    const result = {
      step: 'stuck_value_validation',
      passed: true,
      message: '',
      duration: 0
    };

    const statistics = this.pidStatistics.get(pidKey);
    if (!statistics || statistics.values.length < 3) {
      result.message = 'Insufficient data for stuck value detection';
      return result;
    }

    // Check if recent values are all the same
    const recentValues = statistics.values.slice(-Math.min(5, statistics.values.length));
    const allSame = recentValues.every(v => Math.abs(v - value) < 0.01);

    if (allSame && statistics.timestamps.length > 0) {
      const duration = (Date.now() - statistics.timestamps[0]) / 1000;
      result.duration = duration;

      if (duration > thresholdSeconds) {
        result.passed = false;
        result.message = `Value stuck at ${value} for ${duration.toFixed(1)} seconds`;
      } else {
        result.message = `Value stable at ${value} for ${duration.toFixed(1)} seconds`;
      }
    } else {
      result.message = 'Value changing normally';
    }

    return result;
  }

  /**
   * Validate checksum (basic implementation)
   */
  validateChecksum(rawResponse) {
    const result = {
      step: 'checksum_validation',
      passed: false,
      message: '',
      checksum: null
    };

    // This is a basic implementation - real checksum validation
    // would depend on the specific OBD protocol being used
    const cleanResponse = rawResponse.replace(/\s/g, '').toUpperCase();
    
    // For now, just check if response looks reasonable
    if (/^[0-9A-F]+$/.test(cleanResponse) && cleanResponse.length >= 6) {
      result.passed = true;
      result.message = 'Basic checksum validation passed';
    } else {
      result.message = 'Checksum validation failed - invalid hex format';
    }

    return result;
  }

  /**
   * Attempt to correct invalid values
   */
  async attemptCorrection(pidKey, rawResponse, parsedValue, errors) {
    const result = {
      success: false,
      correctedValue: null,
      confidence: 0,
      method: null
    };

    // Strategy 1: Use last known good value if available
    const lastGoodValue = this.lastValidValues.get(pidKey);
    if (lastGoodValue && Date.now() - lastGoodValue.timestamp < 5000) {
      result.correctedValue = lastGoodValue.value;
      result.confidence = 0.7;
      result.method = 'last_known_good';
      result.success = true;
      return result;
    }

    // Strategy 2: Use statistical mean if available
    const statistics = this.pidStatistics.get(pidKey);
    if (statistics && statistics.statistics.mean !== undefined) {
      result.correctedValue = statistics.statistics.mean;
      result.confidence = 0.5;
      result.method = 'statistical_mean';
      result.success = true;
      return result;
    }

    // Strategy 3: Interpolate between valid values (future enhancement)
    // This would require more sophisticated prediction algorithms

    return result;
  }

  /**
   * Update PID statistics
   */
  updatePIDStatistics(pidKey, value) {
    let statistics = this.pidStatistics.get(pidKey);
    if (!statistics) {
      statistics = new DataStatistics(this.options.statisticalWindowSize);
      this.pidStatistics.set(pidKey, statistics);
    }

    statistics.addValue(value);
  }

  /**
   * Store validation history
   */
  storeValidationHistory(pidKey, validation) {
    let history = this.validationHistory.get(pidKey);
    if (!history) {
      history = [];
      this.validationHistory.set(pidKey, history);
    }

    // Keep only recent history (last 100 validations)
    history.push({
      timestamp: validation.timestamp,
      valid: validation.valid,
      errorCount: validation.errors.length,
      warningCount: validation.warnings.length,
      confidence: validation.confidence
    });

    if (history.length > 100) {
      history.shift();
    }
  }

  /**
   * Create standard validation result
   */
  createValidationResult(pidCode, valid, message, severity) {
    return {
      pidCode: pidCode.toUpperCase(),
      valid,
      errors: valid ? [] : [{
        type: VALIDATION_ERRORS.DATA_CORRUPTION,
        message,
        severity
      }],
      warnings: [],
      timestamp: Date.now(),
      confidence: valid ? 1.0 : 0.0,
      validationSteps: []
    };
  }

  /**
   * Get validation statistics for a PID
   */
  getPIDValidationStats(pidCode) {
    const pidKey = pidCode.toUpperCase();
    const history = this.validationHistory.get(pidKey);
    const statistics = this.pidStatistics.get(pidKey);

    if (!history || history.length === 0) {
      return { error: 'No validation history found' };
    }

    const totalValidations = history.length;
    const failedValidations = history.filter(v => !v.valid).length;
    const successRate = ((totalValidations - failedValidations) / totalValidations) * 100;
    
    const avgConfidence = history.reduce((sum, v) => sum + v.confidence, 0) / totalValidations;
    
    return {
      pidCode: pidKey,
      totalValidations,
      failedValidations,
      successRate: successRate.toFixed(2),
      averageConfidence: avgConfidence.toFixed(3),
      statisticalData: statistics ? statistics.statistics : null,
      recentHistory: history.slice(-10) // Last 10 validations
    };
  }

  /**
   * Get overall system performance metrics
   */
  getPerformanceMetrics() {
    return {
      ...this.performanceMetrics,
      successRate: this.performanceMetrics.totalValidations > 0 ? 
        ((this.performanceMetrics.totalValidations - this.performanceMetrics.failedValidations) / 
         this.performanceMetrics.totalValidations * 100).toFixed(2) : 0,
      trackedPIDs: this.pidStatistics.size,
      rulesConfigured: this.validationRules.size
    };
  }

  /**
   * Reset validation system
   */
  reset() {
    this.pidStatistics.clear();
    this.lastValidValues.clear();
    this.validationHistory.clear();
    
    this.performanceMetrics = {
      totalValidations: 0,
      failedValidations: 0,
      correctedValues: 0,
      falsePositives: 0,
      averageValidationTime: 0
    };

    console.log('PID Response Validation System reset');
  }

  /**
   * Export validation rules configuration
   */
  exportConfiguration() {
    const config = {
      rules: Object.fromEntries(this.validationRules),
      options: this.options,
      exportedAt: new Date().toISOString()
    };

    return JSON.stringify(config, null, 2);
  }

  /**
   * Import validation rules configuration
   */
  importConfiguration(configJson) {
    try {
      const config = JSON.parse(configJson);
      
      if (config.rules) {
        for (const [pidCode, rules] of Object.entries(config.rules)) {
          this.setValidationRules(pidCode, rules);
        }
      }

      if (config.options) {
        Object.assign(this.options, config.options);
      }

      console.log('Validation configuration imported successfully');
      return { success: true };

    } catch (error) {
      console.error('Failed to import configuration:', error);
      return { success: false, error: error.message };
    }
  }
}

module.exports = {
  PIDResponseValidator,
  DataStatistics,
  VALIDATION_ERRORS,
  SEVERITY_LEVELS
};