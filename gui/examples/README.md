# GaugeForge GUI Examples

This directory contains example configurations for different setups and vehicles.

## Configuration Files

### config-ford-mustang.yaml
Ford Mustang configuration (alternative pin layout):
- Uses different X27 pin assignments (pins 32–43)
- Demonstrates Ford protocol setup with alt OBD pins (A0/A1)
- Speedometer, tachometer, coolant temperature examples
- Orange accent illumination

### config-honda-civic.yaml
Honda Civic configuration example:
- Shows Honda protocol configuration
- Uses metric units (km/h for speed, °C for temperature)
- Demonstrates 4-gauge setup with oil pressure gauge
- Different pin assignments and faster update intervals
- Custom green/cyan RGB illumination

### config-minimal.yaml
### config-ford-f150.yaml
Ford F-150 core gauge setup:
- 0–120 mph speed, 0–6500 rpm tach
- Standard coolant temp & fuel level
- Blue accent illumination matching Ford themes

---

## Manufacturer Matrix

| Manufacturer | Example File(s) | Notes |
| ------------ | --------------- | ----- |
| GM | `config-default.yaml` | Chevrolet Cobalt baseline (speed, tach, etc.) |
| Ford | `config-ford-f150.yaml`, `config-ford-mustang.yaml` | Truck + performance layout variants |
| Stellantis (Dodge) | `config-dodge-challenger.yaml` | Challenger core gauges |
| Stellantis (Jeep) | `config-jeep-wrangler.yaml` | Wrangler offroad oriented setup |
| Toyota | `config-toyota-camry.yaml` | Metric km/h focus |
| Nissan | `config-nissan-altima.yaml` | Balanced SAE ranges |
| Honda | `config-honda-civic.yaml` | Metric + oil pressure example |
| Generic | `config-minimal.yaml` | Nano-friendly minimal 2-gauge |

Add future manufacturers by creating `config-<make>-<model>.yaml` and updating this table.

### config-dodge-challenger.yaml
Dodge Challenger (Stellantis) core gauges:
- MPH speedometer, 7k RPM tach, coolant temp, fuel level
- Distinct orange accent illumination
- Sequential pin mapping starting at 34

### config-jeep-wrangler.yaml
Jeep Wrangler offroad-oriented core gauges:
- Lower max speed, moderate tach range, full fuel & coolant
- Neutral warm backlight color
- Example of different OBD pin pair (4/5)

### config-toyota-camry.yaml
Toyota Camry metric-oriented configuration:
- km/h speedometer, °C temperature, 220 km/h range
- Cool blue/green illumination palette

### config-nissan-altima.yaml
Nissan Altima sample layout:
- Balanced gauge ranges, standard SAE PIDs only
- White illumination default (easy to recolor)

### config-tesla-model3.yaml
Tesla Model 3 demonstration (generic Mode 01 PIDs only):
- Uses only widely available standard PIDs (speed, coolant proxy, throttle %, SOC proxy)
- Notes clarify limitations of proprietary EV telemetry

Minimal configuration for basic 2-gauge setup:
- Arduino Nano compatible (limited pins)
- Basic speedometer and tachometer only
- Generic OBD-II vehicle setup
- Illumination disabled for simplicity
- Good starting point for beginners

## Usage

1. Copy desired example configuration to main directory
2. Rename to `config.yaml`
3. Modify pin assignments and vehicle details as needed for your specific setup
4. Test with Arduino serial monitor using `TEST` and `STATUS` commands

## Customization Tips

### Pin Assignments
- Ensure no pin conflicts between X27 motor connections
- Use 4-pin assignments for X27 stepper motors (a1, a2, b1, b2)
- Keep OBD communication pins separate from stepper control
- Use analog pins for OBD if digital pins are limited
- Plan pin layout based on your Arduino board capabilities

### Gauge Ranges
- Adjust minValue/maxValue based on your vehicle's specifications
- Consider gauge face markings when setting ranges
- Test actual PID values before setting final ranges
- Account for unit conversions (km/h to mph, °C to °F)
- Verify PID support with your specific vehicle model

### X27 Motor Settings
- Logical config uses `stepsPerRevolution: 945` (315° * 3 steps/° mapping)
- Adjust `stepDelay` (microseconds) for smooth vs fast movement (start ~2000 and tune)
- Use direct control method for X27 motors (no external driver)
- Test self‑test sweep after pin changes to confirm direction
- Provide adequate 5V supply for multiple motors (external regulator for >6)

### Update Rates
- Faster updates (100-150ms) for speed and RPM
- Slower updates (200ms+) for temperature and fuel
- Balance smoothness vs system load and OBD bandwidth
- Consider vehicle's OBD response time limits

## Vehicle-Specific Notes

### GM Vehicles (Chevrolet, GMC, Cadillac, etc.)
- Most PIDs should work across 2006-2015 model years
- Verify with `0100` supported PIDs command first
- Some newer models may have additional PIDs available
- Cobalt-specific configurations tested and validated
- Use GM protocol setting in vehicle configuration

### Ford Vehicles
- Different PID formulas may be needed for some parameters
- Check vehicle-specific documentation for PID support
- May require Ford protocol adjustments in OBD initialization
- Test individual PIDs before full deployment
- F-150 and Mustang configurations generally work well

### Honda/Acura Vehicles
- Generally good OBD-II compliance after 2006
- May use different scaling factors for some PIDs
- Test oil pressure and other manufacturer-specific PIDs
- Honda protocol setting recommended for best compatibility
- Civic and Accord configurations widely tested

### Import/European Vehicles
- Limited OBD-II standardization before 2008
- May need custom PID definitions not in standard database
- Test thoroughly before deployment in vehicle
- Consider vehicle-specific diagnostic tools for validation
- Some vehicles may require protocol adjustments