# Goblin Gauge Examples

This directory contains example configurations for different setups and vehicles.

## Configuration Files

### config-alternative.yaml
Alternative pin layout with temperature gauge instead of fuel gauge:
- Uses different STEP/DIR pin assignments (D2-D7)
- Shows temperature gauge configuration for coolant monitoring
- Alternative OBD pins (A0/A1) for different wiring needs
- Demonstrates 2-pin stepper driver approach

## Usage

1. Copy desired example configuration to main directory
2. Rename to `config.yaml`
3. Modify as needed for your specific setup
4. Test with Arduino serial monitor using `TEST` and `STATUS` commands

## Customization Tips

### Pin Assignments
- Ensure no pin conflicts between X27 motor connections
- Use 4-pin assignments for X27 stepper motors (A1, A2, B1, B2)
- Keep OBD communication pins separate from stepper control
- Use analog pins for OBD if digital pins are limited

### Gauge Ranges
- Adjust minValue/maxValue based on your vehicle's specifications
- Consider gauge face markings when setting ranges
- Test actual PID values before setting final ranges
- Account for unit conversions (km/h to mph, °C to °F)

### X27 Motor Settings
- Match microstepping settings to your X27 motor requirements
- Adjust speed and acceleration for smooth movement
- Consider power supply capacity when setting parameters
- Test self-calibration routine after changes

### Update Rates
- Faster updates (100ms) for speed and RPM
- Slower updates (500ms+) for temperature and fuel
- Balance smoothness vs system load and OBD bandwidth

## Vehicle-Specific Notes

### GM Vehicles (2006-2015)
- Most PIDs should work across model years
- Verify with `0100` supported PIDs command first
- Some newer models may have additional PIDs available
- Cobalt-specific configurations tested and validated

### Ford Vehicles
- Different PID formulas may be needed
- Check vehicle-specific documentation for PID support
- May require protocol adjustments in OBD initialization
- Test individual PIDs before full deployment

### Import Vehicles
- Limited OBD-II standardization before 2008
- May need custom PID definitions not in standard database
- Test thoroughly before deployment in vehicle
- Consider vehicle-specific diagnostic tools for validation