/**
 * GaugeForge Formula Builder JavaScript
 * Phase 2.1 - Calculated/Virtual PID System
 * 
 * Interactive formula builder with drag-and-drop functionality,
 * real-time validation, and live preview capabilities.
 */

class FormulaBuilderGUI {
  constructor() {
    this.formulaInput = document.getElementById('formulaInput');
    this.validationStatus = document.getElementById('validationStatus');
    this.previewResult = document.getElementById('previewResult');
    this.pidList = document.getElementById('pidList');
    this.functionPalette = document.getElementById('functionPalette');
    
    // Mock data for testing (in real app, this would come from the backend)
    this.availablePids = this.getMockPIDs();
    this.availableFunctions = this.getMockFunctions();
    this.sampleData = this.getMockSampleData();
    
    this.init();
  }

  // ========================================================================
  // INITIALIZATION
  // ========================================================================

  init() {
    this.setupEventListeners();
    this.populatePIDList();
    this.populateFunctionPalette();
    this.setupDragAndDrop();
    this.setupFormValidation();
  }

  setupEventListeners() {
    // Formula input changes
    this.formulaInput.addEventListener('input', () => this.onFormulaChange());
    this.formulaInput.addEventListener('blur', () => this.validateFormula());

    // Button actions
    document.getElementById('clearBtn').addEventListener('click', () => this.clearAll());
    document.getElementById('testBtn').addEventListener('click', () => this.testFormula());
    document.getElementById('saveBtn').addEventListener('click', () => this.savePID());

    // Operator buttons
    document.querySelectorAll('.operator-btn').forEach(btn => {
      btn.addEventListener('click', (e) => this.insertOperator(e.target.dataset.operator));
    });

    // Conversion shortcuts
    document.querySelectorAll('[data-conversion]').forEach(btn => {
      btn.addEventListener('click', (e) => this.insertConversion(e.target.dataset.conversion));
    });

    // Real-time preview
    this.formulaInput.addEventListener('input', () => this.updatePreview());
  }

  // ========================================================================
  // UI POPULATION
  // ========================================================================

  populatePIDList() {
    this.pidList.innerHTML = '';
    
    this.availablePids.forEach(pid => {
      const pidElement = document.createElement('div');
      pidElement.className = 'pid-item';
      pidElement.draggable = true;
      pidElement.dataset.pid = pid.id;
      pidElement.dataset.variable = pid.variable;
      
      pidElement.innerHTML = `
        <span class="pid-code">${pid.id}</span>
        <span class="pid-name">${pid.name}</span>
      `;

      pidElement.addEventListener('dragstart', (e) => this.onPIDDragStart(e, pid));
      pidElement.addEventListener('click', () => this.insertPID(pid));
      
      this.pidList.appendChild(pidElement);
    });
  }

  populateFunctionPalette() {
    this.functionPalette.innerHTML = '';
    
    this.availableFunctions.forEach(func => {
      const funcElement = document.createElement('button');
      funcElement.className = 'function-btn';
      funcElement.dataset.function = func.name;
      funcElement.textContent = func.display;
      funcElement.title = func.description;
      
      funcElement.addEventListener('click', () => this.insertFunction(func));
      
      this.functionPalette.appendChild(funcElement);
    });
  }

  // ========================================================================
  // DRAG AND DROP
  // ========================================================================

  setupDragAndDrop() {
    const formulaBuilder = document.getElementById('formulaBuilder');

    formulaBuilder.addEventListener('dragover', (e) => {
      e.preventDefault();
      formulaBuilder.classList.add('drop-zone-active');
    });

    formulaBuilder.addEventListener('dragleave', (e) => {
      if (!formulaBuilder.contains(e.relatedTarget)) {
        formulaBuilder.classList.remove('drop-zone-active');
      }
    });

    formulaBuilder.addEventListener('drop', (e) => {
      e.preventDefault();
      formulaBuilder.classList.remove('drop-zone-active');
      
      const pidData = e.dataTransfer.getData('application/json');
      if (pidData) {
        const pid = JSON.parse(pidData);
        this.insertPID(pid);
      }
    });
  }

  onPIDDragStart(e, pid) {
    e.dataTransfer.setData('application/json', JSON.stringify(pid));
    e.target.classList.add('dragging');
    
    setTimeout(() => {
      e.target.classList.remove('dragging');
    }, 100);
  }

  // ========================================================================
  // FORMULA BUILDING
  // ========================================================================

  insertPID(pid) {
    const variable = `\${${pid.variable}}`;
    this.insertAtCursor(variable);
    this.onFormulaChange();
  }

  insertFunction(func) {
    let insertion;
    
    if (func.params === 1) {
      insertion = `${func.name}()`;
    } else if (func.params === 2) {
      insertion = `${func.name}(, )`;
    } else {
      insertion = `${func.name}()`;
    }
    
    this.insertAtCursor(insertion);
    
    // Move cursor to inside parentheses
    const currentPos = this.formulaInput.selectionStart;
    const parenPos = insertion.indexOf('(') + 1;
    this.formulaInput.setSelectionRange(currentPos - insertion.length + parenPos, currentPos - insertion.length + parenPos);
    
    this.onFormulaChange();
  }

  insertOperator(operator) {
    // Add spaces around operators for readability
    const spaced = ` ${operator} `;
    this.insertAtCursor(spaced);
    this.onFormulaChange();
  }

  insertConversion(conversionType) {
    const conversions = {
      'C_to_F': '${temp_celsius} * 9/5 + 32',
      'F_to_C': '(${temp_fahrenheit} - 32) * 5/9',
      'kPa_to_PSI': '${pressure_kpa} * 0.145038',
      'PSI_to_kPa': '${pressure_psi} * 6.89476',
      'kmh_to_mph': '${speed_kmh} * 0.621371',
      'mph_to_kmh': '${speed_mph} * 1.60934'
    };

    const formula = conversions[conversionType];
    if (formula) {
      this.formulaInput.value = formula;
      this.onFormulaChange();
    }
  }

  insertAtCursor(text) {
    const start = this.formulaInput.selectionStart;
    const end = this.formulaInput.selectionEnd;
    const currentValue = this.formulaInput.value;
    
    this.formulaInput.value = currentValue.substring(0, start) + text + currentValue.substring(end);
    
    // Move cursor to end of inserted text
    const newPos = start + text.length;
    this.formulaInput.setSelectionRange(newPos, newPos);
    this.formulaInput.focus();
  }

  // ========================================================================
  // FORMULA VALIDATION
  // ========================================================================

  onFormulaChange() {
    this.validateFormula();
    this.updatePreview();
    this.highlightSyntax();
  }

  validateFormula() {
    const formula = this.formulaInput.value.trim();
    
    if (!formula) {
      this.hideValidationStatus();
      return;
    }

    try {
      // Basic syntax validation
      const errors = this.checkSyntaxErrors(formula);
      
      if (errors.length > 0) {
        this.showValidationStatus(false, errors.join('; '));
        return;
      }

      // Check for missing variables
      const missingVars = this.checkMissingVariables(formula);
      
      if (missingVars.length > 0) {
        this.showValidationStatus(false, `Missing variables: ${missingVars.join(', ')}`);
        return;
      }

      // Formula appears valid
      this.showValidationStatus(true, 'Formula syntax is valid');
      
    } catch (error) {
      this.showValidationStatus(false, `Validation error: ${error.message}`);
    }
  }

  checkSyntaxErrors(formula) {
    const errors = [];

    // Check balanced parentheses
    let parenCount = 0;
    for (const char of formula) {
      if (char === '(') parenCount++;
      if (char === ')') parenCount--;
      if (parenCount < 0) {
        errors.push('Unmatched closing parenthesis');
        break;
      }
    }
    if (parenCount > 0) {
      errors.push('Unmatched opening parenthesis');
    }

    // Check for empty variables
    if (formula.includes('${}')) {
      errors.push('Empty variable reference');
    }

    // Check for consecutive operators
    if (/[+\-*/]{2,}/.test(formula)) {
      errors.push('Consecutive operators not allowed');
    }

    // Check for invalid characters (basic check)
    const validChars = /^[a-zA-Z0-9_${}\s+\-*/.(),<>=!&|]+$/;
    if (!validChars.test(formula)) {
      errors.push('Invalid characters in formula');
    }

    return errors;
  }

  checkMissingVariables(formula) {
    const variables = this.extractVariables(formula);
    const availableVars = new Set(this.availablePids.map(pid => pid.variable));
    
    return variables.filter(variable => !availableVars.has(variable));
  }

  extractVariables(formula) {
    const variableRegex = /\$\{([^}]+)\}/g;
    const variables = [];
    let match;
    
    while ((match = variableRegex.exec(formula)) !== null) {
      variables.push(match[1]);
    }
    
    return [...new Set(variables)]; // Remove duplicates
  }

  showValidationStatus(isValid, message) {
    this.validationStatus.style.display = 'block';
    this.validationStatus.className = `validation-status ${isValid ? 'valid' : 'invalid'}`;
    this.validationStatus.textContent = isValid ? `✅ ${message}` : `❌ ${message}`;
  }

  hideValidationStatus() {
    this.validationStatus.style.display = 'none';
  }

  // ========================================================================
  // LIVE PREVIEW
  // ========================================================================

  updatePreview() {
    const formula = this.formulaInput.value.trim();
    
    if (!formula) {
      this.previewResult.textContent = 'Enter a formula to see live evaluation results';
      this.previewResult.className = 'preview-result';
      return;
    }

    try {
      const result = this.evaluateWithSampleData(formula);
      this.previewResult.textContent = `Result: ${result}`;
      this.previewResult.className = 'preview-result';
    } catch (error) {
      this.previewResult.textContent = `Error: ${error.message}`;
      this.previewResult.className = 'preview-result preview-error';
    }
  }

  evaluateWithSampleData(formula) {
    // Replace variables with sample data
    let processedFormula = formula;
    
    for (const [variable, value] of Object.entries(this.sampleData)) {
      const regex = new RegExp(`\\$\\{${variable}\\}`, 'g');
      processedFormula = processedFormula.replace(regex, value.toString());
    }

    // Simple evaluation (in real app, use the formula engine)
    try {
      // Replace function calls with Math equivalents for preview
      processedFormula = processedFormula
        .replace(/\bmax\(/g, 'Math.max(')
        .replace(/\bmin\(/g, 'Math.min(')
        .replace(/\babs\(/g, 'Math.abs(')
        .replace(/\bsqrt\(/g, 'Math.sqrt(')
        .replace(/\bpow\(/g, 'Math.pow(')
        .replace(/\bround\(/g, 'Math.round(')
        .replace(/\bfloor\(/g, 'Math.floor(')
        .replace(/\bceil\(/g, 'Math.ceil(')
        .replace(/\bsin\(/g, 'Math.sin(')
        .replace(/\bcos\(/g, 'Math.cos(')
        .replace(/\btan\(/g, 'Math.tan(');

      // Evaluate (WARNING: In production, use proper parser!)
      const result = eval(processedFormula);
      
      if (typeof result !== 'number' || !isFinite(result)) {
        throw new Error('Result is not a valid number');
      }

      return Number(result.toFixed(3));
      
    } catch (error) {
      throw new Error('Cannot evaluate formula');
    }
  }

  // ========================================================================
  // FORM MANAGEMENT
  // ========================================================================

  setupFormValidation() {
    const pidId = document.getElementById('pidId');
    const pidName = document.getElementById('pidName');
    
    // Auto-generate PID ID from name
    pidName.addEventListener('input', () => {
      if (!pidId.value) {
        const autoId = pidName.value
          .toLowerCase()
          .replace(/[^a-z0-9\s]/g, '')
          .replace(/\s+/g, '_')
          .substring(0, 30);
        pidId.value = autoId;
      }
    });
  }

  testFormula() {
    const formula = this.formulaInput.value.trim();
    
    if (!formula) {
      alert('Please enter a formula to test');
      return;
    }

    try {
      const result = this.evaluateWithSampleData(formula);
      alert(`Test Result: ${result}\n\nSample data used:\n${JSON.stringify(this.sampleData, null, 2)}`);
    } catch (error) {
      alert(`Test Failed: ${error.message}`);
    }
  }

  clearAll() {
    if (confirm('Clear all formula and PID definition data?')) {
      this.formulaInput.value = '';
      document.getElementById('pidId').value = '';
      document.getElementById('pidName').value = '';
      document.getElementById('pidCategory').value = 'engine';
      document.getElementById('outputUnit').value = '';
      document.getElementById('minValue').value = '';
      document.getElementById('maxValue').value = '';
      document.getElementById('pidDescription').value = '';
      
      this.hideValidationStatus();
      this.updatePreview();
    }
  }

  savePID() {
    const pidData = this.collectFormData();
    
    const validation = this.validatePIDData(pidData);
    if (!validation.valid) {
      alert(`Cannot save PID:\n${validation.errors.join('\n')}`);
      return;
    }

    // In real app, this would send to backend
    console.log('Saving PID:', pidData);
    alert(`PID "${pidData.name}" saved successfully!\n\nThis would be sent to the backend in the real application.`);
  }

  collectFormData() {
    const variables = this.extractVariables(this.formulaInput.value);
    
    return {
      id: document.getElementById('pidId').value.trim(),
      name: document.getElementById('pidName').value.trim(),
      category: document.getElementById('pidCategory').value,
      formula: this.formulaInput.value.trim(),
      output: {
        unit: document.getElementById('outputUnit').value.trim(),
        minValue: document.getElementById('minValue').value ? parseFloat(document.getElementById('minValue').value) : undefined,
        maxValue: document.getElementById('maxValue').value ? parseFloat(document.getElementById('maxValue').value) : undefined,
        precision: 2
      },
      description: document.getElementById('pidDescription').value.trim(),
      inputs: this.generateInputsFromVariables(variables),
      metadata: {
        author: 'Formula Builder',
        created: new Date().toISOString(),
        version: '1.0.0'
      }
    };
  }

  generateInputsFromVariables(variables) {
    return variables.map(variable => {
      const pid = this.availablePids.find(p => p.variable === variable);
      return {
        name: variable,
        pid: pid ? pid.id : undefined,
        description: pid ? pid.name : `Variable: ${variable}`,
        unit: pid ? pid.unit : 'unknown'
      };
    });
  }

  validatePIDData(pidData) {
    const errors = [];
    
    if (!pidData.id) errors.push('PID ID is required');
    if (!pidData.name) errors.push('PID name is required');
    if (!pidData.formula) errors.push('Formula is required');
    if (!pidData.output.unit) errors.push('Output unit is required');
    
    if (pidData.id && !/^[a-z0-9_]+$/.test(pidData.id)) {
      errors.push('PID ID must contain only lowercase letters, numbers, and underscores');
    }
    
    if (pidData.inputs.length === 0) {
      errors.push('Formula must reference at least one variable');
    }

    return {
      valid: errors.length === 0,
      errors
    };
  }

  // ========================================================================
  // SYNTAX HIGHLIGHTING (Basic)
  // ========================================================================

  highlightSyntax() {
    // This would be more sophisticated in a real implementation
    // For now, just handle the basic styling in CSS
  }

  // ========================================================================
  // MOCK DATA (For testing)
  // ========================================================================

  getMockPIDs() {
    return [
      { id: '0C', variable: 'rpm', name: 'Engine RPM', unit: 'RPM' },
      { id: '0D', variable: 'speed', name: 'Vehicle Speed', unit: 'km/h' },
      { id: '05', variable: 'coolant_temp', name: 'Coolant Temperature', unit: '°C' },
      { id: '0F', variable: 'intake_temp', name: 'Intake Air Temperature', unit: '°C' },
      { id: '0B', variable: 'map', name: 'Manifold Pressure', unit: 'kPa' },
      { id: '10', variable: 'maf', name: 'Mass Air Flow', unit: 'g/s' },
      { id: '04', variable: 'engine_load', name: 'Engine Load', unit: '%' },
      { id: '11', variable: 'throttle', name: 'Throttle Position', unit: '%' },
      { id: '2F', variable: 'fuel_level', name: 'Fuel Tank Level', unit: '%' },
      { id: '42', variable: 'voltage', name: 'Control Module Voltage', unit: 'V' }
    ];
  }

  getMockFunctions() {
    return [
      { name: 'max', display: 'max', params: 2, description: 'Maximum of two values' },
      { name: 'min', display: 'min', params: 2, description: 'Minimum of two values' },
      { name: 'abs', display: 'abs', params: 1, description: 'Absolute value' },
      { name: 'sqrt', display: 'sqrt', params: 1, description: 'Square root' },
      { name: 'pow', display: 'pow', params: 2, description: 'Power (base, exponent)' },
      { name: 'round', display: 'round', params: 1, description: 'Round to nearest integer' },
      { name: 'floor', display: 'floor', params: 1, description: 'Round down' },
      { name: 'ceil', display: 'ceil', params: 1, description: 'Round up' }
    ];
  }

  getMockSampleData() {
    return {
      rpm: 2500,
      speed: 80,
      coolant_temp: 85,
      intake_temp: 25,
      map: 150,
      maf: 15.5,
      engine_load: 45,
      throttle: 35,
      fuel_level: 75,
      voltage: 14.2
    };
  }
}

// Initialize the formula builder when page loads
document.addEventListener('DOMContentLoaded', () => {
  window.formulaBuilder = new FormulaBuilderGUI();
});

// Export for testing
if (typeof module !== 'undefined' && module.exports) {
  module.exports = FormulaBuilderGUI;
}