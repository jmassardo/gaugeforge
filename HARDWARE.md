# Hardware Setup and Wiring Guide - SG90 Servo Edition

## Components Required

### Main Controller
- **Arduino Nano** (recommended)
  - USB Mini-B cable for programming
  - Breadboard or PCB for connections

### OBD-II Interface
- **ELM327 OBD-II to UART adapter**
  - Bluetooth or wired version
  - 12V to 5V power regulation if needed

### Servo Motors
- **Up to 12x SG90 Micro Servos**
  - 180° rotation range
  - 4.8-6V operating voltage
  - Direct PWM control (no driver boards needed)
  - 9g weight, compact form factor

### Power Supply
- **5V 5A Switching Power Supply** (for servos)
  - Buck converter module (LM2596 or similar)
  - 12V vehicle power to 5V conversion
  - **CRITICAL**: Arduino 5V pin cannot power 12 servos

### Additional Components
- **Jumper wires** (male-to-male, male-to-female)
- **Breadboard** or **PCB**
- **1000μF capacitor** for power filtering
- **5A fuse** for 12V input protection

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

### Pin Assignments

#### OBD-II Communication
- **Pin 2 (D2)**: OBD RX (connect to ELM327 TX)
- **Pin 3 (D3)**: OBD TX (connect to ELM327 RX)

#### Servo Control Pins (12 Gauge Configuration)
- **Pin 4 (D4)**: Speedometer Servo (PWM)
- **Pin 5 (D5)**: Tachometer Servo (PWM)
- **Pin 6 (D6)**: Fuel Level Servo (PWM)
- **Pin 7 (D7)**: Coolant Temperature Servo (PWM)
- **Pin 8 (D8)**: Oil Pressure Servo (PWM)
- **Pin 9 (D9)**: Intake Air Temperature Servo (PWM)
- **Pin 10 (D10)**: Throttle Position Servo (PWM)
- **Pin 11 (D11)**: Battery Voltage Servo (PWM)
- **Pin 12 (D12)**: Boost Pressure Servo (PWM)
- **Pin 13 (D13)**: Exhaust Gas Temperature Servo (PWM)
- **Pin A0**: Oil Temperature Servo (PWM) - used as digital pin
- **Pin A1**: Transmission Temperature Servo (PWM) - used as digital pin

#### Power Connections
- **5V External**: Connect to servo power bus (5A supply required)
- **5V Arduino**: Connect to external 5V for common reference
- **GND**: Common ground for all components
- **Vin**: 12V input from vehicle (through step-down converter)

#### Available Pins for Expansion
- **Pins A2-A7**: Available for additional sensors or I²C devices

## Servo Motor Wiring

Each SG90 servo has 3 wires and connects directly to the Arduino:

### Standard Servo Wiring
```
Servo Wire Color → Connection
Red    (Power)   → 5V External Power Bus
Brown  (Ground)  → Common Ground
Orange (Signal)  → Arduino Digital Pin (see pin assignments above)
```

### Example: Primary Gauges (First 3 Servos)
```
Speedometer Servo:
  Red    → 5V Power Bus
  Brown  → GND
  Orange → Arduino Pin D4

Tachometer Servo:
  Red    → 5V Power Bus  
  Brown  → GND
  Orange → Arduino Pin D5

Fuel Level Servo:
  Red    → 5V Power Bus
  Brown  → GND
  Orange → Arduino Pin D6
```

**IMPORTANT**: All servo red wires connect to external 5V power supply, NOT Arduino 5V pin.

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

### Power Supply Design

**Critical Requirement**: External 5V power supply is mandatory for servo operation.

#### Recommended Circuit
```
Vehicle 12V → 5A Fuse → LM2596 Buck Converter → 5V Power Bus
                                              ↓
Arduino Nano ←─────────────────────────── 5V (Reference Only)
```

#### Component Specifications
- **Buck Converter**: LM2596 module rated for 5A minimum
- **Output Voltage**: 5.0V ±0.1V (adjust potentiometer)
- **Filtering**: 1000μF low-ESR capacitor on 5V output
- **Protection**: 5A automotive blade fuse on 12V input
- **Wire Gauge**: 18 AWG minimum for 5V power bus

#### Power Consumption Analysis
```
Component           | Current Draw
--------------------|-------------
Arduino Nano        | 50mA
OBD-II Interface    | 30mA
12 Servos (idle)    | 180mA (12 × 15mA)
12 Servos (active)  | 2400mA (12 × 200mA)
--------------------|-------------
Total Maximum       | 2660mA
Recommended Supply  | 5000mA (5A with margin)
```

## Gauge Integration

### Mechanical Considerations
- **Servo Range**: 180° (vs 270° for original stepper design)
- **Gear Reduction**: Use 1.5:1 mechanical gearing for 270° gauge faces
- **Pointer Assembly**: Lightweight for servo accuracy
- **Mounting**: Secure servos to prevent mechanical backlash
- **Calibration**: Use software trim for individual servo tolerances

### Visual Layout (12 Gauge Configuration)
```
+------------------------+
| [EGT]  [BOOST] [TACH] |
|   |      |       |    |
| 1200    15     6000   |
|   0      0       0    |
|                       |
| [OIL-T] [SPEED] [OIL-P]|
|   |       |       |   |
|  250    150     100   |
|   50      0       0   |
|                       |
| [COOL]  [FUEL]  [THR] |
|   |       |       |   |
|  220      F     100   |
|   40      E       0   |
|                       |
| [TRANS] [VOLTS] [IAT] |
|   |       |       |   |
|  200    16.0    120   |
|  100    10.0     20   |
+------------------------+
```

### Servo Mounting
- **Bracket Design**: Custom 3D printed or laser cut brackets
- **Shaft Coupling**: Direct drive or small gear reduction
- **Vibration Isolation**: Rubber washers to prevent gauge shake
- **Accessibility**: Easy servo replacement without gauge removal

## Testing and Calibration

1. **Power Supply Test**: Verify 5V output at 5A capacity
2. **Servo Test**: Test each servo individually with `CONFIG TEST <index>`
3. **OBD Connection Test**: Verify communication with vehicle
4. **PID Reading Test**: Confirm data reception for all configured PIDs
5. **Multi-Servo Test**: Run full self-test with all active servos
6. **Calibration**: Use `CONFIG` commands to enable/disable servos as needed

### Serial Commands for Testing
```
STATUS              - Show all servo positions and status
TEST               - Run full self-test on all active servos  
CONFIG LIST        - List all servo configurations
CONFIG ENABLE <n>  - Enable servo n (0-11)
CONFIG DISABLE <n> - Disable servo n (0-11)
CONFIG TEST <n>    - Test individual servo n
```

## Troubleshooting

### Common Issues
- **No Servo Movement**: Check 5V power supply and servo connections
- **Servo Jitter**: Add power supply filtering, check for loose connections
- **Inaccurate Position**: Use `CONFIG TEST` to verify individual servo operation
- **Power Supply Overload**: Ensure 5A capacity, check for shorted servos
- **OBD Communication**: Check wiring, baud rate, vehicle compatibility

### Debug Commands
- Send `STATUS` via serial monitor to check system status
- Send `TEST` to perform full gauge self-test
- Send `CONFIG LIST` to verify servo configurations
- Monitor serial output for OBD communication errors

### Performance Optimization  
- **Enable only needed servos**: Use `CONFIG DISABLE` for unused gauges
- **Power Management**: Consider servo sleep mode for inactive gauges
- **Update Rate Tuning**: Adjust PID update intervals based on gauge importance

### Servo vs Stepper Comparison
| Feature | SG90 Servo | Stepper + A4988 |
|---------|------------|-----------------|
| Pins per gauge | 1 | 2 |
| External drivers | None | Required |
| Position accuracy | ±1° | ±0.45° |
| Cost per gauge | $2 | $8 |
| Power (active) | 200mA | 400mA |
| Rotation range | 180° | 360° continuous |
| Noise level | Low | Medium |
| Complexity | Low | High |