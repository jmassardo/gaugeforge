// Test script to verify the gauge type dropdown functionality
// This can be run in the browser console when the app is running

console.log('Testing gauge type dropdown functionality...');

// Simulate clicking on a dashboard position to add a gauge
function testAddGauge() {
    // Check if the configuration modal appears directly without layout modal
    const layoutModal = document.getElementById('layout-modal');
    const configModal = document.getElementById('config-modal');
    
    console.log('Layout modal exists:', !!layoutModal);
    console.log('Config modal exists:', !!configModal);
    
    // Check if gauge type dropdown exists in config modal
    const gaugeTypeSelect = document.getElementById('gauge-type-select');
    console.log('Gauge type select exists:', !!gaugeTypeSelect);
    
    if (gaugeTypeSelect) {
        console.log('Gauge type options count:', gaugeTypeSelect.options.length);
        console.log('First few options:', Array.from(gaugeTypeSelect.options).slice(0, 3).map(opt => opt.value));
    }
    
    return {
        layoutModalExists: !!layoutModal,
        configModalExists: !!configModal,
        gaugeTypeSelectExists: !!gaugeTypeSelect,
        optionsCount: gaugeTypeSelect ? gaugeTypeSelect.options.length : 0
    };
}

// Test function to simulate the add gauge flow
function simulateAddGauge() {
    // Find an add gauge button or trigger
    const gaugeSection = document.getElementById('gauges');
    if (gaugeSection) {
        console.log('Found gauges section, simulating add gauge...');
        
        // Try to find the dashboard and click an empty area
        const dashboard = document.getElementById('dashboard-container');
        if (dashboard) {
            // Simulate a click event that would normally trigger showAddGaugeModal
            const event = new MouseEvent('click', {
                bubbles: true,
                cancelable: true,
                view: window
            });
            
            dashboard.dispatchEvent(event);
            
            // Check the modal state after a short delay
            setTimeout(() => {
                const result = testAddGauge();
                console.log('Add gauge simulation result:', result);
            }, 100);
        }
    }
}

// Export test functions
if (typeof window !== 'undefined') {
    window.testAddGauge = testAddGauge;
    window.simulateAddGauge = simulateAddGauge;
}

console.log('Test functions loaded. Run testAddGauge() or simulateAddGauge() in console to test.');
