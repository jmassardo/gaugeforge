---
layout: docs
title: Data Logging & Recording
permalink: /docs/data-logging/
---

The **Data Logging & Recording** feature is a powerful addition introduced in GaugeForge v1.1, enabling you to capture, analyze, and export real-time OBD-II data for testing, troubleshooting, and performance analysis. This comprehensive data recording system transforms your GaugeForge setup into a professional diagnostic tool.

> 📊 **Data Logging** - Access these features from the "PID Monitor" tab in the Live Data section for comprehensive data recording capabilities.

## Overview

The Data Logging system provides four core functionalities:

1. **Session Recording** - Real-time data capture with precise timestamps
2. **Min/Max Tracking** - Automatic extreme value detection per PID
3. **CSV Export** - Professional data export for analysis
4. **Session Management** - Timer controls and data point counting

---

## Getting Started

### Prerequisites

Before using data logging features, ensure:

- **OBD-II Connection** - Active connection to your vehicle or OBD simulator
- **PID Monitoring** - Live data streaming must be active
- **Gauge Configuration** - Your gauges and PIDs are properly configured

### Basic Workflow

1. **Start Monitoring** - Begin live PID data streaming
2. **Start Recording** - Initiate data capture session
3. **Monitor Session** - View real-time recording statistics
4. **Stop Recording** - End data capture
5. **Export Data** - Save session to CSV file

---

## Session Recording

### Starting a Recording Session

Recording sessions capture real-time PID data with precise timestamps:

```yaml
Recording Requirements:
- PID monitoring must be active
- At least one gauge configured with valid PIDs
- Connection to OBD-II adapter established
```

**Start Recording Process:**
1. Click **"📊 Start Recording"** button
2. Session timer begins immediately
3. Data capture starts automatically
4. UI updates to show recording status

**Visual Indicators:**
- **Status Indicator**: Changes to "Recording" with pulsing animation
- **Session Timer**: Displays elapsed time (HH:MM:SS)
- **Data Counter**: Shows number of captured data points
- **Start Time**: Records session initiation timestamp

### Recording Session Data

The system captures comprehensive data for each monitoring cycle:

| Data Field | Description | Format |
|------------|-------------|---------|
| **Timestamp** | Unix timestamp (milliseconds) | `1634567890123` |
| **Time_ISO** | ISO 8601 formatted time | `2021-10-18T14:31:30.123Z` |
| **PID Values** | All active PID readings | Numeric values |
| **Missing Values** | Empty string for unavailable PIDs | `""` |

**Data Capture Rate:**
- Follows monitoring interval (typically 1-2 seconds)
- Synchronized with PID monitoring cycle
- Maintains consistency across all active PIDs

### Stopping Recording

**Stop Recording Process:**
1. Click **"⏹️ Stop Recording"** button
2. Session timer stops immediately
3. Final data count displayed
4. Export becomes available

**Session Summary:**
- Total recording duration
- Number of data points captured
- Session start/end timestamps
- Ready for export or analysis

---

## Min/Max Value Tracking

### Automatic Extreme Value Detection

The system automatically tracks minimum and maximum values for each PID during recording sessions:

**Tracking Features:**
- **Per-PID Analysis** - Individual min/max for each parameter
- **Timestamp Recording** - Exact time when extreme values occurred
- **Real-time Updates** - Live display of current extremes
- **Session Persistence** - Values maintained throughout recording

### Min/Max Display

Visual indicators show current extreme values:

```yaml
Display Format:
- Min: [Value] @ [Time]
- Max: [Value] @ [Time]
- Current: [Real-time Value]
```

**Example Display:**
```
Engine RPM (01 0C):
Min: 750 RPM @ 14:23:45
Max: 4250 RPM @ 14:28:12
Current: 2100 RPM
```

### Resetting Min/Max Values

**Reset Functionality:**
- Click **"🔄 Reset Min/Max"** button
- Clears all extreme value tracking
- Maintains current session data
- Useful for focused testing periods

**When to Reset:**
- Starting specific test scenarios
- Focusing on particular driving conditions
- Isolating performance analysis periods
- Beginning new test phases

---

## CSV Data Export

### Export Process

Professional data export with comprehensive formatting:

**Export Steps:**
1. Complete recording session (or stop active session)
2. Click **"📥 Export CSV"** button
3. Choose save location and filename
4. Automatic file generation and save

**Default Filename Format:**
```
gaugeforge_data_2024-01-15T10-30-45-123Z.csv
```

### CSV File Structure

The exported CSV follows professional data analysis standards:

**Header Row:**
```csv
Timestamp,Time_ISO,01 05,01 0C,01 0D,01 11,01 46
```

**Data Rows:**
```csv
1705312245123,2024-01-15T10:30:45.123Z,85,2150,45,15.2,32
1705312247456,2024-01-15T10:30:47.456Z,87,2200,47,15.8,34
```

**Column Definitions:**

| Column | Description | Example |
|--------|-------------|---------|
| **Timestamp** | Unix timestamp (ms) | `1705312245123` |
| **Time_ISO** | ISO 8601 formatted time | `2024-01-15T10:30:45.123Z` |
| **PID Codes** | One column per active PID | `01 05`, `01 0C` etc. |
| **Values** | Numeric readings or empty | `85`, `2150`, `""` |

### Data Analysis

The CSV format is optimized for analysis in professional tools:

**Compatible Software:**
- **Microsoft Excel** - Direct import and analysis
- **Google Sheets** - Cloud-based analysis
- **Python/Pandas** - Professional data science
- **R Statistical Software** - Advanced analytics
- **MATLAB** - Engineering analysis
- **LabVIEW** - Test automation integration

**Analysis Examples:**
```python
# Python/Pandas Example
import pandas as pd
import matplotlib.pyplot as plt

# Load GaugeForge data
df = pd.read_csv('gaugeforge_data_2024-01-15T10-30-45-123Z.csv')

# Convert timestamp to datetime
df['datetime'] = pd.to_datetime(df['Timestamp'], unit='ms')

# Plot engine RPM over time
plt.plot(df['datetime'], df['01 0C'])
plt.title('Engine RPM Over Time')
plt.xlabel('Time')
plt.ylabel('RPM')
plt.show()
```

---

## Session Management

### Session Timer

Precise timing for all recording sessions:

**Timer Features:**
- **HH:MM:SS Format** - Easy reading of session duration
- **Real-time Updates** - Updates every second during recording
- **Session Continuity** - Maintains accuracy across system events
- **Automatic Start/Stop** - Synchronized with recording controls

**Timer Display:**
```yaml
Format: 00:00:00 (Hours:Minutes:Seconds)
Example: 02:15:43 (2 hours, 15 minutes, 43 seconds)
```

### Data Point Counter

Live tracking of captured data points:

**Counter Features:**
- **Real-time Updates** - Increments with each monitoring cycle
- **Session Total** - Complete count for current session
- **Export Reference** - Shows exactly how many points will be exported
- **Performance Indicator** - Confirms data capture rate

### Session Status Indicators

Comprehensive visual feedback system:

| Status | Visual Indicator | Meaning |
|--------|------------------|---------|
| **Not Recording** | ⚫ Gray "Not Recording" | Ready to start new session |
| **Recording** | 🔴 Pulsing "Recording" | Active data capture |
| **Session Active** | 🕐 Timer Running | Duration tracking active |
| **Data Flowing** | 📊 Counter Incrementing | Data points being captured |

---

## Advanced Features

### Integration with Monitoring

**Seamless Integration:**
- Recording automatically stops when monitoring stops
- Cannot start recording without active monitoring
- Synchronized data capture with PID monitoring cycle
- Maintains data consistency across all features

### Error Handling

**Robust Error Management:**
- **Empty Session Protection** - Prevents export of empty datasets
- **File System Errors** - Graceful handling of save failures
- **Connection Loss Recovery** - Maintains session data integrity
- **User Cancellation** - Clean session termination

### Performance Optimization

**Efficient Operation:**
- **Memory Management** - Optimized storage for large datasets
- **Real-time Processing** - Minimal impact on monitoring performance
- **Background Export** - Non-blocking CSV generation
- **Scalable Design** - Handles extended recording sessions

---

## Use Cases

### Vehicle Performance Testing

**Track Day Analysis:**
- Record entire track session data
- Analyze acceleration, braking, and cornering
- Compare lap times with performance metrics
- Identify optimal shift points and driving patterns

### Diagnostic Troubleshooting

**Problem Identification:**
- Capture data during problem occurrence
- Compare normal vs. problematic operation
- Share data with mechanics or forums
- Track improvement after repairs

### Tuning and Modification

**Before/After Comparisons:**
- Baseline recording before modifications
- Post-modification performance analysis
- Quantify improvement or degradation
- Validate tuning changes

### Research and Development

**Engineering Applications:**
- Collect data for academic research
- Validate simulation models
- Support product development
- Professional testing and validation

---

## Best Practices

### Recording Strategy

**Planning Your Sessions:**
- Define specific objectives before recording
- Start recording before test conditions begin
- Maintain consistent monitoring intervals
- Document external conditions and variables

### Data Management

**Organizing Your Data:**
- Use descriptive filenames with dates and conditions
- Create folders for different test scenarios
- Backup important datasets regularly
- Document test conditions in external notes

### Analysis Preparation

**Optimizing for Analysis:**
- Record sufficient data points for statistical significance
- Include baseline and test conditions
- Reset min/max values at appropriate intervals
- Export promptly after recording sessions

### System Performance

**Maintaining Optimal Operation:**
- Monitor available disk space for exports
- Avoid extremely long recording sessions without breaks
- Regularly restart the application for memory optimization
- Verify OBD connection stability before important sessions

---

## Troubleshooting

### Common Issues

**Cannot Start Recording:**
```yaml
Problem: Start Recording button disabled
Solution: Ensure PID monitoring is active and connected
```

**Empty CSV Export:**
```yaml
Problem: Export shows "No data to export"
Solution: Complete at least one monitoring cycle before export
```

**Missing Data in Export:**
```yaml
Problem: Some PID columns are empty
Solution: Normal behavior for PIDs not available during recording
```

### Performance Issues

**Slow Recording Response:**
```yaml
Problem: Delayed session start/stop
Solution: Check OBD connection stability and reduce monitoring interval
```

**Large File Exports:**
```yaml
Problem: CSV files become very large
Solution: Export sessions in smaller time segments
```

### Data Quality

**Timestamp Accuracy:**
```yaml
Problem: Inconsistent timestamps
Solution: Maintain stable system time and avoid system hibernation
```

**Missing Data Points:**
```yaml
Problem: Gaps in recorded data
Solution: Verify continuous OBD connection during recording
```

---

*Ready to start logging your vehicle data? Navigate to the Live Data section and begin exploring your vehicle's performance with professional-grade data recording capabilities.*