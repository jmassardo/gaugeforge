# Collision Detection System for Dashboard Gauges

## Overview
The dashboard now prevents gauge overlaps using a comprehensive collision detection system that automatically repositions gauges to safe locations when conflicts are detected.

## Key Features Implemented

### 1. Collision Detection Engine
- **Bounding Box Detection**: Each gauge has defined dimensions based on layout type
- **Real-time Overlap Detection**: Checks for collisions during drag-and-drop operations
- **Multi-gauge Validation**: Considers all existing gauges when positioning new ones

### 2. Gauge Dimensions by Type
- **Single Gauge**: 240x240px (160x160px for 3.25" size)
- **Double Horizontal**: 280x200px 
- **Double Vertical**: 200x280px
- **Quad Layout**: 300x300px
- **Individual Legacy**: 200x200px

### 3. Smart Positioning Algorithm
- **Spiral Search**: When overlap detected, searches in expanding spiral around desired position
- **Grid Alignment**: Maintains snap-to-grid behavior while finding collision-free spots
- **Dashboard Bounds**: Ensures gauges stay within dashboard boundaries
- **Fallback Safety**: Always finds a valid position, even in crowded dashboards

### 4. Visual Feedback System
- **Repositioning Animation**: Green pulse effect when gauge moved to prevent overlap
- **Status Messages**: Clear feedback about positioning actions
- **Real-time Updates**: Instant visual response during drag operations

### 5. Manual Overlap Resolution
- **"Fix Overlaps" Button**: Scans entire dashboard and resolves any existing overlaps
- **Batch Processing**: Handles multiple overlaps in sequence with staggered animations
- **Configuration Updates**: Automatically updates saved positions in config

## Technical Implementation

### Core Functions

#### `checkCollision(bounds1, bounds2)`
- Detects if two rectangular areas overlap
- Returns boolean indicating collision state

#### `getExistingGaugeBounds(excludeId)`
- Calculates bounding rectangles for all existing gauges
- Excludes specific gauge ID from collision checking
- Returns array of gauge bounds with IDs

#### `findNonCollidingPosition(x, y, width, height, excludeId)`
- Primary collision resolution function
- Uses spiral search algorithm to find safe positions
- Respects grid snapping when enabled
- Guarantees collision-free placement

#### `fixAllOverlaps()`
- Scans entire dashboard for overlapping gauges
- Automatically repositions overlapping gauges
- Provides visual feedback and status updates

### Drag-and-Drop Integration
```javascript
// Collision-aware drop handler
const safePosition = this.findNonCollidingPosition(
    snappedPosition.x, 
    snappedPosition.y, 
    width, 
    height, 
    gaugeId
);

// Visual feedback for repositioning
if (safePosition.x !== snappedPosition.x || safePosition.y !== snappedPosition.y) {
    cluster.classList.add('repositioned');
    statusMsg = 'Gauge repositioned to prevent overlap';
}
```

## User Experience Benefits

### Automatic Prevention
- **No Manual Checking**: System automatically prevents overlaps
- **Seamless Operation**: Users can focus on design, not collision avoidance
- **Intelligent Placement**: New gauges find optimal positions automatically

### Clear Feedback
- **Visual Indicators**: Animation shows when repositioning occurs
- **Status Messages**: Clear communication about system actions  
- **Manual Control**: "Fix Overlaps" button for existing configurations

### Flexible Grid System
- **Multiple Grid Sizes**: 20px to 80px spacing options
- **Optional Snapping**: Can be disabled for free positioning
- **Collision Awareness**: Works with or without grid snapping

## Testing Scenarios

### 1. Basic Overlap Prevention
1. Add multiple gauges of same size
2. Drag gauges toward each other
3. Verify automatic repositioning prevents overlap

### 2. Mixed Gauge Sizes
1. Create single, double, and quad layout gauges
2. Test positioning with different size combinations
3. Verify correct dimension calculations

### 3. Dashboard Boundaries
1. Drag gauges to dashboard edges
2. Verify gauges stay within bounds
3. Test corner positioning scenarios

### 4. Legacy Configuration Support
1. Load older configurations with overlapping gauges  
2. Use "Fix Overlaps" button to resolve conflicts
3. Verify all gauges repositioned safely

### 5. Grid Integration
1. Test collision detection with different grid sizes
2. Verify snap-to-grid works with collision avoidance
3. Test with snap-to-grid disabled

## Configuration Impact

### No Breaking Changes
- Existing configurations load normally
- Collision detection works with legacy gauge formats
- Backward compatibility maintained

### Enhanced Positioning Data
- Gauge positions automatically validated and corrected
- Smart defaults for gauges without position data
- Consistent spacing maintained across dashboard

## Performance Considerations

### Efficient Algorithms
- O(n) collision detection for n existing gauges
- Bounded spiral search prevents infinite loops
- Grid-aligned positioning reduces calculation overhead

### Responsive User Interface
- Real-time collision feedback during drag operations
- Smooth animations without blocking UI
- Minimal performance impact on dashboard rendering

This collision detection system transforms the dashboard from a manual layout tool to an intelligent design assistant that maintains professional appearance while preventing overlaps automatically.
