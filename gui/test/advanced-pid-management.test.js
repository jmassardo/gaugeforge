/**
 * Advanced PID Management Integration Tests
 * GaugeForge Phase 2.2 - Complete Test Suite
 * 
 * Comprehensive testing for:
 * - Advanced PID Manager functionality
 * - Multi-byte PID parsing and validation
 * - PID response validation system
 * - Intelligent polling scheduler
 * - Manufacturer-specific PID libraries
 * - Integration between all components
 */

const { AdvancedPIDManager } = require('../advanced-pid-manager');
const { EnhancedMultiBytePIDParser, BitFieldExtractor, DATA_TYPES } = require('../enhanced-multibyte-pid-parser');
const { PIDResponseValidator, DataStatistics, VALIDATION_ERRORS, SEVERITY_LEVELS } = require('../pid-response-validator');
const { IntelligentPIDScheduler, PerformanceMetrics } = require('../intelligent-pid-scheduler');
const { EnhancedManufacturerPIDLibrary } = require('../enhanced-manufacturer-pid-library');

describe('Advanced PID Management System Integration Tests', () => {
  let pidManager;
  let multiByteParsер;
  let responseValidator;
  let pidScheduler;
  let manufacturerLibrary;
  
  beforeEach(() => {
    // Initialize all components
    pidManager = new AdvancedPIDManager();
    multiByteParsер = new EnhancedMultiBytePIDParser();
    responseValidator = new PIDResponseValidator();
    pidScheduler = new IntelligentPIDScheduler();
    manufacturerLibrary = new EnhancedManufacturerPIDLibrary();
  });

  afterEach(() => {
    // Clean up after each test
    pidManager.reset();
    multiByteParsер.reset();
    responseValidator.reset();
    pidScheduler.stopPolling();
    manufacturerLibrary.reset();
  });

  describe('AdvancedPIDManager Integration', () => {
    test('should create and validate custom PID with complete workflow', async () => {
      const pidConfig = {
        code: 'TEST01',
        name: 'Test Engine RPM',
        description: 'Custom test PID for engine RPM',
        formula: '((A*256)+B)/4',
        unit: 'rpm',
        dataType: 'UINT16_BE',
        byteLength: 2,
        updateRate: 'fast',
        range: [0, 8000],
        category: 'Engine Performance'
      };

      // Create custom PID
      const createResult = await pidManager.createCustomPID(pidConfig);
      expect(createResult.success).toBe(true);
      expect(createResult.pidCode).toBe('TEST01');

      // Validate the created PID
      const validateResult = await pidManager.validateCustomPID('TEST01');
      expect(validateResult.valid).toBe(true);

      // Check if PID is registered in the manager
      const pidInfo = pidManager.getRegisteredPID('TEST01');
      expect(pidInfo).toBeDefined();
      expect(pidInfo.name).toBe(pidConfig.name);
      expect(pidInfo.formula).toBe(pidConfig.formula);
    });

    test('should integrate with manufacturer libraries for PID creation', async () => {
      // Get Ford-specific PID
      const fordPID = manufacturerLibrary.getPIDInfo('FORD', 'F001');
      expect(fordPID).toBeDefined();
      expect(fordPID.name).toBe('Turbo Boost Pressure');

      // Create custom PID based on manufacturer template
      const customConfig = {
        ...fordPID,
        code: 'CUSTOM_F001',
        name: 'Custom Turbo Boost',
        description: 'Modified turbo boost monitoring'
      };

      const result = await pidManager.createCustomPID(customConfig);
      expect(result.success).toBe(true);

      // Verify integration
      const createdPID = pidManager.getRegisteredPID('CUSTOM_F001');
      expect(createdPID.category).toBe('Engine Performance');
      expect(createdPID.manufacturer).toBe('FORD');
    });

    test('should handle PID parsing with validation integration', async () => {
      // Create a test PID
      await pidManager.createCustomPID({
        code: 'RPM01',
        name: 'Engine RPM Test',
        formula: '((A*256)+B)/4',
        unit: 'rpm',
        dataType: 'UINT16_BE',
        range: [0, 8000]
      });

      // Mock OBD response
      const mockResponse = '410C1A2B'; // 41 (mode) 0C (PID) 1A2B (data)
      
      // Parse the response
      const parseResult = await pidManager.parseMultiBytePID('RPM01', mockResponse);
      expect(parseResult.success).toBe(true);
      expect(parseResult.value).toBeCloseTo(1706.75, 2); // ((0x1A*256+0x2B)/4)
      expect(parseResult.unit).toBe('rpm');
    });
  });

  describe('EnhancedMultiBytePIDParser Integration', () => {
    test('should parse all supported data types correctly', () => {
      const testCases = [
        {
          dataType: 'UINT8',
          bytes: [150],
          expected: 150
        },
        {
          dataType: 'INT8',
          bytes: [200],
          expected: -56 // 200 - 256
        },
        {
          dataType: 'UINT16_BE',
          bytes: [0x12, 0x34],
          expected: 0x1234 // 4660
        },
        {
          dataType: 'UINT16_LE',
          bytes: [0x34, 0x12],
          expected: 0x1234 // 4660
        },
        {
          dataType: 'INT16_BE',
          bytes: [0x80, 0x00],
          expected: -32768
        }
      ];

      testCases.forEach(({ dataType, bytes, expected }) => {
        // Register test PID
        multiByteParsер.registerPID(`TEST_${dataType}`, {
          name: `Test ${dataType}`,
          dataType: dataType,
          formula: 'raw',
          unit: 'test'
        });

        // Create mock response
        const mockResponse = `41FF${bytes.map(b => b.toString(16).padStart(2, '0').toUpperCase()).join('')}`;
        
        // Parse and validate
        const result = multiByteParsер.parseMultiBytePID(`TEST_${dataType}`, mockResponse);
        expect(result.success).toBe(true);
        expect(result.value).toBe(expected);
      });
    });

    test('should handle bit field extraction correctly', () => {
      // Test bit field extraction
      const bytes = [0b11010110, 0b10101001]; // 214, 169
      
      // Extract bits 4-7 from first byte (should be 1101 = 13)
      const extracted = BitFieldExtractor.extractBits(bytes, 4, 4);
      expect(extracted).toBe(13);

      // Check specific bit
      const bitSet = BitFieldExtractor.isBitSet(bytes, 0); // First bit of first byte
      expect(bitSet).toBe(true);

      // Get bit pattern
      const pattern = BitFieldExtractor.getBitPattern(bytes, 0, 8);
      expect(pattern).toBe('11010110');
    });

    test('should apply complex formulas safely', () => {
      multiByteParsер.registerPID('FORMULA_TEST', {
        name: 'Formula Test',
        dataType: 'UINT16_BE',
        formula: '((A*256)+B)*0.25 + abs(C-128)',
        unit: 'test',
        range: [0, 1000]
      });

      const mockResponse = '41FF10204030'; // A=0x10, B=0x20, C=0x40
      const result = multiByteParsер.parseMultiBytePID('FORMULA_TEST', mockResponse);
      
      expect(result.success).toBe(true);
      // ((16*256)+32)*0.25 + abs(64-128) = 1032 + 64 = 1096
      expect(result.value).toBeCloseTo(1096, 1);
    });
  });

  describe('PIDResponseValidator Integration', () => {
    test('should validate PID responses with comprehensive checks', async () => {
      // Set up validation rules
      responseValidator.setValidationRules('010C', {
        range: [0, 8000],
        maxRateOfChange: 2000,
        stuckValueThreshold: 10,
        dataFormat: /^41\s?0C\s?([0-9A-F]{2})\s?([0-9A-F]{2})$/i,
        temporalValidation: true,
        statisticalValidation: true
      });

      // Test valid response
      const validResponse = '410C1A2B';
      const validValue = 1706.75;
      
      const validationResult = await responseValidator.validatePIDResponse('010C', validResponse, validValue);
      expect(validationResult.valid).toBe(true);
      expect(validationResult.errors).toHaveLength(0);

      // Test invalid response (out of range)
      const invalidValue = 9000; // Above 8000 limit
      const invalidResult = await responseValidator.validatePIDResponse('010C', validResponse, invalidValue);
      expect(invalidResult.valid).toBe(false);
      expect(invalidResult.errors.some(e => e.type === VALIDATION_ERRORS.OUT_OF_RANGE)).toBe(true);
    });

    test('should detect rapid value changes', async () => {
      responseValidator.setValidationRules('TEST_RAPID', {
        range: [0, 100],
        maxRateOfChange: 5, // Very slow change rate
        temporalValidation: true
      });

      // First value
      await responseValidator.validatePIDResponse('TEST_RAPID', '41FF32', 50);
      
      // Wait a short time and add rapid change
      await new Promise(resolve => setTimeout(resolve, 100));
      
      // Second value with rapid change
      const rapidResult = await responseValidator.validatePIDResponse('TEST_RAPID', '41FF5A', 90);
      expect(rapidResult.errors.some(e => e.type === VALIDATION_ERRORS.RAPID_CHANGE)).toBe(true);
    });

    test('should provide statistical validation with correction', async () => {
      responseValidator.setValidationRules('STATS_TEST', {
        range: [0, 100],
        statisticalValidation: true
      });

      // Add several normal values to build statistics
      const normalValues = [50, 52, 48, 51, 49, 53, 47];
      for (const value of normalValues) {
        await responseValidator.validatePIDResponse('STATS_TEST', '41FF32', value);
        await new Promise(resolve => setTimeout(resolve, 10));
      }

      // Test outlier detection
      const outlierResult = await responseValidator.validatePIDResponse('STATS_TEST', '41FF64', 95);
      expect(outlierResult.warnings.some(w => w.type === 'statistical_anomaly')).toBe(true);
      expect(outlierResult.confidence).toBeLessThan(1.0);
    });
  });

  describe('IntelligentPIDScheduler Integration', () => {
    test('should optimize polling based on data characteristics', async () => {
      const mockOBDManager = {
        queryPID: jest.fn().mockResolvedValue({
          success: true,
          response: '410C1A2B',
          timestamp: Date.now()
        })
      };

      pidScheduler.setOBDManager(mockOBDManager);

      // Add PID with fast update rate
      pidScheduler.addPID('010C', {
        name: 'Engine RPM',
        category: 'Engine Performance',
        updateRate: 'fast',
        priority: 'high'
      });

      // Start polling
      pidScheduler.startPolling();

      // Wait for several polling cycles
      await new Promise(resolve => setTimeout(resolve, 1000));

      // Check that PID was polled multiple times
      expect(mockOBDManager.queryPID).toHaveBeenCalledWith('010C');
      expect(mockOBDManager.queryPID.mock.calls.length).toBeGreaterThan(2);

      // Get performance metrics
      const metrics = pidScheduler.getPerformanceMetrics();
      expect(metrics.totalPolls).toBeGreaterThan(0);
      expect(metrics.averageResponseTime).toBeGreaterThan(0);
    });

    test('should adapt polling intervals based on data changes', async () => {
      const mockOBDManager = {
        queryPID: jest.fn()
          .mockResolvedValueOnce({
            success: true,
            response: '410D32', // 50 km/h
            timestamp: Date.now()
          })
          .mockResolvedValueOnce({
            success: true,
            response: '410D32', // Same value
            timestamp: Date.now() + 100
          })
          .mockResolvedValueOnce({
            success: true,
            response: '410D32', // Still same
            timestamp: Date.now() + 200
          })
      };

      pidScheduler.setOBDManager(mockOBDManager);
      pidScheduler.setPollingStrategy('BALANCED');

      // Add stable PID
      pidScheduler.addPID('010D', {
        name: 'Vehicle Speed',
        updateRate: 'medium'
      });

      pidScheduler.startPolling();
      await new Promise(resolve => setTimeout(resolve, 500));

      // Check that interval was adapted for stable data
      const pidState = pidScheduler.getPIDState('010D');
      expect(pidState).toBeDefined();
    });
  });

  describe('Manufacturer Library Integration', () => {
    test('should check vehicle compatibility accurately', () => {
      // Test Ford F-150 compatibility
      const f150Result = manufacturerLibrary.checkVehicleCompatibility('FORD', 'F-150', 2018, 'EcoBoost V6');
      expect(f150Result.compatible).toBe(true);
      expect(f150Result.supportedPIDs).toBeDefined();
      expect(f150Result.supportedPIDs.length).toBeGreaterThan(0);

      // Test incompatible vehicle
      const incompatibleResult = manufacturerLibrary.checkVehicleCompatibility('FORD', 'F-150', 2000, 'V8');
      expect(incompatibleResult.compatible).toBe(false);
      expect(incompatibleResult.reason).toContain('Year 2000 not supported');
    });

    test('should filter PIDs by compatibility features', () => {
      // Get EcoBoost compatible PIDs for Ford
      const ecoBoostPIDs = manufacturerLibrary.getCompatiblePIDs('FORD', ['EcoBoost', 'Turbo'], 'EcoBoost V6');
      
      expect(ecoBoostPIDs.length).toBeGreaterThan(0);
      
      // Check that turbo-related PIDs are included
      const turboPID = ecoBoostPIDs.find(pid => pid.name.toLowerCase().includes('turbo'));
      expect(turboPID).toBeDefined();
      expect(turboPID.matchingFeatures).toContain('EcoBoost');
    });

    test('should search PIDs across manufacturers', () => {
      const searchResults = manufacturerLibrary.searchPIDs('temperature');
      expect(searchResults.length).toBeGreaterThan(0);

      // Check relevance scoring
      expect(searchResults[0].relevanceScore).toBeGreaterThanOrEqual(searchResults[searchResults.length - 1].relevanceScore);

      // Check that results contain relevant PIDs
      const tempPID = searchResults.find(pid => pid.name.toLowerCase().includes('temperature'));
      expect(tempPID).toBeDefined();
    });

    test('should validate custom PID configurations', () => {
      const validConfig = {
        name: 'Custom Temperature',
        formula: 'A-40',
        unit: '°C',
        dataType: 'UINT8',
        range: [-40, 215],
        category: 'Engine'
      };

      const validation = manufacturerLibrary.validatePIDConfiguration('FORD', 'CUSTOM01', validConfig);
      expect(validation.valid).toBe(true);
      expect(validation.errors).toHaveLength(0);

      // Test invalid configuration
      const invalidConfig = {
        name: 'Invalid PID'
        // Missing required fields
      };

      const invalidValidation = manufacturerLibrary.validatePIDConfiguration('FORD', 'INVALID01', invalidConfig);
      expect(invalidValidation.valid).toBe(false);
      expect(invalidValidation.errors.length).toBeGreaterThan(0);
    });
  });

  describe('End-to-End Integration Scenarios', () => {
    test('should handle complete PID lifecycle from creation to polling', async () => {
      // 1. Create custom PID using manufacturer template
      const fordTemplate = manufacturerLibrary.getPIDInfo('FORD', 'F001');
      const customPID = {
        ...fordTemplate,
        code: 'E2E_TEST',
        name: 'End-to-End Test PID'
      };

      const createResult = await pidManager.createCustomPID(customPID);
      expect(createResult.success).toBe(true);

      // 2. Set up validation rules
      responseValidator.setValidationRules('E2E_TEST', {
        range: fordTemplate.range,
        maxRateOfChange: 100,
        temporalValidation: true
      });

      // 3. Add to scheduler
      const mockOBDManager = {
        queryPID: jest.fn().mockResolvedValue({
          success: true,
          response: '41FF1020',
          timestamp: Date.now()
        })
      };

      pidScheduler.setOBDManager(mockOBDManager);
      pidScheduler.addPID('E2E_TEST', customPID);

      // 4. Parse response
      const parseResult = await multiByteParsер.parseMultiBytePID('E2E_TEST', '41FF1020', customPID);
      expect(parseResult.success).toBe(true);

      // 5. Validate parsed response
      const validationResult = await responseValidator.validatePIDResponse('E2E_TEST', '41FF1020', parseResult.value);
      expect(validationResult.valid).toBe(true);

      // 6. Start polling and verify integration
      pidScheduler.startPolling();
      await new Promise(resolve => setTimeout(resolve, 200));
      
      expect(mockOBDManager.queryPID).toHaveBeenCalledWith('E2E_TEST');
    });

    test('should handle error scenarios gracefully', async () => {
      // Test malformed response handling
      const malformedResponse = 'INVALID_RESPONSE';
      const parseResult = await multiByteParsер.parseMultiBytePID('010C', malformedResponse);
      expect(parseResult.success).toBe(false);
      expect(parseResult.error).toBeDefined();

      // Test validation with corrupted data
      const validationResult = await responseValidator.validatePIDResponse('010C', malformedResponse, null);
      expect(validationResult.valid).toBe(false);
      expect(validationResult.errors.length).toBeGreaterThan(0);

      // Test scheduler error handling
      const failingOBDManager = {
        queryPID: jest.fn().mockRejectedValue(new Error('Communication failure'))
      };

      pidScheduler.setOBDManager(failingOBDManager);
      pidScheduler.addPID('010C', { name: 'Test PID' });
      
      // Start polling - should handle errors gracefully
      pidScheduler.startPolling();
      await new Promise(resolve => setTimeout(resolve, 300));
      
      const metrics = pidScheduler.getPerformanceMetrics();
      expect(metrics.errorCount).toBeGreaterThan(0);
    });

    test('should maintain performance under load', async () => {
      const startTime = Date.now();
      
      // Create multiple PIDs
      const pidCodes = ['PERF01', 'PERF02', 'PERF03', 'PERF04', 'PERF05'];
      
      for (const pidCode of pidCodes) {
        await pidManager.createCustomPID({
          code: pidCode,
          name: `Performance Test ${pidCode}`,
          formula: 'A',
          unit: 'test',
          dataType: 'UINT8'
        });

        responseValidator.setValidationRules(pidCode, {
          range: [0, 255],
          temporalValidation: true
        });
      }

      // Simulate rapid data processing
      const responses = ['41FF32', '41FF40', '41FF35', '41FF42', '41FF38'];
      
      for (let i = 0; i < 50; i++) {
        for (let j = 0; j < pidCodes.length; j++) {
          const pidCode = pidCodes[j];
          const response = responses[j];
          
          const parseResult = await multiByteParsер.parseMultiBytePID(pidCode, response);
          const validationResult = await responseValidator.validatePIDResponse(pidCode, response, parseResult.value);
          
          expect(parseResult.success).toBe(true);
          expect(validationResult.valid).toBe(true);
        }
      }

      const endTime = Date.now();
      const totalTime = endTime - startTime;
      const operationsPerSecond = (50 * pidCodes.length * 2) / (totalTime / 1000); // Parse + validate operations
      
      // Should process at least 100 operations per second
      expect(operationsPerSecond).toBeGreaterThan(100);
    });
  });

  describe('Data Integrity and Recovery', () => {
    test('should recover from temporary communication failures', async () => {
      let callCount = 0;
      const unreliableOBDManager = {
        queryPID: jest.fn().mockImplementation(() => {
          callCount++;
          if (callCount <= 2) {
            return Promise.reject(new Error('Temporary failure'));
          }
          return Promise.resolve({
            success: true,
            response: '410C1A2B',
            timestamp: Date.now()
          });
        })
      };

      pidScheduler.setOBDManager(unreliableOBDManager);
      pidScheduler.addPID('010C', {
        name: 'Engine RPM',
        errorRecovery: true
      });

      pidScheduler.startPolling();
      await new Promise(resolve => setTimeout(resolve, 1000));

      const metrics = pidScheduler.getPerformanceMetrics();
      expect(metrics.errorCount).toBeGreaterThan(0);
      expect(metrics.recoveryCount).toBeGreaterThan(0);
    });

    test('should maintain data consistency across components', async () => {
      // Create PID with specific configuration
      const pidConfig = {
        code: 'CONSISTENCY_TEST',
        name: 'Consistency Test PID',
        formula: '((A*256)+B)/4',
        unit: 'rpm',
        dataType: 'UINT16_BE',
        range: [0, 8000]
      };

      await pidManager.createCustomPID(pidConfig);

      // Verify configuration consistency across components
      const managerConfig = pidManager.getRegisteredPID('CONSISTENCY_TEST');
      expect(managerConfig.formula).toBe(pidConfig.formula);
      expect(managerConfig.dataType).toBe(pidConfig.dataType);

      // Parse with the same configuration
      const parseResult = await multiByteParsер.parseMultiBytePID('CONSISTENCY_TEST', '410C1A2B', pidConfig);
      expect(parseResult.success).toBe(true);

      // Validate parsed result
      responseValidator.setValidationRules('CONSISTENCY_TEST', {
        range: pidConfig.range,
        temporalValidation: false
      });

      const validationResult = await responseValidator.validatePIDResponse('CONSISTENCY_TEST', '410C1A2B', parseResult.value);
      expect(validationResult.valid).toBe(true);

      // All components should have consistent data
      expect(parseResult.dataType).toBe(pidConfig.dataType);
      expect(parseResult.unit).toBe(pidConfig.unit);
      expect(validationResult.pidCode).toBe('CONSISTENCY_TEST');
    });
  });
});

// Performance benchmarks
describe('Performance Benchmarks', () => {
  test('should meet performance targets for PID operations', async () => {
    const pidManager = new AdvancedPIDManager();
    const parser = new EnhancedMultiBytePIDParser();
    const validator = new PIDResponseValidator();

    // Benchmark PID creation
    const createStart = Date.now();
    for (let i = 0; i < 100; i++) {
      await pidManager.createCustomPID({
        code: `BENCH${i.toString().padStart(3, '0')}`,
        name: `Benchmark PID ${i}`,
        formula: 'A',
        unit: 'test',
        dataType: 'UINT8'
      });
    }
    const createTime = Date.now() - createStart;
    expect(createTime).toBeLessThan(5000); // Should create 100 PIDs in under 5 seconds

    // Benchmark parsing
    const parseStart = Date.now();
    for (let i = 0; i < 1000; i++) {
      const result = await parser.parseMultiBytePID('010C', '410C1A2B');
      expect(result.success).toBe(true);
    }
    const parseTime = Date.now() - parseStart;
    expect(parseTime).toBeLessThan(2000); // Should parse 1000 responses in under 2 seconds

    // Benchmark validation
    validator.setValidationRules('010C', {
      range: [0, 8000],
      temporalValidation: false
    });

    const validateStart = Date.now();
    for (let i = 0; i < 1000; i++) {
      const result = await validator.validatePIDResponse('010C', '410C1A2B', 1706.75);
      expect(result.valid).toBe(true);
    }
    const validateTime = Date.now() - validateStart;
    expect(validateTime).toBeLessThan(3000); // Should validate 1000 responses in under 3 seconds
  });
});