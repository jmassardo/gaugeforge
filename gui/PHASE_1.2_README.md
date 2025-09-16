# GaugeForge Phase 1.2: Data Logging & Recording

## Overview
Phase 1.2 adds comprehensive data logging and recording capabilities to the GaugeForge GUI, allowing users to:
- Record live data sessions for analysis
- Export data to CSV format for external analysis
- Track min/max values for all monitored PIDs
- View session statistics and duration

## Features Implemented

### 1. Data Recording Controls
- **Start/Stop Recording**: New buttons in the PID Monitor tab to control data recording
- **Recording Status Indicator**: Visual feedback showing current recording state
- **Session Timer**: Real-time display of recording duration
- **Sample Counter**: Shows the number of data points recorded

### 2. CSV Export Functionality
- **Export to CSV**: Save recorded data in CSV format with timestamps
- **File Dialog Integration**: Native save dialog for choosing export location
- **Structured Data Format**: Includes ISO timestamps and all monitored PID values
- **Error Handling**: Proper error messages for export failures

### 3. Min/Max Value Tracking
- **Automatic Tracking**: Min/max values are tracked for all monitored PIDs
- **Visual Display**: Dedicated section showing current min/max values for each PID
- **Reset Functionality**: Button to reset min/max values for new sessions
- **Timestamp Recording**: Captures when min/max values occurred

### 4. Session Management
- **Session Info Panel**: Displays start time, duration, and sample count
- **Automatic Integration**: Recording automatically stops when monitoring stops
- **Data Persistence**: Session data is maintained throughout the recording period

## User Interface Changes

### New UI Elements
- Recording control buttons (Start Recording, Stop Recording, Export CSV, Reset Min/Max)
- Recording status indicator with visual feedback
- Session information panel with timer and counters
- Min/Max values display area

### Enhanced Styling
- Added button variants for different recording states
- Status indicators with color coding
- Session information layout with monospace fonts for data
- Min/Max display with color-coded min (green) and max (red) values

## Technical Implementation

### Backend Changes
- Added IPC handlers for file save dialog (`save-file`)
- Added IPC handler for file writing (`write-file`)
- Integrated with Electron's native dialog API

### Frontend Changes
- Enhanced `GaugeForgeConfig` class with data logging properties:
  - `isRecording`: Boolean flag for recording state
  - `sessionData`: Object containing start time and data array
  - `minMaxValues`: Object tracking min/max for each PID
  - `sessionTimer`: Timer for session duration updates
- Updated `monitorPIDs()` method to capture data when recording
- Added min/max tracking with throttled UI updates
- Implemented CSV export with proper formatting

### Data Structure
```javascript
sessionData: {
    startTime: timestamp,
    data: [
        {
            timestamp: number,
            values: {
                pidCode: value,
                ...
            }
        },
        ...
    ]
}
```

### CSV Format
```csv
Timestamp,Time_ISO,PID1,PID2,...
1234567890,2024-01-01T12:00:00.000Z,value1,value2,...
```

## Testing
- All 64 existing unit tests continue to pass
- No breaking changes to existing functionality
- New features integrate seamlessly with existing live data streaming

## Next Steps (Future Phases)
- Data filtering and analysis tools
- Multiple session management
- Session comparison features
- Automated data logging schedules
- Real-time data visualization during recording

## Usage Instructions
1. Connect to your vehicle via OBD-II
2. Start PID monitoring
3. Click "Start Recording" to begin data capture
4. Monitor session statistics in the Session Info panel
5. View real-time min/max values as they update
6. Click "Stop Recording" to end the session
7. Use "Export CSV" to save data for analysis
8. Use "Reset Min/Max" to clear tracked values for a new session

This implementation provides a solid foundation for data analysis workflows while maintaining the simplicity and reliability of the existing GaugeForge interface.