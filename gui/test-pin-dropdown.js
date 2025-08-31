// Test script to verify pin dropdown generation
const yaml = require('js-yaml');
const fs = require('fs');

// Read the config file
const configPath = '../config.yaml';
const configYaml = fs.readFileSync(configPath, 'utf8');
const config = yaml.load(configYaml);

// Extended pin list for Arduino Mega support
const availablePins = [
    2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12, 13, 14, 15, 16, 17, 18, 19, 20, 21, 22, 23, 24, 25, 26, 27, 28, 29, 30, 31,
    32, 33, 34, 35, 36, 37, 38, 39, 40, 41, 42, 43, 44, 45, 46, 47, 48, 49, 50, 51, 52, 53,
    'A0', 'A1', 'A2', 'A3', 'A4', 'A5', 'A6', 'A7', 'A8', 'A9', 'A10', 'A11', 'A12', 'A13', 'A14', 'A15'
];

// Copy the generatePinOptions function from script.js
function generatePinOptions(selectedPin = null) {
    console.log('generatePinOptions called with:', selectedPin, 'type:', typeof selectedPin);
    
    let html = '<option value="">Select Pin...</option>';
    availablePins.forEach(pin => {
        const isSelected = (pin == selectedPin || pin == String(selectedPin)) ? ' selected' : '';
        console.log(`  Pin ${pin}: ${pin} == ${selectedPin} -> ${pin == selectedPin}, ${pin} == ${String(selectedPin)} -> ${pin == String(selectedPin)}, isSelected: ${isSelected !== ''}`);
        html += `<option value="${pin}"${isSelected}>Pin ${pin}</option>`;
    });
    return html;
}

// Test with speedometer pins
console.log('=== TESTING PIN DROPDOWN GENERATION ===');
console.log('Config loaded:', !!config);
console.log('Speedometer config:', config.gauges.speedometer);

if (config.gauges.speedometer && config.gauges.speedometer.pins) {
    const speedPins = config.gauges.speedometer.pins;
    console.log('Speedometer pins:', speedPins);
    
    console.log('\n--- Testing a1 pin (should be 8) ---');
    const a1Value = speedPins.a1;
    console.log('a1 value:', a1Value, 'type:', typeof a1Value);
    
    const a1Options = generatePinOptions(a1Value);
    console.log('Generated HTML length:', a1Options.length);
    
    // Check if pin 8 is selected
    const pin8Selected = a1Options.includes('value="8" selected');
    console.log('Pin 8 selected:', pin8Selected);
    
    if (!pin8Selected) {
        console.log('ERROR: Pin 8 should be selected but is not!');
        console.log('Looking for:', 'value="8" selected');
        console.log('In HTML:', a1Options.substring(0, 500));
    } else {
        console.log('SUCCESS: Pin 8 is correctly selected');
    }
}

console.log('=== END TEST ===');
