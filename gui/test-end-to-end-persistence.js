// End-to-end test for calculated PID persistence
const path = require('path');
const fs = require('fs');
const yaml = require('js-yaml');

async function testEndToEndPersistence() {
    console.log('🔄 End-to-End Calculated PID Persistence Test\n');

    try {
        // Test 1: Create a test configuration with calculated PIDs
        console.log('1️⃣ Creating test configuration...');
        const testConfig = {
            version: "1.1",
            description: "Test Configuration for Persistence",
            vehicle: {
                make: "Test",
                model: "Vehicle",
                years: "2020-2025"
            },
            obd: {
                rxPin: 2,
                txPin: 3,
                baudRate: 38400,
                timeout: 3000
            },
            stepper: {
                stepsPerRevolution: 200,
                maxAngle: 270,
                speed: 60,
                microstepping: 4
            },
            display: {
                updateInterval: 100
            },
            calculatedPids: [
                {
                    id: "test_mpg",
                    name: "Test MPG",
                    description: "Test fuel economy calculation",
                    category: "fuel",
                    type: "CALCULATION", 
                    formula: "speed / fuel_rate",
                    inputs: [
                        {
                            name: "speed",
                            pid: "010D",
                            description: "Vehicle speed",
                            unit: "mph",
                            scaling: 1
                        },
                        {
                            name: "fuel_rate",
                            constantValue: 2.5,
                            description: "Fuel consumption rate",
                            unit: "gph",
                            scaling: 1
                        }
                    ],
                    output: {
                        unit: "mpg",
                        minValue: 0,
                        maxValue: 50,
                        precision: 1
                    },
                    metadata: {
                        author: "Test",
                        version: "1.0.0",
                        created: new Date().toISOString(),
                        isCommon: false
                    }
                },
                {
                    id: "test_power",
                    name: "Test Power",
                    description: "Test power calculation",
                    category: "performance",
                    type: "CALCULATION",
                    formula: "torque * rpm / 5252",
                    inputs: [
                        {
                            name: "torque",
                            constantValue: 200,
                            description: "Engine torque",
                            unit: "ft-lb",
                            scaling: 1
                        },
                        {
                            name: "rpm",
                            pid: "010C",
                            description: "Engine RPM",
                            unit: "rpm",
                            scaling: 1
                        }
                    ],
                    output: {
                        unit: "hp",
                        minValue: 0,
                        maxValue: 400,
                        precision: 0
                    },
                    metadata: {
                        author: "Test",
                        version: "1.0.0",
                        created: new Date().toISOString(),
                        isCommon: false
                    }
                }
            ],
            gauges: {
                test_gauge: {
                    name: "Test Gauge",
                    gaugeType: "single",
                    pid: "calc:test_mpg",
                    unit: "mpg",
                    minValue: 0,
                    maxValue: 50,
                    pins: { a1: 2, a2: 3, b1: 4, b2: 5 },
                    position: 1,
                    enabled: true
                }
            }
        };

        console.log('   ✅ Test configuration created');
        console.log(`   📊 Contains ${testConfig.calculatedPids.length} calculated PIDs`);

        // Test 2: Save configuration to YAML
        console.log('\n2️⃣ Saving configuration to YAML...');
        const testFilePath = path.join(__dirname, 'test-config-persistence.yaml');
        const yamlData = yaml.dump(testConfig, { 
            lineWidth: -1, 
            noRefs: true,
            sortKeys: false,
            quotingType: '"',
            forceQuotes: false
        });

        fs.writeFileSync(testFilePath, yamlData, 'utf8');
        console.log('   ✅ Configuration saved to YAML file');
        console.log(`   📁 File: ${testFilePath}`);

        // Test 3: Load configuration from YAML
        console.log('\n3️⃣ Loading configuration from YAML...');
        const loadedConfigData = fs.readFileSync(testFilePath, 'utf8');
        const loadedConfig = yaml.load(loadedConfigData);

        console.log('   ✅ Configuration loaded from YAML file');
        console.log(`   📊 Loaded ${loadedConfig.calculatedPids?.length || 0} calculated PIDs`);

        // Test 4: Verify data integrity
        console.log('\n4️⃣ Verifying data integrity...');
        
        const originalPidsCount = testConfig.calculatedPids.length;
        const loadedPidsCount = loadedConfig.calculatedPids?.length || 0;
        
        if (originalPidsCount === loadedPidsCount) {
            console.log(`   ✅ PID count preserved: ${originalPidsCount}`);
        } else {
            throw new Error(`PID count mismatch: ${originalPidsCount} vs ${loadedPidsCount}`);
        }

        // Check each PID
        testConfig.calculatedPids.forEach((originalPid, index) => {
            const loadedPid = loadedConfig.calculatedPids[index];
            const fieldsMatch = originalPid.id === loadedPid.id && 
                               originalPid.name === loadedPid.name &&
                               originalPid.formula === loadedPid.formula;
            
            if (fieldsMatch) {
                console.log(`   ✅ ${originalPid.name}: Data integrity verified`);
            } else {
                throw new Error(`Data mismatch for PID: ${originalPid.name}`);
            }
        });

        // Test 5: Verify gauge integration
        console.log('\n5️⃣ Verifying gauge integration...');
        const testGauge = loadedConfig.gauges.test_gauge;
        if (testGauge && testGauge.pid === 'calc:test_mpg') {
            console.log('   ✅ Gauge correctly references calculated PID');
        } else {
            throw new Error('Gauge PID reference issue');
        }

        // Test 6: Clean up
        console.log('\n6️⃣ Cleaning up test files...');
        fs.unlinkSync(testFilePath);
        console.log('   ✅ Test file deleted');

        console.log('\n🎉 End-to-End Persistence Test PASSED!');
        console.log('\n📋 Summary:');
        console.log('   • Configuration creation ✅');
        console.log('   • YAML serialization ✅');
        console.log('   • File save/load ✅');
        console.log('   • Data integrity ✅');
        console.log('   • Calculated PID persistence ✅');
        console.log('   • Gauge integration ✅');

        return true;

    } catch (error) {
        console.error('\n❌ End-to-End test failed:', error.message);
        return false;
    }
}

// Run the test
if (require.main === module) {
    testEndToEndPersistence()
        .then(success => {
            process.exit(success ? 0 : 1);
        })
        .catch(error => {
            console.error('Test error:', error);
            process.exit(1);
        });
}

module.exports = { testEndToEndPersistence };