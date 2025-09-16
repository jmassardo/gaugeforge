---
layout: docs
title: Configuration
permalink: /docs/configuration/
---

This guide details the top‑level schema of `config.yaml` (current version 1.1). The Electron GUI enforces most rules in real time; manual editing is still supported.

### Top Level Keys

| Key | Purpose |
| --- | ------- |
| version | Schema / config version (increment when structure changes) |
| description | Human readable summary |
| vehicle | Make/model/years + protocol identifier |
| hardware | Platform + alternatives / notes |
| gauges | Map of gauge id -> definition |
| obd | OBD‑II serial communication settings |
| stepper | Global stepper motor tuning defaults |
| display | Visual / timing behaviors (self‑test, update interval) |
| illumination | Brightness + RGB LED configuration |
| dashboard | Layout & theme metadata (legacy, some keys migrate to `ui`) |
| ui | Theme & color scheme tokens |
| settings | Editor/runtime toggles (validation, tooltips, autosave) |
| pidDatabase | Enable flag & custom PID overlay |
| rgb | (Legacy) Red/green/blue pin convenience – superseded by `illumination.rgbPins` |

### Gauge Definition
Each entry under `gauges:` resembles:
```yaml
tachometer:
  name: Tachometer
  gaugeType: dual-top
  pid: 010C
  unit: rpm
  minValue: 0
  maxValue: 8000
  pins:
    a1: 6
    a2: 7
    b1: 8
    b2: 9
  position: 2
  enabled: true
```

Key Notes:
- `gaugeType` ties to an available layout asset (SVG)
- `pid` must exist in `pids.yaml`, be a valid custom enhanced PID, or be a calculated PID (prefixed with `calc:`)
- **Calculated PIDs** use format: `pid: calc:boost_psi` where `boost_psi` is the calculated PID ID
- `minValue`/`maxValue` define physical sweep mapping
- `pins` are coil drive lines; order affects direction
- `position` helps the layout engine order gauges

### Using Calculated PIDs in Gauges

**New in v1.1:** Gauges can now use calculated/virtual PIDs alongside standard OBD-II PIDs.

**Standard PID Configuration:**
```yaml
tachometer:
  name: Tachometer
  pid: 010C              # Standard OBD-II RPM PID
  unit: rpm
  minValue: 0
  maxValue: 8000
```

**Calculated PID Configuration:**
```yaml
boost_gauge:
  name: Boost Pressure
  pid: calc:boost_psi    # Calculated PID with ID 'boost_psi'
  unit: psi
  minValue: -5
  maxValue: 30
```

**Key Differences:**
- **Standard PIDs** use hex codes (e.g., `010C`, `221160`)
- **Calculated PIDs** use `calc:` prefix followed by the calculated PID ID
- **No formula needed** - The formula is defined separately in the calculated PID system
- **Same configuration** - All other gauge settings work identically

**Benefits:**
- Create custom metrics not available as standard PIDs
- Perform unit conversions (kPa to PSI, °C to °F)
- Combine multiple sensors for derived calculations
- Build complex conditional expressions for smart gauges

### Stepper Section
```yaml
stepper:
  type: X27
  stepsPerRevolution: 945   # X27: 315° usable * 3 logical steps/° = 945
  maxAngle: 315
  stepDelay: 2000           # microseconds between steps
  controlMethod: direct
  speed: 60
  microstepping: 4
```

Tune `stepDelay` & `microstepping` for smoothness vs speed. `stepsPerRevolution` is a logical mapping constant (not hardware microstepping) used to convert normalized values to coil step pulses.

### Illumination Section
```yaml
illumination:
  enabled: true
  illuminatorPin: A0
  rgbPins:
    red: 44
    green: 45
    blue: 46
  defaultColor:
    red: 255
    green: 255
    blue: 255
  notes:
    - Illumination brightness controlled by ECU 12V signal
```
Use a proper voltage divider to feed A0 if tapping 12V lighting circuit.

### PID Database Overlay
```yaml
pidDatabase:
  enabled: true
  customPIDs: []
```
Future releases may allow inline custom PID objects here (merged atop `pids.yaml`).

### UI & Theme
```yaml
ui:
  theme: dark
  gaugeStyle: automotive
  showValues: true
  showUnits: true
  colorScheme:
    background: "#1a1a1a"
    primary: "#00ff41"
    secondary: "#ff6b00"
    danger: "#ff0000"
```
Adjust colors to match cluster lighting or brand accents.

### Validation Aids
- Ensure no duplicate pin usage across different gauges (GUI highlights conflicts)
- Keep PID units consistent with gauge labeling
- Avoid unrealistic `maxValue` ranges (prevents jittery small motions)
- Use integer stepsPerRevolution (>0)
- Provide minValue < maxValue

### Migration Notes
- Some older configs used `rgb:` root key – migrate to `illumination.rgbPins`.
- Dashboard theme keys moving under `ui` (backwards shims may exist temporarily).

### Roadmap Additions (Planned Keys)
- `gauges.<id>.zeroOffset`
- `logging` section for sampling intervals
- `expansion` mapping for I2C expanders

Track changes in `RELEASES.md` and keep `version` accurate for clarity.
