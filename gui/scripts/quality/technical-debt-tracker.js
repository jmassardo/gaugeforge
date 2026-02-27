#!/usr/bin/env node
/**
 * Technical Debt Tracker
 * Identifies, categorizes, and tracks technical debt across the codebase
 * @author GaugeForge Quality Engineering Team
 */

const fs = require('fs');
const path = require('path');
const { execSync } = require('child_process');

// Technical debt patterns and their severity
const DEBT_PATTERNS = {
  // Code smells
  TODO: {
    regex: /\/\/\s*TODO\s*:?\s*(.+)/gi,
    severity: 'medium',
    category: 'todo',
    description: 'TODO comments indicating unfinished work'
  },
  FIXME: {
    regex: /\/\/\s*FIXME\s*:?\s*(.+)/gi,
    severity: 'high',
    category: 'fixme',
    description: 'FIXME comments indicating known issues'
  },
  HACK: {
    regex: /\/\/\s*HACK\s*:?\s*(.+)/gi,
    severity: 'high',
    category: 'hack',
    description: 'HACK comments indicating workarounds'
  },
  XXX: {
    regex: /\/\/\s*XXX\s*:?\s*(.+)/gi,
    severity: 'medium',
    category: 'warning',
    description: 'XXX comments indicating warnings'
  },

  // Anti-patterns
  console_log: {
    regex: /console\.log\s*\(/gi,
    severity: 'low',
    category: 'debug',
    description: 'Console.log statements (should use proper logging)'
  },
  eval_usage: {
    regex: /\beval\s*\(/gi,
    severity: 'critical',
    category: 'security',
    description: 'Use of eval() function (security risk)'
  },
  global_vars: {
    regex: /^\s*var\s+\w+\s*=.*$/gm,
    severity: 'medium',
    category: 'style',
    description: 'Use of var instead of const/let'
  },
  magic_numbers: {
    regex: /(?<![\w.])\d{4,}(?![\w.])/g,
    severity: 'low',
    category: 'maintainability',
    description: 'Magic numbers (should be named constants)'
  },

  // Complexity indicators
  long_lines: {
    regex: /.{120,}/g,
    severity: 'low',
    category: 'formatting',
    description: 'Lines longer than 120 characters'
  },
  deep_nesting: {
    regex: /(\s{12,})(if|for|while|switch)/g,
    severity: 'medium',
    category: 'complexity',
    description: 'Deep nesting (>3 levels)'
  },
  large_functions: {
    regex: /function\s+\w+[^}]*{(?:[^{}]*{[^{}]*})*[^{}]{200,}}/gs,
    severity: 'medium',
    category: 'complexity',
    description: 'Large functions (>50 lines estimated)'
  },

  // Duplication patterns
  duplicate_strings: {
    regex: /(['"])([^'"]{20,})\1.*\1\2\1/g,
    severity: 'low',
    category: 'duplication',
    description: 'Duplicate string literals'
  },

  // Security patterns
  hardcoded_secrets: {
    regex: /(password|secret|key|token)\s*[:=]\s*['"`][^'"`\s]{8,}['"`]/gi,
    severity: 'critical',
    category: 'security',
    description: 'Potential hardcoded secrets'
  },
  sql_injection: {
    regex: /(SELECT|INSERT|UPDATE|DELETE).*\+.*['"]/gi,
    severity: 'high',
    category: 'security',
    description: 'Potential SQL injection vulnerability'
  }
};

// Debt severity levels
const SEVERITY_LEVELS = {
  critical: { weight: 10, color: '\x1b[31m', symbol: '🚨' },
  high: { weight: 7, color: '\x1b[35m', symbol: '⚠️' },
  medium: { weight: 4, color: '\x1b[33m', symbol: '⚠️' },
  low: { weight: 2, color: '\x1b[36m', symbol: 'ℹ️' }
};

class TechnicalDebtTracker {
  constructor() {
    this.debtItems = [];
    this.fileAnalysis = new Map();
    this.categories = new Map();
    this.startTime = Date.now();
  }

  analyzeFile(filePath) {
    try {
      const content = fs.readFileSync(filePath, 'utf8');
      const lines = content.split('\n');
      const fileDebt = [];

      // Analyze each debt pattern
      Object.entries(DEBT_PATTERNS).forEach(([patternName, pattern]) => {
        let match;
        while ((match = pattern.regex.exec(content)) !== null) {
          const lineNumber = this.getLineNumber(content, match.index);
          const lineContent = lines[lineNumber - 1]?.trim() || '';
          
          const debtItem = {
            id: this.generateDebtId(),
            file: filePath,
            line: lineNumber,
            column: match.index - this.getLineStart(content, match.index),
            pattern: patternName,
            severity: pattern.severity,
            category: pattern.category,
            description: pattern.description,
            match: match[0],
            context: lineContent,
            suggestion: this.getSuggestion(patternName, match),
            estimatedEffort: this.estimateEffort(pattern.severity, patternName),
            createdAt: new Date().toISOString()
          };

          fileDebt.push(debtItem);
          this.debtItems.push(debtItem);
        }
        // Reset regex lastIndex
        pattern.regex.lastIndex = 0;
      });

      // Additional file-level analysis
      const fileMetrics = this.calculateFileMetrics(content, filePath);
      this.fileAnalysis.set(filePath, {
        ...fileMetrics,
        debtCount: fileDebt.length,
        debtScore: this.calculateDebtScore(fileDebt)
      });

      return fileDebt;
    } catch (error) {
      console.warn(`Could not analyze ${filePath}: ${error.message}`);
      return [];
    }
  }

  generateDebtId() {
    return `debt_${Date.now()}_${Math.random().toString(36).substr(2, 9)}`;
  }

  getLineNumber(content, index) {
    return content.substring(0, index).split('\n').length;
  }

  getLineStart(content, index) {
    const beforeIndex = content.substring(0, index);
    const lastNewline = beforeIndex.lastIndexOf('\n');
    return lastNewline === -1 ? 0 : lastNewline + 1;
  }

  getSuggestion(patternName, match) {
    const suggestions = {
      TODO: 'Create a ticket to track this work and add a deadline',
      FIXME: 'Address this issue immediately or create a high-priority ticket',
      HACK: 'Refactor this workaround with a proper solution',
      console_log: 'Replace with proper logging using the Logger utility',
      eval_usage: 'Remove eval() usage - use safer alternatives like JSON.parse()',
      global_vars: 'Replace var with const or let for block scoping',
      magic_numbers: 'Define this as a named constant with descriptive name',
      long_lines: 'Break this line into multiple lines or extract to variable',
      deep_nesting: 'Extract nested logic into separate functions',
      large_functions: 'Break this function into smaller, single-purpose functions',
      hardcoded_secrets: 'Move secrets to environment variables or secure config',
      sql_injection: 'Use parameterized queries to prevent SQL injection'
    };

    return suggestions[patternName] || 'Review and refactor if necessary';
  }

  estimateEffort(severity, patternName) {
    const baseEffort = {
      critical: 8, // hours
      high: 4,
      medium: 2,
      low: 0.5
    };

    const patternMultipliers = {
      TODO: 1,
      FIXME: 2,
      HACK: 3,
      eval_usage: 4,
      hardcoded_secrets: 3,
      sql_injection: 6,
      large_functions: 4,
      deep_nesting: 2
    };

    const base = baseEffort[severity] || 1;
    const multiplier = patternMultipliers[patternName] || 1;
    
    return Math.round(base * multiplier * 10) / 10; // Round to 1 decimal
  }

  calculateFileMetrics(content, filePath) {
    const lines = content.split('\n');
    const nonEmptyLines = lines.filter(line => line.trim().length > 0);
    const commentLines = lines.filter(line => {
      const trimmed = line.trim();
      return trimmed.startsWith('//') || trimmed.startsWith('/*') || trimmed.startsWith('*');
    });

    return {
      totalLines: lines.length,
      codeLines: nonEmptyLines.length,
      commentLines: commentLines.length,
      commentRatio: commentLines.length / nonEmptyLines.length,
      averageLineLength: nonEmptyLines.reduce((sum, line) => sum + line.length, 0) / nonEmptyLines.length,
      lastModified: this.getFileLastModified(filePath)
    };
  }

  getFileLastModified(filePath) {
    try {
      return fs.statSync(filePath).mtime.toISOString();
    } catch (error) {
      return null;
    }
  }

  calculateDebtScore(debtItems) {
    return debtItems.reduce((score, item) => {
      const severityWeight = SEVERITY_LEVELS[item.severity]?.weight || 1;
      return score + severityWeight;
    }, 0);
  }

  async analyzeDirectory(dirPath) {
    const files = this.getJavaScriptFiles(dirPath);
    
    console.log(`Analyzing technical debt in ${files.length} files...`);
    
    files.forEach(file => {
      this.analyzeFile(file);
    });
    
    this.categorizeDebt();
    return this.generateSummary();
  }

  getJavaScriptFiles(dirPath) {
    const files = [];
    
    const walk = (dir) => {
      if (dir.includes('node_modules') || dir.includes('coverage') || dir.includes('dist')) {
        return;
      }
      
      try {
        const entries = fs.readdirSync(dir);
        
        entries.forEach(entry => {
          const fullPath = path.join(dir, entry);
          const stat = fs.statSync(fullPath);
          
          if (stat.isDirectory()) {
            walk(fullPath);
          } else if ((entry.endsWith('.js') || entry.endsWith('.ino')) && !entry.endsWith('.min.js')) {
            files.push(fullPath);
          }
        });
      } catch (error) {
        console.warn(`Could not read directory ${dir}: ${error.message}`);
      }
    };
    
    walk(dirPath);
    return files;
  }

  categorizeDebt() {
    this.debtItems.forEach(item => {
      const category = item.category;
      
      if (!this.categories.has(category)) {
        this.categories.set(category, {
          name: category,
          items: [],
          totalScore: 0,
          estimatedEffort: 0
        });
      }
      
      const categoryData = this.categories.get(category);
      categoryData.items.push(item);
      categoryData.totalScore += SEVERITY_LEVELS[item.severity]?.weight || 1;
      categoryData.estimatedEffort += item.estimatedEffort;
    });
  }

  generateSummary() {
    const totalDebt = this.debtItems.length;
    const totalScore = this.debtItems.reduce((sum, item) => {
      return sum + (SEVERITY_LEVELS[item.severity]?.weight || 1);
    }, 0);
    
    const totalEffort = this.debtItems.reduce((sum, item) => sum + item.estimatedEffort, 0);
    
    const severityBreakdown = {};
    Object.keys(SEVERITY_LEVELS).forEach(severity => {
      severityBreakdown[severity] = this.debtItems.filter(item => item.severity === severity).length;
    });

    const topFiles = Array.from(this.fileAnalysis.entries())
      .sort((a, b) => b[1].debtScore - a[1].debtScore)
      .slice(0, 10)
      .map(([file, analysis]) => ({
        file: path.relative(process.cwd(), file),
        debtScore: analysis.debtScore,
        debtCount: analysis.debtCount,
        codeLines: analysis.codeLines
      }));

    return {
      summary: {
        totalFiles: this.fileAnalysis.size,
        totalDebtItems: totalDebt,
        totalDebtScore: totalScore,
        estimatedEffort: Math.round(totalEffort * 10) / 10,
        averageDebtPerFile: Math.round((totalDebt / this.fileAnalysis.size) * 10) / 10,
        severityBreakdown,
        analysisTime: ((Date.now() - this.startTime) / 1000).toFixed(2)
      },
      categories: Object.fromEntries(this.categories),
      topFiles,
      criticalIssues: this.debtItems.filter(item => item.severity === 'critical'),
      highPriorityItems: this.debtItems
        .filter(item => ['critical', 'high'].includes(item.severity))
        .sort((a, b) => SEVERITY_LEVELS[b.severity].weight - SEVERITY_LEVELS[a.severity].weight)
        .slice(0, 20)
    };
  }

  generateReport(summary) {
    const colors = {
      reset: '\x1b[0m',
      red: '\x1b[31m',
      green: '\x1b[32m',
      yellow: '\x1b[33m',
      blue: '\x1b[34m',
      magenta: '\x1b[35m',
      cyan: '\x1b[36m'
    };

    console.log('\n' + '='.repeat(80));
    console.log(`${colors.red}TECHNICAL DEBT ANALYSIS REPORT${colors.reset}`);
    console.log('='.repeat(80));
    console.log(`Generated: ${new Date().toISOString()}`);
    console.log(`Analysis time: ${summary.summary.analysisTime}s\n`);

    // Executive summary
    console.log(`${colors.cyan}📊 EXECUTIVE SUMMARY${colors.reset}`);
    console.log(`Total files analyzed: ${summary.summary.totalFiles}`);
    console.log(`Total debt items found: ${summary.summary.totalDebtItems}`);
    console.log(`Total debt score: ${summary.summary.totalDebtScore}`);
    console.log(`Estimated effort to resolve: ${summary.summary.estimatedEffort} hours`);
    console.log(`Average debt per file: ${summary.summary.averageDebtPerFile}\n`);

    // Severity breakdown
    console.log(`${colors.yellow}⚡ SEVERITY BREAKDOWN${colors.reset}`);
    Object.entries(summary.summary.severityBreakdown).forEach(([severity, count]) => {
      const level = SEVERITY_LEVELS[severity];
      if (count > 0) {
        console.log(`${level.color}${level.symbol} ${severity.toUpperCase()}: ${count} items${colors.reset}`);
      }
    });
    console.log('');

    // Category breakdown
    console.log(`${colors.magenta}📂 CATEGORY BREAKDOWN${colors.reset}`);
    const sortedCategories = Object.values(summary.categories)
      .sort((a, b) => b.totalScore - a.totalScore);
    
    sortedCategories.forEach(category => {
      console.log(`${category.name.toUpperCase()}: ${category.items.length} items (Score: ${category.totalScore}, Effort: ${category.estimatedEffort}h)`);
    });
    console.log('');

    // Top problematic files
    console.log(`${colors.red}🔥 TOP DEBT FILES${colors.reset}`);
    summary.topFiles.slice(0, 10).forEach((file, index) => {
      console.log(`${index + 1}. ${file.file}`);
      console.log(`   Debt Score: ${file.debtScore}, Items: ${file.debtCount}, Lines: ${file.codeLines}`);
    });
    console.log('');

    // Critical issues
    if (summary.criticalIssues.length > 0) {
      console.log(`${colors.red}🚨 CRITICAL ISSUES (IMMEDIATE ACTION REQUIRED)${colors.reset}`);
      summary.criticalIssues.slice(0, 5).forEach((issue, index) => {
        console.log(`${index + 1}. ${path.relative(process.cwd(), issue.file)}:${issue.line}`);
        console.log(`   ${issue.description}`);
        console.log(`   Context: ${issue.context}`);
        console.log(`   💡 ${issue.suggestion}`);
        console.log('');
      });
    }

    // High priority recommendations
    console.log(`${colors.green}💡 PRIORITIZED RECOMMENDATIONS${colors.reset}`);
    
    if (summary.criticalIssues.length > 0) {
      console.log(`1. 🚨 ADDRESS CRITICAL ISSUES: ${summary.criticalIssues.length} critical items need immediate attention`);
    }
    
    const highItems = summary.summary.severityBreakdown.high || 0;
    if (highItems > 0) {
      console.log(`2. ⚠️ RESOLVE HIGH PRIORITY: ${highItems} high-priority items should be addressed soon`);
    }
    
    const topCategory = sortedCategories[0];
    if (topCategory) {
      console.log(`3. 📂 FOCUS ON ${topCategory.name.toUpperCase()}: Largest debt category with ${topCategory.items.length} items`);
    }
    
    if (summary.topFiles.length > 0) {
      console.log(`4. 🔥 REFACTOR TOP FILES: Start with ${summary.topFiles[0].file} (highest debt score)`);
    }

    console.log(`\n5. 📈 ESTABLISH MONITORING: Set up automated debt tracking to prevent accumulation`);
    console.log(`6. 🎯 SET TARGETS: Aim to reduce debt score by 20% over next quarter`);

    console.log('\n' + '='.repeat(80));

    return summary;
  }

  saveReport(summary, outputPath) {
    const report = {
      metadata: {
        generatedAt: new Date().toISOString(),
        analysisTime: summary.summary.analysisTime,
        version: '1.0.0'
      },
      summary: summary.summary,
      categories: summary.categories,
      topFiles: summary.topFiles,
      allDebtItems: this.debtItems,
      fileAnalysis: Object.fromEntries(this.fileAnalysis),
      recommendations: this.generateRecommendations(summary)
    };

    fs.writeFileSync(outputPath, JSON.stringify(report, null, 2));
    console.log(`\n📄 Detailed technical debt report saved to: ${outputPath}`);
  }

  generateRecommendations(summary) {
    const recommendations = [];

    // Critical items
    if (summary.criticalIssues.length > 0) {
      recommendations.push({
        priority: 'critical',
        title: 'Address Security and Critical Issues',
        description: `${summary.criticalIssues.length} critical issues found`,
        estimatedEffort: summary.criticalIssues.reduce((sum, item) => sum + item.estimatedEffort, 0),
        items: summary.criticalIssues.slice(0, 5).map(item => ({
          file: item.file,
          line: item.line,
          description: item.description,
          suggestion: item.suggestion
        }))
      });
    }

    // High debt files
    if (summary.topFiles.length > 0) {
      const topFile = summary.topFiles[0];
      recommendations.push({
        priority: 'high',
        title: 'Refactor High-Debt Files',
        description: `Focus on ${topFile.file} with debt score of ${topFile.debtScore}`,
        estimatedEffort: topFile.debtScore * 0.5, // Rough estimate
        action: 'Break down large functions, extract common logic, improve documentation'
      });
    }

    // Category-specific recommendations
    Object.values(summary.categories)
      .sort((a, b) => b.totalScore - a.totalScore)
      .slice(0, 3)
      .forEach(category => {
        recommendations.push({
          priority: 'medium',
          title: `Address ${category.name} Issues`,
          description: `${category.items.length} items in ${category.name} category`,
          estimatedEffort: category.estimatedEffort,
          action: this.getCategoryAction(category.name)
        });
      });

    return recommendations;
  }

  getCategoryAction(categoryName) {
    const actions = {
      todo: 'Convert TODO comments to tracked tickets with deadlines',
      fixme: 'Prioritize and resolve FIXME items in next sprint',
      hack: 'Refactor workarounds with proper solutions',
      security: 'Immediate security review and remediation required',
      complexity: 'Break down complex functions and reduce nesting',
      duplication: 'Extract common code into reusable modules',
      formatting: 'Apply automated formatting and establish style guide',
      debug: 'Remove debug statements and implement proper logging'
    };

    return actions[categoryName] || 'Review and address items in this category';
  }
}

// CLI interface
async function main() {
  const args = process.argv.slice(2);
  const targetDir = args[0] || process.cwd();
  const outputFile = args[1] || 'technical-debt-report.json';

  console.log(`Tracking technical debt in: ${targetDir}`);

  const tracker = new TechnicalDebtTracker();
  const summary = await tracker.analyzeDirectory(targetDir);
  
  tracker.generateReport(summary);
  tracker.saveReport(summary, outputFile);

  // Exit with warning if there are critical issues
  if (summary.criticalIssues.length > 0) {
    console.log(`\n⚠️ Found ${summary.criticalIssues.length} CRITICAL technical debt issues!`);
    process.exit(1);
  }
}

// Run if executed directly
if (require.main === module) {
  main().catch(error => {
    console.error('Technical debt analysis failed:', error);
    process.exit(1);
  });
}

module.exports = TechnicalDebtTracker;