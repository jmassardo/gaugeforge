// ESLint configuration for GaugeForge GUI
// Provides code quality and consistency checking

module.exports = {
  env: {
    browser: true,
    es2021: true,
    node: true,
    jest: true
  },
  extends: [
    'eslint:recommended',
    'plugin:node/recommended',
    'plugin:jest/recommended'
  ],
  plugins: [
    'node',
    'jest'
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
    'comma-trailing': ['error', 'never'],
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
    'arrow-spacing': 'error',
    
    // Node.js specific rules
    'node/no-unpublished-require': 'off', // Allow dev dependencies
    'node/no-missing-require': 'off', // Handled by module bundler
    'node/no-unsupported-features/es-syntax': 'off', // Allow modern JS
    
    // Electron specific adjustments
    'node/no-deprecated-api': 'warn',
    'node/prefer-global/process': 'error',
    'node/prefer-global/buffer': 'error',
    
    // Jest specific rules
    'jest/no-disabled-tests': 'warn',
    'jest/no-focused-tests': 'error',
    'jest/no-identical-title': 'error',
    'jest/prefer-to-have-length': 'warn',
    'jest/valid-expect': 'error'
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
      },
      rules: {
        'node/no-unsupported-features/node-builtins': 'off'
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