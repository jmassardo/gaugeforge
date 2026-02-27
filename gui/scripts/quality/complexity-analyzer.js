#!/usr/bin/env node
/**
 * Code Complexity Analyzer
 * Analyzes code complexity metrics and identifies refactoring opportunities
 * @author GaugeForge Quality Engineering Team
 */

const fs = require('fs');
const path = require('path');
const { execSync } = require('child_process');

// Complexity thresholds
const COMPLEXITY_THRESHOLDS = {
  cyclomaticComplexity: {
    low: 5,
    moderate: 10,
    high: 15,
    veryHigh: 20
  },
  linesOfCode: {
    function: 50,
    file: 500,
    class: 300
  },
  maintainabilityIndex: {
    excellent: 85,
    good: 70,
    moderate: 50,
    poor: 25
  }
};

class ComplexityAnalyzer {
  constructor() {
    this.fileMetrics = new Map();
    this.summary = {
      totalFiles: 0,
      totalLines: 0,
      averageComplexity: 0,
      hotspots: []
    };
  }

  analyzeFile(filePath) {
    try {
      const content = fs.readFileSync(filePath, 'utf8');
      const lines = content.split('\n');
      
      const metrics = {
        filePath,
        linesOfCode: lines.filter(line => line.trim() && !line.trim().startsWith('//')).length,
        totalLines: lines.length,
        functions: this.extractFunctions(content),
        complexity: this.calculateComplexity(content),
        maintainabilityIndex: this.calculateMaintainabilityIndex(content)
      };

      this.fileMetrics.set(filePath, metrics);
      return metrics;
    } catch (error) {
      console.warn(`Could not analyze ${filePath}: ${error.message}`);
      return null;
    }
  }

  extractFunctions(content) {
    const functions = [];
    
    // Match function declarations and expressions
    const functionRegex = /(function\s+\w+\s*\([^)]*\)|const\s+\w+\s*=\s*\([^)]*\)\s*=>|\w+\s*:\s*function\s*\([^)]*\)|\w+\s*\([^)]*\)\s*{)/g;
    let match;
    
    while ((match = functionRegex.exec(content)) !== null) {
      const functionStart = match.index;
      const functionEnd = this.findFunctionEnd(content, functionStart);
      const functionContent = content.substring(functionStart, functionEnd);
      const functionLines = functionContent.split('\n').length;
      
      functions.push({
        name: this.extractFunctionName(match[0]),
        startIndex: functionStart,
        endIndex: functionEnd,
        linesOfCode: functionLines,
        complexity: this.calculateComplexity(functionContent)
      });
    }
    
    return functions;
  }

  findFunctionEnd(content, startIndex) {
    let braceCount = 0;
    let inFunction = false;
    
    for (let i = startIndex; i < content.length; i++) {
      const char = content[i];
      
      if (char === '{') {
        braceCount++;
        inFunction = true;
      } else if (char === '}' && inFunction) {
        braceCount--;
        if (braceCount === 0) {
          return i + 1;
        }
      }
    }
    
    return content.length;
  }

  extractFunctionName(functionDeclaration) {
    const matches = functionDeclaration.match(/(?:function\s+(\w+)|const\s+(\w+)|(\w+)\s*[:=])/);
    return matches ? (matches[1] || matches[2] || matches[3] || 'anonymous') : 'anonymous';
  }

  calculateComplexity(code) {
    // Simple cyclomatic complexity calculation
    const complexityKeywords = [
      'if', 'else', 'while', 'for', 'switch', 'case', 'catch', 'try',
      '&&', '||', '?', ':', 'break', 'continue', 'return'
    ];
    
    let complexity = 1; // Base complexity
    
    complexityKeywords.forEach(keyword => {
      const regex = new RegExp(`\\b${keyword.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}\\b`, 'g');
      const matches = code.match(regex);
      if (matches) {
        complexity += matches.length;
      }
    });
    
    return complexity;
  }

  calculateMaintainabilityIndex(code) {
    const linesOfCode = code.split('\n').length;
    const complexity = this.calculateComplexity(code);
    const commentRatio = this.calculateCommentRatio(code);
    
    // Simplified maintainability index calculation
    // Higher is better (0-100 scale)
    const mi = Math.max(0, Math.min(100, 
      100 - (complexity * 2) - (linesOfCode / 10) + (commentRatio * 20)
    ));
    
    return Math.round(mi);
  }

  calculateCommentRatio(code) {
    const totalLines = code.split('\n').length;
    const commentLines = code.split('\n').filter(line => {
      const trimmed = line.trim();
      return trimmed.startsWith('//') || trimmed.startsWith('/*') || trimmed.startsWith('*');
    }).length;
    
    return totalLines > 0 ? commentLines / totalLines : 0;
  }

  async analyzeDirectory(dirPath) {
    const files = this.getJavaScriptFiles(dirPath);
    
    console.log(`Analyzing ${files.length} JavaScript files...`);
    
    files.forEach(file => {
      this.analyzeFile(file);
    });
    
    this.generateSummary();
    return this.summary;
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
          } else if (entry.endsWith('.js') && !entry.endsWith('.min.js')) {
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

  generateSummary() {
    const metrics = Array.from(this.fileMetrics.values());
    
    this.summary.totalFiles = metrics.length;
    this.summary.totalLines = metrics.reduce((sum, m) => sum + m.totalLines, 0);
    this.summary.averageComplexity = metrics.length > 0 
      ? Math.round(metrics.reduce((sum, m) => sum + m.complexity, 0) / metrics.length)
      : 0;
    
    // Identify hotspots (files/functions needing attention)
    this.summary.hotspots = this.identifyHotspots(metrics);
    
    // Calculate distribution
    this.summary.complexityDistribution = this.calculateComplexityDistribution(metrics);
    this.summary.maintainabilityDistribution = this.calculateMaintainabilityDistribution(metrics);
  }

  identifyHotspots(metrics) {
    const hotspots = [];
    
    metrics.forEach(metric => {
      const issues = [];
      
      // Check file-level issues
      if (metric.linesOfCode > COMPLEXITY_THRESHOLDS.linesOfCode.file) {
        issues.push(`File too large: ${metric.linesOfCode} lines`);
      }
      
      if (metric.complexity > COMPLEXITY_THRESHOLDS.cyclomaticComplexity.high) {
        issues.push(`High complexity: ${metric.complexity}`);
      }
      
      if (metric.maintainabilityIndex < COMPLEXITY_THRESHOLDS.maintainabilityIndex.moderate) {
        issues.push(`Poor maintainability: ${metric.maintainabilityIndex}`);
      }
      
      // Check function-level issues
      metric.functions.forEach(func => {
        if (func.linesOfCode > COMPLEXITY_THRESHOLDS.linesOfCode.function) {
          issues.push(`Function '${func.name}' too large: ${func.linesOfCode} lines`);
        }
        
        if (func.complexity > COMPLEXITY_THRESHOLDS.cyclomaticComplexity.moderate) {
          issues.push(`Function '${func.name}' too complex: ${func.complexity}`);
        }
      });
      
      if (issues.length > 0) {
        hotspots.push({
          file: path.relative(process.cwd(), metric.filePath),
          issues,
          priority: this.calculatePriority(issues),
          metrics: {
            lines: metric.linesOfCode,
            complexity: metric.complexity,
            maintainability: metric.maintainabilityIndex,
            functions: metric.functions.length
          }
        });
      }
    });
    
    return hotspots.sort((a, b) => b.priority - a.priority);
  }

  calculatePriority(issues) {
    let priority = 0;
    
    issues.forEach(issue => {
      if (issue.includes('too large') || issue.includes('too complex')) {
        priority += 3;
      } else if (issue.includes('maintainability')) {
        priority += 2;
      } else {
        priority += 1;
      }
    });
    
    return priority;
  }

  calculateComplexityDistribution(metrics) {
    const distribution = {
      low: 0,
      moderate: 0,
      high: 0,
      veryHigh: 0
    };
    
    metrics.forEach(metric => {
      const complexity = metric.complexity;
      
      if (complexity <= COMPLEXITY_THRESHOLDS.cyclomaticComplexity.low) {
        distribution.low++;
      } else if (complexity <= COMPLEXITY_THRESHOLDS.cyclomaticComplexity.moderate) {
        distribution.moderate++;
      } else if (complexity <= COMPLEXITY_THRESHOLDS.cyclomaticComplexity.high) {
        distribution.high++;
      } else {
        distribution.veryHigh++;
      }
    });
    
    return distribution;
  }

  calculateMaintainabilityDistribution(metrics) {
    const distribution = {
      excellent: 0,
      good: 0,
      moderate: 0,
      poor: 0
    };
    
    metrics.forEach(metric => {
      const mi = metric.maintainabilityIndex;
      
      if (mi >= COMPLEXITY_THRESHOLDS.maintainabilityIndex.excellent) {
        distribution.excellent++;
      } else if (mi >= COMPLEXITY_THRESHOLDS.maintainabilityIndex.good) {
        distribution.good++;
      } else if (mi >= COMPLEXITY_THRESHOLDS.maintainabilityIndex.moderate) {
        distribution.moderate++;
      } else {
        distribution.poor++;
      }
    });
    
    return distribution;
  }

  generateReport() {
    console.log('\n' + '='.repeat(80));
    console.log('CODE COMPLEXITY ANALYSIS REPORT');
    console.log('='.repeat(80));
    console.log(`Generated: ${new Date().toISOString()}\n`);

    // Summary statistics
    console.log('📊 SUMMARY STATISTICS');
    console.log(`Total files analyzed: ${this.summary.totalFiles}`);
    console.log(`Total lines of code: ${this.summary.totalLines.toLocaleString()}`);
    console.log(`Average complexity: ${this.summary.averageComplexity}`);
    console.log('');

    // Complexity distribution
    console.log('📈 COMPLEXITY DISTRIBUTION');
    const dist = this.summary.complexityDistribution;
    console.log(`Low (≤${COMPLEXITY_THRESHOLDS.cyclomaticComplexity.low}):        ${dist.low} files`);
    console.log(`Moderate (≤${COMPLEXITY_THRESHOLDS.cyclomaticComplexity.moderate}):   ${dist.moderate} files`);
    console.log(`High (≤${COMPLEXITY_THRESHOLDS.cyclomaticComplexity.high}):       ${dist.high} files`);
    console.log(`Very High (>${COMPLEXITY_THRESHOLDS.cyclomaticComplexity.high}):  ${dist.veryHigh} files`);
    console.log('');

    // Maintainability distribution
    console.log('🔧 MAINTAINABILITY DISTRIBUTION');
    const mDist = this.summary.maintainabilityDistribution;
    console.log(`Excellent (≥${COMPLEXITY_THRESHOLDS.maintainabilityIndex.excellent}): ${mDist.excellent} files`);
    console.log(`Good (≥${COMPLEXITY_THRESHOLDS.maintainabilityIndex.good}):      ${mDist.good} files`);
    console.log(`Moderate (≥${COMPLEXITY_THRESHOLDS.maintainabilityIndex.moderate}):   ${mDist.moderate} files`);
    console.log(`Poor (<${COMPLEXITY_THRESHOLDS.maintainabilityIndex.moderate}):       ${mDist.poor} files`);
    console.log('');

    // Hotspots (top 10)
    if (this.summary.hotspots.length > 0) {
      console.log('🔥 TOP REFACTORING CANDIDATES');
      console.log('(Files/functions that need immediate attention)\n');
      
      this.summary.hotspots.slice(0, 10).forEach((hotspot, index) => {
        console.log(`${index + 1}. ${hotspot.file} (Priority: ${hotspot.priority})`);
        console.log(`   Lines: ${hotspot.metrics.lines}, Complexity: ${hotspot.metrics.complexity}, Maintainability: ${hotspot.metrics.maintainability}`);
        hotspot.issues.forEach(issue => {
          console.log(`   ⚠ ${issue}`);
        });
        console.log('');
      });
    }

    // Recommendations
    console.log('💡 RECOMMENDATIONS');
    
    if (this.summary.hotspots.length > 0) {
      console.log('1. Focus on refactoring the top hotspots listed above');
      console.log('2. Break down large functions into smaller, single-purpose functions');
      console.log('3. Extract complex logic into separate modules');
      console.log('4. Add more comments to improve maintainability scores');
    } else {
      console.log('✅ Code complexity is within acceptable ranges');
      console.log('Continue monitoring and maintain current standards');
    }

    console.log('\n' + '='.repeat(80));
    
    return this.summary;
  }

  saveReport(outputPath) {
    const report = {
      timestamp: new Date().toISOString(),
      summary: this.summary,
      thresholds: COMPLEXITY_THRESHOLDS,
      fileMetrics: Object.fromEntries(this.fileMetrics)
    };

    fs.writeFileSync(outputPath, JSON.stringify(report, null, 2));
    console.log(`\n📄 Detailed report saved to: ${outputPath}`);
  }
}

// CLI interface
async function main() {
  const args = process.argv.slice(2);
  const targetDir = args[0] || process.cwd();
  const outputFile = args[1] || 'complexity-report.json';

  console.log(`Analyzing code complexity in: ${targetDir}`);

  const analyzer = new ComplexityAnalyzer();
  await analyzer.analyzeDirectory(targetDir);
  
  const summary = analyzer.generateReport();
  analyzer.saveReport(outputFile);

  // Exit with error code if there are high-priority issues
  const highPriorityIssues = summary.hotspots.filter(h => h.priority >= 5);
  if (highPriorityIssues.length > 0) {
    console.log(`\n⚠ Found ${highPriorityIssues.length} high-priority complexity issues`);
    process.exit(1);
  }
}

// Run if executed directly
if (require.main === module) {
  main().catch(error => {
    console.error('Complexity analysis failed:', error);
    process.exit(1);
  });
}

module.exports = ComplexityAnalyzer;