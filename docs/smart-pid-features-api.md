# Smart PID Features - Complete API Documentation
**GaugeForge Phase 2.3 - Intelligent OBD-II PID Management**

## Overview

The Smart PID Features system provides intelligent automation for OBD-II PID management in GaugeForge. It consists of four integrated components that work together to discover, profile, activate, and optimize PID usage automatically.

## Table of Contents

1. [Smart PID Auto-Discovery](#smart-pid-auto-discovery)
2. [PID Performance Profiler](#pid-performance-profiler)
3. [Conditional PID Activation Engine](#conditional-pid-activation-engine)
4. [PID Grouping and Batching Optimizer](#pid-grouping-batching-optimizer)
5. [Integration Examples](#integration-examples)
6. [Configuration Reference](#configuration-reference)
7. [Best Practices](#best-practices)
8. [Troubleshooting](#troubleshooting)

---

## Smart PID Auto-Discovery

### Overview
The Smart PID Auto-Discovery system automatically detects supported PIDs by analyzing the vehicle and OBD interface capabilities.

### Classes

#### `SmartPIDAutoDiscovery`

**Constructor**
```javascript
const autoDiscovery = new SmartPIDAutoDiscovery(obdManager, options);
```

**Parameters:**
- `obdManager` - OBD interface manager
- `options` - Configuration object

**Options:**
```javascript
{
  timeoutDuration: 2000,           // Query timeout in ms
  maxConcurrentScans: 3,           // Maximum concurrent scan operations
  enableManufacturerScanning: true, // Enable manufacturer-specific PID scanning
  enableVINDecoding: true,         // Enable VIN decoding for vehicle identification
  enableAdaptiveScanning: true,    // Enable adaptive scanning strategies
  scanRetryAttempts: 2             // Number of retry attempts for failed queries
}
```

**Methods:**

##### `startAutoDiscovery(vehicleInfo)`
Starts comprehensive vehicle and PID discovery process.

```javascript
const results = await autoDiscovery.startAutoDiscovery({
  manufacturer: 'Ford',
  model: 'Mustang',
  year: 2020
});

console.log(`Discovered ${results.supportedPIDs.all.length} PIDs`);
console.log('Vehicle info:', results.vehicleInfo);
console.log('Recommendations:', results.recommendations);
```

**Returns:** Promise resolving to discovery results object

##### `identifyVehicle(providedInfo)`
Identifies vehicle through VIN and OBD queries.

```javascript
const vehicleInfo = await autoDiscovery.identifyVehicle();
console.log('VIN:', vehicleInfo.vin);
console.log('Decoded VIN:', vehicleInfo.vinDecoded);
```

##### `discoverStandardPIDs()`
Discovers supported standard OBD-II PIDs.

```javascript
const standardPIDs = await autoDiscovery.discoverStandardPIDs();
console.log('Standard PIDs:', standardPIDs);
```

##### `discoverManufacturerPIDs(vehicleInfo)`
Discovers manufacturer-specific PIDs based on vehicle information.

```javascript
const manufacturerPIDs = await autoDiscovery.discoverManufacturerPIDs(vehicleInfo);
console.log('Manufacturer PIDs:', manufacturerPIDs);
```

**Events:**
- `discoveryStarted` - Discovery process begins
- `vehicleIdentified` - Vehicle identification complete
- `standardPIDsDiscovered` - Standard PID discovery complete
- `manufacturerPIDsDiscovered` - Manufacturer PID discovery complete
- `adaptivePIDsDiscovered` - Adaptive PID discovery complete
- `pidDiscovered` - Individual PID discovered
- `scanProgress` - Discovery progress update
- `discoveryCompleted` - Full discovery process complete
- `discoveryError` - Discovery error occurred

**Example Usage:**
```javascript
const { SmartPIDAutoDiscovery } = require('./smart-pid-autodiscovery');

const autoDiscovery = new SmartPIDAutoDiscovery(obdManager, {
  enableDetailedLogging: true
});

// Listen for events
autoDiscovery.on('pidDiscovered', (pid) => {
  console.log(`Discovered PID: ${pid.pidCode} - ${pid.name}`);
});

autoDiscovery.on('discoveryCompleted', (results) => {
  console.log(`Discovery complete: ${results.supportedPIDs.all.length} PIDs found`);
  console.log('Vehicle capabilities:', results.capabilities);
});

// Start discovery
const results = await autoDiscovery.startAutoDiscovery();
```

#### `VINDecoder`

**Constructor**
```javascript
const vinDecoder = new VINDecoder();
```

**Methods:**

##### `decodeVIN(vin)`
Decodes a 17-character VIN to extract vehicle information.

```javascript
const decoded = vinDecoder.decodeVIN('1FA6P8TH5J5123456');

console.log('Manufacturer:', decoded.manufacturer);
console.log('Model Year:', decoded.modelYear);
console.log('Country:', decoded.country);
console.log('Ford-specific info:', decoded.fordSpecific);
```

**Returns:** Decoded VIN object with manufacturer-specific details

---

## PID Performance Profiler

### Overview
The PID Performance Profiler provides comprehensive performance tracking and analysis for OBD-II PID operations.

### Classes

#### `PIDPerformanceProfiler`

**Constructor**
```javascript
const profiler = new PIDPerformanceProfiler(options);
```

**Options:**
```javascript
{
  enableTrendAnalysis: true,        // Enable performance trend analysis
  enableAutoOptimization: true,     // Enable automatic optimization
  profileUpdateInterval: 30000,     // Profile update interval in ms
  maxTrackedPIDs: 200,              // Maximum number of PIDs to track
  enableDetailedLogging: false      // Enable detailed console logging
}
```

**Methods:**

##### `startProfiling()`
Starts performance profiling.

```javascript
profiler.startProfiling();
```

##### `stopProfiling()`
Stops profiling and returns performance report.

```javascript
const report = profiler.stopProfiling();
console.log('Performance summary:', report.summary);
```

##### `registerPID(pidCode, pidName, settings)`
Registers a PID for performance tracking.

```javascript
const tracker = profiler.registerPID('010C', 'Engine RPM', {
  expectedResponseSize: 4,
  timeout: 2000,
  isRealTime: true,
  isCritical: false
});
```

##### `recordPIDQuery(pidCode, success, responseTime, dataSize, errorType)`
Records the result of a PID query.

```javascript
profiler.recordPIDQuery('010C', true, 120, 8);
// Or for errors:
profiler.recordPIDQuery('010C', false, 2000, 0, 'timeout');
```

##### `generatePerformanceReport()`
Generates comprehensive performance report.

```javascript
const report = profiler.generatePerformanceReport();

console.log('Total PIDs tracked:', report.summary.totalPIDs);
console.log('Global error rate:', report.globalMetrics.errorRate.rate);
console.log('Average response time:', report.globalMetrics.responseTime.average);

// Individual PID performance
Object.entries(report.pidPerformance).forEach(([pidCode, performance]) => {
  console.log(`${pidCode}: ${performance.assessment.overall} performance`);
  performance.assessment.recommendations.forEach(rec => {
    console.log(`  - ${rec.message}`);
  });
});
```

**Events:**
- `profilingStarted` - Profiling session started
- `profilingStopped` - Profiling session stopped
- `pidRegistered` - PID registered for tracking
- `pidUnregistered` - PID unregistered from tracking
- `pidQueryRecorded` - PID query result recorded
- `performanceAlert` - Performance threshold exceeded
- `autoOptimizationApplied` - Automatic optimization applied
- `trendAnalysisComplete` - Trend analysis completed
- `allDataCleared` - All performance data cleared

#### `PIDPerformanceTracker`

Individual PID performance tracker (usually created internally).

**Methods:**

##### `recordQuery(success, responseTime, dataSize, errorType)`
Records a query result for this specific PID.

##### `getPerformanceAssessment()`
Returns performance assessment for this PID.

```javascript
const assessment = tracker.getPerformanceAssessment();

console.log('Overall performance:', assessment.overall);
console.log('Response time rating:', assessment.responseTime);
console.log('Error rate rating:', assessment.errorRate);
console.log('Trends:', assessment.trends);
console.log('Recommendations:', assessment.recommendations);
```

##### `getOptimalPollingInterval()`
Calculates optimal polling interval based on performance.

```javascript
const optimalInterval = tracker.getOptimalPollingInterval();
console.log(`Recommended interval: ${optimalInterval}ms`);
```

---

## Conditional PID Activation Engine

### Overview
The Conditional PID Activation Engine provides rule-based automatic PID activation and deactivation based on vehicle conditions.

### Classes

#### `ConditionalPIDActivationEngine`

**Constructor**
```javascript
const engine = new ConditionalPIDActivationEngine(pidManager, options);
```

**Options:**
```javascript
{
  evaluationInterval: 1000,        // Rule evaluation interval in ms
  enableAutoEvaluation: true,      // Enable automatic rule evaluation
  maxRules: 100,                   // Maximum number of rules
  enableRuleStatistics: true,      // Enable rule performance statistics
  enableDetailedLogging: false     // Enable detailed console logging
}
```

**Methods:**

##### `start()` / `stop()`
Start or stop the activation engine.

```javascript
engine.start();
// ... engine is now evaluating rules automatically
engine.stop();
```

##### `addRule(ruleConfig)`
Adds a new activation rule.

```javascript
const ruleId = engine.addRule({
  name: 'High RPM Performance',
  description: 'Activate performance PIDs during high RPM',
  activationConditions: [{
    type: 'threshold',
    pidCode: '010C',    // Engine RPM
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
  targetPIDs: ['015B', '015C'],    // Oil pressure, oil temp
  activationActions: ['enable', 'increase_priority'],
  deactivationActions: ['decrease_priority'],
  cooldownPeriod: 5000,
  maxActivationsPerHour: 50
});
```

##### `createRuleFromTemplate(templateName, customConfig)`
Creates a rule from a built-in template.

```javascript
// Available templates:
// - 'turbo_boost_detection'
// - 'high_rpm_performance'
// - 'transmission_gear_active'
// - 'engine_load_monitoring'
// - 'cold_start_monitoring'
// - 'diagnostic_trouble_detection'
// - 'fuel_efficiency_monitoring'

const ruleId = engine.createRuleFromTemplate('turbo_boost_detection', {
  name: 'Custom Turbo Monitor',
  targetPIDs: ['22F001', '22F002', '22F003']
});
```

##### `updateVehicleState(vehicleState)` / `updatePIDData(pidData)`
Updates vehicle state and PID data for rule evaluation.

```javascript
engine.updateVehicleState({
  speed: 60,
  gear: 'D',
  transmissionGear: 'D',
  troubleCodesPresent: false,
  sessionStartTime: Date.now() - 3600000
});

engine.updatePIDData({
  '010C': { value: 6000, timestamp: Date.now() },
  '010D': { value: 60, timestamp: Date.now() },
  '0104': { value: 85, timestamp: Date.now() },
  '010B': { value: 110, timestamp: Date.now() }
});
```

##### `evaluateRules()`
Manually evaluate all active rules.

```javascript
const results = engine.evaluateRules();

console.log(`Evaluated ${results.evaluatedRules} rules`);
results.actions.forEach(action => {
  console.log(`${action.type}: ${action.rule} affected PIDs: ${action.pids.join(', ')}`);
});
```

**Events:**
- `engineStarted` - Engine started
- `engineStopped` - Engine stopped
- `ruleAdded` - Rule added to engine
- `ruleRemoved` - Rule removed from engine
- `ruleActivated` - Rule activation triggered
- `ruleDeactivated` - Rule deactivation triggered
- `ruleGroupToggled` - Rule group enabled/disabled
- `rulesEvaluated` - Rule evaluation cycle completed
- `ruleEvaluationError` - Error during rule evaluation
- `vehicleStateUpdated` - Vehicle state updated
- `pidDataUpdated` - PID data updated
- `evaluationPaused` - Rule evaluation paused
- `evaluationResumed` - Rule evaluation resumed
- `allRulesReset` - All rules reset

#### `ActivationCondition`

Defines conditions for rule activation.

**Condition Types:**

##### Threshold Condition
```javascript
{
  type: 'threshold',
  pidCode: '010C',        // PID to monitor
  operator: 'gt',         // 'gt', 'gte', 'lt', 'lte', 'eq', 'neq'
  value: 5000,           // Threshold value
  hysteresis: 200        // Hysteresis to prevent oscillation
}
```

##### Range Condition
```javascript
{
  type: 'range',
  pidCode: '0105',        // Coolant temperature
  min: 80,               // Minimum value
  max: 100,              // Maximum value
  inclusive: true        // Include boundary values
}
```

##### Change Condition
```javascript
{
  type: 'change',
  pidCode: '010D',        // Vehicle speed
  changeType: 'increase', // 'absolute', 'increase', 'decrease', 'percentage'
  threshold: 10,         // Change threshold
  timeWindow: 5000       // Time window for change detection
}
```

##### Pattern Condition
```javascript
{
  type: 'pattern',
  pidCode: '010C',        // Engine RPM
  pattern: 'increasing',  // 'increasing', 'decreasing', 'oscillating', 'stable'
  timeWindow: 10000,     // Pattern detection window
  minOccurrences: 3      // Minimum pattern occurrences
}
```

##### Composite Condition
```javascript
{
  type: 'composite',
  operator: 'AND',       // 'AND', 'OR', 'NOT'
  conditions: [
    { type: 'threshold', pidCode: '010C', operator: 'gt', value: 5000 },
    { type: 'threshold', pidCode: '0104', operator: 'gt', value: 80 }
  ]
}
```

##### State Condition
```javascript
{
  type: 'state',
  stateKey: 'transmissionGear',  // Vehicle state property
  expectedValue: 'P',            // Expected value
  comparison: 'neq'              // 'eq', 'neq', 'contains', 'matches'
}
```

---

## PID Grouping and Batching Optimizer

### Overview
The PID Grouping and Batching Optimizer improves communication efficiency by intelligently grouping compatible PIDs and optimizing request patterns.

### Classes

#### `PIDGroupingBatchingOptimizer`

**Constructor**
```javascript
const optimizer = new PIDGroupingBatchingOptimizer(obdManager, options);
```

**Options:**
```javascript
{
  enableAutoBatching: true,        // Enable automatic batching
  enableAdaptivePolling: true,     // Enable adaptive polling intervals
  maxBatchSize: 8,                 // Maximum PIDs per batch
  batchTimeout: 2000,              // Batch execution timeout
  optimizationInterval: 30000,     // Auto-optimization interval
  enablePerformanceTracking: true, // Track performance metrics
  enableDetailedLogging: false     // Enable detailed logging
}
```

**Methods:**

##### `start()` / `stop()`
Start or stop the optimizer.

```javascript
optimizer.start();
// ... optimizer is now running
optimizer.stop();
```

##### `optimizePIDGrouping(pidList, vehicleInfo)`
Analyzes and optimizes PID grouping for the given list.

```javascript
const pidList = ['010C', '010D', '0104', '0105', '015B', '015C'];
const vehicleInfo = {
  manufacturer: 'Ford',
  model: 'Mustang',
  year: 2020,
  engine: 'V8 5.0L'
};

const optimization = optimizer.optimizePIDGrouping(pidList, vehicleInfo);

console.log(`Input: ${optimization.inputPIDs} PIDs`);
console.log(`Output: ${optimization.createdBatches} batches`);
console.log(`Estimated bandwidth saving: ${optimization.analysis.optimization.estimatedBandwidthSaving}%`);
console.log(`Estimated response time improvement: ${optimization.analysis.optimization.estimatedResponseTimeImprovement}%`);
```

##### `executeBatch(batchId)`
Executes a specific batch.

```javascript
const results = await optimizer.executeBatch('engine_1');
console.log('Batch results:', results);
```

##### `setOptimizationStrategy(strategy)`
Sets the optimization strategy.

```javascript
// Available strategies: 'aggressive', 'balanced', 'conservative', 'realtime'
optimizer.setOptimizationStrategy('aggressive');
```

##### `getSystemStatistics()`
Gets comprehensive system statistics.

```javascript
const stats = optimizer.getSystemStatistics();

console.log('System state:', stats.systemState);
console.log('Performance metrics:', stats.performanceMetrics);
console.log('Batch statistics:', stats.batchStatistics);
```

**Events:**
- `optimizerStarted` - Optimizer started
- `optimizerStopped` - Optimizer stopped
- `optimizationCompleted` - PID grouping optimization completed
- `batchCreated` - New batch created
- `batchRemoved` - Batch removed
- `batchExecuted` - Batch successfully executed
- `batchExecutionError` - Batch execution failed
- `autoOptimizationPerformed` - Auto-optimization performed
- `strategyChanged` - Optimization strategy changed

#### `PIDBatch`

Represents a group of PIDs that are queried together.

**Constructor**
```javascript
const batch = new PIDBatch('batch_id', {
  name: 'Engine Batch',
  maxSize: 6,
  pollingInterval: 1000,
  adaptiveInterval: true,
  priority: 'high'
});
```

**Methods:**

##### `addPID(pidCode)` / `removePID(pidCode)`
Add or remove PIDs from the batch.

```javascript
batch.addPID('010C');  // Add Engine RPM
batch.addPID('010D');  // Add Vehicle Speed
batch.removePID('010C'); // Remove Engine RPM
```

##### `recordExecution(success, responseTime, dataSize, error)`
Records batch execution results.

```javascript
batch.recordExecution(true, 150, 32);
// Or for errors:
batch.recordExecution(false, 2000, 0, new Error('Timeout'));
```

##### `getPerformanceAssessment()`
Gets performance assessment for the batch.

```javascript
const assessment = batch.getPerformanceAssessment();
console.log('Batch performance:', assessment.overall);
console.log('Response time:', assessment.responseTime);
console.log('Error rate:', assessment.errorRate);
```

---

## Integration Examples

### Complete Smart PID System Setup

```javascript
const { SmartPIDAutoDiscovery } = require('./smart-pid-autodiscovery');
const { PIDPerformanceProfiler } = require('./pid-performance-profiler');
const { ConditionalPIDActivationEngine } = require('./conditional-pid-activation-engine');
const { PIDGroupingBatchingOptimizer } = require('./pid-grouping-batching-optimizer');

class SmartPIDSystem {
  constructor(obdManager) {
    this.obdManager = obdManager;
    
    // Initialize components
    this.autoDiscovery = new SmartPIDAutoDiscovery(obdManager);
    this.profiler = new PIDPerformanceProfiler();
    this.activationEngine = new ConditionalPIDActivationEngine(obdManager);
    this.optimizer = new PIDGroupingBatchingOptimizer(obdManager);
    
    this.setupEventHandlers();
  }
  
  async initialize() {
    console.log('Initializing Smart PID System...');
    
    // 1. Auto-discover available PIDs
    const discoveryResults = await this.autoDiscovery.startAutoDiscovery();
    console.log(`Discovered ${discoveryResults.supportedPIDs.all.length} PIDs`);
    
    // 2. Set up performance profiling
    this.profiler.startProfiling();
    discoveryResults.supportedPIDs.all.forEach(pidCode => {
      this.profiler.registerPID(pidCode, `PID ${pidCode}`);
    });
    
    // 3. Set up conditional activation rules
    this.setupActivationRules(discoveryResults.capabilities);
    this.activationEngine.start();
    
    // 4. Optimize PID grouping and batching
    this.optimizer.start();
    this.optimizer.optimizePIDGrouping(
      discoveryResults.supportedPIDs.all,
      discoveryResults.vehicleInfo
    );
    
    console.log('Smart PID System initialized successfully');
    return discoveryResults;
  }
  
  setupActivationRules(capabilities) {
    // Set up rules based on detected capabilities
    if (capabilities.hasTurbo) {
      this.activationEngine.createRuleFromTemplate('turbo_boost_detection');
    }
    
    if (capabilities.hasPerformancePackage) {
      this.activationEngine.createRuleFromTemplate('high_rpm_performance');
    }
    
    // Custom rule for diagnostic monitoring
    this.activationEngine.addRule({
      name: 'Diagnostic Alert Monitoring',
      activationConditions: [{
        type: 'state',
        stateKey: 'troubleCodesPresent',
        expectedValue: true,
        comparison: 'eq'
      }],
      targetPIDs: ['0101', '0141', '0142'], // Monitor status PIDs
      activationActions: ['enable', 'increase_frequency', 'increase_priority'],
      deactivationActions: ['decrease_frequency', 'decrease_priority']
    });
  }
  
  setupEventHandlers() {
    // Performance alerts
    this.profiler.on('performanceAlert', (alert) => {
      console.warn(`Performance Alert: ${alert.pidCode} - ${alert.assessment.overall}`);
      
      if (alert.level === 'error') {
        // Temporarily reduce polling frequency for problematic PID
        this.optimizer.setOptimizationStrategy('conservative');
      }
    });
    
    // Rule activations
    this.activationEngine.on('ruleActivated', (activation) => {
      console.log(`Rule activated: ${activation.ruleName}`);
      console.log(`Affected PIDs: ${activation.targetPIDs.join(', ')}`);
      
      // Record activation for performance tracking
      activation.targetPIDs.forEach(pidCode => {
        if (this.profiler.getPIDTracker(pidCode)) {
          // PID is being activated, might see increased activity
          console.log(`PID ${pidCode} activated by rule`);
        }
      });
    });
    
    // Optimization events
    this.optimizer.on('autoOptimizationPerformed', (optimization) => {
      console.log(`Auto-optimization applied to ${optimization.length} batches`);
      optimization.forEach(opt => {
        console.log(`  ${opt.pidCode}: ${opt.currentInterval}ms → ${opt.optimalInterval}ms`);
      });
    });
  }
  
  updateVehicleData(vehicleState, pidData) {
    // Update all systems with new data
    this.activationEngine.updateVehicleState(vehicleState);
    this.activationEngine.updatePIDData(pidData);
    
    // Record performance data
    Object.entries(pidData).forEach(([pidCode, data]) => {
      if (data.success !== undefined && data.responseTime !== undefined) {
        this.profiler.recordPIDQuery(
          pidCode,
          data.success,
          data.responseTime,
          data.dataSize || 8,
          data.errorType
        );
      }
    });
  }
  
  async generateSystemReport() {
    const report = {
      timestamp: Date.now(),
      performance: this.profiler.generatePerformanceReport(),
      activation: this.activationEngine.getEngineStats(),
      optimization: this.optimizer.getSystemStatistics()
    };
    
    // Generate summary
    report.summary = {
      totalPIDs: report.performance.summary.totalPIDs,
      activePIDs: report.activation.rules.active,
      totalBatches: report.optimization.batches.total,
      averageResponseTime: report.performance.globalMetrics.responseTime.average,
      globalErrorRate: report.performance.globalMetrics.errorRate.rate,
      systemRecommendations: [
        ...report.performance.recommendations,
        ...this.generateSystemRecommendations(report)
      ]
    };
    
    return report;
  }
  
  generateSystemRecommendations(report) {
    const recommendations = [];
    
    // Check overall system health
    if (report.performance.globalMetrics.errorRate.rate > 10) {
      recommendations.push({
        type: 'performance',
        priority: 'high',
        message: 'High global error rate detected',
        suggestion: 'Consider reducing PID polling frequency or checking OBD adapter'
      });
    }
    
    if (report.optimization.performance.averageSystemResponseTime > 1000) {
      recommendations.push({
        type: 'optimization',
        priority: 'medium',
        message: 'High system response time',
        suggestion: 'Enable more aggressive batching strategy'
      });
    }
    
    return recommendations;
  }
  
  async shutdown() {
    console.log('Shutting down Smart PID System...');
    
    this.activationEngine.shutdown();
    this.profiler.clearAllData();
    this.optimizer.shutdown();
    
    console.log('Smart PID System shutdown complete');
  }
}

module.exports = { SmartPIDSystem };
```

### Real-time Monitoring Dashboard

```javascript
class SmartPIDDashboard {
  constructor(smartPIDSystem) {
    this.system = smartPIDSystem;
    this.updateInterval = 5000; // 5 seconds
    this.dashboardTimer = null;
  }
  
  start() {
    this.dashboardTimer = setInterval(() => {
      this.updateDashboard();
    }, this.updateInterval);
    
    console.log('Smart PID Dashboard started');
  }
  
  stop() {
    if (this.dashboardTimer) {
      clearInterval(this.dashboardTimer);
      this.dashboardTimer = null;
    }
    console.log('Smart PID Dashboard stopped');
  }
  
  async updateDashboard() {
    try {
      const report = await this.system.generateSystemReport();
      
      // Display key metrics
      console.clear();
      console.log('=== Smart PID System Dashboard ===');
      console.log(`Timestamp: ${new Date(report.timestamp).toLocaleString()}`);
      console.log('');
      
      // Performance Overview
      console.log('📊 Performance Overview:');
      console.log(`  Total PIDs Tracked: ${report.summary.totalPIDs}`);
      console.log(`  Active PIDs: ${report.summary.activePIDs}`);
      console.log(`  Total Batches: ${report.summary.totalBatches}`);
      console.log(`  Average Response Time: ${report.summary.averageResponseTime.toFixed(1)}ms`);
      console.log(`  Global Error Rate: ${report.summary.globalErrorRate.toFixed(1)}%`);
      console.log('');
      
      // Top Performing PIDs
      const topPerformers = Object.entries(report.performance.pidPerformance)
        .filter(([_, perf]) => perf.assessment.overall === 'good')
        .slice(0, 5);
      
      console.log('⭐ Top Performing PIDs:');
      topPerformers.forEach(([pidCode, perf]) => {
        console.log(`  ${pidCode} (${perf.pidName}): ${perf.metrics.averageResponseTime.toFixed(0)}ms avg`);
      });
      console.log('');
      
      // Problem PIDs
      const problemPIDs = Object.entries(report.performance.pidPerformance)
        .filter(([_, perf]) => perf.assessment.overall === 'poor')
        .slice(0, 5);
      
      if (problemPIDs.length > 0) {
        console.log('⚠️  Problem PIDs:');
        problemPIDs.forEach(([pidCode, perf]) => {
          console.log(`  ${pidCode} (${perf.pidName}): ${perf.assessment.overall} - ${perf.metrics.errorRate.toFixed(1)}% errors`);
        });
        console.log('');
      }
      
      // Active Rules
      const activeRules = report.activation.ruleStatistics
        .filter(rule => rule.isActive)
        .slice(0, 3);
      
      if (activeRules.length > 0) {
        console.log('🔥 Active Rules:');
        activeRules.forEach(rule => {
          console.log(`  ${rule.name}: ${rule.recentActivations} recent activations`);
        });
        console.log('');
      }
      
      // System Recommendations
      if (report.summary.systemRecommendations.length > 0) {
        console.log('💡 Recommendations:');
        report.summary.systemRecommendations.slice(0, 3).forEach(rec => {
          console.log(`  [${rec.priority.toUpperCase()}] ${rec.message}`);
        });
      }
      
    } catch (error) {
      console.error('Dashboard update error:', error);
    }
  }
}
```

---

## Configuration Reference

### Environment Variables

```bash
# Smart PID Features Configuration
SMART_PID_AUTO_DISCOVERY_ENABLED=true
SMART_PID_DISCOVERY_TIMEOUT=5000
SMART_PID_MANUFACTURER_SCANNING=true
SMART_PID_VIN_DECODING=true

SMART_PID_PROFILER_ENABLED=true
SMART_PID_PROFILER_MAX_PIDS=200
SMART_PID_PROFILER_UPDATE_INTERVAL=30000

SMART_PID_ACTIVATION_ENABLED=true
SMART_PID_ACTIVATION_MAX_RULES=100
SMART_PID_ACTIVATION_EVAL_INTERVAL=1000

SMART_PID_OPTIMIZER_ENABLED=true
SMART_PID_OPTIMIZER_MAX_BATCH_SIZE=8
SMART_PID_OPTIMIZER_AUTO_OPTIMIZATION=true
```

### Configuration File Example

```yaml
# config/smart-pid-features.yaml
smartPIDFeatures:
  autoDiscovery:
    enabled: true
    timeoutDuration: 2000
    maxConcurrentScans: 3
    enableManufacturerScanning: true
    enableVINDecoding: true
    enableAdaptiveScanning: true
    scanRetryAttempts: 2
    
  profiler:
    enabled: true
    enableTrendAnalysis: true
    enableAutoOptimization: true
    profileUpdateInterval: 30000
    maxTrackedPIDs: 200
    enableDetailedLogging: false
    
  activationEngine:
    enabled: true
    evaluationInterval: 1000
    enableAutoEvaluation: true
    maxRules: 100
    enableRuleStatistics: true
    enableDetailedLogging: false
    
    # Built-in rule templates to enable
    enabledTemplates:
      - turbo_boost_detection
      - high_rpm_performance
      - transmission_gear_active
      - engine_load_monitoring
      
  optimizer:
    enabled: true
    enableAutoBatching: true
    enableAdaptivePolling: true
    maxBatchSize: 8
    batchTimeout: 2000
    optimizationInterval: 30000
    enablePerformanceTracking: true
    defaultStrategy: balanced  # aggressive, balanced, conservative, realtime
```

---

## Best Practices

### 1. System Initialization
- Always perform auto-discovery first to understand vehicle capabilities
- Register discovered PIDs with the profiler before starting other systems
- Set up activation rules based on discovered vehicle features
- Start optimization after initial PID registration

### 2. Performance Monitoring
- Monitor global error rates and response times regularly
- Set up alerts for performance degradation
- Use trend analysis to predict potential issues
- Regularly review and adjust PID priorities

### 3. Rule Management
- Use built-in templates as starting points for custom rules
- Implement hysteresis in threshold conditions to prevent oscillation
- Set appropriate cooldown periods to prevent excessive activations
- Group related rules for easier management

### 4. Optimization Strategies
- Start with 'balanced' strategy and adjust based on performance
- Use 'aggressive' for high-performance scenarios
- Use 'conservative' when experiencing connectivity issues
- Use 'realtime' only for critical, time-sensitive applications

### 5. Error Handling
- Implement proper error handling for all async operations
- Set up fallback mechanisms for when smart features fail
- Log errors appropriately without overwhelming the system
- Provide graceful degradation when components are unavailable

---

## Troubleshooting

### Common Issues

#### Auto-Discovery Problems

**Issue**: Discovery times out or finds no PIDs
```javascript
// Solution: Increase timeout and enable detailed logging
const autoDiscovery = new SmartPIDAutoDiscovery(obdManager, {
  timeoutDuration: 5000,
  scanRetryAttempts: 3,
  enableDetailedLogging: true
});

// Check OBD connection
try {
  const testPID = await obdManager.queryPID('0100');
  console.log('OBD connection OK');
} catch (error) {
  console.error('OBD connection failed:', error);
}
```

**Issue**: VIN decoding fails
```javascript
// Solution: Manual VIN provision or vehicle info override
const results = await autoDiscovery.startAutoDiscovery({
  manufacturer: 'Ford',
  model: 'Mustang',
  year: 2020,
  vin: 'MANUAL_VIN_INPUT'
});
```

#### Performance Profiler Issues

**Issue**: High memory usage with many PIDs
```javascript
// Solution: Limit tracked PIDs and sample window
const profiler = new PIDPerformanceProfiler({
  maxTrackedPIDs: 50,  // Reduce from default 200
  profileUpdateInterval: 60000  // Reduce update frequency
});

// Unregister unused PIDs
profiler.unregisterPID('unused_pid_code');
```

**Issue**: Performance recommendations not accurate
```javascript
// Solution: Ensure adequate sample size
const tracker = profiler.getPIDTracker('010C');
if (tracker && tracker.queryHistory.length < 10) {
  console.log('Insufficient samples for accurate assessment');
  // Wait for more data or manually record queries
}
```

#### Activation Engine Issues

**Issue**: Rules not triggering
```javascript
// Solution: Debug condition evaluation
const rule = engine.getRule('rule_id');
const evaluation = rule.evaluateRule(vehicleState, pidData);

console.log('Rule evaluation:', evaluation);
console.log('Current PID data:', pidData);
console.log('Activation conditions:', rule.activationConditions);

// Check if rule is enabled and not in cooldown
console.log('Rule enabled:', rule.enabled);
console.log('Last activation:', rule.lastActivation);
console.log('Cooldown period:', rule.cooldownPeriod);
```

**Issue**: Too many rule activations
```javascript
// Solution: Adjust cooldown and rate limiting
engine.addRule({
  // ... other config
  cooldownPeriod: 10000,  // Increase cooldown
  maxActivationsPerHour: 20  // Reduce max activations
});
```

#### Optimizer Issues

**Issue**: Poor batching performance
```javascript
// Solution: Analyze grouping recommendations
const pidList = ['010C', '010D', '0104'];
const analysis = optimizer.grouper.analyzePIDGrouping(pidList);

console.log('Grouping recommendations:', analysis.recommendations);
console.log('Optimization benefits:', analysis.optimization);

// Try different strategy
optimizer.setOptimizationStrategy('conservative');
```

**Issue**: Batch execution failures
```javascript
// Solution: Check OBD manager batch support
if (!obdManager.supportsBatchQuery) {
  console.log('OBD manager does not support batch queries');
  // Will fall back to individual queries automatically
}

// Monitor batch performance
optimizer.on('batchExecutionError', (error) => {
  console.error(`Batch ${error.batchId} failed:`, error.error);
  // Consider reducing batch size or switching strategies
});
```

### Debugging Tools

#### Enable Detailed Logging
```javascript
// Enable logging for all components
const debugOptions = {
  enableDetailedLogging: true
};

const autoDiscovery = new SmartPIDAutoDiscovery(obdManager, debugOptions);
const profiler = new PIDPerformanceProfiler(debugOptions);
const engine = new ConditionalPIDActivationEngine(pidManager, debugOptions);
const optimizer = new PIDGroupingBatchingOptimizer(obdManager, debugOptions);
```

#### Performance Monitoring
```javascript
// Set up comprehensive monitoring
function monitorSystemHealth(smartPIDSystem) {
  setInterval(async () => {
    const report = await smartPIDSystem.generateSystemReport();
    
    // Check for warning conditions
    if (report.summary.globalErrorRate > 10) {
      console.warn('High error rate detected:', report.summary.globalErrorRate);
    }
    
    if (report.summary.averageResponseTime > 1000) {
      console.warn('High response time detected:', report.summary.averageResponseTime);
    }
    
    // Log system status
    console.log('System health check:', {
      totalPIDs: report.summary.totalPIDs,
      activePIDs: report.summary.activePIDs,
      errorRate: report.summary.globalErrorRate,
      responseTime: report.summary.averageResponseTime
    });
  }, 30000);  // Every 30 seconds
}
```

#### Memory Usage Monitoring
```javascript
// Monitor memory usage
function monitorMemoryUsage(components) {
  setInterval(() => {
    const used = process.memoryUsage();
    
    console.log('Memory usage:', {
      rss: `${Math.round(used.rss / 1024 / 1024)} MB`,
      heapTotal: `${Math.round(used.heapTotal / 1024 / 1024)} MB`,
      heapUsed: `${Math.round(used.heapUsed / 1024 / 1024)} MB`
    });
    
    // Component-specific memory checks
    console.log('Component stats:', {
      trackedPIDs: components.profiler.pidTrackers.size,
      activeRules: components.engine.rules.size,
      activeBatches: components.optimizer.batches.size
    });
  }, 60000);  // Every minute
}
```

This completes the comprehensive API documentation for the Smart PID Features system. The documentation covers all classes, methods, configuration options, integration examples, and troubleshooting guidance needed for successful implementation and usage.