// Test script to verify gauge icon display
// Run this in the browser console when the application is open

console.log('Testing gauge icon display...');

// Check if SVG containers exist
const svgContainers = document.querySelectorAll('.gauge-svg-container');
console.log(`Found ${svgContainers.length} SVG containers`);

// Check for object elements loading SVG files
const svgObjects = document.querySelectorAll('object[data*="gauge-icons"]');
console.log(`Found ${svgObjects.length} SVG object elements`);

// Log the data sources
svgObjects.forEach((obj, index) => {
    console.log(`SVG Object ${index + 1}: ${obj.getAttribute('data')}`);
});

// Check for gauge displays
const gaugeDisplays = document.querySelectorAll('.individual-gauge, .single-gauge, .dual-gauge, .quad-gauge');
console.log(`Found ${gaugeDisplays.length} gauge displays`);

// Log gauge types from configs
if (window.app && window.app.currentConfig && window.app.currentConfig.gauges) {
    const gauges = window.app.currentConfig.gauges;
    console.log('Gauge configurations:');
    Object.entries(gauges).forEach(([id, config]) => {
        console.log(`  ${id}: ${config.gaugeType || 'undefined'} (${config.name})`);
    });
}
