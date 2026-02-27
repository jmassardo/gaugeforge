# GaugeForge Development Standards

## Code Style Guidelines

### JavaScript Style Standards

#### Indentation and Formatting
```javascript
// ✅ Correct: 2-space indentation
if (condition) {
  const result = processData();
  return result;
}

// ❌ Incorrect: 4-space indentation
if (condition) {
    const result = processData();
    return result;
}
```

#### Function Declarations
```javascript
// ✅ Preferred: Arrow functions for simple operations
const calculateGaugeValue = (pid, rawValue) => {
  return (rawValue * pid.scale) + pid.offset;
};

// ✅ Acceptable: Named functions for complex logic
function validatePinAssignment(pinNumber, existingPins) {
  if (!Number.isInteger(pinNumber)) {
    throw new ValidationError('Pin must be an integer');
  }
  // ... complex validation logic
}

// ❌ Avoid: function expressions for simple operations
const simple = function(x) { return x * 2; };
```

#### Error Handling
```javascript
// ✅ Structured error handling with context
async function loadConfiguration(configPath) {
  try {
    const config = await fs.readFile(configPath, 'utf8');
    return JSON.parse(config);
  } catch (error) {
    logger.error('Failed to load configuration', {
      path: configPath,
      error: error.message,
      stack: error.stack
    });
    throw new ConfigurationError(
      `Cannot load configuration from ${configPath}`,
      { cause: error }
    );
  }
}

// ❌ Silent failures or generic errors
async function loadConfiguration(configPath) {
  try {
    return JSON.parse(await fs.readFile(configPath, 'utf8'));
  } catch (error) {
    console.log('Error loading config'); // Too generic
    return null; // Silent failure
  }
}
```

### File Organization Standards

#### Maximum File Sizes
- **Utility modules**: 200 lines max
- **Service classes**: 500 lines max
- **UI components**: 300 lines max
- **Main coordinators**: 800 lines max

#### Directory Structure
```
gui/
├── main.js                    # Electron main process
├── preload.js                 # Security bridge
├── modules/                   # Business logic modules
│   ├── settings-manager.js
│   ├── config-manager.js
│   └── window-manager.js
├── renderer/                  # Frontend code
│   ├── script.js              # Main coordinator (<500 lines)
│   ├── modules/               # UI-specific modules
│   │   ├── gauge-config-ui.js
│   │   ├── pid-management-ui.js
│   │   └── template-browser-ui.js
│   └── utils/                 # Pure helper functions
│       ├── dom-helpers.js
│       └── validation-utils.js
├── services/                  # External integrations
│   ├── obd-service.js
│   └── file-service.js
└── test/                      # Test files
    ├── unit/
    ├── integration/
    └── e2e/
```

### Naming Conventions

#### Variables and Functions
```javascript
// ✅ Clear, descriptive names
const obdConnectionStatus = 'connected';
const calculateRPMFromPID = (pidValue) => pidValue / 4;
const isValidPinAssignment = (pin, usedPins) => !usedPins.includes(pin);

// ❌ Abbreviations and unclear names
const stat = 'connected';
const calc = (val) => val / 4;
const check = (p, pins) => !pins.includes(p);
```

#### Classes and Modules
```javascript
// ✅ PascalCase for classes
class ConfigurationManager {
  constructor() { /* ... */ }
}

// ✅ kebab-case for file names
// config-manager.js
// pid-validation-service.js

// ❌ Inconsistent naming
class configManager { /* ... */ }
// ConfigManager.js (inconsistent with kebab-case standard)
```

### Documentation Standards

#### JSDoc Comments
```javascript
/**
 * Validates and assigns pins to gauges based on hardware constraints
 * @param {Object} gaugeConfig - Configuration object for the gauge
 * @param {number} gaugeConfig.minValue - Minimum gauge value
 * @param {number} gaugeConfig.maxValue - Maximum gauge value
 * @param {string} gaugeConfig.pid - OBD-II PID identifier
 * @param {Array<number>} usedPins - Currently assigned pin numbers
 * @returns {Object} Validated pin assignment
 * @throws {ValidationError} When pin conflicts exist
 * 
 * @example
 * const assignment = assignPinsToGauge({
 *   minValue: 0,
 *   maxValue: 8000,
 *   pid: '010C'
 * }, [2, 3, 4, 5]);
 */
function assignPinsToGauge(gaugeConfig, usedPins) {
  // Implementation...
}
```

#### Inline Comments
```javascript
// ✅ Explain why, not what
const steps = Math.round(value * X27_STEPS_PER_DEGREE);
// X27 motors require integer step values for precise positioning

// ❌ State the obvious
const steps = Math.round(value * X27_STEPS_PER_DEGREE);
// Round the value to an integer
```

### Testing Standards

#### Test Structure
```javascript
// test/unit/config-manager.test.js
describe('ConfigurationManager', () => {
  let configManager;
  let mockFileSystem;

  beforeEach(() => {
    mockFileSystem = createMockFS();
    configManager = new ConfigurationManager(mockFileSystem);
  });

  afterEach(() => {
    jest.clearAllMocks();
  });

  describe('loadConfiguration', () => {
    it('should load valid configuration file', async () => {
      // Arrange
      const expectedConfig = { gauges: [], pids: {} };
      mockFileSystem.readFile.mockResolvedValue(JSON.stringify(expectedConfig));

      // Act
      const result = await configManager.loadConfiguration('config.json');

      // Assert
      expect(result).toEqual(expectedConfig);
      expect(mockFileSystem.readFile).toHaveBeenCalledWith('config.json', 'utf8');
    });

    it('should throw ConfigurationError for invalid JSON', async () => {
      // Arrange
      mockFileSystem.readFile.mockResolvedValue('invalid json{');

      // Act & Assert
      await expect(configManager.loadConfiguration('invalid.json'))
        .rejects.toThrow(ConfigurationError);
    });
  });
});
```

#### Test Coverage Requirements
- **Minimum**: 75% overall coverage
- **Critical paths**: 90% coverage (configuration, PID handling, pin assignment)
- **Error handling**: Must test all catch blocks
- **Edge cases**: Boundary conditions and invalid inputs

### Arduino-Specific Standards

#### Memory Management
```cpp
// ✅ Efficient memory usage
const char PROGMEM pidFormulas[] = "formula_data";
char buffer[64]; // Sized for maximum expected data

// ❌ Memory waste
String dynamicString = "formula_data"; // Heap fragmentation risk
char oversizedBuffer[1024]; // Unnecessary memory usage
```

#### Pin Assignment Validation
```cpp
// ✅ Validate pin capabilities
bool validatePinForX27(int pin) {
  // Ensure pin supports PWM for smooth stepper control
  return (pin >= 2 && pin <= 53) && (pin != OBD_RX_PIN) && (pin != OBD_TX_PIN);
}

// ❌ Assume all pins work the same
bool validatePin(int pin) {
  return pin >= 0 && pin <= 53; // Missing capability check
}
```

### Security Standards

#### Input Validation
```javascript
// ✅ Validate all inputs
function validatePIDValue(pid, value) {
  if (typeof pid !== 'string' || !/^[0-9A-F]{4}$/.test(pid)) {
    throw new ValidationError('PID must be 4-character hex string');
  }
  if (!Number.isFinite(value) || value < 0 || value > 0xFFFFFFFF) {
    throw new ValidationError('PID value must be valid 32-bit unsigned integer');
  }
}

// ❌ Trust external input
function processPID(pid, value) {
  return pidDatabase[pid].formula(value); // Potential injection risk
}
```

#### File Path Validation
```javascript
// ✅ Sanitize file paths
const path = require('path');

function validateConfigPath(filePath) {
  const resolvedPath = path.resolve(filePath);
  const configDir = path.resolve('./configs');
  
  if (!resolvedPath.startsWith(configDir)) {
    throw new SecurityError('Config file must be within configs directory');
  }
  return resolvedPath;
}

// ❌ Accept arbitrary paths
function loadConfig(filePath) {
  return fs.readFile(filePath); // Directory traversal risk
}
```

## Quality Gates

### Pre-commit Requirements
```bash
# Must pass before committing
npm run lint:fix        # Auto-fix style issues
npm run test:unit       # Run unit tests
npm run format          # Format code consistently
```

### Pre-merge Requirements
```bash
# Must pass before merging to main
npm run lint            # No linting errors
npm run test:all        # All tests pass
npm run coverage:gate   # Meet coverage thresholds
npm run build          # Successful build
```

### Code Review Checklist

#### Functionality Review
- [ ] Code solves the stated problem correctly
- [ ] Edge cases are handled appropriately
- [ ] Error conditions are managed gracefully
- [ ] Performance impact is reasonable

#### Code Quality Review
- [ ] Follows established coding standards
- [ ] Functions are appropriately sized (<50 lines)
- [ ] Names are clear and descriptive
- [ ] Comments explain complex logic

#### Testing Review
- [ ] Unit tests cover new functionality
- [ ] Tests include error conditions
- [ ] Integration tests updated if needed
- [ ] E2E tests added for user-facing features

#### Security Review
- [ ] Input validation is present
- [ ] No hardcoded secrets or credentials
- [ ] File operations are properly restricted
- [ ] Error messages don't leak sensitive info

#### Hardware-Specific Review (Arduino changes)
- [ ] Memory usage is reasonable
- [ ] Pin assignments don't conflict
- [ ] Timing constraints are met
- [ ] Hardware compatibility verified

### Commit Message Standards

#### Format
```
type(scope): brief description

Longer description if needed explaining the why,
not just the what.

Fixes: #123
```

#### Types
- **feat**: New feature
- **fix**: Bug fix
- **docs**: Documentation changes
- **style**: Code formatting (no logic changes)
- **refactor**: Code restructuring (no functionality changes)
- **test**: Adding or updating tests
- **chore**: Maintenance tasks

#### Examples
```bash
# ✅ Good commit messages
feat(gui): add PID validation for gauge configuration
fix(arduino): resolve X27 stepper motor timing issue
refactor(renderer): extract gauge rendering logic to separate module
test(config): add comprehensive configuration validation tests

# ❌ Poor commit messages
more stuff
fix bug
update code
changes
```

## Tool Configuration

### ESLint Integration
```javascript
// .eslintrc.js - Already configured in project
// Run: npm run lint
// Fix: npm run lint:fix
```

### Prettier Integration
```javascript
// .prettierrc.js - Already configured
// Format: npm run format
// Check: npm run format:check
```

### Jest Testing
```javascript
// jest.config.js - Already configured
// Test: npm test
// Coverage: npm run test:coverage
```

### Husky Pre-commit Hooks
```bash
# Install: npx husky install
# Add pre-commit: npx husky add .husky/pre-commit "npm run precommit"
```

## Enforcement

### Automated Enforcement
- ESLint prevents commits with style violations
- Jest prevents merges with test failures
- Coverage gates prevent merges below thresholds
- Husky ensures pre-commit checks run

### Manual Enforcement
- Code review required for all PRs
- Technical lead approval for architectural changes
- Security review for external integrations
- Hardware expert review for Arduino changes

These standards ensure consistent, maintainable, and high-quality code across the GaugeForge project while supporting both the Arduino firmware and Electron GUI development workflows.