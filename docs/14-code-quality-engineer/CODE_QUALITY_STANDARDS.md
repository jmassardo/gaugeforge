# Code Quality Standards and Guidelines

This document establishes the coding standards, best practices, and quality guidelines for the GaugeForge project.

## 1. JavaScript/Node.js Standards

### Code Style Guidelines

#### Indentation and Formatting
- **Indentation:** 2 spaces (NO tabs)
- **Line Length:** 100 characters maximum
- **Semicolons:** Always use semicolons
- **Quotes:** Single quotes preferred for strings
- **Trailing Commas:** Avoid trailing commas

```javascript
// ✅ GOOD
const config = {
  name: 'GaugeForge',
  version: '1.1.0',
  author: 'GaugeForge Team'
};

// ❌ BAD  
const config = {
    "name": "GaugeForge",
    "version": "1.1.0",
    "author": "GaugeForge Team",
}
```

#### Naming Conventions
- **Variables & Functions:** camelCase (`configManager`, `updateSettings`)
- **Constants:** UPPER_SNAKE_CASE (`OBD_RX_PIN`, `MAX_RETRIES`)
- **Classes:** PascalCase (`SettingsManager`, `WindowManager`)
- **Files:** kebab-case (`config-manager.js`, `window-manager.js`)
- **Private Methods:** Prefix with underscore (`_privateMethod`)

#### Function and Variable Declarations
```javascript
// ✅ GOOD - Descriptive names
const calculateGaugePosition = (value, min, max) => {
  return Math.round((value - min) / (max - min) * 100);
};

// ❌ BAD - Unclear names
const calc = (v, a, b) => {
  return Math.round((v - a) / (b - a) * 100);
};
```

### Code Organization

#### File Structure Template
```javascript
/**
 * Brief description of the module
 * @file module-name.js
 * @author GaugeForge Team
 * @version 1.0.0
 */

// 1. External library imports
const fs = require('fs');
const path = require('path');
const { EventEmitter } = require('events');

// 2. Internal module imports  
const Logger = require('./utils/logger');
const ConfigValidator = require('./utils/config-validator');

// 3. Constants
const DEFAULT_CONFIG = {
  timeout: 5000,
  retries: 3
};

const ERROR_MESSAGES = {
  INVALID_CONFIG: 'Configuration validation failed',
  CONNECTION_TIMEOUT: 'Connection timed out'
};

// 4. Main class definition
class ModuleName extends EventEmitter {
  /**
   * Creates a new ModuleName instance
   * @param {Object} options - Configuration options
   */
  constructor(options = {}) {
    super();
    this.options = { ...DEFAULT_CONFIG, ...options };
    this.logger = new Logger('ModuleName');
    this._initializeModule();
  }

  // Public methods (alphabetical order)
  async getData() {
    try {
      this.logger.debug('Fetching data...');
      return await this._fetchData();
    } catch (error) {
      this.logger.error('Failed to fetch data:', error);
      throw error;
    }
  }

  // Private methods (alphabetical order)
  _fetchData() {
    // Implementation
  }

  _initializeModule() {
    // Implementation
  }
}

// 5. Static methods (if any)
ModuleName.validateConfig = (config) => {
  // Validation logic
};

// 6. Export
module.exports = ModuleName;
```

#### Error Handling Standards
```javascript
// ✅ GOOD - Comprehensive error handling
async function processGaugeData(data) {
  try {
    if (!data || typeof data !== 'object') {
      throw new ValidationError('Invalid data format provided');
    }
    
    const result = await processData(data);
    return result;
  } catch (error) {
    if (error instanceof ValidationError) {
      logger.warn('Data validation failed:', error.message);
      throw error;
    } else if (error instanceof NetworkError) {
      logger.error('Network error during processing:', error);
      throw new ProcessingError('Failed to process gauge data', error);
    } else {
      logger.error('Unexpected error:', error);
      throw new ProcessingError('An unexpected error occurred', error);
    }
  }
}

// ❌ BAD - Generic error handling
async function processGaugeData(data) {
  try {
    return await processData(data);
  } catch (error) {
    console.log('Error:', error);
    throw error;
  }
}
```

### Testing Standards

#### Test File Organization
```javascript
// test/module-name.test.js
const ModuleName = require('../module-name');

describe('ModuleName', () => {
  let module;

  beforeEach(() => {
    module = new ModuleName();
  });

  afterEach(() => {
    if (module) {
      module.cleanup();
    }
  });

  describe('constructor', () => {
    it('should create instance with default options', () => {
      expect(module.options).toEqual(expect.objectContaining({
        timeout: 5000,
        retries: 3
      }));
    });

    it('should merge custom options with defaults', () => {
      const customModule = new ModuleName({ timeout: 1000 });
      expect(customModule.options.timeout).toBe(1000);
      expect(customModule.options.retries).toBe(3);
    });
  });

  describe('getData()', () => {
    it('should return data successfully', async () => {
      const mockData = { value: 42 };
      jest.spyOn(module, '_fetchData').mockResolvedValue(mockData);
      
      const result = await module.getData();
      expect(result).toEqual(mockData);
    });

    it('should handle errors appropriately', async () => {
      const error = new Error('Network failure');
      jest.spyOn(module, '_fetchData').mockRejectedValue(error);
      
      await expect(module.getData()).rejects.toThrow('Network failure');
    });
  });
});
```

## 2. Arduino C++ Standards

### Code Style Guidelines

#### Formatting Rules
```cpp
// ✅ GOOD - Arduino formatting
#define LED_PIN 13              // UPPER_SNAKE_CASE for constants
#define MAX_RETRY_COUNT 3

const int sensorPin = A0;       // camelCase for variables
bool isSystemReady = false;     // Descriptive boolean names

void setupSystem() {            // camelCase for functions
  pinMode(LED_PIN, OUTPUT);     // Spaces around operators
  Serial.begin(9600);           // Consistent spacing
  
  if (isSystemReady) {          // Braces on same line
    digitalWrite(LED_PIN, HIGH);
  } else {
    initializeSystem();
  }
}

// ❌ BAD - Poor formatting
#define led 13
const int x=A0;
bool ready=false;
void setup(){
pinMode(led,OUTPUT);
Serial.begin(9600);
if(ready){
digitalWrite(led,HIGH);
}else{
init();
}
}
```

#### Code Organization
```cpp
/*
 * GaugeForge Arduino Firmware
 * File: gauge-controller.ino
 * Author: GaugeForge Team
 * Version: 1.0.0
 */

// 1. Includes (system first, then custom)
#include <SoftwareSerial.h>
#include <EEPROM.h>
#include "gauge-config.h"

// 2. Defines and constants
#define OBD_RX_PIN 2
#define OBD_TX_PIN 3
#define MAX_GAUGES 12

// 3. Global variables
SoftwareSerial obdSerial(OBD_RX_PIN, OBD_TX_PIN);
bool systemInitialized = false;

// 4. Setup function
void setup() {
  initializeSerial();
  initializeGauges();
  initializeOBD();
  systemInitialized = true;
}

// 5. Main loop
void loop() {
  if (systemInitialized) {
    updateGauges();
    processOBDData();
  }
  delay(100);
}

// 6. Helper functions (alphabetical order)
void initializeGauges() {
  // Implementation
}

void initializeOBD() {
  // Implementation  
}

void initializeSerial() {
  Serial.begin(9600);
  while (!Serial) {
    ; // Wait for serial port to connect
  }
}
```

## 3. Code Quality Requirements

### Complexity Limits
- **Cyclomatic Complexity:** Maximum 10 per function
- **Function Length:** Maximum 50 lines
- **File Length:** Maximum 500 lines
- **Parameter Count:** Maximum 5 parameters per function

### Documentation Requirements
- All public functions must have JSDoc comments
- Complex algorithms must have inline comments
- README files for each major module
- Architecture decision records (ADR) for significant changes

### Testing Requirements
- **Unit Test Coverage:** Minimum 80%
- **Integration Test Coverage:** Minimum 60%
- **Critical Path Coverage:** 100%
- All tests must pass before code merge

## 4. Quality Gates and Checks

### Pre-commit Checks
```bash
# These checks run automatically before each commit
npm run lint          # ESLint validation
npm run format:check  # Prettier formatting check
npm run test:unit     # Unit tests
npm run security:audit # Security vulnerability check
```

### Pre-merge Checks
```bash
# These checks run before PR merge
npm run test:coverage  # Full test coverage
npm run quality:full   # Complete quality check
npm run build:production # Production build test
```

### Continuous Integration Checks
```bash
# These run on every push/PR
npm run lint:ci        # Lint with CI reporting
npm run test:ci        # Tests with CI reporting
npm run coverage:ci    # Coverage with CI reporting  
npm run security:ci    # Security scan with CI reporting
```

## 5. Code Review Guidelines

### Review Checklist

#### Functionality
- [ ] Code accomplishes the intended purpose
- [ ] Edge cases and error conditions are handled
- [ ] Input validation is comprehensive
- [ ] Output is correctly formatted

#### Code Quality
- [ ] Follows established coding standards
- [ ] Function names are descriptive and purposeful
- [ ] Variables are appropriately scoped
- [ ] No unnecessary code duplication
- [ ] Comments explain 'why', not 'what'

#### Testing
- [ ] New functionality includes unit tests
- [ ] Tests cover positive and negative cases
- [ ] Integration tests are updated if needed
- [ ] All tests pass locally

#### Security
- [ ] No hardcoded secrets or credentials
- [ ] User input is validated and sanitized
- [ ] Error messages don't leak sensitive information
- [ ] Dependencies are up to date and secure

#### Performance
- [ ] No obvious performance bottlenecks
- [ ] Efficient data structures and algorithms
- [ ] Memory usage is reasonable
- [ ] Async operations are handled properly

### Review Process
1. **Author:** Create PR with clear description and context
2. **Reviewer:** Perform thorough code review using checklist
3. **Discussion:** Address feedback through comments and changes
4. **Approval:** Two approvals required for merge to main branch
5. **Merge:** Squash commits and merge with descriptive commit message

## 6. Tools and Automation

### Development Tools
- **ESLint:** Code linting and style enforcement
- **Prettier:** Automated code formatting
- **Jest:** Unit testing framework
- **Husky:** Git hooks automation
- **lint-staged:** Pre-commit file processing

### Quality Monitoring
- **SonarJS:** Advanced code analysis
- **npm audit:** Security vulnerability scanning
- **Istanbul/nyc:** Code coverage reporting
- **Webpack Bundle Analyzer:** Bundle size analysis

### CI/CD Integration
- **GitHub Actions:** Automated testing and deployment
- **CodeClimate:** Code quality monitoring
- **Dependabot:** Automated dependency updates
- **Snyk:** Security monitoring and fixes

## 7. Enforcement and Exceptions

### Automated Enforcement
- Pre-commit hooks prevent commits that don't meet standards
- CI/CD pipeline blocks merges that fail quality gates  
- Automated formatting fixes minor style violations

### Exception Process
1. **Justification:** Document why standard doesn't apply
2. **Approval:** Get team lead approval for exceptions
3. **Tracking:** Create technical debt ticket
4. **Review:** Regular review of all exceptions

### Violation Handling
1. **First Occurrence:** Automated comment on PR with guidance
2. **Repeated Violations:** Direct feedback in code review
3. **Persistent Issues:** Team discussion and additional training

## 8. Continuous Improvement

### Quality Metrics Tracking
- Weekly quality reports showing trends
- Monthly team retrospectives on code quality
- Quarterly review of standards and tools
- Annual assessment of quality processes

### Standards Evolution
- Regular review of coding standards (quarterly)
- Tool evaluation and upgrades (bi-annually)
- Team feedback integration (ongoing)
- Industry best practice adoption (ongoing)

---

*This document is a living standard that evolves with the project and team. All team members are responsible for maintaining and improving code quality standards.*