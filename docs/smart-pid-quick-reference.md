# Smart PID Features - Developer Quick Reference Guide
**GaugeForge Phase 2.3 - Quick Implementation Guide**

## Quick Start Checklist

### ✅ 5-Minute Setup
```javascript
// 1. Import components
const { SmartPIDAutoDiscovery } = require('./smart-pid-autodiscovery');
const { PIDPerformanceProfiler } = require('./pid-performance-profiler');
const { ConditionalPIDActivationEngine } = require('./conditional-pid-activation-engine');
const { PIDGroupingBatchingOptimizer } = require('./pid-grouping-batching-optimizer');

// 2. Initialize (order matters!)
const autoDiscovery = new SmartPIDAutoDiscovery(obdManager);
const profiler = new PIDPerformanceProfiler();
const activationEngine = new ConditionalPIDActivationEngine(obdManager);
const optimizer = new PIDGroupingBatchingOptimizer(obdManager);

// 3. Start discovery first
const results = await autoDiscovery.startAutoDiscovery();

// 4. Register PIDs with profiler
results.supportedPIDs.all.forEach(pid => profiler.registerPID(pid));

// 5. Start all systems
profiler.startProfiling();
activationEngine.start();
optimizer.start();
```

### ⚡ Essential Event Listeners
```javascript
// Performance alerts (CRITICAL)
profiler.on('performanceAlert', (alert) => {
  if (alert.level === 'error') {
    console.error(`PID ${alert.pidCode} has poor performance: ${alert.assessment.overall}`);
    // Take action: reduce polling, skip temporarily
  }
});

// Rule activations (INFORMATIONAL)
activationEngine.on('ruleActivated', (activation) => {
  console.log(`Rule "${activation.ruleName}" activated ${activation.targetPIDs.length} PIDs`);
});

// Discovery completion (REQUIRED)
autoDiscovery.on('discoveryCompleted', (results) => {
  console.log(`Found ${results.supportedPIDs.all.length} PIDs for ${results.vehicleInfo.manufacturer}`);
});
```

---

## Common Patterns

### 🔄 Basic Integration Pattern
```javascript
class GaugeForgeSmartPID {
  constructor(obdManager) {
    this.components = {
      autoDiscovery: new SmartPIDAutoDiscovery(obdManager),
      profiler: new PIDPerformanceProfiler(),
      activationEngine: new ConditionalPIDActivationEngine(obdManager),
      optimizer: new PIDGroupingBatchingOptimizer(obdManager)
    };
  }
  
  async initialize() {
    // ALWAYS do discovery first
    const discovery = await this.components.autoDiscovery.startAutoDiscovery();
    
    // Register all discovered PIDs with profiler
    discovery.supportedPIDs.all.forEach(pid => {
      this.components.profiler.registerPID(pid, `PID ${pid}`);
    });
    
    // Start all systems
    this.components.profiler.startProfiling();
    this.components.activationEngine.start();
    this.components.optimizer.start();
    
    return discovery;
  }
  
  updateData(vehicleState, pidData) {
    // Update activation engine with new data
    this.components.activationEngine.updateVehicleState(vehicleState);
    this.components.activationEngine.updatePIDData(pidData);
    
    // Record performance data
    Object.entries(pidData).forEach(([pidCode, data]) => {
      this.components.profiler.recordPIDQuery(
        pidCode, data.success, data.responseTime, data.dataSize
      );
    });
  }
}
```

### 🏁 Performance Monitoring Pattern
```javascript
// Monitor system health every 30 seconds
setInterval(async () => {
  const report = profiler.generatePerformanceReport();
  
  // Check for problems
  const problemPIDs = Object.entries(report.pidPerformance)
    .filter(([_, perf]) => perf.assessment.overall === 'poor');
  
  if (problemPIDs.length > 0) {
    console.warn(`⚠️ ${problemPIDs.length} PIDs performing poorly:`);
    problemPIDs.forEach(([pid, perf]) => {
      console.warn(`  ${pid}: ${perf.metrics.errorRate.toFixed(1)}% errors`);
    });
  }
  
  // Global health check
  if (report.globalMetrics.errorRate.rate > 10) {
    console.error(`❌ High global error rate: ${report.globalMetrics.errorRate.rate}%`);
  }
}, 30000);
```

### 🎯 Rule Setup Pattern
```javascript
// Quick rule setup for common scenarios
function setupCommonRules(engine) {
  // High-performance monitoring
  engine.createRuleFromTemplate('high_rpm_performance', {
    name: 'Performance Mode',
    targetPIDs: ['015B', '015C', '0122']  // Oil pressure, oil temp, throttle
  });
  
  // Diagnostic monitoring
  engine.addRule({
    name: 'Check Engine Light',
    activationConditions: [{
      type: 'threshold',
      pidCode: '0101',  // Monitor status
      operator: 'neq',
      value: 0
    }],
    targetPIDs: ['0103', '0141', '0142'],  // Fuel trim, O2 sensors
    activationActions: ['enable', 'increase_priority']
  });
}
```

---

## Code Snippets

### 🔍 Discovery & Setup
```javascript
// Quick discovery with error handling
async function quickDiscovery(obdManager) {
  try {
    const autoDiscovery = new SmartPIDAutoDiscovery(obdManager, {
      timeoutDuration: 3000,
      enableDetailedLogging: true
    });
    
    const results = await autoDiscovery.startAutoDiscovery();
    console.log(`✅ Discovery complete: ${results.supportedPIDs.all.length} PIDs`);
    
    return results;
  } catch (error) {
    console.error('❌ Discovery failed:', error.message);
    // Fallback to manual PID list
    return { supportedPIDs: { all: ['010C', '010D', '0105'] } };  
  }
}
```

### 📊 Performance Tracking
```javascript
// Simple performance monitoring
function setupPerformanceMonitoring(profiler) {
  profiler.on('performanceAlert', (alert) => {
    const emoji = alert.level === 'error' ? '❌' : '⚠️';
    console.log(`${emoji} ${alert.pidCode}: ${alert.message}`);
    
    // Auto-fix common issues
    if (alert.assessment.responseTime === 'poor') {
      console.log(`🔧 Reducing polling frequency for ${alert.pidCode}`);
      // Implementation would depend on your polling system
    }
  });
}
```

### ⚡ Rule Templates
```javascript
// Custom rule for turbo vehicles
const turboRule = {
  name: 'Turbo Boost Monitoring',
  activationConditions: [{
    type: 'threshold',
    pidCode: '010B',  // MAP sensor
    operator: 'gt',
    value: 101.3,     // Above atmospheric pressure
    hysteresis: 2
  }],
  targetPIDs: ['22F001', '22F002'],  // Manufacturer boost PIDs
  activationActions: ['enable', 'increase_frequency'],
  deactivationActions: ['decrease_frequency']
};

// Add to engine
activationEngine.addRule(turboRule);
```

### 🔄 Batch Optimization
```javascript
// Quick optimization setup
function optimizeForVehicle(optimizer, vehicleInfo) {
  if (vehicleInfo.manufacturer === 'Ford' && vehicleInfo.year >= 2015) {
    optimizer.setOptimizationStrategy('aggressive');
  } else if (vehicleInfo.year < 2010) {
    optimizer.setOptimizationStrategy('conservative');
  } else {
    optimizer.setOptimizationStrategy('balanced');
  }
}
```

---

## Troubleshooting Checklist

### ❌ Discovery Issues
- [ ] Check OBD connection: `await obdManager.queryPID('0100')`
- [ ] Increase timeout: `timeoutDuration: 5000`
- [ ] Enable logging: `enableDetailedLogging: true`
- [ ] Try manual vehicle info: `startAutoDiscovery({ manufacturer: 'Ford' })`
- [ ] Check adapter compatibility with manufacturer PIDs

### ⚠️ Performance Issues  
- [ ] Check global error rate: `< 10%` is normal
- [ ] Monitor memory usage: `process.memoryUsage()`
- [ ] Reduce tracked PIDs: `maxTrackedPIDs: 50`
- [ ] Increase update interval: `profileUpdateInterval: 60000`
- [ ] Unregister unused PIDs: `profiler.unregisterPID()`

### 🔧 Rule Problems
- [ ] Verify rule enabled: `rule.enabled === true`
- [ ] Check cooldown period: `rule.lastActivation + rule.cooldownPeriod < Date.now()`
- [ ] Debug condition evaluation: `rule.evaluateRule(vehicleState, pidData)`
- [ ] Validate PID data format: `pidData[pidCode].value` exists
- [ ] Check hysteresis settings for oscillation

### ⚡ Optimization Issues
- [ ] Verify OBD manager supports batching: `obdManager.supportsBatchQuery`
- [ ] Check batch size limits: `maxBatchSize <= 8`
- [ ] Monitor batch success rate: Should be > 90%
- [ ] Try different strategy: `'conservative'` for problem connections
- [ ] Check for PID compatibility in batches

---

## Configuration Quick Reference

### 🚀 Performance-Focused Setup
```javascript
const performanceConfig = {
  autoDiscovery: {
    timeoutDuration: 1500,
    maxConcurrentScans: 5,
    enableAdaptiveScanning: true
  },
  profiler: {
    enableAutoOptimization: true,
    profileUpdateInterval: 15000  // Fast updates
  },
  activationEngine: {
    evaluationInterval: 500       // Responsive rules
  },
  optimizer: {
    defaultStrategy: 'aggressive',
    maxBatchSize: 8
  }
};
```

### 🛡️ Reliability-Focused Setup  
```javascript
const reliabilityConfig = {
  autoDiscovery: {
    timeoutDuration: 5000,
    scanRetryAttempts: 3,
    maxConcurrentScans: 2
  },
  profiler: {
    enableAutoOptimization: false,
    profileUpdateInterval: 60000   // Slower updates
  },
  activationEngine: {
    evaluationInterval: 2000       // Less aggressive
  },
  optimizer: {
    defaultStrategy: 'conservative',
    maxBatchSize: 4
  }
};
```

### 🔋 Low-Resource Setup
```javascript
const lowResourceConfig = {
  profiler: {
    maxTrackedPIDs: 25,
    enableTrendAnalysis: false,
    profileUpdateInterval: 120000
  },
  activationEngine: {
    maxRules: 25,
    enableRuleStatistics: false
  },
  optimizer: {
    enablePerformanceTracking: false,
    optimizationInterval: 60000
  }
};
```

---

## Common Gotchas & Solutions

### 🐛 Memory Leaks
**Problem**: Memory usage grows over time
```javascript
// ❌ Wrong - creates memory leak
profiler.registerPID('010C', 'Engine RPM');
profiler.registerPID('010C', 'Engine RPM');  // Duplicate!

// ✅ Right - check before registering
if (!profiler.getPIDTracker('010C')) {
  profiler.registerPID('010C', 'Engine RPM');
}

// ✅ Clean up when done
profiler.unregisterPID('010C');
```

### 🔄 Rule Oscillation
**Problem**: Rules activate/deactivate rapidly
```javascript
// ❌ Wrong - no hysteresis
{
  type: 'threshold',
  pidCode: '010C',
  operator: 'gt',
  value: 5000
}

// ✅ Right - with hysteresis
{
  type: 'threshold',
  pidCode: '010C',
  operator: 'gt',
  value: 5000,
  hysteresis: 200  // Prevents oscillation
}
```

### ⏱️ Timing Issues
**Problem**: Data arrives after rule evaluation
```javascript
// ❌ Wrong - race condition
activationEngine.updatePIDData(pidData);
activationEngine.evaluateRules();  // May miss new data

// ✅ Right - use events or delays
activationEngine.updatePIDData(pidData);
setTimeout(() => activationEngine.evaluateRules(), 100);

// ✅ Better - let auto-evaluation handle it
activationEngine.updatePIDData(pidData);
// Auto-evaluation will run on next cycle
```

### 🔌 Connection Handling
**Problem**: OBD adapter disconnects/reconnects
```javascript
// ✅ Handle connection state changes
obdManager.on('connectionLost', () => {
  console.log('🔌 OBD connection lost - pausing smart features');
  profiler.stopProfiling();
  activationEngine.pauseEvaluation();
  optimizer.stop();
});

obdManager.on('connectionRestored', async () => {
  console.log('🔌 OBD connection restored - resuming smart features');
  profiler.startProfiling();
  activationEngine.resumeEvaluation();
  optimizer.start();
});
```

---

## Performance Benchmarks

### Expected Performance Numbers
```
Discovery Time:      2-5 seconds (standard PIDs)
                    5-10 seconds (manufacturer PIDs)
Memory Usage:       10-50 MB (depends on tracked PIDs)
CPU Usage:          < 5% (typical load)
Response Time:      < 200ms (batch queries)
                    < 100ms (individual queries)
Error Rate:         < 5% (healthy system)
                    < 10% (acceptable)
```

### Performance Testing
```javascript
// Quick performance test
async function performanceTest(system) {
  const start = Date.now();
  const discovery = await system.initialize();
  const initTime = Date.now() - start;
  
  console.log(`Initialization: ${initTime}ms`);
  console.log(`PIDs discovered: ${discovery.supportedPIDs.all.length}`);
  console.log(`Memory usage: ${Math.round(process.memoryUsage().heapUsed / 1024 / 1024)}MB`);
  
  // Test batch performance
  const batchStart = Date.now();
  await system.optimizer.executeBatch('test_batch');
  const batchTime = Date.now() - batchStart;
  
  console.log(`Batch execution: ${batchTime}ms`);
}
```

---

## Support & Debugging

### Enable Debug Mode
```bash
# Environment variables for debugging
export DEBUG=smart-pid:*
export SMART_PID_DEBUG_LEVEL=verbose
export SMART_PID_LOG_PERFORMANCE=true
```

### Debug Event Monitoring
```javascript
// Monitor all events for debugging
const events = ['discoveryCompleted', 'performanceAlert', 'ruleActivated', 'batchExecuted'];

events.forEach(eventName => {
  // Assuming all components inherit from EventEmitter
  [autoDiscovery, profiler, activationEngine, optimizer].forEach((component, index) => {
    const componentNames = ['discovery', 'profiler', 'engine', 'optimizer'];
    component.on(eventName, (data) => {
      console.log(`🔍 [${componentNames[index]}] ${eventName}:`, data);
    });
  });
});
```

### Health Check Function
```javascript
function healthCheck(components) {
  const health = {
    discovery: components.autoDiscovery.isRunning,
    profiler: components.profiler.isRunning,
    engine: components.activationEngine.isRunning,
    optimizer: components.optimizer.isRunning,
    memory: process.memoryUsage().heapUsed / 1024 / 1024,
    timestamp: Date.now()
  };
  
  console.log('💊 Health check:', health);
  
  // Check for issues
  if (health.memory > 100) {
    console.warn('⚠️ High memory usage detected');
  }
  
  return health;
}

// Run health check every 5 minutes
setInterval(() => healthCheck(components), 300000);
```

This quick reference guide provides everything developers need for rapid implementation and troubleshooting of the Smart PID Features system!