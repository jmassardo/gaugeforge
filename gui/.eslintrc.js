// ESLint configuration for GaugeForge GUI
// Basic configuration focusing on core code quality

module.exports = {
  env: {
    browser: true,
    es2021: true,
    node: true,
    jest: true
  },
  extends: [
    'eslint:recommended'
  ],
  parserOptions: {
    ecmaVersion: 'latest',
    sourceType: 'module'
  },
  rules: {
    // Code Quality Rules
    'no-unused-vars': ['error', { 
      argsIgnorePattern: '^_',
      varsIgnorePattern: '^_'
    }],
    'no-console': 'off', // Allow console logs for Electron app
    'no-debugger': 'warn',
    'no-alert': 'warn',
    'no-eval': 'error',
    'no-implied-eval': 'error',
    'no-new-func': 'error',
    
    // Style Rules
    'indent': ['error', 2],
    'quotes': ['error', 'single', { avoidEscape: true }],
    'semi': ['error', 'always'],
    'comma-dangle': ['error', 'never'],
    'object-curly-spacing': ['error', 'always'],
    'array-bracket-spacing': ['error', 'never'],
    'space-before-function-paren': ['error', {
      anonymous: 'never',
      named: 'never',
      asyncArrow: 'always'
    }],
    
    // Best Practices
    'eqeqeq': ['error', 'always'],
    'curly': ['error', 'all'],
    'prefer-const': 'error',
    'no-var': 'error',
    'prefer-arrow-callback': 'warn',
    'arrow-spacing': 'error'
  },
  overrides: [
    {
      // Main process files
      files: ['main.js', 'preload.js'],
      env: {
        browser: false,
        node: true
      },
      rules: {
        'no-console': 'off' // Allow logging in main process
      }
    },
    {
      // Renderer process files
      files: ['renderer/**/*.js'],
      env: {
        browser: true,
        node: false
      },
      globals: {
        'gaugeForgeAPI': 'readonly',
        'nodeUtils': 'readonly',
        'devTools': 'readonly'
      }
    },
    {
      // Test files
      files: ['test/**/*.js', '**/*.test.js', '**/*.spec.js'],
      env: {
        jest: true,
        node: true
      },
      rules: {
        'no-unused-expressions': 'off',
        'jest/expect-expect': 'off' // Allow tests without explicit expects
      }
    },
    {
      // Configuration files
      files: ['jest.config.js', '.eslintrc.js', 'prettier.config.js'],
      env: {
        node: true
      }
    }
  ],
  ignorePatterns: [
    'node_modules/',
    'dist/',
    'coverage/',
    'build/',
    '*.min.js'
  ]
};