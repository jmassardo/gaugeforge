// Enhanced Prettier Configuration for GaugeForge
// Provides comprehensive code formatting with project-specific overrides

module.exports = {
  // === BASIC FORMATTING ===
  printWidth: 100,              // Match ESLint max-len rule
  tabWidth: 2,                  // 2-space indentation
  useTabs: false,               // Use spaces, not tabs
  semi: true,                   // Always use semicolons
  singleQuote: true,            // Single quotes for consistency
  quoteProps: 'as-needed',      // Only quote props when necessary
  
  // === OBJECT/ARRAY FORMATTING ===
  trailingComma: 'none',        // No trailing commas (consistent with ESLint)
  bracketSpacing: true,         // { spacing } in objects
  bracketSameLine: false,       // Put > on new line in HTML/JSX
  
  // === FUNCTION FORMATTING ===
  arrowParens: 'avoid',         // x => x instead of (x) => x
  
  // === LINE ENDINGS ===
  endOfLine: 'lf',              // Unix-style line endings
  
  // === PARSER OPTIONS ===
  requirePragma: false,         // Don't require @prettier pragma
  insertPragma: false,          // Don't insert @prettier pragma
  
  // === FILE-SPECIFIC OVERRIDES ===
  overrides: [
    {
      // JSON files
      files: ['*.json', '.eslintrc', '.babelrc'],
      options: {
        printWidth: 80,
        singleQuote: false,       // Use double quotes in JSON
        trailingComma: 'none'     // JSON doesn't allow trailing commas
      }
    },
    {
      // Package.json gets special treatment
      files: ['package.json'],
      options: {
        printWidth: 120,          // Allow longer lines for dependencies
        singleQuote: false,
        tabWidth: 2
      }
    },
    {
      // Markdown files
      files: ['*.md', '*.markdown'],
      options: {
        printWidth: 80,           // Shorter lines for readability
        proseWrap: 'always',      // Wrap prose
        singleQuote: false,       // Use double quotes in markdown
        trailingComma: 'none'
      }
    },
    {
      // YAML files
      files: ['*.yml', '*.yaml'],
      options: {
        printWidth: 100,
        singleQuote: false,       // YAML prefers double quotes
        tabWidth: 2,
        bracketSpacing: true
      }
    },
    {
      // Configuration files
      files: [
        '*.config.js',
        '*.config.mjs',
        '.eslintrc.js',
        'jest.config.js',
        'webpack.config.js'
      ],
      options: {
        printWidth: 120,          // Config files can be longer
        singleQuote: true,
        trailingComma: 'none'
      }
    },
    {
      // Test files
      files: ['*.test.js', '*.spec.js', 'test/**/*.js'],
      options: {
        printWidth: 120,          // Test descriptions can be longer
        singleQuote: true,
        arrowParens: 'avoid'
      }
    },
    {
      // HTML files
      files: ['*.html', '*.htm'],
      options: {
        printWidth: 100,
        singleQuote: false,       // HTML uses double quotes
        bracketSameLine: false,
        htmlWhitespaceSensitivity: 'css'
      }
    },
    {
      // CSS/SCSS files
      files: ['*.css', '*.scss', '*.sass'],
      options: {
        printWidth: 100,
        singleQuote: false,       // CSS uses double quotes
        tabWidth: 2
      }
    },
    {
      // Arduino files (treat as C++)
      files: ['*.ino', '*.cpp', '*.h'],
      options: {
        printWidth: 100,
        tabWidth: 2,
        useTabs: false,
        singleQuote: false,       // C++ uses double quotes
        semi: true,
        bracketSpacing: false,    // No spaces in C++ arrays
        arrowParens: 'always'     // Not applicable to C++ but keep consistent
      }
    },
    {
      // Documentation files  
      files: ['README.md', 'CHANGELOG.md', 'CONTRIBUTING.md', 'docs/**/*.md'],
      options: {
        printWidth: 80,
        proseWrap: 'always',
        singleQuote: false,
        tabWidth: 2
      }
    },
    {
      // Script files
      files: ['scripts/**/*.js', 'build/**/*.js'],
      options: {
        printWidth: 120,          // Build scripts can be longer
        singleQuote: true,
        trailingComma: 'none'
      }
    }
  ],
  
  // === PLUGIN-SPECIFIC SETTINGS ===
  plugins: [
    // Add plugins here as needed
  ]
};