---
layout: docs
title: Features
permalink: /pages/features/
---

### At a Glance

GaugeForge provides a flexible path from raw OBD‑II data to physical moving needles & themed UI elements.

### Key Features
- Rich Gauge Layout Set: single, dual (top/bottom/left/right), quad segment variants
- PID Coverage: Standard Mode 01 + Enhanced (GM examples for boost, IAT2, knock, injectors)
- YAML Configuration: Human readable, versioned, easily diffed
- Desktop GUI Editor: Visual pin assignment, PID selection, validation
- **🔴 Live Data & Testing**: Real-time OBD-II monitoring, gauge simulation, hardware testing
- **📊 Data Logging & Recording**: Professional data capture with CSV export and analysis
- Stepper Control: X27 support with configurable speed, microstepping, self‑test sweep
- Illumination & RGB: Auto dim hook + customizable color scheme
- Themeable UI: Dark mode and color tokens (background, primary, secondary, danger)
- Validation Engine: Pin conflict detection, PID existence & range checks
- Extensible: Add new PIDs or gauges without recompiling logic code structure
- Offline Operation: Runs independently after deployment (no cloud dependency)

### Recent Improvements
- **🔴 Live Data & Testing Suite** - Complete real-time testing environment
- **📊 Data Logging & Recording** - Professional data capture and CSV export capabilities
- Added illumination section with RGB + brightness sensing
- Expanded enhanced PID examples (knock, injector pulse/duty)
- Layout asset set completed (all dual/quad orientations)
- Config schema v1.1 with `pidDatabase.enabled` & UI consolidation

### Live Data & Testing (v1.1)
The new Live Data section provides comprehensive testing capabilities:

**Real-Time Monitoring:**
- OBD-II adapter connection and testing
- Live PID data stream monitoring
- Connection status indicators
- Automatic serial port discovery

**Hardware Testing:**
- Stepper motor movement testing
- Pin output verification (HIGH/LOW/PWM)
- Gauge calibration routines
- Full sweep testing

**Gauge Simulation:**
- Live gauge needle preview
- Visual SVG-based gauge rendering
- Test value injection
- Real-time gauge animation

**Data Logging & Recording:**
- Session-based data recording
- Real-time timestamp capture
- Min/max value tracking per PID
- Professional CSV export for analysis
- Session timing and data point counting
- Integration with Excel, Python, MATLAB, and more

**Development Tools:**
- Hardware-in-the-loop testing
- Comprehensive logging system
- Error reporting and diagnostics
- Configuration integration

### Why YAML?
Plain text makes sharing configs simple, enables version control, and keeps firmware logic generic.

### Performance Notes
- Fast update loop prioritizes `fast` PIDs
- Step delay + microstepping tuning yields smooth needle motion without jitter

### Roadmap (Short Term)
- ESP32 Wi‑Fi config push
- Virtual derived PIDs (e.g., Boost PSI from kPa)
- Automatic pin expansion mapping (MCP23017)

### Get Started
Head to the Getting Started doc or fire up the GUI in `gui/` and load an example configuration.
