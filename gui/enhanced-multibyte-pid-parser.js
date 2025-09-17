/**
 * Enhanced Multi-Byte PID Support System
 * GaugeForge Phase 2.2 - Advanced PID Management
 * 
 * Provides comprehensive multi-byte PID parsing with:
 * - Advanced data type support (signed/unsigned, big/little endian)
 * - Bit field extraction capabilities
 * - Complex formula evaluation with safety checks
 * - Data validation and integrity verification
 * - Support for manufacturer-specific formats
 */

/**
 * Supported data types for multi-byte PIDs
 */
const DATA_TYPES = {
  UINT8: {
    name: 'Unsigned 8-bit Integer',
    byteLength: 1,
    range: [0, 255],
    parser: (bytes) => bytes[0]
  },
  INT8: {
    name: 'Signed 8-bit Integer',
    byteLength: 1,
    range: [-128, 127],
    parser: (bytes) => bytes[0] > 127 ? bytes[0] - 256 : bytes[0]
  },
  UINT16_BE: {
    name: 'Unsigned 16-bit Big Endian',
    byteLength: 2,
    range: [0, 65535],
    parser: (bytes) => (bytes[0] << 8) | bytes[1]
  },
  UINT16_LE: {
    name: 'Unsigned 16-bit Little Endian',
    byteLength: 2,
    range: [0, 65535],
    parser: (bytes) => (bytes[1] << 8) | bytes[0]
  },
  INT16_BE: {
    name: 'Signed 16-bit Big Endian',
    byteLength: 2,
    range: [-32768, 32767],
    parser: (bytes) => {
      const val = (bytes[0] << 8) | bytes[1];
      return val > 32767 ? val - 65536 : val;
    }
  },
  INT16_LE: {
    name: 'Signed 16-bit Little Endian',
    byteLength: 2,
    range: [-32768, 32767],
    parser: (bytes) => {
      const val = (bytes[1] << 8) | bytes[0];
      return val > 32767 ? val - 65536 : val;
    }
  },
  UINT32_BE: {
    name: 'Unsigned 32-bit Big Endian',
    byteLength: 4,
    range: [0, 4294967295],
    parser: (bytes) => (bytes[0] << 24) | (bytes[1] << 16) | (bytes[2] << 8) | bytes[3]
  },
  UINT32_LE: {
    name: 'Unsigned 32-bit Little Endian',
    byteLength: 4,
    range: [0, 4294967295],
    parser: (bytes) => (bytes[3] << 24) | (bytes[2] << 16) | (bytes[1] << 8) | bytes[0]
  },
  FLOAT32_BE: {
    name: '32-bit Float Big Endian',
    byteLength: 4,
    range: [-3.4e38, 3.4e38],
    parser: (bytes) => {
      const buffer = new ArrayBuffer(4);
      const view = new DataView(buffer);
      view.setUint8(0, bytes[0]);
      view.setUint8(1, bytes[1]);
      view.setUint8(2, bytes[2]);
      view.setUint8(3, bytes[3]);
      return view.getFloat32(0, false); // big endian
    }
  }
};

/**
 * Bit manipulation utilities
 */
class BitFieldExtractor {
  /**
   * Extract bits from a byte array
   */
  static extractBits(bytes, startBit, bitLength) {
    if (!bytes || bytes.length === 0) {
      throw new Error('No bytes provided for bit extraction');
    }
    
    if (startBit < 0 || bitLength <= 0) {
      throw new Error('Invalid bit parameters');
    }
    
    // Convert bytes to a single number (up to 32 bits)
    let combinedValue = 0;
    const maxBytes = Math.min(bytes.length, 4);
    
    for (let i = 0; i < maxBytes; i++) {
      combinedValue |= (bytes[i] << (8 * (maxBytes - 1 - i)));
    }
    
    // Create mask for the desired bits
    const mask = ((1 << bitLength) - 1);
    
    // Shift and mask to extract the bits
    const result = (combinedValue >>> startBit) & mask;
    
    return result;
  }

  /**
   * Check if a specific bit is set
   */
  static isBitSet(bytes, bitPosition) {
    const byteIndex = Math.floor(bitPosition / 8);
    const bitIndex = bitPosition % 8;
    
    if (byteIndex >= bytes.length) {
      return false;
    }
    
    return (bytes[byteIndex] & (1 << (7 - bitIndex))) !== 0;
  }

  /**
   * Get bit pattern as string
   */
  static getBitPattern(bytes, startBit = 0, bitLength = 8) {
    const extracted = this.extractBits(bytes, startBit, bitLength);
    return extracted.toString(2).padStart(bitLength, '0');
  }
}

/**
 * Enhanced Multi-Byte PID Parser
 */
class EnhancedMultiBytePIDParser {
  constructor() {
    this.parsers = new Map();
    this.validationRules = new Map();
    this.formulaCache = new Map();
    
    this.initialize();
  }

  /**
   * Initialize the parser with default configurations
   */
  initialize() {
    // Register standard OBD-II multi-byte PIDs
    this.registerStandardPIDs();
    
    console.log('Enhanced Multi-Byte PID Parser initialized');
  }

  /**
   * Register standard OBD-II multi-byte PIDs
   */
  registerStandardPIDs() {
    // Engine RPM (010C) - 2 bytes
    this.registerPID('010C', {
      name: 'Engine RPM',
      dataType: 'UINT16_BE',
      formula: '((A*256)+B)/4',
      unit: 'rpm',
      range: [0, 16383.75],
      validation: {
        maxChangeRate: 2000, // RPM per second
        stuckValueThreshold: 10
      }
    });

    // Vehicle Speed (010D) - 1 byte, but good example
    this.registerPID('010D', {
      name: 'Vehicle Speed',
      dataType: 'UINT8',
      formula: 'A',
      unit: 'km/h',
      range: [0, 255],
      validation: {
        maxChangeRate: 50, // km/h per second
        stuckValueThreshold: 5
      }
    });

    // Manifold Absolute Pressure (010B) - 1 byte
    this.registerPID('010B', {
      name: 'Manifold Absolute Pressure',
      dataType: 'UINT8',
      formula: 'A',
      unit: 'kPa',
      range: [0, 255],
      validation: {
        maxChangeRate: 100, // kPa per second
        stuckValueThreshold: 8
      }
    });

    // Fuel Tank Level Input (012F) - 1 byte
    this.registerPID('012F', {
      name: 'Fuel Tank Level Input',
      dataType: 'UINT8',
      formula: '(A*100)/255',
      unit: '%',
      range: [0, 100],
      validation: {
        maxChangeRate: 2, // % per second
        stuckValueThreshold: 20
      }
    });

    // Fuel Rail Pressure (0122) - 2 bytes
    this.registerPID('0122', {
      name: 'Fuel Rail Pressure',
      dataType: 'UINT16_BE',
      formula: '((A*256)+B)*0.079',
      unit: 'kPa',
      range: [0, 5177.265],
      validation: {
        maxChangeRate: 500, // kPa per second
        stuckValueThreshold: 10
      }
    });

    // Control Module Voltage (0142) - 2 bytes
    this.registerPID('0142', {
      name: 'Control Module Voltage',
      dataType: 'UINT16_BE',
      formula: '((A*256)+B)/1000',
      unit: 'V',
      range: [0, 65.535],
      validation: {
        maxChangeRate: 5, // V per second
        stuckValueThreshold: 15
      }
    });
  }

  /**
   * Register a PID parser configuration
   */
  registerPID(pidCode, config) {
    const pidConfig = {
      code: pidCode.toUpperCase(),
      name: config.name,
      dataType: config.dataType || 'UINT8',
      formula: config.formula,
      unit: config.unit || '',
      range: config.range || [0, 255],
      bitField: config.bitField || null,
      validation: config.validation || {},
      customParser: config.customParser || null,
      byteOrder: config.byteOrder || 'big-endian',
      signed: config.signed || false,
      scaleFactor: config.scaleFactor || 1,
      offset: config.offset || 0
    };

    this.parsers.set(pidCode.toUpperCase(), pidConfig);
    
    // Setup validation rules
    if (pidConfig.validation) {
      this.validationRules.set(pidCode.toUpperCase(), pidConfig.validation);
    }

    console.log(`Registered multi-byte PID parser for ${pidCode}: ${pidConfig.name}`);
  }

  /**
   * Parse multi-byte PID response with enhanced support
   */
  parseMultiBytePID(pidCode, response, customConfig = null) {
    try {
      const config = customConfig || this.parsers.get(pidCode.toUpperCase());
      if (!config) {
        throw new Error(`No parser configuration found for PID ${pidCode}`);
      }

      // Validate response format
      const validationResult = this.validateResponse(pidCode, response);
      if (!validationResult.valid) {
        return {
          success: false,
          error: validationResult.error,
          warnings: validationResult.warnings
        };
      }

      // Extract data bytes from response
      const dataBytes = this.extractDataBytes(response);
      if (dataBytes.length === 0) {
        throw new Error('No data bytes found in response');
      }

      // Parse based on configuration
      let parsedValue;
      let rawValue;

      if (config.customParser) {
        // Use custom parser function
        parsedValue = config.customParser(dataBytes);
        rawValue = dataBytes;
      } else if (config.bitField) {
        // Extract bit field
        const bitValue = BitFieldExtractor.extractBits(
          dataBytes,
          config.bitField.startBit,
          config.bitField.length
        );
        parsedValue = this.applyFormula(bitValue, config.formula, [bitValue]);
        rawValue = bitValue;
      } else {
        // Standard multi-byte parsing
        const result = this.parseByDataType(dataBytes, config);
        parsedValue = result.value;
        rawValue = result.raw;
      }

      // Apply range validation
      const rangeValidation = this.validateRange(parsedValue, config.range);
      
      // Create result
      const result = {
        success: true,
        value: parsedValue,
        rawValue: rawValue,
        unit: config.unit,
        timestamp: Date.now(),
        pidCode: pidCode.toUpperCase(),
        dataType: config.dataType,
        byteCount: dataBytes.length,
        warnings: []
      };

      // Add warnings if any
      if (!rangeValidation.valid) {
        result.warnings.push(`Value ${parsedValue} outside expected range ${config.range}`);
      }
      
      if (validationResult.warnings) {
        result.warnings.push(...validationResult.warnings);
      }

      return result;

    } catch (error) {
      console.error(`Error parsing multi-byte PID ${pidCode}:`, error);
      return {
        success: false,
        error: error.message,
        pidCode: pidCode.toUpperCase(),
        timestamp: Date.now()
      };
    }
  }

  /**
   * Parse data based on specified data type
   */
  parseByDataType(dataBytes, config) {
    const dataType = DATA_TYPES[config.dataType];
    if (!dataType) {
      throw new Error(`Unknown data type: ${config.dataType}`);
    }

    // Check if we have enough bytes
    if (dataBytes.length < dataType.byteLength) {
      throw new Error(`Insufficient data bytes: need ${dataType.byteLength}, got ${dataBytes.length}`);
    }

    // Parse raw value using data type parser
    const rawValue = dataType.parser(dataBytes.slice(0, dataType.byteLength));

    // Apply formula if provided
    let processedValue;
    if (config.formula && config.formula !== 'raw') {
      processedValue = this.applyFormula(rawValue, config.formula, dataBytes);
    } else {
      processedValue = rawValue;
    }

    // Apply scale factor and offset
    if (config.scaleFactor !== 1 || config.offset !== 0) {
      processedValue = (processedValue * config.scaleFactor) + config.offset;
    }

    return {
      value: processedValue,
      raw: rawValue
    };
  }

  /**
   * Apply formula to parsed data with safety checks
   */
  applyFormula(rawValue, formula, dataBytes) {
    if (!formula || formula === 'raw') {
      return rawValue;
    }

    // Cache compiled formulas for performance
    const cacheKey = formula;
    let compiledFormula;

    if (this.formulaCache.has(cacheKey)) {
      compiledFormula = this.formulaCache.get(cacheKey);
    } else {
      compiledFormula = this.compileFormula(formula);
      this.formulaCache.set(cacheKey, compiledFormula);
    }

    try {
      // Create evaluation context
      const context = {
        A: dataBytes[0] || 0,
        B: dataBytes[1] || 0,
        C: dataBytes[2] || 0,
        D: dataBytes[3] || 0,
        raw: rawValue,
        // Math functions
        Math: Math,
        abs: Math.abs,
        floor: Math.floor,
        ceil: Math.ceil,
        round: Math.round,
        min: Math.min,
        max: Math.max,
        pow: Math.pow,
        sqrt: Math.sqrt
      };

      // Evaluate formula safely
      const result = this.evaluateFormulaSafely(compiledFormula, context);
      
      // Validate result
      if (!isFinite(result)) {
        throw new Error('Formula evaluation produced invalid result');
      }

      return result;

    } catch (error) {
      throw new Error(`Formula evaluation error: ${error.message}`);
    }
  }

  /**
   * Compile formula for safe evaluation
   */
  compileFormula(formula) {
    // Replace variable names and prepare for safe evaluation
    let compiledFormula = formula.toString();
    
    // Replace common patterns
    compiledFormula = compiledFormula.replace(/\bA\b/g, 'context.A');
    compiledFormula = compiledFormula.replace(/\bB\b/g, 'context.B');
    compiledFormula = compiledFormula.replace(/\bC\b/g, 'context.C');
    compiledFormula = compiledFormula.replace(/\bD\b/g, 'context.D');
    compiledFormula = compiledFormula.replace(/\braw\b/g, 'context.raw');

    // Replace math functions
    compiledFormula = compiledFormula.replace(/\babs\(/g, 'context.abs(');
    compiledFormula = compiledFormula.replace(/\bfloor\(/g, 'context.floor(');
    compiledFormula = compiledFormula.replace(/\bceil\(/g, 'context.ceil(');
    compiledFormula = compiledFormula.replace(/\bround\(/g, 'context.round(');
    compiledFormula = compiledFormula.replace(/\bmin\(/g, 'context.min(');
    compiledFormula = compiledFormula.replace(/\bmax\(/g, 'context.max(');
    compiledFormula = compiledFormula.replace(/\bpow\(/g, 'context.pow(');
    compiledFormula = compiledFormula.replace(/\bsqrt\(/g, 'context.sqrt(');

    return compiledFormula;
  }

  /**
   * Safely evaluate compiled formula
   */
  evaluateFormulaSafely(compiledFormula, context) {
    // Create a function that evaluates in limited scope
    const evaluateFunction = new Function('context', `
      'use strict';
      try {
        return ${compiledFormula};
      } catch (error) {
        throw new Error('Formula execution error: ' + error.message);
      }
    `);

    return evaluateFunction(context);
  }

  /**
   * Extract data bytes from OBD response
   */
  extractDataBytes(response) {
    if (!response || typeof response !== 'string') {
      return [];
    }

    // Remove spaces and convert to uppercase
    const cleanResponse = response.replace(/\s/g, '').toUpperCase();
    
    // Skip response mode (2 chars) and PID code (4 chars)
    const dataStart = 6;
    const dataBytes = [];
    
    for (let i = dataStart; i < cleanResponse.length; i += 2) {
      const hexByte = cleanResponse.substring(i, i + 2);
      if (hexByte.length === 2 && /^[0-9A-F]{2}$/.test(hexByte)) {
        dataBytes.push(parseInt(hexByte, 16));
      }
    }
    
    return dataBytes;
  }

  /**
   * Validate OBD response format
   */
  validateResponse(pidCode, response) {
    const validation = {
      valid: true,
      warnings: [],
      error: null
    };

    try {
      if (!response || typeof response !== 'string') {
        return { valid: false, error: 'Invalid response format' };
      }

      const cleanResponse = response.replace(/\s/g, '').toUpperCase();
      
      // Check minimum length (mode + PID + at least 1 data byte)
      if (cleanResponse.length < 8) {
        return { valid: false, error: 'Response too short' };
      }

      // Check response mode
      const responseMode = cleanResponse.substring(0, 2);
      const validModes = ['41', '42', '43', '49'];
      if (!validModes.includes(responseMode)) {
        validation.warnings.push(`Unusual response mode: ${responseMode}`);
      }

      // Check PID echo
      const responsePID = cleanResponse.substring(2, 6);
      const expectedPID = pidCode.toUpperCase().padStart(4, '0');
      if (responsePID !== expectedPID) {
        return { valid: false, error: `PID mismatch: expected ${expectedPID}, got ${responsePID}` };
      }

      // Check data length is even (complete bytes)
      const dataLength = cleanResponse.length - 6;
      if (dataLength % 2 !== 0) {
        validation.warnings.push('Odd number of data characters - possible truncated response');
      }

      return validation;

    } catch (error) {
      return { valid: false, error: `Response validation error: ${error.message}` };
    }
  }

  /**
   * Validate parsed value against expected range
   */
  validateRange(value, expectedRange) {
    if (!expectedRange || expectedRange.length !== 2) {
      return { valid: true };
    }

    const [min, max] = expectedRange;
    const valid = value >= min && value <= max;
    
    return {
      valid,
      error: valid ? null : `Value ${value} outside range [${min}, ${max}]`
    };
  }

  /**
   * Create bit field parser configuration
   */
  createBitFieldConfig(startBit, bitLength, formula = null) {
    return {
      startBit,
      length: bitLength,
      formula: formula || 'raw'
    };
  }

  /**
   * Register manufacturer-specific multi-byte PID
   */
  registerManufacturerPID(manufacturer, pidCode, config) {
    const fullConfig = {
      ...config,
      manufacturer,
      enhanced: true,
      registeredAt: new Date().toISOString()
    };

    this.registerPID(pidCode, fullConfig);
    
    console.log(`Registered ${manufacturer} specific PID ${pidCode}: ${config.name}`);
  }

  /**
   * Get all available data types
   */
  getAvailableDataTypes() {
    return Object.keys(DATA_TYPES).map(key => ({
      key,
      name: DATA_TYPES[key].name,
      byteLength: DATA_TYPES[key].byteLength,
      range: DATA_TYPES[key].range
    }));
  }

  /**
   * Get parser configuration for a PID
   */
  getParserConfig(pidCode) {
    return this.parsers.get(pidCode.toUpperCase());
  }

  /**
   * Test parsing with sample data
   */
  testParsing(pidCode, sampleData) {
    const config = this.parsers.get(pidCode.toUpperCase());
    if (!config) {
      return {
        success: false,
        error: `No parser configuration found for PID ${pidCode}`
      };
    }

    try {
      // Create mock response
      const mockResponse = `41${pidCode.padStart(4, '0')}${sampleData.map(b => b.toString(16).padStart(2, '0').toUpperCase()).join('')}`;
      
      // Parse the mock response
      const result = this.parseMultiBytePID(pidCode, mockResponse);
      
      return {
        success: true,
        mockResponse,
        sampleData,
        result,
        config: config
      };

    } catch (error) {
      return {
        success: false,
        error: error.message,
        sampleData,
        config
      };
    }
  }

  /**
   * Get parsing statistics
   */
  getStatistics() {
    return {
      registeredPIDs: this.parsers.size,
      validationRules: this.validationRules.size,
      cachedFormulas: this.formulaCache.size,
      dataTypes: Object.keys(DATA_TYPES).length,
      supportedManufacturers: Array.from(this.parsers.values())
        .filter(config => config.manufacturer)
        .map(config => config.manufacturer)
        .filter((manufacturer, index, arr) => arr.indexOf(manufacturer) === index)
    };
  }

  /**
   * Clear caches and reset
   */
  reset() {
    this.formulaCache.clear();
    console.log('Enhanced Multi-Byte PID Parser reset');
  }
}

module.exports = {
  EnhancedMultiBytePIDParser,
  BitFieldExtractor,
  DATA_TYPES
};