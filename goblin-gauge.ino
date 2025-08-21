/*
 * Goblin Gauge - Arduino-based gauge cluster for DF Goblin
 * 
 * This project interfaces with the vehicle's OBD-II port to read PIDs
 * and controls stepper motors via A4988 drivers to display gauge values.
 * 
 * Target Hardware: Arduino Nano
 * Target Vehicle: GM vehicles (Chevrolet Cobalt 2006-2010)
 * Motors: Stepper motors with A4988 driver boards
 * 
 * Features:
 * - OBD-II PID reading
 * - Configurable pin-to-PID associations
 * - Stepper motor gauge control with 270° arc display
 * - YAML-based configuration system (JSON backward compatible)
 */

#include <SoftwareSerial.h>
#include <AccelStepper.h>
#include <EEPROM.h>

// OBD-II Communication
#define OBD_RX_PIN 2
#define OBD_TX_PIN 3
SoftwareSerial obdSerial(OBD_RX_PIN, OBD_TX_PIN);

// Stepper Motor Configuration
#define STEPS_PER_REVOLUTION 200
#define MAX_GAUGE_ANGLE 270
#define MICROSTEPPING 4
#define STEPS_PER_DEGREE ((STEPS_PER_REVOLUTION * MICROSTEPPING) / 360.0)

// Stepper driver configuration (using AccelStepper with DRIVER interface)
struct StepperConfig {
  int stepPin, dirPin;
  int currentPosition;
  int targetPosition;
  AccelStepper* motor;
};

// Updated gauge configurations for 2-pin driver control
StepperConfig speedometer = {4, 5, 0, 0, nullptr};  // STEP=D4, DIR=D5
StepperConfig tachometer = {6, 7, 0, 0, nullptr};   // STEP=D6, DIR=D7
StepperConfig fuelGauge = {8, 9, 0, 0, nullptr};    // STEP=D8, DIR=D9

// PID Definitions for GM vehicles (Chevrolet Cobalt)
struct PIDConfig {
  String command;
  String description;
  float minValue;
  float maxValue;
  int responseBytes;
  StepperConfig* associatedGauge;
};

// Common GM PIDs
PIDConfig pidConfigs[] = {
  {"010D", "Vehicle Speed", 0, 150, 1, &speedometer},      // MPH
  {"010C", "Engine RPM", 0, 6000, 2, &tachometer},        // RPM
  {"012F", "Fuel Level", 0, 100, 1, &fuelGauge},          // Percentage
};

const int NUM_PIDS = sizeof(pidConfigs) / sizeof(pidConfigs[0]);

void setup() {
  Serial.begin(9600);
  Serial.println("Goblin Gauge Cluster - Initializing...");
  
  // Initialize OBD-II communication
  obdSerial.begin(9600);
  
  // Initialize stepper motors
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
  
  // Run stepper motors to their target positions
  speedometer.motor->run();
  tachometer.motor->run();
  fuelGauge.motor->run();
  
  // Handle any serial commands for configuration
  handleSerialCommands();
}

void initializeSteppers() {
  Serial.println("Initializing stepper motors with A4988 drivers...");
  
  // Initialize speedometer with AccelStepper DRIVER interface
  speedometer.motor = new AccelStepper(AccelStepper::DRIVER, speedometer.stepPin, speedometer.dirPin);
  speedometer.motor->setMaxSpeed(1000);
  speedometer.motor->setAcceleration(500);
  
  // Initialize tachometer
  tachometer.motor = new AccelStepper(AccelStepper::DRIVER, tachometer.stepPin, tachometer.dirPin);
  tachometer.motor->setMaxSpeed(1000);
  tachometer.motor->setAcceleration(500);
  
  // Initialize fuel gauge (slower for smoother movement)
  fuelGauge.motor = new AccelStepper(AccelStepper::DRIVER, fuelGauge.stepPin, fuelGauge.dirPin);
  fuelGauge.motor->setMaxSpeed(800);
  fuelGauge.motor->setAcceleration(400);
}

void sweepGauge(StepperConfig* gauge, int targetAngle) {
  int targetSteps = (int)(targetAngle * STEPS_PER_DEGREE);
  gauge->targetPosition = targetSteps;
  gauge->motor->moveTo(targetSteps);
}

void performSelfTest() {
  Serial.println("Performing self-test...");
  
  // Move all gauges to maximum position
  sweepGauge(&speedometer, MAX_GAUGE_ANGLE);
  sweepGauge(&tachometer, MAX_GAUGE_ANGLE);
  sweepGauge(&fuelGauge, MAX_GAUGE_ANGLE);
  
  // Wait for gauges to reach position
  while(speedometer.motor->isRunning() || tachometer.motor->isRunning() || fuelGauge.motor->isRunning()) {
    speedometer.motor->run();
    tachometer.motor->run();
    fuelGauge.motor->run();
  }
  
  delay(1000);
  
  // Return all to zero
  sweepGauge(&speedometer, 0);
  sweepGauge(&tachometer, 0);
  sweepGauge(&fuelGauge, 0);
  
  // Wait for return to zero
  while(speedometer.motor->isRunning() || tachometer.motor->isRunning() || fuelGauge.motor->isRunning()) {
    speedometer.motor->run();
    tachometer.motor->run();
    fuelGauge.motor->run();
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
  // Map the PID value to gauge angle (0-270 degrees)
  float percentage = (value - pidConfig->minValue) / (pidConfig->maxValue - pidConfig->minValue);
  percentage = constrain(percentage, 0.0, 1.0);
  
  int targetAngle = percentage * MAX_GAUGE_ANGLE;
  
  // Smooth movement to target position
  sweepGauge(pidConfig->associatedGauge, targetAngle);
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
  Serial.println("=== Goblin Gauge Status ===");
  Serial.print("Speedometer: "); Serial.print(speedometer.motor->currentPosition() / STEPS_PER_DEGREE); Serial.println("°");
  Serial.print("Tachometer: "); Serial.print(tachometer.motor->currentPosition() / STEPS_PER_DEGREE); Serial.println("°");
  Serial.print("Fuel Gauge: "); Serial.print(fuelGauge.motor->currentPosition() / STEPS_PER_DEGREE); Serial.println("°");
  Serial.println("Driver Type: A4988 (2-pin STEP/DIR)");
  Serial.println("==========================");
}

void handleConfigCommand(String command) {
  Serial.println("Configuration commands not yet implemented");
  Serial.println("Future: YAML-based configuration via serial interface");
  Serial.println("Configuration files: config.yaml, pids.yaml");
}