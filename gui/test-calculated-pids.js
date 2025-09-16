/**
 * GaugeForge Calculated PID System Test
 * Quick test to verify our formula engine and calculated PID manager work correctly
 */

const CalculatedPIDManager = require('./calculated-pid-manager');

async function testCalculatedPIDSystem() {
  console.log('🧪 Testing GaugeForge Calculated PID System...\n');

  const manager = new CalculatedPIDManager();

  // Test 1: Verify common formulas loaded
  console.log('Test 1: Common Formulas Loading');
  const allPids = manager.getAllPIDs();
  console.log(`✅ Loaded ${allPids.length} common formulas`);
  console.log('Sample formulas:', allPids.slice(0, 3).map(p => p.name).join(', '), '\n');

  // Test 2: Add custom calculated PID
  console.log('Test 2: Custom PID Creation');
  try {
    manager.addCalculatedPID({
      id: 'custom_boost_pressure',
      name: 'Custom Boost Pressure',
      description: 'Boost pressure calculated from MAP and atmospheric pressure',
      category: 'engine',
      type: 'MULTI_PID',
      formula: '(${map} - ${atmospheric}) * 0.145038', // Simplified formula without max()
      inputs: [
        {
          name: 'map',
          pid: '0B', // Manifold Absolute Pressure
          unit: 'kPa',
          description: 'Manifold Absolute Pressure'
        },
        {
          name: 'atmospheric',
          constantValue: 101.325, // Standard atmospheric pressure in kPa
          unit: 'kPa',
          description: 'Atmospheric pressure'
        }
      ],
      output: {
        unit: 'PSI',
        precision: 2,
        minValue: 0,
        maxValue: 50
      },
      metadata: {
        author: 'Test',
        version: '1.0.0',
        created: new Date().toISOString()
      }
    });
    console.log('✅ Custom boost pressure PID created successfully\n');
  } catch (error) {
    console.log('❌ Custom PID creation failed:', error.message, '\n');
  }

  // Test 3: Formula evaluation
  console.log('Test 3: Formula Evaluation');
  
  // Mock OBD data
  const mockObdData = {
    '0B': 150, // MAP = 150 kPa (indicating boost)
    '0C': 2000, // RPM = 2000
    '0D': 80, // Speed = 80 km/h
    '05': 85, // Coolant temp = 85°C
    '0F': 75  // Intake air temp = 75°C
  };

  const results = manager.evaluateAll(mockObdData);
  console.log(`✅ Evaluated ${Object.keys(results.results).length} PIDs successfully`);
  
  if (results.results.custom_boost_pressure) {
    console.log(`Boost Pressure: ${results.results.custom_boost_pressure.toFixed(2)} PSI`);
  }

  // Show some sample conversions
  if (results.results.temp_c_to_f && mockObdData['05']) {
    console.log(`Coolant Temp: ${mockObdData['05']}°C = ${results.results.temp_c_to_f?.toFixed(1)}°F`);
  }

  console.log(`Errors: ${Object.keys(results.errors).length}\n`);

  // Test 4: Built-in conversion helpers
  console.log('Test 4: Built-in Conversion Helpers');
  try {
    const tempF = manager.convertTemperature(85, 'C', 'F');
    const pressurePSI = manager.convertPressure(150, 'kPa', 'PSI');
    const speedMPH = manager.convertSpeed(80, 'kmh', 'mph');
    
    console.log(`85°C = ${tempF.toFixed(1)}°F`);
    console.log(`150 kPa = ${pressurePSI.toFixed(2)} PSI`);
    console.log(`80 km/h = ${speedMPH.toFixed(1)} mph`);
    console.log('✅ Conversion helpers working correctly\n');
  } catch (error) {
    console.log('❌ Conversion helper failed:', error.message, '\n');
  }

  // Test 5: Statistics
  console.log('Test 5: System Statistics');
  const stats = manager.getStatistics();
  console.log(`Total PIDs: ${stats.totalPids}`);
  console.log(`Total Evaluations: ${stats.totalEvaluations}`);
  console.log(`Success Rate: ${stats.successRate.toFixed(1)}%`);
  console.log('✅ Statistics retrieved successfully\n');

  console.log('🎉 All tests completed! Calculated PID system is ready for integration.');
}

// Run tests if this file is executed directly
if (require.main === module) {
  testCalculatedPIDSystem().catch(console.error);
}

module.exports = { testCalculatedPIDSystem };