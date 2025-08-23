/*
 * Goblin Gauge - Arduino-based gauge cluster for DF Goblin
 * 
 * This project interfaces with the vehicle's OBD-II port to read PIDs
 * and controls servo motors to display gauge values.
 * 
 * Target Hardware: Arduino Nano
 * Target Vehicle: GM vehicles (Chevrolet Cobalt 2006-2010)
 * Motors: SG90 micro servos (direct drive, no external drivers)
 * 
 * Features:
 * - OBD-II PID reading
 * - Configurable pin-to-PID associations
 * - Servo motor gauge control with 180° arc display
 * - Support for up to 12 gauges
 * - YAML-based configuration system (JSON backward compatible)
 */

#include <SoftwareSerial.h>
#include <Servo.h>
#include <EEPROM.h>

// OBD-II Communication
#define OBD_RX_PIN 2
#define OBD_TX_PIN 3
SoftwareSerial obdSerial(OBD_RX_PIN, OBD_TX_PIN);

// Servo Motor Configuration
#define MAX_GAUGE_ANGLE 180  // SG90 servo range
#define SERVO_MIN_PULSE 1000 // Minimum pulse width in microseconds
#define SERVO_MAX_PULSE 2000 // Maximum pulse width in microseconds
#define MAX_SERVOS 12        // Maximum number of supported servos

// Servo configuration structure
struct ServoConfig {
  int pin;
  int minAngle;
  int maxAngle;
  int currentAngle;
  int targetAngle;
  Servo* servo;
  bool enabled;
  String name;
};

// Gauge configurations for servo control
ServoConfig gaugeServos[MAX_SERVOS] = {
  {4, 0, 180, 0, 0, nullptr, true, "Speedometer"},     // D4
  {5, 0, 180, 0, 0, nullptr, true, "Tachometer"},      // D5  
  {6, 0, 180, 0, 0, nullptr, true, "Fuel Level"},      // D6
  {7, 0, 180, 0, 0, nullptr, false, "Coolant Temp"},   // D7
  {8, 0, 180, 0, 0, nullptr, false, "Oil Pressure"},   // D8
  {9, 0, 180, 0, 0, nullptr, false, "Intake Air Temp"}, // D9
  {10, 0, 180, 0, 0, nullptr, false, "Throttle Position"}, // D10
  {11, 0, 180, 0, 0, nullptr, false, "Battery Voltage"}, // D11
  {12, 0, 180, 0, 0, nullptr, false, "Boost Pressure"}, // D12
  {13, 0, 180, 0, 0, nullptr, false, "EGT"},            // D13
  {A0, 0, 180, 0, 0, nullptr, false, "Oil Temperature"}, // A0 as digital
  {A1, 0, 180, 0, 0, nullptr, false, "Trans Temp"}     // A1 as digital
};

// PID Definitions for GM vehicles (Chevrolet Cobalt)
struct PIDConfig {
  String command;
  String description;
  float minValue;
  float maxValue;
  int responseBytes;
  ServoConfig* associatedServo;
};

// Common GM PIDs mapped to servos
PIDConfig pidConfigs[] = {
  {"010D", "Vehicle Speed", 0, 150, 1, &gaugeServos[0]},        // MPH -> Speedometer
  {"010C", "Engine RPM", 0, 6000, 2, &gaugeServos[1]},         // RPM -> Tachometer
  {"012F", "Fuel Level", 0, 100, 1, &gaugeServos[2]},          // % -> Fuel Level
  {"0105", "Coolant Temp", -40, 215, 1, &gaugeServos[3]},      // °C -> Coolant Temp
  {"010F", "Intake Air Temp", -40, 215, 1, &gaugeServos[5]},   // °C -> Intake Air Temp
  {"0111", "Throttle Position", 0, 100, 1, &gaugeServos[6]},   // % -> Throttle Position
  {"0142", "Control Module Voltage", 0, 16, 2, &gaugeServos[7]} // V -> Battery Voltage
};

const int NUM_PIDS = sizeof(pidConfigs) / sizeof(pidConfigs[0]);

void setup() {
  Serial.begin(9600);
  Serial.println("Goblin Gauge Cluster - SG90 Servo Edition");
  Serial.println("Initializing...");
  
  // Initialize OBD-II communication
  obdSerial.begin(9600);
  
  // Initialize servo motors
  initializeServos();
  
  // Perform self-test
  performSelfTest();
  
  // Initialize OBD-II connection
  initializeOBD();
  
  Serial.println("System ready!");
  Serial.print("Active servos: ");
  int activeCount = 0;
  for (int i = 0; i < MAX_SERVOS; i++) {
    if (gaugeServos[i].enabled) activeCount++;
  }
  Serial.println(activeCount);
}

void loop() {
  static unsigned long lastUpdate = 0;
  const unsigned long UPDATE_INTERVAL = 100; // Update every 100ms
  
  if (millis() - lastUpdate >= UPDATE_INTERVAL) {
    updateGauges();
    lastUpdate = millis();
  }
  
  // Update servo positions smoothly
  updateServoPositions();
  
  // Handle any serial commands for configuration
  handleSerialCommands();
}

void initializeServos() {
  Serial.println("Initializing servo motors...");
  
  for (int i = 0; i < MAX_SERVOS; i++) {
    if (gaugeServos[i].enabled) {
      gaugeServos[i].servo = new Servo();
      gaugeServos[i].servo->attach(gaugeServos[i].pin, SERVO_MIN_PULSE, SERVO_MAX_PULSE);
      gaugeServos[i].currentAngle = 0;
      gaugeServos[i].targetAngle = 0;
      gaugeServos[i].servo->write(0); // Start at minimum position
      Serial.print("Servo initialized: Pin ");
      Serial.print(gaugeServos[i].pin);
      Serial.print(" (");
      Serial.print(gaugeServos[i].name);
      Serial.println(")");
    }
  }
  delay(500); // Allow servos to reach initial position
}

void updateServoPositions() {
  // Smooth servo movement - move towards target position gradually
  for (int i = 0; i < MAX_SERVOS; i++) {
    if (gaugeServos[i].enabled && gaugeServos[i].servo != nullptr) {
      if (gaugeServos[i].currentAngle != gaugeServos[i].targetAngle) {
        int diff = gaugeServos[i].targetAngle - gaugeServos[i].currentAngle;
        int step = (abs(diff) > 5) ? (diff > 0 ? 2 : -2) : (diff > 0 ? 1 : -1);
        
        gaugeServos[i].currentAngle += step;
        gaugeServos[i].servo->write(gaugeServos[i].currentAngle);
      }
    }
  }
}

void moveServoTo(ServoConfig* servo, int targetAngle) {
  if (servo != nullptr && servo->enabled && servo->servo != nullptr) {
    // Constrain angle to servo limits
    targetAngle = constrain(targetAngle, servo->minAngle, servo->maxAngle);
    servo->targetAngle = targetAngle;
  }
}

void performSelfTest() {
  Serial.println("Performing self-test...");
  
  // Move all active servos to maximum position
  for (int i = 0; i < MAX_SERVOS; i++) {
    if (gaugeServos[i].enabled) {
      moveServoTo(&gaugeServos[i], MAX_GAUGE_ANGLE);
    }
  }
  
  // Wait for servos to reach position
  delay(2000);
  
  // Return all servos to zero
  for (int i = 0; i < MAX_SERVOS; i++) {
    if (gaugeServos[i].enabled) {
      moveServoTo(&gaugeServos[i], 0);
    }
  }
  
  // Wait for return to zero
  delay(2000);
  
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
  } else if (command == "0105") { // Engine Coolant Temperature
    if (response.length() >= 6) {
      int hexValue = strtol(response.substring(4, 6).c_str(), NULL, 16);
      return (float)(hexValue - 40); // °C
    }
  } else if (command == "010F") { // Intake Air Temperature
    if (response.length() >= 6) {
      int hexValue = strtol(response.substring(4, 6).c_str(), NULL, 16);
      return (float)(hexValue - 40); // °C
    }
  } else if (command == "0111") { // Throttle Position
    if (response.length() >= 6) {
      int hexValue = strtol(response.substring(4, 6).c_str(), NULL, 16);
      return (hexValue * 100.0) / 255.0; // Percentage
    }
  } else if (command == "0142") { // Control Module Voltage
    if (response.length() >= 8) {
      int highByte = strtol(response.substring(4, 6).c_str(), NULL, 16);
      int lowByte = strtol(response.substring(6, 8).c_str(), NULL, 16);
      return ((highByte * 256) + lowByte) / 1000.0; // Voltage
    }
  }
  
  return -1; // Parse error
}

void updateGaugePosition(PIDConfig* pidConfig, float value) {
  // Map the PID value to servo angle (0-180 degrees)
  float percentage = (value - pidConfig->minValue) / (pidConfig->maxValue - pidConfig->minValue);
  percentage = constrain(percentage, 0.0, 1.0);
  
  int targetAngle = percentage * MAX_GAUGE_ANGLE;
  
  // Smooth movement to target position
  moveServoTo(pidConfig->associatedServo, targetAngle);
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
  Serial.println("Driver Type: SG90 Servo (direct PWM control)");
  
  for (int i = 0; i < MAX_SERVOS; i++) {
    if (gaugeServos[i].enabled) {
      Serial.print(gaugeServos[i].name);
      Serial.print(" (Pin ");
      Serial.print(gaugeServos[i].pin);
      Serial.print("): ");
      Serial.print(gaugeServos[i].currentAngle);
      Serial.print("° (Target: ");
      Serial.print(gaugeServos[i].targetAngle);
      Serial.println("°)");
    }
  }
  
  Serial.print("Active PIDs: ");
  Serial.println(NUM_PIDS);
  Serial.println("==========================");
}

void handleConfigCommand(String command) {
  Serial.println("Configuration commands:");
  Serial.println("- 'CONFIG ENABLE <servo_index>' - Enable servo (0-11)");
  Serial.println("- 'CONFIG DISABLE <servo_index>' - Disable servo (0-11)"); 
  Serial.println("- 'CONFIG TEST <servo_index>' - Test specific servo");
  Serial.println("- 'CONFIG LIST' - List all servo configurations");
  
  if (command.indexOf("LIST") > 0) {
    Serial.println("\nServo Configuration:");
    for (int i = 0; i < MAX_SERVOS; i++) {
      Serial.print(i);
      Serial.print(": Pin ");
      Serial.print(gaugeServos[i].pin);
      Serial.print(" - ");
      Serial.print(gaugeServos[i].name);
      Serial.print(" (");
      Serial.print(gaugeServos[i].enabled ? "Enabled" : "Disabled");
      Serial.println(")");
    }
  } else if (command.indexOf("ENABLE") > 0) {
    // Extract servo index and enable it
    int index = command.substring(command.lastIndexOf(' ') + 1).toInt();
    if (index >= 0 && index < MAX_SERVOS) {
      if (!gaugeServos[index].enabled) {
        gaugeServos[index].enabled = true;
        gaugeServos[index].servo = new Servo();
        gaugeServos[index].servo->attach(gaugeServos[index].pin, SERVO_MIN_PULSE, SERVO_MAX_PULSE);
        gaugeServos[index].servo->write(0);
        Serial.print("Enabled servo ");
        Serial.print(index);
        Serial.print(" (");
        Serial.print(gaugeServos[index].name);
        Serial.println(")");
      } else {
        Serial.println("Servo already enabled");
      }
    } else {
      Serial.println("Invalid servo index (0-11)");
    }
  } else if (command.indexOf("DISABLE") > 0) {
    // Extract servo index and disable it
    int index = command.substring(command.lastIndexOf(' ') + 1).toInt();
    if (index >= 0 && index < MAX_SERVOS) {
      if (gaugeServos[index].enabled) {
        gaugeServos[index].enabled = false;
        if (gaugeServos[index].servo != nullptr) {
          gaugeServos[index].servo->detach();
          delete gaugeServos[index].servo;
          gaugeServos[index].servo = nullptr;
        }
        Serial.print("Disabled servo ");
        Serial.print(index);
        Serial.print(" (");
        Serial.print(gaugeServos[index].name);
        Serial.println(")");
      } else {
        Serial.println("Servo already disabled");
      }
    } else {
      Serial.println("Invalid servo index (0-11)");
    }
  } else if (command.indexOf("TEST") > 0) {
    // Test specific servo
    int index = command.substring(command.lastIndexOf(' ') + 1).toInt();
    if (index >= 0 && index < MAX_SERVOS && gaugeServos[index].enabled) {
      Serial.print("Testing servo ");
      Serial.print(index);
      Serial.print(" (");
      Serial.print(gaugeServos[index].name);
      Serial.println(")");
      
      moveServoTo(&gaugeServos[index], MAX_GAUGE_ANGLE);
      delay(1000);
      moveServoTo(&gaugeServos[index], 0);
      Serial.println("Test complete");
    } else {
      Serial.println("Invalid servo index or servo not enabled");
    }
  }
}