#!/usr/bin/env node

/**
 * Coverage Quality Gate Script
 * Validates that coverage meets minimum thresholds and prevents regression
 */

const fs = require('fs');
const path = require('path');

// Coverage thresholds (must match jest.config.js)
const GLOBAL_THRESHOLDS = {
  branches: 10,
  functions: 15,
  lines: 12,
  statements: 12
};

const CRITICAL_FILES = {
  'main.js': { branches: 20, functions: 25, lines: 20, statements: 20 },
  'calculated-pid-manager.js': { branches: 20, functions: 25, lines: 20, statements: 20 },
  'enhanced-obd-manager.js': { branches: 20, functions: 25, lines: 20, statements: 20 },
  'formula-engine.js': { branches: 20, functions: 25, lines: 20, statements: 20 }
};

function loadCoverageSummary() {
  const summaryPath = path.join(__dirname, '..', 'coverage', 'coverage-summary.json');
  
  if (!fs.existsSync(summaryPath)) {
    console.error('❌ Coverage summary not found. Run `npm run test:coverage` first.');
    process.exit(1);
  }
  
  return JSON.parse(fs.readFileSync(summaryPath, 'utf8'));
}

function checkGlobalThresholds(summary) {
  const global = summary.total;
  let passed = true;
  
  console.log('\n📊 Global Coverage Thresholds Check:');
  console.log('━'.repeat(50));
  
  Object.entries(GLOBAL_THRESHOLDS).forEach(([metric, threshold]) => {
    const actual = global[metric].pct;
    const status = actual >= threshold ? '✅' : '❌';
    const trend = actual >= threshold ? 'PASS' : 'FAIL';
    
    console.log(`${status} ${metric.padEnd(12)} ${actual.toFixed(2)}% (min: ${threshold}%) - ${trend}`);
    
    if (actual < threshold) {
      passed = false;
    }
  });
  
  return passed;
}

function checkCriticalFiles(summary) {
  let passed = true;
  
  console.log('\n🎯 Critical Files Coverage Check:');
  console.log('━'.repeat(60));
  
  Object.entries(CRITICAL_FILES).forEach(([filename, thresholds]) => {
    const fullPath = Object.keys(summary).find(key => key.endsWith(filename));
    
    if (!fullPath) {
      console.log(`⚠️  ${filename.padEnd(30)} - File not found in coverage report`);
      return;
    }
    
    const fileCoverage = summary[fullPath];
    console.log(`\n📄 ${filename}:`);
    
    Object.entries(thresholds).forEach(([metric, threshold]) => {
      const actual = fileCoverage[metric].pct;
      const status = actual >= threshold ? '✅' : '❌';
      const trend = actual >= threshold ? 'PASS' : 'FAIL';
      
      console.log(`   ${status} ${metric.padEnd(12)} ${actual.toFixed(2)}% (min: ${threshold}%) - ${trend}`);
      
      if (actual < threshold) {
        passed = false;
      }
    });
  });
  
  return passed;
}

function identifyUntested(summary) {
  const untested = [];
  
  Object.entries(summary).forEach(([filepath, coverage]) => {
    if (filepath === 'total') return;
    
    const filename = path.basename(filepath);
    if (coverage.statements.pct === 0) {
      untested.push({
        file: filename,
        lines: coverage.lines.total,
        functions: coverage.functions.total
      });
    }
  });
  
  if (untested.length > 0) {
    console.log('\n⚠️  Completely Untested Files:');
    console.log('━'.repeat(50));
    untested
      .sort((a, b) => b.lines - a.lines)
      .slice(0, 10) // Show top 10 largest untested files
      .forEach(({ file, lines, functions }) => {
        console.log(`   🔍 ${file.padEnd(35)} ${lines.toString().padStart(4)} lines, ${functions.toString().padStart(3)} functions`);
      });
      
    console.log(`\n   Total untested files: ${untested.length}`);
  }
  
  return untested;
}

function generateReport(summary, globalPassed, criticalPassed, untested) {
  const total = summary.total;
  
  console.log('\n' + '='.repeat(60));
  console.log('📋 COVERAGE QUALITY GATE REPORT');
  console.log('='.repeat(60));
  
  console.log(`\n📈 Overall Coverage: ${total.statements.pct.toFixed(2)}%`);
  console.log(`   Lines:      ${total.lines.pct.toFixed(2)}%`);
  console.log(`   Functions:  ${total.functions.pct.toFixed(2)}%`);
  console.log(`   Branches:   ${total.branches.pct.toFixed(2)}%`);
  
  console.log(`\n🎯 Quality Gates:`);
  console.log(`   Global Thresholds:    ${globalPassed ? '✅ PASSED' : '❌ FAILED'}`);
  console.log(`   Critical Files:       ${criticalPassed ? '✅ PASSED' : '❌ FAILED'}`);
  console.log(`   Untested Files:       ${untested.length} files (0% coverage)`);
  
  const overallPassed = globalPassed && criticalPassed;
  
  console.log(`\n🏁 Final Result: ${overallPassed ? '✅ QUALITY GATE PASSED' : '❌ QUALITY GATE FAILED'}`);
  
  if (!overallPassed) {
    console.log('\n💡 Next Steps:');
    console.log('   1. Run: npm run test:coverage:html');
    console.log('   2. Open: coverage/lcov-report/index.html');
    console.log('   3. Focus on critical untested files');
    console.log('   4. Add unit tests to increase coverage');
  }
  
  return overallPassed;
}

function main() {
  console.log('🚦 Starting Coverage Quality Gate Check...\n');
  
  try {
    const summary = loadCoverageSummary();
    
    const globalPassed = checkGlobalThresholds(summary);
    const criticalPassed = checkCriticalFiles(summary);
    const untested = identifyUntested(summary);
    
    const passed = generateReport(summary, globalPassed, criticalPassed, untested);
    
    // Store results for CI/CD
    const results = {
      timestamp: new Date().toISOString(),
      passed,
      globalPassed,
      criticalPassed,
      totalCoverage: summary.total.statements.pct,
      untestedFiles: untested.length
    };
    
    const resultsPath = path.join(__dirname, '..', 'coverage', 'quality-gate-results.json');
    fs.writeFileSync(resultsPath, JSON.stringify(results, null, 2));
    
    console.log(`\n📄 Results saved to: ${path.relative(process.cwd(), resultsPath)}`);
    
    // Exit with appropriate code
    process.exit(passed ? 0 : 1);
    
  } catch (error) {
    console.error('💥 Error running coverage check:', error.message);
    process.exit(1);
  }
}

if (require.main === module) {
  main();
}

module.exports = { loadCoverageSummary, checkGlobalThresholds, checkCriticalFiles };