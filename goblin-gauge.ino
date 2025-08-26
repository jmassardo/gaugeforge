/*
 * Goblin Gauge - Arduino-based gauge cluster for DF Goblin
 * 
 * This project interfaces with the vehicle's OBD-II port to read PIDs
 * and controls X27 stepper motors directly for gauge cluster displays.
 * 
 * Target Hardware: Arduino Mega 2560 (recommended for 12 gauges)
 *                  Arduino Nano (with I2C expansion for 12 gauges)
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

// OBD-II Communication
#define OBD_RX_PIN 2
#define OBD_TX_PIN 3
SoftwareSerial obdSerial(OBD_RX_PIN, OBD_TX_PIN);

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

// Maximum number of gauges supported
#define MAX_GAUGES 12

// X27 Stepper motor configuration (direct 4-pin control)
struct X27StepperConfig {
  uint8_t pinA1, pinA2, pinB1, pinB2;  // 4 pins for bipolar control
  uint16_t currentPosition;
  uint16_t targetPosition;
  uint8_t stepIndex;
  unsigned long lastStepTime;
  bool moving;
  uint16_t stepDelay;  // Microseconds between steps
  bool enabled;        // Whether this gauge is active
};

// Configurable gauge array (supports up to MAX_GAUGES)
X27StepperConfig gauges[MAX_GAUGES];
uint8_t activeGauges = 3;  // Current number of active gauges

// PID Definitions for GM vehicles (Chevrolet Cobalt)
struct PIDConfig {
  String command;
  String description;
  float minValue;
  float maxValue;
  int responseBytes;
  uint8_t associatedGaugeIndex;  // Index into gauges array
};

// Common GM PIDs (mapped to first 3 gauges by default)
PIDConfig pidConfigs[] = {
  {"010D", "Vehicle Speed", 0, 150, 1, 0},      // MPH -> Gauge 0 (Speedometer)
  {"010C", "Engine RPM", 0, 6000, 2, 1},       // RPM -> Gauge 1 (Tachometer)
  {"012F", "Fuel Level", 0, 100, 1, 2},        // Percentage -> Gauge 2 (Fuel)
  // Additional PIDs for expanded gauge support
  {"0105", "Coolant Temp", -40, 215, 1, 3},    // °C -> Gauge 3 (Coolant)
  {"010F", "Intake Air Temp", -40, 215, 1, 4}, // °C -> Gauge 4 (Intake)
  {"0143", "Absolute Load", 0, 25700, 2, 5},   // % -> Gauge 5 (Load)
  {"0104", "Calculated Load", 0, 100, 1, 6},   // % -> Gauge 6 (Load %)
  {"010B", "Intake MAP", 0, 255, 1, 7},        // kPa -> Gauge 7 (MAP)
  {"0111", "Throttle Position", 0, 100, 1, 8}, // % -> Gauge 8 (TPS)
  {"012C", "EGR Command", 0, 100, 1, 9},       // % -> Gauge 9 (EGR)
  {"0149", "Accelerator Pos", 0, 100, 1, 10},  // % -> Gauge 10 (Accel)
  {"015C", "Engine Oil Temp", -40, 210, 1, 11} // °C -> Gauge 11 (Oil)
};

const int NUM_PIDS = sizeof(pidConfigs) / sizeof(pidConfigs[0]);

// Initialize default gauge pin assignments (Arduino Mega pin layout)
void initializeDefaultGauges() {
  // Gauge 0: Speedometer  
  gauges[0] = {4, 5, 6, 7, 0, 0, 0, 0, false, 2000, true};      // Pins 4-7
  // Gauge 1: Tachometer
  gauges[1] = {8, 9, 10, 11, 0, 0, 0, 0, false, 2000, true};    // Pins 8-11  
  // Gauge 2: Fuel Gauge
  gauges[2] = {12, 13, 22, 23, 0, 0, 0, 0, false, 2000, true};  // Pins 12-13, 22-23
  
  // Initialize remaining gauges as disabled
  for (uint8_t i = 3; i < MAX_GAUGES; i++) {
    gauges[i].enabled = false;
  }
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
  
  unsigned long currentTime = micros();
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

void setup() {
  Serial.begin(9600);
  Serial.println("Goblin Gauge Cluster - X27 Motor Control Initializing...");
  
  // Initialize default gauge configurations
  initializeDefaultGauges();
  
  // Initialize OBD-II communication
  obdSerial.begin(9600);
  
  // Initialize X27 stepper motors
  initializeSteppers();
  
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
    float value = readPID(pidConfigs[i].command);
    
    if (value >= 0) { // Valid reading
      updateGaugePosition(&pidConfigs[i], value);
    }
  }
}

float readPID(String command) {
  String response = sendOBDCommand(command);
  
  if (response.length() > 0 && !response.startsWith("NO DATA")) {
    // Parse the response based on PID type
    return parseOBDResponse(command, response);
  }
  
  return -1; // Error reading
}

float parseOBDResponse(String command, String response) {
  // Remove spaces and convert to uppercase
  response.replace(" ", "");
  response.toUpperCase();
  
  if (command == "010D") { // Vehicle Speed
    if (response.length() >= 6) {
      int hexValue = strtol(response.substring(4, 6).c_str(), NULL, 16);
      return (float)hexValue; // Speed in km/h, convert to mph if needed
    }
  } else if (command == "010C") { // Engine RPM
    if (response.length() >= 8) {
      int highByte = strtol(response.substring(4, 6).c_str(), NULL, 16);
      int lowByte = strtol(response.substring(6, 8).c_str(), NULL, 16);
      return ((highByte * 256) + lowByte) / 4.0; // RPM
    }
  } else if (command == "012F") { // Fuel Level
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
    } else {
      Serial.println("Available commands: STATUS, TEST, CONFIG");
    }
  }
}

void printStatus() {
  Serial.println("=== Goblin Gauge X27 Status ===");
  Serial.print("Active Gauges: "); Serial.println(activeGauges);
  Serial.println("Motor Type: X27 Automotive Stepper (4-pin direct drive)");
  Serial.print("Max Angle: "); Serial.print(X27_MAX_ANGLE); Serial.println("°");
  Serial.print("Steps per Revolution: "); Serial.println(X27_STEPS_PER_REVOLUTION);
  
  for (uint8_t i = 0; i < activeGauges; i++) {
    if (gauges[i].enabled) {
      Serial.print("Gauge "); Serial.print(i); Serial.print(": ");
      Serial.print(gauges[i].currentPosition / X27_STEPS_PER_DEGREE); Serial.print("° ");
      Serial.print("(Pins "); Serial.print(gauges[i].pinA1); Serial.print(",");
      Serial.print(gauges[i].pinA2); Serial.print(",");
      Serial.print(gauges[i].pinB1); Serial.print(",");
      Serial.print(gauges[i].pinB2); Serial.print(")");
      Serial.print(gauges[i].moving ? " [MOVING]" : " [STOPPED]");
      Serial.println();
    }
  }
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
  } else if (command == "CONFIG LIST") {
    Serial.println("Available Configuration Commands:");
    Serial.println("  CONFIG SET GAUGES <1-12> - Set number of active gauges");
    Serial.println("  CONFIG LIST - Show this help");
    Serial.println("  STATUS - Show current system status");
    Serial.println("  TEST - Perform gauge self-test");
  } else {
    Serial.println("Unknown config command. Use 'CONFIG LIST' for help");
  }
}