# Dashboard Grid System Improvements

## Problem Identified
The original dashboard had a 20px pitch (grid spacing) which made it difficult to:
- Align gauges precisely
- Prevent gauge overlap  
- Maintain consistent spacing between components

## Solution Implemented

### 1. Improved Grid Pitch
- **Increased default grid spacing from 20px to 40px**
- This provides better visual alignment and reduces overlap issues
- Still maintains fine-grained control when needed

### 2. Snap-to-Grid Functionality
- **Added intelligent snap-to-grid positioning**
- Gauges automatically align to grid points when dragged
- Prevents misalignment and overlapping
- Can be toggled on/off via checkbox

### 3. Dynamic Grid Size Options
- **Configurable grid spacing**: 20px (Fine), 40px (Standard), 60px (Coarse), 80px (Wide)
- Real-time grid visualization updates
- Accommodates different use cases and user preferences

### 4. Smart Gauge Placement
- **Automatic positioning algorithm** finds optimal locations for new gauges
- Prevents overlap when adding multiple gauge clusters
- Considers existing gauge positions and minimum spacing requirements

### 5. Enhanced Visual Feedback
- **Grid becomes more prominent during drag operations**
- Clear visual indication of snap-to-grid behavior
- Status messages confirm positioning mode (snapped vs free placement)

## Technical Changes

### CSS Updates
```css
/* Increased grid spacing for better alignment */
background-size: 40px 40px; /* was 20px 20px */

/* Enhanced drag feedback */
.dashboard.drag-over {
    background-image: radial-gradient(circle, var(--gf-highlight) 2px, transparent 2px);
}
```

### JavaScript Features
- `snapPositionToGrid(x, y)` - Intelligent grid snapping
- `findBestPosition()` - Smart gauge placement algorithm  
- `updateGridSize()` - Dynamic grid size management
- Grid size and snap settings stored in configuration

### UI Controls
- Grid size dropdown (20px to 80px options)
- Snap-to-grid toggle checkbox
- Real-time status feedback

## Benefits

1. **Easier Alignment**: 40px grid provides natural alignment points
2. **No More Overlap**: Smart positioning prevents gauge conflicts
3. **User Control**: Flexible grid sizes and optional snapping
4. **Professional Layout**: Consistent, grid-aligned dashboard appearance
5. **Improved UX**: Visual feedback during drag operations

## Usage

1. **Grid Size**: Select desired grid spacing from dropdown (20px-80px)
2. **Snap Control**: Toggle "Snap to Grid" checkbox for precise/free positioning  
3. **Drag Gauges**: Drag gauges to reposition - they'll snap to grid if enabled
4. **Add Gauges**: New gauges automatically find optimal non-overlapping positions

This system makes it much easier to create professional, well-aligned gauge dashboards while preventing the common overlap and misalignment issues.
