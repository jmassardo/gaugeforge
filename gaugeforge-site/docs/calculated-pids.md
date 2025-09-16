---
layout: docs
title: Calculated PIDs
permalink: /docs/calculated-pids/
---

**Calculated PIDs** (also called Virtual PIDs) are a powerful new feature in GaugeForge v1.1 that allows you to create custom derived values using mathematical formulas that combine existing OBD-II data. These virtual PIDs appear alongside standard OBD-II PIDs in all gauge configuration interfaces.

> 🧮 **Access calculated PIDs** via Tools → Formula Builder in the main GUI, or Tools → Live Data Monitor to see them in action.

## Overview

Calculated PIDs solve a common limitation: **what if the metric you want to display isn't available as a standard OBD-II PID?** With calculated PIDs, you can:

- Convert units (kPa to PSI, °C to °F)
- Combine multiple sensors for derived calculations
- Create custom performance metrics
- Build complex conditional expressions
- Perform mathematical operations on live data

### Key Benefits

| Benefit | Description |
|---------|-------------|
| **No coding required** | Visual formula builder with drag-and-drop interface |
| **Real-time evaluation** | Formulas execute in real-time using live OBD data |
| **Seamless integration** | Calculated PIDs appear in all PID selection dropdowns |
| **Live testing** | Test formulas with real data before deploying |
| **Full gauge support** | Use calculated PIDs to drive physical gauge movements |

---

## Creating Calculated PIDs

### Using the Formula Builder

1. **Open Formula Builder**: Tools → Formula Builder
2. **Basic Information**:
   - **Name**: Descriptive name (e.g., "Boost Pressure PSI")
   - **Description**: What the calculation represents
   - **Unit**: Output unit (psi, hp, mpg, etc.)
3. **Build Formula**: Use the interactive formula builder
4. **Test Formula**: Real-time validation and testing
5. **Save**: Calculated PID becomes available immediately

### Formula Builder Interface

The Formula Builder provides several tools for creating expressions:

#### Available PIDs Panel
- **Drag and drop** any available OBD PID into your formula
- **Live values** shown for currently connected vehicles
- **Categorized by type** (Engine, Fuel, Sensors, etc.)

#### Mathematical Operations
- **Basic operators**: `+`, `-`, `*`, `/`, `(`, `)`
- **Advanced functions**: `min()`, `max()`, `abs()`, `pow()`
- **Conditional logic**: `condition ? true_value : false_value`

#### Real-Time Testing
- **Syntax validation** with error highlighting
- **Live evaluation** using current OBD data
- **Result preview** shows calculated values in real-time

---

## Formula Examples

### Basic Unit Conversions

**Boost Pressure (kPa to PSI):**
```javascript
(MAP - 101.325) * 0.145038
```
*Converts manifold absolute pressure to gauge pressure in PSI*

**Temperature (°C to °F):**
```javascript
ECT * 9/5 + 32
```
*Converts engine coolant temperature from Celsius to Fahrenheit*

### Performance Calculations

**Estimated Horsepower:**
```javascript
(TORQUE * RPM * 5252) / 63025
```
*Calculates horsepower from torque and RPM values*

**Fuel Economy (Instant MPG):**
```javascript
VSS > 0 ? (VSS * 7.718) / MAF : 0
```
*Estimates fuel economy with division-by-zero protection*

### Advanced Calculations

**Volumetric Efficiency:**
```javascript
(MAF * 8.314 * (IAT + 273)) / (MAP * ENGINE_DISPLACEMENT * RPM * 0.5)
```
*Calculates volumetric efficiency percentage*

**Delta Temperature:**
```javascript
ECT - IAT
```
*Temperature difference between coolant and intake air*

**Load-Based Timing:**
```javascript
LOAD > 80 ? TIMING_ADV - 2 : TIMING_ADV
```
*Conditional timing adjustment based on engine load*

---

## Supported Operations

### Basic Arithmetic

| Operation | Symbol | Example | Description |
|-----------|--------|---------|-------------|
| Addition | `+` | `A + B` | Add two values |
| Subtraction | `-` | `A - B` | Subtract B from A |
| Multiplication | `*` | `A * B` | Multiply two values |
| Division | `/` | `A / B` | Divide A by B |
| Parentheses | `()` | `(A + B) * C` | Group operations |

### Advanced Functions

| Function | Syntax | Example | Description |
|----------|--------|---------|-------------|
| Minimum | `min(a, b)` | `min(ECT, IAT)` | Return smaller value |
| Maximum | `max(a, b)` | `max(VSS, 0)` | Return larger value |
| Absolute Value | `abs(a)` | `abs(STFT1)` | Absolute value |
| Power | `pow(a, b)` | `pow(VSS, 2)` | A raised to power B |

### Conditional Logic

| Operator | Syntax | Example | Description |
|----------|--------|---------|-------------|
| Greater Than | `>` | `VSS > 50` | True if VSS greater than 50 |
| Less Than | `<` | `ECT < 90` | True if ECT less than 90 |
| Greater Equal | `>=` | `LOAD >= 80` | True if LOAD 80 or higher |
| Less Equal | `<=` | `RPM <= 6000` | True if RPM 6000 or lower |
| Equal | `==` | `GEAR == 3` | True if GEAR equals 3 |
| Not Equal | `!=` | `VSS != 0` | True if VSS not zero |
| Conditional | `? :` | `VSS > 0 ? 1 : 0` | If-then-else logic |

---

## Live Data Integration

### Real-Time Evaluation
Calculated PIDs are evaluated continuously using live OBD-II data:
- **1-second intervals** by default (configurable)
- **Automatic updates** when source PID values change  
- **Error handling** for missing or invalid source data
- **Performance optimized** for real-time operation

### Live Data Monitor
Use Tools → Live Data Monitor to see calculated PIDs in action:
- **Side-by-side display** of OBD and calculated values
- **Real-time updates** show formulas executing
- **Error indicators** highlight calculation problems
- **Performance metrics** show evaluation timing

### Data Logging
Calculated PIDs are fully integrated with data logging:
- **CSV export** includes both OBD and calculated values
- **Timestamped data** for precise analysis
- **Min/max tracking** for calculated values
- **Session recording** captures complete dataset

---

## Gauge Configuration

### Using Calculated PIDs in Gauges

Calculated PIDs appear in all PID selection dropdowns with clear labeling:

```yaml
boost_gauge:
  name: Boost Pressure
  pid: calc:boost_psi    # Reference calculated PID
  unit: psi
  minValue: -5
  maxValue: 30
  gaugeType: single
  # ... pin configuration
```

### GUI Integration
- **Optgroup separation** - OBD PIDs and calculated PIDs shown in separate groups
- **Clear labeling** - `[OBD]` and `[Calculated]` prefixes for easy identification
- **Real-time updates** - Changes to calculated PIDs immediately reflect in dropdowns
- **Seamless experience** - No difference in gauge behavior between PID types

---

## Best Practices

### Formula Design
- **Use descriptive names** - Make it clear what each calculated PID represents
- **Handle edge cases** - Use conditional logic to avoid division by zero
- **Test thoroughly** - Use the Formula Builder's test feature before deploying
- **Keep it simple** - Complex formulas can be harder to debug and maintain
- **Document assumptions** - Note any vehicle-specific constants or limitations

### Performance Considerations
- **Minimize complexity** - Simpler formulas execute faster
- **Avoid nested conditions** - Deep conditional logic can slow evaluation
- **Consider update rates** - Frequently changing calculations may affect performance
- **Test with real data** - Verify formulas work across full range of driving conditions

### Error Handling
- **Check for zero division** - Use conditionals: `B != 0 ? A/B : 0`
- **Validate inputs** - Ensure source PIDs return reasonable values
- **Use fallbacks** - Provide default values for error conditions
- **Monitor in live data** - Watch for calculation errors during testing

### Maintenance
- **Keep formulas updated** - Review when adding new PIDs or changing configurations
- **Version control** - Document changes to calculated PID formulas
- **Share formulas** - Consider creating a library of useful calculations
- **Regular testing** - Periodically verify calculated PIDs with known good values

---

## Troubleshooting

### Common Issues

**Formula not appearing in gauge dropdown:**
- Check that the calculated PID was saved successfully
- Restart GUI if necessary to refresh PID lists
- Verify no syntax errors in formula

**Calculated values showing as zero or error:**
- Ensure all source PIDs are available and returning data
- Check for division by zero conditions
- Verify conditional logic is correct

**Poor performance or slow updates:**
- Simplify complex formulas
- Reduce nesting in conditional expressions
- Check for expensive operations like power functions

**Inconsistent results:**
- Verify source PID data quality
- Check for timing issues with rapidly changing values
- Consider averaging or filtering noisy inputs

### Getting Help

- **Use Live Data Monitor** - Real-time view of all PIDs and calculations
- **Formula Builder validation** - Shows syntax errors and warnings
- **Community examples** - Check documentation for proven formula patterns
- **Debug with simple formulas** - Start with basic calculations and build complexity

---

## Future Enhancements

### Planned Features
- **Persistence** - Save calculated PIDs with configuration files
- **Import/Export** - Share calculated PID libraries between configurations
- **Historical calculations** - Moving averages, rate of change calculations
- **Advanced functions** - Trigonometric, logarithmic operations
- **Firmware offload** - Move calculations to Arduino for standalone operation

### Community Contributions
We welcome community-contributed calculated PID formulas! Consider sharing useful formulas for:
- Vehicle-specific performance calculations
- Universal unit conversions
- Advanced diagnostic calculations
- Custom sensor integrations

---

Ready to create your first calculated PID? Open the Formula Builder from Tools → Formula Builder and start experimenting with custom metrics for your gauge cluster!