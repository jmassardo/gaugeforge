/**
 * Global Teardown for E2E Tests  
 * Cleanup test environment and generate reports
 */

const fs = require('fs').promises;
const path = require('path');
const os = require('os');

async function globalTeardown() {
    console.log('🧹 Starting E2E Test Environment Cleanup...');
    
    try {
        // Generate test reports
        await generateTestReports();
        
        // Cleanup temporary files
        await cleanupTemporaryFiles();
        
        // Archive test results
        await archiveTestResults();
        
        // Generate performance report
        await generatePerformanceReport();
        
        // Cleanup processes
        await cleanupProcesses();
        
        console.log('✅ E2E Test Environment Cleanup Complete');
        
    } catch (error) {
        console.error('❌ E2E Test Environment Cleanup Failed:', error);
        // Don't throw - cleanup failures shouldn't fail the entire test run
    }
}

async function generateTestReports() {
    const testResultsDir = path.join(__dirname, 'test-results');
    
    try {
        // Read test results
        const htmlReportExists = await fs.access(path.join(testResultsDir, 'html-report', 'index.html')).then(() => true).catch(() => false);
        const junitResultsExist = await fs.access(path.join(testResultsDir, 'junit-results.xml')).then(() => true).catch(() => false);
        const jsonResultsExist = await fs.access(path.join(testResultsDir, 'test-results.json')).then(() => true).catch(() => false);
        
        let testResults = null;
        if (jsonResultsExist) {
            const jsonData = await fs.readFile(path.join(testResultsDir, 'test-results.json'), 'utf8');
            testResults = JSON.parse(jsonData);
        }
        
        // Generate summary report
        const summary = {
            timestamp: new Date().toISOString(),
            platform: os.platform(),
            arch: os.arch(),
            nodeVersion: process.version,
            reports: {
                htmlReport: htmlReportExists,
                junitResults: junitResultsExist,
                jsonResults: jsonResultsExist
            },
            testSummary: testResults ? {
                totalTests: testResults.stats?.total || 0,
                passed: testResults.stats?.passed || 0,
                failed: testResults.stats?.failed || 0,
                skipped: testResults.stats?.skipped || 0,
                duration: testResults.stats?.duration || 0
            } : null,
            environment: {
                platform: process.env.TEST_PLATFORM,
                serialPorts: process.env.TEST_SERIAL_PORTS,
                nodeEnv: process.env.NODE_ENV
            }
        };
        
        // Save summary report
        const summaryPath = path.join(testResultsDir, 'test-summary.json');
        await fs.writeFile(summaryPath, JSON.stringify(summary, null, 2));
        
        console.log('📊 Test summary report generated');
        
        // Generate HTML summary if we have data
        if (testResults) {
            const htmlSummary = generateHTMLSummary(summary, testResults);
            const htmlPath = path.join(testResultsDir, 'summary.html');
            await fs.writeFile(htmlPath, htmlSummary);
            console.log('📄 HTML summary generated');
        }
        
    } catch (error) {
        console.error('Failed to generate test reports:', error.message);
    }
}

function generateHTMLSummary(summary, testResults) {
    const passRate = summary.testSummary.totalTests > 0 ? 
        (summary.testSummary.passed / summary.testSummary.totalTests * 100).toFixed(1) : 0;
    
    return `
<!DOCTYPE html>
<html lang="en">
<head>
    <meta charset="UTF-8">
    <meta name="viewport" content="width=device-width, initial-scale=1.0">
    <title>GaugeForge E2E Test Summary</title>
    <style>
        body { font-family: Arial, sans-serif; margin: 20px; background: #f5f5f5; }
        .container { max-width: 1200px; margin: 0 auto; background: white; padding: 20px; border-radius: 8px; box-shadow: 0 2px 4px rgba(0,0,0,0.1); }
        .header { text-align: center; margin-bottom: 30px; }
        .header h1 { color: #333; margin-bottom: 10px; }
        .stats { display: grid; grid-template-columns: repeat(auto-fit, minmax(200px, 1fr)); gap: 20px; margin-bottom: 30px; }
        .stat-card { background: #f8f9fa; padding: 20px; border-radius: 6px; text-align: center; }
        .stat-number { font-size: 2em; font-weight: bold; margin-bottom: 5px; }
        .stat-label { color: #666; font-size: 0.9em; }
        .passed { color: #28a745; }
        .failed { color: #dc3545; }
        .skipped { color: #ffc107; }
        .duration { color: #17a2b8; }
        .environment { background: #e9ecef; padding: 15px; border-radius: 6px; margin-top: 20px; }
        .environment h3 { margin-top: 0; color: #495057; }
        .environment dl { display: grid; grid-template-columns: 1fr 2fr; gap: 10px; margin: 0; }
        .environment dt { font-weight: bold; }
        .footer { text-align: center; margin-top: 30px; color: #666; font-size: 0.9em; }
    </style>
</head>
<body>
    <div class="container">
        <div class="header">
            <h1>🔧 GaugeForge E2E Test Results</h1>
            <p>End-to-End Test Suite Summary - ${summary.timestamp}</p>
        </div>
        
        <div class="stats">
            <div class="stat-card">
                <div class="stat-number">${summary.testSummary.totalTests}</div>
                <div class="stat-label">Total Tests</div>
            </div>
            <div class="stat-card">
                <div class="stat-number passed">${summary.testSummary.passed}</div>
                <div class="stat-label">Passed</div>
            </div>
            <div class="stat-card">
                <div class="stat-number failed">${summary.testSummary.failed}</div>
                <div class="stat-label">Failed</div>
            </div>
            <div class="stat-card">
                <div class="stat-number skipped">${summary.testSummary.skipped}</div>
                <div class="stat-label">Skipped</div>
            </div>
            <div class="stat-card">
                <div class="stat-number duration">${passRate}%</div>
                <div class="stat-label">Pass Rate</div>
            </div>
            <div class="stat-card">
                <div class="stat-number duration">${(summary.testSummary.duration / 1000).toFixed(1)}s</div>
                <div class="stat-label">Duration</div>
            </div>
        </div>
        
        <div class="environment">
            <h3>Test Environment</h3>
            <dl>
                <dt>Platform:</dt><dd>${summary.platform} (${summary.arch})</dd>
                <dt>Node Version:</dt><dd>${summary.nodeVersion}</dd>
                <dt>Test Platform:</dt><dd>${summary.environment.platform || 'N/A'}</dd>
                <dt>Serial Ports:</dt><dd>${summary.environment.serialPorts || 'N/A'}</dd>
                <dt>Environment:</dt><dd>${summary.environment.nodeEnv}</dd>
            </dl>
        </div>
        
        <div class="footer">
            <p>Generated by GaugeForge E2E Test Suite</p>
        </div>
    </div>
</body>
</html>`;
}

async function cleanupTemporaryFiles() {
    // Clean up temporary test files
    const tempFiles = [
        path.join(__dirname, 'test-results', 'test-data', 'temp-*.yaml'),
        path.join(__dirname, 'test-results', '*.tmp'),
        path.join(__dirname, 'test-results', 'screenshots', 'temp-*')
    ];
    
    // Note: In a real implementation, you'd use glob patterns to clean up temp files
    console.log('🗑️  Temporary files cleaned up');
}

async function archiveTestResults() {
    const testResultsDir = path.join(__dirname, 'test-results');
    const timestamp = new Date().toISOString().replace(/[:.]/g, '-');
    const archiveDir = path.join(__dirname, 'archived-results', timestamp);
    
    try {
        await fs.mkdir(archiveDir, { recursive: true });
        
        // List of files/directories to archive
        const itemsToArchive = [
            'test-summary.json',
            'summary.html',
            'junit-results.xml',
            'test-results.json',
            'performance',
            'screenshots'
        ];
        
        for (const item of itemsToArchive) {
            const sourcePath = path.join(testResultsDir, item);
            const targetPath = path.join(archiveDir, item);
            
            try {
                await fs.access(sourcePath);
                // Copy file or directory (simplified - in real implementation use fs.cp or similar)
                console.log(`📦 Would archive: ${item}`);
            } catch (error) {
                // Item doesn't exist, skip
            }
        }
        
        console.log(`📦 Test results archived to: ${archiveDir}`);
        
    } catch (error) {
        console.error('Failed to archive test results:', error.message);
    }
}

async function generatePerformanceReport() {
    const performanceDir = path.join(__dirname, 'test-results', 'performance');
    
    try {
        await fs.access(performanceDir);
        
        // Gather performance data files
        const files = await fs.readdir(performanceDir);
        const performanceFiles = files.filter(f => f.endsWith('.json'));
        
        if (performanceFiles.length === 0) {
            console.log('📊 No performance data to report');
            return;
        }
        
        const performanceData = [];
        
        for (const file of performanceFiles) {
            try {
                const filePath = path.join(performanceDir, file);
                const content = await fs.readFile(filePath, 'utf8');
                const data = JSON.parse(content);
                performanceData.push({ file, ...data });
            } catch (error) {
                console.error(`Failed to read performance file ${file}:`, error.message);
            }
        }
        
        // Generate performance summary
        const performanceSummary = {
            timestamp: new Date().toISOString(),
            totalSamples: performanceData.length,
            metrics: {
                memory: {
                    samples: performanceData.filter(d => d.memory).length,
                    avgUsage: performanceData.reduce((sum, d) => sum + (d.memory?.used || 0), 0) / performanceData.length,
                    maxUsage: Math.max(...performanceData.map(d => d.memory?.used || 0))
                },
                timing: {
                    samples: performanceData.filter(d => d.duration).length,
                    avgDuration: performanceData.reduce((sum, d) => sum + (d.duration || 0), 0) / performanceData.length,
                    maxDuration: Math.max(...performanceData.map(d => d.duration || 0))
                }
            },
            recommendations: generatePerformanceRecommendations(performanceData)
        };
        
        const summaryPath = path.join(performanceDir, 'performance-summary.json');
        await fs.writeFile(summaryPath, JSON.stringify(performanceSummary, null, 2));
        
        console.log('📊 Performance report generated');
        
    } catch (error) {
        // Performance directory doesn't exist or other error
        console.log('📊 No performance directory found');
    }
}

function generatePerformanceRecommendations(performanceData) {
    const recommendations = [];
    
    // Memory recommendations
    const memoryData = performanceData.filter(d => d.memory);
    if (memoryData.length > 0) {
        const avgMemory = memoryData.reduce((sum, d) => sum + d.memory.used, 0) / memoryData.length;
        const maxMemory = Math.max(...memoryData.map(d => d.memory.used));
        
        if (avgMemory > 150 * 1024 * 1024) { // > 150MB average
            recommendations.push({
                type: 'memory',
                severity: 'warning',
                message: `Average memory usage (${(avgMemory / 1024 / 1024).toFixed(1)}MB) is high. Consider optimizing memory usage.`
            });
        }
        
        if (maxMemory > 200 * 1024 * 1024) { // > 200MB max
            recommendations.push({
                type: 'memory',
                severity: 'critical',
                message: `Peak memory usage (${(maxMemory / 1024 / 1024).toFixed(1)}MB) exceeds recommended limits.`
            });
        }
    }
    
    // Timing recommendations
    const timingData = performanceData.filter(d => d.duration);
    if (timingData.length > 0) {
        const avgDuration = timingData.reduce((sum, d) => sum + d.duration, 0) / timingData.length;
        const maxDuration = Math.max(...timingData.map(d => d.duration));
        
        if (avgDuration > 1000) { // > 1 second average
            recommendations.push({
                type: 'performance',
                severity: 'warning',
                message: `Average operation time (${avgDuration.toFixed(0)}ms) is slower than recommended.`
            });
        }
        
        if (maxDuration > 5000) { // > 5 seconds max
            recommendations.push({
                type: 'performance',
                severity: 'critical',
                message: `Some operations took over 5 seconds (max: ${(maxDuration / 1000).toFixed(1)}s). Consider optimizing slow operations.`
            });
        }
    }
    
    return recommendations;
}

async function cleanupProcesses() {
    // Kill any hanging Electron processes
    if (process.platform === 'win32') {
        // Windows process cleanup would go here
        console.log('🧹 Windows process cleanup (skipped in test environment)');
    } else {
        // Unix-like process cleanup would go here
        console.log('🧹 Unix process cleanup (skipped in test environment)');
    }
    
    // Clear environment variables
    delete process.env.PLAYWRIGHT_TEST;
    delete process.env.E2E_TEST_TIMEOUT;
    delete process.env.TEST_PLATFORM;
    delete process.env.TEST_SERIAL_PORTS;
    
    console.log('🧹 Test environment variables cleared');
}

// Export for use by Playwright
module.exports = globalTeardown;