/**
 * Smart PID Auto-Discovery System
 * GaugeForge Phase 2.3 - Smart PID Features
 * 
 * Intelligent vehicle scanning system that automatically detects supported PIDs through:
 * - OBD-II standard PID availability scanning (Mode 01, 02, 09)
 * - Manufacturer-specific PID probing based on vehicle identification
 * - VIN decoding for enhanced compatibility detection
 * - Adaptive scanning strategies based on vehicle characteristics
 * - Performance-optimized discovery algorithms
 */

const EventEmitter = require('events');
const { EnhancedManufacturerPIDLibrary } = require('./enhanced-manufacturer-pid-library');
const { PIDResponseValidator } = require('./pid-response-validator');

/**
 * VIN decoder for enhanced vehicle identification
 */
class VINDecoder {
  constructor() {
    // Enhanced manufacturer codes - more comprehensive mapping
    this.manufacturerCodes = {
      // Ford Motor Company
      '1FA': 'Ford', '1FB': 'Ford', '1FC': 'Ford', '1FD': 'Ford', '1FE': 'Ford', '1FF': 'Ford',
      '1FG': 'Ford', '1FH': 'Ford', '1FJ': 'Ford', '1FK': 'Ford', '1FL': 'Ford', '1FM': 'Ford',
      '1FN': 'Ford', '1FP': 'Ford', '1FR': 'Ford', '1FS': 'Ford', '1FT': 'Ford', '1FU': 'Ford',
      '1FV': 'Ford', '1FW': 'Ford', '1FX': 'Ford', '1FY': 'Ford', '1FZ': 'Ford',
      '2FA': 'Ford Canada', '2FB': 'Ford Canada', '2FC': 'Ford Canada', '2FD': 'Ford Canada',
      '3FA': 'Ford Mexico', '3FB': 'Ford Mexico',
      
      // General Motors
      '1G1': 'General Motors (Chevrolet)', '1G2': 'General Motors (Pontiac)', '1G3': 'General Motors (Oldsmobile)', '1G4': 'General Motors (Buick)', '1G6': 'General Motors (Cadillac)',
      '1GC': 'General Motors (Chevrolet Truck)', '1GD': 'General Motors (GMC)', '1GE': 'General Motors (GMC)', '1GK': 'General Motors (GMC)', '1GT': 'General Motors (GMC)',
      '1GY': 'General Motors (Cadillac)', '1GZ': 'General Motors (Cadillac)',
      '2G1': 'General Motors (Chevrolet Canada)', '2G2': 'General Motors (Pontiac Canada)', '2G3': 'General Motors (Oldsmobile Canada)', '2G4': 'General Motors (Buick Canada)',
      '3G1': 'General Motors (Chevrolet Mexico)', '3G2': 'General Motors (Pontiac Mexico)', '3G4': 'General Motors (Buick Mexico)',
      
      // Honda/Acura
      '1HG': 'Honda', '1HH': 'Acura', '1HF': 'Honda', '1HL': 'Honda',
      '2HG': 'Honda Canada', '2HH': 'Acura Canada', '2HK': 'Honda Canada', '2HL': 'Honda Canada',
      'JH4': 'Acura', 'JH6': 'Honda', 'JHM': 'Honda', 'JHL': 'Honda',
      
      // Toyota/Lexus
      '1NX': 'Toyota', '2T1': 'Toyota', '2T2': 'Toyota', '2T3': 'Toyota',
      '4T1': 'Toyota USA', '4T2': 'Toyota USA', '4T3': 'Toyota USA', '4T4': 'Toyota USA',
      '5T3': 'Toyota Canada', '5T4': 'Toyota Canada',
      'JT2': 'Toyota', 'JT3': 'Toyota', 'JT4': 'Toyota', 'JT6': 'Toyota', 'JT7': 'Toyota',
      'JTD': 'Toyota', 'JTE': 'Toyota', 'JTF': 'Toyota', 'JTG': 'Toyota', 'JTH': 'Toyota',
      'JTJ': 'Toyota', 'JTK': 'Toyota', 'JTL': 'Toyota', 'JTM': 'Toyota', 'JTN': 'Toyota',
      
      // Nissan/Infiniti  
      '1N4': 'Nissan', '1N6': 'Nissan', '1NY': 'Infiniti',
      '3N1': 'Nissan Mexico', '3N6': 'Nissan Mexico', '3N8': 'Nissan Mexico',
      'JN1': 'Nissan', 'JN6': 'Nissan', 'JN8': 'Nissan', 'JNA': 'Infiniti', 'JNK': 'Infiniti',
      
      // Chrysler/Dodge/Jeep/Ram
      '1C3': 'Chrysler', '1C4': 'Chrysler', '1C6': 'Chrysler', '1C7': 'Chrysler',
      '1D3': 'Dodge', '1D4': 'Dodge', '1D7': 'Dodge', '1D8': 'Dodge',
      '1J4': 'Jeep', '1J8': 'Jeep', '1JC': 'Jeep',
      '2C3': 'Chrysler Canada', '2C4': 'Chrysler Canada', '2C8': 'Chrysler Canada',
      '2D3': 'Dodge Canada', '2D4': 'Dodge Canada', '2D8': 'Dodge Canada',
      
      // Hyundai/Kia
      'KMH': 'Hyundai', 'KMJ': 'Hyundai', 'KMK': 'Hyundai', 'KML': 'Hyundai',
      'KND': 'Kia', 'KNE': 'Kia', 'KNF': 'Kia', 'KNG': 'Kia', 'KNH': 'Kia',
      
      // Subaru
      '4S3': 'Subaru', '4S4': 'Subaru', '4S5': 'Subaru', '4S6': 'Subaru',
      'JF1': 'Subaru', 'JF2': 'Subaru', 'JF3': 'Subaru',
      
      // Mazda
      '1YV': 'Mazda', 'JM1': 'Mazda', 'JM3': 'Mazda', 'JM6': 'Mazda', 'JM7': 'Mazda',
      
      // Volkswagen/Audi
      '1VW': 'Volkswagen', 'WVW': 'Volkswagen', 'WV1': 'Volkswagen', 'WV2': 'Volkswagen',
      'WUA': 'Audi', 'WA1': 'Audi', 'WA2': 'Audi',
      
      // BMW
      'WBA': 'BMW', 'WBS': 'BMW', 'WBX': 'BMW', '4US': 'BMW USA',
      
      // Mercedes-Benz
      'WDB': 'Mercedes-Benz', 'WDC': 'Mercedes-Benz', 'WDD': 'Mercedes-Benz', 'WDF': 'Mercedes-Benz',
      '4JG': 'Mercedes-Benz USA', '5NP': 'Mercedes-Benz Canada'
    };

    this.modelYearCodes = {
      'A': 1980, 'B': 1981, 'C': 1982, 'D': 1983, 'E': 1984, 'F': 1985, 'G': 1986,
      'H': 1987, 'J': 1988, 'K': 1989, 'L': 1990, 'M': 1991, 'N': 1992, 'P': 1993,
      'R': 1994, 'S': 1995, 'T': 1996, 'V': 1997, 'W': 1998, 'X': 1999, 'Y': 2000,
      '1': 2001, '2': 2002, '3': 2003, '4': 2004, '5': 2005, '6': 2006, '7': 2007,
      '8': 2008, '9': 2009, 'A': 2010, 'B': 2011, 'C': 2012, 'D': 2013, 'E': 2014,
      'F': 2015, 'G': 2016, 'H': 2017, 'J': 2018, 'K': 2019, 'L': 2020, 'M': 2021,
      'N': 2022, 'P': 2023, 'R': 2024, 'S': 2025, 'T': 2026, 'V': 2027, 'W': 2028
    };
  }

  /**
   * Decode VIN to extract vehicle information
   */
  decodeVIN(vin) {
    if (!vin || vin.length !== 17) {
      throw new Error('Invalid VIN - must be 17 characters');
    }

    const vinUpper = vin.toUpperCase();
    
    const result = {
      vin: vinUpper,
      wmi: vinUpper.substring(0, 3),           // World Manufacturer Identifier
      vds: vinUpper.substring(3, 9),           // Vehicle Descriptor Section
      vis: vinUpper.substring(9, 17),          // Vehicle Identifier Section
      manufacturer: null,
      country: null,
      modelYear: null,
      assemblyPlant: vinUpper.charAt(10),
      serialNumber: vinUpper.substring(11, 17)
    };

    // Decode manufacturer - try exact WMI match first
    const wmi = vinUpper.substring(0, 3);
    result.manufacturer = this.manufacturerCodes[wmi] || null;
    
    // If no exact match, try 2-character prefixes for broader matching
    if (!result.manufacturer) {
      const wmiPrefix = vinUpper.substring(0, 2);
      const possibleMatches = Object.keys(this.manufacturerCodes)
        .filter(code => code.startsWith(wmiPrefix))
        .map(code => this.manufacturerCodes[code]);
      
      if (possibleMatches.length > 0) {
        // Take the most common/generic match
        result.manufacturer = possibleMatches[0];
      }
    }
    
    // Still no match? Try single character for very broad matching
    if (!result.manufacturer) {
      const firstChar = vinUpper.charAt(0);
      const singleCharMatches = Object.keys(this.manufacturerCodes)
        .filter(code => code.startsWith(firstChar))
        .map(code => this.manufacturerCodes[code]);
      
      if (singleCharMatches.length > 0) {
        result.manufacturer = singleCharMatches[0]; // Take full manufacturer name from first match
      } else {
        result.manufacturer = 'Unknown';
      }
    }

    // Decode country from first character
    const firstChar = vinUpper.charAt(0);
    if (['1', '4', '5'].includes(firstChar)) {
      result.country = 'United States';
    } else if (['2'].includes(firstChar)) {
      result.country = 'Canada';
    } else if (['3'].includes(firstChar)) {
      result.country = 'Mexico';
    } else if (firstChar === 'J') {
      result.country = 'Japan';
    } else if (['W', 'V', 'S'].includes(firstChar)) {
      result.country = 'Europe';
    } else if (['K', 'L'].includes(firstChar)) {
      result.country = 'South Korea';
    } else if (firstChar === '9') {
      result.country = 'Brazil';
    } else if (firstChar === '8') {
      result.country = 'Argentina';
    } else if (firstChar === '6') {
      result.country = 'Australia';
    } else {
      result.country = 'Unknown';
    }

    // Decode model year from 10th character
    const yearCode = vinUpper.charAt(9);
    result.modelYear = this.modelYearCodes[yearCode] || null;

    // Additional parsing for specific manufacturers (use includes() for flexible matching)
    const manufacturer = result.manufacturer;
    
    if (manufacturer.includes('Ford')) {
      result.fordSpecific = this.decodeFordVIN(vinUpper);
    } else if (['General Motors', 'Chevrolet', 'GMC', 'Buick', 'Cadillac', 'Pontiac', 'Oldsmobile'].some(m => manufacturer.includes(m))) {
      result.gmSpecific = this.decodeGMVIN(vinUpper);
    } else if (manufacturer.includes('Toyota') || manufacturer.includes('Lexus')) {
      result.toyotaSpecific = this.decodeToyotaVIN(vinUpper);
    } else if (manufacturer.includes('Honda') || manufacturer.includes('Acura')) {
      result.hondaSpecific = this.decodeHondaVIN(vinUpper);
    }

    result.isValid = true;

    return result;
  }

  /**
   * Ford-specific VIN decoding
   */
  decodeFordVIN(vin) {
    const engineCode = vin.charAt(7);
    const bodyStyle = vin.charAt(5);
    
    const engineTypes = {
      '2': 'I4 2.0L EcoBoost',
      '3': 'I4 2.3L EcoBoost',
      'F': 'V6 3.5L EcoBoost',
      'G': 'V8 5.0L Coyote',
      'H': 'V8 5.4L Triton',
      'R': 'V8 6.2L Boss',
      'S': 'V8 Supercharged'
    };

    return {
      engineCode,
      engineType: engineTypes[engineCode] || 'Unknown',
      bodyStyle,
      isEcoBoost: ['2', '3', 'F'].includes(engineCode),
      isSupercharged: engineCode === 'S'
    };
  }

  /**
   * GM-specific VIN decoding
   */
  decodeGMVIN(vin) {
    const engineCode = vin.charAt(7);
    const series = vin.charAt(4);

    const engineTypes = {
      'A': 'V8 6.2L LS3',
      'E': 'V8 6.2L LSA Supercharged',
      'J': 'V8 6.2L LT1',
      'K': 'V8 5.3L L83',
      'L': 'V8 6.2L LT4 Supercharged',
      'M': 'V8 6.2L LT5 Supercharged'
    };

    return {
      engineCode,
      engineType: engineTypes[engineCode] || 'Unknown',
      series,
      isSupercharged: ['E', 'L', 'M'].includes(engineCode),
      isPerformance: ['A', 'E', 'J', 'L', 'M'].includes(engineCode)
    };
  }

  /**
   * Honda/Acura-specific VIN decoding
   */
  decodeHondaVIN(vin) {
    const engineCode = vin.charAt(7);
    const bodyStyle = vin.charAt(5);
    
    const engineTypes = {
      '1': 'L15 1.5L Turbo',
      '2': 'K20 2.0L VTEC',
      '3': 'K24 2.4L VTEC',
      '4': 'J35 3.5L V6',
      '5': 'J37 3.7L V6',
      '6': 'C30 3.0L V6 Hybrid',
      '7': 'C35 3.5L V6 Hybrid',
      'A': 'D17 1.7L',
      'B': 'R18 1.8L',
      'C': 'R20 2.0L',
      'D': 'K23 2.3L VTEC'
    };

    return {
      engineCode,
      engineType: engineTypes[engineCode] || 'Unknown',
      bodyStyle,
      isVTEC: ['2', '3', 'D'].includes(engineCode),
      isTurbo: ['1'].includes(engineCode),
      isHybrid: ['6', '7'].includes(engineCode)
    };
  }

  /**
   * Toyota-specific VIN decoding
   */
  decodeToyotaVIN(vin) {
    const engineCode = vin.charAt(7);
    const hybridIndicator = vin.charAt(6);

    const engineTypes = {
      'A': '2.5L I4',
      'B': '3.5L V6',
      'C': '2.0L I4 Hybrid',
      'D': '2.5L I4 Hybrid',
      'E': '3.5L V6 Hybrid'
    };

    return {
      engineCode,
      engineType: engineTypes[engineCode] || 'Unknown',
      isHybrid: ['C', 'D', 'E'].includes(engineCode) || hybridIndicator === 'H',
      hybridSystem: ['C', 'D', 'E'].includes(engineCode) ? 'Toyota Hybrid Synergy Drive' : null
    };
  }

  /**
   * Identify vehicle by VIN (main method for tests)
   */
  identifyVehicle(vin) {
    try {
      if (!vin || typeof vin !== 'string' || vin.length !== 17) {
        return null;
      }

      const vinData = this.decodeVIN(vin);
      if (!vinData || !vinData.isValid) {
        return null;
      }

      return {
        vin: vin.toUpperCase(),
        manufacturer: vinData.manufacturer,
        year: vinData.modelYear,
        wmi: vinData.wmi,
        vds: vinData.vds,
        checkDigit: vinData.checkDigit,
        isValid: vinData.isValid,
        obd2Compliant: vinData.modelYear >= 1996,
        recommendedProtocol: this.getRecommendedProtocol(vinData.manufacturer, vinData.modelYear)
      };
    } catch (error) {
      console.error('VIN identification error:', error);
      return null;
    }
  }

  /**
   * Get recommended OBD protocol based on manufacturer and year
   */
  getRecommendedProtocol(manufacturer, year) {
    if (year < 1996) return 'NON_OBD2';
    if (year < 2008) {
      if (manufacturer.includes('Ford')) return 'ISO_14230_SLOW';
      if (manufacturer.includes('Chevrolet') || manufacturer.includes('GM')) return 'ISO_15765_250';
      return 'ISO_9141';
    }
    return 'ISO_15765_500';
  }
}

/**
 * Smart PID Auto-Discovery Engine
 */
class SmartPIDAutoDiscovery extends EventEmitter {
  constructor(obdManager, options = {}) {
    super();

    this.obdManager = obdManager;
    this.manufacturerLibrary = new EnhancedManufacturerPIDLibrary();
    this.validator = new PIDResponseValidator();
    this.vinDecoder = new VINDecoder();

    this.options = {
      timeoutDuration: options.timeoutDuration || 2000,
      maxConcurrentScans: options.maxConcurrentScans || 3,
      enableManufacturerScanning: options.enableManufacturerScanning !== false,
      enableVINDecoding: options.enableVINDecoding !== false,
      enableAdaptiveScanning: options.enableAdaptiveScanning !== false,
      scanRetryAttempts: options.scanRetryAttempts || 2,
      ...options
    };

    // Discovery state
    this.discoveryState = {
      isScanning: false,
      vehicleInfo: null,
      supportedPIDs: new Set(),
      unsupportedPIDs: new Set(),
      manufacturerPIDs: new Set(),
      scanProgress: 0,
      totalPIDsToScan: 0,
      currentPhase: 'idle',
      startTime: null,
      estimatedCompletion: null
    };

    // Performance tracking
    this.scanMetrics = {
      totalScanTime: 0,
      pidsScanned: 0,
      pidsSupported: 0,
      averageResponseTime: 0,
      errorCount: 0,
      retryCount: 0,
      phaseTimes: {},
      scanHistory: []
    };

    console.log('Smart PID Auto-Discovery System initialized');
  }

  /**
   * Discover PIDs for a specific VIN (simplified interface for tests)
   */
  discoverPIDs(vin) {
    try {
      const vehicleInfo = this.vinDecoder.identifyVehicle(vin);
      if (!vehicleInfo) {
        return [];
      }

      // Get standard PIDs for the vehicle
      const standardPIDs = [
        { code: '010C', name: 'Engine RPM', priority: 'high' },
        { code: '010D', name: 'Vehicle Speed', priority: 'high' },
        { code: '0104', name: 'Engine Load', priority: 'medium' },
        { code: '0105', name: 'Coolant Temperature', priority: 'high' }
      ];

      // Add manufacturer-specific PIDs if available
      const manufacturerPIDs = this.manufacturerLibrary.getManufacturerPIDs(vehicleInfo.manufacturer);
      
      const allPIDs = [...standardPIDs];
      manufacturerPIDs.slice(0, 10).forEach(pid => {
        allPIDs.push({
          code: pid.code,
          name: pid.name,
          priority: 'medium'
        });
      });

      return allPIDs;
    } catch (error) {
      console.error('PID discovery error:', error);
      return [];
    }
  }

  /**
   * Start comprehensive vehicle and PID discovery
   */
  async startAutoDiscovery(vehicleInfo = null) {
    if (this.discoveryState.isScanning) {
      throw new Error('Discovery already in progress');
    }

    try {
      this.discoveryState.isScanning = true;
      this.discoveryState.startTime = Date.now();
      this.discoveryState.currentPhase = 'initializing';
      this.scanMetrics.errorCount = 0;
      this.scanMetrics.retryCount = 0;

      this.emit('discoveryStarted', { vehicleInfo });

      // Phase 1: Vehicle Identification
      const identifiedVehicle = await this.identifyVehicle(vehicleInfo);
      this.discoveryState.vehicleInfo = identifiedVehicle;
      this.emit('vehicleIdentified', identifiedVehicle);

      // Validate that vehicle identification produced useful results
      if (!identifiedVehicle.vin && (!identifiedVehicle.manufacturer || identifiedVehicle.manufacturer === 'Unknown')) {
        throw new Error('Vehicle identification failed: unable to determine VIN or manufacturer. Check OBD adapter connection.');
      }

      // Phase 2: Standard OBD-II PID Discovery
      this.discoveryState.currentPhase = 'standard_pids';
      const standardPIDs = await this.discoverStandardPIDs();
      this.emit('standardPIDsDiscovered', standardPIDs);

      // Phase 3: Manufacturer-Specific PID Discovery
      if (this.options.enableManufacturerScanning && identifiedVehicle.manufacturer) {
        this.discoveryState.currentPhase = 'manufacturer_pids';
        const manufacturerPIDs = await this.discoverManufacturerPIDs(identifiedVehicle);
        this.emit('manufacturerPIDsDiscovered', manufacturerPIDs);
      }

      // Phase 4: Adaptive PID Discovery (based on detected capabilities)
      if (this.options.enableAdaptiveScanning) {
        this.discoveryState.currentPhase = 'adaptive_scanning';
        const adaptivePIDs = await this.performAdaptiveScanning(identifiedVehicle);
        this.emit('adaptivePIDsDiscovered', adaptivePIDs);
      }

      // Phase 5: Finalize Discovery Results
      const discoveryResults = this.finalizeDiscovery();

      this.discoveryState.isScanning = false;
      this.discoveryState.currentPhase = 'completed';

      this.emit('discoveryCompleted', discoveryResults);
      return discoveryResults;

    } catch (error) {
      this.discoveryState.isScanning = false;
      this.discoveryState.currentPhase = 'error';
      this.scanMetrics.errorCount++;

      this.emit('discoveryError', error);
      throw error;
    }
  }

  /**
   * Identify vehicle through VIN and OBD queries
   */
  async identifyVehicle(providedInfo = null) {
    const phaseStartTime = Date.now();
    
    try {
      const vehicleInfo = {
        manufacturer: null,
        model: null,
        year: null,
        engine: null,
        features: [],
        vin: null,
        vinDecoded: null,
        obdProtocol: null,
        ecuCount: 1,
        ...providedInfo
      };

      // Try to get VIN if not provided - use multiple attempts with different approaches
      if (!vehicleInfo.vin && this.options.enableVINDecoding) {
        try {
          // Primary approach: Mode 09, PID 02
          let vinResponse = await this.queryPIDWithTimeout('0902', 5000); // Longer timeout for VIN
          
          if (!vinResponse.success) {
            console.warn('Primary VIN query failed, trying alternative format...');
            // Alternative approach: Some adapters need different format
            vinResponse = await this.queryPIDWithTimeout('09 02', 5000);
          }
          
          if (!vinResponse.success) {
            console.warn('Alternative VIN query failed, trying with spaces...');
            // Some adapters are sensitive to spacing
            vinResponse = await this.queryPIDWithTimeout('09 02', 5000);
          }

          if (vinResponse.success && vinResponse.response) {
            try {
              vehicleInfo.vin = this.parseVINFromResponse(vinResponse.response);
              
              if (vehicleInfo.vin && vehicleInfo.vin.length === 17) {
                vehicleInfo.vinDecoded = this.vinDecoder.decodeVIN(vehicleInfo.vin);
                
                // Update vehicle info from VIN
                if (vehicleInfo.vinDecoded.manufacturer !== 'Unknown') {
                  vehicleInfo.manufacturer = vehicleInfo.vinDecoded.manufacturer;
                  console.log(`Vehicle identified as: ${vehicleInfo.manufacturer}`);
                }
                if (vehicleInfo.vinDecoded.modelYear) {
                  vehicleInfo.year = vehicleInfo.vinDecoded.modelYear;
                  console.log(`Model year identified: ${vehicleInfo.year}`);
                }
                
                // Extract additional info from VIN
                if (vehicleInfo.vinDecoded.fordSpecific) {
                  vehicleInfo.engine = vehicleInfo.vinDecoded.fordSpecific.engineType;
                  if (vehicleInfo.vinDecoded.fordSpecific.isEcoBoost) {
                    vehicleInfo.features.push('EcoBoost');
                  }
                  if (vehicleInfo.vinDecoded.fordSpecific.isSupercharged) {
                    vehicleInfo.features.push('Supercharged');
                  }
                } else if (vehicleInfo.vinDecoded.gmSpecific) {
                  vehicleInfo.engine = vehicleInfo.vinDecoded.gmSpecific.engineType;
                  if (vehicleInfo.vinDecoded.gmSpecific.isSupercharged) {
                    vehicleInfo.features.push('Supercharged');
                  }
                  if (vehicleInfo.vinDecoded.gmSpecific.isPerformance) {
                    vehicleInfo.features.push('Performance');
                  }
                } else if (vehicleInfo.vinDecoded.toyotaSpecific) {
                  vehicleInfo.engine = vehicleInfo.vinDecoded.toyotaSpecific.engineType;
                  if (vehicleInfo.vinDecoded.toyotaSpecific.isHybrid) {
                    vehicleInfo.features.push('Hybrid');
                  }
                } else if (vehicleInfo.vinDecoded.hondaSpecific) {
                  vehicleInfo.engine = vehicleInfo.vinDecoded.hondaSpecific.engineType;
                  if (vehicleInfo.vinDecoded.hondaSpecific.isVTEC) {
                    vehicleInfo.features.push('VTEC');
                  }
                  if (vehicleInfo.vinDecoded.hondaSpecific.isTurbo) {
                    vehicleInfo.features.push('Turbo');
                  }
                  if (vehicleInfo.vinDecoded.hondaSpecific.isHybrid) {
                    vehicleInfo.features.push('Hybrid');
                  }
                }
                
              } else {
                console.warn('Invalid VIN length or format after parsing');
              }
            } catch (parseError) {
              console.warn('VIN parsing failed:', parseError.message);
              vehicleInfo.vin = null; // Reset to null if parsing failed
            }
          } else {
            console.warn('VIN query returned unsuccessful response or no data');
          }
        } catch (error) {
          console.warn('VIN retrieval failed:', error.message);
        }
      }

      // Detect OBD protocol
      try {
        const protocolInfo = await this.detectOBDProtocol();
        vehicleInfo.obdProtocol = protocolInfo;
        console.log(`OBD Protocol detected: ${protocolInfo.protocol}`);
      } catch (error) {
        console.warn('Protocol detection failed:', error.message);
      }

      // Try to get additional vehicle info from standard PIDs
      try {
        // ECU Name (if available) - Mode 09, PID 0A
        const ecuNameResponse = await this.queryPIDWithTimeout('090A');
        if (ecuNameResponse.success) {
          vehicleInfo.ecuName = this.parseASCIIResponse(ecuNameResponse.response);
        }

        // Calibration ID - Mode 09, PID 04  
        const calIdResponse = await this.queryPIDWithTimeout('0904');
        if (calIdResponse.success) {
          vehicleInfo.calibrationId = this.parseASCIIResponse(calIdResponse.response);
        }

        // CVN (Calibration Verification Number) - Mode 09, PID 06
        const cvnResponse = await this.queryPIDWithTimeout('0906');
        if (cvnResponse.success) {
          vehicleInfo.cvn = this.parseHexResponse(cvnResponse.response);
        }

        // In-use Performance Tracking - Mode 09, PID 08
        const performanceResponse = await this.queryPIDWithTimeout('0908');
        if (performanceResponse.success) {
          vehicleInfo.performanceTracking = this.parseHexResponse(performanceResponse.response);
        }
      } catch (error) {
        console.warn('Additional vehicle info retrieval failed:', error.message);
      }

      // If we still don't have manufacturer info, try to infer from OBD responses
      if (!vehicleInfo.manufacturer || vehicleInfo.manufacturer === 'Unknown') {
        vehicleInfo.manufacturer = await this.inferManufacturerFromOBD();
      }

      // Enhance with manufacturer library compatibility
      if (vehicleInfo.manufacturer && vehicleInfo.manufacturer !== 'Unknown') {
        try {
          const compatibility = this.manufacturerLibrary.checkVehicleCompatibility(
            vehicleInfo.manufacturer,
            vehicleInfo.model || 'Unknown',
            vehicleInfo.year || 2020,
            vehicleInfo.engine || 'Unknown',
            vehicleInfo.features
          );

          if (compatibility && compatibility.compatible) {
            vehicleInfo.manufacturerCompatibility = compatibility;
            console.log(`Manufacturer compatibility confirmed for ${vehicleInfo.manufacturer}`);
          } else {
            console.log(`No specific compatibility info for ${vehicleInfo.manufacturer}`);
          }
        } catch (compatError) {
          console.warn('Manufacturer compatibility check failed:', compatError.message);
        }
      }

      this.scanMetrics.phaseTimes.vehicleIdentification = Date.now() - phaseStartTime;
      return vehicleInfo;

    } catch (error) {
      this.scanMetrics.phaseTimes.vehicleIdentification = Date.now() - phaseStartTime;
      throw new Error(`Vehicle identification failed: ${error.message}`);
    }
  }

  /**
   * Attempt to infer manufacturer from OBD response patterns
   */
  async inferManufacturerFromOBD() {
    try {
      // Test a few standard PIDs and look for manufacturer-specific response patterns
      const rpmResponse = await this.queryPIDWithTimeout('010C');
      const speedResponse = await this.queryPIDWithTimeout('010D');
      
      // Some manufacturers have distinctive response formats
      if (rpmResponse.success && speedResponse.success) {
        const rpmData = rpmResponse.response.replace(/\s/g, '');
        const speedData = speedResponse.response.replace(/\s/g, '');
        
        // Ford typically has specific header patterns
        if (rpmData.includes('7E8') || speedData.includes('7E8')) {
          return 'Ford';
        }
        
        // GM often uses different headers
        if (rpmData.includes('7E0') || speedData.includes('7E0')) {
          return 'General Motors';
        }
        
        // Toyota has its own patterns
        if (rpmData.includes('7E1') || speedData.includes('7E1')) {
          return 'Toyota';
        }
      }
      
      return 'Unknown';
    } catch (error) {
      console.warn('Manufacturer inference failed:', error.message);
      return 'Unknown';
    }
  }

  /**
   * Parse hex response for calibration and other hex data
   */
  parseHexResponse(response) {
    const cleanResponse = response.replace(/\s/g, '').toUpperCase();
    // Skip mode and PID headers (6 characters) and return hex data
    return cleanResponse.substring(6);
  }

  /**
   * Discover supported standard OBD-II PIDs
   */
  async discoverStandardPIDs() {
    const phaseStartTime = Date.now();
    const supportedPIDs = new Set();

    try {
      // Query supported PIDs ranges
      const pidRanges = [
        { query: '0100', start: 0x01, end: 0x20 },  // PIDs 01-20
        { query: '0120', start: 0x21, end: 0x40 },  // PIDs 21-40
        { query: '0140', start: 0x41, end: 0x60 },  // PIDs 41-60
        { query: '0160', start: 0x61, end: 0x80 },  // PIDs 61-80
        { query: '0180', start: 0x81, end: 0xA0 },  // PIDs 81-A0
        { query: '01A0', start: 0xA1, end: 0xC0 },  // PIDs A1-C0
        { query: '01C0', start: 0xC1, end: 0xE0 }   // PIDs C1-E0
      ];

      for (const range of pidRanges) {
        try {
          const response = await this.queryPIDWithTimeout(range.query);
          if (response.success) {
            const supportMap = this.parsePIDSupportResponse(response.response);
            for (let i = 0; i < 32; i++) {
              if (supportMap & (1 << (31 - i))) {
                const pidNumber = range.start + i;
                const pidCode = `01${pidNumber.toString(16).padStart(2, '0').toUpperCase()}`;
                supportedPIDs.add(pidCode);
                this.discoveryState.supportedPIDs.add(pidCode);
              }
            }
          }
        } catch (error) {
          console.warn(`Failed to query PID range ${range.query}:`, error.message);
        }
      }

      this.scanMetrics.phaseTimes.standardPIDs = Date.now() - phaseStartTime;
      this.scanMetrics.pidsSupported += supportedPIDs.size;

      return Array.from(supportedPIDs);

    } catch (error) {
      this.scanMetrics.phaseTimes.standardPIDs = Date.now() - phaseStartTime;
      throw new Error(`Standard PID discovery failed: ${error.message}`);
    }
  }

  /**
   * Discover manufacturer-specific PIDs
   */
  async discoverManufacturerPIDs(vehicleInfo) {
    const phaseStartTime = Date.now();
    const manufacturerPIDs = new Set();

    try {
      if (!vehicleInfo.manufacturer) {
        return Array.from(manufacturerPIDs);
      }

      // Get manufacturer-specific PIDs to test
      const manufacturerLib = this.manufacturerLibrary.getManufacturerPIDs(vehicleInfo.manufacturer);
      if (!manufacturerLib || Object.keys(manufacturerLib).length === 0) {
        console.warn(`No manufacturer PIDs available for ${vehicleInfo.manufacturer}`);
        return Array.from(manufacturerPIDs);
      }

      // Filter PIDs based on vehicle compatibility
      let compatiblePIDs = [];
      if (vehicleInfo.manufacturerCompatibility && vehicleInfo.manufacturerCompatibility.supportedPIDs) {
        compatiblePIDs = vehicleInfo.manufacturerCompatibility.supportedPIDs;
      } else {
        // Get all PIDs if no specific compatibility info
        compatiblePIDs = this.manufacturerLibrary.getCompatiblePIDs(
          vehicleInfo.manufacturer,
          vehicleInfo.features || [],
          vehicleInfo.engine || 'Unknown'
        );
      }

      // Test each compatible PID
      this.discoveryState.totalPIDsToScan = compatiblePIDs.length;
      let scannedCount = 0;

      for (const pidInfo of compatiblePIDs) {
        try {
          // Create manufacturer-specific query format
          const pidCode = this.formatManufacturerPIDCode(vehicleInfo.manufacturer, pidInfo.pidCode);
          
          const response = await this.queryPIDWithTimeout(pidCode);
          if (response.success) {
            // Validate response using manufacturer-specific rules
            const isValid = await this.validateManufacturerPIDResponse(
              pidInfo,
              response.response,
              vehicleInfo.manufacturer
            );

            if (isValid) {
              manufacturerPIDs.add(pidInfo.pidCode);
              this.discoveryState.manufacturerPIDs.add(pidInfo.pidCode);
              
              this.emit('pidDiscovered', {
                pidCode: pidInfo.pidCode,
                name: pidInfo.name,
                manufacturer: vehicleInfo.manufacturer,
                category: pidInfo.category
              });
            }
          }
        } catch (error) {
          this.discoveryState.unsupportedPIDs.add(pidInfo.pidCode);
          console.debug(`PID ${pidInfo.pidCode} not supported:`, error.message);
        }

        scannedCount++;
        this.discoveryState.scanProgress = (scannedCount / compatiblePIDs.length) * 100;
        this.emit('scanProgress', {
          progress: this.discoveryState.scanProgress,
          scanned: scannedCount,
          total: compatiblePIDs.length,
          currentPID: pidInfo.pidCode
        });
      }

      this.scanMetrics.phaseTimes.manufacturerPIDs = Date.now() - phaseStartTime;
      this.scanMetrics.pidsSupported += manufacturerPIDs.size;

      return Array.from(manufacturerPIDs);

    } catch (error) {
      this.scanMetrics.phaseTimes.manufacturerPIDs = Date.now() - phaseStartTime;
      throw new Error(`Manufacturer PID discovery failed: ${error.message}`);
    }
  }

  /**
   * Perform adaptive scanning based on detected vehicle capabilities
   */
  async performAdaptiveScanning(vehicleInfo) {
    const phaseStartTime = Date.now();
    const adaptivePIDs = new Set();

    try {
      // Analyze discovered PIDs to infer additional capabilities
      const capabilities = this.analyzeVehicleCapabilities(vehicleInfo);
      
      // Test PIDs based on inferred capabilities
      const candidatePIDs = this.generateAdaptivePIDCandidates(capabilities, vehicleInfo);

      for (const pidCandidate of candidatePIDs) {
        try {
          const response = await this.queryPIDWithTimeout(pidCandidate.pidCode);
          if (response.success) {
            const isValid = await this.validateAdaptivePIDResponse(pidCandidate, response.response);
            
            if (isValid) {
              adaptivePIDs.add(pidCandidate.pidCode);
              this.emit('adaptivePidDiscovered', pidCandidate);
            }
          }
        } catch (error) {
          // Expected for many adaptive candidates
          console.debug(`Adaptive PID ${pidCandidate.pidCode} not supported`);
        }
      }

      this.scanMetrics.phaseTimes.adaptiveScanning = Date.now() - phaseStartTime;
      return Array.from(adaptivePIDs);

    } catch (error) {
      this.scanMetrics.phaseTimes.adaptiveScanning = Date.now() - phaseStartTime;
      throw new Error(`Adaptive scanning failed: ${error.message}`);
    }
  }

  /**
   * Analyze vehicle capabilities from discovered PIDs
   */
  analyzeVehicleCapabilities(vehicleInfo) {
    const capabilities = {
      hasTurbo: false,
      hasHybrid: false,
      hasAWD: false,
      hasManualTransmission: false,
      hasAutomaticTransmission: false,
      hasDieselEngine: false,
      hasPerformancePackage: false,
      estimatedEngineSize: null,
      supportedModes: []
    };

    // Analyze from VIN if available
    if (vehicleInfo.vinDecoded) {
      if (vehicleInfo.vinDecoded.fordSpecific) {
        capabilities.hasTurbo = vehicleInfo.vinDecoded.fordSpecific.isEcoBoost;
        capabilities.hasPerformancePackage = vehicleInfo.vinDecoded.fordSpecific.isSupercharged;
      }
      
      if (vehicleInfo.vinDecoded.gmSpecific) {
        capabilities.hasPerformancePackage = vehicleInfo.vinDecoded.gmSpecific.isPerformance;
      }
      
      if (vehicleInfo.vinDecoded.toyotaSpecific) {
        capabilities.hasHybrid = vehicleInfo.vinDecoded.toyotaSpecific.isHybrid;
      }
    }

    // Analyze from supported standard PIDs
    for (const pidCode of this.discoveryState.supportedPIDs) {
      switch (pidCode) {
        case '010B': // Manifold pressure - indicates turbo potential
          capabilities.hasTurbo = true;
          break;
        case '015C': // Engine oil temperature - performance package indicator
          capabilities.hasPerformancePackage = true;
          break;
        case '015D': // Fuel injection timing - diesel indicator
          capabilities.hasDieselEngine = true;
          break;
      }
    }

    // Analyze from manufacturer PIDs
    for (const pidCode of this.discoveryState.manufacturerPIDs) {
      // This would be expanded based on specific manufacturer PID meanings
      if (pidCode.includes('TURBO') || pidCode.includes('BOOST')) {
        capabilities.hasTurbo = true;
      }
      if (pidCode.includes('HYBRID') || pidCode.includes('ELECTRIC')) {
        capabilities.hasHybrid = true;
      }
      if (pidCode.includes('AWD') || pidCode.includes('4WD')) {
        capabilities.hasAWD = true;
      }
    }

    return capabilities;
  }

  /**
   * Generate candidate PIDs for adaptive scanning
   */
  generateAdaptivePIDCandidates(capabilities, vehicleInfo) {
    const candidates = [];

    // Turbo-related PIDs
    if (capabilities.hasTurbo) {
      candidates.push(
        { pidCode: '22F001', name: 'Boost Pressure', category: 'Engine Performance' },
        { pidCode: '22F002', name: 'Intercooler Temperature', category: 'Engine Performance' },
        { pidCode: '22F003', name: 'Wastegate Position', category: 'Engine Performance' }
      );
    }

    // Hybrid-related PIDs
    if (capabilities.hasHybrid) {
      candidates.push(
        { pidCode: '22E001', name: 'Hybrid Battery Voltage', category: 'Hybrid System' },
        { pidCode: '22E002', name: 'Electric Motor Power', category: 'Hybrid System' },
        { pidCode: '22E003', name: 'Battery Temperature', category: 'Hybrid System' }
      );
    }

    // AWD-related PIDs
    if (capabilities.hasAWD) {
      candidates.push(
        { pidCode: '22D001', name: 'Transfer Case Status', category: 'Drivetrain' },
        { pidCode: '22D002', name: 'Front/Rear Torque Split', category: 'Drivetrain' }
      );
    }

    // Performance package PIDs
    if (capabilities.hasPerformancePackage) {
      candidates.push(
        { pidCode: '22P001', name: 'Launch Control Status', category: 'Performance' },
        { pidCode: '22P002', name: 'Track Mode Settings', category: 'Performance' },
        { pidCode: '22P003', name: 'Suspension Settings', category: 'Performance' }
      );
    }

    return candidates;
  }

  /**
   * Finalize discovery results with comprehensive analysis
   */
  finalizeDiscovery() {
    const endTime = Date.now();
    const totalTime = endTime - this.discoveryState.startTime;

    const results = {
      vehicleInfo: this.discoveryState.vehicleInfo,
      discoveryMetrics: {
        totalTime,
        ...this.scanMetrics,
        supportedPIDsCount: this.discoveryState.supportedPIDs.size,
        manufacturerPIDsCount: this.discoveryState.manufacturerPIDs.size,
        unsupportedPIDsCount: this.discoveryState.unsupportedPIDs.size
      },
      supportedPIDs: {
        standard: Array.from(this.discoveryState.supportedPIDs),
        manufacturer: Array.from(this.discoveryState.manufacturerPIDs),
        all: Array.from(new Set([
          ...this.discoveryState.supportedPIDs,
          ...this.discoveryState.manufacturerPIDs
        ]))
      },
      capabilities: this.analyzeVehicleCapabilities(this.discoveryState.vehicleInfo),
      recommendations: this.generateRecommendations()
    };

    // Store in scan history
    this.scanMetrics.scanHistory.push({
      timestamp: endTime,
      vehicleInfo: this.discoveryState.vehicleInfo,
      supportedCount: results.supportedPIDs.all.length,
      totalTime
    });

    // Keep only last 10 scans in history
    if (this.scanMetrics.scanHistory.length > 10) {
      this.scanMetrics.scanHistory.shift();
    }

    return results;
  }

  /**
   * Generate recommendations based on discovery results
   */
  generateRecommendations() {
    const recommendations = [];

    // Check for important missing PIDs
    const criticalPIDs = ['010C', '010D', '0105', '0104']; // RPM, Speed, Coolant Temp, Load
    const missingSritical = criticalPIDs.filter(pid => !this.discoveryState.supportedPIDs.has(pid));
    
    if (missingSritical.length > 0) {
      recommendations.push({
        type: 'warning',
        message: `Critical PIDs not supported: ${missingSritical.join(', ')}`,
        action: 'Verify OBD adapter compatibility'
      });
    }

    // Check for performance optimization opportunities
    if (this.discoveryState.supportedPIDs.size > 50) {
      recommendations.push({
        type: 'optimization',
        message: 'Large number of supported PIDs detected',
        action: 'Consider using intelligent polling to optimize performance'
      });
    }

    // Check for manufacturer-specific opportunities
    if (this.discoveryState.manufacturerPIDs.size === 0 && this.discoveryState.vehicleInfo.manufacturer) {
      recommendations.push({
        type: 'enhancement',
        message: 'No manufacturer PIDs discovered',
        action: 'Try advanced scanning modes or updated PID libraries'
      });
    }

    return recommendations;
  }

  /**
   * Utility methods
   */

  async queryPIDWithTimeout(pidCode, timeout = null) {
    const timeoutDuration = timeout || this.options.timeoutDuration;
    
    return new Promise((resolve, reject) => {
      const timer = setTimeout(() => {
        reject(new Error(`Query timeout for PID ${pidCode}`));
      }, timeoutDuration);

      // Use Enhanced OBD Manager's readPID method
      this.obdManager.readPID(pidCode)
        .then(response => {
          clearTimeout(timer);
          // Convert to expected format
          resolve({
            success: response.success,
            response: response.data || response.response,
            error: response.error
          });
        })
        .catch(error => {
          clearTimeout(timer);
          reject(error);
        });
    });
  }

  parsePIDSupportResponse(response) {
    // Parse 4-byte response indicating supported PIDs
    const cleanResponse = response.replace(/\s/g, '').toUpperCase();
    const dataBytes = cleanResponse.substring(4); // Skip mode and PID (2 bytes = 4 hex chars)
    
    let supportMap = 0;
    for (let i = 0; i < 8; i += 2) {
      const byte = parseInt(dataBytes.substring(i, i + 2), 16);
      supportMap = (supportMap << 8) | byte;
    }
    
    return supportMap;
  }

  parseVINFromResponse(response) {
    // Parse VIN from Mode 09 PID 02 response
    // Handles both single-frame and multi-frame responses
    if (!response || response.length < 10) {
      throw new Error('Invalid VIN response: too short');
    }
    
    const cleanResponse = response.replace(/\s/g, '').toUpperCase();
    let vin = '';
    
    // Check for multi-frame response (starts with frame index)
    if (cleanResponse.startsWith('4902')) {
      // Multi-frame response format: 49 02 [frame_data]
      // Each frame may have different format, need to handle all frames
      return this.parseMultiFrameVIN(cleanResponse);
    } else if (cleanResponse.includes('4902')) {
      // Single consolidated response
      const vinStart = cleanResponse.indexOf('4902') + 4;
      const vinData = cleanResponse.substring(vinStart);
      
      // Skip any additional frame markers and extract ASCII
      for (let i = 0; i < vinData.length && vin.length < 17; i += 2) {
        const hexByte = vinData.substring(i, i + 2);
        if (hexByte.length === 2) {
          const byte = parseInt(hexByte, 16);
          // Only add printable ASCII characters
          if (byte >= 32 && byte <= 126 && byte !== 0) {
            vin += String.fromCharCode(byte);
          }
        }
      }
    }
    
    vin = vin.trim();
    
    // Validate VIN length and format
    if (vin.length !== 17) {
      throw new Error(`Invalid VIN length: ${vin.length}, expected 17. VIN: ${vin}`);
    }
    
    // Basic VIN format validation (no I, O, Q characters)
    if (/[IOQ]/.test(vin)) {
      throw new Error(`Invalid VIN format: contains prohibited characters (I, O, Q). VIN: ${vin}`);
    }
    
    // Validate VIN checksum (9th character)
    if (!this.validateVINChecksum(vin)) {
      console.warn(`VIN checksum validation failed for VIN: ${vin}`);
      // Don't throw error as some vehicles may have non-standard checksums
    }
    
    return vin;
  }

  parseMultiFrameVIN(response) {
    // Handle multi-frame VIN responses
    // Format: 4902[01][VIN_BYTES] or similar
    let vin = '';
    const cleanResponse = response.replace(/\s/g, '').toUpperCase();
    
    // Look for the start of VIN data after mode/PID headers
    let startIndex = cleanResponse.indexOf('4902');
    if (startIndex === -1) {
      throw new Error('Invalid multi-frame VIN response: missing mode 49 PID 02');
    }
    
    // Skip mode and PID (4 chars) and any frame counter (2 chars)
    startIndex += 4;
    if (cleanResponse.length > startIndex + 2) {
      const nextByte = cleanResponse.substring(startIndex, startIndex + 2);
      // If it looks like a frame counter (00, 01, etc.), skip it
      if (/^0[0-9A-F]$/.test(nextByte)) {
        startIndex += 2;
      }
    }
    
    // Extract ASCII bytes
    for (let i = startIndex; i < cleanResponse.length && vin.length < 17; i += 2) {
      const hexByte = cleanResponse.substring(i, i + 2);
      if (hexByte.length === 2) {
        const byte = parseInt(hexByte, 16);
        if (byte >= 32 && byte <= 126 && byte !== 0) {
          vin += String.fromCharCode(byte);
        }
      }
    }
    
    return vin.trim();
  }

  validateVINChecksum(vin) {
    if (vin.length !== 17) return false;
    
    const weights = [8, 7, 6, 5, 4, 3, 2, 10, 0, 9, 8, 7, 6, 5, 4, 3, 2];
    const values = {
      'A': 1, 'B': 2, 'C': 3, 'D': 4, 'E': 5, 'F': 6, 'G': 7, 'H': 8,
      'J': 1, 'K': 2, 'L': 3, 'M': 4, 'N': 5, 'P': 7, 'R': 9,
      'S': 2, 'T': 3, 'U': 4, 'V': 5, 'W': 6, 'X': 7, 'Y': 8, 'Z': 9,
      '0': 0, '1': 1, '2': 2, '3': 3, '4': 4, '5': 5, '6': 6, '7': 7, '8': 8, '9': 9
    };
    
    let sum = 0;
    for (let i = 0; i < 17; i++) {
      if (i === 8) continue; // Skip check digit position
      const char = vin[i];
      const value = values[char];
      if (value === undefined) return false;
      sum += value * weights[i];
    }
    
    const checkDigit = sum % 11;
    const expectedCheckChar = checkDigit === 10 ? 'X' : checkDigit.toString();
    
    return vin[8] === expectedCheckChar;
  }

  parseASCIIResponse(response) {
    const cleanResponse = response.replace(/\s/g, '').toUpperCase();
    let text = '';
    
    for (let i = 6; i < cleanResponse.length; i += 2) {
      const byte = parseInt(cleanResponse.substring(i, i + 2), 16);
      if (byte >= 32 && byte <= 126) {
        text += String.fromCharCode(byte);
      }
    }
    
    return text.trim();
  }

  async detectOBDProtocol() {
    // Try to determine the OBD protocol being used
    try {
      const response = await this.queryPIDWithTimeout('0100');
      if (response.success) {
        const responseLength = response.response.replace(/\s/g, '').length;
        
        if (responseLength >= 14) {
          return {
            protocol: 'CAN',
            type: 'ISO 15765-4',
            speed: '500kbps'
          };
        } else {
          return {
            protocol: 'Legacy',
            type: 'ISO 9141-2 or KWP2000',
            speed: '10.4kbps'
          };
        }
      }
    } catch (error) {
      console.warn('Protocol detection failed:', error.message);
    }
    
    return { protocol: 'Unknown', type: 'Unknown', speed: 'Unknown' };
  }

  formatManufacturerPIDCode(manufacturer, pidCode) {
    // Format PID code for manufacturer-specific queries
    switch (manufacturer.toUpperCase()) {
      case 'FORD':
        return `22${pidCode}`;
      case 'GENERAL MOTORS':
      case 'GM':
        return `22${pidCode}`;
      case 'TOYOTA':
        return `21${pidCode}`;
      default:
        return `22${pidCode}`;
    }
  }

  async validateManufacturerPIDResponse(pidInfo, response, manufacturer) {
    // Basic validation - could be enhanced with manufacturer-specific rules
    const cleanResponse = response.replace(/\s/g, '').toUpperCase();
    
    // Check minimum response length
    if (cleanResponse.length < 8) return false;
    
    // Check response format
    if (!cleanResponse.match(/^[0-9A-F]+$/)) return false;
    
    // Additional manufacturer-specific validation could be added here
    
    return true;
  }

  async validateAdaptivePIDResponse(pidCandidate, response) {
    // Basic validation for adaptive PIDs
    const cleanResponse = response.replace(/\s/g, '').toUpperCase();
    return cleanResponse.length >= 8 && cleanResponse.match(/^[0-9A-F]+$/);
  }

  // Getters for current state
  getDiscoveryState() {
    return { ...this.discoveryState };
  }

  getScanMetrics() {
    return { ...this.scanMetrics };
  }

  isScanning() {
    return this.discoveryState.isScanning;
  }

  // Stop ongoing discovery
  stopDiscovery() {
    if (this.discoveryState.isScanning) {
      this.discoveryState.isScanning = false;
      this.discoveryState.currentPhase = 'stopped';
      this.emit('discoveryStopped');
    }
  }

  // Reset discovery state
  reset() {
    this.stopDiscovery();
    
    this.discoveryState = {
      isScanning: false,
      vehicleInfo: null,
      supportedPIDs: new Set(),
      unsupportedPIDs: new Set(),
      manufacturerPIDs: new Set(),
      scanProgress: 0,
      totalPIDsToScan: 0,
      currentPhase: 'idle',
      startTime: null,
      estimatedCompletion: null
    };

    this.scanMetrics = {
      totalScanTime: 0,
      pidsScanned: 0,
      pidsSupported: 0,
      averageResponseTime: 0,
      errorCount: 0,
      retryCount: 0,
      phaseTimes: {},
      scanHistory: []
    };

    console.log('Smart PID Auto-Discovery System reset');
  }
}

module.exports = {
  SmartPIDAutoDiscovery,
  VINDecoder
};