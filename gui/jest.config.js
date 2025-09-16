module.exports = {
  // Test environment setup
  testEnvironment: 'node',
  setupFilesAfterEnv: ['<rootDir>/test/setup.js'],

  // Coverage configuration (disabled for now since main.js and script.js are not modularized)
  collectCoverage: false,
  collectCoverageFrom: [
    'main.js',
    'renderer/**/*.js',
    '!renderer/index.html',
    '!dist/**',
    '!node_modules/**',
    '!test/**'
  ],
  coverageDirectory: 'coverage',
  coverageReporters: ['text', 'lcov', 'html'],
  coverageThreshold: {
    global: {
      branches: 10,
      functions: 10,
      lines: 10,
      statements: 10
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