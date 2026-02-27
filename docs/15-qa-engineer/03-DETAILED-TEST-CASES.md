# Test Case Specification Document
## GaugeForge Manual Testing - Functional Test Cases

---

## TC-F-001: Application Launch and Initial State
**Priority:** Critical  
**Category:** Functional - Core  
**Estimated Time:** 5 minutes  

### Test Objective
Validate that the GaugeForge GUI application launches successfully and displays the correct initial state.

### Preconditions
- Node.js and npm installed on test system
- GaugeForge source code available at target directory
- All dependencies installed via npm install

### Test Steps
1. **Launch Application**
   - Navigate to `/Users/jenna/code/gaugeforge/gui` directory
   - Execute command: `npm start`
   - Observe Electron application window creation

2. **Verify Initial Window State**
   - Confirm application window opens within 10 seconds
   - Verify window title displays "GaugeForge Configuration"
   - Check minimum window size (800x600)
   - Confirm application logo and branding visible

3. **Validate Initial UI Elements**
   - Verify toolbar buttons present: Open, Save, Save As, Load Defaults
   - Check Auto-save toggle button state (should be active/enabled)
   - Confirm "Current File: No file loaded" status message
   - Validate main navigation sidebar with all sections visible

4. **Test Default Section Display**
   - Confirm "General" section is active by default
   - Verify configuration version field shows "1.0"
   - Check that description field is empty and editable
   - Validate that validation sidebar is present

### Expected Results
- ✅ Application launches without errors within 10 seconds
- ✅ Window displays with correct title and branding
- ✅ All UI elements render properly and are accessible
- ✅ Default section (General) loads with appropriate fields
- ✅ No console errors or warnings displayed
- ✅ Application responsive to user interactions

### Validation Criteria
- Application window successfully created and visible
- All toolbar buttons functional and properly styled
- Navigation sidebar shows all expected sections
- General section displays default configuration form
- No error messages or validation warnings on startup

---

## TC-F-002: Configuration File Loading
**Priority:** Critical  
**Category:** Functional - File Operations  
**Estimated Time:** 8 minutes  

### Test Objective
Validate the ability to load, parse, and display YAML configuration files with complete data integrity.

### Preconditions
- GaugeForge GUI application running
- Test configuration files available in examples directory
- Valid config-default.yaml file present

### Test Steps
1. **Open Configuration Dialog**
   - Click "Open" button in toolbar
   - Verify file dialog opens with appropriate filters (.yaml, .yml)
   - Navigate to `examples/config-default.yaml`
   - Select and confirm file selection

2. **Validate File Loading Process**
   - Monitor loading indicator/progress (if present)
   - Confirm file loads without errors
   - Check "Current File" status updates to show selected filename
   - Verify no error dialogs or warnings appear

3. **Verify Data Population**
   - **General Section**: Check version, description fields populated
   - **Gauges Section**: Verify gauge list shows all configured gauges
   - **OBD Section**: Confirm serial settings and protocol displayed
   - **Stepper Section**: Check motor configuration parameters
   - **Illumination Section**: Verify RGB and dimming settings

4. **Test Data Integrity**
   - Select each gauge and verify complete configuration:
     - PID assignment correct
     - Pin assignments (A1, A2, B1, B2) match file
     - Min/Max values correctly displayed
     - Unit and gauge type properly set
   - Check calculated PIDs (if present) load correctly
   - Verify alert configurations (if present) display properly

5. **Validation State Check**
   - Observe validation sidebar status (should show green/valid)
   - Confirm no validation errors for valid configuration
   - Check that all form fields are properly populated

### Expected Results
- ✅ File dialog opens with correct filters and navigation
- ✅ Configuration file loads successfully within 3 seconds
- ✅ All sections populate with correct data from YAML file
- ✅ Gauge configurations display accurately with all parameters
- ✅ Validation sidebar shows green (valid) status
- ✅ Current file status updates correctly

### Validation Criteria
- YAML file parsed correctly without syntax errors
- All configuration sections reflect file contents accurately
- Pin assignments and PID mappings match source file exactly
- No data loss or corruption during loading process
- Validation rules pass for loaded configuration

---

## TC-F-003: PID Database Functionality
**Priority:** High  
**Category:** Functional - Data Management  
**Estimated Time:** 10 minutes  

### Test Objective
Validate PID selection, search functionality, and metadata display for both standard OBD-II and calculated PIDs.

### Preconditions
- GaugeForge GUI application running with loaded configuration
- PID database (pids.yaml) accessible
- At least one gauge configured in the system

### Test Steps
1. **Access PID Selection Interface**
   - Navigate to "Gauges" section
   - Select any existing gauge or create new gauge
   - Click on PID dropdown/selection field
   - Verify PID selection dialog opens

2. **Test Standard PID Search**
   - Use search functionality to find "010C" (Engine RPM)
   - Verify search results filter correctly
   - Select RPM PID and observe metadata popup
   - Confirm metadata shows:
     - Name: "Engine RPM" or similar
     - Unit: "rpm"
     - Formula: ((A*256)+B)/4
     - Min/Max values: appropriate range

3. **Test Enhanced PID Search**
   - Search for GM enhanced PID (e.g., "221160" - Boost Pressure)
   - Verify manufacturer-specific PIDs appear
   - Select enhanced PID and check metadata:
     - Manufacturer: "GM"
     - Unit: "kPa"
     - Response bytes and formula
     - Appropriate min/max range

4. **Test Calculated PID Integration**
   - Look for calculated PIDs in dropdown (prefixed with "calc:")
   - If available, select a calculated PID
   - Verify formula display and parameter requirements
   - Check that dependent PIDs are identified

5. **Test PID Assignment**
   - Complete PID selection for gauge
   - Verify gauge configuration updates with selected PID
   - Check that unit field auto-populates
   - Confirm min/max values update appropriately
   - Validate that validation sidebar reflects changes

### Expected Results
- ✅ PID selection interface opens quickly and intuitively
- ✅ Search functionality works for both PID codes and names
- ✅ Metadata displays complete and accurate information
- ✅ Standard and enhanced PIDs accessible and functional
- ✅ Calculated PIDs integrate seamlessly with standard PIDs
- ✅ PID assignment updates gauge configuration correctly

### Validation Criteria
- PID database loads completely with all categories
- Search and filter functions operate correctly
- Metadata accuracy verified against known PID specifications
- PID selection properly updates dependent configuration fields
- No errors when switching between different PID types

---

## TC-F-004: Pin Assignment and Conflict Detection
**Priority:** Critical  
**Category:** Functional - Validation  
**Estimated Time:** 12 minutes  

### Test Objective
Validate pin assignment functionality and conflict detection system to prevent hardware configuration errors.

### Preconditions
- GaugeForge GUI application running
- Multiple gauges configured or ability to create new gauges
- Pin assignment interface accessible

### Test Steps
1. **Configure Initial Gauge Pins**
   - Navigate to first gauge configuration
   - Assign pins: A1=2, A2=3, B1=4, B2=5
   - Verify pin selection interface accepts values
   - Confirm pins display correctly in configuration

2. **Test Pin Conflict Detection**
   - Navigate to second gauge configuration
   - Attempt to assign overlapping pin (e.g., A1=2, same as first gauge)
   - Observe immediate validation feedback
   - Check that validation sidebar shows warning/error
   - Verify error message identifies specific conflict

3. **Test Pin Range Validation**
   - Attempt to assign invalid pin numbers (e.g., pin 99 on Arduino Nano)
   - Test negative pin numbers
   - Try non-numeric values
   - Verify appropriate error messages for each case

4. **Test Platform-Specific Validation**
   - Switch platform setting between Arduino Nano and Mega
   - Verify pin limits adjust correctly (Nano: limited pins, Mega: extended)
   - Test that existing configurations update validation status
   - Check I2C expander pin assignments if applicable

5. **Test Conflict Resolution**
   - Change conflicting pin to valid, non-conflicting value
   - Verify validation clears immediately
   - Confirm gauge configuration updates correctly
   - Check that validation sidebar returns to green/valid state

6. **Test Pin Matrix Visual Display**
   - Look for pin matrix or visual representation
   - Verify used pins highlighted/marked correctly
   - Check that conflicts visually indicated
   - Confirm available pins clearly identifiable

### Expected Results
- ✅ Pin assignment interface intuitive and responsive
- ✅ Conflicts detected immediately with clear error messages
- ✅ Platform-specific pin limits enforced correctly
- ✅ Invalid inputs rejected with appropriate feedback
- ✅ Conflict resolution updates validation status immediately
- ✅ Visual indicators help prevent and resolve conflicts

### Validation Criteria
- Real-time conflict detection prevents invalid configurations
- Error messages specific and actionable
- Platform compatibility checked and enforced
- Pin assignment changes reflected across entire system
- Visual aids enhance user understanding and error prevention

---

## TC-F-005: Calculated PID Creation and Formula Builder
**Priority:** High  
**Category:** Functional - Advanced Features  
**Estimated Time:** 15 minutes  

### Test Objective
Validate the Formula Builder tool for creating custom calculated PIDs with mathematical expressions.

### Preconditions
- GaugeForge GUI application running
- Access to Tools menu or Formula Builder interface
- Understanding of basic mathematical formulas

### Test Steps
1. **Access Formula Builder**
   - Navigate to Tools menu or calculated PID section
   - Click "Formula Builder" or "Create Calculated PID"
   - Verify Formula Builder dialog/window opens
   - Check that interface elements load correctly

2. **Create Simple Calculated PID**
   - Enter PID ID: "boost_psi"
   - Enter name: "Boost Pressure (PSI)"
   - Create formula: "(BOOST_KPA - 101.325) * 0.145038"
   - Set unit: "psi"
   - Set appropriate min/max range

3. **Test Formula Validation**
   - Enter invalid formula syntax (e.g., missing parentheses)
   - Verify syntax error detection and helpful error messages
   - Test undefined variable references
   - Check for division by zero protection

4. **Test Formula with Sample Data**
   - Enter test values for dependent PIDs
   - Execute formula calculation
   - Verify result matches expected calculation
   - Test with multiple sample data sets

5. **Create Complex Calculated PID**
   - Create conditional formula: "(VSS > 0) ? (MAF * 0.0805) / VSS : 0"
   - Test conditional logic evaluation
   - Verify ternary operator support
   - Check multiple variable dependencies

6. **Save and Integration Test**
   - Save calculated PID to system
   - Verify it appears in gauge PID dropdown as "calc:boost_psi"
   - Select calculated PID for gauge configuration
   - Check that dependent PID requirements identified
   - Verify calculated PID persists across sessions

### Expected Results
- ✅ Formula Builder opens and operates intuitively
- ✅ Syntax validation provides clear, helpful error messages
- ✅ Formula testing produces accurate calculations
- ✅ Complex formulas with conditions supported
- ✅ Calculated PIDs integrate seamlessly with gauge configuration
- ✅ Created PIDs persist and remain available

### Validation Criteria
- Mathematical formula syntax properly validated
- Calculation engine produces accurate results
- Complex expressions and conditional logic supported
- Integration with main application seamless
- Data persistence maintains calculated PID definitions

---

## Test Case Summary

**Total Detailed Test Cases Created:** 5/87 planned  
**Coverage Areas Documented:**
- ✅ Application Startup and Initialization
- ✅ Configuration File Operations  
- ✅ PID Database Management
- ✅ Pin Assignment and Validation
- ✅ Advanced Features (Calculated PIDs)

**Next Priority Test Cases:**
- TC-F-006: Alert System Configuration
- TC-F-007: Live Data Monitoring  
- TC-UI-001: Navigation and Usability
- TC-I-001: Arduino Integration
- TC-P-001: Performance Validation

**Quality Assurance Notes:**
Each test case includes comprehensive validation criteria, expected results, and specific steps for consistent execution. Test cases designed for manual execution with clear pass/fail criteria and detailed documentation of findings.