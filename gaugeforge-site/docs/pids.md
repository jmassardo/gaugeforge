---
layout: docs
title: PIDs
permalink: /docs/pids/
---

GaugeForge supports two types of PIDs: **Standard OBD-II PIDs** from the database (`pids.yaml`) and **Calculated/Virtual PIDs** created through mathematical formulas. The GUI loads the PID database at startup; when modified externally you may need to reload (restart GUI in current version).

## Standard OBD-II PIDs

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

---

## Calculated/Virtual PIDs

**New in GaugeForge v1.1**, calculated PIDs allow you to create custom derived values using mathematical formulas that combine existing OBD-II data. These virtual PIDs appear alongside standard PIDs in all gauge configuration dropdowns.

### Creating Calculated PIDs

#### Using the Formula Builder
1. Open **Tools → Formula Builder** from the main menu
2. **Name your PID** - Choose a descriptive name (e.g., "Boost PSI", "Power Estimate")
3. **Add description** - Brief explanation of what the PID calculates
4. **Select unit** - Choose from dropdown or enter custom unit
5. **Build your formula** - Use the interactive formula builder with:
   - **PID Variables** - Drag and drop available PIDs (e.g., `RPM`, `VSS`, `MAP`)
   - **Mathematical Operators** - `+`, `-`, `*`, `/`, `(`, `)`
   - **Advanced Functions** - `min()`, `max()`, `abs()`, conditional expressions
6. **Test your formula** - Real-time validation shows syntax errors and results
7. **Save** - Formula is immediately available in gauge configuration

#### Formula Examples

**Boost Pressure (PSI):**
```javascript
(MAP - 101.325) * 0.145038
```
*Converts MAP sensor reading from kPa to PSI gauge pressure*

**Estimated Power (HP):**
```javascript
(TORQUE * RPM * 5252) / 63025
```
*Calculates horsepower from torque and RPM*

**Fuel Economy (MPG):**
```javascript
VSS > 0 ? (MAF * 0.0805) / VSS : 0
```
*Estimates fuel economy using conditional logic to avoid division by zero*

**Temperature Delta:**
```javascript
ECT - IAT
```
*Difference between engine coolant and intake air temperatures*

### Supported Operations

| Operation | Symbol | Example | Description |
|-----------|--------|---------|-------------|
| Addition | `+` | `RPM + 1000` | Add values |
| Subtraction | `-` | `ECT - IAT` | Subtract values |
| Multiplication | `*` | `MAP * 0.145` | Multiply values |
| Division | `/` | `RPM / 1000` | Divide values |
| Parentheses | `()` | `(A + B) * C` | Group operations |
| Minimum | `min()` | `min(ECT, IAT)` | Return smaller value |
| Maximum | `max()` | `max(VSS, 0)` | Return larger value |
| Absolute | `abs()` | `abs(STFT1)` | Absolute value |
| Conditional | `?:` | `VSS > 0 ? 1 : 0` | If-then-else logic |

### Real-Time Evaluation
Calculated PIDs are evaluated in real-time using live OBD data:
- **Live Data Monitor** - View calculated values alongside raw OBD data
- **Gauge Integration** - Use calculated PIDs to drive physical gauges
- **Data Logging** - Calculated values are included in CSV exports
- **Performance** - Formulas are optimized for real-time evaluation

### Best Practices
- **Use descriptive names** - Make it clear what the calculation represents
- **Handle edge cases** - Use conditional logic to avoid division by zero
- **Test thoroughly** - Use the Formula Builder's test feature before deploying
- **Document complex formulas** - Use clear descriptions for maintenance
- **Consider units** - Ensure formula output matches the expected unit

### Limitations
- **PID Dependencies** - Calculated PIDs require their source PIDs to be available
- **Real-time only** - Calculations happen in the GUI, not stored in firmware
- **Accuracy** - Results depend on the accuracy of source PID data

### Future Calculated PID Features
- **Persistence** - Save calculated PIDs with configuration files
- **Sharing** - Export/import calculated PID libraries
- **Advanced functions** - Trigonometric, logarithmic operations
- **Historical calculations** - Moving averages, rate of change
- **Firmware offload** - Move calculations to Arduino for standalone operation
