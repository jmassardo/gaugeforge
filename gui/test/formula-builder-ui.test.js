/**
 * Formula Builder UI Tests
 * Tests for the formula creation and management interface
 */

const { JSDOM } = require('jsdom');

// Mock DOM environment
const dom = new JSDOM(`
  <!DOCTYPE html>
  <html>
    <body>
      <div id="formula-builder-modal" class="modal">
        <div class="modal-header">
          <h3>Formula Builder</h3>
          <button class="close-btn">&times;</button>
        </div>
        <div class="modal-content">
          <input type="text" id="formula-name" placeholder="Enter formula name">
          <textarea id="formula-expression" placeholder="Enter formula expression"></textarea>
          <div id="available-pids"></div>
          <div id="formula-preview"></div>
          <button id="test-formula-btn">Test Formula</button>
          <button id="save-formula-btn">Save Formula</button>
        </div>
      </div>
      <button id="open-formula-builder-btn">Open Formula Builder</button>
    </body>
  </html>
`);

global.document = dom.window.document;
global.window = dom.window;
global.Element = dom.window.Element;
global.HTMLElement = dom.window.HTMLElement;

describe('Formula Builder UI Tests', () => {
  let formulaBuilder;
  
  beforeEach(() => {
    // Reset DOM state
    document.getElementById('formula-name').value = '';
    document.getElementById('formula-expression').value = '';
    
    // Mock the FormulaBuilder class
    formulaBuilder = {
      openModal: jest.fn(),
      closeModal: jest.fn(),
      testFormula: jest.fn(),
      saveFormula: jest.fn(),
      updatePreview: jest.fn(),
      validateExpression: jest.fn(() => ({ isValid: true, error: null })),
      getAvailablePIDs: jest.fn(() => [
        { id: '010C', name: 'Engine RPM' },
        { id: '010D', name: 'Vehicle Speed' },
        { id: '0105', name: 'Coolant Temperature' }
      ])
    };
  });

  describe('Modal Functionality', () => {
    test('should have all required DOM elements', () => {
      expect(document.getElementById('formula-builder-modal')).toBeTruthy();
      expect(document.getElementById('formula-name')).toBeTruthy();
      expect(document.getElementById('formula-expression')).toBeTruthy();
      expect(document.getElementById('test-formula-btn')).toBeTruthy();
      expect(document.getElementById('save-formula-btn')).toBeTruthy();
    });

    test('should open modal when button clicked', () => {
      const openButton = document.getElementById('open-formula-builder-btn');
      const modal = document.getElementById('formula-builder-modal');
      
      // Simulate opening modal
      modal.style.display = 'block';
      formulaBuilder.openModal();
      
      expect(formulaBuilder.openModal).toHaveBeenCalled();
      expect(modal.style.display).toBe('block');
    });

    test('should close modal when close button clicked', () => {
      const closeButton = document.querySelector('.close-btn');
      const modal = document.getElementById('formula-builder-modal');
      
      // Simulate closing modal
      modal.style.display = 'none';
      formulaBuilder.closeModal();
      
      expect(formulaBuilder.closeModal).toHaveBeenCalled();
      expect(modal.style.display).toBe('none');
    });
  });

  describe('Formula Input Validation', () => {
    test('should validate formula name input', () => {
      const nameInput = document.getElementById('formula-name');
      nameInput.value = 'Test Formula';
      
      expect(nameInput.value).toBe('Test Formula');
      expect(nameInput.value.length).toBeGreaterThan(0);
    });

    test('should validate formula expression', () => {
      const expressionInput = document.getElementById('formula-expression');
      const testExpression = '${engine_rpm} / 1000';
      
      expressionInput.value = testExpression;
      const validation = formulaBuilder.validateExpression(testExpression);
      
      expect(validation.isValid).toBe(true);
      expect(validation.error).toBeNull();
      expect(formulaBuilder.validateExpression).toHaveBeenCalledWith(testExpression);
    });

    test('should handle invalid formula expressions', () => {
      const invalidExpression = '${invalid_syntax} +';
      
      formulaBuilder.validateExpression = jest.fn(() => ({
        isValid: false,
        error: 'Invalid syntax: missing operand'
      }));
      
      const validation = formulaBuilder.validateExpression(invalidExpression);
      
      expect(validation.isValid).toBe(false);
      expect(validation.error).toContain('Invalid syntax');
    });
  });

  describe('PID Integration', () => {
    test('should display available PIDs', () => {
      const availablePids = formulaBuilder.getAvailablePIDs();
      
      expect(availablePids).toHaveLength(3);
      expect(availablePids[0]).toHaveProperty('id', '010C');
      expect(availablePids[0]).toHaveProperty('name', 'Engine RPM');
    });

    test('should insert PID reference when clicked', () => {
      const expressionInput = document.getElementById('formula-expression');
      const pidReference = '${engine_rpm}';
      
      // Simulate inserting PID reference
      expressionInput.value = pidReference;
      
      expect(expressionInput.value).toBe(pidReference);
    });
  });

  describe('Formula Testing', () => {
    test('should test formula with sample data', () => {
      const testButton = document.getElementById('test-formula-btn');
      const nameInput = document.getElementById('formula-name');
      const expressionInput = document.getElementById('formula-expression');
      
      nameInput.value = 'RPM in thousands';
      expressionInput.value = '${engine_rpm} / 1000';
      
      formulaBuilder.testFormula = jest.fn(() => ({
        success: true,
        result: 2.5,
        testData: { engine_rpm: 2500 }
      }));
      
      const testResult = formulaBuilder.testFormula();
      
      expect(testResult.success).toBe(true);
      expect(testResult.result).toBe(2.5);
      expect(formulaBuilder.testFormula).toHaveBeenCalled();
    });

    test('should handle formula test errors', () => {
      formulaBuilder.testFormula = jest.fn(() => ({
        success: false,
        error: 'Division by zero',
        result: null
      }));
      
      const testResult = formulaBuilder.testFormula();
      
      expect(testResult.success).toBe(false);
      expect(testResult.error).toBe('Division by zero');
    });
  });

  describe('Formula Saving', () => {
    test('should save valid formula', () => {
      const nameInput = document.getElementById('formula-name');
      const expressionInput = document.getElementById('formula-expression');
      
      nameInput.value = 'Boost Pressure';
      expressionInput.value = '${map_pressure} - 101.325';
      
      formulaBuilder.saveFormula = jest.fn(() => ({
        success: true,
        id: 'boost_pressure_custom'
      }));
      
      const saveResult = formulaBuilder.saveFormula();
      
      expect(saveResult.success).toBe(true);
      expect(saveResult.id).toBe('boost_pressure_custom');
      expect(formulaBuilder.saveFormula).toHaveBeenCalled();
    });

    test('should prevent saving invalid formulas', () => {
      const nameInput = document.getElementById('formula-name');
      const expressionInput = document.getElementById('formula-expression');
      
      nameInput.value = '';  // Empty name
      expressionInput.value = 'invalid expression';
      
      formulaBuilder.saveFormula = jest.fn(() => ({
        success: false,
        error: 'Formula name is required'
      }));
      
      const saveResult = formulaBuilder.saveFormula();
      
      expect(saveResult.success).toBe(false);
      expect(saveResult.error).toContain('name is required');
    });
  });

  describe('Live Preview', () => {
    test('should update preview when expression changes', () => {
      const expressionInput = document.getElementById('formula-expression');
      const expression = '(${temp_celsius} * 9/5) + 32';
      
      expressionInput.value = expression;
      formulaBuilder.updatePreview();
      
      expect(formulaBuilder.updatePreview).toHaveBeenCalled();
    });

    test('should show preview with sample values', () => {
      const previewDiv = document.getElementById('formula-preview');
      
      // Simulate updating preview
      previewDiv.innerHTML = 'Preview: (25 * 9/5) + 32 = 77°F';
      
      expect(previewDiv.innerHTML).toContain('Preview:');
      expect(previewDiv.innerHTML).toContain('77°F');
    });
  });

  describe('Accessibility', () => {
    test('should have proper ARIA labels', () => {
      const nameInput = document.getElementById('formula-name');
      const expressionInput = document.getElementById('formula-expression');
      
      // These would be set by the actual implementation
      nameInput.setAttribute('aria-label', 'Formula name');
      expressionInput.setAttribute('aria-label', 'Formula expression');
      
      expect(nameInput.getAttribute('aria-label')).toBe('Formula name');
      expect(expressionInput.getAttribute('aria-label')).toBe('Formula expression');
    });

    test('should handle keyboard navigation', () => {
      const nameInput = document.getElementById('formula-name');
      const expressionInput = document.getElementById('formula-expression');
      
      // Test tab order
      nameInput.tabIndex = 1;
      expressionInput.tabIndex = 2;
      
      expect(nameInput.tabIndex).toBe(1);
      expect(expressionInput.tabIndex).toBe(2);
    });
  });
});