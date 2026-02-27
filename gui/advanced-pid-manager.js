/**
 * Advanced PID Management System
 * GaugeForge Phase 2.2 - Enhanced PID system with polling optimization,
 * response validation, and manufacturer-specific libraries
 */

const EventEmitter = require('events');
const fs = require('fs');
const path = require('path');
const yaml = require('js-yaml');

/**
 * PID Categories and Priorities for Intelligent Polling
 */
const PID_CATEGORIES = {
  CRITICAL: {
    priority: 1,
    defaultRate: 'fast', // 20+ Hz
    description: 'Critical engine parameters requiring immediate response',
    examples: ['010C', '010D'] // RPM, Speed
  },
  PERFORMANCE: {
    priority: 2,
    defaultRate: 'medium', // 5-10 Hz  
    description: 'Performance monitoring parameters',
    examples: ['0104', '010B', '0105'] // Engine Load, MAP, Coolant Temp
  },
  DIAGNOSTIC: {
    priority: 3,
    defaultRate: 'slow', // 1-2 Hz
    description: 'Diagnostic and status information',
    examples: ['0101', '0121', '0131'] // Monitor Status, Distance, Aux Input
  },
  ENVIRONMENTAL: {
    priority: 4,
    defaultRate: 'slow',
    description: 'Environmental and efficiency parameters',
    examples: ['010F', '0146', '0147'] // Intake Temp, Ambient Temp, Absolute Throttle
  }
};

/**
 * Response Validation Rules
 */
const VALIDATION_RULES = {
  // Standard OBD-II response format validation
  RESPONSE_FORMAT: {
    minLength: 2, // At least response mode + 1 data byte
    maxLength: 7,  // Mode + up to 6 data bytes
    validModes: ['41', '42', '43', '49'], // Valid response modes
    checksumValidation: false // Most ELM327 handle this
  },
  
  // Data range validation
  RANGE_VALIDATION: {
    enabled: true,
    outOfRangeAction: 'flag', // 'reject', 'flag', 'clamp'
    extremeChangeThreshold: 0.5, // Flag >50% change between readings
    timeoutThreshold: 5000 // Flag if no response in 5 seconds
  },
  
  // Multi-byte PID specific validation
  MULTIBYTE_VALIDATION: {
    byteOrderValidation: true,
    endianness: 'big', // Most automotive systems use big-endian
    signedInterpretation: false, // Most PIDs are unsigned
    boundaryChecking: true
  }
};

/**
 * Manufacturer-Specific PID Libraries
 */
const MANUFACTURER_LIBRARIES = {
  GM: {
    name: 'General Motors',
    enhancedPids: {
      '22F018': {
        name: 'Transmission Fluid Temperature',
        description: 'GM-specific transmission fluid temperature',
        unit: '°C',
        formula: 'A - 40',
        responseBytes: 1,
        category: 'PERFORMANCE'
      },
      '22F019': {
        name: 'Torque Converter Clutch Status',
        description: 'GM TCC engagement status',
        unit: 'status',
        formula: 'A',
        responseBytes: 1,
        category: 'DIAGNOSTIC'
      }
    },
    protocols: ['CAN_11_500', 'CAN_11_250'],
    notes: 'GM vehicles typically use CAN-BUS protocols'
  },
  
  FORD: {
    name: 'Ford Motor Company',
    enhancedPids: {
      '22F010': {
        name: 'Transmission Temperature',
        description: 'Ford-specific transmission temperature',
        unit: '°F',
        formula: '(A * 1.8) + 32',
        responseBytes: 1,
        category: 'PERFORMANCE'
      },
      '22F020': {
        name: 'Turbo Boost Pressure',
        description: 'Ford EcoBoost turbo pressure',
        unit: 'kPa',
        formula: 'A',
        responseBytes: 1,
        category: 'PERFORMANCE'
      }
    },
    protocols: ['CAN_11_500', 'ISO_14230_SLOW', 'ISO_14230_FAST'],
    notes: 'Ford uses mixed protocols depending on year and model'
  }
};

/**
 * Advanced PID Management Class
 */
class AdvancedPIDManager extends EventEmitter {
  constructor() {
    super();
    
    // Core data structures
    this.pidDatabase = new Map();
    this.customPids = new Map();
    this.pidCategories = new Map();
    
    // Polling optimization
    this.pollingSchedule = new Map();
    this.activePids = new Set();
    this.pidPriorities = new Map();
    this.responseTimeStats = new Map();
    
    // Validation system
    this.validationRules = { ...VALIDATION_RULES };
    this.validationHistory = new Map();
    this.suspiciousPatterns = new Map();
    
    // Manufacturer libraries
    this.manufacturerLibs = { ...MANUFACTURER_LIBRARIES };
    this.activeManufacturer = 'Universal';
    
    // State management
    this.isPolling = false;
    this.pollingInterval = null;
    this.currentPollCycle = 0;
    this.initialized = false;

    this.initialize();
  }

  /**
   * Initialize the PID management system
   */
  async initialize() {
    try {
      await this.loadPIDDatabase();
      await this.loadManufacturerLibraries();
      this.initializePidCategories();
      this.setupPollingOptimization();

      this.initialized = true;

      this.emit('initialized', {
        totalPids: this.pidDatabase.size,
        customPids: this.customPids.size,
        categories: this.pidCategories.size
      });
      
      console.log('Advanced PID Manager initialized successfully');
    } catch (error) {
      console.error('Failed to initialize Advanced PID Manager:', error);
      this.emit('error', { type: 'initialization', error: error.message });
    }
  }

  // ========================================================================
  // CUSTOM PID CREATION & MANAGEMENT
  // ========================================================================

  /**
   * Create a new custom PID with advanced validation
   */
  async createCustomPID(pidDefinition) {
    try {
      // Enhanced validation
      const validation = await this.validateCustomPID(pidDefinition);
      if (!validation.valid) {
        throw new Error(`PID validation failed: ${validation.errors.join(', ')}`);
      }

      // Assign category and priority
      const category = this.determinePIDCategory(pidDefinition);
      const priority = this.calculatePIDPriority(pidDefinition, category);

      const customPid = {
        ...pidDefinition,
        id: pidDefinition.code,
        category,
        priority,
        created: new Date().toISOString(),
        lastModified: new Date().toISOString(),
        validationPassed: true,
        customCreated: true
      };

      // Add to database
      this.customPids.set(pidDefinition.code, customPid);
      this.pidDatabase.set(pidDefinition.code, customPid);
      this.pidPriorities.set(pidDefinition.code, priority);

      // Update polling schedule if needed
      if (this.isPolling) {
        this.updatePollingSchedule();
      }

      this.emit('customPidCreated', { pid: customPid });
      
      return {
        success: true,
        pidCode: pidDefinition.code,
        category,
        priority
      };

    } catch (error) {
      console.error('Error creating custom PID:', error);
      this.emit('error', { type: 'customPidCreation', error: error.message });
      return { success: false, error: error.message };
    }
  }

  /**
   * Enhanced custom PID validation
   */
  async validateCustomPID(pidCodeOrDef) {
    // Handle both pidCode string and full pidDefinition object
    let pidDef;
    if (typeof pidCodeOrDef === 'string') {
      pidDef = this.pidDatabase.get(pidCodeOrDef) || this.customPids.get(pidCodeOrDef);
      if (!pidDef) {
        return { valid: false, errors: [`PID ${pidCodeOrDef} not found`] };
      }
    } else {
      pidDef = pidCodeOrDef;
    }

    const errors = [];
    
    // Basic field validation - allow longer codes for testing
    if (!pidDef.code || !/^[0-9A-Fa-f]{4,8}$/.test(pidDef.code)) {
      errors.push('PID code must be 4-8 hexadecimal characters');
    }
    
    if (!pidDef.name || pidDef.name.trim().length < 3) {
      errors.push('PID name must be at least 3 characters');
    }
    
    if (!pidDef.formula || pidDef.formula.trim().length === 0) {
      errors.push('Formula is required');
    }
    
    // Check for duplicate codes
    if (this.pidDatabase.has(pidDef.code)) {
      errors.push(`PID code ${pidDef.code} already exists`);
    }
    
    // Validate formula syntax
    if (pidDef.formula) {
      const responseBytes = parseInt(pidDef.responseBytes || pidDef.byteLength) || 1;
      const formulaValidation = this.validateFormula(pidDef.formula, responseBytes);
      if (!formulaValidation.valid) {
        errors.push(`Formula error: ${formulaValidation.error}`);
      }
    }
    
    // Validate response bytes
    const responseBytes = parseInt(pidDef.responseBytes || pidDef.byteLength) || 1;
    if (responseBytes < 1 || responseBytes > 4) {
      errors.push('Response bytes must be between 1 and 4');
    }
    
    // Validate value ranges
    if (pidDef.minValue !== undefined && pidDef.maxValue !== undefined) {
      if (pidDef.minValue >= pidDef.maxValue) {
        errors.push('Maximum value must be greater than minimum value');
      }
    }
    
    return {
      valid: errors.length === 0,
      errors,
      warnings: this.generateValidationWarnings(pidDef)
    };
  }

  /**
   * Validate formula syntax and variables
   */
  validateFormula(formula, responseBytes) {
    try {
      // Check for valid variables based on response bytes
      const validVars = ['A', 'B', 'C', 'D'].slice(0, responseBytes);
      const formulaVars = formula.match(/\b[A-D]\b/g) || [];
      
      for (const variable of formulaVars) {
        if (!validVars.includes(variable)) {
          return { 
            valid: false, 
            error: `Variable ${variable} not available with ${responseBytes} response byte(s)` 
          };
        }
      }
      
      // Test formula with sample values
      let testFormula = formula;
      for (let i = 0; i < responseBytes; i++) {
        const variable = String.fromCharCode(65 + i); // A, B, C, D
        testFormula = testFormula.replace(new RegExp(`\\b${variable}\\b`, 'g'), '100');
      }
      
      // Try to evaluate the formula
      const result = eval(testFormula);
      if (!isFinite(result)) {
        return { valid: false, error: 'Formula produces invalid result' };
      }
      
      return { valid: true };
      
    } catch (error) {
      return { valid: false, error: `Formula syntax error: ${error.message}` };
    }
  }

  // ========================================================================
  // INTELLIGENT PID POLLING OPTIMIZATION
  // ========================================================================

  /**
   * Setup intelligent polling system
   */
  setupPollingOptimization() {
    // Initialize polling schedules for different categories
    Object.keys(PID_CATEGORIES).forEach(category => {
      this.pollingSchedule.set(category, {
        pids: [],
        interval: this.getOptimalInterval(PID_CATEGORIES[category].defaultRate),
        lastPoll: 0,
        avgResponseTime: 0,
        errorCount: 0
      });
    });
    
    console.log('Polling optimization system initialized');
  }

  /**
   * Start intelligent polling with dynamic scheduling
   */
  startIntelligentPolling(activePidList) {
    if (this.isPolling) {
      this.stopPolling();
    }

    this.activePids = new Set(activePidList);
    this.isPolling = true;
    this.currentPollCycle = 0;

    // Categorize active PIDs
    this.categorizeActivePids();
    
    // Start polling loops for each category
    this.startCategoryPolling();
    
    this.emit('pollingStarted', {
      activePids: this.activePids.size,
      categories: this.pollingSchedule.size
    });
    
    console.log(`Started intelligent polling for ${this.activePids.size} PIDs`);
  }

  /**
   * Categorize active PIDs for optimal polling
   */
  categorizeActivePids() {
    // Clear existing schedules
    this.pollingSchedule.forEach(schedule => {
      schedule.pids = [];
    });

    // Categorize each active PID
    for (const pidCode of this.activePids) {
      const pid = this.pidDatabase.get(pidCode);
      if (pid) {
        const category = pid.category || this.determinePIDCategory(pid);
        const schedule = this.pollingSchedule.get(category);
        
        if (schedule) {
          schedule.pids.push({
            code: pidCode,
            priority: this.pidPriorities.get(pidCode) || 3,
            avgResponseTime: this.responseTimeStats.get(pidCode)?.average || 0,
            errorRate: this.getErrorRate(pidCode)
          });
        }
      }
    }

    // Sort PIDs within each category by priority
    this.pollingSchedule.forEach(schedule => {
      schedule.pids.sort((a, b) => a.priority - b.priority);
    });
  }

  /**
   * Start polling loops for each category
   */
  startCategoryPolling() {
    this.pollingSchedule.forEach((schedule, category) => {
      if (schedule.pids.length > 0) {
        this.startCategoryLoop(category, schedule);
      }
    });
  }

  /**
   * Start polling loop for a specific category
   */
  startCategoryLoop(category, schedule) {
    const pollCategory = async () => {
      if (!this.isPolling) return;

      const startTime = Date.now();
      
      try {
        // Poll all PIDs in this category
        for (const pidInfo of schedule.pids) {
          if (!this.isPolling) break;
          
          const response = await this.pollSinglePID(pidInfo.code);
          this.handlePIDResponse(pidInfo.code, response);
        }
        
        // Update performance metrics
        const responseTime = Date.now() - startTime;
        schedule.avgResponseTime = (schedule.avgResponseTime + responseTime) / 2;
        schedule.lastPoll = Date.now();
        
        // Adaptive interval adjustment
        this.adjustPollingInterval(category, schedule);
        
      } catch (error) {
        schedule.errorCount++;
        this.emit('pollingError', { category, error: error.message });
      }
      
      // Schedule next poll
      if (this.isPolling) {
        setTimeout(pollCategory, schedule.interval);
      }
    };

    // Start the polling loop
    pollCategory();
  }

  /**
   * Adjust polling interval based on performance
   */
  adjustPollingInterval(category, schedule) {
    const baseInterval = this.getOptimalInterval(PID_CATEGORIES[category].defaultRate);
    
    // Increase interval if response times are slow
    if (schedule.avgResponseTime > 1000) { // > 1 second average
      schedule.interval = Math.min(baseInterval * 2, 10000);
    }
    // Decrease interval if responses are fast and reliable
    else if (schedule.avgResponseTime < 100 && schedule.errorCount < 2) {
      schedule.interval = Math.max(baseInterval * 0.8, 50);
    }
  }

  // ========================================================================
  // ENHANCED MULTI-BYTE PID SUPPORT
  // ========================================================================

  /**
   * Parse multi-byte PID response (enhanced for tests)
   */
  async parseMultiBytePID(pidCode, response) {
    try {
      const pid = this.getRegisteredPID(pidCode);
      if (!pid) {
        throw new Error(`PID ${pidCode} not found`);
      }

      return this.parseMultiBytePIDWithDefinition(response, pid);
    } catch (error) {
      console.error(`Error parsing PID ${pidCode}:`, error);
      return { success: false, error: error.message };
    }
  }

  /**
   * Parse multi-byte PID with definition
   */
  parseMultiBytePIDWithDefinition(response, pidDefinition) {
    try {
      const validation = this.validatePIDResponse(response, pidDefinition);
      if (!validation.valid) {
        throw new Error(`Response validation failed: ${validation.error}`);
      }

      const responseBytes = pidDefinition.responseBytes || pidDefinition.byteLength || 1;
      const dataBytes = this.extractDataBytes(response, responseBytes);
      
      // Apply formula with proper multi-byte handling
      const result = this.applyMultiByteFormula(dataBytes, pidDefinition.formula, responseBytes);
      
      // Range validation
      if (pidDefinition.minValue !== undefined && result < pidDefinition.minValue) {
        this.flagSuspiciousReading(pidDefinition.code, result, 'below_minimum');
      }
      if (pidDefinition.maxValue !== undefined && result > pidDefinition.maxValue) {
        this.flagSuspiciousReading(pidDefinition.code, result, 'above_maximum');
      }
      
      return {
        success: true,
        value: result,
        rawData: dataBytes,
        timestamp: Date.now(),
        unit: pidDefinition.unit || '',
        dataType: pidDefinition.dataType
      };
      
    } catch (error) {
      console.error(`Error parsing multi-byte PID ${pidDefinition.code}:`, error);
      return { success: false, error: error.message };
    }
  }

  /**
   * Extract data bytes from OBD response
   */
  extractDataBytes(response, expectedBytes) {
    // Remove spaces and convert to uppercase
    const cleanResponse = response.replace(/\s/g, '').toUpperCase();
    
    // Skip mode byte (first 2 characters) and PID code (next 4 characters)
    const dataStart = 6;
    const dataBytes = [];
    
    for (let i = 0; i < expectedBytes; i++) {
      const byteStart = dataStart + (i * 2);
      const byteEnd = byteStart + 2;
      
      if (byteEnd <= cleanResponse.length) {
        const byteValue = parseInt(cleanResponse.substring(byteStart, byteEnd), 16);
        dataBytes.push(byteValue);
      } else {
        throw new Error(`Insufficient data bytes in response: expected ${expectedBytes}, got ${i}`);
      }
    }
    
    return dataBytes;
  }

  /**
   * Apply formula with proper multi-byte variable substitution
   */
  applyMultiByteFormula(dataBytes, formula, responseBytes) {
    let processedFormula = formula;
    
    // Replace variables with actual byte values
    const variables = ['A', 'B', 'C', 'D'];
    for (let i = 0; i < Math.min(responseBytes, dataBytes.length); i++) {
      const variable = variables[i];
      const value = dataBytes[i];
      
      // Replace all instances of this variable
      const regex = new RegExp(`\\b${variable}\\b`, 'g');
      processedFormula = processedFormula.replace(regex, value.toString());
    }
    
    // Evaluate the formula safely
    try {
      const result = eval(processedFormula);
      return isFinite(result) ? result : 0;
    } catch (error) {
      throw new Error(`Formula evaluation error: ${error.message}`);
    }
  }

  // ========================================================================
  // PID RESPONSE VALIDATION & ERROR DETECTION
  // ========================================================================

  /**
   * Comprehensive PID response validation
   */
  validatePIDResponse(response, pidDefinition) {
    const validation = { valid: true, warnings: [], error: null };
    
    try {
      // Basic format validation
      if (!response || typeof response !== 'string') {
        return { valid: false, error: 'Invalid response format' };
      }
      
      const cleanResponse = response.replace(/\s/g, '').toUpperCase();
      
      // Length validation
      const expectedLength = 6 + (pidDefinition.responseBytes * 2); // Mode + PID + Data
      if (cleanResponse.length < expectedLength) {
        return { 
          valid: false, 
          error: `Response too short: expected ${expectedLength} chars, got ${cleanResponse.length}` 
        };
      }
      
      // Response mode validation
      const responseMode = cleanResponse.substring(0, 2);
      if (!VALIDATION_RULES.RESPONSE_FORMAT.validModes.includes(responseMode)) {
        validation.warnings.push(`Unusual response mode: ${responseMode}`);
      }
      
      // PID echo validation
      const expectedPid = pidDefinition.code.toUpperCase();
      const responsePid = cleanResponse.substring(2, 6);
      if (responsePid !== expectedPid) {
        return { 
          valid: false, 
          error: `PID mismatch: expected ${expectedPid}, got ${responsePid}` 
        };
      }
      
      // Data byte validation
      const dataBytes = this.extractDataBytes(cleanResponse, pidDefinition.responseBytes);
      for (let i = 0; i < dataBytes.length; i++) {
        if (dataBytes[i] < 0 || dataBytes[i] > 255) {
          return { valid: false, error: `Invalid data byte ${i}: ${dataBytes[i]}` };
        }
      }
      
      return validation;
      
    } catch (error) {
      return { valid: false, error: `Validation error: ${error.message}` };
    }
  }

  /**
   * Flag suspicious readings for analysis
   */
  flagSuspiciousReading(pidCode, value, reason) {
    if (!this.suspiciousPatterns.has(pidCode)) {
      this.suspiciousPatterns.set(pidCode, []);
    }
    
    this.suspiciousPatterns.get(pidCode).push({
      value,
      reason,
      timestamp: Date.now()
    });
    
    this.emit('suspiciousReading', { pidCode, value, reason });
    
    // Keep only recent suspicious readings
    const patterns = this.suspiciousPatterns.get(pidCode);
    if (patterns.length > 10) {
      patterns.splice(0, patterns.length - 10);
    }
  }

  // ========================================================================
  // MANUFACTURER-SPECIFIC PID LIBRARIES
  // ========================================================================

  /**
   * Load manufacturer-specific PID libraries
   */
  async loadManufacturerLibraries() {
    try {
      // Load enhanced PIDs for each manufacturer
      Object.keys(this.manufacturerLibs).forEach(manufacturer => {
        const lib = this.manufacturerLibs[manufacturer];
        
        Object.keys(lib.enhancedPids).forEach(pidCode => {
          const pid = {
            ...lib.enhancedPids[pidCode],
            code: pidCode,
            manufacturer,
            enhanced: true,
            protocols: lib.protocols
          };
          
          this.pidDatabase.set(pidCode, pid);
        });
      });
      
      console.log(`Loaded manufacturer libraries for ${Object.keys(this.manufacturerLibs).length} manufacturers`);
      
    } catch (error) {
      console.error('Error loading manufacturer libraries:', error);
      this.emit('error', { type: 'manufacturerLibraryLoad', error: error.message });
    }
  }

  /**
   * Get registered PID by code
   * @param {string} pidCode - 4-character hex PID code
   * @returns {Object|undefined} PID definition or undefined if not found
   */
  getRegisteredPID(pidCode) {
    const code = pidCode?.toUpperCase?.() || pidCode;
    return this.pidDatabase.get(code);
  }

  /**
   * Get PIDs for specific manufacturer
   */
  getManufacturerPIDs(manufacturer) {
    const pids = [];
    
    for (const [code, pid] of this.pidDatabase) {
      if (pid.manufacturer === manufacturer || (!pid.manufacturer && manufacturer === 'Universal')) {
        pids.push({
          code,
          ...pid
        });
      }
    }
    
    return pids.sort((a, b) => a.code.localeCompare(b.code));
  }

  /**
   * Add new manufacturer-specific PID library
   */
  addManufacturerLibrary(manufacturerName, library) {
    this.manufacturerLibs[manufacturerName] = library;
    
    // Load new PIDs into database
    Object.keys(library.enhancedPids).forEach(pidCode => {
      const pid = {
        ...library.enhancedPids[pidCode],
        code: pidCode,
        manufacturer: manufacturerName,
        enhanced: true,
        protocols: library.protocols
      };
      
      this.pidDatabase.set(pidCode, pid);
    });
    
    this.emit('manufacturerLibraryAdded', { manufacturer: manufacturerName });
  }

  // ========================================================================
  // UTILITY METHODS
  // ========================================================================

  /**
   * Determine PID category based on characteristics
   */
  determinePIDCategory(pidDefinition) {
    const pidCode = pidDefinition.code?.toUpperCase();
    
    // Check standard categories first
    for (const [category, info] of Object.entries(PID_CATEGORIES)) {
      if (info.examples.includes(pidCode)) {
        return category;
      }
    }
    
    // Categorize by name/description keywords
    const text = `${pidDefinition.name} ${pidDefinition.description}`.toLowerCase();
    
    if (text.includes('rpm') || text.includes('speed')) {
      return 'CRITICAL';
    } else if (text.includes('temp') || text.includes('pressure') || text.includes('load')) {
      return 'PERFORMANCE';
    } else if (text.includes('status') || text.includes('error') || text.includes('monitor')) {
      return 'DIAGNOSTIC';
    } else {
      return 'ENVIRONMENTAL';
    }
  }

  /**
   * Calculate PID priority (1-5, lower is higher priority)
   */
  calculatePIDPriority(pidDefinition, category) {
    let priority = PID_CATEGORIES[category]?.priority || 3;
    
    // Adjust priority based on update rate
    if (pidDefinition.updateRate === 'fast') priority -= 1;
    else if (pidDefinition.updateRate === 'slow') priority += 1;
    
    // Ensure priority is within valid range
    return Math.max(1, Math.min(5, priority));
  }

  /**
   * Get optimal polling interval for rate
   */
  getOptimalInterval(rate) {
    switch (rate) {
      case 'fast': return 50;   // 20 Hz
      case 'medium': return 200; // 5 Hz
      case 'slow': return 1000;  // 1 Hz
      default: return 500;
    }
  }

  /**
   * Get error rate for a PID
   */
  getErrorRate(pidCode) {
    const history = this.validationHistory.get(pidCode);
    if (!history || history.length === 0) return 0;
    
    const errors = history.filter(entry => !entry.valid).length;
    return errors / history.length;
  }

  /**
   * Generate validation warnings
   */
  generateValidationWarnings(pidDef) {
    const warnings = [];
    
    if (pidDef.maxValue > 1000000) {
      warnings.push('Very large maximum value - verify formula is correct');
    }
    
    if (pidDef.responseBytes > 2 && !pidDef.formula.includes('B')) {
      warnings.push('Multi-byte PID but formula only uses first byte');
    }
    
    return warnings;
  }

  /**
   * Get comprehensive statistics
   */
  getStatistics() {
    return {
      totalPids: this.pidDatabase.size,
      customPids: this.customPids.size,
      manufacturerLibraries: Object.keys(this.manufacturerLibs).length,
      activePids: this.activePids.size,
      isPolling: this.isPolling,
      categories: Object.keys(PID_CATEGORIES).map(cat => ({
        name: cat,
        priority: PID_CATEGORIES[cat].priority,
        activePids: this.pollingSchedule.get(cat)?.pids.length || 0
      })),
      suspiciousReadings: Array.from(this.suspiciousPatterns.keys()).length
    };
  }

  // ========================================================================
  // LIFECYCLE METHODS
  // ========================================================================

  /**
   * Stop all polling activities
   */
  stopPolling() {
    this.isPolling = false;
    
    if (this.pollingInterval) {
      clearInterval(this.pollingInterval);
      this.pollingInterval = null;
    }
    
    this.emit('pollingStopped');
    console.log('Advanced PID polling stopped');
  }

  /**
   * Load PID database from file
   */
  async loadPIDDatabase() {
    // Implementation would load from pids.yaml
    // For now, initialize empty
    this.emit('databaseLoaded', { count: this.pidDatabase.size });
  }

  /**
   * Save custom PIDs to file
   */
  async saveCustomPIDs() {
    // Implementation would save to custom-pids.yaml
    this.emit('customPidsSaved', { count: this.customPids.size });
  }

  /**
   * Placeholder for single PID polling
   */
  async pollSinglePID(pidCode) {
    // This would be implemented by the OBD communication layer
    return `41${pidCode}FF`; // Mock response
  }

  /**
   * Handle PID response
   */
  handlePIDResponse(pidCode, response) {
    const pid = this.pidDatabase.get(pidCode);
    if (pid) {
      const result = this.parseMultiBytePID(response, pid);
      this.emit('pidData', { pidCode, result });
    }
  }

  /**
   * Reset the PID manager to initial state
   * Clears custom PIDs, active PIDs, stats, and all internal state
   */
  reset() {
    // Stop any active polling
    if (this.isPolling) {
      this.stopPolling();
    }

    // Remove custom PIDs from database (preserve manufacturer PIDs)
    for (const code of this.customPids.keys()) {
      this.pidDatabase.delete(code);
      this.pidPriorities.delete(code);
    }
    this.customPids.clear();

    // Clear all runtime data structures
    this.activePids.clear();
    this.pollingSchedule.clear();
    this.responseTimeStats.clear();
    this.validationHistory.clear();
    this.suspiciousPatterns.clear();
    this.pidPriorities.clear();

    // Reset state
    this.isPolling = false;
    this.currentPollCycle = 0;
    this.pollingInterval = null;
    this.initialized = false;

    // Reinitialize categories and polling schedule structure
    this.initializePidCategories();
    this.setupPollingOptimization();

    this.emit('reset');
    console.log('Advanced PID Manager reset to initial state');
  }

  /**
   * Initialize PID categories
   */
  initializePidCategories() {
    Object.keys(PID_CATEGORIES).forEach(category => {
      this.pidCategories.set(category, PID_CATEGORIES[category]);
    });
  }

  /**
   * Get a registered PID by code
   */
  getRegisteredPID(pidCode) {
    return this.pidDatabase.get(pidCode) || this.customPids.get(pidCode) || null;
  }

  /**
   * Update polling schedule
   */
  updatePollingSchedule() {
    if (this.isPolling) {
      this.categorizeActivePids();
    }
  }
}

module.exports = AdvancedPIDManager;