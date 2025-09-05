# Hardware Setup and Wiring Guide - X27 Stepper Motor Support

## Components Required

### Main Controller Options

#### Option 1: Arduino Mega 2560 (Recommended for 12 Gauges)
- **54 digital pins** - easily supports 12 X27 gauges (48 pins needed)
- USB cable for programming
- Compatible with all existing Arduino libraries
- **Best choice for 12 gauge support without complexity**

#### Option 2: Arduino Nano (Limited to ~4 Gauges Direct)
- **18 usable I/O pins** (D2/D3 used for OBD)
- Supports up to 4 X27 gauges directly (16 pins needed)
- Requires I2C expansion for more gauges
- **Good for smaller gauge clusters**

#### Option 3: Arduino Nano + I2C Expansion (12 Gauges Possible)
- Arduino Nano + 3× MCP23017 I2C GPIO expanders
- Each MCP23017 adds 16 pins via I2C
- More complex wiring and code
- Cost: ~$15 extra for expansion chips

### OBD-II Interface
- **ELM327 OBD-II to UART adapter**
  - Bluetooth or wired version
  - 5V compatible version preferred

### X27 Stepper Motors
- **X27 Gauge Cluster Stepper Motors**
  - Logical 945 steps per configured revolution (315° * 3 steps/° mapping)
  - 315° rotation range (usable sweep)
  - 5V operation
  - Low current draw (~50–100mA per coil)
  - 4‑wire bipolar configuration
  - **NO EXTERNAL DRIVERS NEEDED** (direct coil drive in current design)

### Additional Components
- **Jumper wires** (male-to-male, male-to-female)
- **Breadboard** or **PCB**
- **5V power supply** (sufficient current for multiple motors)
- **Capacitors** for power filtering (100µF, 10µF recommended)

## X27 Motor Specifications

### Electrical Characteristics
- **Operating Voltage**: 5V DC
- **Current per Coil**: 50-100mA
- **Resistance per Coil**: 50-100Ω
- **Logical Steps per Revolution**: 945 (software mapping granularity)
- **Maximum Rotation**: 315°
- **Effective Step Angle**: ~0.333° logical (firmware mapping)

### Mechanical Characteristics
- **Torque**: Low (suitable for gauge needles)
- **Speed**: Variable (controlled by step delay)
- **Backlash**: Minimal
- **Needle attachment**: Standard gauge cluster needle mount

## Wiring Connections

### Arduino Nano Pinout

```
                    +-----+
           +--------| USB |--------+
           |        +-----+        |
           | [ ]D13/SCK        MISO/D12[ ] |
           | [ ]3.3V           MOSI/D11[ ]~|
           | [ ]V.ref     ___    SS/D10[ ]~|
           | [ ]A0       / N \       D9[ ]~|
           | [ ]A1      /  A  \      D8[ ] |
           | [ ]A2      \  N  /      D7[ ] |
           | [ ]A3       \___/       D6[ ]~|
           | [ ]A4/SDA               D5[ ]~|
           | [ ]A5/SCL               D4[ ] |
           | [ ]A6              INT1/D3[ ]~|
           | [ ]A7              INT0/D2[ ] |
           | [ ]5V                  GND[ ] |
           | [ ]RST                 RST[ ] |
           | [ ]GND   5V MOSI GND   TX1[ ] |
           | [ ]Vin   [ ] [ ] [ ]   RX1[ ] |
           |          [ ] [ ] [ ]          |
           |          MISO SCK RST         |
           |                              |
           +------------------------------+
```

### Pin Assignments for X27 Motors

#### Arduino Mega 2560 (Recommended Layout)

**OBD-II Communication:**
- **Pin 2 (D2)**: OBD RX (connect to ELM327 TX)
- **Pin 3 (D3)**: OBD TX (connect to ELM327 RX)

**Gauge 0 - Speedometer:**
- **Pin 4**: Coil A1 (X27 wire 1)
- **Pin 5**: Coil A2 (X27 wire 2) 
- **Pin 6**: Coil B1 (X27 wire 3)
- **Pin 7**: Coil B2 (X27 wire 4)

**Gauge 1 - Tachometer:**
- **Pin 8**: Coil A1
- **Pin 9**: Coil A2
- **Pin 10**: Coil B1
- **Pin 11**: Coil B2

**Gauge 2 - Fuel Level:**
- **Pin 12**: Coil A1
- **Pin 13**: Coil A2
- **Pin 22**: Coil B1
- **Pin 23**: Coil B2

**Gauge 3 - Coolant Temperature:**
- **Pin 24**: Coil A1
- **Pin 25**: Coil A2
- **Pin 26**: Coil B1
- **Pin 27**: Coil B2

**Additional Gauges 4-11:**
- Continue pattern using pins 28-53
- Each gauge requires 4 consecutive pins
- Total pins needed for 12 gauges: 48 pins

#### Arduino Nano (Limited Layout - Max 4 Gauges)

**OBD-II Communication:**
- **Pin 2 (D2)**: OBD RX 
- **Pin 3 (D3)**: OBD TX

**Gauge 0 - Speedometer:**
- **Pin 4**: Coil A1
- **Pin 5**: Coil A2
- **Pin 6**: Coil B1
- **Pin 7**: Coil B2

**Gauge 1 - Tachometer:**
- **Pin 8**: Coil A1
- **Pin 9**: Coil A2
- **Pin 10**: Coil B1
- **Pin 11**: Coil B2

**Gauge 2 - Fuel (uses analog pins as digital):**
- **Pin A0 (14)**: Coil A1
- **Pin A1 (15)**: Coil A2
- **Pin A2 (16)**: Coil B1
- **Pin A3 (17)**: Coil B2

**Gauge 3 (optional - uses I2C pins):**
- **Pin A6**: Coil A1 (analog input only pin)
- **Pin A7**: Coil A2 (analog input only pin)
- **Pin 12**: Coil B1
- **Pin 13**: Coil B2

**Note**: For more than 4 gauges on Nano, use I2C expansion
- **Pin 6 (D6)**: Stepper Driver STEP
- **Pin 7 (D7)**: Stepper Driver DIR

#### Fuel Gauge (Center)
- **Pin 8 (D8)**: Stepper Driver STEP
- **Pin 9 (D9)**: Stepper Driver DIR

#### Power Connections
- **5V**: Connect to stepper driver VCC and ELM327 power
- **GND**: Common ground for all components
- **Vin**: 12V input from vehicle (through step-down converter)

## X27 Stepper Motor Direct Wiring

X27 motors connect directly to Arduino pins - **NO EXTERNAL DRIVERS NEEDED**

### X27 Motor Wire Identification

X27 motors typically have 4 wires for bipolar control:
- **Wire 1**: Coil A1 (often Red or Brown)
- **Wire 2**: Coil A2 (often White or Yellow)  
- **Wire 3**: Coil B1 (often Black or Blue)
- **Wire 4**: Coil B2 (often Green or Orange)

**Important**: Wire colors may vary by manufacturer. Test with multimeter:
- Coils A and B should each measure 50-100Ω resistance
- No continuity between different coils

### Speedometer (Gauge 0) - Direct Connection
```
Arduino Mega → X27 Motor
Pin 4       → Coil A1 (Wire 1)
Pin 5       → Coil A2 (Wire 2)
Pin 6       → Coil B1 (Wire 3)
Pin 7       → Coil B2 (Wire 4)
GND         → Motor Case/Shield (if present)
```

### Tachometer (Gauge 1) - Direct Connection  
```
Arduino Mega → X27 Motor
Pin 8       → Coil A1 (Wire 1)
Pin 9       → Coil A2 (Wire 2)
Pin 10      → Coil B1 (Wire 3)
Pin 11      → Coil B2 (Wire 4)
GND         → Motor Case/Shield (if present)
```

### Fuel Gauge (Gauge 2) - Direct Connection
```
Arduino Mega → X27 Motor  
Pin 12      → Coil A1 (Wire 1)
Pin 13      → Coil A2 (Wire 2)
Pin 22      → Coil B1 (Wire 3)
Pin 23      → Coil B2 (Wire 4)
GND         → Motor Case/Shield (if present)
```

### Additional Gauges (3-11)
Continue the same pattern using consecutive pins:
- Gauge 3: Pins 24-27
- Gauge 4: Pins 28-31
- Gauge 5: Pins 32-35
- Gauge 6: Pins 36-39
- Gauge 7: Pins 40-43
- Gauge 8: Pins 44-47
- Gauge 9: Pins 48-51
- Gauge 10: Pins 52, 53, A8, A9
- Gauge 11: Pins A10-A13

### Power Requirements
- **X27 Current**: ~50–100mA per coil (~200mA per motor peak)
- **Aggregate Load**: Use an external regulated 5V rail for >6 active gauges to avoid stressing onboard regulator
- **Arduino Pin Limits**: Avoid sustained simultaneous high current across many pins; future shield/driver board recommended
- **External 5V Supply**: Strongly recommended for 8+ motors (maintain common ground)

### Connection Notes
- **No current limiting resistors needed** - X27 motors have built-in resistance
- **No driver chips required** - Direct connection to Arduino pins
- **Protection diodes optional** - X27 motors have low inductance
- **Power supply filtering recommended** - 100µF + 10µF capacitors

## Vehicle Integration

### OBD-II Port Location
- **Chevrolet Cobalt (2006-2010)**: Located under dashboard, left of steering column
- Standard 16-pin OBD-II connector

### OBD-II Pinout
```
Pin 4:  Chassis Ground
Pin 5:  Signal Ground  
Pin 6:  CAN High (J2534)
Pin 14: CAN Low (J2534)
Pin 16: Battery Power (12V)
```

### Power Supply
- **Vehicle 12V** → Step-down converter → **5V for Arduino**
- Add fusing and filtering for clean power supply
- Consider using automotive-grade components for reliability

## Gauge Integration

### Mechanical Considerations
- **Gauge Face**: 315° sweep (X27 motor capability)
- **Pointer Assembly**: Lightweight for accurate stepper control
- **Mounting**: Secure X27 motors to prevent movement
- **Calibration**: Use self-test routine to establish zero position
- **Needle attachment**: Standard automotive gauge cluster mount

### X27 Motor Advantages
- **Direct Drive**: No external drivers needed
- **Low Power**: ~50–100mA per coil
- **Smooth Operation**: Logical 945‑step resolution across 315° sweep
- **Automotive Grade**: Designed for gauge cluster environments
- **Compact Size**: Fits standard gauge cluster layouts

### Visual Layout (12 Gauge Example)
```
+----------------------------------+
|  [TACH]  [SPEED]  [COOLANT] [OIL]|
|     |      |        |       |   |
|   6000    150      220     150   |
|     0      0        0       0    |
|                                  |
| [FUEL] [INTAKE] [MAP] [THROTTLE] |
|    |      |      |       |      |
|    F     150    250     100      |
|    E      0      0       0       |
|                                  |
| [LOAD] [EGR]  [ACCEL] [VOLTAGE]  |
|    |     |       |       |      |
|   100   100     100     15       |
|    0     0       0       0       |
+----------------------------------+
```

### Standard Gauge Assignments
1. **Speedometer** (0-150 MPH) - Essential
2. **Tachometer** (0-6000 RPM) - Essential  
3. **Fuel Level** (E-F) - Essential
4. **Coolant Temperature** (-40-215°C) - Important
5. **Intake Air Temperature** (-40-215°C) - Performance
6. **Manifold Absolute Pressure** (0-255 kPa) - Performance
7. **Throttle Position** (0-100%) - Performance
8. **Engine Load** (0-100%) - Performance
9. **EGR Command** (0-100%) - Emissions
10. **Accelerator Position** (0-100%) - Performance
11. **Engine Oil Temperature** (-40-210°C) - Important
12. **Battery Voltage** (0-16V) - System monitoring

## Testing and Calibration

1. **Power On Test**: Verify all connections and power supply
2. **Self Test**: Run gauge sweep routine
3. **OBD Connection Test**: Verify communication with vehicle
4. **PID Reading Test**: Confirm data reception
5. **Gauge Movement Test**: Verify accurate pointer positioning
6. **Calibration**: Adjust min/max positions as needed

## Troubleshooting

### Common Issues
- **No OBD Communication**: Check wiring, baud rate, vehicle compatibility
- **Stepper Not Moving**: Verify power, wiring, and driver configuration
- **Inaccurate Readings**: Check PID formulas and calibration
- **Erratic Movement**: Add power filtering, check for loose connections

### Debug Commands
- Send `STATUS` via serial monitor to check system status
- Send `TEST` to perform gauge self-test
- Monitor serial output for OBD communication errors