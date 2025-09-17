# GaugeForge (formerly Goblin Gauge)

Arduino / MCU driven OBD‑II stepper gauge cluster. Builds a customizable instrument panel using low‑cost X27 automotive stepper motors, a YAML configuration (schema v1.1), and a desktop GUI for visual editing + validation (recommended workflow).

> Your dash, your data: standard + enhanced PIDs → normalized values → smooth physical needle motion.

## Core Features
- Standard SAE Mode 01 PID polling + GM enhanced (Mode 22) examples
- **Calculated/Virtual PIDs** - Create custom derived values using mathematical formulas
- YAML configuration (per‑gauge: PID, unit, min/max, pins a1/a2/b1/b2, position, enable)
- Multiple gauge layout archetypes (single, dual orientations, quad segments)
- X27 stepper support: configurable speed, step delay, (logical) microstepping, self‑test sweep
- RGB illumination + auto dim input (A0) with default color + theme tokens
- GUI Editor (Electron) for visual pin assignment, PID selection, validation & export
- **Formula Builder** - Interactive tool for creating calculated PID expressions
- **Live Data Monitoring** - Real-time display of OBD and calculated PID values
- PID database (`pids.yaml`) with formulas & range metadata (extensible)
- Robust validation: pin conflicts, unknown PIDs, unrealistic ranges, formula syntax, color value checks
- Offline operation after deployment (no cloud dependency)

## What's New (Config v1.1)
- **Calculated/Virtual PIDs** - Create custom PIDs using mathematical expressions combining existing OBD values
- **Formula Builder** - Interactive GUI tool for creating and testing calculated PID formulas
- **Enhanced Live Data** - Real-time monitoring of both OBD and calculated PID values
- Added `illumination` section (auto dim + RGB)
- Added `pidDatabase.enabled` + placeholder `customPIDs`
- Consolidated theme colors under `ui.colorScheme`
- Expanded enhanced PID examples (boost, IAT2, knock, injector duty/pulse)
- Completed dual & quad gauge asset set (see site pages)
- Standardized X27 step count: use `stepsPerRevolution: 945` (1/3° increments across 315° mechanical sweep)

## Repository Structure
```
config.yaml        # Active example configuration (schema v1.1)
pids.yaml          # PID database (standard + enhanced GM examples)
gaugeforge.ino     # Arduino / MCU firmware sketch
gaugeforge-site/   # Documentation site (Jekyll) – /docs & /pages
 gui/              # Desktop configuration GUI (Electron)
 HARDWARE.md       # Legacy detailed hardware guide (retained)
 QUICKSTART.md     # Fast hardware + firmware setup
 RELEASES.md       # Release automation details
```

## Documentation
Comprehensive docs now live in the site folder (served via GitHub Pages or local Jekyll):
- Overview: `gaugeforge-site/docs/overview.md`
- Getting Started: `gaugeforge-site/docs/getting-started.md`
- Hardware: `gaugeforge-site/docs/hardware.md`
- Configuration Schema: `gaugeforge-site/docs/configuration.md`
- PIDs: `gaugeforge-site/docs/pids.md`
- Features Page: `gaugeforge-site/pages/features.md`

## Quick Start (Abbreviated)
1. Clone repo
2. (Optional) Launch GUI: `cd gui && npm install && npm start`
3. Adjust `config.yaml` (pins, PIDs, illumination)
4. Open `gaugeforge.ino` in Arduino IDE → select board (Mega recommended) → Upload
5. Wire X27 steppers per `gauges.<id>.pins` (a1,a2,b1,b2)
6. Power device → observe self‑test sweep (optional)
7. Connect OBD adapter (RX/TX per `obd` section) and verify movement

See `QUICKSTART.md` for full hardware shopping list & wiring tips.

## Configuration Snapshot (Excerpt)
```yaml
version: "1.1"
gauges:
  tachometer:
    gaugeType: dual-top
    pid: 010C
    unit: rpm
    minValue: 0
    maxValue: 8000
    pins: { a1: 6, a2: 7, b1: 8, b2: 9 }
    position: 2
    enabled: true
stepper:
  type: X27
  stepsPerRevolution: 945   # X27: 315° * 3 steps/degree = 945 logical steps
  maxAngle: 315
  stepDelay: 2000
  speed: 60
  microstepping: 4
illumination:
  enabled: true
  illuminatorPin: A0
  rgbPins: { red: 44, green: 45, blue: 46 }
  defaultColor: { red: 255, green: 255, blue: 255 }
ui:
  theme: dark
  colorScheme:
    background: "#1a1a1a"
    primary: "#00ff41"
    secondary: "#ff6b00"
    danger: "#ff0000"
```

## GUI Editor Highlights
The GUI is now the authoritative path for authoring configs (manual edits still supported).

- Visual gauge list (enable/disable, reorder via position)
- Pin matrix with conflict highlighting
- PID search + metadata preview (unit, formula, range)
- **Calculated PID support** - Create and manage virtual PIDs using mathematical formulas
- **Formula Builder** - Interactive tool for building complex expressions with real-time testing
- **Live Data Monitor** - Real-time monitoring of OBD and calculated values
- Real‑time validation side panel (auto updates on every change)
- Global section editors (stepper, illumination, ui, obd)
- Unsaved changes indicator & Save / Save As / Export
- Example loader (ships with curated `examples/` YAMLs)
- Color scheme live preview

### Typical GUI Workflow
1. Launch: `cd gui && npm install && npm start` (first run installs deps)
2. Load existing `config.yaml` or select an example
3. Add / edit gauges (PID, range, pins, gaugeType)
4. **Create calculated PIDs** using Tools → Formula Builder for custom derived values
5. **Test live data** using Tools → Live Data Monitor to verify OBD and calculated values
6. Resolve any validation warnings (sidebar turns green when clean)
7. Adjust global sections (illumination, ui theme, stepper tuning)
8. Save / Export → commit updated YAML
9. Flash firmware & test

## Hardware Notes
- Mega 2560 recommended for >4 gauges (pin count)
- Direct drive X27 coils (4 pins / gauge) – consider expanders later
- Provide adequate 5V regulation & protection (reverse polarity, filtering, fuse)

Legacy deeper guide still in `HARDWARE.md`; updated concise hardware doc in site.

## PID Database
Formulas use byte placeholders (A,B,C,D). Example boost PID (GM enhanced):
```yaml
221160:
  name: Boost Pressure
  manufacturer: GM
  unit: kPa
  formula: ((A*256)+B)/10
  minValue: 0
  maxValue: 255
  responseBytes: 2
  updateRate: fast
```

### Calculated/Virtual PIDs
In addition to standard OBD-II PIDs, GaugeForge now supports **calculated PIDs** - custom derived values created using mathematical formulas that combine existing PID data.

**Example calculated PIDs:**
- **Power Estimation**: `(TORQUE * RPM * 5252) / 63025` 
- **Fuel Economy**: `(VSS > 0) ? (MAF * 0.0805) / VSS : 0`
- **Boost PSI**: `(BOOST_KPA - 101.325) * 0.145038`
- **Temperature Delta**: `ECT - IAT`

**Key Benefits:**
- Create custom metrics not available as standard PIDs
- Combine multiple sensors for derived calculations
- Perform unit conversions and mathematical operations
- Build complex conditional expressions
- **Persistent across sessions** - Calculated PIDs are saved with your configuration files and automatically restored when configurations are loaded

**Creating Calculated PIDs:**
- Use **Tools → Formula Builder** for interactive formula creation and testing
- Calculated PIDs appear in gauge PID dropdowns as "calc:your_pid_id"
- Manage existing calculated PIDs via the **Calculated PIDs** section in the main interface
- **Configuration Persistence**: All calculated PIDs are automatically saved with your configuration files in YAML format for sharing and version control

The database now supports manufacturer-specific PIDs with appropriate tagging for Universal (standard OBD-II) and manufacturer-specific enhanced PIDs.

## Development Workflow
1. Extend `pids.yaml` (or plan future `pidDatabase.customPIDs` overlay)
2. Open GUI → reload PID list if modified
3. Edit gauges & globals; clear validation issues
4. Export / Save YAML
5. Build & flash firmware
6. Observe startup sweep & live data

## Releases & Automation
See `RELEASES.md` for CI release pipeline (auto tag, firmware + GUI builds, packaged docs).

## Contributing
1. Fork and branch
2. Keep docs in sync (update site + root if schema changes)
3. Provide test configs or validation notes
4. Submit PR

## Roadmap (Short Term)
- ESP32 Wi‑Fi config push
- **✅ Calculated/Virtual PIDs** - Create custom derived values (COMPLETED)
- **✅ Formula Builder** - Interactive calculated PID creation tool (COMPLETED)
- **✅ Enhanced Live Data Monitoring** - Real-time calculated PID evaluation (COMPLETED)
- Calculated PID persistence (save/load with configurations)
- MCP23017 expander abstraction (auto pin allocation UI)
- Logging mode (serial or SD)

## License & Branding
See `gaugeforge-site/docs/licensing.md` & trademark policy in site. Project is source‑available with planned mixed licensing strategy (review before commercial use).

---
Questions? Open an issue or start with the Getting Started doc in the site. Feedback on GUI UX is especially welcome.
