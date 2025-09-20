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
    '!dist/**',
    '!node_modules/**',
    '!test/**'
  ],
  coverageDirectory: 'coverage',
  coverageReporters: ['text', 'lcov', 'html', 'json-summary'],
  coverageThreshold: {
    global: {
      branches: 30,
      functions: 40,
      lines: 35,
      statements: 35
    },
    './modules/': {
      branches: 60,
      functions: 70,
      lines: 65,
      statements: 65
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