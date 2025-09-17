/**
 * Enhanced Manufacturer-Specific PID Libraries
 * GaugeForge Phase 2.2 - Advanced PID Management
 * 
 * Comprehensive manufacturer-specific PID definitions including:
 * - Extended PID support for major automotive manufacturers
 * - Vehicle-specific parameters and formulas
 * - Enhanced compatibility detection and validation
 * - Advanced manufacturer protocol support
 * - Custom parameter mapping and interpretation
 */

/**
 * Enhanced Ford Motor Company PID Library
 */
const FORD_PIDS = {
  manufacturer: 'Ford',
  protocols: ['ISO 14230-4 (KWP2000)', 'ISO 15765-4 (CAN)', 'SAE J1939 (Commercial)'],
  vehicleCompatibility: {
    'F-150': { years: [2004, 2024], engines: ['V6', 'V8', 'EcoBoost'], notes: 'Full compatibility' },
    'Mustang': { years: [2005, 2024], engines: ['V6', 'V8', 'EcoBoost'], notes: 'Performance PIDs available' },
    'Explorer': { years: [2006, 2024], engines: ['V6', 'V8', 'EcoBoost'], notes: 'AWD-specific PIDs' },
    'Escape': { years: [2008, 2024], engines: ['I4', 'Hybrid'], notes: 'Hybrid PIDs supported' },
    'Fusion': { years: [2006, 2020], engines: ['I4', 'V6', 'Hybrid'], notes: 'Discontinued model' },
    'Edge': { years: [2007, 2024], engines: ['V6', 'EcoBoost'], notes: 'Turbo-specific monitoring' }
  },
  pids: {
    // Engine Performance PIDs
    'F001': {
      name: 'Turbo Boost Pressure',
      description: 'Turbocharger boost pressure for EcoBoost engines',
      formula: '(A*256+B)*0.25-32.5',
      unit: 'kPa',
      range: [-32.5, 127.5],
      dataType: 'UINT16_BE',
      byteLength: 2,
      compatibility: ['EcoBoost'],
      category: 'Engine Performance',
      updateRate: 'fast'
    },
    'F002': {
      name: 'Intercooler Temperature',
      description: 'Air temperature after intercooler (EcoBoost)',
      formula: 'A-40',
      unit: '°C',
      range: [-40, 215],
      dataType: 'UINT8',
      byteLength: 1,
      compatibility: ['EcoBoost'],
      category: 'Engine Performance',
      updateRate: 'medium'
    },
    'F003': {
      name: 'Wastegate Position',
      description: 'Turbocharger wastegate position',
      formula: '(A*100)/255',
      unit: '%',
      range: [0, 100],
      dataType: 'UINT8',
      byteLength: 1,
      compatibility: ['EcoBoost'],
      category: 'Engine Performance',
      updateRate: 'fast'
    },
    'F004': {
      name: 'Transmission Temperature',
      description: 'Automatic transmission fluid temperature',
      formula: 'A-40',
      unit: '°C',
      range: [-40, 215],
      dataType: 'UINT8',
      byteLength: 1,
      compatibility: ['Automatic'],
      category: 'Drivetrain',
      updateRate: 'slow'
    },
    'F005': {
      name: 'Transfer Case Temperature',
      description: 'Transfer case oil temperature (AWD/4WD)',
      formula: 'A-40',
      unit: '°C',
      range: [-40, 215],
      dataType: 'UINT8',
      byteLength: 1,
      compatibility: ['AWD', '4WD'],
      category: 'Drivetrain',
      updateRate: 'slow'
    },
    'F006': {
      name: 'Battery State of Charge',
      description: 'Hybrid battery state of charge',
      formula: '(A*100)/255',
      unit: '%',
      range: [0, 100],
      dataType: 'UINT8',
      byteLength: 1,
      compatibility: ['Hybrid'],
      category: 'Hybrid System',
      updateRate: 'medium'
    },
    'F007': {
      name: 'Electric Motor Power',
      description: 'Electric motor power output (Hybrid)',
      formula: '((A*256+B)-32768)*0.25',
      unit: 'kW',
      range: [-8192, 8191.75],
      dataType: 'INT16_BE',
      byteLength: 2,
      compatibility: ['Hybrid'],
      category: 'Hybrid System',
      updateRate: 'fast'
    }
  },
  diagnosticTroubleCodes: {
    'P0001': 'Fuel Volume Regulator Control Circuit/Open',
    'P0234': 'Turbocharger/Supercharger Overboost Condition',
    'P0299': 'Turbocharger/Supercharger Underboost Condition'
  }
};

/**
 * Enhanced General Motors PID Library
 */
const GM_PIDS = {
  manufacturer: 'General Motors',
  protocols: ['ISO 15765-4 (CAN)', 'SAE J1850 VPW', 'Class 2'],
  vehicleCompatibility: {
    'Silverado': { years: [2007, 2024], engines: ['V6', 'V8', 'Diesel'], notes: 'Full truck functionality' },
    'Corvette': { years: [2005, 2024], engines: ['V8'], notes: 'Performance monitoring' },
    'Camaro': { years: [2010, 2024], engines: ['V6', 'V8'], notes: 'Sport mode PIDs' },
    'Tahoe': { years: [2007, 2024], engines: ['V8'], notes: 'Towing package PIDs' },
    'Malibu': { years: [2008, 2024], engines: ['I4', 'V6'], notes: 'Standard sedan features' },
    'Equinox': { years: [2010, 2024], engines: ['I4', 'V6'], notes: 'AWD-specific monitoring' }
  },
  pids: {
    'G001': {
      name: 'Supercharger Boost Pressure',
      description: 'Supercharger manifold pressure (LSA/LT4 engines)',
      formula: 'A*2',
      unit: 'kPa',
      range: [0, 510],
      dataType: 'UINT8',
      byteLength: 1,
      compatibility: ['Supercharged'],
      category: 'Engine Performance',
      updateRate: 'fast'
    },
    'G002': {
      name: 'Active Fuel Management Status',
      description: 'Cylinder deactivation system status',
      formula: 'A',
      unit: 'status',
      range: [0, 255],
      dataType: 'UINT8',
      byteLength: 1,
      compatibility: ['AFM'],
      category: 'Engine Management',
      updateRate: 'medium',
      interpretation: {
        0: 'V8 Mode',
        1: 'V4 Mode',
        255: 'System Fault'
      }
    },
    'G003': {
      name: 'Transmission Shift Points',
      description: 'Current transmission shift point strategy',
      formula: 'A',
      unit: 'mode',
      range: [0, 7],
      dataType: 'UINT8',
      byteLength: 1,
      compatibility: ['Automatic'],
      category: 'Drivetrain',
      updateRate: 'slow',
      interpretation: {
        0: 'Normal',
        1: 'Performance',
        2: 'Tow/Haul',
        3: 'Snow/Ice',
        4: 'Sport'
      }
    },
    'G004': {
      name: 'Differential Temperature',
      description: 'Rear differential oil temperature',
      formula: 'A-40',
      unit: '°C',
      range: [-40, 215],
      dataType: 'UINT8',
      byteLength: 1,
      compatibility: ['RWD', 'AWD'],
      category: 'Drivetrain',
      updateRate: 'slow'
    },
    'G005': {
      name: 'Magnetic Ride Control',
      description: 'Magnetic ride control damper setting',
      formula: 'A',
      unit: 'setting',
      range: [0, 100],
      dataType: 'UINT8',
      byteLength: 1,
      compatibility: ['MagneRide'],
      category: 'Suspension',
      updateRate: 'medium'
    }
  }
};

/**
 * Enhanced Toyota/Lexus PID Library
 */
const TOYOTA_PIDS = {
  manufacturer: 'Toyota',
  subBrands: ['Lexus', 'Scion'],
  protocols: ['ISO 15765-4 (CAN)', 'ISO 14230-4 (KWP2000)'],
  vehicleCompatibility: {
    'Prius': { years: [2004, 2024], engines: ['Hybrid'], notes: 'Full hybrid monitoring' },
    'Camry': { years: [2007, 2024], engines: ['I4', 'V6', 'Hybrid'], notes: 'Complete support' },
    'RAV4': { years: [2006, 2024], engines: ['I4', 'Hybrid'], notes: 'AWD and hybrid PIDs' },
    'Highlander': { years: [2008, 2024], engines: ['V6', 'Hybrid'], notes: '3-row SUV features' },
    'Tundra': { years: [2007, 2024], engines: ['V6', 'V8'], notes: 'Heavy-duty truck PIDs' },
    'Corolla': { years: [2009, 2024], engines: ['I4'], notes: 'Basic monitoring' }
  },
  pids: {
    'T001': {
      name: 'Hybrid Battery Voltage',
      description: 'High voltage hybrid battery pack voltage',
      formula: '((A*256)+B)*0.1',
      unit: 'V',
      range: [0, 6553.5],
      dataType: 'UINT16_BE',
      byteLength: 2,
      compatibility: ['Hybrid'],
      category: 'Hybrid System',
      updateRate: 'fast'
    },
    'T002': {
      name: 'Hybrid Battery Current',
      description: 'High voltage battery pack current flow',
      formula: '((A*256)+B-32768)*0.1',
      unit: 'A',
      range: [-3276.8, 3276.7],
      dataType: 'INT16_BE',
      byteLength: 2,
      compatibility: ['Hybrid'],
      category: 'Hybrid System',
      updateRate: 'fast'
    },
    'T003': {
      name: 'Hybrid Battery Temperature',
      description: 'Hybrid battery pack temperature',
      formula: 'A-40',
      unit: '°C',
      range: [-40, 215],
      dataType: 'UINT8',
      byteLength: 1,
      compatibility: ['Hybrid'],
      category: 'Hybrid System',
      updateRate: 'medium'
    },
    'T004': {
      name: 'Electric Motor RPM',
      description: 'Electric drive motor rotational speed',
      formula: '((A*256)+B)*0.25',
      unit: 'rpm',
      range: [0, 16383.75],
      dataType: 'UINT16_BE',
      byteLength: 2,
      compatibility: ['Hybrid'],
      category: 'Hybrid System',
      updateRate: 'fast'
    },
    'T005': {
      name: 'Inverter Temperature',
      description: 'Power inverter coolant temperature',
      formula: 'A-40',
      unit: '°C',
      range: [-40, 215],
      dataType: 'UINT8',
      byteLength: 1,
      compatibility: ['Hybrid'],
      category: 'Hybrid System',
      updateRate: 'medium'
    },
    'T006': {
      name: 'CVT Ratio',
      description: 'Continuously Variable Transmission ratio',
      formula: '((A*256)+B)/1000',
      unit: 'ratio',
      range: [0, 65.535],
      dataType: 'UINT16_BE',
      byteLength: 2,
      compatibility: ['CVT'],
      category: 'Drivetrain',
      updateRate: 'medium'
    },
    'T007': {
      name: 'All-Wheel Drive Status',
      description: 'AWD system engagement status',
      formula: 'A',
      unit: 'status',
      range: [0, 7],
      dataType: 'UINT8',
      byteLength: 1,
      compatibility: ['AWD'],
      category: 'Drivetrain',
      updateRate: 'slow',
      interpretation: {
        0: 'Front Wheels Only',
        1: 'AWD Engaged',
        2: 'AWD Lock',
        3: 'System Fault'
      }
    }
  }
};

/**
 * Enhanced Honda/Acura PID Library
 */
const HONDA_PIDS = {
  manufacturer: 'Honda',
  subBrands: ['Acura'],
  protocols: ['ISO 15765-4 (CAN)', 'KWP2000'],
  vehicleCompatibility: {
    'Civic': { years: [2006, 2024], engines: ['I4', 'Hybrid', 'Si'], notes: 'All trim levels' },
    'Accord': { years: [2008, 2024], engines: ['I4', 'V6', 'Hybrid'], notes: 'Full support' },
    'CR-V': { years: [2007, 2024], engines: ['I4'], notes: 'AWD monitoring available' },
    'Pilot': { years: [2009, 2024], engines: ['V6'], notes: '8-passenger SUV features' },
    'Ridgeline': { years: [2017, 2024], engines: ['V6'], notes: 'Truck-specific PIDs' },
    'Fit': { years: [2009, 2020], engines: ['I4'], notes: 'Compact car monitoring' }
  },
  pids: {
    'H001': {
      name: 'VTEC Engagement',
      description: 'Variable Timing and Lift Electronic Control status',
      formula: 'A',
      unit: 'status',
      range: [0, 255],
      dataType: 'UINT8',
      byteLength: 1,
      compatibility: ['VTEC'],
      category: 'Engine Performance',
      updateRate: 'fast',
      interpretation: {
        0: 'VTEC Off',
        1: 'VTEC Engaged',
        255: 'System Error'
      }
    },
    'H002': {
      name: 'i-MMD System Status',
      description: 'Intelligent Multi-Mode Drive hybrid system status',
      formula: 'A',
      unit: 'mode',
      range: [0, 7],
      dataType: 'UINT8',
      byteLength: 1,
      compatibility: ['i-MMD'],
      category: 'Hybrid System',
      updateRate: 'medium',
      interpretation: {
        0: 'EV Mode',
        1: 'Hybrid Drive',
        2: 'Engine Drive',
        3: 'Charging',
        4: 'Sport Mode'
      }
    },
    'H003': {
      name: 'SH-AWD Torque Distribution',
      description: 'Super Handling All-Wheel Drive torque distribution',
      formula: 'A',
      unit: '%',
      range: [0, 100],
      dataType: 'UINT8',
      byteLength: 1,
      compatibility: ['SH-AWD'],
      category: 'Drivetrain',
      updateRate: 'fast'
    },
    'H004': {
      name: 'Earth Dreams CVT Status',
      description: 'Earth Dreams CVT operating status and ratio',
      formula: '((A*256)+B)/100',
      unit: 'ratio',
      range: [0, 655.35],
      dataType: 'UINT16_BE',
      byteLength: 2,
      compatibility: ['Earth Dreams CVT'],
      category: 'Drivetrain',
      updateRate: 'medium'
    },
    'H005': {
      name: 'Adaptive Cruise Control',
      description: 'ACC system status and target following distance',
      formula: 'A*0.5',
      unit: 'm',
      range: [0, 127.5],
      dataType: 'UINT8',
      byteLength: 1,
      compatibility: ['ACC'],
      category: 'Driver Assistance',
      updateRate: 'fast'
    }
  }
};

/**
 * Enhanced Nissan/Infiniti PID Library
 */
const NISSAN_PIDS = {
  manufacturer: 'Nissan',
  subBrands: ['Infiniti'],
  protocols: ['ISO 15765-4 (CAN)', 'KWP2000'],
  vehicleCompatibility: {
    'Altima': { years: [2007, 2024], engines: ['I4', 'V6'], notes: 'Sedan monitoring' },
    'Pathfinder': { years: [2013, 2024], engines: ['V6'], notes: 'CVT and AWD support' },
    'Titan': { years: [2016, 2024], engines: ['V8'], notes: 'Heavy-duty truck features' },
    'Leaf': { years: [2011, 2024], engines: ['Electric'], notes: 'Full EV monitoring' },
    'Rogue': { years: [2008, 2024], engines: ['I4'], notes: 'Crossover SUV features' },
    '370Z': { years: [2009, 2020], engines: ['V6'], notes: 'Sports car performance PIDs' }
  },
  pids: {
    'N001': {
      name: 'Battery State of Charge',
      description: 'Electric vehicle battery state of charge (Leaf)',
      formula: '(A*100)/255',
      unit: '%',
      range: [0, 100],
      dataType: 'UINT8',
      byteLength: 1,
      compatibility: ['Electric'],
      category: 'Electric Vehicle',
      updateRate: 'medium'
    },
    'N002': {
      name: 'Battery Temperature',
      description: 'EV battery pack temperature',
      formula: 'A-40',
      unit: '°C',
      range: [-40, 215],
      dataType: 'UINT8',
      byteLength: 1,
      compatibility: ['Electric'],
      category: 'Electric Vehicle',
      updateRate: 'slow'
    },
    'N003': {
      name: 'Charging Status',
      description: 'Electric vehicle charging system status',
      formula: 'A',
      unit: 'status',
      range: [0, 7],
      dataType: 'UINT8',
      byteLength: 1,
      compatibility: ['Electric'],
      category: 'Electric Vehicle',
      updateRate: 'slow',
      interpretation: {
        0: 'Not Charging',
        1: 'Charging (Level 1)',
        2: 'Charging (Level 2)',
        3: 'DC Fast Charging',
        4: 'Charge Complete',
        7: 'Charging Error'
      }
    },
    'N004': {
      name: 'X-tronic CVT Ratio',
      description: 'X-tronic Continuously Variable Transmission ratio',
      formula: '((A*256)+B)/1000',
      unit: 'ratio',
      range: [0, 65.535],
      dataType: 'UINT16_BE',
      byteLength: 2,
      compatibility: ['X-tronic CVT'],
      category: 'Drivetrain',
      updateRate: 'medium'
    },
    'N005': {
      name: 'Intelligent AWD Status',
      description: 'Intelligent All-Wheel Drive system status',
      formula: 'A',
      unit: 'mode',
      range: [0, 15],
      dataType: 'UINT8',
      byteLength: 1,
      compatibility: ['Intelligent AWD'],
      category: 'Drivetrain',
      updateRate: 'medium',
      interpretation: {
        0: 'Auto Mode',
        1: 'Snow Mode',
        2: 'Sport Mode',
        3: 'Eco Mode',
        15: 'System Fault'
      }
    }
  }
};

/**
 * Enhanced Chrysler/Dodge/Jeep PID Library
 */
const CHRYSLER_PIDS = {
  manufacturer: 'Stellantis',
  brands: ['Chrysler', 'Dodge', 'Jeep', 'Ram'],
  protocols: ['ISO 15765-4 (CAN)', 'SCI (Chrysler)'],
  vehicleCompatibility: {
    'Challenger': { years: [2008, 2024], engines: ['V6', 'V8', 'Supercharged V8'], notes: 'Performance monitoring' },
    'Wrangler': { years: [2007, 2024], engines: ['V6', 'V8'], notes: '4WD system monitoring' },
    'Ram 1500': { years: [2009, 2024], engines: ['V6', 'V8'], notes: 'Truck-specific features' },
    'Charger': { years: [2006, 2024], engines: ['V6', 'V8', 'Supercharged V8'], notes: 'Sport sedan PIDs' },
    'Grand Cherokee': { years: [2011, 2024], engines: ['V6', 'V8'], notes: 'Luxury SUV monitoring' },
    'Pacifica': { years: [2017, 2024], engines: ['V6', 'Hybrid'], notes: 'Minivan and hybrid PIDs' }
  },
  pids: {
    'C001': {
      name: 'Supercharger Boost',
      description: 'Supercharger manifold boost pressure (Hellcat/Demon)',
      formula: '((A*256)+B)*0.1',
      unit: 'psi',
      range: [0, 6553.5],
      dataType: 'UINT16_BE',
      byteLength: 2,
      compatibility: ['Supercharged'],
      category: 'Engine Performance',
      updateRate: 'fast'
    },
    'C002': {
      name: 'Launch Control Status',
      description: 'Launch control system status and settings',
      formula: 'A',
      unit: 'status',
      range: [0, 255],
      dataType: 'UINT8',
      byteLength: 1,
      compatibility: ['SRT'],
      category: 'Performance',
      updateRate: 'fast',
      interpretation: {
        0: 'Disabled',
        1: 'Armed',
        2: 'Active',
        255: 'System Fault'
      }
    },
    'C003': {
      name: '4WD Transfer Case Status',
      description: 'Four-wheel drive transfer case position and status',
      formula: 'A',
      unit: 'position',
      range: [0, 15],
      dataType: 'UINT8',
      byteLength: 1,
      compatibility: ['4WD'],
      category: 'Drivetrain',
      updateRate: 'slow',
      interpretation: {
        0: '2WD High',
        1: '4WD Part-time',
        2: '4WD Full-time',
        3: '4WD Low',
        4: 'Neutral',
        15: 'System Error'
      }
    },
    'C004': {
      name: 'Electronic Stability Control',
      description: 'ESC intervention level and status',
      formula: 'A',
      unit: 'level',
      range: [0, 100],
      dataType: 'UINT8',
      byteLength: 1,
      compatibility: ['ESC'],
      category: 'Safety Systems',
      updateRate: 'fast'
    },
    'C005': {
      name: 'Air Suspension Height',
      description: 'Air suspension ride height setting',
      formula: 'A-128',
      unit: 'mm',
      range: [-128, 127],
      dataType: 'INT8',
      byteLength: 1,
      compatibility: ['Air Suspension'],
      category: 'Suspension',
      updateRate: 'slow'
    }
  }
};

/**
 * Enhanced Manufacturer PID Library Manager
 */
class EnhancedManufacturerPIDLibrary {
  constructor() {
    this.libraries = new Map();
    this.compatibilityMatrix = new Map();
    this.customPIDs = new Map();
    this.validationRules = new Map();
    
    this.initialize();
  }

  /**
   * Initialize the manufacturer libraries
   */
  initialize() {
    // Load manufacturer libraries
    this.libraries.set('FORD', FORD_PIDS);
    this.libraries.set('GM', GM_PIDS);
    this.libraries.set('TOYOTA', TOYOTA_PIDS);
    this.libraries.set('HONDA', HONDA_PIDS);
    this.libraries.set('NISSAN', NISSAN_PIDS);
    this.libraries.set('CHRYSLER', CHRYSLER_PIDS);

    // Build compatibility matrix
    this.buildCompatibilityMatrix();

    console.log('Enhanced Manufacturer PID Libraries initialized');
    console.log(`Loaded libraries for ${this.libraries.size} manufacturers`);
  }

  /**
   * Build vehicle compatibility matrix
   */
  buildCompatibilityMatrix() {
    for (const [manufacturer, library] of this.libraries) {
      const compatibility = new Map();
      
      if (library.vehicleCompatibility) {
        for (const [model, details] of Object.entries(library.vehicleCompatibility)) {
          compatibility.set(model.toUpperCase(), {
            ...details,
            manufacturer,
            supportedPIDs: Object.keys(library.pids || {})
          });
        }
      }
      
      this.compatibilityMatrix.set(manufacturer, compatibility);
    }
  }

  /**
   * Get manufacturer library by name
   */
  getManufacturerLibrary(manufacturer) {
    return this.libraries.get(manufacturer.toUpperCase());
  }

  /**
   * Get all manufacturer PIDs for a specific manufacturer
   */
  getManufacturerPIDs(manufacturer) {
    const library = this.libraries.get(manufacturer.toUpperCase());
    return library ? library.pids : {};
  }

  /**
   * Get specific PID information
   */
  getPIDInfo(manufacturer, pidCode) {
    const library = this.libraries.get(manufacturer.toUpperCase());
    if (!library || !library.pids) {
      return null;
    }

    const pid = library.pids[pidCode.toUpperCase()];
    if (!pid) {
      return null;
    }

    return {
      ...pid,
      manufacturer,
      pidCode: pidCode.toUpperCase(),
      fullName: `${manufacturer} ${pidCode} - ${pid.name}`
    };
  }

  /**
   * Check vehicle compatibility for specific manufacturer PIDs
   */
  checkVehicleCompatibility(manufacturer, model, year, engine, features = []) {
    const compatibility = this.compatibilityMatrix.get(manufacturer.toUpperCase());
    if (!compatibility) {
      return { compatible: false, reason: 'Manufacturer not supported' };
    }

    const vehicleInfo = compatibility.get(model.toUpperCase());
    if (!vehicleInfo) {
      return { compatible: false, reason: 'Vehicle model not found' };
    }

    // Check year compatibility
    const [minYear, maxYear] = vehicleInfo.years;
    if (year < minYear || year > maxYear) {
      return { 
        compatible: false, 
        reason: `Year ${year} not supported. Supported years: ${minYear}-${maxYear}` 
      };
    }

    // Check engine compatibility
    const engineCompatible = vehicleInfo.engines.some(supportedEngine => 
      engine.toLowerCase().includes(supportedEngine.toLowerCase())
    );

    if (!engineCompatible) {
      return {
        compatible: false,
        reason: `Engine "${engine}" not supported. Supported engines: ${vehicleInfo.engines.join(', ')}`
      };
    }

    // Get compatible PIDs based on features
    const compatiblePIDs = this.getCompatiblePIDs(manufacturer, features, engine);

    return {
      compatible: true,
      supportedPIDs: compatiblePIDs,
      vehicleInfo: vehicleInfo,
      notes: vehicleInfo.notes
    };
  }

  /**
   * Get compatible PIDs based on vehicle features and engine
   */
  getCompatiblePIDs(manufacturer, features, engine) {
    const library = this.libraries.get(manufacturer.toUpperCase());
    if (!library || !library.pids) {
      return [];
    }

    const compatiblePIDs = [];
    const allFeatures = [...features, engine].map(f => f.toLowerCase());

    for (const [pidCode, pidInfo] of Object.entries(library.pids)) {
      if (!pidInfo.compatibility) {
        // If no compatibility specified, assume it's universal
        compatiblePIDs.push({
          pidCode,
          ...pidInfo,
          compatibilityScore: 1.0
        });
        continue;
      }

      // Check if any of the PID's compatibility requirements match vehicle features
      const matchingFeatures = pidInfo.compatibility.filter(requirement =>
        allFeatures.some(feature => 
          feature.includes(requirement.toLowerCase()) || 
          requirement.toLowerCase().includes(feature)
        )
      );

      if (matchingFeatures.length > 0) {
        compatiblePIDs.push({
          pidCode,
          ...pidInfo,
          matchingFeatures,
          compatibilityScore: matchingFeatures.length / pidInfo.compatibility.length
        });
      }
    }

    // Sort by compatibility score (highest first)
    return compatiblePIDs.sort((a, b) => b.compatibilityScore - a.compatibilityScore);
  }

  /**
   * Search PIDs across all manufacturers
   */
  searchPIDs(searchTerm, options = {}) {
    const results = [];
    const term = searchTerm.toLowerCase();
    
    for (const [manufacturer, library] of this.libraries) {
      if (!library.pids) continue;

      for (const [pidCode, pidInfo] of Object.entries(library.pids)) {
        // Search in name, description, and category
        const searchText = [
          pidInfo.name,
          pidInfo.description,
          pidInfo.category,
          pidCode
        ].join(' ').toLowerCase();

        if (searchText.includes(term)) {
          results.push({
            manufacturer,
            pidCode,
            ...pidInfo,
            relevanceScore: this.calculateRelevanceScore(searchText, term)
          });
        }
      }
    }

    // Filter by options
    if (options.manufacturer) {
      const filtered = results.filter(r => 
        r.manufacturer.toUpperCase() === options.manufacturer.toUpperCase()
      );
      return filtered;
    }

    if (options.category) {
      const filtered = results.filter(r => 
        r.category && r.category.toLowerCase().includes(options.category.toLowerCase())
      );
      return filtered;
    }

    // Sort by relevance score
    return results.sort((a, b) => b.relevanceScore - a.relevanceScore);
  }

  /**
   * Calculate relevance score for search results
   */
  calculateRelevanceScore(searchText, term) {
    let score = 0;

    // Exact match in name gets highest score
    if (searchText.includes(term)) score += 100;
    
    // Word boundary matches get bonus
    const words = term.split(' ');
    words.forEach(word => {
      if (searchText.includes(word)) score += 20;
    });

    return score;
  }

  /**
   * Add custom manufacturer PID
   */
  addCustomPID(manufacturer, pidCode, pidInfo) {
    const key = `${manufacturer.toUpperCase()}_${pidCode.toUpperCase()}`;
    
    const customPID = {
      ...pidInfo,
      manufacturer: manufacturer.toUpperCase(),
      pidCode: pidCode.toUpperCase(),
      custom: true,
      createdAt: new Date().toISOString()
    };

    this.customPIDs.set(key, customPID);
    
    console.log(`Added custom PID ${pidCode} for ${manufacturer}`);
    return customPID;
  }

  /**
   * Get custom PIDs for manufacturer
   */
  getCustomPIDs(manufacturer) {
    const customPIDs = {};
    const prefix = `${manufacturer.toUpperCase()}_`;

    for (const [key, pid] of this.customPIDs) {
      if (key.startsWith(prefix)) {
        customPIDs[pid.pidCode] = pid;
      }
    }

    return customPIDs;
  }

  /**
   * Validate manufacturer PID configuration
   */
  validatePIDConfiguration(manufacturer, pidCode, config) {
    const validation = {
      valid: true,
      errors: [],
      warnings: []
    };

    // Check required fields
    const requiredFields = ['name', 'formula', 'unit', 'dataType'];
    for (const field of requiredFields) {
      if (!config[field]) {
        validation.errors.push(`Missing required field: ${field}`);
        validation.valid = false;
      }
    }

    // Validate data type
    const validDataTypes = ['UINT8', 'INT8', 'UINT16_BE', 'UINT16_LE', 'INT16_BE', 'INT16_LE', 'UINT32_BE', 'UINT32_LE', 'FLOAT32_BE'];
    if (config.dataType && !validDataTypes.includes(config.dataType)) {
      validation.errors.push(`Invalid data type: ${config.dataType}`);
      validation.valid = false;
    }

    // Validate range
    if (config.range && (!Array.isArray(config.range) || config.range.length !== 2)) {
      validation.errors.push('Range must be an array with exactly 2 elements [min, max]');
      validation.valid = false;
    }

    // Validate formula syntax (basic check)
    if (config.formula && typeof config.formula === 'string') {
      try {
        // Very basic formula validation
        const formula = config.formula.replace(/[ABCD]/g, '1');
        eval(formula); // Note: In production, use a safer formula parser
      } catch (error) {
        validation.warnings.push(`Formula may have syntax issues: ${error.message}`);
      }
    }

    return validation;
  }

  /**
   * Export manufacturer library configuration
   */
  exportLibraryConfiguration(manufacturer) {
    const library = this.libraries.get(manufacturer.toUpperCase());
    const customPIDs = this.getCustomPIDs(manufacturer);

    if (!library) {
      throw new Error(`Manufacturer ${manufacturer} not found`);
    }

    const exportData = {
      ...library,
      customPIDs,
      exportedAt: new Date().toISOString(),
      version: '2.2.0'
    };

    return JSON.stringify(exportData, null, 2);
  }

  /**
   * Get manufacturer statistics
   */
  getManufacturerStatistics() {
    const stats = {};

    for (const [manufacturer, library] of this.libraries) {
      const pidCount = library.pids ? Object.keys(library.pids).length : 0;
      const vehicleCount = library.vehicleCompatibility ? Object.keys(library.vehicleCompatibility).length : 0;
      const customPIDCount = Object.keys(this.getCustomPIDs(manufacturer)).length;

      stats[manufacturer] = {
        totalPIDs: pidCount + customPIDCount,
        standardPIDs: pidCount,
        customPIDs: customPIDCount,
        supportedVehicles: vehicleCount,
        protocols: library.protocols || [],
        categories: library.pids ? 
          Array.from(new Set(Object.values(library.pids).map(pid => pid.category).filter(Boolean))) : []
      };
    }

    return stats;
  }

  /**
   * Get all supported manufacturers
   */
  getSupportedManufacturers() {
    return Array.from(this.libraries.keys()).map(manufacturer => {
      const library = this.libraries.get(manufacturer);
      return {
        name: manufacturer,
        displayName: library.manufacturer || manufacturer,
        subBrands: library.subBrands || library.brands || [],
        protocols: library.protocols || [],
        vehicleCount: library.vehicleCompatibility ? Object.keys(library.vehicleCompatibility).length : 0,
        pidCount: library.pids ? Object.keys(library.pids).length : 0
      };
    });
  }

  /**
   * Reset and reinitialize libraries
   */
  reset() {
    this.libraries.clear();
    this.compatibilityMatrix.clear();
    this.customPIDs.clear();
    this.validationRules.clear();
    
    this.initialize();
    console.log('Enhanced Manufacturer PID Libraries reset and reinitialized');
  }
}

module.exports = {
  EnhancedManufacturerPIDLibrary,
  FORD_PIDS,
  GM_PIDS,
  TOYOTA_PIDS,
  HONDA_PIDS,
  NISSAN_PIDS,
  CHRYSLER_PIDS
};