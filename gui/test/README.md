# GaugeForge GUI Testing

This directory contains comprehensive unit tests for the GaugeForge GUI application.

## Test Structure

- `main.test.js` - Tests for the main Electron process (main.js)
- `renderer.test.js` - Tests for the renderer process (script.js) 
- `config-validation.test.js` - Tests for configuration validation logic
- `setup.js` - Global test setup and mocks
- `__mocks__/` - Mock modules for testing

## Running Tests

```bash
# Run all tests
npm test

# Run tests in watch mode
npm run test:watch

# Run tests with coverage
npm run test:coverage

# Run tests for CI (no watch, with coverage)
npm run test:ci
```

## Coverage Goals

The test suite aims for:
- 70%+ line coverage
- 70%+ function coverage
- 70%+ branch coverage
- 70%+ statement coverage

## Mock Strategy

### Electron Mocking
- BrowserWindow creation and lifecycle
- IPC communication (ipcMain/ipcRenderer)
- File dialogs and menus
- Application lifecycle events

### DOM Mocking
- JSDOM for renderer tests
- Mock DOM elements and events
- Simulated user interactions

### File System Mocking
- Configuration file loading/saving
- Settings persistence
- YAML parsing and validation

## Test Categories

### Main Process Tests
- Window creation and configuration
- IPC handler registration
- File operations and error handling
- Application menu setup
- Settings management

### Renderer Tests
- UI component behavior
- Configuration form handling
- Navigation system
- RGB color controls
- Event listener setup
- DOM manipulation

### Configuration Validation
- YAML schema validation
- Gauge configuration validation
- Pin conflict detection
- OBD-II settings validation
- Color value validation
- Example configuration testing

## Best Practices

1. **Isolation** - Each test is independent and can run in any order
2. **Mocking** - External dependencies are mocked to ensure reliable tests
3. **Coverage** - Aim for comprehensive coverage of critical paths
4. **Error Handling** - Test both success and failure scenarios
5. **Real-world Data** - Use actual configuration examples for validation tests

## Continuous Integration

Tests are configured to run in CI environments with:
- No watch mode
- Coverage reporting
- Proper exit codes
- Timeout handling for async operations