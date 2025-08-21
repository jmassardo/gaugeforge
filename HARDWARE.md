# Hardware Setup and Wiring Guide

## Components Required

### Main Controller
- **Arduino Nano** (recommended)
  - USB Mini-B cable for programming
  - Breadboard or PCB for connections

### OBD-II Interface
- **ELM327 OBD-II to UART adapter**
  - Bluetooth or wired version
  - 12V to 5V power regulation if needed

### Stepper Motors
- **3x Stepper Motors** (Adafruit 2424 or similar)
  - 200 steps per revolution
  - With encoder feedback (optional but recommended)
  - Driver boards (A4988 or similar)

### Additional Components
- **Jumper wires** (male-to-male, male-to-female)
- **Breadboard** or **PCB**
- **12V to 5V step-down converter**
- **Capacitors** for power filtering
- **Resistors** (pull-up/pull-down as needed)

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

#### Speedometer (Left Gauge)
- **Pin 4 (D4)**: Stepper Driver STEP
- **Pin 5 (D5)**: Stepper Driver DIR

#### Tachometer (Right Gauge)
- **Pin 6 (D6)**: Stepper Driver STEP
- **Pin 7 (D7)**: Stepper Driver DIR

#### Fuel Gauge (Center)
- **Pin 8 (D8)**: Stepper Driver STEP
- **Pin 9 (D9)**: Stepper Driver DIR

#### Power Connections
- **5V**: Connect to stepper driver VCC and ELM327 power
- **GND**: Common ground for all components
- **Vin**: 12V input from vehicle (through step-down converter)

## Stepper Motor Driver Wiring

Each stepper motor should be connected through a driver board (A4988 recommended):

### Speedometer (A4988 Driver #1)
```
Arduino → A4988 Driver → Stepper Motor
D4      → STEP          
D5      → DIR           
5V      → VDD           Coil A+ (Red)
GND     → GND           Coil A- (Blue)
12V     → VMOT          Coil B+ (Green)
                        Coil B- (Black)
```

### Tachometer (A4988 Driver #2)  
```
Arduino → A4988 Driver → Stepper Motor
D6      → STEP
D7      → DIR
5V      → VDD           Coil A+ (Red)
GND     → GND           Coil A- (Blue)
12V     → VMOT          Coil B+ (Green)
                        Coil B- (Black)
```

### Fuel Gauge (A4988 Driver #3)
```
Arduino → A4988 Driver → Stepper Motor  
D8      → STEP
D9      → DIR
5V      → VDD           Coil A+ (Red)
GND     → GND           Coil A- (Blue)
12V     → VMOT          Coil B+ (Green)
                        Coil B- (Black)
```

**Note**: Each A4988 driver requires its own VMOT power connection and should have appropriate current limiting set via the potentiometer.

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
- **Gauge Face**: 270° sweep recommended
- **Pointer Assembly**: Lightweight for accurate stepper control
- **Mounting**: Secure stepper motors to prevent movement
- **Calibration**: Use self-test routine to establish zero position

### Visual Layout
```
+------------------+
|  [TACH]  [SPEED] |
|     |      |     |
|   6000    150    |
|     0      0     |
|                  |
|     [FUEL]       |
|       |          |
|       F          |
|       E          |
+------------------+
```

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