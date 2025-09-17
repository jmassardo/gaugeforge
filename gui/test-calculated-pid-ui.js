// Test script to verify calculated PID management interface integration

console.log('Testing calculated PID management interface...');

// Test that the new section exists
const calculatedPidsSection = document.getElementById('calculated-pids');
if (calculatedPidsSection) {
  console.log('✅ Calculated PIDs section found');
} else {
  console.error('❌ Calculated PIDs section not found');
}

// Test that the navigation link exists
const navLink = document.querySelector('a[data-section="calculated-pids"]');
if (navLink) {
  console.log('✅ Navigation link found');
} else {
  console.error('❌ Navigation link not found');
}

// Test that the buttons exist
const addButton = document.getElementById('add-calculated-pid-btn');
const formulaButton = document.getElementById('open-formula-builder-btn');

if (addButton && formulaButton) {
  console.log('✅ Control buttons found');
} else {
  console.error('❌ Control buttons missing');
}

// Test that the container elements exist
const container = document.getElementById('calculated-pids-container');
const countElement = document.getElementById('calculated-pids-count');
const noCalculatedPids = document.getElementById('no-calculated-pids');

if (container && countElement && noCalculatedPids) {
  console.log('✅ Container elements found');
} else {
  console.error('❌ Container elements missing');
}

console.log('Test completed. Check browser console for results.');