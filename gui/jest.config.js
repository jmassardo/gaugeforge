module.exports = {
  // Test environment setup
  testEnvironment: 'node',
  setupFilesAfterEnv: ['<rootDir>/test/setup.js'],

  // Coverage configuration - now enabled with modular architecture
  collectCoverage: true,
  collectCoverageFrom: [
    'main.js',
    'modules/**/*.js',
    'calculated-pid-manager.js',
    'enhanced-obd-manager.js',
    'formula-engine.js',
    'renderer/**/*.js',
    '!renderer/index.html',
    '!main-original.js',
    '!main-refactored.js',
    '!main-clean.js',
    '!main-fixed.js', 
    '!**/test/**',
    '!**/coverage/**',
    '!**/dist/**',
    '!**/node_modules/**',
    '!**/examples/**'
  ],
  coverageDirectory: 'coverage',
  coverageReporters: ['text', 'lcov', 'html', 'json-summary'],
  // Phase 0: Immediate realistic thresholds (start from current state)
  coverageThreshold: {
    global: {
      branches: 0.5,
      functions: 1,
      lines: 0.5,
      statements: 0.5
    },
    // Only set thresholds for modules we actually test
    './modules/settings-manager.js': {
      branches: 90,
      functions: 90,
      lines: 90,
      statements: 90
    }
  },

  // Test file patterns
  testMatch: [
    '**/test/**/*.test.js',
    '**/test/**/*.spec.js'
  ],

  // Module paths and aliases
  moduleFileExtensions: ['js', 'json'],
  testPathIgnorePatterns: [
    '/node_modules/',
    '/dist/',
    '/coverage/'
  ],

  // Timeout for async tests
  testTimeout: 30000,

  // Mock Electron modules
  moduleNameMapper: {
    '^electron$': '<rootDir>/test/__mocks__/electron.js'
  },

  // Verbose output for detailed test results
  verbose: true
};