# Advanced PID Management - Quick Reference
*GaugeForge Phase 2.2 Developer Quick Start*

## 🚀 Quick Setup

```bash
# 1. Install dependencies
cd gui/
npm install events

# 2. Import components
const { AdvancedPIDManager } = require('./advanced-pid-manager');
const { EnhancedManufacturerPIDLibrary } = require('./enhanced-manufacturer-pid-library');

# 3. Initialize
const pidManager = new AdvancedPIDManager();
const manufacturerLibrary = new EnhancedManufacturerPIDLibrary();
```

## 📋 Common Operations

### Create Custom PID
```javascript
const pidConfig = {
  code: 'CUSTOM_01',
  name: 'Turbo Boost Pressure',
  formula: '((A*256)+B)*0.25-32.5',
  unit: 'kPa',
  dataType: 'UINT16_BE',
  range: [-32.5, 127.5],
  category: 'Engine Performance'
};

const result = await pidManager.createCustomPID(pidConfig);
```

### Parse OBD Response
```javascript
const response = '410C1A2B'; // OBD response
const parsed = await pidManager.parseMultiBytePID('010C', response);
console.log(`Engine RPM: ${parsed.value} ${parsed.unit}`);
```

### Validate Data
```javascript
const validator = new PIDResponseValidator();
validator.setValidationRules('010C', {
  range: [0, 8000],
  maxRateOfChange: 2000
});

const validation = await validator.validatePIDResponse('010C', response, parsed.value);
if (validation.valid) console.log('Data is valid');
```

### Start Intelligent Polling
```javascript
const scheduler = new IntelligentPIDScheduler();
scheduler.setOBDManager(obdManager);
scheduler.addPID('010C', { priority: 'high', updateRate: 'fast' });
scheduler.startPolling();
```

### Check Vehicle Compatibility
```javascript
const compatibility = manufacturerLibrary.checkVehicleCompatibility(
  'FORD', 'F-150', 2020, 'EcoBoost V6'
);

if (compatibility.compatible) {
  console.log(`Supported PIDs: ${compatibility.supportedPIDs.length}`);
}
```

## 🔧 Data Types Reference

| Type | Bytes | Range | Example Use |
|------|-------|--------|-------------|
| `UINT8` | 1 | 0-255 | Temperature, percentage |
| `INT8` | 1 | -128 to 127 | Signed temperature |
| `UINT16_BE` | 2 | 0-65535 | RPM, pressure |
| `UINT16_LE` | 2 | 0-65535 | Little endian data |
| `INT16_BE` | 2 | -32768 to 32767 | Signed values |
| `UINT32_BE` | 4 | 0-4.3B | Large counters |
| `FLOAT32_BE` | 4 | IEEE 754 | Precise calculations |

## 📊 Formula Examples

```javascript
// Basic formulas
'A'                    // Single byte value
'A-40'                 // Temperature (offset -40°C)
'(A*100)/255'         // Percentage calculation
'((A*256)+B)/4'       // Engine RPM
'((A*256)+B)*0.079'   // Fuel rail pressure

// Advanced formulas with math functions
'abs(A-128)'          // Absolute value
'min(max(A, 0), 100)' // Clamp between 0-100
'round(A*0.392)'      // Round to integer
'sqrt(A*A + B*B)'     // Distance calculation
```

## 🎯 Polling Strategies

| Strategy | Description | Use Case |
|----------|-------------|----------|
| `BALANCED` | Optimal performance/bandwidth | General use |
| `PERFORMANCE` | Maximum speed | Racing/performance |
| `CONSERVATIVE` | Reduced bandwidth | Slow connections |
| `BANDWIDTH_LIMITED` | Minimal polling | Very limited bandwidth |

## 🔍 Validation Rules

```javascript
validator.setValidationRules('PID_CODE', {
  range: [min, max],              // Value range
  maxRateOfChange: ratePerSec,    // Max change rate
  stuckValueThreshold: seconds,   // Stuck detection
  temporalValidation: true,       // Enable rate checking
  statisticalValidation: true,    // Enable outlier detection
  dataFormat: /regex/,            // Response format
  checksumRequired: false         // Checksum validation
});
```

## 🏭 Manufacturer PIDs

### Ford
```javascript
// Get Ford-specific PID
const fordPID = manufacturerLibrary.getPIDInfo('FORD', 'F001');
// F001: Turbo Boost Pressure
// F002: Intercooler Temperature  
// F003: Wastegate Position
```

### GM
```javascript
// GM performance PIDs
const gmPID = manufacturerLibrary.getPIDInfo('GM', 'G001');
// G001: Supercharger Boost Pressure
// G002: Active Fuel Management Status
// G003: Transmission Shift Points
```

### Toyota
```javascript
// Toyota hybrid PIDs
const toyotaPID = manufacturerLibrary.getPIDInfo('TOYOTA', 'T001');
// T001: Hybrid Battery Voltage
// T002: Hybrid Battery Current
// T003: Electric Motor RPM
```

## 🚨 Error Handling

```javascript
try {
  const result = await pidManager.createCustomPID(config);
  if (!result.success) {
    console.error('PID creation failed:', result.error);
  }
} catch (error) {
  console.error('Unexpected error:', error.message);
}

// Event-based error handling
pidManager.on('error', (error) => {
  console.error('PID Manager Error:', error);
});

validator.on('validationFailed', (validation) => {
  console.warn('Validation failed for PID:', validation.pidCode);
});
```

## 🔧 Performance Monitoring

```javascript
// Get system metrics
const pidMetrics = pidManager.getPerformanceMetrics();
const validationMetrics = validator.getPerformanceMetrics();
const schedulerMetrics = scheduler.getPerformanceMetrics();

console.log('System Performance:', {
  totalPIDs: pidMetrics.registeredPIDs,
  validationRate: validationMetrics.successRate,
  pollingRate: schedulerMetrics.averagePollingRate,
  responseTime: schedulerMetrics.averageResponseTime
});
```

## 🛠 Debug Mode

```javascript
// Enable detailed logging
pidManager.setDebugMode(true);
validator.setDebugMode(true);
scheduler.setDebugMode(true);

// Listen to debug events
pidManager.on('debug', console.log);
validator.on('debug', console.log);
scheduler.on('debug', console.log);
```

## 📁 Configuration File Format

```yaml
# config/pid-config.yaml
vehicle:
  manufacturer: "Ford"
  model: "F-150"
  year: 2020
  engine: "EcoBoost V6"

polling:
  strategy: "BALANCED"
  defaultInterval: 500
  maxConcurrentRequests: 3

validation:
  enableStatisticalValidation: true
  enableTemporalValidation: true
  outlierThreshold: 2.5

customPIDs:
  - code: "CUSTOM_01"
    name: "Custom Boost"
    formula: "((A*256)+B)*0.1"
    unit: "psi"
    dataType: "UINT16_BE"
    range: [0, 30]
```

## 🧪 Testing Commands

```bash
# Run all tests
npm test test/advanced-pid-management.test.js

# Run specific test suite
npm test -- --testNamePattern="AdvancedPIDManager"

# Run with coverage
npm test -- --coverage

# Performance benchmarks
npm test -- --testNamePattern="Performance"
```

## 🔄 Event Reference

```javascript
// PID Manager Events
pidManager.on('pidCreated', (pidInfo) => {});
pidManager.on('pidUpdated', (pidInfo) => {});
pidManager.on('pidDeleted', (pidCode) => {});
pidManager.on('parseComplete', (result) => {});

// Validator Events  
validator.on('validationComplete', (result) => {});
validator.on('validationFailed', (result) => {});
validator.on('validationWarning', (result) => {});

// Scheduler Events
scheduler.on('pollComplete', (result) => {});
scheduler.on('pollError', (error) => {});
scheduler.on('performanceUpdate', (metrics) => {});
```

## 📈 Performance Targets

| Operation | Target | Typical |
|-----------|--------|---------|
| PID Creation | < 50ms | ~30ms |
| Response Parse | < 2ms | ~1.2ms |
| Validation | < 3ms | ~2.1ms |
| Poll Cycle | < 100ms | ~75ms |
| Memory per PID | < 3KB | ~2KB |

## 🔗 Quick Links

- [Full Documentation](./advanced-pid-management.md)
- [Test Suite](../gui/test/advanced-pid-management.test.js)
- [Example Configs](../gui/examples/)
- [GitHub Issues](https://github.com/jmassardo/gaugeforge/issues)

---
*GaugeForge Phase 2.2 - Advanced PID Management System*