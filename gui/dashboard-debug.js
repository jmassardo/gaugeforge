// Debug script to help diagnose dashboard issues
// This can be run in the browser console to check gauge positioning and status

function debugDashboard() {
    console.log('=== DASHBOARD DEBUG ===');
    
    const container = document.getElementById('dashboard-container');
    const gauges = document.querySelectorAll('.gauge-cluster');
    
    console.log('Container:', container);
    console.log('Found', gauges.length, 'gauge clusters');
    
    gauges.forEach((gauge, index) => {
        const id = gauge.dataset.gaugeId;
        const rect = gauge.getBoundingClientRect();
        const computedStyle = window.getComputedStyle(gauge);
        
        console.log(`Gauge ${index + 1} (${id}):`);
        console.log('  Dataset ID:', gauge.dataset.gaugeId);
        console.log('  Classes:', gauge.className);
        console.log('  Style left:', gauge.style.left);
        console.log('  Style top:', gauge.style.top);
        console.log('  Computed position:', computedStyle.position);
        console.log('  Bounding rect:', {
            x: rect.x,
            y: rect.y,
            width: rect.width,
            height: rect.height
        });
        
        // Check for control buttons
        const controls = gauge.querySelector('.gauge-controls');
        const editBtn = gauge.querySelector('[data-action="edit"]');
        
        console.log('  Has controls:', !!controls);
        console.log('  Has edit button:', !!editBtn);
        
        if (editBtn) {
            console.log('  Edit button dataset:', editBtn.dataset);
        }
    });
    
    // Check if app exists and config is loaded
    if (typeof app !== 'undefined' && app.currentConfig) {
        console.log('App exists and config loaded');
        console.log('Config gauges:', Object.keys(app.currentConfig.gauges || {}));
        
        // Check positions in config
        Object.entries(app.currentConfig.gauges || {}).forEach(([id, config]) => {
            if (config.position) {
                console.log(`Config position for ${id}:`, config.position);
            } else {
                console.log(`No position in config for ${id}`);
            }
        });
    } else {
        console.log('App not found or config not loaded');
    }
    
    console.log('=== END DEBUG ===');
}

// Auto-run the debug after 3 seconds to allow for initialization
setTimeout(() => {
    console.log('Auto-running dashboard debug...');
    debugDashboard();
}, 3000);

// Make it available globally
window.debugDashboard = debugDashboard;
