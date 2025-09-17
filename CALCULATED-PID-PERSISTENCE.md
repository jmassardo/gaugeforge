# Calculated PID Persistence Feature

## Overview
GaugeForge now supports **persistent calculated PIDs** - custom formulas are automatically saved with your configuration files and restored when configurations are loaded. This makes calculated PIDs a first-class feature that persists across application sessions and can be shared between configurations.

## How It Works

### Configuration File Structure
Calculated PIDs are stored in the configuration YAML under the `calculatedPids` section:

```yaml
calculatedPids:
  - id: fuel_economy_mpg
    name: Fuel Economy (MPG)
    description: Real-time fuel economy calculation
    category: fuel
    type: CALCULATION
    formula: (speed_mph * 14.7) / maf_rate
    inputs:
      - name: speed_mph
        pid: "010D"
        description: Vehicle speed in MPH
        unit: mph
        scaling: 1
      - name: maf_rate
        pid: "0110" 
        description: Mass airflow rate in g/s
        unit: g/s
        scaling: 1
    output:
      unit: mpg
      minValue: 0
      maxValue: 50
      precision: 1
    metadata:
      author: GaugeForge
      version: 1.0.0
      created: "2025-09-16T12:00:00Z"
      isCommon: false
```

### Automatic Save/Load Process

**When Saving Configurations:**
1. The system automatically collects all current calculated PIDs
2. PIDs are serialized into the configuration object
3. Configuration is saved to YAML with calculated PIDs included
4. All PID definitions, formulas, and metadata are preserved

**When Loading Configurations:**
1. Configuration is loaded from YAML file
2. Any `calculatedPids` section is automatically detected
3. Calculated PIDs are restored to the backend system
4. PIDs immediately become available in all dropdowns
5. Gauges can reference calculated PIDs using `calc:pid_id` format

## Benefits

### ✅ **Session Persistence**
- Calculated PIDs survive application restarts
- No need to recreate custom formulas each time
- Seamless workflow continuation

### ✅ **Configuration Sharing**
- Share configurations with calculated PIDs included
- Team collaboration on custom formulas
- Vehicle-specific PID libraries

### ✅ **Version Control**
- YAML files can be tracked in Git
- History of calculated PID evolution
- Easy rollback of formula changes

### ✅ **Backup & Recovery**
- Configuration files serve as backup
- Easy recovery of lost custom PIDs
- No separate PID management needed

## Usage Examples

### Example 1: Vehicle-Specific Performance Pack
```yaml
# config-performance-honda.yaml
calculatedPids:
  - id: vtec_engagement
    name: VTEC Engagement
    formula: rpm > 5500 ? 1 : 0
    # ... complete definition
    
  - id: power_to_weight
    name: Power to Weight Ratio  
    formula: calculated_hp / vehicle_weight_lbs
    # ... complete definition
```

### Example 2: Fuel Economy Suite
```yaml
calculatedPids:
  - id: instant_mpg
    name: Instant MPG
    formula: (speed_mph * 14.7) / maf_gps
    
  - id: trip_mpg
    name: Trip Average MPG
    formula: total_distance / total_fuel_used
    
  - id: fuel_cost_per_mile
    name: Fuel Cost Per Mile
    formula: (fuel_price_per_gallon / instant_mpg)
```

## Implementation Details

### Backend Integration
- `includeCalculatedPidsInConfig()` - Collects PIDs before saving
- `loadCalculatedPidsFromConfig()` - Restores PIDs after loading
- `clearAllCalculatedPIDs()` - Cleans up before loading new configuration

### Frontend Integration  
- Automatic inclusion during `updateConfigFromForm()`
- Seamless loading during `loadConfiguration()`
- No user intervention required

### Error Handling
- Graceful handling of missing or invalid calculated PIDs
- Non-blocking save operation if PID collection fails
- Automatic fallback to empty array if no calculated PIDs exist

## File Examples

See the included example configurations:
- `examples/config-with-calculated-pids.yaml` - Full demonstration
- `examples/config-default.yaml` - Empty calculated PIDs structure
- All example files now include `calculatedPids: []` for consistency

## Testing

The persistence feature includes comprehensive tests:
- `test-persistence.js` - Basic persistence workflow validation
- `test-end-to-end-persistence.js` - Complete save/load/verify cycle
- Integration tests verify data integrity and gauge references

## Conclusion

With persistent calculated PIDs, GaugeForge transforms from a static configuration tool into a dynamic, extensible platform. Users can build libraries of custom formulas, share vehicle-specific enhancements, and create sophisticated dashboards that persist across sessions.

The implementation is seamless, automatic, and backward-compatible - existing configurations work unchanged, while new configurations automatically support calculated PID persistence.