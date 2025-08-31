// Test script to test Arduino code generation
const fs = require('fs');
const path = require('path');
const yaml = require('js-yaml');

// Load the current config
const configPath = path.join(__dirname, '..', 'config.yaml');
const configData = fs.readFileSync(configPath, 'utf8');
const config = yaml.load(configData);

console.log('Loaded config with gauges:', Object.keys(config.gauges || {}));

// Load template
const templatePath = path.join(__dirname, '..', 'gaugeforge.ino');
const templateCode = fs.readFileSync(templatePath, 'utf8');

// Test functions from main.js
function getGaugePins(gauge) {
  // Handle different gauge configuration formats
  let pins = { a1: 0, a2: 0, b1: 0, b2: 0 };
  
  if (gauge.pins) {
    // Direct pin configuration
    pins.a1 = gauge.pins.a1 || 0;
    pins.a2 = gauge.pins.a2 || 0;
    pins.b1 = gauge.pins.b1 || 0;
    pins.b2 = gauge.pins.b2 || 0;
  } else if (gauge.layout && gauge.gauges) {
    // Cluster format - use first gauge's pins as default
    const firstGauge = Object.values(gauge.gauges)[0];
    if (firstGauge && firstGauge.pins) {
      pins.a1 = firstGauge.pins.a1 || 0;
      pins.a2 = firstGauge.pins.a2 || 0;
      pins.b1 = firstGauge.pins.b1 || 0;
      pins.b2 = firstGauge.pins.b2 || 0;
    }
  } else if (gauge.gauge1 && gauge.gauge1.pins) {
    // Legacy format
    pins.a1 = gauge.gauge1.pins.a1 || 0;
    pins.a2 = gauge.gauge1.pins.a2 || 0;
    pins.b1 = gauge.gauge1.pins.b1 || 0;
    pins.b2 = gauge.gauge1.pins.b2 || 0;
  }
  
  return pins;
}

function generateGaugeInitialization(enabledGauges) {
  let code = `void initializeDefaultGauges() {\n  // Custom pin assignments generated from configuration\n`;
  
  enabledGauges.forEach(([gaugeId, gauge], index) => {
    const pins = getGaugePins(gauge);
    const gaugeName = gauge.name || gaugeId;
    
    code += `  // Gauge ${index}: ${gaugeName}\n`;
    code += `  gauges[${index}] = {${pins.a1}, ${pins.a2}, ${pins.b1}, ${pins.b2}, 0, 0, 0, 0, false, 2000, true};\n`;
  });
  
  // Initialize remaining gauges as disabled
  code += `  \n  // Initialize remaining gauges as disabled\n`;
  code += `  for (uint8_t i = ${enabledGauges.length}; i < MAX_GAUGES; i++) {\n`;
  code += `    gauges[i].enabled = false;\n`;
  code += `  }\n`;
  code += `  \n  activeGauges = ${enabledGauges.length};\n`;
  code += `}`;
  
  return code;
}

function generateConfigurationLoader(enabledGauges, config) {
  let code = `void loadConfigurationFromYAML() {\n`;
  code += `  Serial.println("=== Loading Custom Configuration ===");\n`;
  code += `  Serial.println("Applying custom pin assignments...");\n  \n`;
  code += `  activeGauges = ${enabledGauges.length};\n  \n`;
  
  enabledGauges.forEach(([gaugeId, gauge], index) => {
    const pins = getGaugePins(gauge);
    const gaugeName = gauge.name || gaugeId;
    
    code += `  // ${gaugeName} (gauge ${index})\n`;
    code += `  gauges[${index}] = {${pins.a1}, ${pins.a2}, ${pins.b1}, ${pins.b2}, 0, 0, 0, 0, false, 2000, true};\n`;
  });
  
  code += `  \n  // Disable remaining gauges\n`;
  code += `  for (uint8_t i = ${enabledGauges.length}; i < MAX_GAUGES; i++) {\n`;
  code += `    gauges[i].enabled = false;\n`;
  code += `  }\n  \n`;
  
  code += `  Serial.print("Active Gauges: "); Serial.println(activeGauges);\n`;
  code += `  Serial.println("Custom Gauge Pin Assignments:");\n`;
  
  enabledGauges.forEach(([gaugeId, gauge], index) => {
    const pins = getGaugePins(gauge);
    const gaugeName = gauge.name || gaugeId;
    code += `  Serial.println("  ${gaugeName}: ${pins.a1},${pins.a2},${pins.b1},${pins.b2}");\n`;
  });
  
  code += `  Serial.println("Custom configuration loaded successfully!");\n`;
  code += `}`;
  
  return code;
}

function generateCustomArduinoCode(templateCode, config) {
  let customCode = templateCode;
  
  // Add a header comment with generation info
  const timestamp = new Date().toISOString();
  const header = `/*
 * CUSTOM GENERATED GAUGEFORGE CODE
 * Generated from configuration at: ${timestamp}
 * 
 * This file was automatically generated from your GaugeForge configuration.
 * Pin assignments have been customized based on your gauge setup.
 * 
 * WARNING: Manual changes to this file may be overwritten if regenerated.
 */

`;

  customCode = header + customCode;
  
  // Generate pin assignments based on configuration
  if (config.gauges) {
    const gaugeEntries = Object.entries(config.gauges);
    const enabledGauges = gaugeEntries.filter(([id, gauge]) => gauge.enabled !== false);
    
    console.log('Found enabled gauges:', enabledGauges.map(([id, g]) => `${id}: ${g.name}`));
    
    // Generate the initializeDefaultGauges function replacement
    const gaugeInitCode = generateGaugeInitialization(enabledGauges);
    console.log('Generated gauge init code:', gaugeInitCode);
    
    // Replace the existing initializeDefaultGauges function
    const functionRegex = /void initializeDefaultGauges\(\) \{[\s\S]*?\n\}/;
    customCode = customCode.replace(functionRegex, gaugeInitCode);
    
    // Update activeGauges count
    const activeGaugesRegex = /uint8_t activeGauges = \d+;/;
    customCode = customCode.replace(activeGaugesRegex, `uint8_t activeGauges = ${enabledGauges.length};`);
    
    // Update configuration loading function
    const configLoadCode = generateConfigurationLoader(enabledGauges, config);
    const configFunctionRegex = /void loadConfigurationFromYAML\(\) \{[\s\S]*?\n\}/;
    customCode = customCode.replace(configFunctionRegex, configLoadCode);
  }
  
  return customCode;
}

// Test the generation
console.log('Testing Arduino code generation...');
const customCode = generateCustomArduinoCode(templateCode, config);

// Write test output
fs.writeFileSync('test-output.ino', customCode);
console.log('Generated test output written to test-output.ino');
console.log('First 500 characters:');
console.log(customCode.substring(0, 500));
