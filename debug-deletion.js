// Debug script for testing gauge deletion
// Add this to the browser console when the GUI is running

async function testGaugeDeletion() {
    console.log('=== GAUGE DELETION TEST ===');
    
    // Get current gauges
    console.log('Current gauges before deletion:', Object.keys(app.currentConfig.gauges));
    
    // Pick the first gauge to delete
    const gaugeIds = Object.keys(app.currentConfig.gauges);
    if (gaugeIds.length === 0) {
        console.log('No gauges to delete');
        return;
    }
    
    const gaugeToDelete = gaugeIds[0];
    console.log('Attempting to delete gauge:', gaugeToDelete);
    
    // Check if DOM element exists
    const domElement = document.querySelector(`[data-gauge-id="${gaugeToDelete}"]`);
    console.log('DOM element found:', !!domElement);
    
    // Perform deletion
    await app.deleteGaugeCluster(gaugeToDelete);
    
    // Check results
    console.log('Gauges after deletion:', Object.keys(app.currentConfig.gauges));
    
    // Check if DOM was updated
    const domElementAfter = document.querySelector(`[data-gauge-id="${gaugeToDelete}"]`);
    console.log('DOM element still exists after deletion:', !!domElementAfter);
}

// Run the test
testGaugeDeletion();
