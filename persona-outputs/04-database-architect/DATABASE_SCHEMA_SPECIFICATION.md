# GaugeForge Database Schema Specification
**Version:** 1.0  
**Date:** December 2024  
**Database Architect:** Database Architecture Analysis  

## Schema Overview

This document defines the complete database schema for GaugeForge's transition from YAML-based configuration to a robust SQLite database architecture. The schema is designed for performance, scalability, and data integrity while maintaining backward compatibility with existing configurations.

---

## 1. Core Entity Tables

### 1.1 Vehicles Table
```sql
-- Vehicle identification and specifications
CREATE TABLE vehicles (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    make VARCHAR(50) NOT NULL,
    model VARCHAR(50) NOT NULL,
    year_start INTEGER NOT NULL,
    year_end INTEGER NOT NULL,
    engine_code VARCHAR(20),
    engine_type VARCHAR(100),
    displacement_liters DECIMAL(3,1),
    cylinders INTEGER,
    fuel_type ENUM('gasoline', 'diesel', 'hybrid', 'electric') DEFAULT 'gasoline',
    transmission_type VARCHAR(50),
    obd_protocol VARCHAR(20) DEFAULT 'OBD-II',
    can_protocol VARCHAR(20),
    market_region VARCHAR(10) DEFAULT 'US',
    vin_pattern VARCHAR(50),
    manufacturer_code VARCHAR(10),
    
    -- Metadata
    description TEXT,
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    
    -- Constraints
    UNIQUE(make, model, year_start, year_end, engine_code),
    CHECK (year_start >= 1980 AND year_start <= year_end),
    CHECK (year_end >= year_start AND year_end <= 2030),
    
    -- Indices
    INDEX idx_vehicles_make_model (make, model),
    INDEX idx_vehicles_years (year_start, year_end),
    INDEX idx_vehicles_engine (engine_code),
    INDEX idx_vehicles_market (market_region)
);
```

### 1.2 PID Definitions Table
```sql
-- Comprehensive PID database with enhanced metadata
CREATE TABLE pid_definitions (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    code VARCHAR(10) NOT NULL UNIQUE,
    name VARCHAR(100) NOT NULL,
    description TEXT,
    long_description TEXT,
    
    -- Data specifications
    unit VARCHAR(20),
    formula TEXT NOT NULL,
    response_bytes INTEGER DEFAULT 1,
    min_value DECIMAL(12,4),
    max_value DECIMAL(12,4),
    precision_digits INTEGER DEFAULT 2,
    
    -- OBD protocol information
    obd_mode INTEGER DEFAULT 1,
    parameter_id VARCHAR(10),
    supported_protocols JSON, -- ["ISO15031", "SAE-J1979", "ISO27145"]
    
    -- Performance and update characteristics
    update_rate ENUM('slow', 'medium', 'fast', 'critical') DEFAULT 'medium',
    polling_priority INTEGER DEFAULT 100,
    data_type ENUM('integer', 'decimal', 'boolean', 'bitfield', 'string') DEFAULT 'decimal',
    
    -- Classification
    category VARCHAR(50),
    subcategory VARCHAR(50),
    system_group VARCHAR(50), -- Engine, Transmission, Emissions, etc.
    manufacturer VARCHAR(50) DEFAULT 'universal',
    
    -- Validation and error handling
    validation_regex VARCHAR(200),
    error_detection_formula TEXT,
    quality_check_rules JSON,
    
    -- Diagnostic information  
    freeze_frame_supported BOOLEAN DEFAULT FALSE,
    dtc_correlation JSON, -- Related diagnostic codes
    
    -- Metadata
    source VARCHAR(100), -- Standard document reference
    revision VARCHAR(20) DEFAULT '1.0',
    deprecated BOOLEAN DEFAULT FALSE,
    replacement_pid_id INTEGER,
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    
    -- Foreign keys
    FOREIGN KEY (replacement_pid_id) REFERENCES pid_definitions(id),
    
    -- Constraints
    CHECK (response_bytes > 0 AND response_bytes <= 8),
    CHECK (obd_mode BETWEEN 1 AND 9),
    CHECK (polling_priority >= 1 AND polling_priority <= 1000),
    
    -- Indices
    INDEX idx_pid_code (code),
    INDEX idx_pid_manufacturer (manufacturer),
    INDEX idx_pid_category (category, subcategory),
    INDEX idx_pid_system_group (system_group),
    INDEX idx_pid_update_rate (update_rate, polling_priority),
    INDEX idx_pid_name_search (name),
    FULLTEXT KEY idx_pid_description (description, long_description)
);
```

### 1.3 Vehicle PID Compatibility Matrix
```sql
-- Many-to-many relationship between vehicles and PIDs
CREATE TABLE vehicle_pid_compatibility (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    vehicle_id INTEGER NOT NULL,
    pid_id INTEGER NOT NULL,
    
    -- Compatibility information
    compatibility_status ENUM('supported', 'partial', 'unsupported', 'unknown') DEFAULT 'unknown',
    tested_confirmed BOOLEAN DEFAULT FALSE,
    confidence_level ENUM('low', 'medium', 'high') DEFAULT 'medium',
    
    -- Version and requirement information
    firmware_version_min VARCHAR(20),
    firmware_version_max VARCHAR(20),
    ecu_requirements JSON, -- Required ECU modules
    
    -- Performance characteristics for this vehicle
    response_time_ms INTEGER,
    data_quality_score DECIMAL(3,2), -- 0.00 to 1.00
    polling_frequency_hz DECIMAL(5,2),
    
    -- Testing and validation
    test_date DATE,
    test_conditions TEXT,
    test_results JSON,
    validated_by VARCHAR(100),
    
    -- Additional metadata
    notes TEXT,
    issue_description TEXT,
    workaround_formula TEXT,
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    
    -- Foreign keys
    FOREIGN KEY (vehicle_id) REFERENCES vehicles(id) ON DELETE CASCADE,
    FOREIGN KEY (pid_id) REFERENCES pid_definitions(id) ON DELETE CASCADE,
    
    -- Constraints
    UNIQUE(vehicle_id, pid_id),
    CHECK (confidence_level IN ('low', 'medium', 'high')),
    CHECK (data_quality_score >= 0.0 AND data_quality_score <= 1.0),
    
    -- Indices
    INDEX idx_compatibility_vehicle (vehicle_id, compatibility_status),
    INDEX idx_compatibility_pid (pid_id, compatibility_status),
    INDEX idx_compatibility_tested (tested_confirmed, test_date),
    INDEX idx_compatibility_quality (data_quality_score DESC)
);
```

---

## 2. Configuration Management Tables

### 2.1 Configurations Table
```sql
-- Version-controlled configuration management
CREATE TABLE configurations (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    name VARCHAR(100) NOT NULL,
    description TEXT,
    vehicle_id INTEGER,
    
    -- Version control
    config_version VARCHAR(20) DEFAULT '1.0',
    parent_config_id INTEGER, -- For forking/branching
    version_tag VARCHAR(50),
    
    -- Configuration data
    config_data JSON NOT NULL, -- Complete YAML configuration as JSON
    config_schema_version VARCHAR(10) DEFAULT '1.1',
    config_checksum VARCHAR(64) NOT NULL, -- SHA-256 hash for integrity
    compressed_data BLOB, -- Compressed config for large configurations
    
    -- Classification
    configuration_type ENUM('user', 'template', 'system', 'example') DEFAULT 'user',
    complexity_level ENUM('basic', 'intermediate', 'advanced', 'expert') DEFAULT 'basic',
    target_audience ENUM('beginner', 'hobbyist', 'professional', 'developer') DEFAULT 'hobbyist',
    
    -- Status and lifecycle
    is_active BOOLEAN DEFAULT TRUE,
    is_validated BOOLEAN DEFAULT FALSE,
    validation_errors JSON,
    deployment_status ENUM('draft', 'testing', 'production', 'archived') DEFAULT 'draft',
    
    -- Hardware requirements
    required_arduino_model VARCHAR(50),
    min_pins_required INTEGER,
    max_current_ma INTEGER,
    i2c_expansion_required BOOLEAN DEFAULT FALSE,
    
    -- Performance characteristics
    estimated_update_rate_hz DECIMAL(5,2),
    memory_usage_bytes INTEGER,
    cpu_utilization_percent DECIMAL(5,2),
    
    -- Usage tracking
    download_count INTEGER DEFAULT 0,
    last_downloaded_at TIMESTAMP,
    rating_average DECIMAL(3,2), -- 0.00 to 5.00
    rating_count INTEGER DEFAULT 0,
    
    -- Metadata
    created_by VARCHAR(100),
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    published_at TIMESTAMP,
    
    -- Foreign keys
    FOREIGN KEY (vehicle_id) REFERENCES vehicles(id) ON DELETE SET NULL,
    FOREIGN KEY (parent_config_id) REFERENCES configurations(id),
    
    -- Constraints
    CHECK (rating_average >= 0.0 AND rating_average <= 5.0),
    CHECK (cpu_utilization_percent >= 0.0 AND cpu_utilization_percent <= 100.0),
    
    -- Indices
    INDEX idx_config_name (name),
    INDEX idx_config_vehicle (vehicle_id),
    INDEX idx_config_type (configuration_type, is_active),
    INDEX idx_config_created (created_at),
    INDEX idx_config_version (config_version),
    INDEX idx_config_rating (rating_average DESC, rating_count DESC)
);
```

### 2.2 Gauges Table
```sql
-- Individual gauge definitions within configurations
CREATE TABLE gauges (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    configuration_id INTEGER NOT NULL,
    
    -- Basic gauge information
    name VARCHAR(100) NOT NULL,
    display_name VARCHAR(50),
    description TEXT,
    
    -- Gauge type and layout
    gauge_type ENUM('single', 'dual-top', 'dual-right', 'dual-bottom', 'quad') DEFAULT 'single',
    position INTEGER NOT NULL,
    size_category ENUM('small', 'medium', 'large') DEFAULT 'medium',
    
    -- Data source
    pid_id INTEGER,
    calculated_pid_id INTEGER,
    data_source_type ENUM('obd_pid', 'calculated_pid', 'manual_input', 'sensor') DEFAULT 'obd_pid',
    
    -- Display configuration
    unit VARCHAR(20),
    display_unit VARCHAR(20), -- May differ from PID unit due to conversion
    min_value DECIMAL(12,4),
    max_value DECIMAL(12,4),
    display_precision INTEGER DEFAULT 1,
    
    -- Scaling and conversion
    scaling_factor DECIMAL(12,6) DEFAULT 1.0,
    scaling_offset DECIMAL(12,4) DEFAULT 0.0,
    conversion_formula TEXT,
    
    -- Pin assignments (X27 stepper motor)
    pin_assignments JSON NOT NULL, -- {"a1": 2, "a2": 3, "b1": 4, "b2": 5}
    pin_validation_status ENUM('valid', 'conflict', 'invalid', 'unknown') DEFAULT 'unknown',
    
    -- Motor characteristics
    steps_per_revolution INTEGER DEFAULT 940,
    gear_ratio DECIMAL(6,4) DEFAULT 1.0,
    sweep_angle_degrees INTEGER DEFAULT 315,
    zero_position_degrees INTEGER DEFAULT 0,
    
    -- Performance settings
    update_frequency_hz DECIMAL(5,2) DEFAULT 10.0,
    smoothing_factor DECIMAL(4,3) DEFAULT 0.1, -- Low-pass filter coefficient
    response_damping DECIMAL(4,3) DEFAULT 0.05,
    
    -- Visual appearance
    needle_color VARCHAR(20) DEFAULT 'white',
    illumination_color VARCHAR(20) DEFAULT 'white',
    brightness_level INTEGER DEFAULT 100, -- 0-100%
    dimming_enabled BOOLEAN DEFAULT TRUE,
    
    -- Alert and warning integration
    warning_thresholds JSON, -- {"low": 10, "high": 90}
    alert_behavior JSON, -- Visual/audio alert configuration
    
    -- Status and control
    is_enabled BOOLEAN DEFAULT TRUE,
    calibration_required BOOLEAN DEFAULT FALSE,
    calibration_data JSON,
    last_calibrated_at TIMESTAMP,
    
    -- Metadata
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    
    -- Foreign keys
    FOREIGN KEY (configuration_id) REFERENCES configurations(id) ON DELETE CASCADE,
    FOREIGN KEY (pid_id) REFERENCES pid_definitions(id) ON DELETE SET NULL,
    FOREIGN KEY (calculated_pid_id) REFERENCES calculated_pids(id) ON DELETE SET NULL,
    
    -- Constraints
    CHECK (position > 0),
    CHECK (brightness_level >= 0 AND brightness_level <= 100),
    CHECK (update_frequency_hz > 0 AND update_frequency_hz <= 100),
    CHECK (
        (pid_id IS NOT NULL AND calculated_pid_id IS NULL) OR
        (pid_id IS NULL AND calculated_pid_id IS NOT NULL)
    ),
    
    -- Indices
    INDEX idx_gauge_config (configuration_id, position),
    INDEX idx_gauge_pid (pid_id),
    INDEX idx_gauge_calc_pid (calculated_pid_id),
    INDEX idx_gauge_type (gauge_type, size_category),
    INDEX idx_gauge_enabled (is_enabled, configuration_id)
);
```

---

## 3. Advanced PID System Tables

### 3.1 Calculated PIDs Table
```sql
-- Formula-based virtual PIDs for advanced calculations
CREATE TABLE calculated_pids (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    
    -- Basic information
    name VARCHAR(100) NOT NULL,
    display_name VARCHAR(50),
    description TEXT,
    long_description TEXT,
    
    -- Formula definition
    formula TEXT NOT NULL,
    formula_type ENUM('arithmetic', 'conditional', 'lookup', 'statistical', 'trigonometric') DEFAULT 'arithmetic',
    formula_language ENUM('javascript', 'sql', 'mathjs', 'python') DEFAULT 'javascript',
    compiled_formula BLOB, -- Pre-compiled formula for performance
    
    -- Output specifications
    output_unit VARCHAR(20),
    output_precision INTEGER DEFAULT 2,
    output_min DECIMAL(12,4),
    output_max DECIMAL(12,4),
    output_data_type ENUM('integer', 'decimal', 'boolean', 'string') DEFAULT 'decimal',
    
    -- Execution control
    evaluation_priority INTEGER DEFAULT 100,
    execution_timeout_ms INTEGER DEFAULT 10,
    max_execution_frequency_hz DECIMAL(5,2) DEFAULT 10.0,
    
    -- Dependencies
    depends_on_pids JSON, -- Array of PID IDs
    depends_on_calculated_pids JSON, -- Array of calculated PID IDs  
    dependency_timeout_ms INTEGER DEFAULT 1000,
    
    -- Error handling
    error_handling_strategy ENUM('fail', 'default_value', 'last_known', 'interpolate') DEFAULT 'last_known',
    default_value DECIMAL(12,4),
    validation_rules JSON,
    
    -- Performance tracking
    execution_stats JSON, -- {"avg_time_ms": 2.5, "success_rate": 0.99}
    cache_ttl_ms INTEGER DEFAULT 100, -- Time-to-live for cached results
    
    -- Classification
    category VARCHAR(50),
    complexity_level ENUM('basic', 'intermediate', 'advanced') DEFAULT 'basic',
    
    -- Status and lifecycle
    is_active BOOLEAN DEFAULT TRUE,
    is_validated BOOLEAN DEFAULT FALSE,
    validation_test_cases JSON,
    
    -- Metadata
    author VARCHAR(100),
    version VARCHAR(20) DEFAULT '1.0',
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    
    -- Constraints
    CHECK (evaluation_priority >= 1 AND evaluation_priority <= 1000),
    CHECK (execution_timeout_ms > 0 AND execution_timeout_ms <= 1000),
    CHECK (max_execution_frequency_hz > 0),
    
    -- Indices
    INDEX idx_calc_pid_name (name),
    INDEX idx_calc_pid_priority (evaluation_priority),
    INDEX idx_calc_pid_category (category),
    INDEX idx_calc_pid_active (is_active, is_validated),
    FULLTEXT KEY idx_calc_pid_desc (description, long_description)
);
```

### 3.2 Formula Dependencies Table
```sql
-- Explicit dependency tracking for calculated PIDs
CREATE TABLE formula_dependencies (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    calculated_pid_id INTEGER NOT NULL,
    
    -- Dependency target (one must be non-null)
    depends_on_pid_id INTEGER,
    depends_on_calculated_pid_id INTEGER,
    
    -- Dependency characteristics
    dependency_type ENUM('required', 'optional', 'conditional', 'fallback') DEFAULT 'required',
    dependency_role VARCHAR(50), -- 'input', 'validator', 'fallback', etc.
    
    -- Execution order and priority
    execution_order INTEGER DEFAULT 1,
    priority INTEGER DEFAULT 100,
    
    -- Conditional dependency
    condition_formula TEXT, -- When this dependency is needed
    
    -- Performance and reliability
    timeout_ms INTEGER DEFAULT 100,
    retry_attempts INTEGER DEFAULT 1,
    fallback_value DECIMAL(12,4),
    
    -- Metadata
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    
    -- Foreign keys
    FOREIGN KEY (calculated_pid_id) REFERENCES calculated_pids(id) ON DELETE CASCADE,
    FOREIGN KEY (depends_on_pid_id) REFERENCES pid_definitions(id) ON DELETE CASCADE,
    FOREIGN KEY (depends_on_calculated_pid_id) REFERENCES calculated_pids(id) ON DELETE CASCADE,
    
    -- Constraints
    CHECK (
        (depends_on_pid_id IS NOT NULL AND depends_on_calculated_pid_id IS NULL) OR
        (depends_on_pid_id IS NULL AND depends_on_calculated_pid_id IS NOT NULL)
    ),
    CHECK (execution_order > 0),
    CHECK (priority >= 1 AND priority <= 1000),
    
    -- Indices
    INDEX idx_dep_calc_pid (calculated_pid_id, execution_order),
    INDEX idx_dep_source_pid (depends_on_pid_id),
    INDEX idx_dep_source_calc_pid (depends_on_calculated_pid_id),
    INDEX idx_dep_type (dependency_type, priority)
);
```

---

## 4. Time-Series and Historical Data

### 4.1 Readings Table (Partitioned)
```sql
-- Time-series OBD data storage with partitioning strategy
CREATE TABLE readings (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    
    -- Data source identification
    pid_id INTEGER,
    calculated_pid_id INTEGER,
    
    -- Session and context
    vehicle_session_id VARCHAR(50) NOT NULL,
    configuration_id INTEGER,
    
    -- Raw and processed data
    raw_value VARCHAR(50),
    processed_value DECIMAL(12,4),
    unit VARCHAR(20),
    
    -- Data quality and validation
    data_quality_score DECIMAL(3,2) DEFAULT 1.0, -- 0.00 to 1.00
    validation_status ENUM('valid', 'suspect', 'invalid', 'estimated') DEFAULT 'valid',
    error_flags JSON,
    
    -- Source and processing information
    source_type ENUM('obd', 'calculated', 'manual', 'estimated', 'interpolated') DEFAULT 'obd',
    processing_method VARCHAR(50),
    processing_time_ms DECIMAL(6,3),
    
    -- Timing information
    timestamp TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    obd_timestamp TIMESTAMP, -- Original OBD timestamp if different
    processing_timestamp TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    
    -- Contextual metadata
    engine_state JSON, -- RPM, load, temp at time of reading
    vehicle_state JSON, -- Speed, gear, etc.
    environmental_data JSON, -- Outside temp, humidity, etc.
    
    -- Additional data fields
    metadata JSON,
    tags JSON, -- For custom labeling
    
    -- Foreign keys
    FOREIGN KEY (pid_id) REFERENCES pid_definitions(id) ON DELETE SET NULL,
    FOREIGN KEY (calculated_pid_id) REFERENCES calculated_pids(id) ON DELETE SET NULL,
    FOREIGN KEY (configuration_id) REFERENCES configurations(id) ON DELETE SET NULL,
    
    -- Constraints
    CHECK (data_quality_score >= 0.0 AND data_quality_score <= 1.0),
    CHECK (
        (pid_id IS NOT NULL AND calculated_pid_id IS NULL) OR
        (pid_id IS NULL AND calculated_pid_id IS NOT NULL)
    ),
    
    -- Indices for time-series performance
    INDEX idx_readings_pid_time (pid_id, timestamp DESC),
    INDEX idx_readings_calc_pid_time (calculated_pid_id, timestamp DESC),
    INDEX idx_readings_session_time (vehicle_session_id, timestamp DESC),
    INDEX idx_readings_timestamp (timestamp DESC),
    INDEX idx_readings_quality (data_quality_score, validation_status)
);
```

### 4.2 Vehicle Sessions Table
```sql
-- Tracking individual vehicle monitoring sessions
CREATE TABLE vehicle_sessions (
    id VARCHAR(50) PRIMARY KEY, -- UUID
    configuration_id INTEGER NOT NULL,
    vehicle_id INTEGER,
    
    -- Session information
    session_name VARCHAR(100),
    session_type ENUM('diagnostic', 'monitoring', 'testing', 'racing') DEFAULT 'monitoring',
    
    -- Timing
    started_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    ended_at TIMESTAMP,
    duration_seconds INTEGER,
    
    -- Data collection statistics
    total_readings INTEGER DEFAULT 0,
    unique_pids_monitored INTEGER DEFAULT 0,
    data_quality_average DECIMAL(3,2),
    
    -- Session context
    driver_id VARCHAR(50),
    location_data JSON, -- GPS coordinates, route info
    weather_conditions JSON,
    vehicle_condition TEXT,
    
    -- Performance metrics
    max_readings_per_second DECIMAL(6,2),
    avg_readings_per_second DECIMAL(6,2),
    error_count INTEGER DEFAULT 0,
    
    -- Status
    session_status ENUM('active', 'completed', 'aborted', 'error') DEFAULT 'active',
    completion_reason TEXT,
    
    -- Metadata
    notes TEXT,
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    
    -- Foreign keys
    FOREIGN KEY (configuration_id) REFERENCES configurations(id),
    FOREIGN KEY (vehicle_id) REFERENCES vehicles(id),
    
    -- Indices
    INDEX idx_sessions_config (configuration_id),
    INDEX idx_sessions_vehicle (vehicle_id),
    INDEX idx_sessions_started (started_at DESC),
    INDEX idx_sessions_status (session_status, started_at DESC)
);
```

---

## 5. Diagnostic and Error Handling

### 5.1 DTC Codes Table
```sql
-- Comprehensive Diagnostic Trouble Code database
CREATE TABLE dtc_codes (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    code VARCHAR(10) NOT NULL UNIQUE,
    
    -- Basic information
    name VARCHAR(200) NOT NULL,
    description TEXT,
    long_description TEXT,
    
    -- Classification
    code_type ENUM('P', 'C', 'B', 'U') NOT NULL, -- Powertrain, Chassis, Body, Network
    system_category VARCHAR(50),
    severity_level ENUM('low', 'moderate', 'high', 'critical') DEFAULT 'moderate',
    
    -- Manufacturer and compatibility
    manufacturer VARCHAR(50) DEFAULT 'universal',
    applicable_years JSON, -- Year ranges
    applicable_models JSON, -- Vehicle models
    
    -- Diagnostic information
    freeze_frame_required BOOLEAN DEFAULT FALSE,
    monitor_required ENUM('none', 'continuous', 'non_continuous') DEFAULT 'none',
    trip_type ENUM('single', 'two_trip', 'continuous') DEFAULT 'two_trip',
    
    -- Causes and symptoms
    common_causes JSON, -- Array of common causes
    symptoms JSON, -- Array of symptoms
    diagnostic_steps JSON, -- Step-by-step diagnostic procedure
    repair_procedures JSON, -- Repair instructions
    
    -- Related information
    related_pids JSON, -- PIDs to monitor
    related_dtcs JSON, -- Related DTC codes
    component_tests JSON, -- Component test procedures
    
    -- Maintenance and cost
    estimated_repair_time_hours DECIMAL(4,2),
    estimated_cost_min INTEGER,
    estimated_cost_max INTEGER,
    required_tools JSON,
    required_parts JSON,
    
    -- Status and metadata
    is_active BOOLEAN DEFAULT TRUE,
    last_updated TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    source VARCHAR(100),
    revision VARCHAR(20) DEFAULT '1.0',
    
    -- Constraints
    CHECK (code_type IN ('P', 'C', 'B', 'U')),
    CHECK (severity_level IN ('low', 'moderate', 'high', 'critical')),
    
    -- Indices
    INDEX idx_dtc_code (code),
    INDEX idx_dtc_type_severity (code_type, severity_level),
    INDEX idx_dtc_manufacturer (manufacturer),
    INDEX idx_dtc_category (system_category),
    FULLTEXT KEY idx_dtc_search (name, description, long_description)
);
```

### 5.2 Error Log Table
```sql
-- System error and event logging
CREATE TABLE error_log (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    
    -- Error classification
    error_type ENUM('system', 'database', 'obd', 'calculation', 'hardware', 'network') NOT NULL,
    severity ENUM('debug', 'info', 'warning', 'error', 'critical') NOT NULL,
    error_code VARCHAR(20),
    
    -- Error details
    message TEXT NOT NULL,
    stack_trace TEXT,
    context_data JSON,
    
    -- Source information
    source_component VARCHAR(100),
    source_function VARCHAR(100),
    source_file VARCHAR(200),
    source_line INTEGER,
    
    -- Session context
    session_id VARCHAR(50),
    configuration_id INTEGER,
    user_id VARCHAR(50),
    
    -- Occurrence tracking
    occurrence_count INTEGER DEFAULT 1,
    first_occurrence TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    last_occurrence TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    
    -- Resolution tracking
    resolved BOOLEAN DEFAULT FALSE,
    resolution_notes TEXT,
    resolved_at TIMESTAMP,
    resolved_by VARCHAR(50),
    
    -- Metadata
    timestamp TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    
    -- Foreign keys
    FOREIGN KEY (configuration_id) REFERENCES configurations(id),
    
    -- Indices
    INDEX idx_error_type_severity (error_type, severity),
    INDEX idx_error_timestamp (timestamp DESC),
    INDEX idx_error_session (session_id),
    INDEX idx_error_resolved (resolved, severity),
    FULLTEXT KEY idx_error_message (message)
);
```

---

## 6. User Management and Security

### 6.1 User Profiles Table
```sql
-- User accounts and preferences
CREATE TABLE user_profiles (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    username VARCHAR(50) UNIQUE NOT NULL,
    
    -- Authentication
    email_encrypted BLOB,
    password_hash VARCHAR(255), -- bcrypt hash
    api_key_hash VARCHAR(64), -- SHA-256 hash
    
    -- Profile information
    display_name VARCHAR(100),
    profile_picture_url VARCHAR(500),
    bio TEXT,
    
    -- User preferences (encrypted)
    preferences_encrypted BLOB, -- JSON preferences, encrypted
    ui_theme VARCHAR(20) DEFAULT 'automotive-dark',
    default_units ENUM('metric', 'imperial') DEFAULT 'imperial',
    
    -- Access control
    role_id INTEGER NOT NULL,
    is_active BOOLEAN DEFAULT TRUE,
    email_verified BOOLEAN DEFAULT FALSE,
    account_locked BOOLEAN DEFAULT FALSE,
    
    -- Activity tracking
    last_login_at TIMESTAMP,
    login_count INTEGER DEFAULT 0,
    configurations_created INTEGER DEFAULT 0,
    
    -- Metadata
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    
    -- Foreign keys
    FOREIGN KEY (role_id) REFERENCES user_roles(id),
    
    -- Indices
    INDEX idx_user_username (username),
    INDEX idx_user_role (role_id, is_active),
    INDEX idx_user_last_login (last_login_at DESC)
);
```

### 6.2 User Roles Table
```sql
-- Role-Based Access Control
CREATE TABLE user_roles (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    role_name VARCHAR(50) UNIQUE NOT NULL,
    display_name VARCHAR(100),
    description TEXT,
    
    -- Permissions (JSON structure)
    permissions JSON NOT NULL,
    
    -- Role hierarchy
    parent_role_id INTEGER,
    permission_level INTEGER DEFAULT 100, -- Lower = more permissions
    
    -- Status
    is_active BOOLEAN DEFAULT TRUE,
    is_system_role BOOLEAN DEFAULT FALSE, -- Cannot be deleted
    
    -- Metadata
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    
    -- Foreign keys
    FOREIGN KEY (parent_role_id) REFERENCES user_roles(id),
    
    -- Indices
    INDEX idx_role_name (role_name),
    INDEX idx_role_level (permission_level)
);
```

---

## 7. Audit and Monitoring

### 7.1 Audit Log Table
```sql
-- Comprehensive audit trail for data changes
CREATE TABLE audit_log (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    
    -- Operation details
    table_name VARCHAR(50) NOT NULL,
    record_id VARCHAR(50) NOT NULL,
    action ENUM('INSERT', 'UPDATE', 'DELETE', 'SELECT') NOT NULL,
    
    -- Data changes
    old_values JSON,
    new_values JSON,
    changed_fields JSON, -- Array of field names that changed
    
    -- User and session context
    user_id VARCHAR(50),
    session_id VARCHAR(50),
    ip_address VARCHAR(45),
    user_agent TEXT,
    
    -- Change tracking
    change_reason TEXT,
    business_context VARCHAR(100),
    
    -- Performance impact
    execution_time_ms DECIMAL(8,3),
    affected_rows INTEGER,
    
    -- Metadata
    timestamp TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    
    -- Constraints
    CHECK (action IN ('INSERT', 'UPDATE', 'DELETE', 'SELECT')),
    
    -- Indices
    INDEX idx_audit_table_record (table_name, record_id),
    INDEX idx_audit_user (user_id, timestamp DESC),
    INDEX idx_audit_session (session_id),
    INDEX idx_audit_timestamp (timestamp DESC),
    INDEX idx_audit_action (action, table_name)
);
```

### 7.2 Performance Metrics Table
```sql
-- System performance monitoring
CREATE TABLE performance_metrics (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    
    -- Metric identification
    metric_name VARCHAR(100) NOT NULL,
    metric_category VARCHAR(50),
    
    -- Metric data
    value_numeric DECIMAL(15,4),
    value_text VARCHAR(500),
    unit VARCHAR(20),
    
    -- Context information
    component VARCHAR(100),
    configuration_id INTEGER,
    session_id VARCHAR(50),
    
    -- Aggregation information
    aggregation_type ENUM('instant', 'average', 'sum', 'max', 'min', 'count') DEFAULT 'instant',
    time_window_seconds INTEGER,
    sample_count INTEGER,
    
    -- Metadata
    timestamp TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    
    -- Foreign keys
    FOREIGN KEY (configuration_id) REFERENCES configurations(id),
    
    -- Indices
    INDEX idx_metrics_name_time (metric_name, timestamp DESC),
    INDEX idx_metrics_category (metric_category, timestamp DESC),
    INDEX idx_metrics_component (component, timestamp DESC),
    INDEX idx_metrics_config (configuration_id, timestamp DESC)
);
```

---

## 8. System Configuration

### 8.1 System Settings Table
```sql
-- Application-wide system settings
CREATE TABLE system_settings (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    setting_key VARCHAR(100) UNIQUE NOT NULL,
    setting_value TEXT,
    setting_type ENUM('string', 'integer', 'boolean', 'json', 'encrypted') DEFAULT 'string',
    
    -- Organization and grouping
    category VARCHAR(50),
    subcategory VARCHAR(50),
    
    -- Validation
    validation_rules JSON,
    default_value TEXT,
    
    -- Metadata
    description TEXT,
    is_user_configurable BOOLEAN DEFAULT TRUE,
    requires_restart BOOLEAN DEFAULT FALSE,
    
    -- Change tracking
    last_modified_by VARCHAR(50),
    last_modified_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    
    -- Indices
    INDEX idx_settings_key (setting_key),
    INDEX idx_settings_category (category, subcategory)
);
```

---

## 9. Views for Common Queries

### 9.1 Performance Views
```sql
-- Optimized view for configuration browsing
CREATE VIEW v_configuration_summary AS
SELECT 
    c.id,
    c.name,
    c.description,
    c.configuration_type,
    c.complexity_level,
    c.is_active,
    c.rating_average,
    c.rating_count,
    c.download_count,
    v.make,
    v.model,
    v.year_start,
    v.year_end,
    COUNT(g.id) as gauge_count,
    MAX(g.updated_at) as last_gauge_update,
    c.created_at,
    c.updated_at
FROM configurations c
LEFT JOIN vehicles v ON c.vehicle_id = v.id
LEFT JOIN gauges g ON c.id = g.configuration_id AND g.is_enabled = TRUE
GROUP BY c.id;

-- PID compatibility summary
CREATE VIEW v_pid_compatibility_summary AS
SELECT 
    p.id,
    p.code,
    p.name,
    p.category,
    p.manufacturer,
    COUNT(vpc.id) as tested_vehicles,
    SUM(CASE WHEN vpc.compatibility_status = 'supported' THEN 1 ELSE 0 END) as supported_count,
    AVG(vpc.data_quality_score) as avg_quality_score,
    p.update_rate,
    p.created_at
FROM pid_definitions p
LEFT JOIN vehicle_pid_compatibility vpc ON p.id = vpc.pid_id
GROUP BY p.id;

-- Real-time data summary
CREATE VIEW v_recent_readings AS
SELECT 
    r.pid_id,
    r.calculated_pid_id,
    r.vehicle_session_id,
    AVG(r.processed_value) as avg_value,
    MIN(r.processed_value) as min_value,
    MAX(r.processed_value) as max_value,
    COUNT(*) as reading_count,
    AVG(r.data_quality_score) as avg_quality,
    MAX(r.timestamp) as last_reading
FROM readings r
WHERE r.timestamp >= datetime('now', '-1 hour')
GROUP BY r.pid_id, r.calculated_pid_id, r.vehicle_session_id;
```

---

## 10. Database Triggers

### 10.1 Audit Triggers
```sql
-- Automatic audit logging for critical tables
CREATE TRIGGER audit_configurations_update
AFTER UPDATE ON configurations
FOR EACH ROW
BEGIN
    INSERT INTO audit_log (
        table_name, record_id, action, 
        old_values, new_values, changed_fields,
        timestamp
    ) VALUES (
        'configurations', NEW.id, 'UPDATE',
        json_object(
            'name', OLD.name,
            'config_version', OLD.config_version,
            'is_active', OLD.is_active
        ),
        json_object(
            'name', NEW.name,
            'config_version', NEW.config_version,
            'is_active', NEW.is_active
        ),
        json_array('name', 'config_version', 'is_active'),
        CURRENT_TIMESTAMP
    );
END;

-- Update timestamp triggers
CREATE TRIGGER update_configuration_timestamp
AFTER UPDATE ON configurations
FOR EACH ROW
BEGIN
    UPDATE configurations 
    SET updated_at = CURRENT_TIMESTAMP 
    WHERE id = NEW.id;
END;
```

### 10.2 Data Validation Triggers
```sql
-- Pin conflict validation
CREATE TRIGGER validate_pin_assignments
BEFORE INSERT ON gauges
FOR EACH ROW
BEGIN
    -- Check for pin conflicts within the same configuration
    SELECT CASE 
        WHEN EXISTS (
            SELECT 1 FROM gauges g
            WHERE g.configuration_id = NEW.configuration_id
            AND g.id != NEW.id
            AND json_extract(g.pin_assignments, '$.a1') IN (
                json_extract(NEW.pin_assignments, '$.a1'),
                json_extract(NEW.pin_assignments, '$.a2'),
                json_extract(NEW.pin_assignments, '$.b1'),
                json_extract(NEW.pin_assignments, '$.b2')
            )
        ) THEN 
            RAISE(ABORT, 'Pin assignment conflict detected')
    END;
END;
```

---

This comprehensive schema provides the foundation for GaugeForge's database architecture transformation, enabling high-performance data operations, robust data integrity, and scalable growth capabilities.