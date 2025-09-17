/**
 * GaugeForge Calculated PID Manager
 * Phase 2.1 - Calculated/Virtual PID System
 * 
 * Manages calculated PIDs, evaluates formulas, and integrates with the live data system.
 * Provides common automotive calculations and supports custom formula creation.
 */

const FormulaEngine = require('./formula-engine');
const { COMMON_FORMULAS, CALCULATED_PID_SCHEMA, INTEGRATION_POINTS } = require('./calculated-pid-architecture');
const EventEmitter = require('events');

class CalculatedPIDManager extends EventEmitter {
  constructor() {
    super();
    
    this.formulaEngine = new FormulaEngine();
    this.calculatedPids = new Map();
    this.pidDependencies = new Map();
    this.evaluationOrder = [];
    this.lastValues = new Map();
    this.errorCounts = new Map();
    
    // Load common formulas
    this.loadCommonFormulas();
  }

  // ========================================================================
  // INITIALIZATION & SETUP
  // ========================================================================

  /**
   * Load common formula library
   */
  loadCommonFormulas() {
    for (const [key, formula] of Object.entries(COMMON_FORMULAS)) {
      this.addCalculatedPID({
        id: formula.id,
        name: formula.name,
        description: formula.description,
        category: formula.category,
        type: 'UNIT_CONVERSION', // Most common formulas are unit conversions
        formula: formula.formula,
        inputs: formula.inputs,
        output: formula.output,
        metadata: {
          author: 'GaugeForge',
          version: '1.0.0',
          created: new Date().toISOString(),
          isCommon: true,
          example: formula.example
        }
      });
    }

    this.emit('commonFormulasLoaded', { count: Object.keys(COMMON_FORMULAS).length });
  }

  // ========================================================================
  // CALCULATED PID MANAGEMENT
  // ========================================================================

  /**
   * Add a new calculated PID
   */
  addCalculatedPID(pidDefinition) {
    // Validate PID definition
    const validation = this.validatePIDDefinition(pidDefinition);
    if (!validation.valid) {
      throw new Error(`Invalid PID definition: ${validation.error}`);
    }

    // Validate formula syntax
    const formulaValidation = this.formulaEngine.validate(pidDefinition.formula);
    if (!formulaValidation.valid) {
      throw new Error(`Invalid formula: ${formulaValidation.error}`);
    }

    // Extract and validate dependencies
    const dependencies = this.extractDependencies(pidDefinition);
    
    // Store PID definition
    this.calculatedPids.set(pidDefinition.id, {
      ...pidDefinition,
      dependencies: dependencies,
      lastEvaluated: null,
      lastResult: null,
      evaluationCount: 0,
      errorCount: 0
    });

    // Update dependency mapping
    this.pidDependencies.set(pidDefinition.id, dependencies);

    // Recalculate evaluation order
    this.updateEvaluationOrder();

    this.emit('pidAdded', { id: pidDefinition.id, name: pidDefinition.name });
    
    return pidDefinition.id;
  }

  /**
   * Remove calculated PID
   */
  removeCalculatedPID(pidId) {
    if (!this.calculatedPids.has(pidId)) {
      throw new Error(`Calculated PID '${pidId}' not found`);
    }

    // Check if other PIDs depend on this one
    const dependents = this.findDependentPIDs(pidId);
    if (dependents.length > 0) {
      throw new Error(`Cannot remove PID '${pidId}' - used by: ${dependents.join(', ')}`);
    }

    this.calculatedPids.delete(pidId);
    this.pidDependencies.delete(pidId);
    this.lastValues.delete(pidId);
    this.errorCounts.delete(pidId);

    this.updateEvaluationOrder();
    this.emit('pidRemoved', { id: pidId });
  }

  /**
   * Clear all calculated PIDs (except common formulas)
   */
  clearAllCalculatedPIDs() {
    const toRemove = [];
    
    // Collect non-common PIDs to remove
    for (const [pidId, pidDef] of this.calculatedPids) {
      if (!pidDef.metadata?.isCommon) {
        toRemove.push(pidId);
      }
    }
    
    // Remove non-common PIDs
    toRemove.forEach(pidId => {
      this.calculatedPids.delete(pidId);
      this.pidDependencies.delete(pidId);
      this.lastValues.delete(pidId);
      this.errorCounts.delete(pidId);
    });
    
    this.updateEvaluationOrder();
    this.emit('pidsCleared', { removedCount: toRemove.length });
    
    return toRemove.length;
  }

  /**
   * Update calculated PID
   */
  updateCalculatedPID(pidId, updates) {
    if (!this.calculatedPids.has(pidId)) {
      throw new Error(`Calculated PID '${pidId}' not found`);
    }

    const current = this.calculatedPids.get(pidId);
    const updated = { ...current, ...updates };

    // Re-validate if formula changed
    if (updates.formula && updates.formula !== current.formula) {
      const validation = this.formulaEngine.validate(updates.formula);
      if (!validation.valid) {
        throw new Error(`Invalid formula: ${validation.error}`);
      }
      updated.dependencies = this.extractDependencies(updated);
    }

    // Update metadata
    updated.metadata = {
      ...current.metadata,
      ...updates.metadata,
      modified: new Date().toISOString()
    };

    this.calculatedPids.set(pidId, updated);
    this.updateEvaluationOrder();

    this.emit('pidUpdated', { id: pidId, updates });
  }

  // ========================================================================
  // DEPENDENCY MANAGEMENT
  // ========================================================================

  /**
   * Extract dependencies from PID definition
   */
  extractDependencies(pidDefinition) {
    const dependencies = {
      obdPids: [],
      calculatedPids: [],
      constants: []
    };

    pidDefinition.inputs.forEach(input => {
      if (input.pid) {
        dependencies.obdPids.push(input.pid);
      } else if (input.calculatedPid) {
        dependencies.calculatedPids.push(input.calculatedPid);
      } else if (input.constantValue !== undefined) {
        dependencies.constants.push({
          name: input.name,
          value: input.constantValue
        });
      }
    });

    // Also extract variables from formula
    const formulaVariables = this.formulaEngine.extractVariables(pidDefinition.formula);
    
    return dependencies;
  }

  /**
   * Find PIDs that depend on the given PID
   */
  findDependentPIDs(pidId) {
    const dependents = [];
    
    for (const [id, dependencies] of this.pidDependencies) {
      if (dependencies.calculatedPids.includes(pidId)) {
        dependents.push(id);
      }
    }
    
    return dependents;
  }

  /**
   * Update evaluation order based on dependencies
   */
  updateEvaluationOrder() {
    const order = [];
    const visited = new Set();
    const visiting = new Set();

    const visit = (pidId) => {
      if (visited.has(pidId)) return;
      if (visiting.has(pidId)) {
        throw new Error(`Circular dependency detected involving PID '${pidId}'`);
      }

      visiting.add(pidId);

      const dependencies = this.pidDependencies.get(pidId);
      if (dependencies) {
        // Visit calculated PID dependencies first
        dependencies.calculatedPids.forEach(depId => {
          if (this.calculatedPids.has(depId)) {
            visit(depId);
          }
        });
      }

      visiting.delete(pidId);
      visited.add(pidId);
      order.push(pidId);
    };

    // Visit all calculated PIDs
    for (const pidId of this.calculatedPids.keys()) {
      visit(pidId);
    }

    this.evaluationOrder = order;
    this.emit('evaluationOrderUpdated', { order });
  }

  // ========================================================================
  // FORMULA EVALUATION
  // ========================================================================

  /**
   * Evaluate all calculated PIDs with given OBD data
   */
  evaluateAll(obdData = {}) {
    const results = {};
    const errors = {};

    for (const pidId of this.evaluationOrder) {
      try {
        const result = this.evaluatePID(pidId, obdData, results);
        results[pidId] = result;
        
        // Update last values
        this.lastValues.set(pidId, result);
        
        // Update PID stats
        const pidDef = this.calculatedPids.get(pidId);
        pidDef.lastEvaluated = new Date().toISOString();
        pidDef.lastResult = result;
        pidDef.evaluationCount++;
        
      } catch (error) {
        errors[pidId] = error.message;
        
        // Increment error count
        const currentErrors = this.errorCounts.get(pidId) || 0;
        this.errorCounts.set(pidId, currentErrors + 1);
        
        // Update PID error stats
        const pidDef = this.calculatedPids.get(pidId);
        pidDef.errorCount++;
        
        this.emit('evaluationError', { pidId, error: error.message });
      }
    }

    this.emit('evaluationCompleted', { 
      results, 
      errors, 
      successCount: Object.keys(results).length,
      errorCount: Object.keys(errors).length 
    });

    return { results, errors };
  }

  /**
   * Evaluate specific calculated PID
   */
  evaluatePID(pidId, obdData = {}, calculatedResults = {}) {
    const pidDef = this.calculatedPids.get(pidId);
    if (!pidDef) {
      throw new Error(`Calculated PID '${pidId}' not found`);
    }

    // Build variables for formula evaluation
    const variables = {};

    pidDef.inputs.forEach(input => {
      let value;

      if (input.pid) {
        // Get value from OBD data
        value = obdData[input.pid];
        if (value === undefined || value === null) {
          if (input.defaultValue !== undefined) {
            value = input.defaultValue;
          } else {
            throw new Error(`Required OBD PID '${input.pid}' not available`);
          }
        }
      } else if (input.calculatedPid) {
        // Get value from calculated results
        value = calculatedResults[input.calculatedPid];
        if (value === undefined || value === null) {
          if (input.defaultValue !== undefined) {
            value = input.defaultValue;
          } else {
            throw new Error(`Required calculated PID '${input.calculatedPid}' not available`);
          }
        }
      } else if (input.constantValue !== undefined) {
        // Use constant value
        value = input.constantValue;
      } else {
        throw new Error(`No value source specified for input '${input.name}'`);
      }

      variables[input.name] = value;
    });

    // Evaluate formula
    const result = this.formulaEngine.evaluate(pidDef.formula, variables);

    // Handle formula engine errors
    if (typeof result === 'object' && !result.success) {
      throw new Error(result.error);
    }

    // Apply output constraints
    let finalResult = result;

    if (pidDef.output.minValue !== undefined) {
      finalResult = Math.max(finalResult, pidDef.output.minValue);
    }

    if (pidDef.output.maxValue !== undefined) {
      finalResult = Math.min(finalResult, pidDef.output.maxValue);
    }

    if (pidDef.output.precision !== undefined) {
      finalResult = parseFloat(finalResult.toFixed(pidDef.output.precision));
    }

    return finalResult;
  }

  // ========================================================================
  // BUILT-IN FORMULA HELPERS
  // ========================================================================

  /**
   * Quick temperature conversion helper
   */
  convertTemperature(value, fromUnit, toUnit) {
    const conversions = {
      'C_to_F': (c) => (c * 9/5) + 32,
      'F_to_C': (f) => (f - 32) * 5/9,
      'C_to_K': (c) => c + 273.15,
      'K_to_C': (k) => k - 273.15,
      'F_to_K': (f) => ((f - 32) * 5/9) + 273.15,
      'K_to_F': (k) => ((k - 273.15) * 9/5) + 32
    };

    const conversionKey = `${fromUnit}_to_${toUnit}`;
    const converter = conversions[conversionKey];
    
    if (!converter) {
      throw new Error(`Temperature conversion from ${fromUnit} to ${toUnit} not supported`);
    }
    
    return converter(value);
  }

  /**
   * Quick pressure conversion helper
   */
  convertPressure(value, fromUnit, toUnit) {
    const conversions = {
      'kPa_to_PSI': (kpa) => kpa * 0.145038,
      'PSI_to_kPa': (psi) => psi * 6.89476,
      'kPa_to_bar': (kpa) => kpa * 0.01,
      'bar_to_kPa': (bar) => bar * 100,
      'PSI_to_bar': (psi) => psi * 0.0689476,
      'bar_to_PSI': (bar) => bar * 14.5038
    };

    const conversionKey = `${fromUnit}_to_${toUnit}`;
    const converter = conversions[conversionKey];
    
    if (!converter) {
      throw new Error(`Pressure conversion from ${fromUnit} to ${toUnit} not supported`);
    }
    
    return converter(value);
  }

  /**
   * Quick speed conversion helper
   */
  convertSpeed(value, fromUnit, toUnit) {
    const conversions = {
      'kmh_to_mph': (kmh) => kmh * 0.621371,
      'mph_to_kmh': (mph) => mph * 1.60934,
      'ms_to_kmh': (ms) => ms * 3.6,
      'kmh_to_ms': (kmh) => kmh / 3.6,
      'ms_to_mph': (ms) => ms * 2.237,
      'mph_to_ms': (mph) => mph / 2.237
    };

    const conversionKey = `${fromUnit}_to_${toUnit}`;
    const converter = conversions[conversionKey];
    
    if (!converter) {
      throw new Error(`Speed conversion from ${fromUnit} to ${toUnit} not supported`);
    }
    
    return converter(value);
  }

  // ========================================================================
  // VALIDATION & UTILITIES
  // ========================================================================

  /**
   * Validate PID definition against schema
   */
  validatePIDDefinition(pidDef) {
    // Check required fields
    const requiredFields = ['id', 'name', 'formula', 'inputs', 'output'];
    
    for (const field of requiredFields) {
      if (!(field in pidDef)) {
        return { valid: false, error: `Missing required field: ${field}` };
      }
    }

    // Validate ID format
    if (!/^[a-z0-9_]+$/.test(pidDef.id)) {
      return { valid: false, error: 'PID ID must contain only lowercase letters, numbers, and underscores' };
    }

    // Check for duplicate ID
    if (this.calculatedPids.has(pidDef.id)) {
      return { valid: false, error: `PID ID '${pidDef.id}' already exists` };
    }

    // Validate inputs
    if (!Array.isArray(pidDef.inputs) || pidDef.inputs.length === 0) {
      return { valid: false, error: 'PID must have at least one input' };
    }

    for (const input of pidDef.inputs) {
      if (!input.name || typeof input.name !== 'string') {
        return { valid: false, error: 'Each input must have a name' };
      }
    }

    // Validate output specification
    if (!pidDef.output.unit) {
      return { valid: false, error: 'Output unit is required' };
    }

    return { valid: true };
  }

  /**
   * Get calculated PID information
   */
  getPIDInfo(pidId) {
    const pidDef = this.calculatedPids.get(pidId);
    if (!pidDef) {
      return null;
    }

    return {
      ...pidDef,
      lastValue: this.lastValues.get(pidId),
      errorCount: this.errorCounts.get(pidId) || 0,
      successRate: pidDef.evaluationCount > 0 ? 
        ((pidDef.evaluationCount - pidDef.errorCount) / pidDef.evaluationCount) * 100 : 0
    };
  }

  /**
   * List all calculated PIDs
   */
  getAllPIDs() {
    const pids = [];
    
    for (const [id, pidDef] of this.calculatedPids) {
      pids.push({
        id,
        name: pidDef.name,
        category: pidDef.category,
        description: pidDef.description,
        unit: pidDef.output.unit,
        isCommon: pidDef.metadata?.isCommon || false,
        lastEvaluated: pidDef.lastEvaluated,
        evaluationCount: pidDef.evaluationCount,
        errorCount: pidDef.errorCount
      });
    }

    return pids.sort((a, b) => a.name.localeCompare(b.name));
  }

  /**
   * Get PIDs by category
   */
  getPIDsByCategory() {
    const categories = {};
    
    for (const [id, pidDef] of this.calculatedPids) {
      const category = pidDef.category || 'uncategorized';
      
      if (!categories[category]) {
        categories[category] = [];
      }
      
      categories[category].push({
        id,
        name: pidDef.name,
        description: pidDef.description,
        unit: pidDef.output.unit
      });
    }

    return categories;
  }

  /**
   * Get manager statistics
   */
  getStatistics() {
    const totalPids = this.calculatedPids.size;
    let totalEvaluations = 0;
    let totalErrors = 0;

    for (const pidDef of this.calculatedPids.values()) {
      totalEvaluations += pidDef.evaluationCount;
      totalErrors += pidDef.errorCount;
    }

    return {
      totalPids,
      totalEvaluations,
      totalErrors,
      successRate: totalEvaluations > 0 ? ((totalEvaluations - totalErrors) / totalEvaluations) * 100 : 0,
      evaluationOrder: this.evaluationOrder,
      cacheStats: this.formulaEngine.getStats()
    };
  }

  /**
   * Clear all caches and reset stats
   */
  reset() {
    this.lastValues.clear();
    this.errorCounts.clear();
    this.formulaEngine.clearCache();
    
    // Reset PID stats
    for (const pidDef of this.calculatedPids.values()) {
      pidDef.evaluationCount = 0;
      pidDef.errorCount = 0;
      pidDef.lastEvaluated = null;
      pidDef.lastResult = null;
    }

    this.emit('reset');
  }
}

module.exports = CalculatedPIDManager;