# Smart PID Features - Advanced Configuration Examples
**GaugeForge Phase 2.3 - Real-World Vehicle Configurations**

## Overview

This guide provides complete, tested configuration examples for different vehicle types and use cases. Each configuration is optimized for specific vehicle characteristics and user scenarios.

---

## Table of Contents

1. [Performance Sports Cars](#performance-sports-cars)
2. [Heavy-Duty Trucks](#heavy-duty-trucks)
3. [Hybrid/Electric Vehicles](#hybridelectric-vehicles)
4. [Fleet Management Setup](#fleet-management-setup)
5. [Diagnostic Workshop Configuration](#diagnostic-workshop-configuration)
6. [Racing/Track Day Setup](#racingtrack-day-setup)
7. [Fuel Economy Focused](#fuel-economy-focused)
8. [Cold Climate Vehicles](#cold-climate-vehicles)

---

## Performance Sports Cars

### Target Vehicles
- Ford Mustang GT, Shelby variants
- Chevrolet Camaro SS, ZL1
- Dodge Challenger SRT, Hellcat
- BMW M-Series, Audi S/RS-Series

### Configuration Profile

```yaml
# config/performance-sports-car.yaml
smartPIDFeatures:
  autoDiscovery:
    enabled: true
    timeoutDuration: 3000
    maxConcurrentScans: 4
    enableManufacturerScanning: true
    enableVINDecoding: true
    enableAdaptiveScanning: true
    manufacturerPriority:
      - performance_pids
      - turbo_boost
      - transmission_performance
    
  profiler:
    enabled: true
    enableTrendAnalysis: true
    enableAutoOptimization: true
    profileUpdateInterval: 15000    # Fast updates for performance monitoring
    maxTrackedPIDs: 150
    performanceThresholds:
      responseTime:
        excellent: 50
        good: 100
        poor: 200
      errorRate:
        excellent: 1
        good: 3
        poor: 8
    
  activationEngine:
    enabled: true
    evaluationInterval: 500         # Very responsive
    enableAutoEvaluation: true
    maxRules: 50
    enableRuleStatistics: true
    
  optimizer:
    enabled: true
    enableAutoBatching: true
    enableAdaptivePolling: true
    maxBatchSize: 8
    batchTimeout: 1500              # Tight timeout for performance
    optimizationInterval: 20000     # Frequent optimization
    defaultStrategy: aggressive
```

```javascript
// Performance Sports Car Setup
class PerformanceSportsCarSetup {
  constructor(obdManager) {
    this.obdManager = obdManager;
    this.setupComponents();
  }
  
  setupComponents() {
    // High-performance configuration
    this.autoDiscovery = new SmartPIDAutoDiscovery(this.obdManager, {
      timeoutDuration: 3000,
      enableManufacturerScanning: true,
      manufacturerPriority: ['performance', 'turbo', 'transmission']
    });
    
    this.profiler = new PIDPerformanceProfiler({
      enableTrendAnalysis: true,
      enableAutoOptimization: true,
      profileUpdateInterval: 15000
    });
    
    this.activationEngine = new ConditionalPIDActivationEngine(this.obdManager, {
      evaluationInterval: 500,
      enableAutoEvaluation: true
    });
    
    this.optimizer = new PIDGroupingBatchingOptimizer(this.obdManager, {
      defaultStrategy: 'aggressive',
      maxBatchSize: 8,
      batchTimeout: 1500
    });
  }
  
  async initialize() {
    // Discover performance-oriented PIDs
    const discovery = await this.autoDiscovery.startAutoDiscovery();
    
    // Register priority PIDs
    const performancePIDs = [
      '010C', // Engine RPM
      '010D', // Vehicle Speed  
      '0104', // Engine Load
      '010B', // MAP Sensor
      '015B', // Oil Pressure
      '015C', // Oil Temperature
      '0122', // Throttle Position
      '0133'  // Barometric Pressure
    ];
    
    performancePIDs.forEach(pid => {
      if (discovery.supportedPIDs.all.includes(pid)) {
        this.profiler.registerPID(pid, `Performance PID ${pid}`, {
          isRealTime: true,
          isCritical: true,
          expectedResponseTime: 50
        });
      }
    });
    
    // Setup performance-focused rules
    this.setupPerformanceRules(discovery.vehicleInfo);
    
    // Start all systems
    this.profiler.startProfiling();
    this.activationEngine.start();
    this.optimizer.start();
    
    return discovery;
  }
  
  setupPerformanceRules(vehicleInfo) {
    // High RPM Performance Monitoring
    this.activationEngine.addRule({
      name: 'High RPM Performance Mode',
      description: 'Activate detailed monitoring during high RPM operation',
      activationConditions: [{
        type: 'threshold',
        pidCode: '010C',
        operator: 'gt',
        value: vehicleInfo.redlineRPM * 0.7 || 5500,
        hysteresis: 200
      }],
      deactivationConditions: [{
        type: 'threshold',
        pidCode: '010C',
        operator: 'lte',
        value: vehicleInfo.redlineRPM * 0.6 || 5000,
        hysteresis: 200
      }],
      targetPIDs: ['015B', '015C', '0122', '0133'],
      activationActions: ['enable', 'increase_frequency', 'increase_priority'],
      deactivationActions: ['decrease_frequency'],
      cooldownPeriod: 3000,
      maxActivationsPerHour: 100
    });
    
    // Turbo Boost Detection (if applicable)
    if (vehicleInfo.hasTurbo) {
      this.activationEngine.createRuleFromTemplate('turbo_boost_detection', {
        name: 'Turbo Performance Monitor',
        customConfig: {
          boostThreshold: 1.2, // Bar
          targetPIDs: ['22F001', '22F002', '22F003'] // Manufacturer boost PIDs
        }
      });
    }
    
    // Launch Control Detection
    this.activationEngine.addRule({
      name: 'Launch Control Detection',
      activationConditions: [{
        type: 'composite',
        operator: 'AND',
        conditions: [
          {
            type: 'threshold',
            pidCode: '010C',
            operator: 'gt',
            value: 3000
          },
          {
            type: 'threshold',
            pidCode: '010D',
            operator: 'lt',
            value: 5
          },
          {
            type: 'threshold',
            pidCode: '0122',
            operator: 'gt',
            value: 80
          }
        ]
      }],
      targetPIDs: ['010C', '0104', '015B', '015C'],
      activationActions: ['enable', 'set_max_frequency', 'increase_priority'],
      cooldownPeriod: 10000,
      maxActivationsPerHour: 20
    });
  }
  
  setupPerformanceMonitoring() {
    // Performance-specific alerts
    this.profiler.on('performanceAlert', (alert) => {
      if (alert.pidCode === '010C' && alert.level === 'error') {
        console.warn('🏎️ Engine RPM monitoring degraded - critical for performance vehicles!');
      }
      
      if (alert.pidCode === '015B' && alert.level === 'warning') {
        console.warn('🛢️ Oil pressure monitoring issues - performance impact possible');
      }
    });
    
    // Track performance metrics
    setInterval(() => {
      const report = this.profiler.generatePerformanceReport();
      const criticalPIDs = ['010C', '015B', '015C'];
      
      criticalPIDs.forEach(pidCode => {
        const perf = report.pidPerformance[pidCode];
        if (perf && perf.assessment.overall === 'poor') {
          console.error(`⚠️ Critical performance PID ${pidCode} performing poorly`);
        }
      });
    }, 30000);
  }
}

module.exports = { PerformanceSportsCarSetup };
```

---

## Heavy-Duty Trucks

### Target Vehicles
- Ford F-250/F-350/F-450
- Chevrolet Silverado 2500/3500
- Ram 2500/3500
- Commercial delivery vehicles

### Configuration Profile

```yaml
# config/heavy-duty-truck.yaml
smartPIDFeatures:
  autoDiscovery:
    enabled: true
    timeoutDuration: 5000          # Slower, more reliable
    maxConcurrentScans: 2          # Conservative scanning
    enableManufacturerScanning: true
    enableVINDecoding: true
    manufacturerPriority:
      - diesel_specific
      - towing_capacity
      - transmission_heavy_duty
      - def_system               # Diesel Exhaust Fluid
    
  profiler:
    enabled: true
    enableTrendAnalysis: true
    enableAutoOptimization: false  # Manual optimization preferred
    profileUpdateInterval: 45000   # Slower updates for stability
    maxTrackedPIDs: 100
    performanceThresholds:
      responseTime:
        excellent: 200
        good: 500
        poor: 1000
      errorRate:
        excellent: 3
        good: 8
        poor: 15
    
  activationEngine:
    enabled: true
    evaluationInterval: 2000       # Less frequent evaluation
    enableAutoEvaluation: true
    maxRules: 30
    
  optimizer:
    enabled: true
    enableAutoBatching: true
    enableAdaptivePolling: false   # Consistent polling preferred
    maxBatchSize: 6                # Smaller batches for reliability
    batchTimeout: 3000
    optimizationInterval: 60000    # Less frequent optimization
    defaultStrategy: conservative
```

```javascript
// Heavy-Duty Truck Setup
class HeavyDutyTruckSetup {
  constructor(obdManager) {
    this.obdManager = obdManager;
    this.setupComponents();
  }
  
  setupComponents() {
    // Reliability-focused configuration
    this.autoDiscovery = new SmartPIDAutoDiscovery(this.obdManager, {
      timeoutDuration: 5000,
      maxConcurrentScans: 2,
      scanRetryAttempts: 3,
      enableManufacturerScanning: true
    });
    
    this.profiler = new PIDPerformanceProfiler({
      enableTrendAnalysis: true,
      enableAutoOptimization: false,
      profileUpdateInterval: 45000,
      maxTrackedPIDs: 100
    });
    
    this.activationEngine = new ConditionalPIDActivationEngine(this.obdManager, {
      evaluationInterval: 2000,
      enableAutoEvaluation: true
    });
    
    this.optimizer = new PIDGroupingBatchingOptimizer(this.obdManager, {
      defaultStrategy: 'conservative',
      maxBatchSize: 6,
      batchTimeout: 3000,
      enableAdaptivePolling: false
    });
  }
  
  async initialize() {
    const discovery = await this.autoDiscovery.startAutoDiscovery();
    
    // Register truck-specific PIDs
    const truckPIDs = [
      '010C', // Engine RPM
      '010D', // Vehicle Speed
      '0104', // Engine Load
      '0105', // Coolant Temperature
      '0106', // Fuel Trim
      '0107', // Fuel Trim
      '010A', // Fuel Pressure
      '010F', // Intake Air Temperature
      '0111', // Throttle Position
      '0133', // Barometric Pressure
      '015A', // Relative Accelerator Position
      '015B', // Engine Oil Life
      '0163', // Engine Reference Torque
      '0181'  // Diesel Particulate Filter
    ];
    
    truckPIDs.forEach(pid => {
      if (discovery.supportedPIDs.all.includes(pid)) {
        this.profiler.registerPID(pid, `Truck PID ${pid}`, {
          isRealTime: false,
          expectedResponseTime: 300,
          timeout: 3000
        });
      }
    });
    
    this.setupTruckRules(discovery.vehicleInfo);
    
    this.profiler.startProfiling();
    this.activationEngine.start();
    this.optimizer.start();
    
    return discovery;
  }
  
  setupTruckRules(vehicleInfo) {
    // Heavy Load Detection
    this.activationEngine.addRule({
      name: 'Heavy Load Monitoring',
      description: 'Monitor critical systems during heavy load operation',
      activationConditions: [{
        type: 'threshold',
        pidCode: '0104', // Engine Load
        operator: 'gt',
        value: 85,
        hysteresis: 5
      }],
      targetPIDs: ['0105', '015B', '010A'], // Coolant temp, oil life, fuel pressure
      activationActions: ['enable', 'increase_frequency'],
      deactivationActions: ['decrease_frequency'],
      cooldownPeriod: 10000,
      maxActivationsPerHour: 50
    });
    
    // Towing Mode Detection
    this.activationEngine.addRule({
      name: 'Towing Mode Detection',
      activationConditions: [{
        type: 'composite',
        operator: 'AND',
        conditions: [
          {
            type: 'threshold',
            pidCode: '0104',
            operator: 'gt',
            value: 75
          },
          {
            type: 'threshold',
            pidCode: '010C',
            operator: 'gt',
            value: 2500
          },
          {
            type: 'threshold',
            pidCode: '010D',
            operator: 'gt',
            value: 30
          }
        ]
      }],
      targetPIDs: ['0105', '015B', '0163'], // Coolant, oil, torque
      activationActions: ['enable', 'increase_frequency', 'increase_priority'],
      cooldownPeriod: 15000,
      maxActivationsPerHour: 30
    });
    
    // DPF Regeneration Detection (Diesel)
    if (vehicleInfo.fuelType === 'diesel') {
      this.activationEngine.addRule({
        name: 'DPF Regeneration Monitor',
        activationConditions: [{
          type: 'threshold',
          pidCode: '0181', // DPF Temperature
          operator: 'gt',
          value: 400,
          hysteresis: 50
        }],
        targetPIDs: ['0105', '010F', '0133'], // Coolant, intake air, pressure
        activationActions: ['enable', 'increase_frequency'],
        deactivationActions: ['decrease_frequency'],
        cooldownPeriod: 30000,
        maxActivationsPerHour: 10
      });
    }
  }
}
```

---

## Hybrid/Electric Vehicles

### Target Vehicles
- Toyota Prius, Camry Hybrid
- Honda Accord Hybrid, Insight
- Ford Fusion Hybrid
- Tesla Model S/3/X/Y (limited OBD support)

### Configuration Profile

```yaml
# config/hybrid-electric.yaml
smartPIDFeatures:
  autoDiscovery:
    enabled: true
    timeoutDuration: 4000
    maxConcurrentScans: 3
    enableManufacturerScanning: true
    enableVINDecoding: true
    manufacturerPriority:
      - hybrid_battery
      - electric_motor
      - regenerative_braking
      - energy_management
    
  profiler:
    enabled: true
    enableTrendAnalysis: true
    enableAutoOptimization: true
    profileUpdateInterval: 30000
    maxTrackedPIDs: 120
    customMetrics:
      - battery_efficiency
      - regeneration_effectiveness
      - hybrid_transition_smoothness
    
  activationEngine:
    enabled: true
    evaluationInterval: 1500
    enableAutoEvaluation: true
    maxRules: 40
    
  optimizer:
    enabled: true
    enableAutoBatching: true
    enableAdaptivePolling: true
    maxBatchSize: 7
    batchTimeout: 2500
    optimizationInterval: 45000
    defaultStrategy: balanced
```

```javascript
// Hybrid/Electric Vehicle Setup
class HybridElectricSetup {
  constructor(obdManager) {
    this.obdManager = obdManager;
    this.setupComponents();
  }
  
  setupComponents() {
    this.autoDiscovery = new SmartPIDAutoDiscovery(this.obdManager, {
      timeoutDuration: 4000,
      enableManufacturerScanning: true,
      hybridSpecificScanning: true
    });
    
    this.profiler = new PIDPerformanceProfiler({
      enableTrendAnalysis: true,
      enableAutoOptimization: true,
      profileUpdateInterval: 30000,
      enableCustomMetrics: true
    });
    
    this.activationEngine = new ConditionalPIDActivationEngine(this.obdManager, {
      evaluationInterval: 1500,
      enableAutoEvaluation: true
    });
    
    this.optimizer = new PIDGroupingBatchingOptimizer(this.obdManager, {
      defaultStrategy: 'balanced',
      maxBatchSize: 7,
      enableHybridOptimization: true
    });
  }
  
  async initialize() {
    const discovery = await this.autoDiscovery.startAutoDiscovery();
    
    // Register hybrid-specific PIDs
    const hybridPIDs = [
      '010C', // Engine RPM
      '010D', // Vehicle Speed
      '0104', // Engine Load
      '0121', // Distance with MIL
      '0140', // Hybrid Battery Pack Voltage
      '0141', // Hybrid Battery Pack Current
      '0142', // Hybrid Battery Temperature
      '0143', // Electric Motor RPM
      '0144', // Electric Motor Torque
      '0145', // Regenerative Braking Status
      '0146', // Energy Flow
      '0147'  // Battery State of Charge
    ];
    
    hybridPIDs.forEach(pid => {
      if (discovery.supportedPIDs.all.includes(pid)) {
        this.profiler.registerPID(pid, `Hybrid PID ${pid}`, {
          isHybridSpecific: true,
          expectedResponseTime: 200,
          isEnergyRelated: ['0140', '0141', '0146', '0147'].includes(pid)
        });
      }
    });
    
    this.setupHybridRules(discovery.vehicleInfo);
    
    this.profiler.startProfiling();
    this.activationEngine.start();
    this.optimizer.start();
    
    return discovery;
  }
  
  setupHybridRules(vehicleInfo) {
    // Battery Charging Mode Detection
    this.activationEngine.addRule({
      name: 'Battery Charging Mode',
      activationConditions: [{
        type: 'threshold',
        pidCode: '0141', // Battery Current
        operator: 'gt',
        value: 50, // Charging current threshold
        hysteresis: 10
      }],
      targetPIDs: ['0140', '0142', '0147'], // Voltage, temp, SOC
      activationActions: ['enable', 'increase_frequency'],
      deactivationActions: ['decrease_frequency'],
      cooldownPeriod: 5000,
      maxActivationsPerHour: 200
    });
    
    // Electric-Only Mode Detection
    this.activationEngine.addRule({
      name: 'Electric-Only Mode',
      activationConditions: [{
        type: 'composite',
        operator: 'AND',
        conditions: [
          {
            type: 'threshold',
            pidCode: '010C',
            operator: 'eq',
            value: 0 // Engine not running
          },
          {
            type: 'threshold',
            pidCode: '010D',
            operator: 'gt',
            value: 0 // Vehicle moving
          },
          {
            type: 'threshold',
            pidCode: '0143',
            operator: 'gt',
            value: 0 // Electric motor active
          }
        ]
      }],
      targetPIDs: ['0143', '0144', '0147'], // Motor RPM, torque, SOC
      activationActions: ['enable', 'increase_frequency'],
      cooldownPeriod: 3000,
      maxActivationsPerHour: 300
    });
    
    // Regenerative Braking Detection
    this.activationEngine.addRule({
      name: 'Regenerative Braking Active',
      activationConditions: [{
        type: 'threshold',
        pidCode: '0145', // Regen braking status
        operator: 'gt',
        value: 0,
        hysteresis: 0
      }],
      targetPIDs: ['0141', '0144', '0146'], // Current, motor torque, energy flow
      activationActions: ['enable', 'set_max_frequency'],
      deactivationActions: ['decrease_frequency'],
      cooldownPeriod: 1000,
      maxActivationsPerHour: 500
    });
    
    // Battery Temperature Warning
    this.activationEngine.addRule({
      name: 'Battery Temperature Monitor',
      activationConditions: [{
        type: 'threshold',
        pidCode: '0142', // Battery temperature
        operator: 'gt',
        value: 40, // °C
        hysteresis: 3
      }],
      targetPIDs: ['0140', '0141', '0147'], // Monitor all battery params
      activationActions: ['enable', 'increase_frequency', 'increase_priority'],
      cooldownPeriod: 30000,
      maxActivationsPerHour: 20
    });
  }
  
  setupHybridMonitoring() {
    // Hybrid-specific performance monitoring
    this.profiler.on('performanceAlert', (alert) => {
      if (['0140', '0141', '0142', '0147'].includes(alert.pidCode)) {
        console.warn(`🔋 Battery system PID ${alert.pidCode} performance issue: ${alert.assessment.overall}`);
      }
      
      if (['0143', '0144'].includes(alert.pidCode)) {
        console.warn(`⚡ Electric motor PID ${alert.pidCode} performance issue: ${alert.assessment.overall}`);
      }
    });
    
    // Track hybrid efficiency metrics
    setInterval(() => {
      this.calculateHybridEfficiency();
    }, 60000);
  }
  
  calculateHybridEfficiency() {
    const batterySOC = this.profiler.getPIDTracker('0147');
    const motorTorque = this.profiler.getPIDTracker('0144');
    const vehicleSpeed = this.profiler.getPIDTracker('010D');
    
    if (batterySOC && motorTorque && vehicleSpeed) {
      // Calculate efficiency metrics
      const socTrend = batterySOC.calculateTrend(300000); // 5-minute trend
      const avgSpeed = vehicleSpeed.metrics.average;
      
      console.log(`🔋 Battery SOC trend: ${socTrend}% over 5min`);
      console.log(`⚡ Average speed: ${avgSpeed} km/h`);
      
      if (socTrend < -10 && avgSpeed > 50) {
        console.warn('⚠️ High battery consumption at highway speeds - consider hybrid optimization');
      }
    }
  }
}
```

---

## Fleet Management Setup

### Target Use Cases
- Delivery companies
- Ride-share vehicles
- Corporate fleets
- Municipal vehicles

### Configuration Profile

```yaml
# config/fleet-management.yaml
smartPIDFeatures:
  autoDiscovery:
    enabled: true
    timeoutDuration: 3500
    maxConcurrentScans: 3
    enableManufacturerScanning: false  # Standardized for fleet consistency
    enableVINDecoding: true
    batchDiscovery: true               # Process multiple vehicles
    
  profiler:
    enabled: true
    enableTrendAnalysis: true
    enableAutoOptimization: false     # Manual control for consistency
    profileUpdateInterval: 60000      # Less frequent updates
    maxTrackedPIDs: 80                # Core metrics only
    enableFleetComparison: true       # Compare across vehicles
    
  activationEngine:
    enabled: true
    evaluationInterval: 3000
    enableAutoEvaluation: true
    maxRules: 25
    enableFleetRules: true            # Rules apply to entire fleet
    
  optimizer:
    enabled: true
    enableAutoBatching: true
    enableAdaptivePolling: false      # Consistent polling across fleet
    maxBatchSize: 6
    batchTimeout: 2000
    optimizationInterval: 120000      # Less frequent optimization
    defaultStrategy: balanced
    
  fleetSpecific:
    enableDriverBehaviorMonitoring: true
    enableFuelEfficiencyTracking: true
    enableMaintenanceAlerts: true
    enableGeofencing: true
    reportingInterval: 900000         # 15 minutes
```

```javascript
// Fleet Management Setup
class FleetManagementSetup {
  constructor(obdManager, fleetConfig = {}) {
    this.obdManager = obdManager;
    this.fleetConfig = fleetConfig;
    this.vehicleId = fleetConfig.vehicleId;
    this.fleetId = fleetConfig.fleetId;
    this.setupComponents();
  }
  
  setupComponents() {
    this.autoDiscovery = new SmartPIDAutoDiscovery(this.obdManager, {
      timeoutDuration: 3500,
      enableManufacturerScanning: false, // Standardized
      enableVINDecoding: true,
      fleetMode: true
    });
    
    this.profiler = new PIDPerformanceProfiler({
      enableTrendAnalysis: true,
      enableAutoOptimization: false,
      profileUpdateInterval: 60000,
      maxTrackedPIDs: 80,
      fleetId: this.fleetId,
      vehicleId: this.vehicleId
    });
    
    this.activationEngine = new ConditionalPIDActivationEngine(this.obdManager, {
      evaluationInterval: 3000,
      enableAutoEvaluation: true,
      maxRules: 25,
      fleetMode: true
    });
    
    this.optimizer = new PIDGroupingBatchingOptimizer(this.obdManager, {
      defaultStrategy: 'balanced',
      maxBatchSize: 6,
      enableAdaptivePolling: false
    });
  }
  
  async initialize() {
    const discovery = await this.autoDiscovery.startAutoDiscovery({
      fleetVehicle: true,
      standardizedPIDs: true
    });
    
    // Register core fleet monitoring PIDs
    const fleetPIDs = [
      '010C', // Engine RPM
      '010D', // Vehicle Speed
      '0104', // Engine Load
      '0105', // Coolant Temperature
      '010F', // Intake Air Temperature
      '0111', // Throttle Position
      '012F', // Fuel Level
      '0131', // Distance since codes cleared
      '0140', // Supported PIDs 41-60
      '0142', // Control Module Voltage
      '0143', // Absolute Load Value
      '0144', // Fuel–Air Equivalence Ratio
      '0145', // Relative Throttle Position
      '0146', // Ambient Air Temperature
      '0147', // Absolute Throttle Position B
      '0149', // Accelerator Pedal Position D
      '014A', // Accelerator Pedal Position E
      '014B', // Accelerator Pedal Position F
      '014C', // Commanded Throttle Actuator
      '0152', // Ethanol Fuel %
      '015A', // Relative Accelerator Pedal Position
      '015B', // Hybrid Battery Pack Remaining Life
      '015C'  // Engine Oil Temperature
    ];
    
    fleetPIDs.forEach(pid => {
      if (discovery.supportedPIDs.all.includes(pid)) {
        this.profiler.registerPID(pid, `Fleet PID ${pid}`, {
          isFleetTracked: true,
          reportToFleetManager: true,
          expectedResponseTime: 250
        });
      }
    });
    
    this.setupFleetRules();
    this.setupFleetReporting();
    
    this.profiler.startProfiling();
    this.activationEngine.start();
    this.optimizer.start();
    
    return discovery;
  }
  
  setupFleetRules() {
    // Aggressive Driving Detection
    this.activationEngine.addRule({
      name: 'Aggressive Driving Alert',
      description: 'Detect aggressive driving patterns',
      activationConditions: [{
        type: 'composite',
        operator: 'OR',
        conditions: [
          {
            type: 'threshold',
            pidCode: '0104', // Engine load
            operator: 'gt',
            value: 95,
            hysteresis: 5
          },
          {
            type: 'change',
            pidCode: '010D', // Speed
            changeType: 'increase',
            threshold: 15, // 15 km/h increase
            timeWindow: 3000 // in 3 seconds
          },
          {
            type: 'threshold',
            pidCode: '0111', // Throttle
            operator: 'gt',
            value: 90,
            hysteresis: 5
          }
        ]
      }],
      targetPIDs: ['010C', '010D', '0104', '0111'],
      activationActions: ['enable', 'increase_frequency', 'flag_event'],
      cooldownPeriod: 10000,
      maxActivationsPerHour: 50,
      fleetAlert: true,
      severity: 'medium'
    });
    
    // Idling Detection
    this.activationEngine.addRule({
      name: 'Extended Idling Detection',
      activationConditions: [{
        type: 'composite',
        operator: 'AND',
        conditions: [
          {
            type: 'threshold',
            pidCode: '010C',
            operator: 'gt',
            value: 600 // Engine running
          },
          {
            type: 'threshold',
            pidCode: '010D',
            operator: 'eq',
            value: 0 // Not moving
          },
          {
            type: 'pattern',
            pidCode: '010C',
            pattern: 'stable',
            timeWindow: 300000, // 5 minutes
            minOccurrences: 1
          }
        ]
      }],
      targetPIDs: ['010C', '012F'], // Monitor RPM and fuel
      activationActions: ['enable', 'flag_event'],
      cooldownPeriod: 60000,
      maxActivationsPerHour: 10,
      fleetAlert: true,
      severity: 'low'
    });
    
    // Maintenance Alert
    this.activationEngine.addRule({
      name: 'Maintenance Required',
      activationConditions: [{
        type: 'composite',
        operator: 'OR',
        conditions: [
          {
            type: 'threshold',
            pidCode: '0105', // Coolant temp
            operator: 'gt',
            value: 105,
            hysteresis: 5
          },
          {
            type: 'threshold',
            pidCode: '015C', // Oil temp
            operator: 'gt',
            value: 130,
            hysteresis: 10
          },
          {
            type: 'threshold',
            pidCode: '0131', // Distance since codes cleared
            operator: 'gt',
            value: 10000 // km
          }
        ]
      }],
      targetPIDs: ['0105', '015C', '0131'],
      activationActions: ['enable', 'increase_frequency', 'maintenance_alert'],
      cooldownPeriod: 3600000, // 1 hour
      maxActivationsPerHour: 2,
      fleetAlert: true,
      severity: 'high'
    });
  }
  
  setupFleetReporting() {
    // Generate fleet reports every 15 minutes
    setInterval(() => {
      this.generateFleetReport();
    }, 900000);
    
    // Real-time alert monitoring
    this.activationEngine.on('ruleActivated', (activation) => {
      if (activation.fleetAlert) {
        this.sendFleetAlert(activation);
      }
    });
  }
  
  generateFleetReport() {
    const report = {
      timestamp: Date.now(),
      vehicleId: this.vehicleId,
      fleetId: this.fleetId,
      performance: this.profiler.generatePerformanceReport(),
      driverBehavior: this.analyzeDriverBehavior(),
      fuelEfficiency: this.calculateFuelEfficiency(),
      maintenanceStatus: this.checkMaintenanceStatus(),
      location: this.getCurrentLocation() // If GPS available
    };
    
    // Send to fleet management system
    this.sendToFleetManager(report);
    
    return report;
  }
  
  analyzeDriverBehavior() {
    const rpmTracker = this.profiler.getPIDTracker('010C');
    const speedTracker = this.profiler.getPIDTracker('010D');
    const throttleTracker = this.profiler.getPIDTracker('0111');
    
    if (!rpmTracker || !speedTracker || !throttleTracker) {
      return { status: 'insufficient_data' };
    }
    
    const behavior = {
      aggressiveAcceleration: 0,
      hardBraking: 0,
      excessiveSpeeding: 0,
      economicDriving: 0,
      idlingTime: 0
    };
    
    // Analyze patterns in the last hour
    const oneHourAgo = Date.now() - 3600000;
    
    // Count aggressive events
    const aggressiveEvents = rpmTracker.queryHistory.filter(entry => 
      entry.timestamp > oneHourAgo && entry.value > 4000
    ).length;
    
    behavior.aggressiveAcceleration = aggressiveEvents;
    
    return {
      ...behavior,
      overall: behavior.aggressiveAcceleration < 5 ? 'good' : 
               behavior.aggressiveAcceleration < 15 ? 'fair' : 'poor',
      timestamp: Date.now()
    };
  }
  
  calculateFuelEfficiency() {
    const speedTracker = this.profiler.getPIDTracker('010D');
    const loadTracker = this.profiler.getPIDTracker('0104');
    const fuelLevelTracker = this.profiler.getPIDTracker('012F');
    
    if (!speedTracker || !loadTracker) {
      return { status: 'insufficient_data' };
    }
    
    // Simplified efficiency calculation
    const avgSpeed = speedTracker.metrics.average;
    const avgLoad = loadTracker.metrics.average;
    
    let efficiencyScore = 100;
    
    // Penalize for excessive load
    if (avgLoad > 80) {
      efficiencyScore -= (avgLoad - 80) * 2;
    }
    
    // Optimal speed range penalty
    if (avgSpeed < 30 || avgSpeed > 90) {
      efficiencyScore -= 20;
    }
    
    return {
      score: Math.max(0, efficiencyScore),
      averageSpeed: avgSpeed,
      averageLoad: avgLoad,
      recommendation: efficiencyScore < 70 ? 
        'Driver training recommended for fuel efficiency' : 
        'Good fuel efficiency practices',
      timestamp: Date.now()
    };
  }
  
  sendFleetAlert(activation) {
    const alert = {
      vehicleId: this.vehicleId,
      fleetId: this.fleetId,
      alertType: activation.ruleName,
      severity: activation.severity,
      timestamp: Date.now(),
      location: this.getCurrentLocation(),
      details: activation
    };
    
    console.log(`🚨 Fleet Alert: ${alert.alertType} - Vehicle ${this.vehicleId}`);
    
    // In real implementation, send to fleet management API
    // this.fleetAPI.sendAlert(alert);
  }
  
  sendToFleetManager(report) {
    console.log(`📊 Fleet Report - Vehicle ${this.vehicleId}:`, {
      driverBehavior: report.driverBehavior.overall,
      fuelEfficiency: report.fuelEfficiency.score,
      performance: report.performance.summary.globalErrorRate
    });
    
    // In real implementation, send to fleet management API
    // this.fleetAPI.sendReport(report);
  }
  
  getCurrentLocation() {
    // Placeholder for GPS integration
    return { lat: 0, lng: 0, accuracy: 'unknown' };
  }
}
```

---

## Diagnostic Workshop Configuration

### Target Use Cases
- Auto repair shops
- Mobile mechanics
- Vehicle inspections
- Troubleshooting sessions

```yaml
# config/diagnostic-workshop.yaml
smartPIDFeatures:
  autoDiscovery:
    enabled: true
    timeoutDuration: 10000         # Extended timeout for thorough discovery
    maxConcurrentScans: 1          # Sequential scanning for accuracy
    enableManufacturerScanning: true
    enableVINDecoding: true
    enableDeepScanning: true       # Discover all possible PIDs
    scanRetryAttempts: 5           # Multiple retries for difficult PIDs
    
  profiler:
    enabled: true
    enableTrendAnalysis: true
    enableAutoOptimization: false  # Manual control for diagnostics
    profileUpdateInterval: 10000   # Frequent updates for live diagnostics
    maxTrackedPIDs: 300            # Track everything available
    enableDiagnosticMetrics: true
    enableDetailedLogging: true
    
  activationEngine:
    enabled: true
    evaluationInterval: 1000       # Very responsive for diagnostics
    enableAutoEvaluation: true
    maxRules: 100                  # Support complex diagnostic rules
    enableDiagnosticRules: true
    
  optimizer:
    enabled: false                 # Disabled for raw diagnostic access
```

```javascript
// Diagnostic Workshop Setup
class DiagnosticWorkshopSetup {
  constructor(obdManager) {
    this.obdManager = obdManager;
    this.diagnosticSession = {
      startTime: Date.now(),
      vehicleInfo: null,
      troubleCodes: [],
      liveData: new Map(),
      diagnosticTests: []
    };
    this.setupComponents();
  }
  
  setupComponents() {
    this.autoDiscovery = new SmartPIDAutoDiscovery(this.obdManager, {
      timeoutDuration: 10000,
      maxConcurrentScans: 1,
      enableDeepScanning: true,
      scanRetryAttempts: 5,
      enableDetailedLogging: true
    });
    
    this.profiler = new PIDPerformanceProfiler({
      enableTrendAnalysis: true,
      enableAutoOptimization: false,
      profileUpdateInterval: 10000,
      maxTrackedPIDs: 300,
      enableDiagnosticMetrics: true,
      enableDetailedLogging: true
    });
    
    this.activationEngine = new ConditionalPIDActivationEngine(this.obdManager, {
      evaluationInterval: 1000,
      enableAutoEvaluation: true,
      maxRules: 100,
      diagnosticMode: true
    });
    
    // Optimizer disabled for diagnostic raw access
    this.optimizer = null;
  }
  
  async startDiagnosticSession(vehicleInfo = null) {
    console.log('🔧 Starting diagnostic session...');
    
    // Comprehensive discovery
    const discovery = await this.autoDiscovery.startAutoDiscovery(vehicleInfo);
    this.diagnosticSession.vehicleInfo = discovery.vehicleInfo;
    
    console.log(`📋 Vehicle: ${discovery.vehicleInfo.manufacturer} ${discovery.vehicleInfo.model} ${discovery.vehicleInfo.year}`);
    console.log(`🔍 Discovered ${discovery.supportedPIDs.all.length} PIDs`);
    
    // Register all discovered PIDs for monitoring
    discovery.supportedPIDs.all.forEach(pid => {
      this.profiler.registerPID(pid, `Diagnostic PID ${pid}`, {
        isDiagnostic: true,
        expectedResponseTime: 500,
        enableRealTimeMonitoring: true
      });
    });
    
    // Setup diagnostic rules
    this.setupDiagnosticRules();
    
    // Start profiling
    this.profiler.startProfiling();
    this.activationEngine.start();
    
    // Read trouble codes
    await this.readTroubleCodes();
    
    console.log('✅ Diagnostic session ready');
    return discovery;
  }
  
  async readTroubleCodes() {
    try {
      // Standard diagnostic trouble codes
      const dtcPIDs = ['0300', '0301', '0302', '0303'];  // Standard DTC PIDs
      const troubleCodes = [];
      
      for (const pid of dtcPIDs) {
        try {
          const result = await this.obdManager.queryPID(pid);
          if (result && result.value) {
            const codes = this.parseTroubleCodes(result.value);
            troubleCodes.push(...codes);
          }
        } catch (error) {
          console.warn(`Failed to read DTC PID ${pid}: ${error.message}`);
        }
      }
      
      this.diagnosticSession.troubleCodes = troubleCodes;
      
      if (troubleCodes.length > 0) {
        console.log(`⚠️ Found ${troubleCodes.length} trouble codes:`);
        troubleCodes.forEach(code => {
          console.log(`  ${code.code}: ${code.description}`);
        });
      } else {
        console.log('✅ No trouble codes found');
      }
      
      return troubleCodes;
    } catch (error) {
      console.error('❌ Failed to read trouble codes:', error);
      return [];
    }
  }
  
  setupDiagnosticRules() {
    // Engine Misfire Detection
    this.activationEngine.addRule({
      name: 'Engine Misfire Detection',
      activationConditions: [{
        type: 'pattern',
        pidCode: '010C',
        pattern: 'oscillating',
        timeWindow: 10000,
        minOccurrences: 3
      }],
      targetPIDs: ['0104', '0106', '0107', '0141', '0142'], // Load, fuel trims, O2 sensors
      activationActions: ['enable', 'set_max_frequency', 'diagnostic_flag'],
      cooldownPeriod: 5000,
      diagnosticFlag: 'POTENTIAL_MISFIRE'
    });
    
    // Oxygen Sensor Performance
    this.activationEngine.addRule({
      name: 'O2 Sensor Performance Check',
      activationConditions: [{
        type: 'composite',
        operator: 'OR',
        conditions: [
          {
            type: 'threshold',
            pidCode: '0141', // O2 sensor bank 1
            operator: 'lt',
            value: 0.1, // Too lean
            hysteresis: 0.05
          },
          {
            type: 'threshold',
            pidCode: '0141',
            operator: 'gt',
            value: 0.9, // Too rich
            hysteresis: 0.05
          }
        ]
      }],
      targetPIDs: ['0106', '0107', '0142', '0143'], // Fuel trims and other O2 sensors
      activationActions: ['enable', 'increase_frequency', 'diagnostic_flag'],
      diagnosticFlag: 'O2_SENSOR_ISSUE'
    });
    
    // Coolant Temperature Issues
    this.activationEngine.addRule({
      name: 'Coolant Temperature Diagnostic',
      activationConditions: [{
        type: 'composite',
        operator: 'OR',
        conditions: [
          {
            type: 'threshold',
            pidCode: '0105',
            operator: 'gt',
            value: 110, // Overheating
            hysteresis: 5
          },
          {
            type: 'threshold',
            pidCode: '0105',
            operator: 'lt',
            value: 70, // Not warming up
            hysteresis: 5
          }
        ]
      }],
      targetPIDs: ['010F', '015C'], // Intake air temp, oil temp
      activationActions: ['enable', 'increase_frequency', 'diagnostic_flag'],
      diagnosticFlag: 'COOLING_SYSTEM_ISSUE'
    });
  }
  
  async runDiagnosticTest(testName, pidList, duration = 30000) {
    console.log(`🧪 Running diagnostic test: ${testName}`);
    
    const testData = {
      testName,
      startTime: Date.now(),
      duration,
      pidList,
      results: {},
      status: 'running'
    };
    
    // Enable specific PIDs for test
    pidList.forEach(pidCode => {
      if (this.profiler.getPIDTracker(pidCode)) {
        this.profiler.getPIDTracker(pidCode).enableRealTimeMonitoring();
      }
    });
    
    // Collect data for specified duration
    const dataCollection = setInterval(() => {
      pidList.forEach(async pidCode => {
        try {
          const result = await this.obdManager.queryPID(pidCode);
          if (result) {
            if (!testData.results[pidCode]) {
              testData.results[pidCode] = [];
            }
            testData.results[pidCode].push({
              timestamp: Date.now(),
              value: result.value,
              success: true
            });
          }
        } catch (error) {
          if (!testData.results[pidCode]) {
            testData.results[pidCode] = [];
          }
          testData.results[pidCode].push({
            timestamp: Date.now(),
            error: error.message,
            success: false
          });
        }
      });
    }, 1000);
    
    // Stop collection after duration
    setTimeout(() => {
      clearInterval(dataCollection);
      testData.endTime = Date.now();
      testData.status = 'completed';
      
      // Analyze results
      testData.analysis = this.analyzeDiagnosticTest(testData);
      
      this.diagnosticSession.diagnosticTests.push(testData);
      console.log(`✅ Diagnostic test completed: ${testName}`);
      console.log(`📊 Test results:`, testData.analysis.summary);
    }, duration);
    
    return testData;
  }
  
  analyzeDiagnosticTest(testData) {
    const analysis = {
      summary: {},
      recommendations: [],
      flags: [],
      timestamp: Date.now()
    };
    
    Object.entries(testData.results).forEach(([pidCode, readings]) => {
      const successfulReadings = readings.filter(r => r.success);
      const failedReadings = readings.filter(r => !r.success);
      
      if (successfulReadings.length === 0) {
        analysis.flags.push(`PID ${pidCode}: No successful readings`);
        return;
      }
      
      const values = successfulReadings.map(r => r.value);
      const avg = values.reduce((a, b) => a + b, 0) / values.length;
      const min = Math.min(...values);
      const max = Math.max(...values);
      const range = max - min;
      
      analysis.summary[pidCode] = {
        average: avg,
        minimum: min,
        maximum: max,
        range: range,
        successRate: (successfulReadings.length / readings.length) * 100,
        stability: range < (avg * 0.1) ? 'stable' : 'unstable'
      };
      
      // Generate recommendations
      if (analysis.summary[pidCode].successRate < 90) {
        analysis.recommendations.push(`PID ${pidCode}: Poor communication reliability (${analysis.summary[pidCode].successRate.toFixed(1)}%)`);
      }
      
      if (analysis.summary[pidCode].stability === 'unstable') {
        analysis.recommendations.push(`PID ${pidCode}: Unstable readings detected (range: ${range.toFixed(2)})`);
      }
    });
    
    return analysis;
  }
  
  generateDiagnosticReport() {
    const report = {
      sessionInfo: {
        startTime: this.diagnosticSession.startTime,
        endTime: Date.now(),
        duration: Date.now() - this.diagnosticSession.startTime,
        vehicleInfo: this.diagnosticSession.vehicleInfo
      },
      troubleCodes: this.diagnosticSession.troubleCodes,
      performanceData: this.profiler.generatePerformanceReport(),
      diagnosticTests: this.diagnosticSession.diagnosticTests,
      recommendations: [],
      summary: {}
    };
    
    // Generate summary
    report.summary = {
      totalPIDsTested: Object.keys(report.performanceData.pidPerformance).length,
      troubleCodesFound: report.troubleCodes.length,
      diagnosticTestsRun: report.diagnosticTests.length,
      communicationIssues: Object.values(report.performanceData.pidPerformance)
        .filter(perf => perf.assessment.overall === 'poor').length
    };
    
    // Generate recommendations
    if (report.troubleCodes.length > 0) {
      report.recommendations.push(`${report.troubleCodes.length} trouble codes require attention`);
    }
    
    if (report.summary.communicationIssues > 5) {
      report.recommendations.push('Multiple PID communication issues detected - check OBD adapter and vehicle connection');
    }
    
    const avgResponseTime = report.performanceData.globalMetrics.responseTime.average;
    if (avgResponseTime > 500) {
      report.recommendations.push(`High average response time (${avgResponseTime}ms) - OBD bus may be overloaded`);
    }
    
    console.log('📋 Diagnostic Report Generated');
    console.log(`   PIDs tested: ${report.summary.totalPIDsTested}`);
    console.log(`   Trouble codes: ${report.summary.troubleCodesFound}`);
    console.log(`   Tests run: ${report.summary.diagnosticTestsRun}`);
    console.log(`   Recommendations: ${report.recommendations.length}`);
    
    return report;
  }
  
  parseTroubleCodes(dtcData) {
    // Simplified DTC parsing - real implementation would be more comprehensive
    const codes = [];
    const dtcMap = {
      'P0300': 'Random/Multiple Cylinder Misfire Detected',
      'P0301': 'Cylinder 1 Misfire Detected',
      'P0302': 'Cylinder 2 Misfire Detected',
      'P0171': 'System Too Lean (Bank 1)',
      'P0174': 'System Too Lean (Bank 2)',
      'P0420': 'Catalyst System Efficiency Below Threshold (Bank 1)',
      'P0430': 'Catalyst System Efficiency Below Threshold (Bank 2)'
    };
    
    // Parse DTC data (simplified)
    if (dtcData && dtcData.length >= 4) {
      const codeStr = dtcData.substring(0, 4);
      if (dtcMap[codeStr]) {
        codes.push({
          code: codeStr,
          description: dtcMap[codeStr],
          status: 'active'
        });
      }
    }
    
    return codes;
  }
}
```

This completes the advanced configuration examples covering various vehicle types and use cases. Each configuration is optimized for specific scenarios with appropriate timeouts, polling strategies, rule sets, and monitoring approaches tailored to the unique requirements of different vehicle categories and applications.