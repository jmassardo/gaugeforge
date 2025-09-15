---
layout: docs
title: PIDs
permalink: /docs/pids/
---

GaugeForge uses a PID database (`pids.yaml`) to define how raw OBD‑II responses are converted into engineering values. The GUI loads this file at startup; when modified externally you may need to reload (restart GUI in current version).

### File Structure
```yaml
version: '1.1'
description: Multi-Manufacturer OBD-II PID Database
pids:
  010C:
    name: Engine RPM
    description: Engine speed in revolutions per minute
    manufacturer: Universal
    unit: rpm
    formula: ((A*256)+B)/4
    minValue: 0
    maxValue: 8000
    responseBytes: 2
    updateRate: fast
```

### Keys Explained

| Key | Meaning |
| --- | ------- |
| PID Code | Hex string (e.g. `010C` standard, `221160` enhanced) |
| name / description | Human readable metadata |
| manufacturer | Vehicle manufacturer or "Universal" for standard OBD-II PIDs |
| unit | Display unit (e.g. `rpm`, `kPa`, `°C`) |
| formula | Expression with bytes `A B C D` placeholders | 
| minValue / maxValue | Expected physical range used for scaling gauge sweep |
| responseBytes | Number of data bytes returned (before formula) |
| updateRate | Hint: `fast`, `medium`, `slow` (used for scheduling prioritization) |

### Formulas
Use uppercase byte symbols (A,B,C,D). Operators supported by typical Arduino eval logic (implementation detail) are + - * / parentheses. Examples:
- RPM: `((A*256)+B)/4`
- Throttle Position: `(A*100)/255`
- Boost (kPa): `((A*256)+B)/10`

### Standard vs Enhanced
- Standard PIDs: Mode 01 (start with `01`) – broadly supported across OBD‑II compliant vehicles. Use `manufacturer: Universal` for these.
- Enhanced / Manufacturer: Mode 22 (start with `22`) – require manufacturer specific documentation; examples for GM (LSJ Ecotec) included. Use appropriate manufacturer value (GM, Ford, Dodge, Honda, Nissan, Toyota, etc.).

### Supported Manufacturers
The PID database supports the following manufacturer values:
- **Universal** - Standard OBD-II PIDs that work across all manufacturers
- **GM** - General Motors (Chevrolet, GMC, Buick, Cadillac)
- **Ford** - Ford Motor Company (Ford, Lincoln, Mercury)
- **Dodge** - Stellantis (Dodge, Chrysler, Jeep, Ram)
- **Honda** - Honda Motor Company (Honda, Acura)
- **Nissan** - Nissan Motor Company (Nissan, Infiniti)
- **Toyota** - Toyota Motor Corporation (Toyota, Lexus, Scion)
- **Hyundai** - Hyundai Motor Group (Hyundai, Genesis)
- **BMW** - BMW Group (BMW, MINI)
- **Mercedes** - Mercedes-Benz Group
- **Audi** - Audi AG
- **Volkswagen** - Volkswagen Group
- **Mazda** - Mazda Motor Corporation
- **Subaru** - Subaru Corporation
- **Mitsubishi** - Mitsubishi Motors
- **Kia** - Kia Corporation

### Adding a Custom PID
1. Pick an unused hex code (per adapter / documentation) matching standard (`01xx`) or enhanced (`22xxxx`) formatting
2. Add entry under `pids:` with formula & metadata
3. Reference the PID code inside a gauge definition in `config.yaml`
4. Restart GUI (current build) or use future reload feature
5. Confirm validation panel shows no unknown PID warning

### Update Rate Guidance
- `fast`: High priority (e.g. RPM, Speed, Boost) – multiple polls per second
- `medium`: Regular (IAT, Coolant Temp)
- `slow`: Infrequent (Fuel Level, Battery Voltage)

### Safety & Validation
Ensure formulas cannot overflow expected ranges. Provide conservative `minValue`/`maxValue` so gauge motion remains meaningful. Out‑of‑range responses should be clamped (firmware responsibility).

### Future PID Features
- Derived virtual PIDs (math on existing values)
- Conditional formulas (temperature unit switching)
- Adaptive polling intervals
- Inline `pidDatabase.customPIDs` overlay (no separate file edit)
