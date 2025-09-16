/**
 * GaugeForge Calculated/Virtual PID Architecture
 * Phase 2.1 - Advanced PID System with Formula Engine
 * 
 * This file defines the architecture for calculated PIDs that can derive new values
 * from raw OBD data using mathematical formulas and multi-PID combinations.
 */

// ============================================================================
// CALCULATED PID TYPES & CATEGORIES
// ============================================================================

/**
 * Types of calculated PIDs supported by the system
 */
const CALCULATED_PID_TYPES = {
  // Unit conversions - single input, formula transformation
  UNIT_CONVERSION: {
    name: 'Unit Conversion',
    description: 'Convert units of existing PIDs (e.g., °C to °F, kPa to PSI)',
    inputCount: 1,
    complexity: 'simple',
    examples: ['Temperature °C to °F', 'Pressure kPa to PSI', 'Speed km/h to mph']
  },
  
  // Mathematical operations - combine multiple PIDs
  MULTI_PID_CALCULATION: {
    name: 'Multi-PID Calculation',
    description: 'Combine multiple PIDs with mathematical operations',
    inputCount: 'multiple',
    complexity: 'medium',
    examples: ['Fuel Economy from MAF + Speed', 'Power from Torque + RPM', 'Boost Pressure']
  },
  
  // Statistical operations - aggregate data over time
  STATISTICAL: {
    name: 'Statistical Calculation', 
    description: 'Statistical operations over time or datasets',
    inputCount: 'multiple',
    complexity: 'advanced',
    examples: ['Average RPM', 'Peak Boost Pressure', 'Fuel Consumption Rate']
  },
  
  // Conditional logic - based on conditions
  CONDITIONAL: {
    name: 'Conditional Calculation',
    description: 'Calculate values based on conditions and logic',
    inputCount: 'multiple',
    complexity: 'advanced',
    examples: ['Turbo Active (if MAP > Atmospheric)', 'City vs Highway Mode']
  }
};

// ============================================================================
// MATHEMATICAL OPERATIONS & FUNCTIONS
// ============================================================================

/**
 * Available mathematical operations for formula engine
 */
const MATH_OPERATIONS = {
  // Basic arithmetic
  ADD: { symbol: '+', precedence: 1, associativity: 'left', operands: 2 },
  SUBTRACT: { symbol: '-', precedence: 1, associativity: 'left', operands: 2 },
  MULTIPLY: { symbol: '*', precedence: 2, associativity: 'left', operands: 2 },
  DIVIDE: { symbol: '/', precedence: 2, associativity: 'left', operands: 2 },
  MODULO: { symbol: '%', precedence: 2, associativity: 'left', operands: 2 },
  POWER: { symbol: '**', precedence: 3, associativity: 'right', operands: 2 },
  
  // Unary operations
  NEGATE: { symbol: '-', precedence: 4, associativity: 'right', operands: 1 },
  
  // Comparison operations
  EQUAL: { symbol: '==', precedence: 0, associativity: 'left', operands: 2 },
  NOT_EQUAL: { symbol: '!=', precedence: 0, associativity: 'left', operands: 2 },
  GREATER: { symbol: '>', precedence: 0, associativity: 'left', operands: 2 },
  GREATER_EQUAL: { symbol: '>=', precedence: 0, associativity: 'left', operands: 2 },
  LESS: { symbol: '<', precedence: 0, associativity: 'left', operands: 2 },
  LESS_EQUAL: { symbol: '<=', precedence: 0, associativity: 'left', operands: 2 },
  
  // Logical operations
  AND: { symbol: '&&', precedence: -1, associativity: 'left', operands: 2 },
  OR: { symbol: '||', precedence: -2, associativity: 'left', operands: 2 },
  NOT: { symbol: '!', precedence: 4, associativity: 'right', operands: 1 }
};

/**
 * Built-in mathematical functions
 */
const MATH_FUNCTIONS = {
  // Basic math functions
  ABS: { name: 'abs', params: 1, description: 'Absolute value' },
  ROUND: { name: 'round', params: 1, description: 'Round to nearest integer' },
  FLOOR: { name: 'floor', params: 1, description: 'Round down to integer' },
  CEIL: { name: 'ceil', params: 1, description: 'Round up to integer' },
  
  // Advanced math functions
  SQRT: { name: 'sqrt', params: 1, description: 'Square root' },
  POW: { name: 'pow', params: 2, description: 'Power function (base, exponent)' },
  LOG: { name: 'log', params: 1, description: 'Natural logarithm' },
  LOG10: { name: 'log10', params: 1, description: 'Base-10 logarithm' },
  
  // Trigonometric functions
  SIN: { name: 'sin', params: 1, description: 'Sine (radians)' },
  COS: { name: 'cos', params: 1, description: 'Cosine (radians)' },
  TAN: { name: 'tan', params: 1, description: 'Tangent (radians)' },
  
  // Statistical functions
  MIN: { name: 'min', params: -1, description: 'Minimum of values' },
  MAX: { name: 'max', params: -1, description: 'Maximum of values' },
  AVG: { name: 'avg', params: -1, description: 'Average of values' },
  
  // Conditional function
  IF: { name: 'if', params: 3, description: 'Conditional: if(condition, true_value, false_value)' }
};

// ============================================================================
// COMMON CALCULATION FORMULAS
// ============================================================================

/**
 * Pre-defined formula library for common automotive calculations
 */
const COMMON_FORMULAS = {
  // Temperature conversions
  CELSIUS_TO_FAHRENHEIT: {
    id: 'temp_c_to_f',
    name: 'Celsius to Fahrenheit',
    category: 'temperature',
    description: 'Convert temperature from Celsius to Fahrenheit',
    formula: '(${celsius} * 9/5) + 32',
    inputs: [
      { name: 'celsius', description: 'Temperature in Celsius', unit: '°C' }
    ],
    output: { unit: '°F', minValue: -40, maxValue: 300 },
    example: { celsius: 25, result: 77 }
  },
  
  FAHRENHEIT_TO_CELSIUS: {
    id: 'temp_f_to_c',
    name: 'Fahrenheit to Celsius',
    category: 'temperature', 
    description: 'Convert temperature from Fahrenheit to Celsius',
    formula: '(${fahrenheit} - 32) * 5/9',
    inputs: [
      { name: 'fahrenheit', description: 'Temperature in Fahrenheit', unit: '°F' }
    ],
    output: { unit: '°C', minValue: -40, maxValue: 150 },
    example: { fahrenheit: 77, result: 25 }
  },
  
  // Pressure conversions
  KPA_TO_PSI: {
    id: 'pressure_kpa_to_psi',
    name: 'kPa to PSI',
    category: 'pressure',
    description: 'Convert pressure from kilopascals to pounds per square inch',
    formula: '${kpa} * 0.145038',
    inputs: [
      { name: 'kpa', description: 'Pressure in kilopascals', unit: 'kPa' }
    ],
    output: { unit: 'PSI', minValue: 0, maxValue: 100 },
    example: { kpa: 100, result: 14.5 }
  },
  
  PSI_TO_KPA: {
    id: 'pressure_psi_to_kpa',
    name: 'PSI to kPa',
    category: 'pressure',
    description: 'Convert pressure from pounds per square inch to kilopascals',
    formula: '${psi} * 6.89476',
    inputs: [
      { name: 'psi', description: 'Pressure in PSI', unit: 'PSI' }
    ],
    output: { unit: 'kPa', minValue: 0, maxValue: 700 },
    example: { psi: 14.5, result: 100 }
  },
  
  // Speed conversions
  KMH_TO_MPH: {
    id: 'speed_kmh_to_mph',
    name: 'km/h to mph',
    category: 'speed',
    description: 'Convert speed from kilometers per hour to miles per hour',
    formula: '${kmh} * 0.621371',
    inputs: [
      { name: 'kmh', description: 'Speed in km/h', unit: 'km/h' }
    ],
    output: { unit: 'mph', minValue: 0, maxValue: 200 },
    example: { kmh: 100, result: 62.1 }
  },
  
  MPH_TO_KMH: {
    id: 'speed_mph_to_kmh',
    name: 'mph to km/h',
    category: 'speed',
    description: 'Convert speed from miles per hour to kilometers per hour',
    formula: '${mph} * 1.60934',
    inputs: [
      { name: 'mph', description: 'Speed in mph', unit: 'mph' }
    ],
    output: { unit: 'km/h', minValue: 0, maxValue: 300 },
    example: { mph: 62.1, result: 100 }
  },
  
  // Advanced automotive calculations
  BOOST_PRESSURE: {
    id: 'boost_pressure',
    name: 'Boost Pressure',
    category: 'forced_induction',
    description: 'Calculate turbo/supercharger boost pressure (MAP - Atmospheric)',
    formula: '${map} - ${atmospheric}',
    inputs: [
      { name: 'map', description: 'Manifold Absolute Pressure', unit: 'kPa', pid: '010B' },
      { name: 'atmospheric', description: 'Atmospheric Pressure', unit: 'kPa', value: 101.325 }
    ],
    output: { unit: 'kPa', minValue: 0, maxValue: 200 },
    example: { map: 150, atmospheric: 101.325, result: 48.675 }
  },
  
  BOOST_PRESSURE_PSI: {
    id: 'boost_pressure_psi',
    name: 'Boost Pressure (PSI)',
    category: 'forced_induction',
    description: 'Calculate boost pressure in PSI',
    formula: '(${map} - ${atmospheric}) * 0.145038',
    inputs: [
      { name: 'map', description: 'Manifold Absolute Pressure', unit: 'kPa', pid: '010B' },
      { name: 'atmospheric', description: 'Atmospheric Pressure', unit: 'kPa', value: 101.325 }
    ],
    output: { unit: 'PSI', minValue: 0, maxValue: 30 },
    example: { map: 150, atmospheric: 101.325, result: 7.06 }
  },
  
  FUEL_ECONOMY_MPG: {
    id: 'fuel_economy_mpg',
    name: 'Fuel Economy (MPG)',
    category: 'fuel_efficiency',
    description: 'Calculate fuel economy from MAF and vehicle speed',
    formula: '${speed} * 0.621371 / ${maf}',
    inputs: [
      { name: 'speed', description: 'Vehicle Speed', unit: 'km/h', pid: '010D' },
      { name: 'maf', description: 'Mass Air Flow', unit: 'g/s', pid: '0110' }
    ],
    output: { unit: 'MPG', minValue: 0, maxValue: 50 },
    example: { speed: 60, maf: 5.0, result: 25.8 },
    notes: 'Simplified calculation for testing'
  },

  FUEL_ECONOMY_KML: {
    id: 'fuel_economy_kml',
    name: 'Fuel Economy (km/L)',
    category: 'fuel_efficiency', 
    description: 'Calculate fuel economy in kilometers per liter',
    formula: '${speed} / ${maf}',
    inputs: [
      { name: 'speed', description: 'Vehicle Speed', unit: 'km/h', pid: '010D' },
      { name: 'maf', description: 'Mass Air Flow', unit: 'g/s', pid: '0110' }
    ],
    output: { unit: 'km/L', minValue: 0, maxValue: 20 },
    example: { speed: 60, maf: 5.0, result: 9.7 }
  },
  
  ENGINE_POWER_HP: {
    id: 'engine_power_hp',
    name: 'Engine Power (HP)',
    category: 'performance',
    description: 'Estimate engine power from RPM and load',
    formula: '(${rpm} * ${load}) / 5252',
    inputs: [
      { name: 'rpm', description: 'Engine RPM', unit: 'RPM', pid: '010C' },
      { name: 'load', description: 'Engine Load', unit: '%', pid: '0104' }
    ],
    output: { unit: 'HP', minValue: 0, maxValue: 500 },
    example: { rpm: 3000, load: 50, result: 28.5 },
    notes: 'Rough estimate - actual calculation requires torque data'
  },
  
  AIR_FUEL_RATIO: {
    id: 'air_fuel_ratio',
    name: 'Air/Fuel Ratio',
    category: 'fuel_mixture',
    description: 'Calculate air/fuel ratio from MAF and fuel consumption',
    formula: '${maf} / ${fuel_flow}',
    inputs: [
      { name: 'maf', description: 'Mass Air Flow', unit: 'g/s', pid: '0110' },
      { name: 'fuel_flow', description: 'Fuel Flow Rate', unit: 'g/s', calculated: true }
    ],
    output: { unit: 'AFR', minValue: 10, maxValue: 20 },
    example: { maf: 5.0, fuel_flow: 0.34, result: 14.7 }
  }
};

// ============================================================================
// FORMULA ENGINE CONFIGURATION
// ============================================================================

/**
 * Configuration for the formula engine parser and evaluator
 */
const FORMULA_ENGINE_CONFIG = {
  // Expression parsing configuration
  parser: {
    maxExpressionLength: 1000,
    maxVariables: 20,
    maxFunctionCalls: 50,
    allowedCharacters: /^[a-zA-Z0-9_+\-*/(){}[\].,<>=!&|\s$]+$/,
    variablePattern: /\$\{([a-zA-Z_][a-zA-Z0-9_]*)\}/g
  },
  
  // Evaluation configuration
  evaluator: {
    maxExecutionTime: 100, // milliseconds
    maxRecursionDepth: 10,
    enableSafeMode: true, // Prevent infinite loops and dangerous operations
    cacheResults: true,
    cacheTTL: 1000 // Cache results for 1 second
  },
  
  // Validation configuration
  validator: {
    checkDivisionByZero: true,
    checkDomainErrors: true, // sqrt of negative, log of zero, etc.
    checkRangeOverflow: true,
    maxResultValue: 1e10,
    minResultValue: -1e10
  },
  
  // Error handling
  errorHandling: {
    throwOnError: false, // Return error objects instead of throwing
    logErrors: true,
    defaultErrorValue: null,
    retryOnTransientErrors: true,
    maxRetries: 2
  }
};

// ============================================================================
// CALCULATED PID STORAGE STRUCTURE
// ============================================================================

/**
 * Structure for storing calculated PID definitions
 */
const CALCULATED_PID_SCHEMA = {
  // Unique identifier
  id: 'string', // e.g., 'calc_boost_pressure_psi'
  
  // Basic information
  name: 'string', // Display name
  description: 'string', // User-friendly description
  category: 'string', // Category for organization
  type: 'string', // CALCULATED_PID_TYPES key
  
  // Formula definition
  formula: 'string', // Mathematical expression with ${variable} placeholders
  inputs: [
    {
      name: 'string', // Variable name used in formula
      description: 'string',
      unit: 'string',
      pid: 'string?', // OBD PID code (if from OBD)
      calculatedPid: 'string?', // Another calculated PID (if derived)
      constantValue: 'number?', // Fixed value (if constant)
      defaultValue: 'number?' // Default if unavailable
    }
  ],
  
  // Output specification
  output: {
    unit: 'string',
    minValue: 'number',
    maxValue: 'number',
    precision: 'number', // Decimal places
    updateRate: 'string' // fast/medium/slow
  },
  
  // Metadata
  metadata: {
    author: 'string',
    version: 'string',
    created: 'timestamp',
    modified: 'timestamp',
    tags: ['string'],
    examples: [
      {
        inputs: 'object', // Example input values
        expectedOutput: 'number'
      }
    ]
  },
  
  // Validation rules
  validation: {
    enabled: 'boolean',
    rules: [
      {
        type: 'range' | 'domain' | 'custom',
        condition: 'string',
        message: 'string'
      }
    ]
  }
};

// ============================================================================
// INTEGRATION POINTS
// ============================================================================

/**
 * Integration points with existing GaugeForge systems
 */
const INTEGRATION_POINTS = {
  // PID Database Integration
  pidDatabase: {
    storageLocation: '../calculated-pids.yaml', // Separate file for calculated PIDs
    mergeWithStandardPids: true,
    namespacePrefix: 'calc_', // Prefix to distinguish calculated PIDs
    backupOnChange: true
  },
  
  // GUI Integration
  gui: {
    pidSelector: {
      showCalculatedPids: true,
      categorizeByType: true,
      showFormula: true,
      enablePreview: true
    },
    formulaBuilder: {
      dragDropSupport: true,
      syntaxHighlighting: true,
      autoComplete: true,
      realTimeValidation: true
    }
  },
  
  // Live Data Integration
  liveData: {
    evaluationOrder: 'dependency_first', // Evaluate dependencies first
    cacheStrategy: 'smart', // Cache based on input change frequency
    errorRecovery: 'fallback_to_default',
    performanceMonitoring: true
  },
  
  // OBD Communication Integration
  obdIntegration: {
    dependencyResolution: 'automatic', // Auto-resolve PID dependencies
    batchOptimization: true, // Batch related PID requests
    errorPropagation: 'partial', // Don't fail all calculations on one error
    priorityHandling: 'user_defined'
  }
};

// Export all constants and configurations
module.exports = {
  CALCULATED_PID_TYPES,
  MATH_OPERATIONS,
  MATH_FUNCTIONS,
  COMMON_FORMULAS,
  FORMULA_ENGINE_CONFIG,
  CALCULATED_PID_SCHEMA,
  INTEGRATION_POINTS
};