#!/usr/bin/env node

/**
 * Coverage Trend Tracker
 * Tracks coverage changes over time and identifies improvements/regressions
 */

const fs = require('fs');
const path = require('path');

const TREND_FILE = path.join(__dirname, '..', 'coverage', 'coverage-trends.json');
const MAX_HISTORY = 50; // Keep last 50 coverage runs

function loadCurrentCoverage() {
  const summaryPath = path.join(__dirname, '..', 'coverage', 'coverage-summary.json');
  
  if (!fs.existsSync(summaryPath)) {
    console.error('❌ Coverage summary not found. Run `npm run test:coverage` first.');
    process.exit(1);
  }
  
  return JSON.parse(fs.readFileSync(summaryPath, 'utf8'));
}

function loadTrendHistory() {
  if (!fs.existsSync(TREND_FILE)) {
    return [];
  }
  
  return JSON.parse(fs.readFileSync(TREND_FILE, 'utf8'));
}

function saveTrendHistory(history) {
  // Ensure coverage directory exists
  const coverageDir = path.dirname(TREND_FILE);
  if (!fs.existsSync(coverageDir)) {
    fs.mkdirSync(coverageDir, { recursive: true });
  }
  
  fs.writeFileSync(TREND_FILE, JSON.stringify(history, null, 2));
}

function addCoveragePoint(history, coverage) {
  const total = coverage.total;
  
  const point = {
    timestamp: new Date().toISOString(),
    statements: total.statements.pct,
    branches: total.branches.pct,
    functions: total.functions.pct,
    lines: total.lines.pct,
    totalTests: Object.keys(coverage).length - 1, // Exclude 'total' key
    gitCommit: process.env.GIT_COMMIT || null,
    branch: process.env.GIT_BRANCH || null
  };
  
  history.push(point);
  
  // Keep only recent history
  if (history.length > MAX_HISTORY) {
    history.splice(0, history.length - MAX_HISTORY);
  }
  
  return point;
}

function analyzeTrend(history, metric = 'statements', lookback = 5) {
  if (history.length < 2) {
    return { trend: 'insufficient-data', change: 0 };
  }
  
  const recent = history.slice(-Math.min(lookback, history.length));
  const current = recent[recent.length - 1][metric];
  const baseline = recent[0][metric];
  const change = current - baseline;
  
  let trend = 'stable';
  if (change > 1) trend = 'improving';
  else if (change < -1) trend = 'declining';
  
  return { trend, change: Math.round(change * 100) / 100 };
}

function generateTrendReport(history) {
  if (history.length === 0) {
    console.log('📊 No coverage history available yet.');
    return;
  }
  
  const current = history[history.length - 1];
  const metrics = ['statements', 'branches', 'functions', 'lines'];
  
  console.log('\n📈 COVERAGE TREND ANALYSIS');
  console.log('='.repeat(50));
  
  console.log(`\n🕐 Current Coverage (${current.timestamp.split('T')[0]}):`);
  metrics.forEach(metric => {
    const value = current[metric];
    console.log(`   ${metric.padEnd(12)}: ${value.toFixed(2)}%`);
  });
  
  if (history.length >= 2) {
    console.log('\n📊 Trends (last 5 runs):');
    metrics.forEach(metric => {
      const { trend, change } = analyzeTrend(history, metric, 5);
      const icon = trend === 'improving' ? '📈' : trend === 'declining' ? '📉' : '➡️';
      const changeStr = change >= 0 ? `+${change}` : `${change}`;
      console.log(`   ${icon} ${metric.padEnd(12)}: ${trend.padEnd(12)} (${changeStr}%)`);
    });
  }
  
  if (history.length >= 10) {
    console.log('\n📅 Historical Summary:');
    const oldestStmt = history[Math.max(0, history.length - 10)].statements;
    const newestStmt = current.statements;
    const overallChange = Math.round((newestStmt - oldestStmt) * 100) / 100;
    const overallTrend = overallChange > 0 ? '📈 Improving' : overallChange < 0 ? '📉 Declining' : '➡️ Stable';
    
    console.log(`   Last 10 runs: ${overallTrend} (${overallChange >= 0 ? '+' : ''}${overallChange}%)`);
  }
}

function identifyRegressions(history, threshold = 2) {
  if (history.length < 2) return [];
  
  const current = history[history.length - 1];
  const previous = history[history.length - 2];
  const regressions = [];
  
  const metrics = ['statements', 'branches', 'functions', 'lines'];
  
  metrics.forEach(metric => {
    const change = current[metric] - previous[metric];
    if (change < -threshold) {
      regressions.push({
        metric,
        change: Math.round(change * 100) / 100,
        current: current[metric],
        previous: previous[metric]
      });
    }
  });
  
  return regressions;
}

function checkForRegressions(history) {
  const regressions = identifyRegressions(history);
  
  if (regressions.length > 0) {
    console.log('\n⚠️  COVERAGE REGRESSIONS DETECTED:');
    console.log('━'.repeat(50));
    
    regressions.forEach(({ metric, change, current, previous }) => {
      console.log(`   📉 ${metric}: ${previous.toFixed(2)}% → ${current.toFixed(2)}% (${change}%)`);
    });
    
    console.log('\n💡 Consider:');
    console.log('   - Were tests removed or modified?');
    console.log('   - Was new untested code added?');
    console.log('   - Should test coverage be updated?');
    
    return false; // Regression detected
  }
  
  return true; // No regressions
}

function generateBadgeData(current) {
  const stmt = current.statements;
  let color = 'red';
  
  if (stmt >= 80) color = 'brightgreen';
  else if (stmt >= 60) color = 'green'; 
  else if (stmt >= 40) color = 'yellow';
  else if (stmt >= 20) color = 'orange';
  
  const badge = {
    schemaVersion: 1,
    label: 'coverage',
    message: `${stmt.toFixed(1)}%`,
    color: color
  };
  
  const badgePath = path.join(__dirname, '..', 'coverage', 'coverage-badge.json');
  fs.writeFileSync(badgePath, JSON.stringify(badge, null, 2));
  
  console.log(`\n🏷️  Coverage badge data generated: ${stmt.toFixed(1)}% (${color})`);
  return badge;
}

function main() {
  console.log('📊 Tracking Coverage Trends...\n');
  
  try {
    const currentCoverage = loadCurrentCoverage();
    const history = loadTrendHistory();
    
    // Add current coverage to history
    const currentPoint = addCoveragePoint(history, currentCoverage);
    saveTrendHistory(history);
    
    // Generate trend analysis
    generateTrendReport(history);
    
    // Check for regressions
    const noRegressions = checkForRegressions(history);
    
    // Generate badge data
    generateBadgeData(currentPoint);
    
    // Summary
    console.log('\n' + '='.repeat(50));
    console.log(`📋 Trend tracking complete (${history.length} data points)`);
    
    if (!noRegressions) {
      console.log('⚠️  Coverage regressions detected - review recommended');
      process.exit(1);
    }
    
  } catch (error) {
    console.error('💥 Error tracking coverage trends:', error.message);
    process.exit(1);
  }
}

if (require.main === module) {
  main();
}

module.exports = { analyzeTrend, identifyRegressions, generateBadgeData };