/**
 * Advanced PID Categorization System
 * Enhanced manufacturer PID detection and subcategory support
 */

class AdvancedPIDCategorizer {
  constructor() {
    this.categories = {
      engine: {
        name: 'Engine Performance',
        icon: '🚗',
        subcategories: {
          ignition: {
            name: 'Ignition System',
            keywords: ['RPM', 'Spark Timing', 'Ignition Coil', 'Misfire'],
            patterns: [/rpm/i, /ignition/i, /spark/i, /misfire/i, /timing/i]
          },
          fuel: {
            name: 'Fuel System',
            keywords: ['Fuel Pressure', 'Fuel Trim', 'Injector', 'Fuel Rail', 'Lambda'],
            patterns: [/fuel/i, /injector/i, /trim/i, /lambda/i, /rail/i]
          },
          airflow: {
            name: 'Air Intake',
            keywords: ['MAF', 'Throttle Position', 'Intake Pressure', 'Airflow'],
            patterns: [/maf/i, /throttle/i, /intake/i, /airflow/i, /tps/i, /map/i]
          },
          temperature: {
            name: 'Engine Temperature',
            keywords: ['Coolant Temp', 'Intake Air Temp', 'Oil Temp', 'EGT'],
            patterns: [/coolant/i, /temperature/i, /temp/i, /iat/i, /ect/i, /oil.*temp/i]
          }
        },
        patterns: [/engine/i, /rpm/i, /ignition/i, /fuel/i, /throttle/i, /maf/i, /coolant/i]
      },
      
      transmission: {
        name: 'Transmission',
        icon: '⚙️',
        subcategories: {
          operation: {
            name: 'Operation',
            keywords: ['Gear Position', 'Torque Converter', 'Line Pressure', 'Shift'],
            patterns: [/gear/i, /torque.*converter/i, /line.*pressure/i, /shift/i]
          },
          temperature: {
            name: 'Transmission Temperature',
            keywords: ['Trans Fluid Temp', 'Converter Temp', 'ATF'],
            patterns: [/trans.*temp/i, /atf/i, /transmission.*temperature/i]
          }
        },
        patterns: [/transmission/i, /gear/i, /torque/i, /trans/i, /atf/i]
      },
      
      emissions: {
        name: 'Emissions Control',
        icon: '🌱',
        subcategories: {
          oxygen: {
            name: 'Oxygen Sensors',
            keywords: ['O2 Sensor', 'Lambda', 'AFR', 'Oxygen'],
            patterns: [/o2/i, /oxygen/i, /lambda/i, /afr/i, /air.*fuel.*ratio/i]
          },
          egr: {
            name: 'EGR System',
            keywords: ['EGR Valve', 'EGR Flow', 'EGR Temp', 'Exhaust Gas'],
            patterns: [/egr/i, /exhaust.*gas.*recirculation/i]
          },
          catalyst: {
            name: 'Catalytic Converter',
            keywords: ['Catalyst Temp', 'Catalyst Efficiency', 'Cat Monitor'],
            patterns: [/catalyst/i, /cat.*temp/i, /cat.*efficiency/i]
          }
        },
        patterns: [/o2/i, /oxygen/i, /lambda/i, /egr/i, /catalyst/i, /emissions/i]
      },
      
      chassis: {
        name: 'Chassis & Body',
        icon: '🚙',
        subcategories: {
          abs: {
            name: 'ABS System',
            keywords: ['ABS Status', 'Wheel Speed', 'Brake Pressure'],
            patterns: [/abs/i, /wheel.*speed/i, /brake/i, /anti.*lock/i]
          },
          airbag: {
            name: 'Safety Systems',
            keywords: ['SRS Status', 'Airbag Readiness', 'Seatbelt'],
            patterns: [/srs/i, /airbag/i, /safety/i, /seatbelt/i]
          },
          hvac: {
            name: 'Climate Control',
            keywords: ['AC Pressure', 'Blower Motor', 'Cabin Temp', 'HVAC'],
            patterns: [/hvac/i, /ac/i, /blower/i, /cabin/i, /climate/i]
          }
        },
        patterns: [/abs/i, /wheel.*speed/i, /brake/i, /airbag/i, /hvac/i, /ac/i, /chassis/i]
      },
      
      electrical: {
        name: 'Electrical System',
        icon: '🔌',
        subcategories: {
          battery: {
            name: 'Battery & Charging',
            keywords: ['Battery Voltage', 'Alternator', 'Charging System'],
            patterns: [/battery/i, /voltage/i, /alternator/i, /charging/i]
          },
          lighting: {
            name: 'Lighting Systems',
            keywords: ['Headlight', 'Turn Signal', 'Brake Light'],
            patterns: [/headlight/i, /light/i, /lamp/i, /signal/i]
          }
        },
        patterns: [/electrical/i, /voltage/i, /battery/i, /alternator/i, /light/i]
      }
    };
    
    this.manufacturerSpecificRules = {
      ford: {
        name: 'Ford Motor Company',
        patterns: [
          /ford/i, 
          /^P1[0-9A-F]{3}$/,  // Ford-specific DTC pattern
          /^22F[0-9A-F]{3}$/i, // Ford Mode 22 PIDs
          /lincoln/i,
          /mercury/i
        ],
        enhancedCategories: ['ford_specific'],
        confidence: 0.9
      },
      gm: {
        name: 'General Motors',
        patterns: [
          /gm/i, 
          /chevrolet/i, 
          /chevy/i,
          /cadillac/i,
          /buick/i,
          /pontiac/i,
          /saturn/i,
          /^P1[0-9A-F]{3}$/,  // GM-specific DTC pattern
          /^22F0[0-9A-F]{2}$/i // GM Mode 22 PIDs
        ],
        enhancedCategories: ['gm_specific'],
        confidence: 0.9
      },
      honda: {
        name: 'Honda Motor Company',
        patterns: [
          /honda/i, 
          /acura/i,
          /^P1[0-9A-F]{3}$/,
          /^22F1[0-9A-F]{2}$/i
        ],
        enhancedCategories: ['honda_specific'],
        confidence: 0.9
      },
      toyota: {
        name: 'Toyota Motor Corporation',
        patterns: [
          /toyota/i,
          /lexus/i,
          /scion/i,
          /^P1[0-9A-F]{3}$/,
          /^22F2[0-9A-F]{2}$/i
        ],
        enhancedCategories: ['toyota_specific'],
        confidence: 0.9
      },
      dodge: {
        name: 'Dodge/Chrysler',
        patterns: [
          /dodge/i,
          /chrysler/i,
          /jeep/i,
          /ram/i,
          /plymouth/i,
          /^P1[0-9A-F]{3}$/,
          /^22F3[0-9A-F]{2}$/i
        ],
        enhancedCategories: ['dodge_specific'],
        confidence: 0.9
      },
      nissan: {
        name: 'Nissan Motor Company',
        patterns: [
          /nissan/i,
          /infiniti/i,
          /datsun/i,
          /^P1[0-9A-F]{3}$/,
          /^22F4[0-9A-F]{2}$/i
        ],
        enhancedCategories: ['nissan_specific'],
        confidence: 0.9
      }
    };
  }
  
  /**
   * Categorize a PID with enhanced algorithm
   * @param {Object} pid - PID object with name, code, description, etc.
   * @returns {Object} Categorization result with confidence scoring
   */
  categorizePID(pid) {
    const categories = [];
    const subcategories = [];
    let confidence = 0.5; // Base confidence
    
    // Check manufacturer-specific first (higher priority)
    const manufacturerResult = this.detectManufacturer(pid);
    if (manufacturerResult) {
      categories.push(...manufacturerResult.categories);
      confidence = Math.max(confidence, manufacturerResult.confidence);
    }
    
    // Check standard categories
    const standardResult = this.categorizeByStandards(pid);
    categories.push(...standardResult.categories);
    subcategories.push(...standardResult.subcategories);
    confidence = Math.max(confidence, standardResult.confidence);
    
    // Apply context-aware improvements
    const contextResult = this.applyContextualRules(pid, categories);
    if (contextResult.adjustedCategories.length > 0) {
      categories.length = 0; // Clear previous
      categories.push(...contextResult.adjustedCategories);
      confidence = Math.max(confidence, contextResult.confidence);
    }
    
    // Default category if none found
    if (categories.length === 0) {
      categories.push('other');
      confidence = 0.3;
    }
    
    return {
      primary: categories[0],
      all: [...new Set(categories)], // Remove duplicates
      subcategories: [...new Set(subcategories)],
      confidence: Math.min(confidence, 1.0),
      manufacturer: manufacturerResult?.manufacturer || null,
      reasoning: this.generateReasoning(pid, categories, subcategories)
    };
  }
  
  /**
   * Detect manufacturer-specific PIDs with enhanced patterns
   */
  detectManufacturer(pid) {
    const searchFields = [
      pid.name || '',
      pid.code || '',
      pid.description || '',
      pid.manufacturer || ''
    ];
    const searchText = searchFields.join(' ').toLowerCase();
    
    for (const [manufacturer, rules] of Object.entries(this.manufacturerSpecificRules)) {
      let matchCount = 0;
      let totalPatterns = rules.patterns.length;
      
      for (const pattern of rules.patterns) {
        if (typeof pattern === 'string') {
          if (searchText.includes(pattern.toLowerCase())) {
            matchCount++;
          }
        } else if (pattern instanceof RegExp) {
          if (searchFields.some(field => pattern.test(field))) {
            matchCount++;
          }
        }
      }
      
      // Calculate match confidence
      const matchRatio = matchCount / totalPatterns;
      if (matchRatio > 0.1) { // At least 10% pattern match
        return {
          manufacturer: manufacturer,
          categories: rules.enhancedCategories,
          confidence: Math.min(0.6 + (matchRatio * 0.4), rules.confidence)
        };
      }
    }
    
    return null;
  }
  
  /**
   * Categorize by standard OBD-II categories
   */
  categorizeByStandards(pid) {
    const categories = [];
    const subcategories = [];
    let maxConfidence = 0;
    
    const searchText = `${pid.name || ''} ${pid.description || ''} ${pid.code || ''}`.toLowerCase();
    
    for (const [categoryKey, category] of Object.entries(this.categories)) {
      const categoryMatch = this.testCategoryMatch(searchText, category.patterns);
      
      if (categoryMatch > 0) {
        categories.push(categoryKey);
        maxConfidence = Math.max(maxConfidence, categoryMatch);
        
        // Find matching subcategory
        const subcategoryResult = this.findBestSubcategory(searchText, category.subcategories);
        if (subcategoryResult) {
          subcategories.push(subcategoryResult.key);
          maxConfidence = Math.max(maxConfidence, subcategoryResult.confidence);
        }
      }
    }
    
    return {
      categories,
      subcategories,
      confidence: maxConfidence
    };
  }
  
  /**
   * Test category pattern matching with scoring
   */
  testCategoryMatch(searchText, patterns) {
    let totalScore = 0;
    let maxScore = patterns.length;
    
    for (const pattern of patterns) {
      if (pattern.test(searchText)) {
        totalScore += 1;
      }
    }
    
    return totalScore / maxScore;
  }
  
  /**
   * Find the best matching subcategory
   */
  findBestSubcategory(searchText, subcategories) {
    let bestMatch = null;
    let bestScore = 0;
    
    for (const [subkey, subcategory] of Object.entries(subcategories)) {
      let score = 0;
      let maxScore = subcategory.keywords.length + subcategory.patterns.length;
      
      // Check keyword matches
      for (const keyword of subcategory.keywords) {
        if (searchText.includes(keyword.toLowerCase())) {
          score += 1;
        }
      }
      
      // Check pattern matches
      for (const pattern of subcategory.patterns) {
        if (pattern.test(searchText)) {
          score += 1;
        }
      }
      
      const finalScore = score / maxScore;
      if (finalScore > bestScore && finalScore > 0.1) {
        bestScore = finalScore;
        bestMatch = {
          key: subkey,
          confidence: finalScore,
          name: subcategory.name
        };
      }
    }
    
    return bestMatch;
  }
  
  /**
   * Apply contextual rules to improve categorization
   */
  applyContextualRules(pid, currentCategories) {
    const adjustedCategories = [...currentCategories];
    let confidence = 0.5;
    
    // Rule 1: If PID code suggests specific system, prioritize it
    if (pid.code) {
      const codeBasedCategory = this.getCategoryByCode(pid.code);
      if (codeBasedCategory && !adjustedCategories.includes(codeBasedCategory.category)) {
        adjustedCategories.unshift(codeBasedCategory.category);
        confidence = Math.max(confidence, codeBasedCategory.confidence);
      }
    }
    
    // Rule 2: Multi-system PIDs should have multiple categories
    const multiSystemIndicators = ['status', 'monitor', 'readiness'];
    const pidText = `${pid.name || ''} ${pid.description || ''}`.toLowerCase();
    
    if (multiSystemIndicators.some(indicator => pidText.includes(indicator))) {
      if (!adjustedCategories.includes('diagnostic')) {
        adjustedCategories.push('diagnostic');
      }
    }
    
    // Rule 3: Performance-related PIDs should have performance category
    const performanceIndicators = ['performance', 'power', 'efficiency', 'economy'];
    if (performanceIndicators.some(indicator => pidText.includes(indicator))) {
      if (!adjustedCategories.includes('performance')) {
        adjustedCategories.push('performance');
      }
    }
    
    return {
      adjustedCategories,
      confidence
    };
  }
  
  /**
   * Get category suggestions based on PID code patterns
   */
  getCategoryByCode(code) {
    const codeUpper = code.toUpperCase();
    
    // Standard OBD-II PID patterns
    if (codeUpper.startsWith('01')) {
      // Mode 01 - Current data
      const pidNumber = parseInt(codeUpper.substring(2), 16);
      if (pidNumber >= 0x0C && pidNumber <= 0x0F) {
        return { category: 'engine', confidence: 0.8 };
      }
      if (pidNumber >= 0x10 && pidNumber <= 0x1F) {
        return { category: 'airflow', confidence: 0.8 };
      }
    }
    
    // Mode 22 - Enhanced data
    if (codeUpper.startsWith('22')) {
      return { category: 'enhanced', confidence: 0.7 };
    }
    
    return null;
  }
  
  /**
   * Generate human-readable reasoning for categorization
   */
  generateReasoning(pid, categories, subcategories) {
    const reasons = [];
    
    if (categories.includes('ford_specific')) {
      reasons.push('Identified as Ford-specific PID');
    }
    if (categories.includes('gm_specific')) {
      reasons.push('Identified as GM-specific PID');
    }
    
    if (categories.includes('engine')) {
      reasons.push('Contains engine-related keywords');
    }
    if (categories.includes('emissions')) {
      reasons.push('Related to emissions control system');
    }
    
    if (subcategories.length > 0) {
      reasons.push(`Subcategory: ${subcategories.join(', ')}`);
    }
    
    return reasons.join('; ') || 'Categorized using fallback rules';
  }
  
  /**
   * Get all available categories with metadata
   */
  getAllCategories() {
    const result = {};
    
    // Add standard categories
    for (const [key, category] of Object.entries(this.categories)) {
      result[key] = {
        name: category.name,
        icon: category.icon,
        type: 'standard',
        subcategories: Object.keys(category.subcategories)
      };
    }
    
    // Add manufacturer categories
    for (const [manufacturer, rules] of Object.entries(this.manufacturerSpecificRules)) {
      for (const category of rules.enhancedCategories) {
        result[category] = {
          name: `${rules.name} Specific`,
          icon: '🏭',
          type: 'manufacturer',
          manufacturer: manufacturer
        };
      }
    }
    
    // Add utility categories
    result.other = {
      name: 'Other/Unknown',
      icon: '❓',
      type: 'utility'
    };
    
    result.performance = {
      name: 'Performance Monitoring',
      icon: '🏁',
      type: 'utility'
    };
    
    result.diagnostic = {
      name: 'Diagnostic',
      icon: '🔍',
      type: 'utility'
    };
    
    return result;
  }
  
  /**
   * Get category statistics for a set of PIDs
   */
  getCategoryStats(pids) {
    const stats = {};
    const totalPids = pids.length;
    
    pids.forEach(pid => {
      const result = this.categorizePID(pid);
      
      result.all.forEach(category => {
        if (!stats[category]) {
          stats[category] = {
            count: 0,
            percentage: 0,
            avgConfidence: 0,
            confidenceSum: 0
          };
        }
        stats[category].count++;
        stats[category].confidenceSum += result.confidence;
      });
    });
    
    // Calculate percentages and average confidence
    Object.keys(stats).forEach(category => {
      stats[category].percentage = (stats[category].count / totalPids) * 100;
      stats[category].avgConfidence = stats[category].confidenceSum / stats[category].count;
    });
    
    return stats;
  }
}

module.exports = AdvancedPIDCategorizer;