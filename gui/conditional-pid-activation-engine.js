/**
 * Conditional PID Activation Engine
 * GaugeForge Phase 2.3 - Smart PID Features
 * 
 * Smart logic system for relevance-based PID activation including:
 * - Context-aware PID enabling/disabling
 * - Condition-based activation rules
 * - Real-time relevance assessment
 * - Automatic PID lifecycle management
 * - Dynamic priority adjustment
 * - Performance-optimized activation strategies
 */

const EventEmitter = require('events');

/**
 * Activation condition types and evaluation logic
 */
class ActivationCondition {
  constructor(type, config) {
    this.type = type;
    this.config = config;
    this.lastEvaluation = null;
    this.evaluationCount = 0;
    this.triggerHistory = [];
  }

  /**
   * Evaluate the condition based on current vehicle state
   */
  evaluate(vehicleState, pidData) {
    this.evaluationCount++;
    const result = this._evaluateCondition(vehicleState, pidData);
    
    this.lastEvaluation = {
      timestamp: Date.now(),
      result,
      vehicleState: { ...vehicleState },
      triggerData: result.triggered ? result.triggerData : null
    };

    if (result.triggered) {
      this.triggerHistory.push(this.lastEvaluation);
      
      // Keep only recent trigger history
      if (this.triggerHistory.length > 100) {
        this.triggerHistory.shift();
      }
    }

    return result;
  }

  /**
   * Internal condition evaluation logic
   */
  _evaluateCondition(vehicleState, pidData) {
    switch (this.type) {
      case 'threshold':
        return this._evaluateThreshold(vehicleState, pidData);
      case 'range':
        return this._evaluateRange(vehicleState, pidData);
      case 'change':
        return this._evaluateChange(vehicleState, pidData);
      case 'pattern':
        return this._evaluatePattern(vehicleState, pidData);
      case 'time':
        return this._evaluateTime(vehicleState, pidData);
      case 'composite':
        return this._evaluateComposite(vehicleState, pidData);
      case 'state':
        return this._evaluateState(vehicleState, pidData);
      default:
        return { triggered: false, confidence: 0, reason: 'Unknown condition type' };
    }
  }

  /**
   * Evaluate threshold-based conditions
   */
  /**
   * Evaluate threshold condition with proper hysteresis
   */
  _evaluateThreshold(vehicleState, pidData) {
    const { pidCode, operator, value, hysteresis = 0 } = this.config;
    const currentValue = pidData[pidCode]?.value;
    
    if (currentValue === undefined || currentValue === null) {
      return { triggered: false, confidence: 0, reason: 'PID data not available' };
    }

    let triggered = false;
    const numericValue = parseFloat(currentValue);
    const threshold = parseFloat(value);
    
    // Apply hysteresis - when already triggered, use different thresholds to prevent oscillation
    const previousResult = this.lastEvaluation?.result?.triggered || false;
    
    switch (operator) {
      case 'gt':
        if (previousResult) {
          // If previously triggered, remain triggered until value drops below (threshold - hysteresis)
          triggered = numericValue >= (threshold - hysteresis);
        } else {
          // If not previously triggered, require exceeding threshold
          triggered = numericValue > threshold;
        }
        break;
      case 'gte':
        if (previousResult) {
          // If previously triggered, remain triggered until value drops below (threshold - hysteresis)
          triggered = numericValue >= (threshold - hysteresis);
        } else {
          triggered = numericValue >= threshold;
        }
        break;
      case 'lt':
        if (previousResult) {
          // If previously triggered, remain triggered until value rises above (threshold + hysteresis)
          triggered = numericValue <= (threshold + hysteresis);
        } else {
          triggered = numericValue < threshold;
        }
        break;
      case 'lte':
        if (previousResult) {
          // If previously triggered, remain triggered until value rises above (threshold + hysteresis)
          triggered = numericValue <= (threshold + hysteresis);
        } else {
          triggered = numericValue <= threshold;
        }
        break;
      case 'eq':
        triggered = Math.abs(numericValue - threshold) < (hysteresis || 0.1);
        break;
      case 'neq':
        triggered = Math.abs(numericValue - threshold) > (hysteresis || 0.1);
        break;
    }

    const confidence = triggered ? 
      Math.min(Math.abs(numericValue - threshold) / (threshold * 0.1), 1) : 0;

    return {
      triggered,
      confidence,
      reason: `${pidCode} ${operator} ${value} (current: ${currentValue})`,
      triggerData: { pidCode, currentValue: numericValue, threshold }
    };
  }

  /**
   * Evaluate range-based conditions
   */
  _evaluateRange(vehicleState, pidData) {
    const { pidCode, min, max, inclusive = true } = this.config;
    const currentValue = pidData[pidCode]?.value;
    
    if (currentValue === undefined || currentValue === null) {
      return { triggered: false, confidence: 0, reason: 'PID data not available' };
    }

    const numericValue = parseFloat(currentValue);
    const minVal = parseFloat(min);
    const maxVal = parseFloat(max);
    
    const triggered = inclusive ? 
      (numericValue >= minVal && numericValue <= maxVal) :
      (numericValue > minVal && numericValue < maxVal);

    const confidence = triggered ? 1 : 0;

    return {
      triggered,
      confidence,
      reason: `${pidCode} in range [${min}, ${max}] (current: ${currentValue})`,
      triggerData: { pidCode, currentValue: numericValue, range: [min, max] }
    };
  }

  /**
   * Evaluate change-based conditions
   */
  _evaluateChange(vehicleState, pidData) {
    const { pidCode, changeType, threshold, timeWindow = 5000 } = this.config;
    const currentValue = pidData[pidCode]?.value;
    
    if (currentValue === undefined || currentValue === null) {
      return { triggered: false, confidence: 0, reason: 'PID data not available' };
    }

    // Need historical data for change detection
    const currentTime = Date.now();
    const historicalData = pidData[pidCode]?.history || [];
    const relevantData = historicalData.filter(
      entry => (currentTime - entry.timestamp) <= timeWindow
    );

    if (relevantData.length < 2) {
      return { triggered: false, confidence: 0, reason: 'Insufficient historical data' };
    }

    const oldestValue = relevantData[0].value;
    const currentNumValue = parseFloat(currentValue);
    const oldestNumValue = parseFloat(oldestValue);
    
    let triggered = false;
    let changeValue = 0;

    switch (changeType) {
      case 'absolute':
        changeValue = Math.abs(currentNumValue - oldestNumValue);
        triggered = changeValue >= threshold;
        break;
      case 'increase':
        changeValue = currentNumValue - oldestNumValue;
        triggered = changeValue >= threshold;
        break;
      case 'decrease':
        changeValue = oldestNumValue - currentNumValue;
        triggered = changeValue >= threshold;
        break;
      case 'percentage':
        changeValue = Math.abs((currentNumValue - oldestNumValue) / oldestNumValue) * 100;
        triggered = changeValue >= threshold;
        break;
    }

    const confidence = triggered ? Math.min(changeValue / threshold, 1) : 0;

    return {
      triggered,
      confidence,
      reason: `${pidCode} ${changeType} change >= ${threshold} (change: ${changeValue.toFixed(2)})`,
      triggerData: { pidCode, changeType, changeValue, threshold }
    };
  }

  /**
   * Evaluate pattern-based conditions
   */
  _evaluatePattern(vehicleState, pidData) {
    const { pidCode, pattern, timeWindow = 10000, minOccurrences = 3 } = this.config;
    const currentValue = pidData[pidCode]?.value;
    
    if (currentValue === undefined || currentValue === null) {
      return { triggered: false, confidence: 0, reason: 'PID data not available' };
    }

    const currentTime = Date.now();
    const historicalData = pidData[pidCode]?.history || [];
    const relevantData = historicalData.filter(
      entry => (currentTime - entry.timestamp) <= timeWindow
    );

    if (relevantData.length < minOccurrences) {
      return { triggered: false, confidence: 0, reason: 'Insufficient data for pattern detection' };
    }

    let patternMatches = 0;

    switch (pattern) {
      case 'increasing':
        for (let i = 1; i < relevantData.length; i++) {
          if (relevantData[i].value > relevantData[i-1].value) {
            patternMatches++;
          }
        }
        break;
      case 'decreasing':
        for (let i = 1; i < relevantData.length; i++) {
          if (relevantData[i].value < relevantData[i-1].value) {
            patternMatches++;
          }
        }
        break;
      case 'oscillating':
        let direction = 0;
        let oscillations = 0;
        for (let i = 1; i < relevantData.length; i++) {
          const currentDirection = relevantData[i].value > relevantData[i-1].value ? 1 : -1;
          if (direction !== 0 && direction !== currentDirection) {
            oscillations++;
          }
          direction = currentDirection;
        }
        patternMatches = oscillations;
        break;
      case 'stable':
        const variance = this._calculateVariance(relevantData.map(d => d.value));
        const threshold = this.config.stabilityThreshold || 0.1;
        patternMatches = variance <= threshold ? relevantData.length : 0;
        break;
    }

    const triggered = patternMatches >= minOccurrences;
    const confidence = triggered ? Math.min(patternMatches / minOccurrences, 1) : 0;

    return {
      triggered,
      confidence,
      reason: `Pattern '${pattern}' detected in ${pidCode} (${patternMatches}/${minOccurrences} matches)`,
      triggerData: { pidCode, pattern, matches: patternMatches }
    };
  }

  /**
   * Evaluate time-based conditions
   */
  _evaluateTime(vehicleState, pidData) {
    const { timeType, value, tolerance = 1000 } = this.config;
    const currentTime = Date.now();
    
    let triggered = false;
    let targetTime = 0;

    switch (timeType) {
      case 'time_of_day':
        const currentHour = new Date().getHours();
        const targetHour = parseInt(value);
        triggered = Math.abs(currentHour - targetHour) <= (tolerance / 3600000); // Convert ms to hours
        break;
      case 'elapsed_time':
        const elapsedTime = vehicleState.sessionStartTime ? 
          currentTime - vehicleState.sessionStartTime : 0;
        targetTime = parseInt(value);
        triggered = Math.abs(elapsedTime - targetTime) <= tolerance;
        break;
      case 'interval':
        const lastTrigger = this.triggerHistory.length > 0 ? 
          this.triggerHistory[this.triggerHistory.length - 1].timestamp : 0;
        const intervalTime = currentTime - lastTrigger;
        targetTime = parseInt(value);
        triggered = intervalTime >= (targetTime - tolerance);
        break;
    }

    const confidence = triggered ? 1 : 0;

    return {
      triggered,
      confidence,
      reason: `Time condition '${timeType}' met`,
      triggerData: { timeType, currentTime, targetTime: targetTime }
    };
  }

  /**
   * Evaluate composite conditions (AND/OR logic)
   */
  _evaluateComposite(vehicleState, pidData) {
    const { operator, conditions } = this.config;
    const subResults = [];
    
    for (const subCondition of conditions) {
      const condition = new ActivationCondition(subCondition.type, subCondition);
      const result = condition.evaluate(vehicleState, pidData);
      subResults.push(result);
    }

    let triggered = false;
    let confidence = 0;

    switch (operator) {
      case 'AND':
        triggered = subResults.every(r => r.triggered);
        confidence = triggered ? Math.min(...subResults.map(r => r.confidence)) : 0;
        break;
      case 'OR':
        triggered = subResults.some(r => r.triggered);
        confidence = triggered ? Math.max(...subResults.map(r => r.confidence)) : 0;
        break;
      case 'NOT':
        triggered = !subResults[0]?.triggered;
        confidence = triggered ? (1 - (subResults[0]?.confidence || 0)) : 0;
        break;
    }

    return {
      triggered,
      confidence,
      reason: `Composite condition (${operator}) with ${subResults.length} sub-conditions`,
      triggerData: { operator, subResults }
    };
  }

  /**
   * Evaluate state-based conditions
   */
  _evaluateState(vehicleState, pidData) {
    const { stateKey, expectedValue, comparison = 'eq' } = this.config;
    const currentValue = vehicleState[stateKey];
    
    if (currentValue === undefined || currentValue === null) {
      return { triggered: false, confidence: 0, reason: 'Vehicle state not available' };
    }

    let triggered = false;

    switch (comparison) {
      case 'eq':
        triggered = currentValue === expectedValue;
        break;
      case 'neq':
        triggered = currentValue !== expectedValue;
        break;
      case 'contains':
        triggered = typeof currentValue === 'string' && 
                   currentValue.toLowerCase().includes(expectedValue.toLowerCase());
        break;
      case 'matches':
        triggered = new RegExp(expectedValue, 'i').test(currentValue);
        break;
    }

    const confidence = triggered ? 1 : 0;

    return {
      triggered,
      confidence,
      reason: `Vehicle state '${stateKey}' ${comparison} '${expectedValue}' (current: ${currentValue})`,
      triggerData: { stateKey, currentValue, expectedValue, comparison }
    };
  }

  /**
   * Calculate variance for stability detection
   */
  _calculateVariance(values) {
    if (values.length === 0) return 0;
    
    const mean = values.reduce((sum, val) => sum + val, 0) / values.length;
    const squaredDiffs = values.map(val => Math.pow(val - mean, 2));
    return squaredDiffs.reduce((sum, diff) => sum + diff, 0) / values.length;
  }
}

/**
 * PID activation rule that combines conditions with actions
 */
class PIDActivationRule {
  constructor(ruleId, config) {
    this.ruleId = ruleId;
    this.name = config.name || `Rule ${ruleId}`;
    this.description = config.description || '';
    this.priority = config.priority || 'medium';
    this.enabled = config.enabled !== false;
    
    // Conditions that trigger this rule
    this.activationConditions = (config.activationConditions || []).map(
      condConfig => new ActivationCondition(condConfig.type, condConfig)
    );
    
    this.deactivationConditions = (config.deactivationConditions || []).map(
      condConfig => new ActivationCondition(condConfig.type, condConfig)
    );

    // PIDs to manage
    this.targetPIDs = config.targetPIDs || [];
    
    // Actions to take
    this.activationActions = config.activationActions || ['enable'];
    this.deactivationActions = config.deactivationActions || ['disable'];
    
    // Rule state
    this.isActive = false;
    this.lastActivation = null;
    this.lastDeactivation = null;
    this.activationCount = 0;
    this.evaluationCount = 0;
    
    // Performance settings
    this.evaluationInterval = config.evaluationInterval || 1000; // ms
    this.cooldownPeriod = config.cooldownPeriod || 5000; // ms
    this.maxActivationsPerHour = config.maxActivationsPerHour || 100;
    
    // History tracking
    this.activationHistory = [];
    this.evaluationHistory = [];
  }

  /**
   * Evaluate rule conditions and determine if action should be taken
   */
  evaluateRule(vehicleState, pidData) {
    if (!this.enabled) {
      return { action: 'none', reason: 'Rule disabled' };
    }

    this.evaluationCount++;
    const currentTime = Date.now();

    // Check cooldown period
    if (this.lastActivation && (currentTime - this.lastActivation) < this.cooldownPeriod) {
      return { action: 'cooldown', reason: 'Rule in cooldown period' };
    }

    // Check rate limiting
    const recentActivations = this.activationHistory.filter(
      activation => (currentTime - activation.timestamp) < 3600000 // 1 hour
    ).length;

    if (recentActivations >= this.maxActivationsPerHour) {
      return { action: 'rate_limited', reason: 'Maximum activations per hour exceeded' };
    }

    // Evaluate activation conditions
    const activationResults = this.activationConditions.map(
      condition => condition.evaluate(vehicleState, pidData)
    );

    // Evaluate deactivation conditions
    const deactivationResults = this.deactivationConditions.map(
      condition => condition.evaluate(vehicleState, pidData)
    );

    // Determine overall activation state
    const shouldActivate = activationResults.length > 0 && 
      activationResults.every(result => result.triggered);
    
    const shouldDeactivate = deactivationResults.length > 0 && 
      deactivationResults.every(result => result.triggered);

    let action = 'none';
    let reason = 'No conditions met';
    let confidence = 0;

    if (shouldDeactivate && this.isActive) {
      action = 'deactivate';
      reason = 'Deactivation conditions met';
      confidence = Math.min(...deactivationResults.map(r => r.confidence));
      this.isActive = false;
      this.lastDeactivation = currentTime;
    } else if (shouldActivate && !this.isActive) {
      action = 'activate';
      reason = 'Activation conditions met';
      confidence = Math.min(...activationResults.map(r => r.confidence));
      this.isActive = true;
      this.lastActivation = currentTime;
      this.activationCount++;
      
      // Record activation
      this.activationHistory.push({
        timestamp: currentTime,
        activationResults,
        vehicleState: { ...vehicleState }
      });
    }

    // Record evaluation
    this.evaluationHistory.push({
      timestamp: currentTime,
      action,
      confidence,
      activationResults,
      deactivationResults,
      vehicleState: { ...vehicleState }
    });

    // Keep limited history
    if (this.evaluationHistory.length > 1000) {
      this.evaluationHistory.shift();
    }

    return {
      action,
      reason,
      confidence,
      targetPIDs: this.targetPIDs,
      actions: action === 'activate' ? this.activationActions : 
               action === 'deactivate' ? this.deactivationActions : [],
      ruleId: this.ruleId,
      ruleName: this.name
    };
  }

  /**
   * Get rule statistics
   */
  getStatistics() {
    const currentTime = Date.now();
    const recentEvaluations = this.evaluationHistory.filter(
      evaluation => (currentTime - evaluation.timestamp) < 3600000 // Last hour
    );

    return {
      ruleId: this.ruleId,
      name: this.name,
      isActive: this.isActive,
      enabled: this.enabled,
      totalEvaluations: this.evaluationCount,
      totalActivations: this.activationCount,
      recentEvaluations: recentEvaluations.length,
      recentActivations: this.activationHistory.filter(
        activation => (currentTime - activation.timestamp) < 3600000
      ).length,
      lastActivation: this.lastActivation,
      lastDeactivation: this.lastDeactivation,
      averageConfidence: recentEvaluations.length > 0 ?
        recentEvaluations.reduce((sum, evaluation) => sum + evaluation.confidence, 0) / recentEvaluations.length : 0
    };
  }

  /**
   * Enable or disable the rule
   */
  setEnabled(enabled) {
    this.enabled = enabled;
    if (!enabled && this.isActive) {
      this.isActive = false;
      this.lastDeactivation = Date.now();
    }
  }

  /**
   * Reset rule state
   */
  reset() {
    this.isActive = false;
    this.lastActivation = null;
    this.lastDeactivation = null;
    this.activationCount = 0;
    this.evaluationCount = 0;
    this.activationHistory = [];
    this.evaluationHistory = [];
  }
}

/**
 * Main Conditional PID Activation Engine
 */
class ConditionalPIDActivationEngine extends EventEmitter {
  constructor(pidManager, options = {}) {
    super();

    this.pidManager = pidManager;
    
    this.options = {
      evaluationInterval: options.evaluationInterval || 1000, // ms
      enableAutoEvaluation: options.enableAutoEvaluation !== false,
      maxRules: options.maxRules || 100,
      enableRuleStatistics: options.enableRuleStatistics !== false,
      enableDetailedLogging: options.enableDetailedLogging || false,
      ...options
    };

    // Rule management
    this.rules = new Map();
    this.ruleGroups = new Map();
    this.globalRuleSettings = {
      enabled: true,
      evaluationPaused: false,
      defaultCooldownPeriod: 5000,
      defaultMaxActivationsPerHour: 50
    };

    // Engine state
    this.engineState = {
      isRunning: false,
      startTime: null,
      totalEvaluations: 0,
      totalActivations: 0,
      activeRules: 0,
      lastEvaluationTime: null,
      currentVehicleState: {},
      currentPIDData: {}
    };

    // Performance tracking
    this.performanceMetrics = {
      evaluationTime: [],
      ruleExecutionTime: [],
      totalProcessingTime: 0,
      averageEvaluationTime: 0,
      evaluationsPerSecond: 0
    };

    // Built-in rule templates
    this.ruleTemplates = this.createBuiltInRuleTemplates();

    // Auto-evaluation timer
    this.evaluationTimer = null;

    console.log('Conditional PID Activation Engine initialized');
  }

  /**
   * Start the activation engine
   */
  start() {
    if (this.engineState.isRunning) {
      console.warn('Activation engine already running');
      return;
    }

    this.engineState.isRunning = true;
    this.engineState.startTime = Date.now();
    this.engineState.activeRules = Array.from(this.rules.values()).filter(rule => rule.enabled).length;

    if (this.options.enableAutoEvaluation) {
      this.startAutoEvaluation();
    }

    this.emit('engineStarted');
    console.log('Conditional PID Activation Engine started');
  }

  /**
   * Stop the activation engine
   */
  stop() {
    if (!this.engineState.isRunning) {
      console.warn('Activation engine not running');
      return;
    }

    this.engineState.isRunning = false;
    
    if (this.evaluationTimer) {
      clearInterval(this.evaluationTimer);
      this.evaluationTimer = null;
    }

    this.emit('engineStopped');
    console.log('Conditional PID Activation Engine stopped');
  }

  /**
   * Add a new activation rule
   */
  addRule(ruleConfig) {
    if (this.rules.size >= this.options.maxRules) {
      throw new Error(`Maximum rules limit reached (${this.options.maxRules})`);
    }

    const ruleId = ruleConfig.ruleId || `rule_${Date.now()}_${Math.random().toString(36).substr(2, 9)}`;
    
    if (this.rules.has(ruleId)) {
      throw new Error(`Rule with ID ${ruleId} already exists`);
    }

    // Apply global defaults
    const configWithDefaults = {
      cooldownPeriod: this.globalRuleSettings.defaultCooldownPeriod,
      maxActivationsPerHour: this.globalRuleSettings.defaultMaxActivationsPerHour,
      ...ruleConfig,
      ruleId
    };

    const rule = new PIDActivationRule(ruleId, configWithDefaults);
    this.rules.set(ruleId, rule);

    // Add to group if specified
    if (ruleConfig.group) {
      this.addRuleToGroup(ruleId, ruleConfig.group);
    }

    this.emit('ruleAdded', { ruleId, rule });

    if (this.options.enableDetailedLogging) {
      console.log(`Added activation rule: ${rule.name} (${ruleId})`);
    }

    return ruleId;
  }

  /**
   * Remove an activation rule
   */
  removeRule(ruleId) {
    const rule = this.rules.get(ruleId);
    if (!rule) {
      throw new Error(`Rule ${ruleId} not found`);
    }

    // Deactivate any active PIDs managed by this rule
    if (rule.isActive) {
      this.deactivateRule(ruleId);
    }

    this.rules.delete(ruleId);

    // Remove from all groups
    for (const [groupName, ruleIds] of this.ruleGroups) {
      const index = ruleIds.indexOf(ruleId);
      if (index !== -1) {
        ruleIds.splice(index, 1);
        if (ruleIds.length === 0) {
          this.ruleGroups.delete(groupName);
        }
      }
    }

    this.emit('ruleRemoved', { ruleId });

    if (this.options.enableDetailedLogging) {
      console.log(`Removed activation rule: ${ruleId}`);
    }

    return true;
  }

  /**
   * Update vehicle state for rule evaluation
   */
  updateVehicleState(vehicleState) {
    this.engineState.currentVehicleState = { ...vehicleState };
    this.emit('vehicleStateUpdated', vehicleState);
  }

  /**
   * Update PID data for rule evaluation
   */
  updatePIDData(pidData) {
    this.engineState.currentPIDData = { ...pidData };
    this.emit('pidDataUpdated', pidData);
  }

  /**
   * Evaluate all active rules
   */
  evaluateRules() {
    if (!this.engineState.isRunning || this.globalRuleSettings.evaluationPaused) {
      return { evaluatedRules: 0, actions: [] };
    }

    const startTime = Date.now();
    const actions = [];
    let evaluatedRules = 0;

    for (const [ruleId, rule] of this.rules) {
      if (!rule.enabled) continue;

      try {
        const ruleStartTime = Date.now();
        const evaluation = rule.evaluateRule(
          this.engineState.currentVehicleState,
          this.engineState.currentPIDData
        );

        // Track rule execution time
        this.performanceMetrics.ruleExecutionTime.push(Date.now() - ruleStartTime);
        evaluatedRules++;

        if (evaluation.action === 'activate') {
          this.executeRuleActivation(rule, evaluation);
          actions.push({ type: 'activate', ruleId, rule: rule.name, pids: evaluation.targetPIDs });
        } else if (evaluation.action === 'deactivate') {
          this.executeRuleDeactivation(rule, evaluation);
          actions.push({ type: 'deactivate', ruleId, rule: rule.name, pids: evaluation.targetPIDs });
        }

      } catch (error) {
        console.error(`Error evaluating rule ${ruleId}:`, error);
        this.emit('ruleEvaluationError', { ruleId, error });
      }
    }

    // Update performance metrics
    const evaluationTime = Date.now() - startTime;
    this.performanceMetrics.evaluationTime.push(evaluationTime);
    this.performanceMetrics.totalProcessingTime += evaluationTime;
    
    // Keep only recent performance data
    if (this.performanceMetrics.evaluationTime.length > 100) {
      this.performanceMetrics.evaluationTime.shift();
    }
    if (this.performanceMetrics.ruleExecutionTime.length > 1000) {
      this.performanceMetrics.ruleExecutionTime.shift();
    }

    // Update engine state
    this.engineState.totalEvaluations++;
    this.engineState.lastEvaluationTime = Date.now();
    this.engineState.activeRules = Array.from(this.rules.values()).filter(rule => rule.isActive).length;

    this.emit('rulesEvaluated', { evaluatedRules, actions, evaluationTime });

    return { evaluatedRules, actions, evaluationTime };
  }

  /**
   * Execute rule activation
   */
  executeRuleActivation(rule, evaluation) {
    for (const pidCode of evaluation.targetPIDs) {
      for (const action of evaluation.actions) {
        try {
          switch (action) {
            case 'enable':
              this.pidManager.enablePID(pidCode);
              break;
            case 'increase_priority':
              this.pidManager.setPIDPriority(pidCode, 'high');
              break;
            case 'increase_frequency':
              this.pidManager.adjustPIDFrequency(pidCode, 0.5); // Reduce interval by 50%
              break;
            case 'set_realtime':
              this.pidManager.setPIDRealtime(pidCode, true);
              break;
            default:
              console.warn(`Unknown activation action: ${action}`);
          }
        } catch (error) {
          console.error(`Error executing activation action ${action} for PID ${pidCode}:`, error);
        }
      }
    }

    this.engineState.totalActivations++;
    
    this.emit('ruleActivated', {
      ruleId: rule.ruleId,
      ruleName: rule.name,
      targetPIDs: evaluation.targetPIDs,
      actions: evaluation.actions,
      confidence: evaluation.confidence
    });

    if (this.options.enableDetailedLogging) {
      console.log(`Activated rule: ${rule.name} for PIDs: ${evaluation.targetPIDs.join(', ')}`);
    }
  }

  /**
   * Execute rule deactivation
   */
  executeRuleDeactivation(rule, evaluation) {
    for (const pidCode of evaluation.targetPIDs) {
      for (const action of evaluation.actions) {
        try {
          switch (action) {
            case 'disable':
              this.pidManager.disablePID(pidCode);
              break;
            case 'decrease_priority':
              this.pidManager.setPIDPriority(pidCode, 'low');
              break;
            case 'decrease_frequency':
              this.pidManager.adjustPIDFrequency(pidCode, 2); // Double the interval
              break;
            case 'unset_realtime':
              this.pidManager.setPIDRealtime(pidCode, false);
              break;
            default:
              console.warn(`Unknown deactivation action: ${action}`);
          }
        } catch (error) {
          console.error(`Error executing deactivation action ${action} for PID ${pidCode}:`, error);
        }
      }
    }

    this.emit('ruleDeactivated', {
      ruleId: rule.ruleId,
      ruleName: rule.name,
      targetPIDs: evaluation.targetPIDs,
      actions: evaluation.actions,
      confidence: evaluation.confidence
    });

    if (this.options.enableDetailedLogging) {
      console.log(`Deactivated rule: ${rule.name} for PIDs: ${evaluation.targetPIDs.join(', ')}`);
    }
  }

  /**
   * Create rule from template
   */
  createRuleFromTemplate(templateName, customConfig = {}) {
    const template = this.ruleTemplates[templateName];
    if (!template) {
      throw new Error(`Rule template '${templateName}' not found`);
    }

    const ruleConfig = {
      ...template,
      ...customConfig,
      name: customConfig.name || template.name,
      ruleId: customConfig.ruleId || `${templateName}_${Date.now()}`
    };

    return this.addRule(ruleConfig);
  }

  /**
   * Create built-in rule templates
   */
  createBuiltInRuleTemplates() {
    return {
      'turbo_boost_detection': {
        name: 'Turbo Boost PIDs',
        description: 'Activate turbo-related PIDs when boost is detected',
        activationConditions: [{
          type: 'threshold',
          pidCode: '010B', // Manifold pressure
          operator: 'gt',
          value: 103, // Above atmospheric pressure
          hysteresis: 2
        }],
        deactivationConditions: [{
          type: 'threshold',
          pidCode: '010B',
          operator: 'lte',
          value: 101, // Back to atmospheric
          hysteresis: 2
        }],
        targetPIDs: ['22F001', '22F002', '22F003'], // Boost pressure, intercooler temp, wastegate
        activationActions: ['enable', 'increase_priority'],
        deactivationActions: ['decrease_priority']
      },

      'high_rpm_performance': {
        name: 'High RPM Performance PIDs',
        description: 'Activate performance PIDs during high RPM operation',
        activationConditions: [{
          type: 'threshold',
          pidCode: '010C', // RPM
          operator: 'gt',
          value: 5000,
          hysteresis: 200
        }],
        deactivationConditions: [{
          type: 'threshold',
          pidCode: '010C',
          operator: 'lte',
          value: 4500,
          hysteresis: 200
        }],
        targetPIDs: ['015B', '015C', '0159'], // Oil pressure, oil temp, fuel pressure
        activationActions: ['enable', 'increase_frequency'],
        deactivationActions: ['decrease_frequency']
      },

      'transmission_gear_active': {
        name: 'Transmission Active PIDs',
        description: 'Activate transmission PIDs when not in Park/Neutral',
        activationConditions: [{
          type: 'state',
          stateKey: 'transmissionGear',
          expectedValue: 'P',
          comparison: 'neq'
        }, {
          type: 'state',
          stateKey: 'transmissionGear',
          expectedValue: 'N',
          comparison: 'neq'
        }],
        targetPIDs: ['22T001', '22T002', '22T003'], // Transmission temp, pressure, slip
        activationActions: ['enable'],
        deactivationActions: ['disable']
      },

      'engine_load_monitoring': {
        name: 'High Load Engine Monitoring',
        description: 'Enhanced monitoring during high engine load',
        activationConditions: [{
          type: 'threshold',
          pidCode: '0104', // Engine load
          operator: 'gt',
          value: 80,
          hysteresis: 5
        }],
        deactivationConditions: [{
          type: 'threshold',
          pidCode: '0104',
          operator: 'lte',
          value: 70,
          hysteresis: 5
        }],
        targetPIDs: ['0105', '010F', '0133'], // Coolant temp, intake temp, barometric pressure
        activationActions: ['enable', 'increase_frequency', 'set_realtime'],
        deactivationActions: ['unset_realtime', 'decrease_frequency']
      },

      'cold_start_monitoring': {
        name: 'Cold Start Monitoring',
        description: 'Enhanced monitoring during engine warm-up',
        activationConditions: [{
          type: 'threshold',
          pidCode: '0105', // Coolant temperature
          operator: 'lt',
          value: 60, // Below operating temperature
          hysteresis: 5
        }],
        deactivationConditions: [{
          type: 'threshold',
          pidCode: '0105',
          operator: 'gte',
          value: 80, // Warmed up
          hysteresis: 5
        }],
        targetPIDs: ['010F', '0111', '0142'], // Intake temp, O2 sensor, fuel rail pressure
        activationActions: ['enable', 'increase_priority'],
        deactivationActions: ['decrease_priority']
      },

      'diagnostic_trouble_detection': {
        name: 'DTC-based Monitoring',
        description: 'Activate specific PIDs when DTCs are present',
        activationConditions: [{
          type: 'state',
          stateKey: 'troubleCodesPresent',
          expectedValue: true,
          comparison: 'eq'
        }],
        deactivationConditions: [{
          type: 'state',
          stateKey: 'troubleCodesPresent',
          expectedValue: false,
          comparison: 'eq'
        }],
        targetPIDs: ['0101', '0141', '0161'], // Monitor status, O2 sensors, emission requirements
        activationActions: ['enable', 'increase_frequency', 'increase_priority'],
        deactivationActions: ['decrease_frequency', 'decrease_priority']
      },

      'fuel_efficiency_monitoring': {
        name: 'Fuel Efficiency Tracking',
        description: 'Track fuel-related PIDs during efficient driving',
        activationConditions: [{
          type: 'composite',
          operator: 'AND',
          conditions: [{
            type: 'threshold',
            pidCode: '010D', // Vehicle speed
            operator: 'gt',
            value: 30 // Highway speeds
          }, {
            type: 'threshold',
            pidCode: '0104', // Engine load
            operator: 'lt',
            value: 40 // Light load
          }]
        }],
        targetPIDs: ['012F', '0152', '015E'], // Fuel level, ethanol %, engine oil temp
        activationActions: ['enable'],
        deactivationActions: ['disable']
      }
    };
  }

  /**
   * Add rule to group
   */
  addRuleToGroup(ruleId, groupName) {
    if (!this.ruleGroups.has(groupName)) {
      this.ruleGroups.set(groupName, []);
    }
    
    const group = this.ruleGroups.get(groupName);
    if (!group.includes(ruleId)) {
      group.push(ruleId);
    }
  }

  /**
   * Enable/disable rule group
   */
  setGroupEnabled(groupName, enabled) {
    const ruleIds = this.ruleGroups.get(groupName);
    if (!ruleIds) {
      throw new Error(`Rule group '${groupName}' not found`);
    }

    for (const ruleId of ruleIds) {
      const rule = this.rules.get(ruleId);
      if (rule) {
        rule.setEnabled(enabled);
      }
    }

    this.emit('ruleGroupToggled', { groupName, enabled, ruleCount: ruleIds.length });
  }

  /**
   * Start automatic rule evaluation
   */
  startAutoEvaluation() {
    if (this.evaluationTimer) {
      clearInterval(this.evaluationTimer);
    }

    this.evaluationTimer = setInterval(() => {
      try {
        this.evaluateRules();
      } catch (error) {
        console.error('Error during auto-evaluation:', error);
      }
    }, this.options.evaluationInterval);
  }

  /**
   * Get engine statistics and performance metrics
   */
  getEngineStats() {
    const currentTime = Date.now();
    const uptimeMs = this.engineState.startTime ? currentTime - this.engineState.startTime : 0;

    // Calculate performance metrics
    const avgEvaluationTime = this.performanceMetrics.evaluationTime.length > 0 ?
      this.performanceMetrics.evaluationTime.reduce((sum, time) => sum + time, 0) / this.performanceMetrics.evaluationTime.length : 0;

    const avgRuleExecutionTime = this.performanceMetrics.ruleExecutionTime.length > 0 ?
      this.performanceMetrics.ruleExecutionTime.reduce((sum, time) => sum + time, 0) / this.performanceMetrics.ruleExecutionTime.length : 0;

    const evaluationsPerSecond = uptimeMs > 0 ?
      (this.engineState.totalEvaluations * 1000) / uptimeMs : 0;

    return {
      engineState: { ...this.engineState },
      uptime: uptimeMs,
      rules: {
        total: this.rules.size,
        enabled: Array.from(this.rules.values()).filter(rule => rule.enabled).length,
        active: this.engineState.activeRules,
        groups: this.ruleGroups.size
      },
      performance: {
        totalEvaluations: this.engineState.totalEvaluations,
        totalActivations: this.engineState.totalActivations,
        evaluationsPerSecond: parseFloat(evaluationsPerSecond.toFixed(2)),
        averageEvaluationTime: parseFloat(avgEvaluationTime.toFixed(2)),
        averageRuleExecutionTime: parseFloat(avgRuleExecutionTime.toFixed(2)),
        totalProcessingTime: this.performanceMetrics.totalProcessingTime
      },
      ruleStatistics: Array.from(this.rules.values()).map(rule => rule.getStatistics())
    };
  }

  /**
   * Get rule by ID
   */
  getRule(ruleId) {
    return this.rules.get(ruleId);
  }

  /**
   * Get all rules
   */
  getAllRules() {
    return Array.from(this.rules.values());
  }

  /**
   * Get rules in a group
   */
  getRuleGroup(groupName) {
    const ruleIds = this.ruleGroups.get(groupName);
    if (!ruleIds) return [];
    
    return ruleIds.map(ruleId => this.rules.get(ruleId)).filter(rule => rule);
  }

  /**
   * Get all available rule templates
   */
  getRuleTemplates() {
    return { ...this.ruleTemplates };
  }

  /**
   * Pause rule evaluation
   */
  pauseEvaluation() {
    this.globalRuleSettings.evaluationPaused = true;
    this.emit('evaluationPaused');
  }

  /**
   * Resume rule evaluation
   */
  resumeEvaluation() {
    this.globalRuleSettings.evaluationPaused = false;
    this.emit('evaluationResumed');
  }

  /**
   * Reset all rules
   */
  resetAllRules() {
    for (const rule of this.rules.values()) {
      rule.reset();
    }
    
    this.engineState.totalEvaluations = 0;
    this.engineState.totalActivations = 0;
    this.performanceMetrics.totalProcessingTime = 0;
    this.performanceMetrics.evaluationTime = [];
    this.performanceMetrics.ruleExecutionTime = [];

    this.emit('allRulesReset');
    console.log('All activation rules reset');
  }

  /**
   * Cleanup and shutdown
   */
  shutdown() {
    this.stop();
    this.rules.clear();
    this.ruleGroups.clear();
    this.removeAllListeners();
    
    console.log('Conditional PID Activation Engine shut down');
  }
}

module.exports = {
  ConditionalPIDActivationEngine,
  PIDActivationRule,
  ActivationCondition
};