/*
 * GaugeForge - Arduino-based gauge cluster for DF Goblin
 * 
 * This project interfaces with the vehicle's OBD-II port to read PIDs
 * and controls X27 stepper motors directly for gauge cluster displays.
 * 
 * Target Hardware: Arduino Mega 2560 (12 gauges)
 *                  Arduino Nano (limited support, 3 gauges max)
 * Target Vehicle: GM vehicles (Chevrolet Cobalt 2006-2010)
 * Motors: X27 automotive stepper motors (direct drive, no external drivers)
 * 
 * Features:
 * - OBD-II PID reading
 * - Configurable pin-to-PID associations
 * - X27 stepper motor gauge control with 315° arc display
 * - Support for up to 12 gauges
 * - YAML-based configuration system (JSON backward compatible)
 */

#include <SoftwareSerial.h>
#include <EEPROM.h>

// OBD-II Communication (Arduino Mega compatible)
#define OBD_RX_PIN 2
#define OBD_TX_PIN 3  // Using pin 3 for OBD TX (RGB will use different pins on Mega)
SoftwareSerial obdSerial(OBD_RX_PIN, OBD_TX_PIN);

// Illumination Control (Arduino Mega pins with more flexibility)
#define ILLUMINATOR_PIN A0    // Analog pin to read 12V illuminator signal from ECU
#define RGB_RED_PIN 44        // PWM pin for red LED (Mega pin)
#define RGB_GREEN_PIN 45      // PWM pin for green LED (Mega pin)
#define RGB_BLUE_PIN 46       // PWM pin for blue LED (Mega pin)

// Illumination Configuration
struct IlluminationConfig {
  uint8_t redValue;       // 0-255 RGB red component
  uint8_t greenValue;     // 0-255 RGB green component
  uint8_t blueValue;      // 0-255 RGB blue component
  uint8_t brightness;     // 0-255 current brightness level
  bool enabled;           // Whether illumination is enabled
};

IlluminationConfig illumination = {255, 255, 255, 0, true}; // Default: white, off, enabled

// X27 Stepper Motor Configuration
#define X27_STEPS_PER_REVOLUTION 940  // Standard for automotive X27 motors
#define X27_MAX_ANGLE 315             // Degrees of rotation for gauge display
#define X27_STEPS_PER_DEGREE (X27_STEPS_PER_REVOLUTION / 360.0)

// X27 Step sequence for bipolar control (optimized for direct drive)
const uint8_t X27_STEP_SEQUENCE[4][4] = {
  {1, 0, 0, 1},  // A1=1, A2=0, B1=0, B2=1
  {1, 0, 1, 0},  // A1=1, A2=0, B1=1, B2=0  
  {0, 1, 1, 0},  // A1=0, A2=1, B1=1, B2=0
  {0, 1, 0, 1}   // A1=0, A2=1, B1=0, B2=1
};

// Maximum number of gauges supported (Arduino Mega 2560 supports up to 12 gauges)
// Maximum number of gauges supported
#define MAX_GAUGES 12

// X27 Stepper motor configuration (direct 4-pin control) - Optimized for memory
struct X27StepperConfig {
  uint8_t pinA1, pinA2, pinB1, pinB2;  // 4 pins for bipolar control
  uint16_t currentPosition;
  uint16_t targetPosition;
  uint8_t stepIndex;
  unsigned long lastStepTime;  // Using unsigned long on Mega for precise timing
  bool moving;
  uint16_t stepDelay;  // Microseconds between steps
  bool enabled;        // Whether this gauge is active
};

// Configurable gauge array (supports up to MAX_GAUGES)
X27StepperConfig gauges[MAX_GAUGES];
uint8_t activeGauges = 7;  // Updated to match config.yaml (7 defined gauges)

// PID Definitions for GM vehicles (Chevrolet Cobalt)
struct PIDConfig {
  String command;         // Using String for easier manipulation on Mega
  String description;
  float minValue;
  float maxValue;
  int responseBytes;
  uint8_t associatedGaugeIndex;  // Index into gauges array
};

// Common GM PIDs (updated to match config.yaml)
PIDConfig pidConfigs[] = {
  {"010D", "Vehicle Speed", 0, 160, 1, 0},      // MPH -> Gauge 0 (Speedometer)
  {"010C", "Engine RPM", 0, 8000, 2, 1},       // RPM -> Gauge 1 (Tachometer) 
  {"0105", "Coolant Temp", -40, 120, 1, 2},    // °C -> Gauge 2 (Coolant)
  {"010B", "Intake MAP", 0, 255, 1, 3},        // kPa -> Gauge 3 (MAP)
  {"0111", "Throttle Position", 0, 100, 1, 4}, // % -> Gauge 4 (TPS)
  {"0110", "MAF Airflow", 0, 400, 2, 5},       // g/s -> Gauge 5 (MAF)
  {"012F", "Fuel Level", 0, 100, 1, 6},        // % -> Gauge 6 (Fuel)
  // Additional PIDs for expanded gauge support
  {"010F", "Intake Air Temp", -40, 419, 1, 7}, // °F -> Gauge 7 (Intake)
  {"0143", "Absolute Load", 0, 25700, 2, 8},   // % -> Gauge 8 (Load)
  {"0104", "Calculated Load", 0, 100, 1, 9},   // % -> Gauge 9 (Load %)
  {"012C", "EGR Command", 0, 100, 1, 10},      // % -> Gauge 10 (EGR)
  {"015C", "Engine Oil Temp", -40, 374, 1, 11} // °F -> Gauge 11 (Oil)
};

const int NUM_PIDS = sizeof(pidConfigs) / sizeof(pidConfigs[0]);

// Initialize default gauge pin assignments (Arduino Mega pin layout)
void initializeDefaultGauges() {
  // Gauge 0: Speedometer (updated to match config.yaml)
  gauges[0] = {8, 9, 10, 11, 0, 0, 0, 0, false, 2000, true};      // Pins 8-11
  // Gauge 1: Tachometer
  gauges[1] = {12, 13, 14, 15, 0, 0, 0, 0, false, 2000, true};    // Pins 12-15  
  // Gauge 2: Coolant Temperature
  gauges[2] = {16, 17, 18, 19, 0, 0, 0, 0, false, 2000, true};    // Pins 16-19
  // Gauge 3: MAP (Manifold Absolute Pressure)
  gauges[3] = {20, 21, 22, 23, 0, 0, 0, 0, false, 2000, true};    // Pins 20-23
  // Gauge 4: Throttle Position
  gauges[4] = {32, 33, 34, 35, 0, 0, 0, 0, false, 2000, true};    // Pins 32-35
  // Gauge 5: MAF Airflow
  gauges[5] = {36, 37, 38, 39, 0, 0, 0, 0, false, 2000, true};    // Pins 36-39
  // Gauge 6: Fuel Level
  gauges[6] = {44, 45, 46, 47, 0, 0, 0, 0, false, 2000, true};    // Pins 44-47
  
  // Initialize remaining gauges as disabled (can be enabled via config)
  for (uint8_t i = 7; i < MAX_GAUGES; i++) {
    gauges[i].enabled = false;
  }
  
  // Set active gauges to match config.yaml structure
  activeGauges = 7;  // Updated to match defined gauges in config
}

// X27 Motor Control Functions
void x27WriteStep(uint8_t gaugeIndex, uint8_t stepIndex) {
  if (gaugeIndex >= MAX_GAUGES || !gauges[gaugeIndex].enabled) return;
  
  X27StepperConfig& gauge = gauges[gaugeIndex];
  
  digitalWrite(gauge.pinA1, X27_STEP_SEQUENCE[stepIndex][0]);
  digitalWrite(gauge.pinA2, X27_STEP_SEQUENCE[stepIndex][1]);
  digitalWrite(gauge.pinB1, X27_STEP_SEQUENCE[stepIndex][2]);
  digitalWrite(gauge.pinB2, X27_STEP_SEQUENCE[stepIndex][3]);
}

void x27MoveTo(uint8_t gaugeIndex, float angle) {
  if (gaugeIndex >= MAX_GAUGES || !gauges[gaugeIndex].enabled) return;
  
  // Constrain angle to valid range
  angle = constrain(angle, 0, X27_MAX_ANGLE);
  
  uint16_t targetSteps = (uint16_t)(angle * X27_STEPS_PER_DEGREE);
  gauges[gaugeIndex].targetPosition = targetSteps;
  gauges[gaugeIndex].moving = (gauges[gaugeIndex].currentPosition != targetSteps);
}

bool x27Run(uint8_t gaugeIndex) {
  if (gaugeIndex >= MAX_GAUGES || !gauges[gaugeIndex].enabled) return false;
  
  X27StepperConfig& gauge = gauges[gaugeIndex];
  
  if (!gauge.moving) return false;
  
  uint16_t currentTime = (uint16_t)micros();  // Cast to uint16_t to match struct
  if (currentTime - gauge.lastStepTime < gauge.stepDelay) return true;
  
  if (gauge.currentPosition < gauge.targetPosition) {
    gauge.currentPosition++;
    gauge.stepIndex = (gauge.stepIndex + 1) % 4;
  } else if (gauge.currentPosition > gauge.targetPosition) {
    gauge.currentPosition--;
    gauge.stepIndex = (gauge.stepIndex + 3) % 4;  // Step backward
  }
  
  x27WriteStep(gaugeIndex, gauge.stepIndex);
  gauge.lastStepTime = currentTime;
  
  if (gauge.currentPosition == gauge.targetPosition) {
    gauge.moving = false;
  }
  
  return gauge.moving;
}

void homeGauges() {
  Serial.println("Homing all gauges to lowest position...");
  
  for (uint8_t i = 0; i < activeGauges; i++) {
    if (gauges[i].enabled) {
      // Move gauge 100 steps towards lowest position (counter-clockwise)
      for (int step = 0; step < 100; step++) {
        gauges[i].currentPosition = (gauges[i].currentPosition > 0) ? gauges[i].currentPosition - 1 : 0;
        gauges[i].stepIndex = (gauges[i].stepIndex + 3) % 4;  // Step backward
        x27WriteStep(i, gauges[i].stepIndex);
        delay(2); // Small delay between steps
      }
    }
  }
  
  Serial.println("Gauge homing complete");
}

// Illumination Control Functions
void initializeIllumination() {
  Serial.println("Initializing RGB illumination...");
  
  // Set RGB pins as outputs
  pinMode(RGB_RED_PIN, OUTPUT);
  pinMode(RGB_GREEN_PIN, OUTPUT);
  pinMode(RGB_BLUE_PIN, OUTPUT);
  
  // Set illuminator pin as input for reading ECU signal
  pinMode(ILLUMINATOR_PIN, INPUT);
  
  // Initialize LEDs to off state
  analogWrite(RGB_RED_PIN, 0);
  analogWrite(RGB_GREEN_PIN, 0);
  analogWrite(RGB_BLUE_PIN, 0);
  
  Serial.println("RGB illumination initialized");
}

void updateIllumination() {
  if (!illumination.enabled) return;
  
  // Read illuminator signal from ECU (0-1023 from analog pin)
  int rawValue = analogRead(ILLUMINATOR_PIN);
  
  // Convert to brightness level (0-255)
  // Assuming 12V signal scales with analog reference voltage
  illumination.brightness = map(rawValue, 0, 1023, 0, 255);
  
  // Apply brightness to RGB LEDs
  uint8_t red = (illumination.redValue * illumination.brightness) / 255;
  uint8_t green = (illumination.greenValue * illumination.brightness) / 255;
  uint8_t blue = (illumination.blueValue * illumination.brightness) / 255;
  
  analogWrite(RGB_RED_PIN, red);
  analogWrite(RGB_GREEN_PIN, green);
  analogWrite(RGB_BLUE_PIN, blue);
}

void setIlluminationColor(uint8_t red, uint8_t green, uint8_t blue) {
  illumination.redValue = red;
  illumination.greenValue = green;
  illumination.blueValue = blue;
  
  // Update LEDs immediately
  updateIllumination();
}

// Load configuration that matches config.yaml structure
void loadConfigurationFromYAML() {
  Serial.println("=== Loading Configuration ===");
  Serial.println("Applying settings from config.yaml structure...");
  
  // Apply gauge configurations to match config.yaml
  activeGauges = 7;  // Number of defined gauges in config.yaml
  
  // Configure gauges based on config.yaml pin assignments
  // Speedometer (gauge 0)
  gauges[0] = {8, 9, 10, 11, 0, 0, 0, 0, false, 2000, true};
  // Tachometer (gauge 1)  
  gauges[1] = {12, 13, 14, 15, 0, 0, 0, 0, false, 2000, true};
  // Coolant Temperature (gauge 2)
  gauges[2] = {16, 17, 18, 19, 0, 0, 0, 0, false, 2000, true};
  // MAP (gauge 3)
  gauges[3] = {20, 21, 22, 23, 0, 0, 0, 0, false, 2000, true};
  // Throttle Position (gauge 4)
  gauges[4] = {32, 33, 34, 35, 0, 0, 0, 0, false, 2000, true};
  // MAF Airflow (gauge 5)
  gauges[5] = {36, 37, 38, 39, 0, 0, 0, 0, false, 2000, true};
  // Fuel Level (gauge 6)
  gauges[6] = {44, 45, 46, 47, 0, 0, 0, 0, false, 2000, true};
  
  // Disable remaining gauges
  for (uint8_t i = 7; i < MAX_GAUGES; i++) {
    gauges[i].enabled = false;
  }
  
  Serial.print("Active Gauges: "); Serial.println(activeGauges);
  Serial.println("Gauge Pin Assignments:");
  Serial.println("  Speedometer: 8,9,10,11");
  Serial.println("  Tachometer: 12,13,14,15");
  Serial.println("  Coolant: 16,17,18,19");
  Serial.println("  MAP: 20,21,22,23");
  Serial.println("  Throttle: 32,33,34,35");
  Serial.println("  MAF: 36,37,38,39");
  Serial.println("  Fuel: 44,45,46,47");
  Serial.println("Configuration loaded successfully!");
}

void setup() {
  Serial.begin(9600);
  Serial.println("GaugeForge Cluster - X27 Motor Control Initializing...");
  
  // Initialize default gauge configurations
  initializeDefaultGauges();
  
  // Initialize OBD-II communication
  obdSerial.begin(9600);
  
  // Initialize RGB illumination
  initializeIllumination();
  
  // Initialize X27 stepper motors
  initializeSteppers();
  
  // Home all gauges to lowest position for 100 steps
  homeGauges();
  
  // Perform self-test
  performSelfTest();
  
  // Initialize OBD-II connection
  initializeOBD();
  
  Serial.println("System ready!");
}

void loop() {
  static unsigned long lastUpdate = 0;
  const unsigned long UPDATE_INTERVAL = 100; // Update every 100ms
  
  if (millis() - lastUpdate >= UPDATE_INTERVAL) {
    updateGauges();
    updateIllumination(); // Update RGB LEDs based on illuminator signal
    lastUpdate = millis();
  }
  
  // Run all active X27 stepper motors to their target positions
  for (uint8_t i = 0; i < activeGauges; i++) {
    x27Run(i);
  }
  
  // Handle any serial commands for configuration
  handleSerialCommands();
}

void initializeSteppers() {
  Serial.println("Initializing X27 stepper motors (direct drive)...");
  
  for (uint8_t i = 0; i < activeGauges; i++) {
    if (gauges[i].enabled) {
      // Set pins as outputs
      pinMode(gauges[i].pinA1, OUTPUT);
      pinMode(gauges[i].pinA2, OUTPUT);
      pinMode(gauges[i].pinB1, OUTPUT);
      pinMode(gauges[i].pinB2, OUTPUT);
      
      // Initialize to step 0 position
      x27WriteStep(i, 0);
      
      Serial.print("Initialized gauge ");
      Serial.print(i);
      Serial.print(" on pins ");
      Serial.print(gauges[i].pinA1);
      Serial.print(",");
      Serial.print(gauges[i].pinA2);
      Serial.print(",");
      Serial.print(gauges[i].pinB1);
      Serial.print(",");
      Serial.println(gauges[i].pinB2);
    }
  }
}

void sweepGauge(uint8_t gaugeIndex, float targetAngle) {
  x27MoveTo(gaugeIndex, targetAngle);
}

void performSelfTest() {
  Serial.println("Performing X27 gauge self-test...");
  
  // Move all active gauges to maximum position
  for (uint8_t i = 0; i < activeGauges; i++) {
    if (gauges[i].enabled) {
      sweepGauge(i, X27_MAX_ANGLE);
    }
  }
  
  // Wait for gauges to reach position
  bool anyMoving = true;
  while (anyMoving) {
    anyMoving = false;
    for (uint8_t i = 0; i < activeGauges; i++) {
      if (x27Run(i)) {
        anyMoving = true;
      }
    }
    delay(1); // Small delay to prevent tight loop
  }
  
  delay(1000);
  
  // Return all to zero
  for (uint8_t i = 0; i < activeGauges; i++) {
    if (gauges[i].enabled) {
      sweepGauge(i, 0);
    }
  }
  
  // Wait for return to zero
  anyMoving = true;
  while (anyMoving) {
    anyMoving = false;
    for (uint8_t i = 0; i < activeGauges; i++) {
      if (x27Run(i)) {
        anyMoving = true;
      }
    }
    delay(1);
  }
  
  Serial.println("Self-test complete");
}

void initializeOBD() {
  Serial.println("Initializing OBD-II connection...");
  
  // Reset OBD adapter
  sendOBDCommand("ATZ");
  delay(2000);
  
  // Turn off echo
  sendOBDCommand("ATE0");
  delay(100);
  
  // Set protocol to automatic
  sendOBDCommand("ATSP0");
  delay(100);
  
  Serial.println("OBD-II initialized");
}

void updateGauges() {
  for (int i = 0; i < NUM_PIDS; i++) {
    // Access PID config directly (no PROGMEM on Mega)
    PIDConfig* pidConfig = &pidConfigs[i];
    
    float value = readPID(pidConfig->command.c_str());
    
    if (value >= 0) { // Valid reading
      updateGaugePosition(pidConfig, value);
    }
  }
}

float readPID(const char* command) {
  String response = sendOBDCommand(command);
  
  if (response.length() > 0 && !response.startsWith("NO DATA")) {
    // Parse the response based on PID type
    return parseOBDResponse(command, response);
  }
  
  return -1; // Error reading
}

float parseOBDResponse(const char* command, String response) {
  // Remove spaces and convert to uppercase
  response.replace(" ", "");
  response.toUpperCase();
  
  if (strcmp(command, "010D") == 0) { // Vehicle Speed
    if (response.length() >= 6) {
      int hexValue = strtol(response.substring(4, 6).c_str(), NULL, 16);
      return (float)hexValue; // Speed in km/h, convert to mph if needed
    }
  } else if (strcmp(command, "010C") == 0) { // Engine RPM
    if (response.length() >= 8) {
      int highByte = strtol(response.substring(4, 6).c_str(), NULL, 16);
      int lowByte = strtol(response.substring(6, 8).c_str(), NULL, 16);
      return ((highByte * 256) + lowByte) / 4.0; // RPM
    }
  } else if (strcmp(command, "012F") == 0) { // Fuel Level
    if (response.length() >= 6) {
      int hexValue = strtol(response.substring(4, 6).c_str(), NULL, 16);
      return (hexValue * 100.0) / 255.0; // Percentage
    }
  } else if (strcmp(command, "0105") == 0) { // Coolant Temperature
    if (response.length() >= 6) {
      int hexValue = strtol(response.substring(4, 6).c_str(), NULL, 16);
      float celsius = (float)(hexValue - 40); // Convert raw value to Celsius
      return celsius; // Return in Celsius as per config.yaml
    }
  } else if (strcmp(command, "010F") == 0) { // Intake Air Temperature
    if (response.length() >= 6) {
      int hexValue = strtol(response.substring(4, 6).c_str(), NULL, 16);
      float celsius = (float)(hexValue - 40); // Convert raw value to Celsius
      return (celsius * 9.0 / 5.0) + 32.0; // Convert Celsius to Fahrenheit
    }
  } else if (strcmp(command, "015C") == 0) { // Engine Oil Temperature
    if (response.length() >= 6) {
      int hexValue = strtol(response.substring(4, 6).c_str(), NULL, 16);
      float celsius = (float)(hexValue - 40); // Convert raw value to Celsius
      return (celsius * 9.0 / 5.0) + 32.0; // Convert Celsius to Fahrenheit
    }
  } else if (strcmp(command, "010B") == 0) { // Intake MAP
    if (response.length() >= 6) {
      int hexValue = strtol(response.substring(4, 6).c_str(), NULL, 16);
      return (float)hexValue; // MAP in kPa
    }
  } else if (strcmp(command, "0111") == 0) { // Throttle Position
    if (response.length() >= 6) {
      int hexValue = strtol(response.substring(4, 6).c_str(), NULL, 16);
      return (hexValue * 100.0) / 255.0; // Percentage
    }
  } else if (strcmp(command, "0110") == 0) { // MAF Airflow
    if (response.length() >= 8) {
      int highByte = strtol(response.substring(4, 6).c_str(), NULL, 16);
      int lowByte = strtol(response.substring(6, 8).c_str(), NULL, 16);
      return ((highByte * 256) + lowByte) / 100.0; // MAF in g/s
    }
  } else if (strcmp(command, "0104") == 0) { // Calculated Engine Load
    if (response.length() >= 6) {
      int hexValue = strtol(response.substring(4, 6).c_str(), NULL, 16);
      return (hexValue * 100.0) / 255.0; // Percentage
    }
  }
  
  return -1; // Parse error
}

void updateGaugePosition(PIDConfig* pidConfig, float value) {
  // Map the PID value to gauge angle (0-315 degrees for X27)
  float percentage = (value - pidConfig->minValue) / (pidConfig->maxValue - pidConfig->minValue);
  percentage = constrain(percentage, 0.0, 1.0);
  
  float targetAngle = percentage * X27_MAX_ANGLE;
  
  // Update the associated gauge
  uint8_t gaugeIndex = pidConfig->associatedGaugeIndex;
  if (gaugeIndex < MAX_GAUGES && gauges[gaugeIndex].enabled) {
    sweepGauge(gaugeIndex, targetAngle);
  }
}

String sendOBDCommand(String command) {
  // Clear any existing data
  while (obdSerial.available()) {
    obdSerial.read();
  }
  
  // Send command
  obdSerial.println(command);
  
  // Wait for response
  unsigned long timeout = millis() + 3000; // 3 second timeout
  String response = "";
  
  while (millis() < timeout) {
    if (obdSerial.available()) {
      char c = obdSerial.read();
      if (c == '\r' || c == '>') {
        break; // End of response
      }
      if (c != '\n' && c != ' ') {
        response += c;
      }
    }
  }
  
  return response;
}

void handleSerialCommands() {
  if (Serial.available()) {
    String command = Serial.readStringUntil('\n');
    command.trim();
    
    if (command == "STATUS") {
      printStatus();
    } else if (command == "TEST") {
      performSelfTest();
    } else if (command.startsWith("CONFIG")) {
      handleConfigCommand(command);
    } else if (command.startsWith("RGB")) {
      handleRGBCommand(command);
    } else if (command == "HELP") {
      Serial.println("=== GaugeForge Commands ===");
      Serial.println("STATUS - Show system status and gauge configuration");
      Serial.println("TEST - Perform gauge self-test (sweep to max and back)");
      Serial.println("CONFIG LIST - Show configuration commands");
      Serial.println("CONFIG LOAD - Load settings matching config.yaml");
      Serial.println("RGB LIST - Show RGB illumination commands");
      Serial.println("HELP - Show this help menu");
      Serial.println("==========================");
    } else {
      Serial.println("Unknown command. Type 'HELP' for available commands.");
    }
  }
}

void printStatus() {
  Serial.println("=== GaugeForge X27 Status ===");
  Serial.print("Active Gauges: "); Serial.println(activeGauges);
  Serial.println("Motor Type: X27 Automotive Stepper (4-pin direct drive)");
  Serial.print("Max Angle: "); Serial.print(X27_MAX_ANGLE); Serial.println("°");
  Serial.print("Steps per Revolution: "); Serial.println(X27_STEPS_PER_REVOLUTION);
  Serial.println();
  
  Serial.println("=== Gauge Configuration (matching config.yaml) ===");
  const char* gaugeNames[] = {"Speedometer", "Tachometer", "Coolant", "MAP", "Throttle", "MAF", "Fuel"};
  const char* gaugePIDs[] = {"010D (Speed)", "010C (RPM)", "0105 (Coolant)", "010B (MAP)", "0111 (TPS)", "0110 (MAF)", "012F (Fuel)"};
  
  for (uint8_t i = 0; i < activeGauges; i++) {
    if (gauges[i].enabled) {
      Serial.print("Gauge "); Serial.print(i); 
      if (i < 7) {
        Serial.print(" ("); Serial.print(gaugeNames[i]); Serial.print(")");
      }
      Serial.print(": ");
      Serial.print(gauges[i].currentPosition / X27_STEPS_PER_DEGREE); Serial.print("° ");
      Serial.print("(Pins "); Serial.print(gauges[i].pinA1); Serial.print(",");
      Serial.print(gauges[i].pinA2); Serial.print(",");
      Serial.print(gauges[i].pinB1); Serial.print(",");
      Serial.print(gauges[i].pinB2); Serial.print(")");
      
      if (i < 7) {
        Serial.print(" - PID: "); Serial.print(gaugePIDs[i]);
      }
      
      Serial.print(gauges[i].moving ? " [MOVING]" : " [STOPPED]");
      Serial.println();
    }
  }
  
  Serial.println();
  Serial.println("=== RGB Illumination ===");
  Serial.print("Enabled: "); Serial.println(illumination.enabled ? "Yes" : "No");
  Serial.print("RGB Pins: R="); Serial.print(RGB_RED_PIN);
  Serial.print(" G="); Serial.print(RGB_GREEN_PIN);  
  Serial.print(" B="); Serial.println(RGB_BLUE_PIN);
  Serial.print("Current Color (R,G,B): ");
  Serial.print(illumination.redValue); Serial.print(",");
  Serial.print(illumination.greenValue); Serial.print(",");
  Serial.println(illumination.blueValue);
  
  Serial.println("===============================");
}

void handleConfigCommand(String command) {
  if (command.startsWith("CONFIG SET GAUGES ")) {
    String numStr = command.substring(18);
    uint8_t newCount = numStr.toInt();
    
    if (newCount > 0 && newCount <= MAX_GAUGES) {
      Serial.print("Setting active gauges to: ");
      Serial.println(newCount);
      activeGauges = newCount;
      
      // Enable/disable gauges as needed
      for (uint8_t i = 0; i < MAX_GAUGES; i++) {
        gauges[i].enabled = (i < activeGauges);
      }
      
      Serial.println("Reinitialize the system to apply changes");
    } else {
      Serial.print("Invalid gauge count. Range: 1-");
      Serial.println(MAX_GAUGES);
    }
  } else if (command.startsWith("CONFIG GAUGE ")) {
    // Format: CONFIG GAUGE <index> <pinA1> <pinA2> <pinB1> <pinB2>
    int spaceIndex = command.indexOf(' ', 13);
    if (spaceIndex > 0) {
      uint8_t gaugeIndex = command.substring(13, spaceIndex).toInt();
      String pinData = command.substring(spaceIndex + 1);
      
      // Parse pin assignments
      int pins[4];
      int pinIndex = 0;
      int start = 0;
      
      for (int i = 0; i <= pinData.length() && pinIndex < 4; i++) {
        if (i == pinData.length() || pinData.charAt(i) == ' ') {
          pins[pinIndex] = pinData.substring(start, i).toInt();
          pinIndex++;
          start = i + 1;
        }
      }
      
      if (gaugeIndex < MAX_GAUGES && pinIndex == 4) {
        gauges[gaugeIndex].pinA1 = pins[0];
        gauges[gaugeIndex].pinA2 = pins[1];
        gauges[gaugeIndex].pinB1 = pins[2];
        gauges[gaugeIndex].pinB2 = pins[3];
        gauges[gaugeIndex].enabled = true;
        
        Serial.print("Configured gauge ");
        Serial.print(gaugeIndex);
        Serial.print(" with pins: ");
        Serial.print(pins[0]); Serial.print(",");
        Serial.print(pins[1]); Serial.print(",");
        Serial.print(pins[2]); Serial.print(",");
        Serial.println(pins[3]);
      } else {
        Serial.println("Invalid gauge configuration format");
      }
    }
  } else if (command == "CONFIG LIST") {
    Serial.println("Available Configuration Commands:");
    Serial.println("  CONFIG SET GAUGES <1-12> - Set number of active gauges");
    Serial.println("  CONFIG GAUGE <index> <pinA1> <pinA2> <pinB1> <pinB2> - Configure gauge pins");
    Serial.println("  CONFIG LIST - Show this help");
    Serial.println("  STATUS - Show current system status");
    Serial.println("  TEST - Perform gauge self-test");
  } else if (command == "CONFIG LOAD") {
    Serial.println("Loading configuration from config.yaml structure...");
    loadConfigurationFromYAML();
  } else {
    Serial.println("Unknown config command. Use 'CONFIG LIST' for help");
  }
}

void handleRGBCommand(String command) {
  if (command.startsWith("RGB SET ")) {
    // Expected format: "RGB SET 255 128 64" (red green blue)
    String values = command.substring(8);
    int firstSpace = values.indexOf(' ');
    int secondSpace = values.indexOf(' ', firstSpace + 1);
    
    if (firstSpace > 0 && secondSpace > firstSpace) {
      uint8_t red = values.substring(0, firstSpace).toInt();
      uint8_t green = values.substring(firstSpace + 1, secondSpace).toInt();
      uint8_t blue = values.substring(secondSpace + 1).toInt();
      
      // Constrain values to valid range
      red = constrain(red, 0, 255);
      green = constrain(green, 0, 255);
      blue = constrain(blue, 0, 255);
      
      setIlluminationColor(red, green, blue);
      
      Serial.print("RGB color set to: R=");
      Serial.print(red);
      Serial.print(" G=");
      Serial.print(green);
      Serial.print(" B=");
      Serial.println(blue);
    } else {
      Serial.println("Invalid RGB format. Use: RGB SET <red> <green> <blue>");
    }
  } else if (command == "RGB STATUS") {
    Serial.println("=== RGB Illumination Status ===");
    Serial.print("Enabled: "); Serial.println(illumination.enabled ? "Yes" : "No");
    Serial.print("Color (R,G,B): ");
    Serial.print(illumination.redValue);
    Serial.print(",");
    Serial.print(illumination.greenValue);  
    Serial.print(",");
    Serial.println(illumination.blueValue);
    Serial.print("Current Brightness: ");
    Serial.print(illumination.brightness);
    Serial.println("/255");
    Serial.print("Illuminator Signal: ");
    Serial.print(analogRead(ILLUMINATOR_PIN));
    Serial.println("/1023");
  } else if (command == "RGB ENABLE") {
    illumination.enabled = true;
    Serial.println("RGB illumination enabled");
  } else if (command == "RGB DISABLE") {
    illumination.enabled = false;
    // Turn off LEDs
    analogWrite(RGB_RED_PIN, 0);
    analogWrite(RGB_GREEN_PIN, 0);
    analogWrite(RGB_BLUE_PIN, 0);
    Serial.println("RGB illumination disabled");
  } else if (command == "RGB LIST") {
    Serial.println("Available RGB Commands:");
    Serial.println("  RGB SET <r> <g> <b> - Set RGB color (0-255 each)");
    Serial.println("  RGB STATUS - Show current RGB settings");
    Serial.println("  RGB ENABLE - Enable RGB illumination");
    Serial.println("  RGB DISABLE - Disable RGB illumination");
    Serial.println("  RGB LIST - Show this help");
  } else {
    Serial.println("Unknown RGB command. Use 'RGB LIST' for help");
  }
}
