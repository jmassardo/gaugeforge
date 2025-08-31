# Arduino Code Download Feature

## Overview

Added functionality to the GaugeForge configuration GUI that allows users to download a customized Arduino sketch (.ino file) with their specific pin assignments.

## What was added:

### 1. GUI Button
- Added a "📥 Download Arduino Code (.ino)" button to the Stepper Motor Settings section
- Includes explanatory text about what the feature does
- Styled consistently with the existing UI

### 2. Frontend JavaScript (renderer/script.js)
- Added `downloadArduinoCode()` method that calls the backend
- Added event listener for the download button
- Provides user feedback through the status bar

### 3. Backend IPC Handler (main.js)
- Added `generate-arduino-code` IPC handler 
- Reads the base `gaugeforge.ino` template file
- Generates custom Arduino code with user's pin assignments
- Shows save dialog for user to choose output location
- Saves the customized .ino file

### 4. Code Generation Functions
The system generates custom Arduino code by:
- Adding a header comment with generation timestamp
- Replacing the `initializeDefaultGauges()` function with custom pin assignments
- Replacing the `loadConfigurationFromYAML()` function with custom configuration
- Updating the `activeGauges` count based on enabled gauges
- Optionally updating OBD and RGB pin assignments if configured

## How it works:

1. User configures their gauge pin assignments in the GUI
2. User clicks "Download Arduino Code" button in Stepper Motor Settings
3. System reads current configuration and generates custom Arduino code
4. User chooses where to save the .ino file
5. Custom Arduino sketch is saved with their specific pin assignments
6. User can upload this .ino file directly to their Arduino controller

## Example Output:

The generated file includes:
- Custom header identifying it as auto-generated
- Pin assignments matching the user's configuration
- Proper gauge initialization code
- Updated configuration loading functions
- All original Arduino functionality intact

## Usage:

1. Configure your gauges and assign pins in the GUI
2. Go to "Stepper Motor Settings" section  
3. Click "Download Arduino Code (.ino)" button
4. Save the file (e.g., as `gaugeforge-custom.ino`)
5. Open the file in Arduino IDE
6. Upload to your Arduino controller

This eliminates the need for users to manually edit Arduino code when they change pin assignments in the configuration.
