// Quick test to verify calculated PID system is working
const { ipcRenderer } = require('electron');

async function testCalculatedPidInterface() {
    console.log('Testing calculated PID management interface...');
    
    try {
        // Test 1: Get existing calculated PIDs
        console.log('\n📊 Test 1: Getting existing calculated PIDs');
        const result = await ipcRenderer.invoke('get-calculated-pids');
        console.log('Result:', result);
        
        if (result.success) {
            console.log(`✅ Found ${result.pids.length} existing calculated PIDs`);
            
            if (result.pids.length > 0) {
                console.log('Existing PIDs:');
                result.pids.forEach(pid => {
                    console.log(`  - ${pid.name} (${pid.id}): ${pid.formula}`);
                });
            }
        } else {
            console.log('❌ Failed to get calculated PIDs:', result.error);
        }
        
        // Test 2: Create a test calculated PID
        console.log('\n➕ Test 2: Creating a test calculated PID');
        const testPid = {
            name: 'Test Boost PSI',
            description: 'Test calculated PID for boost pressure in PSI',
            formula: '(MAP - 101.325) * 0.145038',
            unit: 'psi'
        };
        
        const addResult = await ipcRenderer.invoke('add-calculated-pid', testPid);
        console.log('Add result:', addResult);
        
        if (addResult.success) {
            console.log(`✅ Successfully created test calculated PID with ID: ${addResult.pidId}`);
            
            // Test 3: Verify it was added
            console.log('\n🔍 Test 3: Verifying calculated PID was added');
            const verifyResult = await ipcRenderer.invoke('get-calculated-pids');
            if (verifyResult.success) {
                const testPidFound = verifyResult.pids.find(p => p.id === addResult.pidId);
                if (testPidFound) {
                    console.log('✅ Test calculated PID found in list:', testPidFound);
                } else {
                    console.log('❌ Test calculated PID not found in list');
                }
            }
            
            // Test 4: Clean up - remove the test PID
            console.log('\n🗑️  Test 4: Cleaning up test calculated PID');
            const removeResult = await ipcRenderer.invoke('remove-calculated-pid', addResult.pidId);
            console.log('Remove result:', removeResult);
            
            if (removeResult.success) {
                console.log('✅ Test calculated PID removed successfully');
            } else {
                console.log('❌ Failed to remove test calculated PID:', removeResult.error);
            }
            
        } else {
            console.log('❌ Failed to create test calculated PID:', addResult.error);
        }
        
        console.log('\n🎉 Calculated PID interface test completed!');
        
    } catch (error) {
        console.error('❌ Test failed with error:', error);
    }
}

// Run the test
testCalculatedPidInterface();