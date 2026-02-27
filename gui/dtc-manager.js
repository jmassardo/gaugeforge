/**
 * GaugeForge DTC (Diagnostic Trouble Code) Manager
 * Task ID: 5c.4.1 - Implement DTC Scanning System
 * 
 * Provides comprehensive diagnostic trouble code scanning, management, and reporting
 * capabilities for professional automotive diagnostics.
 */

const EventEmitter = require('events');
const { DTCDatabase } = require('./dtc-database');

/**
 * DTC Scanner Modes (OBD-II Service Modes)
 */
const DTC_MODES = {
  REQUEST_STORED_CODES: '03',        // Mode 03 - Request stored DTCs
  CLEAR_CODES: '04',                 // Mode 04 - Clear DTCs and stored values
  REQUEST_PENDING_CODES: '07',       // Mode 07 - Request pending DTCs
  REQUEST_PERMANENT_CODES: '0A',     // Mode 0A - Request permanent DTCs
  REQUEST_FREEZE_FRAME: '02'         // Mode 02 - Request freeze frame data
};

/**
 * DTC Status Indicators
 */
const DTC_STATUS = {
  ACTIVE: 'active',           // Currently active fault
  PENDING: 'pending',         // Fault detected but not confirmed
  PERMANENT: 'permanent',     // Permanent fault (cannot be cleared)
  HISTORICAL: 'historical'    // Previously active, now cleared
};

/**
 * Readiness Monitor States
 */
const READINESS_STATUS = {
  READY: 'ready',
  NOT_READY: 'not_ready',
  NOT_SUPPORTED: 'not_supported',
  INCOMPLETE: 'incomplete'
};

class DTCManager extends EventEmitter {
  constructor(obdManager) {
    super();
    
    this.obdManager = obdManager;
    this.dtcDatabase = new DTCDatabase();
    
    // DTC scanning state
    this.isScanning = false;
    this.lastScanTime = null;
    this.scanResults = {
      activeCodes: [],
      pendingCodes: [],
      permanentCodes: [],
      freezeFrameData: {},
      readinessMonitors: {},
      totalCodesFound: 0
    };
    
    // Performance metrics
    this.metrics = {
      totalScans: 0,
      successfulScans: 0,
      avgScanTime: 0,
      lastScanDuration: 0
    };
    
    this.initialize();
  }
  
  /**
   * Initialize DTC Manager
   */
  async initialize() {
    try {
      await this.dtcDatabase.initialize();
      this.emit('initialized');
      console.log('✅ DTC Manager initialized successfully');
    } catch (error) {
      this.emit('error', {
        type: 'initialization_failed',
        message: 'Failed to initialize DTC Manager',
        error: error.message
      });
    }
  }
  
  /**
   * Perform comprehensive DTC scan
   * @returns {Promise<Object>} Complete scan results
   */
  async performFullScan() {
    if (this.isScanning) {
      throw new Error('Scan already in progress');
    }
    
    this.isScanning = true;
    const scanStartTime = Date.now();
    
    try {
      this.emit('scanStarted');
      
      // Reset previous results
      this.resetScanResults();
      
      // Check OBD connection
      if (!this.obdManager.isConnected()) {
        throw new Error('OBD connection required for DTC scanning');
      }
      
      // Scan for different types of codes
      const [activeCodes, pendingCodes, permanentCodes, readinessStatus] = await Promise.allSettled([
        this.scanActiveCodes(),
        this.scanPendingCodes(), 
        this.scanPermanentCodes(),
        this.checkReadinessMonitors()
      ]);
      
      // Process results
      if (activeCodes.status === 'fulfilled') {
        this.scanResults.activeCodes = activeCodes.value;
      }
      
      if (pendingCodes.status === 'fulfilled') {
        this.scanResults.pendingCodes = pendingCodes.value;
      }
      
      if (permanentCodes.status === 'fulfilled') {
        this.scanResults.permanentCodes = permanentCodes.value;
      }
      
      if (readinessStatus.status === 'fulfilled') {
        this.scanResults.readinessMonitors = readinessStatus.value;
      }
      
      // Capture freeze frame data for active codes
      if (this.scanResults.activeCodes.length > 0) {
        await this.captureFreezeFrameData();
      }
      
      // Update metrics
      const scanDuration = Date.now() - scanStartTime;
      this.updateMetrics(scanDuration, true);
      
      this.scanResults.totalCodesFound = 
        this.scanResults.activeCodes.length + 
        this.scanResults.pendingCodes.length + 
        this.scanResults.permanentCodes.length;
      
      this.lastScanTime = new Date();
      
      this.emit('scanCompleted', {
        results: this.scanResults,
        duration: scanDuration
      });
      
      return this.scanResults;
      
    } catch (error) {
      const scanDuration = Date.now() - scanStartTime;
      this.updateMetrics(scanDuration, false);
      
      this.emit('scanFailed', {
        error: error.message,
        duration: scanDuration
      });
      
      throw error;
    } finally {
      this.isScanning = false;
    }
  }
  
  /**
   * Scan for active (stored) diagnostic trouble codes
   * @returns {Promise<Array>} Array of active DTC objects
   */
  async scanActiveCodes() {
    try {
      const response = await this.obdManager.sendCommand(DTC_MODES.REQUEST_STORED_CODES, {
        timeout: 5000,
        retries: 2
      });
      
      const codes = this.parseDTCResponse(response);
      const enrichedCodes = await this.enrichDTCData(codes, DTC_STATUS.ACTIVE);
      
      this.emit('activeCodesFound', enrichedCodes);
      return enrichedCodes;
      
    } catch (error) {
      console.warn('⚠️  Failed to scan active codes:', error.message);
      return [];
    }
  }
  
  /**
   * Scan for pending diagnostic trouble codes
   * @returns {Promise<Array>} Array of pending DTC objects
   */
  async scanPendingCodes() {
    try {
      const response = await this.obdManager.sendCommand(DTC_MODES.REQUEST_PENDING_CODES, {
        timeout: 5000,
        retries: 2
      });
      
      const codes = this.parseDTCResponse(response);
      const enrichedCodes = await this.enrichDTCData(codes, DTC_STATUS.PENDING);
      
      this.emit('pendingCodesFound', enrichedCodes);
      return enrichedCodes;
      
    } catch (error) {
      console.warn('⚠️  Failed to scan pending codes:', error.message);
      return [];
    }
  }
  
  /**
   * Scan for permanent diagnostic trouble codes
   * @returns {Promise<Array>} Array of permanent DTC objects
   */
  async scanPermanentCodes() {
    try {
      const response = await this.obdManager.sendCommand(DTC_MODES.REQUEST_PERMANENT_CODES, {
        timeout: 5000,
        retries: 2
      });
      
      const codes = this.parseDTCResponse(response);
      const enrichedCodes = await this.enrichDTCData(codes, DTC_STATUS.PERMANENT);
      
      this.emit('permanentCodesFound', enrichedCodes);
      return enrichedCodes;
      
    } catch (error) {
      console.warn('⚠️  Failed to scan permanent codes:', error.message);
      return [];
    }
  }
  
  /**
   * Parse DTC response from OBD-II adapter
   * @param {string} response - Raw hex response
   * @returns {Array<string>} Array of DTC codes
   */
  parseDTCResponse(response) {
    const codes = [];
    
    if (!response || response.length < 2) {
      return codes;
    }
    
    // Remove spaces and convert to uppercase
    const cleanResponse = response.replace(/\s/g, '').toUpperCase();
    
    // Check for no codes response
    if (cleanResponse === '43' || cleanResponse === '47' || cleanResponse === '4A') {
      return codes;
    }
    
    // Parse number of codes (first byte after mode response)
    let offset = 2; // Skip mode response byte
    
    if (cleanResponse.length < offset + 2) {
      return codes;
    }
    
    // For modes 03, 07, 0A the response format is:
    // [Mode + 40][Num Codes][Code 1 MSB][Code 1 LSB][Code 2 MSB][Code 2 LSB]...
    
    // Extract code pairs (each DTC is 2 bytes)
    while (offset + 4 <= cleanResponse.length) {
      const codeHex = cleanResponse.substring(offset, offset + 4);
      const dtcCode = this.formatDTCCode(codeHex);
      
      if (dtcCode && dtcCode !== 'P0000') { // Ignore null codes
        codes.push(dtcCode);
      }
      
      offset += 4;
    }
    
    return codes;
  }
  
  /**
   * Format hex code data into standard DTC format (e.g., P0301)
   * @param {string} hexCode - 4-character hex string
   * @returns {string} Formatted DTC code
   */
  formatDTCCode(hexCode) {
    if (hexCode.length !== 4) {
      return null;
    }
    
    const firstByte = parseInt(hexCode.substring(0, 2), 16);
    const secondByte = parseInt(hexCode.substring(2, 4), 16);
    
    // Extract code type from first 2 bits of first byte
    const codeTypeIndex = (firstByte >> 6) & 0x03;
    const codeTypes = ['P', 'C', 'B', 'U']; // Powertrain, Chassis, Body, Network
    const codeType = codeTypes[codeTypeIndex];
    
    // Extract code number from remaining bits
    const codeNumber = ((firstByte & 0x3F) << 8) | secondByte;
    
    // Format as standard DTC code
    return `${codeType}${codeNumber.toString().padStart(4, '0')}`;
  }
  
  /**
   * Enrich DTC codes with database information
   * @param {Array<string>} codes - Raw DTC codes
   * @param {string} status - DTC status
   * @returns {Promise<Array<Object>>} Enriched DTC objects
   */
  async enrichDTCData(codes, status) {
    const enrichedCodes = [];
    
    for (const code of codes) {
      const dtcInfo = await this.dtcDatabase.getDTCInfo(code);
      
      enrichedCodes.push({
        code: code,
        status: status,
        timestamp: new Date(),
        description: dtcInfo.description || 'Unknown diagnostic trouble code',
        category: dtcInfo.category || 'unknown',
        severity: dtcInfo.severity || 'moderate',
        causes: dtcInfo.causes || ['Unknown cause'],
        symptoms: dtcInfo.symptoms || ['No symptoms defined'],
        repairs: dtcInfo.repairs || ['Consult service manual'],
        manufacturer: dtcInfo.manufacturer || null,
        freezeFrameAvailable: status === DTC_STATUS.ACTIVE
      });
    }
    
    return enrichedCodes;
  }
  
  /**
   * Capture freeze frame data for active DTCs
   * @returns {Promise<void>}
   */
  async captureFreezeFrameData() {
    for (const dtc of this.scanResults.activeCodes) {
      if (!dtc.freezeFrameAvailable) continue;
      
      try {
        const freezeFrameData = await this.readFreezeFrameData(dtc.code);
        this.scanResults.freezeFrameData[dtc.code] = freezeFrameData;
      } catch (error) {
        console.warn(`⚠️  Failed to capture freeze frame for ${dtc.code}:`, error.message);
      }
    }
  }
  
  /**
   * Read freeze frame data for a specific DTC
   * @param {string} dtcCode - DTC code
   * @returns {Promise<Object>} Freeze frame data
   */
  async readFreezeFrameData(dtcCode) {
    // Convert DTC code back to hex format for command
    const hexCode = this.dtcCodeToHex(dtcCode);
    const command = `${DTC_MODES.REQUEST_FREEZE_FRAME}${hexCode}`;
    
    const response = await this.obdManager.sendCommand(command, {
      timeout: 5000,
      retries: 1
    });
    
    return this.parseFreezeFrameResponse(response);
  }
  
  /**
   * Convert DTC code back to hex format
   * @param {string} dtcCode - Standard DTC code (e.g., P0301)
   * @returns {string} Hex representation
   */
  dtcCodeToHex(dtcCode) {
    const codeType = dtcCode.charAt(0);
    const codeNumber = parseInt(dtcCode.substring(1));
    
    const typeMap = { 'P': 0, 'C': 1, 'B': 2, 'U': 3 };
    const typeValue = typeMap[codeType] || 0;
    
    const firstByte = (typeValue << 6) | ((codeNumber >> 8) & 0x3F);
    const secondByte = codeNumber & 0xFF;
    
    return firstByte.toString(16).padStart(2, '0').toUpperCase() + 
           secondByte.toString(16).padStart(2, '0').toUpperCase();
  }
  
  /**
   * Parse freeze frame response data
   * @param {string} response - Raw freeze frame response
   * @returns {Object} Parsed freeze frame data
   */
  parseFreezeFrameResponse(response) {
    // This is a simplified implementation
    // Real freeze frame parsing would decode specific PIDs at the time of code setting
    return {
      timestamp: new Date(),
      rawData: response,
      decodedPIDs: {
        // Common freeze frame PIDs would be decoded here
        fuelSystemStatus: null,
        engineLoad: null,
        coolantTemp: null,
        shortTermFuelTrim: null,
        engineRPM: null,
        vehicleSpeed: null
      }
    };
  }
  
  /**
   * Check OBD-II readiness monitors status
   * @returns {Promise<Object>} Readiness monitor status
   */
  async checkReadinessMonitors() {
    try {
      // Mode 01 PID 01 - Monitor status since DTCs cleared
      const response = await this.obdManager.sendCommand('0101', {
        timeout: 3000,
        retries: 2
      });
      
      return this.parseReadinessMonitors(response);
      
    } catch (error) {
      console.warn('⚠️  Failed to check readiness monitors:', error.message);
      return {};
    }
  }
  
  /**
   * Parse readiness monitor status from PID 01 response
   * @param {string} response - Raw PID 01 response  
   * @returns {Object} Readiness monitor status
   */
  parseReadinessMonitors(response) {
    const monitors = {};
    
    if (!response || response.length < 8) {
      return monitors;
    }
    
    const cleanResponse = response.replace(/\s/g, '').toUpperCase();
    
    // Parse the 4 bytes of monitor status data
    const statusBytes = [
      parseInt(cleanResponse.substring(4, 6), 16), // Byte A
      parseInt(cleanResponse.substring(6, 8), 16), // Byte B  
      parseInt(cleanResponse.substring(8, 10), 16), // Byte C
      parseInt(cleanResponse.substring(10, 12), 16) // Byte D
    ];
    
    // Byte A bit definitions
    monitors.milStatus = (statusBytes[0] & 0x80) ? 'on' : 'off';
    monitors.dtcCount = statusBytes[0] & 0x7F;
    
    // Byte B - Test availability (1 = not available, 0 = available)
    // Byte C - Test completion status (1 = incomplete, 0 = complete)  
    const available = statusBytes[1];
    const complete = statusBytes[2];
    
    const monitorTests = [
      { bit: 0, name: 'misfire', displayName: 'Misfire Monitor' },
      { bit: 1, name: 'fuelSystem', displayName: 'Fuel System Monitor' },
      { bit: 2, name: 'components', displayName: 'Components Monitor' },
      { bit: 3, name: 'catalyst', displayName: 'Catalyst Monitor' },
      { bit: 4, name: 'heatedCatalyst', displayName: 'Heated Catalyst Monitor' },
      { bit: 5, name: 'evap', displayName: 'Evaporative System Monitor' },
      { bit: 6, name: 'secondaryAir', displayName: 'Secondary Air Monitor' },
      { bit: 7, name: 'acRefrigerant', displayName: 'A/C Refrigerant Monitor' }
    ];
    
    monitorTests.forEach(test => {
      const isAvailable = !(available & (1 << test.bit));
      const isComplete = !(complete & (1 << test.bit));
      
      if (!isAvailable) {
        monitors[test.name] = {
          status: READINESS_STATUS.NOT_SUPPORTED,
          displayName: test.displayName
        };
      } else if (isComplete) {
        monitors[test.name] = {
          status: READINESS_STATUS.READY,
          displayName: test.displayName
        };
      } else {
        monitors[test.name] = {
          status: READINESS_STATUS.NOT_READY,
          displayName: test.displayName
        };
      }
    });
    
    return monitors;
  }
  
  /**
   * Clear all diagnostic trouble codes
   * @returns {Promise<boolean>} Success status
   */
  async clearCodes() {
    if (!this.obdManager.isConnected()) {
      throw new Error('OBD connection required to clear codes');
    }
    
    try {
      this.emit('clearingCodes');
      
      const response = await this.obdManager.sendCommand(DTC_MODES.CLEAR_CODES, {
        timeout: 10000, // Clearing codes can take time
        retries: 1
      });
      
      // Success response is typically '44'
      const success = response && (response.includes('44') || response.includes('OK'));
      
      if (success) {
        // Reset scan results after clearing
        this.resetScanResults();
        this.emit('codesCleared');
        console.log('✅ DTCs cleared successfully');
      } else {
        this.emit('clearCodesFailed', 'Invalid response from vehicle');
        console.error('❌ Failed to clear DTCs - invalid response');
      }
      
      return success;
      
    } catch (error) {
      this.emit('clearCodesFailed', error.message);
      throw error;
    }
  }
  
  /**
   * Reset scan results
   */
  resetScanResults() {
    this.scanResults = {
      activeCodes: [],
      pendingCodes: [],
      permanentCodes: [],
      freezeFrameData: {},
      readinessMonitors: {},
      totalCodesFound: 0
    };
  }
  
  /**
   * Update performance metrics
   * @param {number} duration - Scan duration in ms
   * @param {boolean} success - Whether scan was successful
   */
  updateMetrics(duration, success) {
    this.metrics.totalScans++;
    this.metrics.lastScanDuration = duration;
    
    if (success) {
      this.metrics.successfulScans++;
    }
    
    this.metrics.avgScanTime = 
      ((this.metrics.avgScanTime * (this.metrics.totalScans - 1)) + duration) / 
      this.metrics.totalScans;
  }
  
  /**
   * Get current scan results
   * @returns {Object} Current scan results
   */
  getScanResults() {
    return { ...this.scanResults };
  }
  
  /**
   * Get performance metrics
   * @returns {Object} Performance metrics
   */
  getMetrics() {
    return { ...this.metrics };
  }
  
  /**
   * Get scanning status
   * @returns {boolean} Whether currently scanning
   */
  isCurrentlyScanning() {
    return this.isScanning;
  }
  
  /**
   * Export DTC report in specified format
   * @param {string} format - Export format ('json', 'csv', 'pdf')
   * @returns {Promise<Object>} Export data
   */
  async exportReport(format = 'json') {
    const reportData = {
      timestamp: new Date().toISOString(),
      scanDate: this.lastScanTime ? this.lastScanTime.toISOString() : null,
      totalCodes: this.scanResults.totalCodesFound,
      activeCodes: this.scanResults.activeCodes,
      pendingCodes: this.scanResults.pendingCodes,
      permanentCodes: this.scanResults.permanentCodes,
      readinessMonitors: this.scanResults.readinessMonitors,
      metrics: this.metrics
    };
    
    switch (format.toLowerCase()) {
      case 'json':
        return {
          format: 'json',
          data: JSON.stringify(reportData, null, 2),
          filename: `dtc_report_${Date.now()}.json`
        };
        
      case 'csv':
        return {
          format: 'csv', 
          data: this.convertToCSV(reportData),
          filename: `dtc_report_${Date.now()}.csv`
        };
        
      default:
        throw new Error(`Unsupported export format: ${format}`);
    }
  }
  
  /**
   * Convert report data to CSV format
   * @param {Object} reportData - Report data to convert
   * @returns {string} CSV formatted string
   */
  convertToCSV(reportData) {
    const lines = [];
    
    // Header
    lines.push('Code,Status,Description,Category,Severity,Timestamp');
    
    // Add all codes
    const allCodes = [
      ...reportData.activeCodes,
      ...reportData.pendingCodes, 
      ...reportData.permanentCodes
    ];
    
    allCodes.forEach(dtc => {
      const line = [
        dtc.code,
        dtc.status,
        `"${dtc.description}"`,
        dtc.category,
        dtc.severity,
        dtc.timestamp
      ].join(',');
      
      lines.push(line);
    });
    
    return lines.join('\n');
  }
}

module.exports = { DTCManager, DTC_MODES, DTC_STATUS, READINESS_STATUS };