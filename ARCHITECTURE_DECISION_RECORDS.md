# Architecture Decision Records (ADRs)

This directory contains Architecture Decision Records for the GaugeForge project, documenting significant architectural decisions made during system development and evolution.

## ADR Index

| ADR | Title | Status | Date |
|-----|-------|--------|------|
| [ADR-001](#adr-001-configuration-driven-architecture) | Configuration-Driven Architecture | Accepted | 2024-01-15 |
| [ADR-002](#adr-002-electron-for-desktop-gui) | Electron for Desktop GUI | Accepted | 2024-02-01 |
| [ADR-003](#adr-003-direct-x27-stepper-control) | Direct X27 Stepper Control | Accepted | 2024-02-15 |
| [ADR-004](#adr-004-modular-javascript-architecture) | Modular JavaScript Architecture | Accepted | 2024-03-01 |
| [ADR-005](#adr-005-sqlite-for-local-data-storage) | SQLite for Local Data Storage | Accepted | 2024-03-15 |
| [ADR-006](#adr-006-jest-testing-framework) | Jest Testing Framework | Accepted | 2024-04-01 |
| [ADR-007](#adr-007-yaml-configuration-schema) | YAML Configuration Schema | Accepted | 2024-04-15 |
| [ADR-008](#adr-008-calculated-pids-architecture) | Calculated PIDs Architecture | Accepted | 2024-05-01 |
| [ADR-009](#adr-009-advanced-alert-system-design) | Advanced Alert System Design | Accepted | 2024-06-01 |
| [ADR-010](#adr-010-api-first-architecture-transition) | API-First Architecture Transition | Proposed | 2024-12-15 |

---

## ADR-001: Configuration-Driven Architecture

**Status:** Accepted  
**Date:** 2024-01-15  
**Decision Makers:** Core Team  

### Context

GaugeForge needs a configuration system that can:
- Support both GUI development and Arduino firmware deployment
- Be human-readable and version-controllable
- Provide strong validation and error detection
- Enable easy sharing and collaboration between users
- Support complex gauge configurations with pin mappings, PID associations, and display parameters

### Decision

We will implement a **configuration-driven architecture** using YAML as the primary configuration format, with a single source of truth that drives both GUI behavior and firmware generation.

### Rationale

1. **Single Source of Truth**: YAML configuration eliminates discrepancies between development and runtime environments
2. **Human Readability**: YAML is more readable than JSON for complex nested configurations
3. **Version Control Friendly**: Plain text format works well with git and diff tools
4. **Schema Validation**: YAML schemas provide strong validation capabilities
5. **Cross-Platform**: YAML parsing libraries available for both JavaScript and C++

### Consequences

#### Positive
- ✅ Consistent configuration between GUI and firmware
- ✅ Easy to share configurations between users
- ✅ Version control friendly for tracking changes
- ✅ Strong validation prevents runtime errors
- ✅ Human-readable format reduces learning curve

#### Negative
- ❌ Runtime configuration changes require firmware reflashing
- ❌ YAML parsing overhead on resource-constrained Arduino
- ❌ Complex schema management as features grow
- ❌ Potential for configuration drift if not properly managed

### Implementation Notes

```yaml
# Example configuration structure
version: "1.1"
description: "GaugeForge Configuration - X27 Stepper Motor Support"

gauges:
  speedometer:
    name: "Speedometer"
    gaugeType: "single"
    pid: "010D"
    unit: "mph"
    minValue: 0
    maxValue: 160
    pins:
      a1: 2
      a2: 3
      b1: 4
      b2: 5
    position: 1
    enabled: true

stepper:
  type: "X27"
  stepsPerRevolution: 945
  maxAngle: 315
  stepDelay: 2000
  speed: 60
  microstepping: 4
```

### Monitoring

- Track configuration validation errors
- Monitor firmware parsing performance
- Measure configuration loading times in GUI
- Track user adoption of configuration features

---

## ADR-002: Electron for Desktop GUI

**Status:** Accepted  
**Date:** 2024-02-01  
**Decision Makers:** Core Team  

### Context

GaugeForge requires a desktop application for configuration management that:
- Supports Windows, macOS, and Linux
- Provides rich UI capabilities for gauge configuration
- Integrates with Node.js ecosystem for YAML processing
- Offers development velocity for small team
- Supports complex interactions like pin mapping visualization

### Decision

We will use **Electron framework** to build the desktop GUI application, leveraging web technologies (HTML, CSS, JavaScript) with Node.js backend capabilities.

### Rationale

1. **Cross-Platform**: Single codebase supports all target platforms
2. **Development Velocity**: Leverages existing web development skills
3. **Rich UI Capabilities**: Modern web standards for complex interfaces
4. **Node.js Integration**: Direct access to file system, YAML parsing, serial communication
5. **Ecosystem**: Large ecosystem of Node.js packages for automotive/hardware integration

### Consequences

#### Positive
- ✅ Single codebase for Windows, macOS, and Linux
- ✅ Rich UI capabilities with modern web technologies
- ✅ Fast development iteration cycles
- ✅ Large ecosystem of Node.js packages
- ✅ Easy integration with YAML configuration system

#### Negative
- ❌ Higher memory usage compared to native applications
- ❌ Potential security concerns with web-based architecture
- ❌ Larger distribution size
- ❌ Performance limitations for CPU-intensive tasks
- ❌ Dependency on Chromium updates

### Implementation Notes

```javascript
// Electron main process structure
const { app, BrowserWindow, ipcMain } = require('electron');

class GaugeForgeApp {
  constructor() {
    this.settingsManager = new SettingsManager();
    this.windowManager = new WindowManager();
    this.configManager = new ConfigManager();
  }
  
  async initialize() {
    await app.whenReady();
    this.createMainWindow();
    this.setupIPCHandlers();
  }
}
```

### Alternatives Considered

1. **Native C++/Qt**: Rejected due to cross-platform complexity and development velocity
2. **Flutter Desktop**: Rejected due to immaturity of desktop support at time of decision
3. **Web Application**: Rejected due to need for local file system access
4. **Progressive Web App**: Considered for future mobile companion app

### Monitoring

- Track application memory usage and performance
- Monitor crash reports and stability metrics
- Measure user satisfaction with desktop experience
- Track cross-platform compatibility issues

---

## ADR-003: Direct X27 Stepper Control

**Status:** Accepted  
**Date:** 2024-02-15  
**Decision Makers:** Core Team, Hardware Consultant  

### Context

GaugeForge needs to control X27 automotive stepper motors for gauge displays. Options include:
- Direct control from Arduino pins
- External stepper driver chips (A4988, DRV8825)
- Custom stepper driver PCBs
- I2C-based stepper controller modules

### Decision

We will implement **direct X27 stepper motor control** from Arduino GPIO pins without external driver circuits.

### Rationale

1. **Cost Reduction**: Eliminates need for external driver chips (~$3-5 per gauge)
2. **Simplified Wiring**: Direct connection reduces component count and complexity
3. **Fine Control**: Direct coil control enables custom stepping patterns and microstepping
4. **Reliability**: Fewer components reduce potential failure points
5. **X27 Characteristics**: Low current requirements (50-100mA) suitable for direct Arduino control

### Consequences

#### Positive
- ✅ Lower total system cost
- ✅ Reduced PCB complexity and component count
- ✅ Direct control over motor behavior and timing
- ✅ Faster response times without driver communication overhead
- ✅ Custom microstepping algorithms possible

#### Negative
- ❌ Higher Arduino pin count requirements (4 pins per gauge)
- ❌ More complex firmware motor control logic
- ❌ Limited to lower-current stepper motors
- ❌ Potential GPIO current limitations with many motors
- ❌ Custom firmware for each motor configuration

### Implementation Notes

```cpp
// X27 motor control implementation
class X27StepperMotor {
private:
    uint8_t pinA1, pinA2, pinB1, pinB2;
    int currentStep;
    static const int STEPS_PER_REVOLUTION = 945;
    
    // Step sequence for smooth operation
    const uint8_t stepSequence[4][4] = {
        {1, 0, 1, 0},  // Step 0
        {0, 1, 1, 0},  // Step 1  
        {0, 1, 0, 1},  // Step 2
        {1, 0, 0, 1}   // Step 3
    };
    
public:
    void initialize(uint8_t a1, uint8_t a2, uint8_t b1, uint8_t b2);
    void stepTo(int targetStep);
    void setCoils(uint8_t a1, uint8_t a2, uint8_t b1, uint8_t b2);
};
```

### Alternatives Considered

1. **A4988 Stepper Drivers**: Rejected due to cost and complexity for low-current X27 motors
2. **I2C Stepper Controllers**: Rejected due to communication overhead and cost
3. **PWM Motor Control**: Rejected due to compatibility issues with X27 motors

### Monitoring

- Track motor positioning accuracy and repeatability
- Monitor power consumption across different configurations
- Measure response time and smoothness of gauge movement
- Track pin usage efficiency on different Arduino platforms

---

## ADR-004: Modular JavaScript Architecture

**Status:** Accepted  
**Date:** 2024-03-01  
**Decision Makers:** Lead Developer, Core Team  

### Context

The Electron GUI application was growing in complexity with a single large main.js file becoming difficult to maintain. Need for:
- Better separation of concerns
- Improved testability
- Code reusability
- Easier debugging and maintenance
- Support for multiple developers

### Decision

We will refactor the GUI application into a **modular JavaScript architecture** with dedicated modules for each major system component.

### Rationale

1. **Separation of Concerns**: Each module has a single, well-defined responsibility
2. **Testability**: Smaller modules are easier to unit test in isolation
3. **Maintainability**: Easier to locate and modify specific functionality
4. **Reusability**: Common functionality can be shared across modules
5. **Team Development**: Multiple developers can work on different modules simultaneously

### Consequences

#### Positive
- ✅ Improved code organization and maintainability
- ✅ Better testability with isolated module testing
- ✅ Easier debugging and error tracking
- ✅ Enhanced code reusability
- ✅ Better support for team development

#### Negative
- ❌ Increased complexity in module dependency management
- ❌ More complex build and testing configuration
- ❌ Learning curve for new developers
- ❌ Potential for circular dependencies if not managed properly

### Implementation Notes

```javascript
// Module structure
modules/
├── settings-manager.js      // Application settings and preferences
├── window-manager.js        // Window creation and management  
├── config-manager.js        // Configuration loading and validation
├── menu-manager.js          // Application menu and shortcuts
├── alert-dashboard.js       // Alert system management
├── gauge-simulation-engine.js // Hardware testing and simulation
└── advanced-alert-system.js // Comprehensive alerting logic

// Module interface example
class ConfigManager {
  constructor(windowManager, settingsManager) {
    this.windowManager = windowManager;
    this.settingsManager = settingsManager;
    this.currentConfig = null;
    this.validation = new ConfigValidator();
  }
  
  async loadConfiguration(filePath) {
    // Implementation with proper error handling
  }
  
  validateConfiguration(config) {
    // Validation logic with detailed feedback
  }
}
```

### Module Dependencies

```mermaid
graph TD
    A[GaugeForgeApp] --> B[SettingsManager]
    A --> C[WindowManager]  
    A --> D[ConfigManager]
    A --> E[MenuManager]
    D --> B
    D --> C
    E --> C
    E --> D
    E --> B
```

### Monitoring

- Track module load times and dependencies
- Monitor cyclomatic complexity of individual modules
- Measure test coverage per module
- Track developer productivity metrics

---

## ADR-005: SQLite for Local Data Storage

**Status:** Accepted  
**Date:** 2024-03-15  
**Decision Makers:** Core Team  

### Context

GaugeForge needs persistent storage for:
- Application settings and preferences
- Configuration history and versioning
- User-defined calculated PIDs
- Alert history and statistics
- Performance metrics and logs

### Decision

We will use **SQLite** as the embedded database for local data persistence.

### Rationale

1. **Zero Configuration**: No database server setup required
2. **Cross-Platform**: Consistent behavior across Windows, macOS, Linux
3. **Full SQL Support**: Complete SQL capabilities including transactions, indexes
4. **Reliability**: ACID compliance and robust error handling
5. **Performance**: Excellent performance for local application data
6. **Small Footprint**: Minimal overhead and disk usage

### Consequences

#### Positive
- ✅ No external database dependencies
- ✅ Full SQL capabilities for complex queries
- ✅ Excellent performance for local data
- ✅ Strong consistency and reliability
- ✅ Wide ecosystem support and tooling

#### Negative
- ❌ Limited concurrent access capabilities
- ❌ No built-in replication or backup features
- ❌ File-based storage potential corruption risks
- ❌ No network access for distributed scenarios

### Implementation Notes

```javascript
// Database schema
const schema = `
CREATE TABLE configurations (
  id TEXT PRIMARY KEY,
  name TEXT NOT NULL,
  version TEXT NOT NULL,
  content TEXT NOT NULL,
  created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
  updated_at DATETIME DEFAULT CURRENT_TIMESTAMP
);

CREATE TABLE calculated_pids (
  id TEXT PRIMARY KEY,
  name TEXT NOT NULL,
  formula TEXT NOT NULL,
  unit TEXT,
  min_value REAL,
  max_value REAL,
  created_at DATETIME DEFAULT CURRENT_TIMESTAMP
);

CREATE TABLE alert_history (
  id TEXT PRIMARY KEY,
  alert_id TEXT NOT NULL,
  triggered_at DATETIME NOT NULL,
  resolved_at DATETIME,
  severity TEXT NOT NULL,
  message TEXT NOT NULL
);

CREATE INDEX idx_configurations_updated ON configurations(updated_at);
CREATE INDEX idx_alert_history_triggered ON alert_history(triggered_at);
`;

// Database manager implementation
class DatabaseManager {
  constructor(dbPath) {
    this.db = new sqlite3.Database(dbPath);
    this.initializeSchema();
  }
  
  async saveConfiguration(config) {
    const stmt = this.db.prepare(`
      INSERT OR REPLACE INTO configurations (id, name, version, content)
      VALUES (?, ?, ?, ?)
    `);
    return stmt.run(config.id, config.name, config.version, JSON.stringify(config));
  }
}
```

### Alternatives Considered

1. **JSON Files**: Rejected due to lack of query capabilities and concurrent access
2. **PostgreSQL**: Rejected due to external dependency and complexity
3. **MongoDB**: Rejected due to overhead for simple use cases
4. **IndexedDB**: Rejected due to browser-only limitation

### Monitoring

- Track database file size growth
- Monitor query performance and optimization opportunities
- Measure backup and restore reliability
- Track concurrent access patterns and potential issues

---

## ADR-006: Jest Testing Framework

**Status:** Accepted  
**Date:** 2024-04-01  
**Decision Makers:** Lead Developer, QA Team  

### Context

GaugeForge needs a comprehensive testing framework for:
- Unit testing individual modules and functions
- Integration testing between components
- End-to-end testing of complete workflows
- Code coverage reporting and quality gates
- Continuous integration pipeline integration

### Decision

We will standardize on **Jest** as the primary testing framework for all JavaScript code.

### Rationale

1. **Zero Configuration**: Works out of the box with minimal setup
2. **Comprehensive**: Unit tests, integration tests, mocking, assertions
3. **Coverage Reporting**: Built-in code coverage with detailed reports
4. **Snapshot Testing**: Useful for UI component testing
5. **Ecosystem Integration**: Excellent integration with CI/CD pipelines
6. **Developer Experience**: Great error messages and debugging support

### Consequences

#### Positive
- ✅ Unified testing approach across entire codebase
- ✅ Excellent developer experience and tooling
- ✅ Built-in code coverage without additional tools
- ✅ Strong mocking capabilities for complex dependencies
- ✅ Good integration with CI/CD systems

#### Negative
- ❌ Can be slower than some alternatives for large test suites
- ❌ Memory usage can be high with many test files
- ❌ Some learning curve for advanced features
- ❌ Opinionated defaults may not fit all scenarios

### Implementation Notes

```javascript
// Jest configuration
module.exports = {
  testEnvironment: 'node',
  setupFilesAfterEnv: ['<rootDir>/test/setup.js'],
  collectCoverage: true,
  collectCoverageFrom: [
    'main.js',
    'modules/**/*.js',
    '!**/test/**',
    '!**/node_modules/**'
  ],
  coverageThreshold: {
    global: {
      branches: 85,
      functions: 90,
      lines: 90,
      statements: 90
    }
  },
  testTimeout: 30000
};

// Example test structure
describe('ConfigurationManager', () => {
  let configManager;
  
  beforeEach(() => {
    configManager = new ConfigurationManager();
  });
  
  describe('loadConfiguration', () => {
    it('should load valid configuration successfully', async () => {
      // Test implementation
    });
    
    it('should handle invalid configuration with proper error', async () => {
      // Test implementation
    });
  });
});
```

### Testing Strategy

- **Unit Tests**: 90%+ coverage for individual modules
- **Integration Tests**: Critical workflows and module interactions
- **End-to-End Tests**: Complete user journeys through GUI
- **Performance Tests**: Key operations within acceptable time limits
- **Security Tests**: Input validation and error handling

### Monitoring

- Track test execution times and performance
- Monitor code coverage trends over time
- Measure test reliability and flakiness
- Track developer productivity with testing workflow

---

## ADR-007: YAML Configuration Schema

**Status:** Accepted  
**Date:** 2024-04-15  
**Decision Makers:** Core Team, Technical Writer  

### Context

The YAML configuration format needs formal schema definition for:
- Validation and error prevention
- Documentation generation
- IDE support and autocompletion  
- Version migration and compatibility
- Tool integration and ecosystem support

### Decision

We will implement a **formal YAML schema (v1.1)** with JSON Schema validation and comprehensive documentation.

### Rationale

1. **Validation**: Prevents invalid configurations from reaching firmware
2. **Documentation**: Schema serves as authoritative configuration reference
3. **Tooling**: Enables IDE autocompletion and validation
4. **Migration**: Structured approach to schema evolution and compatibility
5. **Integration**: Third-party tools can validate and generate configurations

### Consequences

#### Positive
- ✅ Strong validation prevents runtime configuration errors
- ✅ Self-documenting schema reduces support burden
- ✅ Better developer experience with IDE integration
- ✅ Structured approach to schema evolution
- ✅ Enables ecosystem tool development

#### Negative
- ❌ Schema maintenance overhead as features evolve
- ❌ Breaking changes require migration strategies
- ❌ Complex schemas can be difficult to understand
- ❌ Validation performance overhead for large configurations

### Implementation Notes

```yaml
# Configuration Schema v1.1
version: "1.1"
description: GaugeForge Configuration Schema

# Required sections
required:
  - version
  - gauges
  - stepper
  - obd

# Schema definition
properties:
  version:
    type: string
    enum: ["1.1"]
    description: Configuration schema version
    
  description:
    type: string
    description: Human-readable configuration description
    
  gauges:
    type: object
    patternProperties:
      "^[a-zA-Z][a-zA-Z0-9_]*$":
        $ref: "#/definitions/gauge"
    description: Gauge definitions keyed by gauge ID
    
  stepper:
    $ref: "#/definitions/stepperConfig"
    description: Stepper motor configuration
    
  obd:
    $ref: "#/definitions/obdConfig" 
    description: OBD-II communication configuration

# Gauge definition
definitions:
  gauge:
    type: object
    required: [name, gaugeType, pid, unit, minValue, maxValue, pins, position, enabled]
    properties:
      name:
        type: string
        description: Human-readable gauge name
      gaugeType:
        enum: [single, dual-top, dual-bottom, dual-left, dual-right, quad-top-left, quad-top-right, quad-bottom-left, quad-bottom-right]
        description: Gauge layout type
      pid:
        type: string
        pattern: "^[0-9A-F]{4}$|^calc:[a-zA-Z][a-zA-Z0-9_]*$"
        description: OBD-II PID code or calculated PID reference
      unit:
        type: string
        description: Display unit (e.g., mph, rpm, °C)
      minValue:
        type: number
        description: Minimum gauge value
      maxValue:
        type: number
        description: Maximum gauge value
      pins:
        $ref: "#/definitions/pinConfiguration"
        description: X27 motor pin assignments
      position:
        type: integer
        minimum: 1
        maximum: 12
        description: Physical gauge position (1-12)
      enabled:
        type: boolean
        description: Whether gauge is active
```

### Schema Versioning Strategy

```yaml
# Version migration support
migrations:
  "1.0-to-1.1":
    changes:
      - Add illumination section
      - Add calculated PID support
      - Restructure UI color scheme
    migration_script: "migrate-v1.0-to-v1.1.js"
    
  "1.1-to-1.2":
    changes:
      - Add fleet management support
      - Enhanced alert system
    migration_script: "migrate-v1.1-to-v1.2.js"
```

### Monitoring

- Track schema validation error rates
- Monitor configuration migration success rates
- Measure schema compliance across user base
- Track adoption of new schema features

---

## ADR-008: Calculated PIDs Architecture

**Status:** Accepted  
**Date:** 2024-05-01  
**Decision Makers:** Core Team, Domain Expert  

### Context

Users need ability to create custom derived values from existing OBD-II PIDs for:
- Unit conversions (kPa to PSI, km/h to mph)
- Complex calculations (power estimation, fuel economy)
- Conditional logic (boost pressure only when positive)
- Mathematical operations (temperature deltas, ratios)

### Decision

We will implement a **calculated PIDs system** that allows users to define virtual PIDs using mathematical expressions that combine existing OBD-II data.

### Rationale

1. **Flexibility**: Users can create any custom metric from available data
2. **Real-time**: Calculations performed in real-time as data updates
3. **Formula Engine**: Safe mathematical expression evaluation
4. **GUI Integration**: Visual formula builder for ease of use
5. **Persistence**: Calculated PIDs saved with configurations

### Consequences

#### Positive
- ✅ Unlimited custom metrics from existing OBD data
- ✅ Real-time calculation with minimal performance impact
- ✅ User-friendly formula builder GUI
- ✅ Shareable calculated PIDs with configurations
- ✅ Type safety with validation and error handling

#### Negative
- ❌ Increased system complexity with formula evaluation
- ❌ Potential for invalid or dangerous expressions
- ❌ Performance impact with many calculated PIDs
- ❌ Debugging difficulty for complex formulas

### Implementation Notes

```javascript
// Formula engine implementation
class FormulaEngine {
  constructor() {
    this.allowedFunctions = ['abs', 'min', 'max', 'round', 'floor', 'ceil'];
    this.allowedOperators = ['+', '-', '*', '/', '(', ')', '>', '<', '>=', '<=', '==', '!='];
  }
  
  evaluate(formula, pidValues) {
    // Sanitize and validate formula
    const sanitized = this.sanitizeFormula(formula);
    
    // Replace PID references with actual values
    const withValues = this.substitutePIDValues(sanitized, pidValues);
    
    // Safe evaluation using math.js or similar
    return this.safeEvaluate(withValues);
  }
  
  validateFormula(formula) {
    // Syntax and safety validation
    return {
      isValid: true,
      errors: [],
      warnings: []
    };
  }
}

// Calculated PID definition
interface CalculatedPID {
  id: string;
  name: string;
  description?: string;
  formula: string;
  dependencies: string[];  // Referenced PID codes
  unit: string;
  minValue?: number;
  maxValue?: number;
  updateRate: 'fast' | 'medium' | 'slow';
}

// Example calculated PIDs
const examples = [
  {
    id: 'boost_psi',
    name: 'Boost Pressure (PSI)',
    formula: '(BOOST_KPA - 101.325) * 0.145038',
    dependencies: ['BOOST_KPA'],
    unit: 'psi'
  },
  {
    id: 'power_estimate',
    name: 'Power Estimate',
    formula: '(TORQUE * RPM * 5252) / 63025',
    dependencies: ['010C', '0162'],  // RPM, Torque
    unit: 'hp'
  }
];
```

### Safety Considerations

```javascript
// Formula security measures
class FormulaSecurity {
  static FORBIDDEN_PATTERNS = [
    /require\s*\(/,      // Prevent module loading
    /import\s+/,         // Prevent ES6 imports  
    /eval\s*\(/,         // Prevent code evaluation
    /Function\s*\(/,     // Prevent function construction
    /\.\s*constructor/,  // Prevent constructor access
    /process\./,         // Prevent process access
    /global\./,          // Prevent global access
    /this\./             // Prevent this context access
  ];
  
  static validateSafety(formula) {
    return !this.FORBIDDEN_PATTERNS.some(pattern => pattern.test(formula));
  }
}
```

### Monitoring

- Track calculated PID usage patterns
- Monitor formula evaluation performance
- Measure error rates in formula evaluation
- Track user adoption of calculated PID features

---

## ADR-009: Advanced Alert System Design

**Status:** Accepted  
**Date:** 2024-06-01  
**Decision Makers:** Core Team, UX Designer  

### Context

Users need comprehensive alerting capabilities for:
- Engine parameter monitoring (temperature, pressure, RPM)
- Performance threshold alerts (speed limits, fuel economy)
- System health monitoring (communication errors, sensor failures)
- Custom alert rules for calculated PIDs
- Alert lifecycle management (acknowledgment, resolution, history)

### Decision

We will implement an **Advanced Alert System** with comprehensive alerting, smart cooldowns, lifecycle management, and visual dashboard interface.

### Rationale

1. **Comprehensive Coverage**: Support for all PID types and system metrics
2. **Smart Management**: Cooldown periods prevent alert spam
3. **Lifecycle Tracking**: Full workflow from creation to resolution
4. **Visual Interface**: Intuitive dashboard for alert management
5. **Real-time Processing**: Immediate alert evaluation and notification

### Consequences

#### Positive
- ✅ Comprehensive monitoring of all system parameters
- ✅ Professional alert management with lifecycle tracking
- ✅ Smart cooldown system prevents notification spam
- ✅ Real-time processing with minimal latency
- ✅ Intuitive visual interface for alert configuration

#### Negative
- ❌ Increased system complexity with alert processing
- ❌ Performance impact with many active alert rules
- ❌ Storage requirements for alert history
- ❌ Potential for false positives with sensitive thresholds

### Implementation Notes

```javascript
// Alert rule definition
interface AlertRule {
  id: string;
  name: string;
  description: string;
  type: 'pid_value' | 'system_health' | 'calculated_pid';
  pidCode?: string;
  thresholds: {
    warning?: number;
    critical?: number;
  };
  conditions: {
    warningCondition?: 'greater_than' | 'less_than' | 'equals' | 'range';
    criticalCondition?: 'greater_than' | 'less_than' | 'equals' | 'range';
  };
  cooldownPeriod: number; // milliseconds
  priority: 'low' | 'normal' | 'high' | 'critical';
  actions: {
    visual: boolean;
    audio: boolean;
    log: boolean;
    notify: boolean;
  };
  enabled: boolean;
}

// Alert processing engine
class AlertProcessor {
  constructor() {
    this.activeAlerts = new Map();
    this.cooldowns = new Map();
    this.history = [];
  }
  
  processAlert(rule, value, timestamp) {
    // Check if in cooldown period
    if (this.isInCooldown(rule.id)) {
      return;
    }
    
    // Evaluate alert conditions
    const alertLevel = this.evaluateConditions(rule, value);
    
    if (alertLevel) {
      this.triggerAlert(rule, alertLevel, value, timestamp);
      this.setCooldown(rule.id, rule.cooldownPeriod);
    }
  }
  
  evaluateConditions(rule, value) {
    // Alert condition evaluation logic
    if (rule.thresholds.critical && this.checkCondition(value, rule.thresholds.critical, rule.conditions.criticalCondition)) {
      return 'critical';
    }
    
    if (rule.thresholds.warning && this.checkCondition(value, rule.thresholds.warning, rule.conditions.warningCondition)) {
      return 'warning';
    }
    
    return null;
  }
}
```

### Alert Dashboard Interface

```javascript
// Visual alert management
class AlertDashboard {
  constructor() {
    this.alertRules = [];
    this.activeAlerts = [];
    this.alertHistory = [];
  }
  
  createAlertRule(ruleData) {
    const rule = new AlertRule(ruleData);
    this.validateAlertRule(rule);
    this.alertRules.push(rule);
    this.updateUI();
  }
  
  acknowledgeAlert(alertId, userId) {
    const alert = this.findActiveAlert(alertId);
    if (alert) {
      alert.acknowledgedBy = userId;
      alert.acknowledgedAt = new Date();
      this.updateAlertStatus(alert);
    }
  }
  
  resolveAlert(alertId, userId, resolution) {
    const alert = this.findActiveAlert(alertId);
    if (alert) {
      alert.resolvedBy = userId;
      alert.resolvedAt = new Date();
      alert.resolution = resolution;
      this.moveToHistory(alert);
    }
  }
}
```

### Configuration Integration

```yaml
# Alert rules in configuration
alerts:
  - id: high_rpm_warning
    name: High Engine RPM Alert
    type: pid_value
    pidCode: 010C
    description: Engine RPM exceeding safe limits
    thresholds:
      warning: 6000
      critical: 7000
    conditions:
      warningCondition: greater_than
      criticalCondition: greater_than
    cooldownPeriod: 5000
    priority: high
    actions:
      visual: true
      audio: true
      log: true
      notify: true
    enabled: true
    
  - id: coolant_temp_critical
    name: Coolant Temperature Critical
    type: pid_value
    pidCode: 0105
    description: Engine coolant temperature critical
    thresholds:
      warning: 100
      critical: 115
    conditions:
      warningCondition: greater_than
      criticalCondition: greater_than
    cooldownPeriod: 10000
    priority: critical
    actions:
      visual: true
      audio: true
      log: true
      notify: true
    enabled: true
```

### Monitoring

- Track alert trigger rates and patterns
- Monitor alert processing performance and latency
- Measure false positive rates and threshold accuracy
- Track user interaction with alert dashboard

---

## ADR-010: API-First Architecture Transition

**Status:** Proposed  
**Date:** 2024-12-15  
**Decision Makers:** Architecture Team  

### Context

Current architecture has GUI and firmware as separate systems with limited integration capabilities. Future requirements include:
- Third-party tool integration
- Mobile application development
- Cloud service integration
- Multi-device management
- Real-time data streaming
- Fleet management capabilities

### Decision

We propose transitioning to an **API-First Architecture** with a comprehensive REST API and real-time capabilities as the foundation for all system interactions.

### Rationale

1. **Integration Enablement**: API-first enables third-party integrations and ecosystem development
2. **Multi-Client Support**: Same API can serve desktop GUI, web app, mobile apps, and CLI tools
3. **Future-Proofing**: Architecture supports cloud deployment and scaling
4. **Real-time Capabilities**: WebSocket API enables real-time data streaming
5. **Standardization**: RESTful API provides standard, documented interface

### Consequences

#### Positive
- ✅ Enables third-party integrations and ecosystem growth
- ✅ Supports multiple client applications from same backend
- ✅ Provides foundation for cloud deployment and scaling
- ✅ Real-time data streaming capabilities
- ✅ Clear separation between API and UI concerns

#### Negative
- ❌ Increased architectural complexity
- ❌ Network dependency for local operations
- ❌ API versioning and backward compatibility challenges
- ❌ Performance overhead for local-only operations
- ❌ Security complexity with API authentication

### Implementation Plan

```typescript
// Phase 1: Core API Development (Q1 2025)
interface APIEndpoints {
  // Configuration Management
  'GET /api/v2/configurations': () => Configuration[];
  'POST /api/v2/configurations': (config: Configuration) => Configuration;
  'GET /api/v2/configurations/:id': (id: string) => Configuration;
  'PUT /api/v2/configurations/:id': (id: string, config: Configuration) => Configuration;
  'DELETE /api/v2/configurations/:id': (id: string) => void;
  
  // Device Management
  'GET /api/v2/devices': () => Device[];
  'POST /api/v2/devices/connect': (config: ConnectionConfig) => Device;
  'GET /api/v2/devices/:id/status': (id: string) => DeviceStatus;
  'POST /api/v2/devices/:id/deploy': (id: string, configId: string) => DeploymentResult;
  
  // Real-time Data
  'WebSocket /ws/live-data': () => PIDDataStream;
  'WebSocket /ws/alerts': () => AlertStream;
  'WebSocket /ws/device-status': () => DeviceStatusStream;
}

// Phase 2: Client Migration (Q2 2025)
class APIClient {
  constructor(baseURL: string, apiKey?: string) {
    this.baseURL = baseURL;
    this.apiKey = apiKey;
  }
  
  async getConfigurations(): Promise<Configuration[]> {
    const response = await fetch(`${this.baseURL}/api/v2/configurations`, {
      headers: this.getHeaders()
    });
    return response.json();
  }
  
  connectWebSocket(endpoint: string): WebSocket {
    return new WebSocket(`${this.baseURL.replace('http', 'ws')}${endpoint}`);
  }
}

// Phase 3: Microservices (Q3 2025)
interface Microservices {
  ConfigurationService: 'Manages configuration CRUD operations';
  DeviceService: 'Handles device communication and management';
  PIDService: 'Manages PID database and calculated PIDs';
  AlertService: 'Processes alerts and notifications';
  AuthService: 'Handles authentication and authorization';
  RealtimeService: 'Manages WebSocket connections and streaming';
}
```

### Migration Strategy

#### Phase 1: API Development (3 months)
- Develop REST API alongside existing GUI
- Implement core endpoints for configuration and device management
- Add WebSocket support for real-time data
- Create comprehensive API documentation

#### Phase 2: Client Transition (3 months)  
- Modify existing GUI to use API instead of direct module calls
- Develop API client library for reuse
- Implement API authentication and security
- Add API testing and validation

#### Phase 3: New Capabilities (6 months)
- Develop web-based configuration interface
- Create mobile companion applications
- Add cloud deployment options
- Implement advanced features (fleet management, analytics)

### Success Criteria

- [ ] Complete API documentation with examples
- [ ] 100% GUI functionality available through API
- [ ] <100ms response times for 95% of API calls
- [ ] Real-time data streaming with <50ms latency
- [ ] Third-party integration examples and SDKs
- [ ] Mobile and web clients successfully using API

### Risks and Mitigation

| Risk | Impact | Mitigation |
|------|--------|-----------|
| **Performance Regression** | Medium | Comprehensive benchmarking, caching strategies |
| **API Breaking Changes** | High | Semantic versioning, backward compatibility |
| **Security Vulnerabilities** | High | Security audit, penetration testing |
| **Client Migration Issues** | Medium | Gradual migration, feature flags |
| **Documentation Gaps** | Medium | API-first documentation, automated generation |

### Monitoring

- Track API response times and throughput
- Monitor WebSocket connection stability
- Measure client adoption rates
- Track third-party integration usage
- Monitor security events and API abuse

---

## ADR Template

For future ADRs, use this template:

### ADR-XXX: [Title]

**Status:** [Proposed | Accepted | Rejected | Deprecated | Superseded]  
**Date:** [YYYY-MM-DD]  
**Decision Makers:** [List of people involved]  

#### Context
[Describe the problem and why a decision is needed]

#### Decision  
[Clearly state the decision made]

#### Rationale
[Explain why this decision was chosen]

#### Consequences
[List positive and negative consequences]

#### Implementation Notes
[Code examples, configuration, or technical details]

#### Alternatives Considered
[Other options that were evaluated]

#### Monitoring
[How to track the success/failure of this decision]

---

*This ADR collection is maintained as part of the GaugeForge system architecture documentation.*