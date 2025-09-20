# Advanced Alert System User Guide

## Overview

The GaugeForge Advanced Alert System provides comprehensive real-time monitoring and alerting capabilities for your vehicle's performance parameters. This system monitors both OBD-II PID values and system health metrics, providing configurable alerts with visual, audio, and logging notifications.

## Table of Contents

1. [Quick Start](#quick-start)
2. [Alert Types](#alert-types)
3. [Creating Alert Rules](#creating-alert-rules)
4. [Alert Management](#alert-management)
5. [Alert Lifecycle](#alert-lifecycle)
6. [Configuration](#configuration)
7. [Troubleshooting](#troubleshooting)
8. [API Reference](#api-reference)

## Quick Start

### 1. Accessing the Alert System

The Alert Management interface is integrated into the main GaugeForge GUI application:

1. Launch the GaugeForge GUI: `cd gui && npm start`
2. Navigate to the **Alerts** tab in the main interface
3. Click **"Create New Alert"** to begin setting up your first alert rule

### 2. Creating Your First Alert

**Example: High Engine RPM Warning**

1. Click **"Create PID Alert"**
2. Select PID: `010C (Engine RPM)`
3. Set Warning Threshold: `6000 RPM`
4. Set Critical Threshold: `7000 RPM`
5. Choose Condition: `Greater Than`
6. Set Cooldown Period: `5 seconds`
7. Enable Actions: Visual, Audio, Log
8. Click **"Save Alert Rule"**

Your alert is now active and will trigger when engine RPM exceeds the configured thresholds.

## Alert Types

### PID Value Alerts

Monitor any OBD-II or calculated PID value with configurable thresholds:

- **Engine Parameters**: RPM, temperature, pressure monitoring
- **Performance Metrics**: Speed, fuel flow, efficiency calculations
- **Custom PIDs**: Alerts on calculated/virtual PID values
- **Range Monitoring**: Values outside acceptable operating ranges

**Supported Threshold Conditions:**
- Greater Than: `value > threshold`
- Less Than: `value < threshold`
- Equal To: `value == threshold`
- Range: `min <= value <= max`

### System Health Alerts

Monitor GaugeForge system performance and operational status:

- **Memory Usage**: RAM and storage utilization
- **Update Rate Performance**: PID polling frequency
- **Communication Status**: OBD-II connection health
- **Processing Performance**: System response times

### Alert Priority Levels

- **Low**: Informational alerts for non-critical conditions
- **Normal**: Standard operational alerts
- **High**: Important conditions requiring attention
- **Critical**: Urgent alerts requiring immediate action

## Creating Alert Rules

### PID Alert Creation

```javascript
// Example: Creating a coolant temperature alert
const alertRule = {
    type: 'pid_value',
    pidCode: '0105',           // Engine Coolant Temperature
    description: 'High Coolant Temperature Alert',
    thresholds: {
        warning: 95,           // °C
        critical: 105          // °C
    },
    conditions: {
        warningCondition: 'greater_than',
        criticalCondition: 'greater_than'
    },
    cooldownPeriod: 10000,     // 10 seconds
    priority: 'high',
    actions: {
        visual: true,
        audio: true,
        log: true,
        notify: true
    }
};
```

### System Alert Creation

```javascript
// Example: System health monitoring alert
const systemAlert = {
    type: 'system',
    systemType: 'health',
    description: 'Low System Health Alert',
    conditions: {
        threshold: 75,         // Health percentage
        condition: 'less_than'
    },
    cooldownPeriod: 30000,     // 30 seconds
    priority: 'normal',
    actions: {
        visual: true,
        log: true
    }
};
```

### Advanced Configuration Options

#### Calculated PID Alerts

You can create alerts for calculated/virtual PIDs:

```javascript
// Example: Power-to-weight ratio alert
const powerAlert = {
    type: 'pid_value',
    pidCode: 'calc:power_to_weight',  // Calculated PID
    description: 'High Power to Weight Ratio',
    thresholds: {
        warning: 0.25,        // HP/lb
        critical: 0.30        // HP/lb
    },
    conditions: {
        warningCondition: 'greater_than',
        criticalCondition: 'greater_than'
    }
};
```

#### Multi-Condition Alerts

Create complex alert conditions using multiple thresholds:

```javascript
// Example: Engine load range monitoring
const loadAlert = {
    type: 'pid_value',
    pidCode: '0104',           // Calculated Engine Load
    description: 'Engine Load Range Monitor',
    thresholds: {
        minValue: 10,          // Minimum acceptable load
        maxValue: 85           // Maximum acceptable load
    },
    conditions: {
        condition: 'outside_range'  // Alert if load < 10% or > 85%
    }
};
```

## Alert Management

### Alert Dashboard

The Alert Management Dashboard provides:

- **Real-time Status**: Live view of active alerts
- **Alert Counter**: Number of active/resolved alerts
- **Priority Indicators**: Visual priority classification
- **Quick Actions**: Acknowledge, resolve, disable alerts

### Alert Actions

#### Acknowledgment

When an alert triggers, you can acknowledge it to:
- Stop audio notifications
- Mark as "seen" by operator
- Continue monitoring without repeated notifications
- Maintain alert in active state until resolved

#### Resolution

Resolve alerts when the underlying condition is fixed:
- Removes alert from active list
- Records resolution timestamp in history
- Allows alert rule to trigger again if condition recurs

#### Bulk Operations

Manage multiple alerts efficiently:
- Enable/disable multiple alert rules
- Acknowledge multiple active alerts
- Export alert configurations
- Import alert rule sets

### Alert History

Comprehensive logging of all alert activities:

- **Event Timeline**: Chronological alert history
- **Search & Filter**: Find specific alerts by type, PID, or date
- **Statistics**: Alert frequency and resolution time analysis
- **Export Data**: Export history for external analysis

## Alert Lifecycle

### 1. Rule Creation
Alert rules are created and stored in the system configuration.

### 2. Monitoring
Active rules continuously monitor their target PID or system metric.

### 3. Threshold Evaluation
Values are compared against configured thresholds using the specified conditions.

### 4. Alert Triggering
When thresholds are exceeded, alerts are generated with:
- Unique alert ID
- Timestamp of occurrence
- Context data (PID value, threshold, condition)
- Priority level assignment

### 5. Notification
Configured actions are executed:
- **Visual**: Dashboard indicators, status lights
- **Audio**: Alert tones, voice notifications
- **Logging**: System log entries
- **External**: Optional webhook or notification service calls

### 6. Cooldown Period
After triggering, alerts enter a cooldown period to prevent spam.

### 7. Acknowledgment (Optional)
Operators can acknowledge alerts to indicate awareness.

### 8. Resolution
Alerts are resolved when:
- Operator manually resolves them
- Automatic resolution conditions are met
- Alert rules are disabled

## Configuration

### YAML Configuration Example

```yaml
alertSystem:
  enabled: true
  maxActiveAlerts: 50
  maxHistoryEntries: 1000
  defaultCooldown: 5000
  
  rules:
    - id: high_rpm_alert
      type: pid_value
      pidCode: 010C
      description: High Engine RPM Alert
      thresholds:
        warning: 6000
        critical: 7000
      conditions:
        warningCondition: greater_than
        criticalCondition: greater_than
      cooldownPeriod: 5000
      priority: high
      actions:
        visual: true
        audio: true
        log: true
        notify: false
      enabled: true
      
    - id: system_health_alert
      type: system
      systemType: health
      description: System Health Monitor
      conditions:
        threshold: 75
        condition: less_than
      cooldownPeriod: 30000
      priority: normal
      actions:
        visual: true
        log: true
      enabled: true
```

### Environment Configuration

```javascript
// GUI Configuration
const alertConfig = {
    maxActiveAlerts: 50,
    maxHistoryEntries: 1000,
    updateInterval: 1000,      // 1 second
    autoResolveTimeout: 300000 // 5 minutes
};
```

## Troubleshooting

### Common Issues

#### Alert Not Triggering

**Problem**: Alert rule created but never triggers despite values exceeding threshold.

**Solutions**:
1. Verify PID is receiving data in Live Data Monitor
2. Check threshold values and conditions are correct
3. Ensure alert rule is enabled
4. Verify cooldown period hasn't prevented triggering

#### Too Many Alerts

**Problem**: Alert system generating excessive notifications.

**Solutions**:
1. Increase cooldown periods for frequently triggered alerts
2. Adjust threshold values to reduce sensitivity
3. Use acknowledge functionality to reduce noise
4. Consider using range-based conditions instead of simple thresholds

#### Alert History Not Saving

**Problem**: Alert events not appearing in history.

**Solutions**:
1. Check system disk space availability
2. Verify logging is enabled in alert actions
3. Ensure history size limits haven't been exceeded
4. Restart alert system if history corruption suspected

### Performance Optimization

#### High CPU Usage

- Reduce alert evaluation frequency
- Optimize calculated PID formulas
- Limit number of active alert rules
- Use efficient threshold conditions

#### Memory Usage

- Set reasonable history limits
- Regularly clean resolved alerts
- Optimize alert rule storage
- Monitor active alert counts

## API Reference

### Core Methods

#### Alert Creation
```javascript
// Create PID alert rule
createPIDAlert(config)

// Create system alert rule  
createSystemAlert(config)
```

#### Alert Management
```javascript
// Get all alert rules
getAlertRules()

// Get active alerts
getActiveAlerts()

// Acknowledge alert
acknowledgeAlert(alertId)

// Resolve alert
resolveAlert(alertId)

// Delete alert rule
deleteAlertRule(ruleId)
```

#### System Information
```javascript
// Get alert statistics
getAlertStatistics()

// Get system health status
getSystemHealth()

// Get alert history
getAlertHistory(filters)
```

### Event Handlers

```javascript
// Alert triggered event
alertManager.on('alertTriggered', (alert) => {
    console.log('Alert triggered:', alert);
});

// Alert acknowledged event
alertManager.on('alertAcknowledged', (alertId) => {
    console.log('Alert acknowledged:', alertId);
});

// Alert resolved event
alertManager.on('alertResolved', (alertId) => {
    console.log('Alert resolved:', alertId);
});
```

## Best Practices

### Alert Rule Design

1. **Use Appropriate Thresholds**: Set realistic warning and critical levels based on normal operating ranges
2. **Configure Cooldown Periods**: Prevent alert spam with appropriate cooldown intervals
3. **Choose Relevant Actions**: Enable notifications that match alert importance
4. **Test Alert Rules**: Verify alerts trigger correctly under test conditions

### Performance Considerations

1. **Limit Active Rules**: Keep number of active alert rules reasonable for your system
2. **Optimize Evaluation**: Use efficient threshold conditions and PID selections
3. **Manage History**: Regularly clean old alert history to maintain performance
4. **Monitor Resource Usage**: Watch CPU and memory usage with many active alerts

### Operational Guidelines

1. **Regular Review**: Periodically review and update alert thresholds
2. **Documentation**: Maintain documentation of alert configurations
3. **Backup Configurations**: Export alert configurations for backup
4. **Training**: Ensure operators understand alert acknowledgment and resolution procedures

---

For additional support and advanced configuration options, refer to the main GaugeForge documentation or visit the project repository.