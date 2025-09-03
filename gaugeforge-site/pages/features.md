---
layout: page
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
- Stepper Control: X27 support with configurable speed, microstepping, self‑test sweep
- Illumination & RGB: Auto dim hook + customizable color scheme
- Themeable UI: Dark mode and color tokens (background, primary, secondary, danger)
- Validation Engine: Pin conflict detection, PID existence & range checks
- Extensible: Add new PIDs or gauges without recompiling logic code structure
- Offline Operation: Runs independently after deployment (no cloud dependency)

### Recent Improvements
- Added illumination section with RGB + brightness sensing
- Expanded enhanced PID examples (knock, injector pulse/duty)
- Layout asset set completed (all dual/quad orientations)
- Config schema v1.1 with `pidDatabase.enabled` & UI consolidation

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
