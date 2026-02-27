// Enhanced ESLint Configuration for GaugeForge
// This configuration provides comprehensive code quality checking
// including complexity analysis, security rules, and best practices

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
    // === CODE QUALITY RULES ===
    
    // Variables and declarations
    'no-unused-vars': ['error', { 
      argsIgnorePattern: '^_',
      varsIgnorePattern: '^_',
      caughtErrorsIgnorePattern: '^_'
    }],
    'no-var': 'error',
    'prefer-const': 'error',
    'no-undef': 'error',
    'no-redeclare': 'error',
    
    // Functions
    'prefer-arrow-callback': 'warn',
    'arrow-spacing': 'error',
    'no-useless-return': 'warn',
    'consistent-return': 'warn',
    
    // === FORMATTING RULES ===
    'indent': ['error', 2, { 
      SwitchCase: 1,
      VariableDeclarator: 'first',
      FunctionDeclaration: { parameters: 'first' },
      FunctionExpression: { parameters: 'first' },
      CallExpression: { arguments: 'first' }
    }],
    'quotes': ['error', 'single', { 
      avoidEscape: true,
      allowTemplateLiterals: true 
    }],
    'semi': ['error', 'always'],
    'comma-dangle': ['error', 'never'],
    'comma-spacing': ['error', { before: false, after: true }],
    'object-curly-spacing': ['error', 'always'],
    'array-bracket-spacing': ['error', 'never'],
    'space-before-function-paren': ['error', {
      anonymous: 'never',
      named: 'never',
      asyncArrow: 'always'
    }],
    'space-in-parens': ['error', 'never'],
    'space-before-blocks': 'error',
    'keyword-spacing': 'error',
    'space-infix-ops': 'error',
    
    // Line length and breaks
    'max-len': ['warn', { 
      code: 100, 
      tabWidth: 2,
      ignoreUrls: true,
      ignoreStrings: true,
      ignoreTemplateLiterals: true,
      ignoreRegExpLiterals: true
    }],
    'max-lines': ['warn', { 
      max: 500, 
      skipBlankLines: true, 
      skipComments: true 
    }],
    'max-lines-per-function': ['warn', { 
      max: 50, 
      skipBlankLines: true, 
      skipComments: true 
    }],
    
    // === COMPLEXITY RULES ===
    'complexity': ['warn', 10],
    'max-depth': ['warn', 4],
    'max-nested-callbacks': ['warn', 4],
    'max-params': ['warn', 5],
    'max-statements': ['warn', 20],
    'max-statements-per-line': ['error', { max: 1 }],
    
    // === BEST PRACTICES ===
    'eqeqeq': ['error', 'always'],
    'curly': ['error', 'all'],
    'no-eval': 'error',
    'no-implied-eval': 'error',
    'no-new-func': 'error',
    'no-console': 'off', // Allow in Electron apps
    'no-debugger': 'warn',
    'no-alert': 'warn',
    'no-throw-literal': 'error',
    'prefer-promise-reject-errors': 'error',
    
    // Object and array practices
    'dot-notation': 'warn',
    'no-duplicate-keys': 'error',
    'no-sparse-arrays': 'error',
    'array-callback-return': 'error',
    
    // === SECURITY RULES ===
    'no-script-url': 'error',
    'no-new-wrappers': 'error',
    'no-caller': 'error',
    'no-extend-native': 'error',
    'no-proto': 'error',
    
    // === ASYNC/AWAIT RULES ===
    'require-await': 'warn',
    'no-async-promise-executor': 'error',
    'no-await-in-loop': 'warn',
    'prefer-promise-all': 'warn',
    
    // === ES6+ RULES ===
    'arrow-parens': ['error', 'avoid'],
    'object-shorthand': ['warn', 'always'],
    'prefer-template': 'warn',
    'prefer-spread': 'warn',
    'prefer-rest-params': 'warn',
    'prefer-destructuring': ['warn', {
      array: false, // Allow array[0] syntax
      object: true
    }]
  },
  
  overrides: [
    {
      // Main process files (Node.js environment)
      files: ['main.js', 'preload.js', 'modules/**/*.js', 'api/**/*.js'],
      env: {
        browser: false,
        node: true
      },
      rules: {
        'no-console': 'off', // Allow logging in main process
        'prefer-global/process': 'error',
        'prefer-global/buffer': 'error'
      }
    },
    {
      // Renderer process files (Browser environment)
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
        'no-restricted-globals': ['error', 'event', 'fdescribe', 'fit']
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
        // Relax some rules for tests
        'no-unused-expressions': 'off',
        'max-lines-per-function': 'off', // Tests can be longer
        'max-nested-callbacks': ['warn', 6], // Nested describes are OK
        'prefer-arrow-callback': 'off', // Function expressions in tests are OK
        
        // Test-specific rules
        'no-empty-function': ['error', { allow: ['arrowFunctions'] }]
      }
    },
    {
      // Configuration files
      files: ['*.config.js', '*.config.mjs', '.eslintrc.js', 'jest.config.js'],
      env: {
        node: true
      },
      rules: {
        'no-console': 'off'
      }
    },
    {
      // Scripts and build files
      files: ['scripts/**/*.js', 'build/**/*.js'],
      env: {
        node: true
      },
      rules: {
        'no-console': 'off',
        'no-process-exit': 'off'
      }
    }
  ],
  
  // Global ignore patterns
  ignorePatterns: [
    'node_modules/',
    'dist/',
    'build/',
    'coverage/',
    '*.min.js',
    '*.bundle.js'
  ],
  
  // Custom settings for specific tools
  settings: {
    'import/resolver': {
      node: {
        extensions: ['.js', '.json']
      }
    }
  }
};