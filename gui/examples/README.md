# Goblin Gauge Examples

This directory contains example configurations for different setups and vehicles.

## Configuration Files

### config-alternative.yaml
Ford Mustang configuration with alternative pin layout:
- Uses different X27 pin assignments (pins 32-43)
- Demonstrates Ford protocol setup
- Alternative OBD pins (A0/A1) for different wiring needs
- Shows speedometer, tachometer, and coolant temperature gauges
- Custom RGB illumination settings with orange default color

### config-honda-civic.yaml
Honda Civic configuration example:
- Shows Honda protocol configuration
- Uses metric units (km/h for speed, °C for temperature)
- Demonstrates 4-gauge setup with oil pressure gauge
- Different pin assignments and faster update intervals
- Custom green/cyan RGB illumination

### config-minimal.yaml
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
- X27 motors use 940 steps per revolution (315° movement)
- Adjust stepDelay for smooth vs fast movement (1500-2000ms typical)
- Use direct control method for X27 motors
- Test self-calibration routine after pin changes
- Ensure adequate power supply for multiple motors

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