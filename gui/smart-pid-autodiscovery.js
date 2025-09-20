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
    this.manufacturerCodes = {
      '1F': 'Ford',
      '2F': 'Ford Canada',
      '3F': 'Ford Mexico',
      '1G': 'General Motors',
      '2G': 'General Motors Canada',
      '3G': 'General Motors Mexico',
      'JT': 'Toyota',
      '4T': 'Toyota USA',
      '5T': 'Toyota Canada',
      '1H': 'Honda',
      '2H': 'Honda Canada',
      'JH': 'Honda Japan',
      '1N': 'Nissan',
      '3N': 'Nissan Mexico',
      'JN': 'Nissan Japan',
      '2C': 'Chrysler Canada',
      '1C': 'Chrysler',
      '3C': 'Chrysler Mexico'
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

    // Decode manufacturer
    const wmiPrefix = vinUpper.substring(0, 2);
    result.manufacturer = this.manufacturerCodes[wmiPrefix] || 'Unknown';

    // Decode country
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
    } else {
      result.country = 'Unknown';
    }

    // Decode model year
    const yearCode = vinUpper.charAt(9);
    result.modelYear = this.modelYearCodes[yearCode] || null;

    // Additional parsing for specific manufacturers
    if (result.manufacturer.includes('Ford')) {
      result.fordSpecific = this.decodeFordVIN(vinUpper);
    } else if (result.manufacturer.includes('General Motors')) {
      result.gmSpecific = this.decodeGMVIN(vinUpper);
    } else if (result.manufacturer.includes('Toyota')) {
      result.toyotaSpecific = this.decodeToyotaVIN(vinUpper);
    }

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

      // Try to get VIN if not provided
      if (!vehicleInfo.vin && this.options.enableVINDecoding) {
        try {
          const vinResponse = await this.queryPIDWithTimeout('0902'); // Vehicle Identification Number
          if (vinResponse.success) {
            vehicleInfo.vin = this.parseVINFromResponse(vinResponse.response);
            vehicleInfo.vinDecoded = this.vinDecoder.decodeVIN(vehicleInfo.vin);
            
            // Update vehicle info from VIN
            if (vehicleInfo.vinDecoded.manufacturer !== 'Unknown') {
              vehicleInfo.manufacturer = vehicleInfo.vinDecoded.manufacturer;
            }
            if (vehicleInfo.vinDecoded.modelYear) {
              vehicleInfo.year = vehicleInfo.vinDecoded.modelYear;
            }
          }
        } catch (error) {
          console.warn('VIN retrieval failed:', error.message);
        }
      }

      // Detect OBD protocol
      try {
        const protocolInfo = await this.detectOBDProtocol();
        vehicleInfo.obdProtocol = protocolInfo;
      } catch (error) {
        console.warn('Protocol detection failed:', error.message);
      }

      // Try to get additional vehicle info from standard PIDs
      try {
        // ECU Name (if available)
        const ecuNameResponse = await this.queryPIDWithTimeout('090A');
        if (ecuNameResponse.success) {
          vehicleInfo.ecuName = this.parseASCIIResponse(ecuNameResponse.response);
        }

        // Calibration ID
        const calIdResponse = await this.queryPIDWithTimeout('0904');
        if (calIdResponse.success) {
          vehicleInfo.calibrationId = this.parseASCIIResponse(calIdResponse.response);
        }
      } catch (error) {
        console.warn('Additional vehicle info retrieval failed:', error.message);
      }

      // Enhance with manufacturer library compatibility
      if (vehicleInfo.manufacturer) {
        const compatibility = this.manufacturerLibrary.checkVehicleCompatibility(
          vehicleInfo.manufacturer,
          vehicleInfo.model || 'Unknown',
          vehicleInfo.year || 2020,
          vehicleInfo.engine || 'Unknown',
          vehicleInfo.features
        );

        if (compatibility.compatible) {
          vehicleInfo.manufacturerCompatibility = compatibility;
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
    const dataBytes = cleanResponse.substring(6); // Skip mode and PID
    
    let supportMap = 0;
    for (let i = 0; i < 8; i += 2) {
      const byte = parseInt(dataBytes.substring(i, i + 2), 16);
      supportMap = (supportMap << 8) | byte;
    }
    
    return supportMap;
  }

  parseVINFromResponse(response) {
    // Parse VIN from Mode 09 PID 02 response
    // Format: 49 02 01 [VIN ASCII bytes...]
    const cleanResponse = response.replace(/\s/g, '').toUpperCase();
    let vin = '';
    
    // Extract ASCII data (skip Mode 49 02 01 headers - 6 characters)
    for (let i = 6; i < cleanResponse.length; i += 2) {
      const byte = parseInt(cleanResponse.substring(i, i + 2), 16);
      if (byte >= 32 && byte <= 126) { // Printable ASCII
        vin += String.fromCharCode(byte);
      }
    }
    
    return vin.trim();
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