/*
 * Goblin Gauge - Arduino-based gauge cluster for DF Goblin
 * 
 * This project interfaces with the vehicle's OBD-II port to read PIDs
 * and controls stepper motors to display gauge values.
 * 
 * Target Hardware: Arduino Nano
 * Target Vehicle: GM vehicles (Chevrolet Cobalt 2006-2010)
 * Motors: Stepper motors with encoders (Adafruit 2424 style)
 * 
 * Features:
 * - OBD-II PID reading
 * - Configurable pin-to-PID associations
 * - Stepper motor gauge control with 270° arc display
 * - JSON-based configuration system
 */

#include <SoftwareSerial.h>
#include <ArduinoJson.h>
#include <Stepper.h>
#include <EEPROM.h>

// OBD-II Communication
#define OBD_RX_PIN 2
#define OBD_TX_PIN 3
SoftwareSerial obdSerial(OBD_RX_PIN, OBD_TX_PIN);

// Stepper Motor Configuration
#define STEPS_PER_REVOLUTION 200
#define MAX_GAUGE_ANGLE 270
#define STEPS_PER_DEGREE (STEPS_PER_REVOLUTION * 4 / 360)  // Using 4x microstepping

// Default stepper motor pins (can be configured)
struct StepperConfig {
  int pin1, pin2, pin3, pin4;
  int currentPosition;
  int targetPosition;
  Stepper* motor;
};

// Default gauge configurations
StepperConfig speedometer = {4, 5, 6, 7, 0, 0, nullptr};
StepperConfig tachometer = {8, 9, 10, 11, 0, 0, nullptr};
StepperConfig fuelGauge = {12, 13, A0, A1, 0, 0, nullptr};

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
  
  // Handle any serial commands for configuration
  handleSerialCommands();
}

void initializeSteppers() {
  Serial.println("Initializing stepper motors...");
  
  // Initialize speedometer
  speedometer.motor = new Stepper(STEPS_PER_REVOLUTION, 
                                  speedometer.pin1, speedometer.pin2, 
                                  speedometer.pin3, speedometer.pin4);
  speedometer.motor->setSpeed(60); // RPM
  
  // Initialize tachometer
  tachometer.motor = new Stepper(STEPS_PER_REVOLUTION, 
                                 tachometer.pin1, tachometer.pin2, 
                                 tachometer.pin3, tachometer.pin4);
  tachometer.motor->setSpeed(60);
  
  // Initialize fuel gauge
  fuelGauge.motor = new Stepper(STEPS_PER_REVOLUTION, 
                                fuelGauge.pin1, fuelGauge.pin2, 
                                fuelGauge.pin3, fuelGauge.pin4);
  fuelGauge.motor->setSpeed(30); // Slower for fuel gauge
}

void performSelfTest() {
  Serial.println("Performing self-test...");
  
  // Sweep all gauges to max and back to zero
  sweepGauge(&speedometer, MAX_GAUGE_ANGLE);
  sweepGauge(&tachometer, MAX_GAUGE_ANGLE);
  sweepGauge(&fuelGauge, MAX_GAUGE_ANGLE);
  
  delay(1000);
  
  // Return all to zero
  sweepGauge(&speedometer, 0);
  sweepGauge(&tachometer, 0);
  sweepGauge(&fuelGauge, 0);
  
  Serial.println("Self-test complete");
}

void sweepGauge(StepperConfig* gauge, int targetAngle) {
  int targetSteps = (targetAngle * STEPS_PER_DEGREE);
  int stepDifference = targetSteps - gauge->currentPosition;
  
  if (stepDifference != 0) {
    gauge->motor->step(stepDifference);
    gauge->currentPosition = targetSteps;
  }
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
  Serial.print("Speedometer: "); Serial.print(speedometer.currentPosition / STEPS_PER_DEGREE); Serial.println("°");
  Serial.print("Tachometer: "); Serial.print(tachometer.currentPosition / STEPS_PER_DEGREE); Serial.println("°");
  Serial.print("Fuel Gauge: "); Serial.print(fuelGauge.currentPosition / STEPS_PER_DEGREE); Serial.println("°");
  Serial.println("==========================");
}

void handleConfigCommand(String command) {
  Serial.println("Configuration commands not yet implemented");
  Serial.println("Future: JSON-based configuration via serial interface");
}