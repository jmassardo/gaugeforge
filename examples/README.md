# Goblin Gauge Examples

This directory contains example configurations for different setups and vehicles.

## Configuration Files

### config-alternative.json
Alternative pin layout with temperature gauge instead of fuel gauge:
- Uses different pin assignments
- Shows temperature gauge configuration
- Alternative OBD pins for different wiring needs

## Usage

1. Copy desired example configuration to main directory
2. Rename to `config.json`
3. Modify as needed for your specific setup
4. Test with Arduino serial monitor

## Customization Tips

### Pin Assignments
- Ensure no pin conflicts between gauges
- Reserve digital pins for stepper control
- Use analog pins for additional inputs if needed

### Gauge Ranges
- Adjust minValue/maxValue based on your vehicle
- Consider gauge face markings when setting ranges
- Test actual PID values before setting final ranges

### Update Rates
- Faster updates (100ms) for speed and RPM
- Slower updates (500ms+) for temperature and fuel
- Balance smoothness vs system load

## Vehicle-Specific Notes

### GM Vehicles (2006-2015)
- Most PIDs should work across model years
- Verify with `0100` supported PIDs command
- Some newer models may have additional PIDs

### Ford Vehicles
- Different PID formulas may be needed
- Check vehicle-specific documentation
- May require protocol adjustments

### Import Vehicles
- Limited OBD-II standardization before 2008
- May need custom PID definitions
- Test thoroughly before deployment