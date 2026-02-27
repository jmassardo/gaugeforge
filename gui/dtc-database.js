/**
 * GaugeForge DTC Database
 * Task ID: 5c.4.1 - Implement DTC Scanning System
 * 
 * Comprehensive database of diagnostic trouble codes with descriptions,
 * causes, symptoms, and repair recommendations.
 */

/**
 * DTC Categories
 */
const DTC_CATEGORIES = {
  IGNITION_SYSTEM: 'ignition_system',
  FUEL_AIR: 'fuel_air', 
  EMISSIONS: 'emissions',
  TRANSMISSION: 'transmission',
  ENGINE_CONTROLS: 'engine_controls',
  ELECTRICAL: 'electrical',
  CHASSIS: 'chassis',
  BODY: 'body',
  NETWORK: 'network',
  MANUFACTURER_SPECIFIC: 'manufacturer_specific'
};

/**
 * DTC Severity Levels
 */
const DTC_SEVERITY = {
  LOW: 'low',           // Minor issue, vehicle drivable
  MODERATE: 'moderate', // Noticeable issue, should be addressed
  HIGH: 'high',         // Significant issue, affects performance
  CRITICAL: 'critical'  // Severe issue, may cause damage or safety risk
};

/**
 * Comprehensive DTC Code Database
 */
const DTC_DATABASE = {
  // ========================================================================
  // POWERTRAIN CODES (P0xxx) - Generic OBD-II Codes
  // ========================================================================
  
  // Fuel and Air Metering Codes (P0100-P0199)
  'P0100': {
    description: 'Mass or Volume Air Flow Circuit Malfunction',
    category: DTC_CATEGORIES.FUEL_AIR,
    severity: DTC_SEVERITY.MODERATE,
    causes: [
      'Faulty MAF sensor',
      'Dirty or contaminated MAF sensor',
      'Air leak after MAF sensor',
      'Faulty wiring or connections'
    ],
    symptoms: [
      'Poor acceleration',
      'Rough idle',
      'Black smoke from exhaust',
      'Poor fuel economy'
    ],
    repairs: [
      'Clean MAF sensor',
      'Replace MAF sensor if cleaning fails',
      'Check for air leaks',
      'Inspect wiring and connections'
    ]
  },
  
  'P0101': {
    description: 'Mass or Volume Air Flow Circuit Range/Performance Problem',
    category: DTC_CATEGORIES.FUEL_AIR,
    severity: DTC_SEVERITY.MODERATE,
    causes: [
      'Dirty MAF sensor',
      'MAF sensor out of calibration',
      'Air leaks in intake system',
      'Restricted air filter'
    ],
    symptoms: [
      'Hesitation during acceleration', 
      'Poor fuel economy',
      'Rough idle',
      'Engine stalling'
    ],
    repairs: [
      'Clean MAF sensor with MAF cleaner',
      'Replace air filter',
      'Check for vacuum leaks',
      'Replace MAF sensor if necessary'
    ]
  },
  
  'P0102': {
    description: 'Mass or Volume Air Flow Circuit Low Input',
    category: DTC_CATEGORIES.FUEL_AIR,
    severity: DTC_SEVERITY.MODERATE,
    causes: [
      'Faulty MAF sensor',
      'Open or short in MAF circuit',
      'Poor electrical connection',
      'ECM malfunction'
    ],
    symptoms: [
      'Engine runs rich',
      'Black smoke from exhaust',
      'Poor fuel economy',
      'Rough idle'
    ],
    repairs: [
      'Test MAF sensor voltage',
      'Check wiring continuity',
      'Replace MAF sensor',
      'Check ECM grounds'
    ]
  },
  
  'P0103': {
    description: 'Mass or Volume Air Flow Circuit High Input',
    category: DTC_CATEGORIES.FUEL_AIR,
    severity: DTC_SEVERITY.MODERATE,
    causes: [
      'Faulty MAF sensor',
      'Short to power in MAF circuit',
      'Large vacuum leak',
      'Faulty PCM'
    ],
    symptoms: [
      'Engine runs lean',
      'Poor acceleration',
      'Engine hesitation',
      'Possible engine damage if severe'
    ],
    repairs: [
      'Test MAF sensor signal',
      'Check for vacuum leaks',
      'Inspect wiring for shorts',
      'Replace MAF sensor if faulty'
    ]
  },
  
  'P0171': {
    description: 'System Too Lean (Bank 1)',
    category: DTC_CATEGORIES.FUEL_AIR,
    severity: DTC_SEVERITY.HIGH,
    causes: [
      'Vacuum leak',
      'Faulty MAF sensor',
      'Clogged fuel injectors',
      'Weak fuel pump',
      'Faulty oxygen sensor'
    ],
    symptoms: [
      'Poor fuel economy',
      'Lack of power',
      'Rough idle',
      'Engine hesitation'
    ],
    repairs: [
      'Check for vacuum leaks',
      'Test fuel pressure',
      'Clean fuel injectors',
      'Replace oxygen sensors',
      'Test MAF sensor'
    ]
  },
  
  'P0172': {
    description: 'System Too Rich (Bank 1)',
    category: DTC_CATEGORIES.FUEL_AIR,
    severity: DTC_SEVERITY.HIGH,
    causes: [
      'Faulty oxygen sensor',
      'Leaking fuel injectors',
      'Excessive fuel pressure',
      'Faulty MAF sensor',
      'Dirty air filter'
    ],
    symptoms: [
      'Black smoke from exhaust',
      'Poor fuel economy',
      'Rough idle',
      'Strong fuel odor'
    ],
    repairs: [
      'Replace oxygen sensors',
      'Test fuel injectors',
      'Check fuel pressure',
      'Replace air filter',
      'Clean MAF sensor'
    ]
  },
  
  // Ignition System Codes (P0300-P0399)
  'P0300': {
    description: 'Random/Multiple Cylinder Misfire Detected',
    category: DTC_CATEGORIES.IGNITION_SYSTEM,
    severity: DTC_SEVERITY.HIGH,
    causes: [
      'Worn spark plugs',
      'Faulty ignition coils',
      'Fuel delivery issues',
      'Engine mechanical problems',
      'Vacuum leaks'
    ],
    symptoms: [
      'Engine runs rough',
      'Loss of power',
      'Poor fuel economy',
      'Engine vibration'
    ],
    repairs: [
      'Replace spark plugs',
      'Test ignition coils',
      'Check fuel pressure',
      'Perform compression test',
      'Check for vacuum leaks'
    ]
  },
  
  'P0301': {
    description: 'Cylinder 1 Misfire Detected',
    category: DTC_CATEGORIES.IGNITION_SYSTEM,
    severity: DTC_SEVERITY.MODERATE,
    causes: [
      'Faulty spark plug (cylinder 1)',
      'Faulty ignition coil (cylinder 1)',
      'Fuel injector problem (cylinder 1)',
      'Low compression (cylinder 1)',
      'Vacuum leak affecting cylinder 1'
    ],
    symptoms: [
      'Engine runs rough',
      'Reduced power',
      'Poor fuel economy',
      'Engine vibration'
    ],
    repairs: [
      'Replace spark plug for cylinder 1',
      'Test/replace ignition coil for cylinder 1',
      'Check fuel injector for cylinder 1',
      'Perform compression test on cylinder 1'
    ]
  },
  
  'P0302': {
    description: 'Cylinder 2 Misfire Detected',
    category: DTC_CATEGORIES.IGNITION_SYSTEM,
    severity: DTC_SEVERITY.MODERATE,
    causes: [
      'Faulty spark plug (cylinder 2)',
      'Faulty ignition coil (cylinder 2)', 
      'Fuel injector problem (cylinder 2)',
      'Low compression (cylinder 2)'
    ],
    symptoms: [
      'Engine runs rough',
      'Reduced power',
      'Poor fuel economy',
      'Engine vibration'
    ],
    repairs: [
      'Replace spark plug for cylinder 2',
      'Test/replace ignition coil for cylinder 2',
      'Check fuel injector for cylinder 2',
      'Perform compression test on cylinder 2'
    ]
  },
  
  'P0303': {
    description: 'Cylinder 3 Misfire Detected',
    category: DTC_CATEGORIES.IGNITION_SYSTEM,
    severity: DTC_SEVERITY.MODERATE,
    causes: [
      'Faulty spark plug (cylinder 3)',
      'Faulty ignition coil (cylinder 3)',
      'Fuel injector problem (cylinder 3)',
      'Low compression (cylinder 3)'
    ],
    symptoms: [
      'Engine runs rough',
      'Reduced power',
      'Poor fuel economy',
      'Engine vibration'
    ],
    repairs: [
      'Replace spark plug for cylinder 3',
      'Test/replace ignition coil for cylinder 3',
      'Check fuel injector for cylinder 3',
      'Perform compression test on cylinder 3'
    ]
  },
  
  'P0304': {
    description: 'Cylinder 4 Misfire Detected',
    category: DTC_CATEGORIES.IGNITION_SYSTEM,
    severity: DTC_SEVERITY.MODERATE,
    causes: [
      'Faulty spark plug (cylinder 4)',
      'Faulty ignition coil (cylinder 4)',
      'Fuel injector problem (cylinder 4)',
      'Low compression (cylinder 4)'
    ],
    symptoms: [
      'Engine runs rough',
      'Reduced power', 
      'Poor fuel economy',
      'Engine vibration'
    ],
    repairs: [
      'Replace spark plug for cylinder 4',
      'Test/replace ignition coil for cylinder 4',
      'Check fuel injector for cylinder 4',
      'Perform compression test on cylinder 4'
    ]
  },
  
  // Vehicle Speed and Idle Control (P0500-P0599)
  'P0500': {
    description: 'Vehicle Speed Sensor Malfunction',
    category: DTC_CATEGORIES.ENGINE_CONTROLS,
    severity: DTC_SEVERITY.MODERATE,
    causes: [
      'Faulty vehicle speed sensor',
      'Open or short in VSS circuit',
      'Faulty speedometer gear',
      'PCM malfunction'
    ],
    symptoms: [
      'Speedometer not working',
      'Transmission shifting problems',
      'ABS/traction control issues',
      'Cruise control not working'
    ],
    repairs: [
      'Replace vehicle speed sensor',
      'Check wiring continuity',
      'Inspect speedometer drive gear',
      'Test PCM inputs'
    ]
  },
  
  'P0505': {
    description: 'Idle Control System Malfunction',
    category: DTC_CATEGORIES.ENGINE_CONTROLS,
    severity: DTC_SEVERITY.MODERATE,
    causes: [
      'Faulty idle air control valve',
      'Carbon buildup in throttle body',
      'Vacuum leak',
      'Faulty throttle position sensor'
    ],
    symptoms: [
      'Erratic idle',
      'Engine stalling',
      'High or low idle speed',
      'Poor idle quality'
    ],
    repairs: [
      'Clean throttle body',
      'Replace idle air control valve',
      'Check for vacuum leaks',
      'Test throttle position sensor'
    ]
  },
  
  // Computer and Output Circuit Codes (P0600-P0699)
  'P0601': {
    description: 'Internal Control Module Memory Check Sum Error',
    category: DTC_CATEGORIES.ENGINE_CONTROLS,
    severity: DTC_SEVERITY.CRITICAL,
    causes: [
      'Faulty PCM/ECM',
      'Corrupted software',
      'Power supply problems',
      'Internal PCM failure'
    ],
    symptoms: [
      'Engine will not start',
      'Intermittent stalling',
      'Multiple system failures',
      'Check engine light'
    ],
    repairs: [
      'Reprogram PCM/ECM',
      'Replace PCM/ECM if reprogramming fails',
      'Check power and ground circuits',
      'Professional diagnosis required'
    ]
  },
  
  'P0700': {
    description: 'Transmission Control System Malfunction',
    category: DTC_CATEGORIES.TRANSMISSION,
    severity: DTC_SEVERITY.HIGH,
    causes: [
      'Faulty transmission control module',
      'Internal transmission problems',
      'Wiring issues',
      'Faulty sensors'
    ],
    symptoms: [
      'Transmission shifting problems',
      'Transmission stuck in limp mode',
      'No movement when in gear',
      'Harsh shifting'
    ],
    repairs: [
      'Scan transmission control module',
      'Check transmission fluid',
      'Test transmission sensors',
      'Professional transmission diagnosis'
    ]
  },
  
  // ========================================================================
  // MANUFACTURER-SPECIFIC CODES - General Motors (P1xxx)
  // ========================================================================
  
  'P1101': {
    description: 'Mass Air Flow (MAF) Sensor Range/Performance (GM)',
    category: DTC_CATEGORIES.FUEL_AIR,
    manufacturer: 'general_motors',
    severity: DTC_SEVERITY.MODERATE,
    causes: [
      'Dirty or faulty MAF sensor',
      'Air leaks after MAF sensor',
      'Faulty PCM calibration',
      'Restricted air intake'
    ],
    symptoms: [
      'Poor acceleration',
      'Rough idle',
      'Reduced fuel economy',
      'Engine hesitation'
    ],
    repairs: [
      'Clean MAF sensor with approved cleaner',
      'Check for air leaks downstream',
      'Replace MAF sensor if cleaning fails',
      'Update PCM calibration if available'
    ]
  },
  
  'P1133': {
    description: 'HO2S Insufficient Switching Bank 1 Sensor 1 (GM)',
    category: DTC_CATEGORIES.EMISSIONS,
    manufacturer: 'general_motors',
    severity: DTC_SEVERITY.MODERATE,
    causes: [
      'Faulty oxygen sensor',
      'Exhaust leaks before sensor',
      'Contaminated oxygen sensor',
      'Faulty wiring'
    ],
    symptoms: [
      'Poor fuel economy',
      'Failed emissions test',
      'Engine runs lean or rich',
      'Rough idle'
    ],
    repairs: [
      'Replace upstream oxygen sensor',
      'Check for exhaust leaks',
      'Inspect wiring and connections',
      'Clear codes and test drive'
    ]
  },
  
  'P1404': {
    description: 'EGR Valve Closed Position Performance (GM)',
    category: DTC_CATEGORIES.EMISSIONS,
    manufacturer: 'general_motors', 
    severity: DTC_SEVERITY.MODERATE,
    causes: [
      'Carbon buildup in EGR valve',
      'Faulty EGR valve',
      'Blocked EGR passages',
      'Faulty EGR position sensor'
    ],
    symptoms: [
      'Engine knock or ping',
      'Rough idle',
      'Poor acceleration',
      'Increased emissions'
    ],
    repairs: [
      'Clean EGR valve and passages',
      'Replace EGR valve',
      'Test EGR position sensor',
      'Clear carbon deposits'
    ]
  },
  
  // ========================================================================
  // CHASSIS CODES (C0xxx)
  // ========================================================================
  
  'C0035': {
    description: 'Left Front Wheel Speed Sensor Circuit',
    category: DTC_CATEGORIES.CHASSIS,
    severity: DTC_SEVERITY.MODERATE,
    causes: [
      'Faulty wheel speed sensor',
      'Damaged sensor wiring',
      'Corroded sensor connector',
      'Damaged reluctor ring'
    ],
    symptoms: [
      'ABS warning light',
      'Traction control disabled',
      'Speedometer issues',
      'Stability control problems'
    ],
    repairs: [
      'Replace wheel speed sensor',
      'Repair damaged wiring',
      'Clean sensor connections',
      'Inspect reluctor ring'
    ]
  },
  
  'C0040': {
    description: 'Right Front Wheel Speed Sensor Circuit',
    category: DTC_CATEGORIES.CHASSIS,
    severity: DTC_SEVERITY.MODERATE,
    causes: [
      'Faulty wheel speed sensor',
      'Damaged sensor wiring',
      'Corroded sensor connector',
      'Damaged reluctor ring'
    ],
    symptoms: [
      'ABS warning light',
      'Traction control disabled',
      'Speedometer issues',
      'Stability control problems'
    ],
    repairs: [
      'Replace wheel speed sensor',
      'Repair damaged wiring',
      'Clean sensor connections',
      'Inspect reluctor ring'
    ]
  },
  
  // ========================================================================
  // BODY CODES (B0xxx)
  // ========================================================================
  
  'B0001': {
    description: 'Driver Air Bag Circuit',
    category: DTC_CATEGORIES.BODY,
    severity: DTC_SEVERITY.HIGH,
    causes: [
      'Faulty air bag module',
      'Damaged wiring in steering column',
      'Faulty clock spring',
      'Poor connections'
    ],
    symptoms: [
      'Air bag warning light',
      'Air bag disabled',
      'Steering wheel controls not working',
      'Horn not working'
    ],
    repairs: [
      'Professional airbag system diagnosis',
      'Replace clock spring',
      'Repair wiring damage',
      'Replace airbag module if necessary'
    ]
  },
  
  // ========================================================================
  // NETWORK CODES (U0xxx)
  // ========================================================================
  
  'U0100': {
    description: 'Lost Communication with ECM/PCM',
    category: DTC_CATEGORIES.NETWORK,
    severity: DTC_SEVERITY.CRITICAL,
    causes: [
      'Faulty PCM/ECM',
      'CAN bus wiring problems',
      'Power supply issues',
      'Network termination problems'
    ],
    symptoms: [
      'Multiple system failures',
      'Engine may not start',
      'Transmission problems',
      'Various warning lights'
    ],
    repairs: [
      'Check PCM power and ground',
      'Test CAN bus continuity',
      'Check network termination',
      'Professional network diagnosis'
    ]
  },
  
  'U0401': {
    description: 'Invalid Data Received from ECM/PCM',
    category: DTC_CATEGORIES.NETWORK,
    severity: DTC_SEVERITY.HIGH,
    causes: [
      'PCM software corruption',
      'CAN bus interference',
      'Faulty PCM',
      'Network timing issues'
    ],
    symptoms: [
      'Intermittent system problems',
      'Various warning messages',
      'Poor engine performance',
      'Transmission shifting issues'
    ],
    repairs: [
      'Reprogram PCM software',
      'Check for interference sources',
      'Test CAN bus signal quality',
      'Replace PCM if necessary'
    ]
  }
};

/**
 * DTC Database Class
 */
class DTCDatabase {
  constructor() {
    this.database = DTC_DATABASE;
    this.categories = DTC_CATEGORIES;
    this.severityLevels = DTC_SEVERITY;
    this.initialized = false;
  }
  
  /**
   * Initialize the database
   */
  async initialize() {
    // Future: Load additional codes from external sources
    // Future: Load manufacturer-specific databases
    // Future: Load user custom codes
    
    this.initialized = true;
    console.log(`✅ DTC Database initialized with ${Object.keys(this.database).length} codes`);
  }
  
  /**
   * Get DTC information for a specific code
   * @param {string} dtcCode - DTC code (e.g., 'P0301')
   * @returns {Promise<Object>} DTC information object
   */
  async getDTCInfo(dtcCode) {
    if (!this.initialized) {
      await this.initialize();
    }
    
    const code = dtcCode.toUpperCase();
    
    if (this.database[code]) {
      return { ...this.database[code] };
    }
    
    // If specific code not found, try to provide generic information
    return this.getGenericDTCInfo(code);
  }
  
  /**
   * Get generic information for unknown DTC codes
   * @param {string} dtcCode - DTC code
   * @returns {Object} Generic DTC information
   */
  getGenericDTCInfo(dtcCode) {
    const codeType = dtcCode.charAt(0);
    const codeNumber = dtcCode.substring(1);
    
    let category = 'unknown';
    let description = 'Unknown diagnostic trouble code';
    
    // Provide generic information based on code type and range
    switch (codeType) {
      case 'P':
        category = DTC_CATEGORIES.ENGINE_CONTROLS;
        if (codeNumber.startsWith('0')) {
          description = 'Generic Powertrain Code';
        } else {
          description = 'Manufacturer-Specific Powertrain Code';
        }
        break;
        
      case 'C':
        category = DTC_CATEGORIES.CHASSIS;
        description = 'Chassis System Code';
        break;
        
      case 'B':
        category = DTC_CATEGORIES.BODY;
        description = 'Body System Code';
        break;
        
      case 'U':
        category = DTC_CATEGORIES.NETWORK;
        description = 'Network Communication Code';
        break;
    }
    
    return {
      description: description,
      category: category,
      severity: DTC_SEVERITY.MODERATE,
      causes: ['Unknown - consult service manual'],
      symptoms: ['Various symptoms possible'],
      repairs: ['Professional diagnosis recommended']
    };
  }
  
  /**
   * Search DTCs by description or symptoms
   * @param {string} searchTerm - Search term
   * @returns {Promise<Array>} Array of matching DTC codes
   */
  async searchDTCs(searchTerm) {
    if (!this.initialized) {
      await this.initialize();
    }
    
    const results = [];
    const term = searchTerm.toLowerCase();
    
    for (const [code, info] of Object.entries(this.database)) {
      const searchText = [
        info.description,
        ...(info.causes || []),
        ...(info.symptoms || []),
        ...(info.repairs || [])
      ].join(' ').toLowerCase();
      
      if (searchText.includes(term)) {
        results.push({
          code: code,
          ...info
        });
      }
    }
    
    return results;
  }
  
  /**
   * Get DTCs by category
   * @param {string} category - DTC category
   * @returns {Promise<Array>} Array of DTCs in category
   */
  async getDTCsByCategory(category) {
    if (!this.initialized) {
      await this.initialize();
    }
    
    const results = [];
    
    for (const [code, info] of Object.entries(this.database)) {
      if (info.category === category) {
        results.push({
          code: code,
          ...info
        });
      }
    }
    
    return results;
  }
  
  /**
   * Get DTCs by severity
   * @param {string} severity - Severity level
   * @returns {Promise<Array>} Array of DTCs with specified severity
   */
  async getDTCsBySeverity(severity) {
    if (!this.initialized) {
      await this.initialize();
    }
    
    const results = [];
    
    for (const [code, info] of Object.entries(this.database)) {
      if (info.severity === severity) {
        results.push({
          code: code,
          ...info
        });
      }
    }
    
    return results;
  }
  
  /**
   * Get DTCs by manufacturer
   * @param {string} manufacturer - Manufacturer name
   * @returns {Promise<Array>} Array of manufacturer-specific DTCs
   */
  async getDTCsByManufacturer(manufacturer) {
    if (!this.initialized) {
      await this.initialize();
    }
    
    const results = [];
    
    for (const [code, info] of Object.entries(this.database)) {
      if (info.manufacturer === manufacturer) {
        results.push({
          code: code,
          ...info
        });
      }
    }
    
    return results;
  }
  
  /**
   * Get database statistics
   * @returns {Object} Database statistics
   */
  getStatistics() {
    const stats = {
      totalCodes: Object.keys(this.database).length,
      categoryCounts: {},
      severityCounts: {},
      manufacturerCounts: {}
    };
    
    for (const info of Object.values(this.database)) {
      // Count by category
      stats.categoryCounts[info.category] = 
        (stats.categoryCounts[info.category] || 0) + 1;
        
      // Count by severity
      stats.severityCounts[info.severity] = 
        (stats.severityCounts[info.severity] || 0) + 1;
        
      // Count by manufacturer
      if (info.manufacturer) {
        stats.manufacturerCounts[info.manufacturer] = 
          (stats.manufacturerCounts[info.manufacturer] || 0) + 1;
      }
    }
    
    return stats;
  }
  
  /**
   * Add custom DTC to database
   * @param {string} code - DTC code
   * @param {Object} info - DTC information
   */
  addCustomDTC(code, info) {
    this.database[code.toUpperCase()] = {
      ...info,
      custom: true
    };
  }
  
  /**
   * Remove custom DTC from database
   * @param {string} code - DTC code to remove
   * @returns {boolean} Success status
   */
  removeCustomDTC(code) {
    const upperCode = code.toUpperCase();
    if (this.database[upperCode] && this.database[upperCode].custom) {
      delete this.database[upperCode];
      return true;
    }
    return false;
  }
}

module.exports = { 
  DTCDatabase, 
  DTC_CATEGORIES, 
  DTC_SEVERITY, 
  DTC_DATABASE 
};