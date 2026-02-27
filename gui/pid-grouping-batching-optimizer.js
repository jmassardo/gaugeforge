/**
 * PID Grouping and Batching Optimization System
 * GaugeForge Phase 2.3 - Smart PID Features
 * 
 * Intelligent communication efficiency optimization system including:
 * - Smart PID batching strategies
 * - Request grouping by compatibility
 * - Adaptive polling intervals
 * - Communication bandwidth optimization
 * - Response time minimization
 * - Error recovery and fallback mechanisms
 */

const EventEmitter = require('events');

/**
 * PID batch configuration and management
 */
class PIDBatch {
  constructor(batchId, config = {}) {
    this.batchId = batchId;
    this.name = config.name || `Batch ${batchId}`;
    this.description = config.description || '';
    
    // Batch composition
    this.pidCodes = [];
    this.maxSize = config.maxSize || 8; // Maximum PIDs per batch
    this.priority = config.priority || 'normal';
    this.category = config.category || 'standard';
    
    // Communication settings
    this.pollingInterval = config.pollingInterval || 1000; // ms
    this.timeout = config.timeout || 2000; // ms
    this.retryAttempts = config.retryAttempts || 2;
    this.useCompression = config.useCompression || false;
    this.enableCaching = config.enableCaching !== false;
    
    // Performance optimization
    this.adaptiveInterval = config.adaptiveInterval !== false;
    this.errorThreshold = config.errorThreshold || 0.1; // 10% error rate
    this.responseTimeThreshold = config.responseTimeThreshold || 1000; // ms
    
    // Batch state
    this.isActive = false;
    this.isPaused = false;
    this.lastExecution = null;
    this.executionCount = 0;
    this.successCount = 0;
    this.errorCount = 0;
    
    // Performance metrics
    this.metrics = {
      averageResponseTime: 0,
      errorRate: 0,
      throughput: 0,
      compression: 0,
      cacheHitRate: 0,
      bandwidth: 0,
      responseTimes: [],
      errorHistory: [],
      throughputHistory: []
    };
    
    // Adaptive settings
    this.adaptiveConfig = {
      baseInterval: this.pollingInterval,
      minInterval: config.minInterval || 100,
      maxInterval: config.maxInterval || 10000,
      adaptationRate: config.adaptationRate || 0.2,
      stabilityWindow: config.stabilityWindow || 10
    };

    console.log(`PID Batch created: ${this.name} (${batchId})`);
  }

  /**
   * Add PID to batch
   */
  addPID(pidCode) {
    if (this.pidCodes.length >= this.maxSize) {
      throw new Error(`Batch ${this.batchId} is at maximum capacity (${this.maxSize})`);
    }

    if (this.pidCodes.includes(pidCode)) {
      console.warn(`PID ${pidCode} already in batch ${this.batchId}`);
      return false;
    }

    this.pidCodes.push(pidCode);
    console.log(`Added PID ${pidCode} to batch ${this.name}`);
    return true;
  }

  /**
   * Remove PID from batch
   */
  removePID(pidCode) {
    const index = this.pidCodes.indexOf(pidCode);
    if (index === -1) {
      return false;
    }

    this.pidCodes.splice(index, 1);
    console.log(`Removed PID ${pidCode} from batch ${this.name}`);
    return true;
  }

  /**
   * Record batch execution result
   */
  recordExecution(success, responseTime, dataSize = 0, error = null) {
    this.executionCount++;
    this.lastExecution = Date.now();

    if (success) {
      this.successCount++;
    } else {
      this.errorCount++;
      if (error) {
        this.metrics.errorHistory.push({
          timestamp: Date.now(),
          error: error.message || error,
          responseTime
        });
      }
    }

    // Update response time metrics
    if (responseTime > 0) {
      this.metrics.responseTimes.push(responseTime);
      
      // Keep only recent response times
      if (this.metrics.responseTimes.length > 100) {
        this.metrics.responseTimes.shift();
      }

      this.metrics.averageResponseTime = 
        this.metrics.responseTimes.reduce((sum, rt) => sum + rt, 0) / this.metrics.responseTimes.length;
    }

    // Update error rate
    this.metrics.errorRate = this.executionCount > 0 ? 
      (this.errorCount / this.executionCount) : 0;

    // Update throughput
    if (responseTime > 0) {
      const throughput = (this.pidCodes.length * 1000) / responseTime; // PIDs per second
      this.metrics.throughputHistory.push({
        timestamp: Date.now(),
        throughput,
        pidCount: this.pidCodes.length,
        responseTime
      });

      // Keep only recent throughput history
      if (this.metrics.throughputHistory.length > 50) {
        this.metrics.throughputHistory.shift();
      }

      this.metrics.throughput = this.metrics.throughputHistory.length > 0 ?
        this.metrics.throughputHistory.reduce((sum, th) => sum + th.throughput, 0) / this.metrics.throughputHistory.length : 0;
    }

    // Update bandwidth
    if (dataSize > 0 && responseTime > 0) {
      this.metrics.bandwidth = (dataSize * 1000) / responseTime; // bytes per second
    }

    // Adapt polling interval if enabled
    if (this.adaptiveInterval) {
      this.adaptPollingInterval();
    }

    // Keep limited error history
    if (this.metrics.errorHistory.length > 50) {
      this.metrics.errorHistory.shift();
    }
  }

  /**
   * Adapt polling interval based on performance
   */
  adaptPollingInterval() {
    if (this.metrics.responseTimes.length < this.adaptiveConfig.stabilityWindow) {
      return; // Not enough data for adaptation
    }

    const recentResponseTimes = this.metrics.responseTimes.slice(-this.adaptiveConfig.stabilityWindow);
    const avgResponseTime = recentResponseTimes.reduce((sum, rt) => sum + rt, 0) / recentResponseTimes.length;
    const errorRate = this.metrics.errorRate;

    let newInterval = this.pollingInterval;

    // Increase interval if performance is poor
    if (avgResponseTime > this.responseTimeThreshold || errorRate > this.errorThreshold) {
      newInterval = Math.min(
        this.pollingInterval * (1 + this.adaptiveConfig.adaptationRate),
        this.adaptiveConfig.maxInterval
      );
    }
    // Decrease interval if performance is good
    else if (avgResponseTime < (this.responseTimeThreshold * 0.5) && errorRate < (this.errorThreshold * 0.5)) {
      newInterval = Math.max(
        this.pollingInterval * (1 - this.adaptiveConfig.adaptationRate),
        this.adaptiveConfig.minInterval
      );
    }

    if (Math.abs(newInterval - this.pollingInterval) > 50) { // Only change if significant
      console.log(`Batch ${this.name}: Adapted polling interval from ${this.pollingInterval}ms to ${Math.round(newInterval)}ms`);
      this.pollingInterval = Math.round(newInterval);
    }
  }

  /**
   * Get batch performance assessment
   */
  getPerformanceAssessment() {
    const assessment = {
      overall: 'good',
      responseTime: 'good',
      errorRate: 'good',
      throughput: 'good',
      efficiency: 'good'
    };

    // Assess response time
    if (this.metrics.averageResponseTime > this.responseTimeThreshold) {
      assessment.responseTime = 'poor';
    } else if (this.metrics.averageResponseTime > (this.responseTimeThreshold * 0.7)) {
      assessment.responseTime = 'acceptable';
    }

    // Assess error rate
    if (this.metrics.errorRate > this.errorThreshold) {
      assessment.errorRate = 'poor';
    } else if (this.metrics.errorRate > (this.errorThreshold * 0.5)) {
      assessment.errorRate = 'acceptable';
    }

    // Assess throughput
    const expectedThroughput = this.pidCodes.length / (this.pollingInterval / 1000);
    const efficiencyRatio = this.metrics.throughput / expectedThroughput;
    
    if (efficiencyRatio < 0.5) {
      assessment.throughput = 'poor';
    } else if (efficiencyRatio < 0.8) {
      assessment.throughput = 'acceptable';
    }

    // Overall assessment
    const scores = Object.values(assessment).slice(1).map(score => {
      switch (score) {
        case 'good': return 3;
        case 'acceptable': return 2;
        case 'poor': return 1;
        default: return 0;
      }
    });

    const avgScore = scores.reduce((sum, score) => sum + score, 0) / scores.length;
    
    if (avgScore >= 2.5) {
      assessment.overall = 'good';
    } else if (avgScore >= 1.5) {
      assessment.overall = 'acceptable';
    } else {
      assessment.overall = 'poor';
    }

    return assessment;
  }

  /**
   * Get batch statistics
   */
  getStatistics() {
    return {
      batchId: this.batchId,
      name: this.name,
      pidCount: this.pidCodes.length,
      isActive: this.isActive,
      isPaused: this.isPaused,
      executionCount: this.executionCount,
      successCount: this.successCount,
      errorCount: this.errorCount,
      pollingInterval: this.pollingInterval,
      adaptiveInterval: this.adaptiveInterval,
      metrics: { ...this.metrics },
      performance: this.getPerformanceAssessment(),
      lastExecution: this.lastExecution
    };
  }

  /**
   * Reset batch statistics
   */
  reset() {
    this.executionCount = 0;
    this.successCount = 0;
    this.errorCount = 0;
    this.lastExecution = null;
    this.metrics = {
      averageResponseTime: 0,
      errorRate: 0,
      throughput: 0,
      compression: 0,
      cacheHitRate: 0,
      bandwidth: 0,
      responseTimes: [],
      errorHistory: [],
      throughputHistory: []
    };
    this.pollingInterval = this.adaptiveConfig.baseInterval;
  }
}

/**
 * Smart PID grouping analyzer
 */
class SmartPIDGrouper {
  constructor() {
    this.compatibilityMatrix = new Map();
    this.performanceData = new Map();
    this.groupingRules = this.createDefaultGroupingRules();
  }

  /**
   * Analyze PIDs for optimal grouping
   */
  analyzePIDGrouping(pidList, vehicleInfo = {}, performanceData = {}) {
    const analysis = {
      recommendations: [],
      groups: [],
      optimization: {
        estimatedBandwidthSaving: 0,
        estimatedResponseTimeImprovement: 0,
        estimatedErrorReduction: 0
      }
    };

    // Group PIDs by category
    const categorizedPIDs = this.categorizePIDs(pidList);
    
    // Apply grouping rules
    for (const [category, pids] of Object.entries(categorizedPIDs)) {
      const groups = this.applyGroupingRules(category, pids, vehicleInfo, performanceData);
      analysis.groups.push(...groups);
    }

    // Generate optimization recommendations
    analysis.recommendations = this.generateGroupingRecommendations(analysis.groups, performanceData);
    analysis.optimization = this.calculateOptimizationBenefits(pidList, analysis.groups);

    return analysis;
  }

  /**
   * Categorize PIDs by type and compatibility
   */
  categorizePIDs(pidList) {
    const categories = {
      engine: [],
      transmission: [],
      fuel: [],
      emissions: [],
      sensors: [],
      performance: [],
      diagnostics: [],
      manufacturer: [],
      realtime: [],
      periodic: []
    };

    for (const pidCode of pidList) {
      const pidInfo = this.getPIDInfo(pidCode);
      
      // Categorize by function - check manufacturer first (Mode 22) since 22E/22T/22F/22P
      // are manufacturer sub-modes that could also match engine/transmission/fuel/performance
      if (this.isManufacturerPID(pidCode)) {
        categories.manufacturer.push(pidCode);
      } else if (this.isEnginePID(pidCode)) {
        categories.engine.push(pidCode);
      } else if (this.isTransmissionPID(pidCode)) {
        categories.transmission.push(pidCode);
      } else if (this.isFuelPID(pidCode)) {
        categories.fuel.push(pidCode);
      } else if (this.isEmissionsPID(pidCode)) {
        categories.emissions.push(pidCode);
      } else if (this.isSensorPID(pidCode)) {
        categories.sensors.push(pidCode);
      } else if (this.isPerformancePID(pidCode)) {
        categories.performance.push(pidCode);
      } else if (this.isDiagnosticPID(pidCode)) {
        categories.diagnostics.push(pidCode);
      }

      // Categorize by update frequency
      if (pidInfo.isRealtime) {
        categories.realtime.push(pidCode);
      } else {
        categories.periodic.push(pidCode);
      }
    }

    return categories;
  }

  /**
   * Apply grouping rules to categorized PIDs
   */
  applyGroupingRules(category, pids, vehicleInfo, performanceData) {
    const rules = this.groupingRules[category] || this.groupingRules.default;
    const groups = [];

    let currentGroup = [];
    let groupIndex = 1;

    for (const pidCode of pids) {
      const pidInfo = this.getPIDInfo(pidCode);
      const performance = performanceData[pidCode] || {};

      // Check if PID is compatible with current group
      if (this.isPIDCompatibleWithGroup(pidCode, currentGroup, rules)) {
        currentGroup.push(pidCode);
      } else {
        // Start new group
        if (currentGroup.length > 0) {
          groups.push({
            groupId: `${category}_${groupIndex++}`,
            category,
            pids: [...currentGroup],
            config: this.generateGroupConfig(currentGroup, rules, vehicleInfo)
          });
        }
        currentGroup = [pidCode];
      }

      // Check group size limit
      if (currentGroup.length >= rules.maxGroupSize) {
        groups.push({
          groupId: `${category}_${groupIndex++}`,
          category,
          pids: [...currentGroup],
          config: this.generateGroupConfig(currentGroup, rules, vehicleInfo)
        });
        currentGroup = [];
      }
    }

    // Add final group
    if (currentGroup.length > 0) {
      groups.push({
        groupId: `${category}_${groupIndex}`,
        category,
        pids: [...currentGroup],
        config: this.generateGroupConfig(currentGroup, rules, vehicleInfo)
      });
    }

    return groups;
  }

  /**
   * Check if PID is compatible with existing group
   */
  isPIDCompatibleWithGroup(pidCode, group, rules) {
    if (group.length === 0) return true;

    // Check response time compatibility
    for (const existingPID of group) {
      if (!this.areResponseTimesCompatible(pidCode, existingPID, rules)) {
        return false;
      }
    }

    // Check protocol compatibility
    if (!this.areProtocolsCompatible(pidCode, group)) {
      return false;
    }

    // Check priority compatibility
    if (!this.arePrioritiesCompatible(pidCode, group, rules)) {
      return false;
    }

    return true;
  }

  /**
   * Generate configuration for a PID group
   */
  generateGroupConfig(pids, rules, vehicleInfo) {
    const pidInfos = pids.map(pid => this.getPIDInfo(pid));
    
    // Determine polling interval (use fastest required)
    const minInterval = Math.min(...pidInfos.map(info => info.pollingInterval || 1000));
    const maxInterval = Math.max(...pidInfos.map(info => info.pollingInterval || 1000));
    
    // Determine priority (use highest in group)
    const priorities = pidInfos.map(info => this.getPriorityValue(info.priority || 'normal'));
    const maxPriority = Math.max(...priorities);
    
    // Determine timeout (use longest for reliability)
    const maxTimeout = Math.max(...pidInfos.map(info => info.timeout || 2000));

    return {
      pollingInterval: Math.min(minInterval, rules.maxPollingInterval || 5000),
      priority: this.getPriorityName(maxPriority),
      timeout: Math.min(maxTimeout * 1.2, 5000), // Add 20% margin
      retryAttempts: rules.retryAttempts || 2,
      adaptiveInterval: rules.adaptiveInterval !== false,
      useCompression: rules.useCompression || false,
      enableCaching: rules.enableCaching !== false,
      errorThreshold: rules.errorThreshold || 0.1,
      responseTimeThreshold: rules.responseTimeThreshold || 1000
    };
  }

  /**
   * Create default grouping rules
   */
  createDefaultGroupingRules() {
    return {
      engine: {
        maxGroupSize: 6,
        maxPollingInterval: 2000,
        compatibilityRules: ['response_time', 'priority'],
        adaptiveInterval: true
      },
      transmission: {
        maxGroupSize: 4,
        maxPollingInterval: 3000,
        compatibilityRules: ['response_time'],
        adaptiveInterval: true
      },
      fuel: {
        maxGroupSize: 5,
        maxPollingInterval: 5000,
        compatibilityRules: ['priority'],
        adaptiveInterval: true
      },
      emissions: {
        maxGroupSize: 8,
        maxPollingInterval: 10000,
        compatibilityRules: ['response_time'],
        adaptiveInterval: false
      },
      performance: {
        maxGroupSize: 4,
        maxPollingInterval: 500,
        compatibilityRules: ['response_time', 'priority', 'protocol'],
        adaptiveInterval: true
      },
      realtime: {
        maxGroupSize: 3,
        maxPollingInterval: 200,
        compatibilityRules: ['response_time', 'priority'],
        adaptiveInterval: false
      },
      periodic: {
        maxGroupSize: 8,
        maxPollingInterval: 5000,
        compatibilityRules: ['response_time'],
        adaptiveInterval: true
      },
      default: {
        maxGroupSize: 6,
        maxPollingInterval: 2000,
        compatibilityRules: ['response_time'],
        adaptiveInterval: true
      }
    };
  }

  /**
   * Generate grouping recommendations
   */
  generateGroupingRecommendations(groups, performanceData) {
    const recommendations = [];

    for (const group of groups) {
      // Check for oversized groups
      if (group.pids.length > 6) {
        recommendations.push({
          type: 'split',
          priority: 'medium',
          message: `Group ${group.groupId} has ${group.pids.length} PIDs, consider splitting`,
          target: group.groupId
        });
      }

      // Check for undersized groups
      if (group.pids.length === 1) {
        recommendations.push({
          type: 'merge',
          priority: 'low',
          message: `Group ${group.groupId} has only 1 PID, consider merging`,
          target: group.groupId
        });
      }

      // Check for mixed priority groups
      const priorities = group.pids.map(pid => {
        const pidInfo = this.getPIDInfo(pid);
        return this.getPriorityValue(pidInfo.priority || 'normal');
      });
      
      const priorityRange = Math.max(...priorities) - Math.min(...priorities);
      if (priorityRange > 1) {
        recommendations.push({
          type: 'priority_mismatch',
          priority: 'high',
          message: `Group ${group.groupId} has mixed priorities, may affect performance`,
          target: group.groupId
        });
      }
    }

    return recommendations;
  }

  /**
   * Calculate optimization benefits
   */
  calculateOptimizationBenefits(originalPIDs, groups) {
    // Simplified benefit calculation
    const originalRequestCount = originalPIDs.length;
    const groupedRequestCount = groups.length;
    
    const bandwidthSaving = ((originalRequestCount - groupedRequestCount) / originalRequestCount) * 100;
    
    // Estimate response time improvement
    const avgGroupSize = groups.length > 0 ? 
      groups.reduce((sum, group) => sum + group.pids.length, 0) / groups.length : 1;
    const responseTimeImprovement = Math.min((avgGroupSize - 1) * 10, 50); // Up to 50% improvement
    
    // Estimate error reduction from fewer requests
    const errorReduction = Math.min(bandwidthSaving * 0.3, 30); // Up to 30% error reduction

    return {
      estimatedBandwidthSaving: Math.round(bandwidthSaving * 10) / 10,
      estimatedResponseTimeImprovement: Math.round(responseTimeImprovement * 10) / 10,
      estimatedErrorReduction: Math.round(errorReduction * 10) / 10
    };
  }

  /**
   * Utility methods for PID classification
   */
  
  getPIDInfo(pidCode) {
    // This would typically come from a PID database
    const pidDatabase = {
      '010C': { name: 'Engine RPM', priority: 'high', pollingInterval: 100, isRealtime: true },
      '010D': { name: 'Vehicle Speed', priority: 'high', pollingInterval: 200, isRealtime: true },
      '0104': { name: 'Engine Load', priority: 'medium', pollingInterval: 500, isRealtime: false },
      '0105': { name: 'Coolant Temperature', priority: 'medium', pollingInterval: 2000, isRealtime: false },
      // ... more PIDs would be defined here
    };

    return pidDatabase[pidCode] || { 
      name: 'Unknown PID', 
      priority: 'normal', 
      pollingInterval: 1000, 
      isRealtime: false 
    };
  }

  isEnginePID(pidCode) {
    const enginePIDs = ['010C', '0104', '0105', '0106', '0107', '0108', '0109', '010A', '010B'];
    return enginePIDs.includes(pidCode) || pidCode.startsWith('22E');
  }

  isTransmissionPID(pidCode) {
    return pidCode.startsWith('22T') || ['0164', '0165'].includes(pidCode);
  }

  isFuelPID(pidCode) {
    const fuelPIDs = ['012F', '0152', '0159', '0133'];
    return fuelPIDs.includes(pidCode) || pidCode.startsWith('22F');
  }

  isEmissionsPID(pidCode) {
    const emissionPIDs = ['0101', '0141', '0142', '0143', '0144', '0161'];
    return emissionPIDs.includes(pidCode);
  }

  isSensorPID(pidCode) {
    const sensorPIDs = ['0114', '0115', '0116', '0117', '0118', '0119'];
    return sensorPIDs.includes(pidCode);
  }

  isPerformancePID(pidCode) {
    const performancePIDs = ['015B', '015C', '015D'];
    return performancePIDs.includes(pidCode) || pidCode.startsWith('22P');
  }

  isDiagnosticPID(pidCode) {
    const diagnosticPIDs = ['0100', '0120', '0140', '0160'];
    return diagnosticPIDs.includes(pidCode);
  }

  isManufacturerPID(pidCode) {
    // Mode 22 PIDs are manufacturer-specific (22F=Ford, 22E, 22T, 22P are manufacturer sub-modes)
    return pidCode.startsWith('22');
  }

  areResponseTimesCompatible(pid1, pid2, rules) {
    const info1 = this.getPIDInfo(pid1);
    const info2 = this.getPIDInfo(pid2);
    
    const ratio = Math.max(info1.pollingInterval, info2.pollingInterval) / 
                 Math.min(info1.pollingInterval, info2.pollingInterval);
    
    return ratio <= (rules.maxIntervalRatio || 2);
  }

  areProtocolsCompatible(pidCode, group) {
    // For simplicity, assume all PIDs are compatible
    // In reality, this would check OBD protocol requirements
    return true;
  }

  arePrioritiesCompatible(pidCode, group, rules) {
    if (!rules.compatibilityRules.includes('priority')) return true;
    
    const pidPriority = this.getPriorityValue(this.getPIDInfo(pidCode).priority);
    const groupPriorities = group.map(pid => this.getPriorityValue(this.getPIDInfo(pid).priority));
    
    const maxPriority = Math.max(...groupPriorities);
    const minPriority = Math.min(...groupPriorities);
    
    return (pidPriority >= minPriority && pidPriority <= maxPriority + 1);
  }

  getPriorityValue(priority) {
    const values = { low: 1, normal: 2, medium: 3, high: 4, critical: 5 };
    return values[priority] || 2;
  }

  getPriorityName(value) {
    const names = { 1: 'low', 2: 'normal', 3: 'medium', 4: 'high', 5: 'critical' };
    return names[value] || 'normal';
  }
}

/**
 * Main PID Grouping and Batching Optimization System
 */
class PIDGroupingBatchingOptimizer extends EventEmitter {
  constructor(obdManager, options = {}) {
    super();

    this.obdManager = obdManager;
    this.grouper = new SmartPIDGrouper();
    
    this.options = {
      enableAutoBatching: options.enableAutoBatching !== false,
      enableAdaptivePolling: options.enableAdaptivePolling !== false,
      maxBatchSize: options.maxBatchSize || 8,
      batchTimeout: options.batchTimeout || 2000,
      optimizationInterval: options.optimizationInterval || 30000, // 30 seconds
      enablePerformanceTracking: options.enablePerformanceTracking !== false,
      enableDetailedLogging: options.enableDetailedLogging || false,
      ...options
    };

    // Batch management
    this.batches = new Map();
    this.batchExecutionQueue = [];
    this.activeBatches = new Set();
    
    // System state
    this.systemState = {
      isActive: false,
      totalPIDs: 0,
      totalBatches: 0,
      optimizationCount: 0,
      lastOptimization: null,
      currentStrategy: 'balanced'
    };

    // Performance tracking
    this.performanceMetrics = {
      totalRequests: 0,
      batchedRequests: 0,
      bandwidthSaved: 0,
      responseTimeImprovement: 0,
      errorRateReduction: 0,
      averageBatchSize: 0,
      optimizationHistory: []
    };

    // Optimization strategies
    this.strategies = {
      aggressive: { maxBatchSize: 8, minInterval: 100, adaptationRate: 0.3 },
      balanced: { maxBatchSize: 6, minInterval: 200, adaptationRate: 0.2 },
      conservative: { maxBatchSize: 4, minInterval: 500, adaptationRate: 0.1 },
      realtime: { maxBatchSize: 3, minInterval: 50, adaptationRate: 0.1 }
    };

    // Auto-optimization timer
    this.optimizationTimer = null;

    console.log('PID Grouping and Batching Optimizer initialized');
  }

  /**
   * Start the optimization system
   */
  start() {
    if (this.systemState.isActive) {
      console.warn('Optimizer already active');
      return;
    }

    this.systemState.isActive = true;
    
    if (this.options.enableAutoBatching) {
      this.startAutoOptimization();
    }

    this.emit('optimizerStarted');
    console.log('PID Grouping and Batching Optimizer started');
  }

  /**
   * Stop the optimization system
   */
  stop() {
    if (!this.systemState.isActive) {
      console.warn('Optimizer not active');
      return;
    }

    this.systemState.isActive = false;
    
    if (this.optimizationTimer) {
      clearInterval(this.optimizationTimer);
      this.optimizationTimer = null;
    }

    // Deactivate all batches
    for (const batch of this.batches.values()) {
      batch.isActive = false;
    }

    this.emit('optimizerStopped');
    console.log('PID Grouping and Batching Optimizer stopped');
  }

  /**
   * Optimize PID grouping and batching
   */
  optimizePIDGrouping(pidList, vehicleInfo = {}) {
    const startTime = Date.now();
    
    // Get current performance data
    const performanceData = this.gatherPerformanceData();
    
    // Analyze optimal grouping
    const analysis = this.grouper.analyzePIDGrouping(pidList, vehicleInfo, performanceData);
    
    // Create batches from analysis
    const createdBatches = [];
    for (const group of analysis.groups) {
      const batchId = this.createBatchFromGroup(group);
      if (batchId) {
        createdBatches.push(batchId);
      }
    }

    // Update system state
    this.systemState.totalPIDs = pidList.length;
    this.systemState.totalBatches = this.batches.size;
    this.systemState.optimizationCount++;
    this.systemState.lastOptimization = Date.now();

    // Record optimization
    const optimization = {
      timestamp: Date.now(),
      processingTime: Date.now() - startTime,
      inputPIDs: pidList.length,
      createdBatches: createdBatches.length,
      analysis,
      strategy: this.systemState.currentStrategy
    };

    this.performanceMetrics.optimizationHistory.push(optimization);
    
    // Keep only recent history
    if (this.performanceMetrics.optimizationHistory.length > 50) {
      this.performanceMetrics.optimizationHistory.shift();
    }

    this.emit('optimizationCompleted', optimization);

    if (this.options.enableDetailedLogging) {
      console.log(`Optimization completed: ${pidList.length} PIDs → ${createdBatches.length} batches`);
    }

    return optimization;
  }

  /**
   * Create batch from group analysis
   */
  createBatchFromGroup(group) {
    const batchId = group.groupId;
    
    // Remove existing batch if it exists
    if (this.batches.has(batchId)) {
      this.removeBatch(batchId);
    }

    // Apply current strategy settings
    const strategyConfig = this.strategies[this.systemState.currentStrategy];
    const batchConfig = {
      ...group.config,
      maxSize: Math.min(group.config.maxSize || 8, strategyConfig.maxBatchSize),
      name: `${group.category.charAt(0).toUpperCase()}${group.category.slice(1)} Batch`,
      description: `Optimized batch for ${group.category} PIDs`,
      category: group.category
    };

    const batch = new PIDBatch(batchId, batchConfig);
    
    // Add PIDs to batch
    for (const pidCode of group.pids) {
      try {
        batch.addPID(pidCode);
      } catch (error) {
        console.error(`Failed to add PID ${pidCode} to batch ${batchId}:`, error);
      }
    }

    if (batch.pidCodes.length > 0) {
      this.batches.set(batchId, batch);
      this.emit('batchCreated', { batchId, pidCount: batch.pidCodes.length });
      return batchId;
    }

    return null;
  }

  /**
   * Execute a batch
   */
  async executeBatch(batchId) {
    const batch = this.batches.get(batchId);
    if (!batch || !batch.isActive) {
      throw new Error(`Batch ${batchId} not found or not active`);
    }

    if (this.activeBatches.has(batchId)) {
      throw new Error(`Batch ${batchId} is already executing`);
    }

    this.activeBatches.add(batchId);
    const startTime = Date.now();

    try {
      // Execute batch query
      const result = await this.executeBatchQuery(batch);
      
      const responseTime = Date.now() - startTime;
      const dataSize = this.calculateDataSize(result);

      // Record successful execution
      batch.recordExecution(true, responseTime, dataSize);
      
      // Update performance metrics
      this.updatePerformanceMetrics(batch, true, responseTime, dataSize);

      this.emit('batchExecuted', {
        batchId,
        success: true,
        responseTime,
        dataSize,
        pidCount: batch.pidCodes.length
      });

      return result;

    } catch (error) {
      const responseTime = Date.now() - startTime;
      
      // Record failed execution
      batch.recordExecution(false, responseTime, 0, error);
      
      // Update performance metrics
      this.updatePerformanceMetrics(batch, false, responseTime, 0);

      this.emit('batchExecutionError', {
        batchId,
        error: error.message,
        responseTime
      });

      throw error;

    } finally {
      this.activeBatches.delete(batchId);
    }
  }

  /**
   * Execute actual batch query
   */
  async executeBatchQuery(batch) {
    const results = {};
    
    if (batch.pidCodes.length === 1) {
      // Single PID query
      const pidCode = batch.pidCodes[0];
      try {
        const response = await this.obdManager.queryPID(pidCode);
        results[pidCode] = response;
      } catch (error) {
        results[pidCode] = { error: error.message };
      }
    } else {
      // Multi-PID query (if supported)
      if (this.obdManager.supportsBatchQuery) {
        try {
          const batchResponse = await this.obdManager.queryPIDBatch(batch.pidCodes);
          Object.assign(results, batchResponse);
        } catch (error) {
          // Fallback to individual queries
          for (const pidCode of batch.pidCodes) {
            try {
              const response = await this.obdManager.queryPID(pidCode);
              results[pidCode] = response;
            } catch (pidError) {
              results[pidCode] = { error: pidError.message };
            }
          }
        }
      } else {
        // Individual queries with optimized timing
        for (const pidCode of batch.pidCodes) {
          try {
            const response = await this.obdManager.queryPID(pidCode);
            results[pidCode] = response;
            
            // Small delay between queries to avoid overwhelming the interface
            if (batch.pidCodes.indexOf(pidCode) < batch.pidCodes.length - 1) {
              await this.delay(50);
            }
          } catch (error) {
            results[pidCode] = { error: error.message };
          }
        }
      }
    }

    return results;
  }

  /**
   * Update performance metrics
   */
  updatePerformanceMetrics(batch, success, responseTime, dataSize) {
    this.performanceMetrics.totalRequests++;
    if (batch.pidCodes.length > 1) {
      this.performanceMetrics.batchedRequests++;
    }

    // Calculate bandwidth savings
    const individualRequestOverhead = batch.pidCodes.length * 50; // Estimated overhead per request
    const batchRequestOverhead = 50; // Single batch overhead
    const bandwidthSaved = Math.max(0, individualRequestOverhead - batchRequestOverhead);
    this.performanceMetrics.bandwidthSaved += bandwidthSaved;

    // Update average batch size
    const totalBatchRequests = this.performanceMetrics.batchedRequests || 1;
    this.performanceMetrics.averageBatchSize = 
      ((this.performanceMetrics.averageBatchSize * (totalBatchRequests - 1)) + batch.pidCodes.length) / totalBatchRequests;
  }

  /**
   * Gather current performance data
   */
  gatherPerformanceData() {
    const performanceData = {};
    
    for (const [batchId, batch] of this.batches) {
      for (const pidCode of batch.pidCodes) {
        performanceData[pidCode] = {
          batchId,
          averageResponseTime: batch.metrics.averageResponseTime,
          errorRate: batch.metrics.errorRate,
          throughput: batch.metrics.throughput,
          pollingInterval: batch.pollingInterval
        };
      }
    }

    return performanceData;
  }

  /**
   * Start auto-optimization
   */
  startAutoOptimization() {
    if (this.optimizationTimer) {
      clearInterval(this.optimizationTimer);
    }

    this.optimizationTimer = setInterval(() => {
      try {
        this.performAutoOptimization();
      } catch (error) {
        console.error('Auto-optimization error:', error);
      }
    }, this.options.optimizationInterval);
  }

  /**
   * Perform automatic optimization
   */
  performAutoOptimization() {
    if (!this.systemState.isActive) return;

    // Analyze current performance
    const performanceAnalysis = this.analyzeSystemPerformance();
    
    // Determine if optimization is needed
    if (performanceAnalysis.needsOptimization) {
      console.log('Auto-optimization triggered:', performanceAnalysis.reason);
      
      // Get current PIDs
      const currentPIDs = [];
      for (const batch of this.batches.values()) {
        currentPIDs.push(...batch.pidCodes);
      }

      // Re-optimize grouping
      this.optimizePIDGrouping(currentPIDs, {});

      this.emit('autoOptimizationPerformed', performanceAnalysis);
    }
  }

  /**
   * Analyze system performance
   */
  analyzeSystemPerformance() {
    const analysis = {
      needsOptimization: false,
      reason: '',
      metrics: {}
    };

    // Check average batch performance
    const batchPerformances = Array.from(this.batches.values()).map(batch => batch.getPerformanceAssessment());
    const poorPerformingBatches = batchPerformances.filter(perf => perf.overall === 'poor');

    if (poorPerformingBatches.length > batchPerformances.length * 0.3) {
      analysis.needsOptimization = true;
      analysis.reason = 'Too many poorly performing batches';
    }

    // Check system load
    const averageResponseTime = this.calculateAverageSystemResponseTime();
    if (averageResponseTime > 2000) {
      analysis.needsOptimization = true;
      analysis.reason = 'High system response time';
    }

    // Check error rates
    const systemErrorRate = this.calculateSystemErrorRate();
    if (systemErrorRate > 0.15) {
      analysis.needsOptimization = true;
      analysis.reason = 'High system error rate';
    }

    analysis.metrics = {
      averageResponseTime,
      systemErrorRate,
      poorPerformingBatches: poorPerformingBatches.length,
      totalBatches: batchPerformances.length
    };

    return analysis;
  }

  /**
   * Calculate average system response time
   */
  calculateAverageSystemResponseTime() {
    const responseTimes = [];
    for (const batch of this.batches.values()) {
      if (batch.metrics.responseTimes.length > 0) {
        responseTimes.push(...batch.metrics.responseTimes);
      }
    }
    
    return responseTimes.length > 0 ?
      responseTimes.reduce((sum, rt) => sum + rt, 0) / responseTimes.length : 0;
  }

  /**
   * Calculate system error rate
   */
  calculateSystemErrorRate() {
    let totalExecutions = 0;
    let totalErrors = 0;

    for (const batch of this.batches.values()) {
      totalExecutions += batch.executionCount;
      totalErrors += batch.errorCount;
    }

    return totalExecutions > 0 ? totalErrors / totalExecutions : 0;
  }

  /**
   * Set optimization strategy
   */
  setOptimizationStrategy(strategy) {
    if (!this.strategies[strategy]) {
      throw new Error(`Unknown optimization strategy: ${strategy}`);
    }

    this.systemState.currentStrategy = strategy;
    
    // Apply strategy to existing batches
    for (const batch of this.batches.values()) {
      const strategyConfig = this.strategies[strategy];
      batch.maxSize = Math.min(batch.maxSize, strategyConfig.maxBatchSize);
      batch.adaptiveConfig.minInterval = Math.max(batch.adaptiveConfig.minInterval, strategyConfig.minInterval);
      batch.adaptiveConfig.adaptationRate = strategyConfig.adaptationRate;
    }

    this.emit('strategyChanged', { strategy });
    console.log(`Optimization strategy changed to: ${strategy}`);
  }

  /**
   * Get system statistics
   */
  getSystemStatistics() {
    const batchStats = Array.from(this.batches.values()).map(batch => batch.getStatistics());
    
    return {
      systemState: { ...this.systemState },
      performanceMetrics: { ...this.performanceMetrics },
      batches: {
        total: this.batches.size,
        active: Array.from(this.batches.values()).filter(batch => batch.isActive).length,
        executing: this.activeBatches.size
      },
      performance: {
        averageSystemResponseTime: this.calculateAverageSystemResponseTime(),
        systemErrorRate: this.calculateSystemErrorRate(),
        totalPIDsManaged: batchStats.reduce((sum, stats) => sum + stats.pidCount, 0),
        averageBatchSize: this.performanceMetrics.averageBatchSize
      },
      batchStatistics: batchStats
    };
  }

  /**
   * Utility methods
   */
  
  calculateDataSize(result) {
    return JSON.stringify(result).length;
  }

  delay(ms) {
    return new Promise(resolve => setTimeout(resolve, ms));
  }

  removeBatch(batchId) {
    const batch = this.batches.get(batchId);
    if (batch) {
      batch.isActive = false;
      this.batches.delete(batchId);
      this.activeBatches.delete(batchId);
      this.emit('batchRemoved', { batchId });
      return true;
    }
    return false;
  }

  getBatch(batchId) {
    return this.batches.get(batchId);
  }

  getAllBatches() {
    return Array.from(this.batches.values());
  }

  /**
   * Cleanup and shutdown
   */
  shutdown() {
    this.stop();
    this.batches.clear();
    this.activeBatches.clear();
    this.batchExecutionQueue = [];
    this.removeAllListeners();
    
    console.log('PID Grouping and Batching Optimizer shut down');
  }
}

module.exports = {
  PIDGroupingBatchingOptimizer,
  PIDBatch,
  SmartPIDGrouper
};