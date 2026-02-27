#!/usr/bin/env node
/**
 * Quality Gate Enforcement Script
 * Validates code quality metrics and enforces quality standards
 * @author GaugeForge Quality Engineering Team
 */

const fs = require('fs');
const path = require('path');
const { execSync } = require('child_process');

// Quality thresholds
const QUALITY_THRESHOLDS = {
  coverage: {
    statements: 80,
    branches: 75, 
    functions: 80,
    lines: 80
  },
  lint: {
    maxErrors: 0,
    maxWarnings: 10
  },
  complexity: {
    maxComplexity: 10,
    maxLinesPerFunction: 50,
    maxLinesPerFile: 500
  },
  duplication: {
    maxDuplicationPercentage: 5
  }
};

// Color codes for output
const colors = {
  reset: '\x1b[0m',
  red: '\x1b[31m',
  green: '\x1b[32m',
  yellow: '\x1b[33m',
  blue: '\x1b[34m',
  magenta: '\x1b[35m',
  cyan: '\x1b[36m'
};

class QualityGateChecker {
  constructor() {
    this.results = {
      passed: [],
      failed: [],
      warnings: []
    };
    this.startTime = Date.now();
  }

  log(level, message) {
    const timestamp = new Date().toISOString();
    const colorMap = {
      info: colors.blue,
      success: colors.green,
      warning: colors.yellow,
      error: colors.red
    };
    
    console.log(`${colorMap[level] || colors.reset}[${timestamp}] ${level.toUpperCase()}: ${message}${colors.reset}`);
  }

  async runCommand(command, description) {
    this.log('info', `Running: ${description}`);
    
    try {
      const output = execSync(command, { 
        encoding: 'utf8', 
        stdio: 'pipe',
        maxBuffer: 1024 * 1024 * 10 // 10MB buffer
      });
      return { success: true, output };
    } catch (error) {
      return { 
        success: false, 
        output: error.stdout || error.stderr || error.message 
      };
    }
  }

  async checkLinting() {
    this.log('info', 'Checking code linting...');
    
    const result = await this.runCommand(
      'ESLINT_USE_FLAT_CONFIG=false npx eslint . --ext .js --format json',
      'ESLint validation'
    );

    if (!result.success) {
      this.results.failed.push({
        check: 'linting',
        reason: 'ESLint execution failed',
        output: result.output
      });
      return false;
    }

    let lintResults;
    try {
      lintResults = JSON.parse(result.output);
    } catch (error) {
      // Fallback for non-JSON output
      const errorCount = (result.output.match(/error/gi) || []).length;
      const warningCount = (result.output.match(/warning/gi) || []).length;
      
      lintResults = [{
        errorCount,
        warningCount
      }];
    }

    const totalErrors = lintResults.reduce((sum, file) => sum + (file.errorCount || 0), 0);
    const totalWarnings = lintResults.reduce((sum, file) => sum + (file.warningCount || 0), 0);

    this.log('info', `Linting results: ${totalErrors} errors, ${totalWarnings} warnings`);

    if (totalErrors > QUALITY_THRESHOLDS.lint.maxErrors) {
      this.results.failed.push({
        check: 'linting',
        reason: `Too many errors: ${totalErrors} (max: ${QUALITY_THRESHOLDS.lint.maxErrors})`,
        actual: totalErrors,
        expected: QUALITY_THRESHOLDS.lint.maxErrors
      });
      return false;
    }

    if (totalWarnings > QUALITY_THRESHOLDS.lint.maxWarnings) {
      this.results.warnings.push({
        check: 'linting',
        reason: `High warning count: ${totalWarnings} (max: ${QUALITY_THRESHOLDS.lint.maxWarnings})`,
        actual: totalWarnings,
        expected: QUALITY_THRESHOLDS.lint.maxWarnings
      });
    }

    this.results.passed.push({
      check: 'linting',
      message: `Linting passed: ${totalErrors} errors, ${totalWarnings} warnings`
    });

    return true;
  }

  async checkFormatting() {
    this.log('info', 'Checking code formatting...');
    
    const result = await this.runCommand(
      'npx --yes prettier --check "**/*.{js,json,md,yml,yaml}" --ignore-path .gitignore',
      'Prettier format check'
    );

    if (!result.success) {
      const filesNeedingFormat = result.output.split('\n')
        .filter(line => line.trim() && !line.includes('Checking formatting'))
        .length;

      this.results.failed.push({
        check: 'formatting',
        reason: `${filesNeedingFormat} files need formatting`,
        output: result.output,
        suggestion: 'Run: npm run format to fix formatting issues'
      });
      return false;
    }

    this.results.passed.push({
      check: 'formatting',
      message: 'All files are properly formatted'
    });

    return true;
  }

  async checkTestCoverage() {
    this.log('info', 'Checking test coverage...');
    
    const result = await this.runCommand(
      'npx jest --coverage --silent --coverageReporters=json-summary',
      'Test coverage analysis'
    );

    if (!result.success) {
      this.results.failed.push({
        check: 'coverage',
        reason: 'Coverage analysis failed',
        output: result.output
      });
      return false;
    }

    // Try to read coverage summary
    const coveragePath = path.join(process.cwd(), 'coverage', 'coverage-summary.json');
    
    if (!fs.existsSync(coveragePath)) {
      this.results.warnings.push({
        check: 'coverage',
        reason: 'Coverage summary not found',
        suggestion: 'Run tests to generate coverage report'
      });
      return true;
    }

    let coverage;
    try {
      coverage = JSON.parse(fs.readFileSync(coveragePath, 'utf8'));
    } catch (error) {
      this.results.warnings.push({
        check: 'coverage',
        reason: 'Could not parse coverage summary',
        error: error.message
      });
      return true;
    }

    const totalCoverage = coverage.total;
    const failedMetrics = [];

    Object.entries(QUALITY_THRESHOLDS.coverage).forEach(([metric, threshold]) => {
      const actual = totalCoverage[metric]?.pct || 0;
      if (actual < threshold) {
        failedMetrics.push({
          metric,
          actual: `${actual}%`,
          expected: `${threshold}%`
        });
      }
    });

    if (failedMetrics.length > 0) {
      this.results.failed.push({
        check: 'coverage',
        reason: 'Coverage thresholds not met',
        failedMetrics,
        suggestion: 'Add more tests to increase coverage'
      });
      return false;
    }

    this.results.passed.push({
      check: 'coverage',
      message: `Coverage passed: ${totalCoverage.lines.pct}% lines, ${totalCoverage.statements.pct}% statements`
    });

    return true;
  }

  async checkSecurity() {
    this.log('info', 'Checking security vulnerabilities...');
    
    const result = await this.runCommand(
      'npm audit --audit-level=moderate --json',
      'Security vulnerability scan'
    );

    let auditData;
    try {
      auditData = JSON.parse(result.output);
    } catch (error) {
      this.results.warnings.push({
        check: 'security',
        reason: 'Could not parse audit results',
        error: error.message
      });
      return true;
    }

    const vulnerabilityCount = auditData.metadata?.vulnerabilities?.total || 0;
    const highVulns = auditData.metadata?.vulnerabilities?.high || 0;
    const criticalVulns = auditData.metadata?.vulnerabilities?.critical || 0;

    if (criticalVulns > 0 || highVulns > 0) {
      this.results.failed.push({
        check: 'security',
        reason: `High/Critical vulnerabilities found: ${criticalVulns} critical, ${highVulns} high`,
        total: vulnerabilityCount,
        suggestion: 'Run: npm audit fix to resolve vulnerabilities'
      });
      return false;
    }

    if (vulnerabilityCount > 0) {
      this.results.warnings.push({
        check: 'security',
        reason: `${vulnerabilityCount} moderate/low vulnerabilities found`,
        suggestion: 'Review and fix when possible'
      });
    }

    this.results.passed.push({
      check: 'security',
      message: vulnerabilityCount === 0 ? 'No vulnerabilities found' : `${vulnerabilityCount} low/moderate vulnerabilities (acceptable)`
    });

    return true;
  }

  async checkDependencies() {
    this.log('info', 'Checking dependency freshness...');
    
    const result = await this.runCommand(
      'npm outdated --json',
      'Dependency freshness check'
    );

    if (result.success && result.output.trim()) {
      let outdatedData;
      try {
        outdatedData = JSON.parse(result.output);
        const outdatedCount = Object.keys(outdatedData).length;
        
        if (outdatedCount > 0) {
          this.results.warnings.push({
            check: 'dependencies',
            reason: `${outdatedCount} outdated dependencies`,
            suggestion: 'Review and update dependencies when appropriate'
          });
        }
      } catch (error) {
        // Ignore parsing errors for outdated check
      }
    }

    this.results.passed.push({
      check: 'dependencies',
      message: 'Dependency check completed'
    });

    return true;
  }

  generateReport() {
    const duration = ((Date.now() - this.startTime) / 1000).toFixed(2);
    
    console.log('\n' + '='.repeat(80));
    console.log(`${colors.cyan}QUALITY GATE REPORT${colors.reset}`);
    console.log('='.repeat(80));
    console.log(`Execution time: ${duration}s`);
    console.log(`Timestamp: ${new Date().toISOString()}\n`);

    // Passed checks
    if (this.results.passed.length > 0) {
      console.log(`${colors.green}✓ PASSED CHECKS (${this.results.passed.length})${colors.reset}`);
      this.results.passed.forEach(result => {
        console.log(`  ✓ ${result.check}: ${result.message}`);
      });
      console.log('');
    }

    // Warnings
    if (this.results.warnings.length > 0) {
      console.log(`${colors.yellow}⚠ WARNINGS (${this.results.warnings.length})${colors.reset}`);
      this.results.warnings.forEach(warning => {
        console.log(`  ⚠ ${warning.check}: ${warning.reason}`);
        if (warning.suggestion) {
          console.log(`    💡 ${warning.suggestion}`);
        }
      });
      console.log('');
    }

    // Failed checks
    if (this.results.failed.length > 0) {
      console.log(`${colors.red}✗ FAILED CHECKS (${this.results.failed.length})${colors.reset}`);
      this.results.failed.forEach(failure => {
        console.log(`  ✗ ${failure.check}: ${failure.reason}`);
        if (failure.failedMetrics) {
          failure.failedMetrics.forEach(metric => {
            console.log(`    - ${metric.metric}: ${metric.actual} (expected: ${metric.expected})`);
          });
        }
        if (failure.suggestion) {
          console.log(`    💡 ${failure.suggestion}`);
        }
      });
      console.log('');
    }

    // Final result
    const overallResult = this.results.failed.length === 0;
    const resultColor = overallResult ? colors.green : colors.red;
    const resultText = overallResult ? 'PASSED' : 'FAILED';
    
    console.log('='.repeat(80));
    console.log(`${resultColor}QUALITY GATE: ${resultText}${colors.reset}`);
    console.log('='.repeat(80));

    return overallResult;
  }

  async run() {
    this.log('info', 'Starting quality gate validation...');

    const checks = [
      this.checkLinting(),
      this.checkFormatting(),
      this.checkTestCoverage(),
      this.checkSecurity(),
      this.checkDependencies()
    ];

    await Promise.all(checks);

    const passed = this.generateReport();
    
    if (!passed) {
      process.exit(1);
    }
  }
}

// Run quality gate if script is executed directly
if (require.main === module) {
  const checker = new QualityGateChecker();
  checker.run().catch(error => {
    console.error(`${colors.red}Quality gate execution failed:${colors.reset}`, error);
    process.exit(1);
  });
}

module.exports = QualityGateChecker;