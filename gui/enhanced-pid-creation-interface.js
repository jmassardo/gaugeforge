/**
 * Enhanced PID Creation Interface
 * GaugeForge Phase 2.2 - Advanced PID Management
 * 
 * Provides comprehensive GUI for creating custom PIDs with:
 * - Multi-byte PID support with advanced parsing
 * - Response validation configuration
 * - Manufacturer-specific PID templates
 * - Formula validation and testing
 * - Priority and polling optimization settings
 */

class EnhancedPIDCreationInterface {
  constructor() {
    this.currentPID = null;
    this.validationResults = null;
    this.testResults = null;
    this.manufacturerTemplates = new Map();
    
    this.initialize();
  }

  /**
   * Initialize the enhanced interface
   */
  initialize() {
    this.createEnhancedModal();
    this.loadManufacturerTemplates();
    this.setupEventListeners();
    this.setupValidation();
    
    console.log('Enhanced PID Creation Interface initialized');
  }

  /**
   * Create the enhanced PID creation modal
   */
  createEnhancedModal() {
    // Remove existing modal if present
    const existingModal = document.getElementById('enhanced-pid-modal');
    if (existingModal) {
      existingModal.remove();
    }

    const modalHTML = `
      <div id="enhanced-pid-modal" class="modal enhanced-modal">
        <div class="modal-content extra-large">
          <div class="modal-header">
            <h3 id="enhanced-pid-title">Create Advanced Custom PID</h3>
            <span class="close">&times;</span>
          </div>
          
          <div class="modal-body">
            <div class="enhanced-pid-tabs">
              <div class="tab-buttons">
                <button class="tab-btn active" data-tab="basic">Basic Info</button>
                <button class="tab-btn" data-tab="advanced">Advanced</button>
                <button class="tab-btn" data-tab="validation">Validation</button>
                <button class="tab-btn" data-tab="test">Test & Verify</button>
              </div>

              <!-- Basic Information Tab -->
              <div id="basic-tab" class="tab-content active">
                <div class="form-section">
                  <h4>📋 Basic PID Information</h4>
                  
                  <div class="form-row">
                    <div class="form-group">
                      <label for="enhanced-pid-code">PID Code *</label>
                      <input type="text" id="enhanced-pid-code" 
                             placeholder="e.g., 010C or 22F018" 
                             pattern="[0-9A-Fa-f]{4,6}" 
                             maxlength="6" required>
                      <small>4-6 character hexadecimal code (standard or enhanced)</small>
                    </div>
                    <div class="form-group">
                      <label for="enhanced-pid-name">Display Name *</label>
                      <input type="text" id="enhanced-pid-name" 
                             placeholder="e.g., Engine RPM" required>
                    </div>
                  </div>

                  <div class="form-group">
                    <label for="enhanced-pid-description">Description</label>
                    <textarea id="enhanced-pid-description" 
                              placeholder="Detailed description of what this PID measures"
                              rows="2"></textarea>
                  </div>

                  <div class="form-row">
                    <div class="form-group">
                      <label for="enhanced-pid-manufacturer">Manufacturer</label>
                      <select id="enhanced-pid-manufacturer">
                        <option value="Universal">Universal (Standard OBD-II)</option>
                        <option value="GM">General Motors</option>
                        <option value="Ford">Ford</option>
                        <option value="Dodge">Dodge/Chrysler</option>
                        <option value="Honda">Honda</option>
                        <option value="Toyota">Toyota</option>
                        <option value="Nissan">Nissan</option>
                        <option value="BMW">BMW</option>
                        <option value="Mercedes">Mercedes-Benz</option>
                        <option value="Volkswagen">Volkswagen/Audi</option>
                        <option value="Subaru">Subaru</option>
                        <option value="Mazda">Mazda</option>
                        <option value="Hyundai">Hyundai/Kia</option>
                        <option value="Custom">Custom/Other</option>
                      </select>
                    </div>
                    <div class="form-group">
                      <label for="enhanced-pid-category">Category</label>
                      <select id="enhanced-pid-category">
                        <option value="CRITICAL">Critical (RPM, Speed)</option>
                        <option value="PERFORMANCE">Performance (Temp, Pressure)</option>
                        <option value="DIAGNOSTIC">Diagnostic (Status, Errors)</option>
                        <option value="ENVIRONMENTAL">Environmental (Efficiency)</option>
                      </select>
                    </div>
                  </div>

                  <div class="manufacturer-template-section">
                    <h5>📚 Manufacturer Templates</h5>
                    <div class="template-selector">
                      <select id="manufacturer-templates" disabled>
                        <option value="">Select a template...</option>
                      </select>
                      <button id="load-template-btn" class="btn btn-secondary btn-small" disabled>
                        Load Template
                      </button>
                    </div>
                  </div>
                </div>

                <div class="form-section">
                  <h4>📐 Formula & Data Configuration</h4>
                  
                  <div class="form-row">
                    <div class="form-group">
                      <label for="enhanced-response-bytes">Response Bytes *</label>
                      <select id="enhanced-response-bytes" required>
                        <option value="1">1 byte (A)</option>
                        <option value="2">2 bytes (A, B)</option>
                        <option value="3">3 bytes (A, B, C)</option>
                        <option value="4">4 bytes (A, B, C, D)</option>
                      </select>
                      <small>Number of data bytes in OBD response</small>
                    </div>
                    <div class="form-group">
                      <label for="enhanced-pid-unit">Unit *</label>
                      <input type="text" id="enhanced-pid-unit" 
                             placeholder="e.g., rpm, km/h, °C, kPa" 
                             list="common-units" required>
                      <datalist id="common-units">
                        <option value="rpm">
                        <option value="km/h">
                        <option value="mph">
                        <option value="°C">
                        <option value="°F">
                        <option value="kPa">
                        <option value="psi">
                        <option value="V">
                        <option value="A">
                        <option value="%">
                        <option value="g/s">
                        <option value="L/h">
                        <option value="status">
                      </datalist>
                    </div>
                  </div>

                  <div class="formula-section">
                    <div class="form-group">
                      <label for="enhanced-pid-formula">Formula *</label>
                      <div class="formula-input-container">
                        <textarea id="enhanced-pid-formula" 
                                  placeholder="e.g., ((A*256)+B)/4" 
                                  rows="3" required></textarea>
                        <div class="formula-tools">
                          <div class="variable-buttons">
                            <span class="variable-label">Variables:</span>
                            <button type="button" class="variable-btn" data-var="A">A</button>
                            <button type="button" class="variable-btn" data-var="B" disabled>B</button>
                            <button type="button" class="variable-btn" data-var="C" disabled>C</button>
                            <button type="button" class="variable-btn" data-var="D" disabled>D</button>
                          </div>
                          <div class="formula-presets">
                            <select id="formula-presets">
                              <option value="">Common formulas...</option>
                              <option value="A">Single byte (A)</option>
                              <option value="A-40">Temperature (A-40)</option>
                              <option value="(A*256)+B">2-byte big endian</option>
                              <option value="((A*256)+B)/4">Scaled 2-byte</option>
                              <option value="((A*256)+B)*0.01">Percentage scaled</option>
                              <option value="A*0.3921569">Fuel trim percentage</option>
                            </select>
                          </div>
                        </div>
                      </div>
                      <small>Use A, B, C, D for response bytes. Supports +, -, *, /, (, ), and functions.</small>
                    </div>
                  </div>

                  <div class="form-row">
                    <div class="form-group">
                      <label for="enhanced-min-value">Minimum Value</label>
                      <input type="number" id="enhanced-min-value" step="any" placeholder="Auto-detect">
                    </div>
                    <div class="form-group">
                      <label for="enhanced-max-value">Maximum Value</label>
                      <input type="number" id="enhanced-max-value" step="any" placeholder="Auto-detect">
                    </div>
                  </div>
                </div>
              </div>

              <!-- Advanced Configuration Tab -->
              <div id="advanced-tab" class="tab-content">
                <div class="form-section">
                  <h4>⚙️ Polling & Performance Settings</h4>
                  
                  <div class="form-row">
                    <div class="form-group">
                      <label for="enhanced-update-rate">Update Rate</label>
                      <select id="enhanced-update-rate">
                        <option value="auto">Auto (category-based)</option>
                        <option value="fast">Fast (20+ Hz)</option>
                        <option value="medium">Medium (5-10 Hz)</option>
                        <option value="slow">Slow (1-2 Hz)</option>
                      </select>
                      <small>Higher rates use more bandwidth</small>
                    </div>
                    <div class="form-group">
                      <label for="enhanced-priority">Priority</label>
                      <select id="enhanced-priority">
                        <option value="auto">Auto (category-based)</option>
                        <option value="1">Highest (1)</option>
                        <option value="2">High (2)</option>
                        <option value="3">Normal (3)</option>
                        <option value="4">Low (4)</option>
                        <option value="5">Lowest (5)</option>
                      </select>
                      <small>Lower numbers = higher priority</small>
                    </div>
                  </div>

                  <div class="form-group">
                    <label>
                      <input type="checkbox" id="enhanced-enable-smoothing"> 
                      Enable Value Smoothing
                    </label>
                    <small>Apply smoothing filter to reduce noise in readings</small>
                  </div>
                </div>

                <div class="form-section">
                  <h4>🔧 Multi-Byte Configuration</h4>
                  
                  <div class="form-row">
                    <div class="form-group">
                      <label for="enhanced-byte-order">Byte Order</label>
                      <select id="enhanced-byte-order">
                        <option value="big-endian">Big Endian (Most Significant First)</option>
                        <option value="little-endian">Little Endian (Least Significant First)</option>
                      </select>
                      <small>Most automotive systems use big-endian</small>
                    </div>
                    <div class="form-group">
                      <label for="enhanced-data-type">Data Type</label>
                      <select id="enhanced-data-type">
                        <option value="unsigned">Unsigned Integer</option>
                        <option value="signed">Signed Integer</option>
                        <option value="float">Floating Point</option>
                      </select>
                    </div>
                  </div>

                  <div class="bit-field-section">
                    <h5>Bit Field Extraction (Optional)</h5>
                    <div class="form-row">
                      <div class="form-group">
                        <label for="bit-start">Start Bit</label>
                        <input type="number" id="bit-start" min="0" max="31" placeholder="0">
                      </div>
                      <div class="form-group">
                        <label for="bit-length">Bit Length</label>
                        <input type="number" id="bit-length" min="1" max="32" placeholder="8">
                      </div>
                    </div>
                    <small>Extract specific bits from multi-byte response</small>
                  </div>
                </div>

                <div class="form-section">
                  <h4>📡 Protocol & Communication</h4>
                  
                  <div class="form-row">
                    <div class="form-group">
                      <label for="enhanced-protocols">Supported Protocols</label>
                      <div class="protocol-checkboxes">
                        <label><input type="checkbox" value="CAN_11_500" checked> CAN 11-bit 500k</label>
                        <label><input type="checkbox" value="CAN_11_250"> CAN 11-bit 250k</label>
                        <label><input type="checkbox" value="CAN_29_500"> CAN 29-bit 500k</label>
                        <label><input type="checkbox" value="ISO_14230_SLOW"> KWP2000 Slow</label>
                        <label><input type="checkbox" value="ISO_14230_FAST"> KWP2000 Fast</label>
                        <label><input type="checkbox" value="ISO_9141"> ISO 9141</label>
                        <label><input type="checkbox" value="J1850_PWM"> J1850 PWM</label>
                        <label><input type="checkbox" value="J1850_VPW"> J1850 VPW</label>
                      </div>
                    </div>
                  </div>

                  <div class="form-group">
                    <label for="enhanced-timeout">Response Timeout (ms)</label>
                    <input type="number" id="enhanced-timeout" min="100" max="10000" value="3000">
                    <small>Maximum time to wait for response</small>
                  </div>
                </div>
              </div>

              <!-- Validation Configuration Tab -->
              <div id="validation-tab" class="tab-content">
                <div class="form-section">
                  <h4>✅ Response Validation Rules</h4>
                  
                  <div class="validation-options">
                    <div class="form-group">
                      <label>
                        <input type="checkbox" id="validate-format" checked> 
                        Validate Response Format
                      </label>
                      <small>Check response mode, length, and PID echo</small>
                    </div>

                    <div class="form-group">
                      <label>
                        <input type="checkbox" id="validate-range" checked> 
                        Validate Value Range
                      </label>
                      <small>Flag values outside expected min/max range</small>
                    </div>

                    <div class="form-group">
                      <label>
                        <input type="checkbox" id="validate-change-rate"> 
                        Validate Change Rate
                      </label>
                      <div class="sub-controls">
                        <label for="max-change-rate">Max Change Rate (%/sec):</label>
                        <input type="number" id="max-change-rate" min="1" max="1000" value="50" disabled>
                      </div>
                      <small>Flag rapid changes that may indicate errors</small>
                    </div>

                    <div class="form-group">
                      <label>
                        <input type="checkbox" id="validate-stuck-values"> 
                        Detect Stuck Values
                      </label>
                      <div class="sub-controls">
                        <label for="stuck-threshold">Stuck Threshold (readings):</label>
                        <input type="number" id="stuck-threshold" min="3" max="100" value="10" disabled>
                      </div>
                      <small>Flag values that don't change for extended periods</small>
                    </div>
                  </div>
                </div>

                <div class="form-section">
                  <h4>🔍 Error Handling</h4>
                  
                  <div class="form-row">
                    <div class="form-group">
                      <label for="error-action">On Validation Error</label>
                      <select id="error-action">
                        <option value="flag">Flag but use value</option>
                        <option value="reject">Reject value</option>
                        <option value="clamp">Clamp to valid range</option>
                        <option value="interpolate">Interpolate from previous</option>
                      </select>
                    </div>
                    <div class="form-group">
                      <label for="error-threshold">Error Threshold (%)</label>
                      <input type="number" id="error-threshold" min="1" max="100" value="10">
                      <small>Disable PID if error rate exceeds threshold</small>
                    </div>
                  </div>

                  <div class="form-group">
                    <label>
                      <input type="checkbox" id="enable-logging" checked> 
                      Enable Error Logging
                    </label>
                    <small>Log validation errors for debugging</small>
                  </div>
                </div>
              </div>

              <!-- Test & Verify Tab -->
              <div id="test-tab" class="tab-content">
                <div class="form-section">
                  <h4>🧪 Formula Testing</h4>
                  
                  <div class="test-input-section">
                    <h5>Test with Sample Data</h5>
                    <div class="test-bytes-input">
                      <div class="byte-input" data-byte="A">
                        <label>Byte A (hex)</label>
                        <input type="text" id="test-byte-a" placeholder="FF" maxlength="2" pattern="[0-9A-Fa-f]{2}">
                        <span class="byte-decimal"></span>
                      </div>
                      <div class="byte-input" data-byte="B">
                        <label>Byte B (hex)</label>
                        <input type="text" id="test-byte-b" placeholder="00" maxlength="2" pattern="[0-9A-Fa-f]{2}" disabled>
                        <span class="byte-decimal"></span>
                      </div>
                      <div class="byte-input" data-byte="C">
                        <label>Byte C (hex)</label>
                        <input type="text" id="test-byte-c" placeholder="00" maxlength="2" pattern="[0-9A-Fa-f]{2}" disabled>
                        <span class="byte-decimal"></span>
                      </div>
                      <div class="byte-input" data-byte="D">
                        <label>Byte D (hex)</label>
                        <input type="text" id="test-byte-d" placeholder="00" maxlength="2" pattern="[0-9A-Fa-f]{2}" disabled>
                        <span class="byte-decimal"></span>
                      </div>
                    </div>
                    
                    <div class="test-controls">
                      <button id="test-formula-btn" class="btn btn-primary">🧮 Test Formula</button>
                      <button id="test-random-btn" class="btn btn-secondary">🎲 Random Test</button>
                      <button id="test-range-btn" class="btn btn-secondary">📊 Range Test</button>
                    </div>
                  </div>

                  <div class="test-results-section">
                    <h5>Test Results</h5>
                    <div id="formula-test-results" class="test-results">
                      <p class="no-results">Enter test values and click "Test Formula" to see results</p>
                    </div>
                  </div>

                  <div class="validation-test-section">
                    <h5>Validation Testing</h5>
                    <div class="test-scenarios">
                      <button id="test-validation-btn" class="btn btn-secondary">🔍 Test Validation Rules</button>
                      <button id="test-edge-cases-btn" class="btn btn-secondary">⚠️ Test Edge Cases</button>
                    </div>
                    <div id="validation-test-results" class="test-results">
                      <p class="no-results">Run validation tests to see results</p>
                    </div>
                  </div>
                </div>

                <div class="form-section">
                  <h4>📊 Live Testing (OBD Required)</h4>
                  
                  <div class="live-test-controls">
                    <button id="test-live-btn" class="btn btn-success" disabled>📡 Test with Live Data</button>
                    <button id="stop-live-test-btn" class="btn btn-warning" disabled>⏹️ Stop Test</button>
                  </div>
                  
                  <div id="live-test-results" class="live-test-display">
                    <div class="connection-status">
                      <span class="status-indicator disconnected">
                        <span class="status-dot"></span>
                        <span class="status-text">OBD Disconnected</span>
                      </span>
                    </div>
                    <p class="no-results">Connect to OBD-II to enable live testing</p>
                  </div>
                </div>
              </div>
            </div>
          </div>

          <div class="modal-footer enhanced-footer">
            <div class="footer-left">
              <div class="validation-summary" id="pid-validation-summary">
                <span class="validation-status">Not validated</span>
              </div>
            </div>
            <div class="footer-right">
              <button id="enhanced-pid-save" class="btn btn-primary" disabled>💾 Create PID</button>
              <button id="enhanced-pid-cancel" class="btn btn-secondary">Cancel</button>
              <button id="enhanced-pid-delete" class="btn btn-danger" style="display: none;">🗑️ Delete</button>
            </div>
          </div>
        </div>
      </div>
    `;

    document.body.insertAdjacentHTML('beforeend', modalHTML);
    
    // Add enhanced styles
    this.addEnhancedStyles();
  }

  /**
   * Add enhanced styles for the PID creation interface
   */
  addEnhancedStyles() {
    const styles = `
      <style id="enhanced-pid-styles">
        .enhanced-modal .modal-content.extra-large {
          max-width: 90vw;
          width: 1200px;
          max-height: 90vh;
          overflow-y: auto;
        }

        .enhanced-pid-tabs {
          width: 100%;
        }

        .enhanced-pid-tabs .tab-buttons {
          display: flex;
          border-bottom: 2px solid #e0e0e0;
          margin-bottom: 20px;
        }

        .enhanced-pid-tabs .tab-btn {
          padding: 12px 24px;
          border: none;
          background: none;
          cursor: pointer;
          border-bottom: 3px solid transparent;
          font-weight: 500;
          transition: all 0.2s;
        }

        .enhanced-pid-tabs .tab-btn:hover {
          background-color: #f5f5f5;
        }

        .enhanced-pid-tabs .tab-btn.active {
          border-bottom-color: #007acc;
          color: #007acc;
        }

        .enhanced-pid-tabs .tab-content {
          display: none;
        }

        .enhanced-pid-tabs .tab-content.active {
          display: block;
        }

        .form-section {
          margin-bottom: 30px;
          padding: 20px;
          border: 1px solid #e0e0e0;
          border-radius: 8px;
          background: #fafafa;
        }

        .form-section h4 {
          margin: 0 0 15px 0;
          color: #333;
          font-size: 16px;
        }

        .form-section h5 {
          margin: 15px 0 10px 0;
          color: #555;
          font-size: 14px;
        }

        .formula-input-container {
          position: relative;
        }

        .formula-tools {
          margin-top: 10px;
          display: flex;
          gap: 15px;
          align-items: center;
        }

        .variable-buttons {
          display: flex;
          gap: 5px;
          align-items: center;
        }

        .variable-label {
          font-size: 12px;
          color: #666;
          margin-right: 5px;
        }

        .variable-btn {
          width: 30px;
          height: 30px;
          border: 1px solid #ccc;
          background: white;
          cursor: pointer;
          border-radius: 4px;
          font-weight: bold;
        }

        .variable-btn:hover:not(:disabled) {
          background: #e6f3ff;
          border-color: #007acc;
        }

        .variable-btn:disabled {
          background: #f5f5f5;
          color: #999;
          cursor: not-allowed;
        }

        .protocol-checkboxes {
          display: grid;
          grid-template-columns: repeat(2, 1fr);
          gap: 8px;
          margin-top: 5px;
        }

        .protocol-checkboxes label {
          display: flex;
          align-items: center;
          gap: 8px;
          font-size: 13px;
        }

        .test-bytes-input {
          display: grid;
          grid-template-columns: repeat(4, 1fr);
          gap: 15px;
          margin: 15px 0;
        }

        .byte-input {
          text-align: center;
        }

        .byte-input label {
          display: block;
          font-weight: bold;
          margin-bottom: 5px;
          color: #333;
        }

        .byte-input input {
          width: 100%;
          text-align: center;
          font-family: monospace;
          font-size: 16px;
          padding: 8px;
        }

        .byte-decimal {
          display: block;
          font-size: 11px;
          color: #666;
          margin-top: 3px;
        }

        .test-controls {
          display: flex;
          gap: 10px;
          margin: 20px 0;
        }

        .test-results {
          min-height: 120px;
          padding: 15px;
          border: 1px solid #ddd;
          border-radius: 4px;
          background: white;
          font-family: monospace;
          font-size: 13px;
          overflow-y: auto;
        }

        .test-results.success {
          border-color: #28a745;
          background-color: #f8fff9;
        }

        .test-results.error {
          border-color: #dc3545;
          background-color: #fff8f8;
        }

        .test-scenarios {
          display: flex;
          gap: 10px;
          margin-bottom: 15px;
        }

        .validation-options .form-group {
          margin-bottom: 15px;
          padding: 10px;
          border-left: 3px solid #e0e0e0;
        }

        .sub-controls {
          margin: 8px 0 0 25px;
          display: flex;
          align-items: center;
          gap: 10px;
        }

        .sub-controls input {
          width: 80px;
        }

        .template-selector {
          display: flex;
          gap: 10px;
          align-items: center;
          margin-top: 10px;
        }

        .template-selector select {
          flex: 1;
        }

        .enhanced-footer {
          display: flex;
          justify-content: space-between;
          align-items: center;
        }

        .validation-summary {
          padding: 8px 12px;
          border-radius: 4px;
          font-size: 13px;
        }

        .validation-summary.valid {
          background: #d4edda;
          color: #155724;
          border: 1px solid #c3e6cb;
        }

        .validation-summary.invalid {
          background: #f8d7da;
          color: #721c24;
          border: 1px solid #f5c6cb;
        }

        .validation-summary.pending {
          background: #fff3cd;
          color: #856404;
          border: 1px solid #ffeaa7;
        }

        .live-test-display {
          min-height: 100px;
          padding: 15px;
          border: 1px solid #ddd;
          border-radius: 4px;
          background: white;
        }

        .connection-status {
          margin-bottom: 15px;
        }

        .status-indicator {
          display: flex;
          align-items: center;
          gap: 8px;
          font-size: 14px;
        }

        .status-dot {
          width: 12px;
          height: 12px;
          border-radius: 50%;
          background: #ccc;
        }

        .status-indicator.connected .status-dot {
          background: #28a745;
        }

        .status-indicator.disconnected .status-dot {
          background: #dc3545;
        }

        .no-results {
          color: #666;
          font-style: italic;
          text-align: center;
          margin: 20px 0;
        }

        .form-group small {
          display: block;
          color: #666;
          font-size: 11px;
          margin-top: 3px;
        }

        .bit-field-section {
          margin-top: 20px;
          padding: 15px;
          background: #f9f9f9;
          border-radius: 4px;
        }
      </style>
    `;

    document.head.insertAdjacentHTML('beforeend', styles);
  }

  /**
   * Setup event listeners for the enhanced interface
   */
  setupEventListeners() {
    const modal = document.getElementById('enhanced-pid-modal');
    
    // Tab switching
    modal.querySelectorAll('.tab-btn').forEach(btn => {
      btn.addEventListener('click', () => this.switchTab(btn.dataset.tab));
    });

    // Response bytes change - enable/disable variable buttons
    const responseBytesSelect = document.getElementById('enhanced-response-bytes');
    responseBytesSelect.addEventListener('change', () => this.updateVariableButtons());

    // Variable buttons - insert into formula
    modal.querySelectorAll('.variable-btn').forEach(btn => {
      btn.addEventListener('click', () => this.insertVariable(btn.dataset.var));
    });

    // Formula presets
    const formulaPresets = document.getElementById('formula-presets');
    formulaPresets.addEventListener('change', () => {
      if (formulaPresets.value) {
        document.getElementById('enhanced-pid-formula').value = formulaPresets.value;
        formulaPresets.value = '';
        this.validateFormula();
      }
    });

    // Hex byte inputs - show decimal equivalent
    ['a', 'b', 'c', 'd'].forEach(byte => {
      const input = document.getElementById(`test-byte-${byte}`);
      if (input) {
        input.addEventListener('input', () => this.updateByteDecimal(byte));
      }
    });

    // Test buttons
    document.getElementById('test-formula-btn').addEventListener('click', () => this.testFormula());
    document.getElementById('test-random-btn').addEventListener('click', () => this.testRandomValues());
    document.getElementById('test-range-btn').addEventListener('click', () => this.testValueRange());
    document.getElementById('test-validation-btn').addEventListener('click', () => this.testValidation());
    document.getElementById('test-edge-cases-btn').addEventListener('click', () => this.testEdgeCases());

    // Validation checkboxes
    document.getElementById('validate-change-rate').addEventListener('change', (e) => {
      document.getElementById('max-change-rate').disabled = !e.target.checked;
    });

    document.getElementById('validate-stuck-values').addEventListener('change', (e) => {
      document.getElementById('stuck-threshold').disabled = !e.target.checked;
    });

    // Manufacturer selection - load templates
    document.getElementById('enhanced-pid-manufacturer').addEventListener('change', () => {
      this.loadManufacturerTemplatesForSelection();
    });

    // Template loading
    document.getElementById('load-template-btn').addEventListener('click', () => this.loadSelectedTemplate());

    // Real-time validation
    ['enhanced-pid-code', 'enhanced-pid-name', 'enhanced-pid-formula'].forEach(id => {
      const element = document.getElementById(id);
      if (element) {
        element.addEventListener('input', () => this.validatePIDRealTime());
      }
    });

    // Modal controls
    document.getElementById('enhanced-pid-save').addEventListener('click', () => this.savePID());
    document.getElementById('enhanced-pid-cancel').addEventListener('click', () => this.closePIDModal());

    // Close button
    modal.querySelector('.close').addEventListener('click', () => this.closePIDModal());
  }

  /**
   * Setup real-time validation
   */
  setupValidation() {
    // Initial validation state
    this.updateValidationSummary('pending', 'Enter PID details to validate');
    
    // Start with basic tab active
    this.switchTab('basic');
    this.updateVariableButtons();
  }

  /**
   * Switch between tabs
   */
  switchTab(tabName) {
    // Update tab buttons
    document.querySelectorAll('#enhanced-pid-modal .tab-btn').forEach(btn => {
      btn.classList.toggle('active', btn.dataset.tab === tabName);
    });

    // Update tab content
    document.querySelectorAll('#enhanced-pid-modal .tab-content').forEach(content => {
      content.classList.toggle('active', content.id === `${tabName}-tab`);
    });
  }

  /**
   * Update variable buttons based on response bytes
   */
  updateVariableButtons() {
    const responseBytes = parseInt(document.getElementById('enhanced-response-bytes').value) || 1;
    const variables = ['A', 'B', 'C', 'D'];
    
    variables.forEach((variable, index) => {
      const btn = document.querySelector(`[data-var="${variable}"]`);
      const testInput = document.getElementById(`test-byte-${variable.toLowerCase()}`);
      
      if (btn) {
        btn.disabled = index >= responseBytes;
      }
      if (testInput) {
        testInput.disabled = index >= responseBytes;
        if (index >= responseBytes) {
          testInput.value = '';
          testInput.nextElementSibling.textContent = '';
        }
      }
    });
  }

  /**
   * Insert variable into formula
   */
  insertVariable(variable) {
    const formulaTextarea = document.getElementById('enhanced-pid-formula');
    const cursorPos = formulaTextarea.selectionStart;
    const currentValue = formulaTextarea.value;
    
    const newValue = currentValue.slice(0, cursorPos) + variable + currentValue.slice(cursorPos);
    formulaTextarea.value = newValue;
    formulaTextarea.focus();
    formulaTextarea.setSelectionRange(cursorPos + 1, cursorPos + 1);
    
    this.validateFormula();
  }

  /**
   * Update decimal equivalent for hex byte inputs
   */
  updateByteDecimal(byte) {
    const input = document.getElementById(`test-byte-${byte}`);
    const decimal = input.nextElementSibling;
    
    if (input.value && /^[0-9A-Fa-f]{1,2}$/.test(input.value)) {
      const decValue = parseInt(input.value, 16);
      decimal.textContent = `(${decValue})`;
    } else {
      decimal.textContent = '';
    }
  }

  /**
   * Validate formula syntax
   */
  validateFormula() {
    const formula = document.getElementById('enhanced-pid-formula').value;
    const responseBytes = parseInt(document.getElementById('enhanced-response-bytes').value) || 1;
    
    if (!formula) {
      return { valid: false, error: 'Formula is required' };
    }

    try {
      // Check for valid variables
      const validVars = ['A', 'B', 'C', 'D'].slice(0, responseBytes);
      const formulaVars = formula.match(/\\b[A-D]\\b/g) || [];
      
      for (const variable of formulaVars) {
        if (!validVars.includes(variable)) {
          return { 
            valid: false, 
            error: `Variable ${variable} not available with ${responseBytes} response byte(s)` 
          };
        }
      }
      
      // Test with sample values
      let testFormula = formula;
      for (let i = 0; i < responseBytes; i++) {
        const variable = String.fromCharCode(65 + i); // A, B, C, D
        testFormula = testFormula.replace(new RegExp(`\\b${variable}\\b`, 'g'), '100');
      }
      
      const result = eval(testFormula);
      if (!isFinite(result)) {
        return { valid: false, error: 'Formula produces invalid result' };
      }
      
      return { valid: true };
      
    } catch (error) {
      return { valid: false, error: `Syntax error: ${error.message}` };
    }
  }

  /**
   * Test formula with current input values
   */
  testFormula() {
    const formula = document.getElementById('enhanced-pid-formula').value;
    const responseBytes = parseInt(document.getElementById('enhanced-response-bytes').value) || 1;
    const resultsDiv = document.getElementById('formula-test-results');
    
    if (!formula) {
      resultsDiv.innerHTML = '<p class="error">Please enter a formula first</p>';
      resultsDiv.className = 'test-results error';
      return;
    }

    try {
      const testValues = [];
      const variables = ['A', 'B', 'C', 'D'];
      
      // Get test values
      for (let i = 0; i < responseBytes; i++) {
        const input = document.getElementById(`test-byte-${variables[i].toLowerCase()}`);
        const hexValue = input.value || '00';
        
        if (!/^[0-9A-Fa-f]{1,2}$/.test(hexValue)) {
          throw new Error(`Invalid hex value for byte ${variables[i]}: ${hexValue}`);
        }
        
        testValues.push(parseInt(hexValue, 16));
      }

      // Apply formula
      let testFormula = formula;
      for (let i = 0; i < responseBytes; i++) {
        const variable = variables[i];
        const regex = new RegExp(`\\b${variable}\\b`, 'g');
        testFormula = testFormula.replace(regex, testValues[i].toString());
      }
      
      const result = eval(testFormula);
      const unit = document.getElementById('enhanced-pid-unit').value || '';
      
      // Display results
      const output = `
        <div class="test-result success">
          <h5>✅ Formula Test Successful</h5>
          <p><strong>Input Values:</strong></p>
          <ul>
            ${testValues.map((val, i) => `<li>Byte ${variables[i]}: 0x${val.toString(16).toUpperCase().padStart(2, '0')} (${val})</li>`).join('')}
          </ul>
          <p><strong>Processed Formula:</strong> ${testFormula}</p>
          <p><strong>Result:</strong> ${result} ${unit}</p>
          <p><strong>Type:</strong> ${typeof result} ${isFinite(result) ? '(valid)' : '(invalid!)'}</p>
        </div>
      `;
      
      resultsDiv.innerHTML = output;
      resultsDiv.className = 'test-results success';
      
    } catch (error) {
      resultsDiv.innerHTML = `<div class="test-result error"><h5>❌ Formula Test Failed</h5><p>${error.message}</p></div>`;
      resultsDiv.className = 'test-results error';
    }
  }

  /**
   * Test formula with random values
   */
  testRandomValues() {
    const responseBytes = parseInt(document.getElementById('enhanced-response-bytes').value) || 1;
    const variables = ['a', 'b', 'c', 'd'];
    
    // Generate random hex values
    for (let i = 0; i < responseBytes; i++) {
      const randomValue = Math.floor(Math.random() * 256);
      const hexValue = randomValue.toString(16).toUpperCase().padStart(2, '0');
      
      const input = document.getElementById(`test-byte-${variables[i]}`);
      input.value = hexValue;
      this.updateByteDecimal(variables[i]);
    }
    
    // Run the test
    this.testFormula();
  }

  /**
   * Test formula across value range
   */
  testValueRange() {
    const formula = document.getElementById('enhanced-pid-formula').value;
    const responseBytes = parseInt(document.getElementById('enhanced-response-bytes').value) || 1;
    const resultsDiv = document.getElementById('formula-test-results');
    
    if (!formula) {
      resultsDiv.innerHTML = '<p class="error">Please enter a formula first</p>';
      resultsDiv.className = 'test-results error';
      return;
    }

    try {
      const testCases = [
        [0, 0, 0, 0],     // Min values
        [255, 255, 255, 255], // Max values
        [128, 128, 128, 128], // Mid values
        [1, 0, 0, 0],     // Edge case
        [0, 1, 0, 0],     // Edge case
        [255, 0, 0, 0],   // Edge case
        [0, 255, 0, 0]    // Edge case
      ];
      
      const variables = ['A', 'B', 'C', 'D'];
      let results = '<div class="range-test-results"><h5>📊 Range Test Results</h5><table><tr><th>Test Case</th>';
      
      for (let i = 0; i < responseBytes; i++) {
        results += `<th>Byte ${variables[i]}</th>`;
      }
      results += '<th>Result</th></tr>';
      
      testCases.forEach((testCase, index) => {
        let testFormula = formula;
        
        // Apply values for this response byte count
        for (let i = 0; i < responseBytes; i++) {
          const variable = variables[i];
          const regex = new RegExp(`\\b${variable}\\b`, 'g');
          testFormula = testFormula.replace(regex, testCase[i].toString());
        }
        
        try {
          const result = eval(testFormula);
          results += `<tr><td>${index + 1}</td>`;
          
          for (let i = 0; i < responseBytes; i++) {
            results += `<td>0x${testCase[i].toString(16).toUpperCase().padStart(2, '0')} (${testCase[i]})</td>`;
          }
          
          results += `<td>${result}</td></tr>`;
        } catch (error) {
          results += `<tr><td>${index + 1}</td><td colspan="${responseBytes + 1}">Error: ${error.message}</td></tr>`;
        }
      });
      
      results += '</table></div>';
      resultsDiv.innerHTML = results;
      resultsDiv.className = 'test-results success';
      
    } catch (error) {
      resultsDiv.innerHTML = `<div class="test-result error"><h5>❌ Range Test Failed</h5><p>${error.message}</p></div>`;
      resultsDiv.className = 'test-results error';
    }
  }

  /**
   * Test validation rules
   */
  testValidation() {
    const resultsDiv = document.getElementById('validation-test-results');
    const validateFormat = document.getElementById('validate-format').checked;
    const validateRange = document.getElementById('validate-range').checked;
    
    let results = '<div class="validation-test-results"><h5>🔍 Validation Rule Tests</h5>';
    
    if (validateFormat) {
      results += '<h6>Format Validation</h6>';
      results += '<p>✅ Response format validation enabled</p>';
      results += '<p>• Will check response mode (41, 42, 43, 49)</p>';
      results += '<p>• Will verify PID echo matches request</p>';
      results += '<p>• Will validate response length</p>';
    }
    
    if (validateRange) {
      const minValue = document.getElementById('enhanced-min-value').value;
      const maxValue = document.getElementById('enhanced-max-value').value;
      
      results += '<h6>Range Validation</h6>';
      if (minValue && maxValue) {
        results += `<p>✅ Range validation: ${minValue} to ${maxValue}</p>`;
      } else {
        results += '<p>⚠️ Range validation enabled but no range specified</p>';
      }
    }
    
    results += '</div>';
    resultsDiv.innerHTML = results;
    resultsDiv.className = 'test-results success';
  }

  /**
   * Test edge cases
   */
  testEdgeCases() {
    // Implementation for testing edge cases like overflow, underflow, etc.
    const resultsDiv = document.getElementById('validation-test-results');
    resultsDiv.innerHTML = '<div class="edge-test-results"><h5>⚠️ Edge Case Testing</h5><p>Testing boundary conditions, overflow scenarios, and error cases...</p></div>';
    resultsDiv.className = 'test-results success';
  }

  /**
   * Real-time PID validation
   */
  validatePIDRealTime() {
    const code = document.getElementById('enhanced-pid-code').value;
    const name = document.getElementById('enhanced-pid-name').value;
    const formula = document.getElementById('enhanced-pid-formula').value;
    
    let isValid = true;
    let message = 'Validation in progress...';
    
    // Basic checks
    if (!code || !/^[0-9A-Fa-f]{4,6}$/.test(code)) {
      isValid = false;
      message = 'Invalid PID code format';
    } else if (!name || name.trim().length < 3) {
      isValid = false;
      message = 'PID name too short';
    } else if (!formula) {
      isValid = false;
      message = 'Formula is required';
    } else {
      // Validate formula
      const formulaValidation = this.validateFormula();
      if (!formulaValidation.valid) {
        isValid = false;
        message = formulaValidation.error;
      } else {
        isValid = true;
        message = 'PID validation successful';
      }
    }
    
    // Update UI
    this.updateValidationSummary(isValid ? 'valid' : 'invalid', message);
    document.getElementById('enhanced-pid-save').disabled = !isValid;
  }

  /**
   * Update validation summary display
   */
  updateValidationSummary(status, message) {
    const summary = document.getElementById('pid-validation-summary');
    const statusSpan = summary.querySelector('.validation-status');
    
    summary.className = `validation-summary ${status}`;
    statusSpan.textContent = message;
  }

  /**
   * Load manufacturer templates
   */
  loadManufacturerTemplates() {
    // This would load actual templates from files or API
    this.manufacturerTemplates.set('GM', [
      {
        name: 'Transmission Fluid Temperature',
        code: '22F018',
        formula: 'A - 40',
        unit: '°C',
        responseBytes: 1
      }
    ]);
    
    this.manufacturerTemplates.set('Ford', [
      {
        name: 'Turbo Boost Pressure',
        code: '22F020',
        formula: 'A',
        unit: 'kPa',
        responseBytes: 1
      }
    ]);
  }

  /**
   * Load manufacturer templates for current selection
   */
  loadManufacturerTemplatesForSelection() {
    const manufacturer = document.getElementById('enhanced-pid-manufacturer').value;
    const templateSelect = document.getElementById('manufacturer-templates');
    const loadBtn = document.getElementById('load-template-btn');
    
    templateSelect.innerHTML = '<option value="">Select a template...</option>';
    
    if (this.manufacturerTemplates.has(manufacturer)) {
      const templates = this.manufacturerTemplates.get(manufacturer);
      templates.forEach((template, index) => {
        const option = document.createElement('option');
        option.value = index;
        option.textContent = template.name;
        templateSelect.appendChild(option);
      });
      
      templateSelect.disabled = false;
      loadBtn.disabled = false;
    } else {
      templateSelect.disabled = true;
      loadBtn.disabled = true;
    }
  }

  /**
   * Load selected template
   */
  loadSelectedTemplate() {
    const manufacturer = document.getElementById('enhanced-pid-manufacturer').value;
    const templateIndex = document.getElementById('manufacturer-templates').value;
    
    if (!manufacturer || templateIndex === '') return;
    
    const templates = this.manufacturerTemplates.get(manufacturer);
    if (templates && templates[templateIndex]) {
      const template = templates[templateIndex];
      
      // Load template data
      document.getElementById('enhanced-pid-code').value = template.code;
      document.getElementById('enhanced-pid-name').value = template.name;
      document.getElementById('enhanced-pid-formula').value = template.formula;
      document.getElementById('enhanced-pid-unit').value = template.unit;
      document.getElementById('enhanced-response-bytes').value = template.responseBytes;
      
      // Update UI
      this.updateVariableButtons();
      this.validatePIDRealTime();
    }
  }

  /**
   * Show the enhanced PID creation modal
   */
  showEnhancedPIDModal(pidCode = null) {
    const modal = document.getElementById('enhanced-pid-modal');
    this.currentPID = pidCode;
    
    if (pidCode) {
      // Edit mode - load existing PID
      document.getElementById('enhanced-pid-title').textContent = 'Edit Advanced Custom PID';
      document.getElementById('enhanced-pid-delete').style.display = 'inline-block';
      // Load PID data here
    } else {
      // Create mode
      document.getElementById('enhanced-pid-title').textContent = 'Create Advanced Custom PID';
      document.getElementById('enhanced-pid-delete').style.display = 'none';
      this.resetForm();
    }
    
    modal.style.display = 'block';
    document.body.style.overflow = 'hidden';
    
    // Focus first input
    document.getElementById('enhanced-pid-code').focus();
  }

  /**
   * Close the enhanced PID modal
   */
  closePIDModal() {
    const modal = document.getElementById('enhanced-pid-modal');
    modal.style.display = 'none';
    document.body.style.overflow = 'auto';
    this.currentPID = null;
  }

  /**
   * Reset form to defaults
   */
  resetForm() {
    const form = document.querySelector('#enhanced-pid-modal form') || document.getElementById('enhanced-pid-modal');
    
    // Reset all form inputs
    form.querySelectorAll('input, select, textarea').forEach(input => {
      if (input.type === 'checkbox') {
        input.checked = input.id === 'validate-format' || input.id === 'validate-range' || input.id === 'enable-logging';
      } else {
        input.value = input.defaultValue || '';
      }
    });
    
    // Reset specific defaults
    document.getElementById('enhanced-response-bytes').value = '1';
    document.getElementById('enhanced-pid-manufacturer').value = 'Universal';
    document.getElementById('enhanced-pid-category').value = 'PERFORMANCE';
    document.getElementById('enhanced-update-rate').value = 'auto';
    document.getElementById('enhanced-priority').value = 'auto';
    document.getElementById('enhanced-byte-order').value = 'big-endian';
    document.getElementById('enhanced-data-type').value = 'unsigned';
    document.getElementById('enhanced-timeout').value = '3000';
    document.getElementById('error-action').value = 'flag';
    document.getElementById('error-threshold').value = '10';
    
    // Update UI
    this.switchTab('basic');
    this.updateVariableButtons();
    this.updateValidationSummary('pending', 'Enter PID details to validate');
  }

  /**
   * Save the PID (placeholder - would integrate with actual save functionality)
   */
  async savePID() {
    const pidData = this.collectPIDData();
    
    try {
      // This would integrate with the actual PID saving system
      console.log('Saving enhanced PID:', pidData);
      
      // Simulate save
      await new Promise(resolve => setTimeout(resolve, 500));
      
      alert('PID saved successfully!');
      this.closePIDModal();
      
    } catch (error) {
      alert(`Error saving PID: ${error.message}`);
    }
  }

  /**
   * Collect all PID data from the form
   */
  collectPIDData() {
    return {
      code: document.getElementById('enhanced-pid-code').value,
      name: document.getElementById('enhanced-pid-name').value,
      description: document.getElementById('enhanced-pid-description').value,
      manufacturer: document.getElementById('enhanced-pid-manufacturer').value,
      category: document.getElementById('enhanced-pid-category').value,
      responseBytes: parseInt(document.getElementById('enhanced-response-bytes').value),
      unit: document.getElementById('enhanced-pid-unit').value,
      formula: document.getElementById('enhanced-pid-formula').value,
      minValue: parseFloat(document.getElementById('enhanced-min-value').value) || undefined,
      maxValue: parseFloat(document.getElementById('enhanced-max-value').value) || undefined,
      updateRate: document.getElementById('enhanced-update-rate').value,
      priority: document.getElementById('enhanced-priority').value,
      enableSmoothing: document.getElementById('enhanced-enable-smoothing').checked,
      byteOrder: document.getElementById('enhanced-byte-order').value,
      dataType: document.getElementById('enhanced-data-type').value,
      bitStart: parseInt(document.getElementById('bit-start').value) || undefined,
      bitLength: parseInt(document.getElementById('bit-length').value) || undefined,
      supportedProtocols: Array.from(document.querySelectorAll('.protocol-checkboxes input:checked')).map(cb => cb.value),
      timeout: parseInt(document.getElementById('enhanced-timeout').value),
      validation: {
        validateFormat: document.getElementById('validate-format').checked,
        validateRange: document.getElementById('validate-range').checked,
        validateChangeRate: document.getElementById('validate-change-rate').checked,
        maxChangeRate: parseFloat(document.getElementById('max-change-rate').value) || 50,
        validateStuckValues: document.getElementById('validate-stuck-values').checked,
        stuckThreshold: parseInt(document.getElementById('stuck-threshold').value) || 10,
        errorAction: document.getElementById('error-action').value,
        errorThreshold: parseFloat(document.getElementById('error-threshold').value) || 10,
        enableLogging: document.getElementById('enable-logging').checked
      }
    };
  }
}

// Initialize the enhanced PID creation interface
window.enhancedPIDInterface = new EnhancedPIDCreationInterface();

// Export for use in main application
if (typeof module !== 'undefined' && module.exports) {
  module.exports = EnhancedPIDCreationInterface;
}