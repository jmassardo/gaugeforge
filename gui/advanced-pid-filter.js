/**
 * Advanced PID Filter System
 * Professional column-based filtering with multiple criteria, search autocomplete,
 * and saved filter presets
 */

class AdvancedPIDFilter extends EventTarget {
  constructor(pidDatabase) {
    super();
    this.pidDatabase = pidDatabase;
    this.categorizer = new (require('./advanced-pid-categorizer.js'))();
    
    this.filters = {
      search: '',
      categories: [],
      subcategories: [],
      manufacturers: [],
      yearRange: { min: null, max: null },
      availability: 'all', // all, supported, tested, popular
      custom: false,
      responseTime: 'all', // all, fast, medium, slow
      dataType: 'all', // all, sensor, calculated, status
      complexity: 'all' // all, basic, intermediate, advanced
    };
    
    this.savedPresets = this.loadSavedPresets();
    this.searchSuggestions = [];
    this.isVisible = false;
    
    this.initialize();
  }
  
  /**
   * Initialize the filter system
   */
  initialize() {
    this.createFilterPanel();
    this.setupEventListeners();
    this.loadFilterPresets();
    
    console.log('Advanced PID Filter System initialized');
  }
  
  /**
   * Create the main filter panel UI
   */
  createFilterPanel() {
    // Remove existing panel if present
    const existingPanel = document.getElementById('advanced-pid-filter-panel');
    if (existingPanel) {
      existingPanel.remove();
    }
    
    const filterPanel = document.createElement('div');
    filterPanel.id = 'advanced-pid-filter-panel';
    filterPanel.className = 'advanced-filter-panel hidden';
    
    filterPanel.innerHTML = `
      <div class="filter-panel-header">
        <h3>🔍 Advanced PID Filter</h3>
        <div class="filter-actions">
          <button id="clear-all-filters" class="filter-btn clear-btn" title="Clear all filters">
            🗑️ Clear All
          </button>
          <button id="save-filter-preset" class="filter-btn save-btn" title="Save current filter as preset">
            💾 Save Preset
          </button>
          <select id="load-filter-preset" class="filter-preset-select" title="Load saved filter preset">
            <option value="">📂 Load Preset...</option>
          </select>
          <button id="close-filter-panel" class="filter-btn close-btn" title="Close filter panel">
            ✖️
          </button>
        </div>
      </div>
      
      <div class="filter-panel-body">
        <!-- Search Section -->
        <div class="filter-section search-section">
          <label class="filter-section-label">
            🔎 Search PIDs
          </label>
          <div class="search-container">
            <input type="text" 
                   id="pid-search-input" 
                   class="search-input"
                   placeholder="Search by name, code, or description..."
                   autocomplete="off">
            <div id="search-suggestions" class="suggestions-dropdown"></div>
            <button id="clear-search" class="clear-search-btn" title="Clear search">✖️</button>
          </div>
        </div>
        
        <!-- Categories Section -->
        <div class="filter-section categories-section">
          <label class="filter-section-label">
            🏷️ Categories
            <span class="category-count" id="category-count">0 selected</span>
          </label>
          <div class="filter-options-container">
            <div id="category-filters" class="filter-checkboxes">
              <!-- Dynamically populated -->
            </div>
          </div>
        </div>
        
        <!-- Subcategories Section -->
        <div class="filter-section subcategories-section">
          <label class="filter-section-label">
            🎯 Subcategories
            <span class="subcategory-count" id="subcategory-count">0 selected</span>
          </label>
          <div class="filter-options-container">
            <div id="subcategory-filters" class="filter-checkboxes">
              <!-- Dynamically populated based on selected categories -->
            </div>
          </div>
        </div>
        
        <!-- Manufacturers Section -->
        <div class="filter-section manufacturers-section">
          <label class="filter-section-label">
            🏭 Manufacturers
            <span class="manufacturer-count" id="manufacturer-count">0 selected</span>
          </label>
          <div class="filter-options-container">
            <div id="manufacturer-filters" class="filter-checkboxes">
              <!-- Dynamically populated -->
            </div>
          </div>
        </div>
        
        <!-- Vehicle Year Range Section -->
        <div class="filter-section year-section">
          <label class="filter-section-label">📅 Vehicle Year Range</label>
          <div class="year-range-container">
            <input type="number" 
                   id="min-year" 
                   class="year-input"
                   placeholder="Min" 
                   min="1996" 
                   max="2025">
            <span class="year-separator">to</span>
            <input type="number" 
                   id="max-year" 
                   class="year-input"
                   placeholder="Max" 
                   min="1996" 
                   max="2025">
          </div>
        </div>
        
        <!-- Availability Section -->
        <div class="filter-section availability-section">
          <label class="filter-section-label">✅ Availability</label>
          <select id="availability-filter" class="availability-select">
            <option value="all">All PIDs</option>
            <option value="supported">Supported by Vehicle</option>
            <option value="tested">Tested & Verified</option>
            <option value="popular">Popular PIDs</option>
            <option value="universal">Universal OBD-II</option>
          </select>
        </div>
        
        <!-- Response Time Section -->
        <div class="filter-section response-time-section">
          <label class="filter-section-label">⚡ Response Time</label>
          <select id="response-time-filter" class="response-time-select">
            <option value="all">All Speeds</option>
            <option value="fast">Fast (≤100ms)</option>
            <option value="medium">Medium (100-500ms)</option>
            <option value="slow">Slow (>500ms)</option>
          </select>
        </div>
        
        <!-- Data Type Section -->
        <div class="filter-section data-type-section">
          <label class="filter-section-label">📊 Data Type</label>
          <select id="data-type-filter" class="data-type-select">
            <option value="all">All Types</option>
            <option value="sensor">Sensor Data</option>
            <option value="calculated">Calculated Values</option>
            <option value="status">Status/Flags</option>
            <option value="diagnostic">Diagnostic Codes</option>
          </select>
        </div>
      </div>
      
      <div class="filter-panel-footer">
        <div class="filter-stats">
          <span id="filter-results-count">0 PIDs match filters</span>
        </div>
        <div class="filter-footer-actions">
          <button id="export-filtered-pids" class="filter-btn export-btn" title="Export filtered PIDs">
            📤 Export Results
          </button>
          <button id="apply-filters" class="filter-btn apply-btn primary" title="Apply current filters">
            ✅ Apply Filters
          </button>
        </div>
      </div>
    `;
    
    return filterPanel;
  }
  
  /**
   * Setup all event listeners for the filter system
   */
  setupEventListeners() {
    const panel = document.getElementById('advanced-pid-filter-panel');
    if (!panel) return;
    
    // Search functionality
    this.setupSearchAutocomplete();
    
    // Category filter events
    this.setupCategoryFilters();
    
    // Manufacturer filter events
    this.setupManufacturerFilters();
    
    // Year range events
    this.setupYearRangeFilters();
    
    // Dropdown filter events
    this.setupDropdownFilters();
    
    // Action button events
    this.setupActionButtons();
    
    // Panel visibility events
    this.setupPanelControls();
  }
  
  /**
   * Setup search autocomplete functionality
   */
  setupSearchAutocomplete() {
    const searchInput = document.getElementById('pid-search-input');
    const suggestionsDiv = document.getElementById('search-suggestions');
    const clearSearchBtn = document.getElementById('clear-search');
    
    if (!searchInput) return;
    
    let searchTimeout;
    
    // Search input event
    searchInput.addEventListener('input', (e) => {
      const value = e.target.value.trim();
      this.filters.search = value;
      
      // Clear previous timeout
      clearTimeout(searchTimeout);
      
      // Show/hide clear button
      if (clearSearchBtn) {
        clearSearchBtn.style.display = value ? 'block' : 'none';
      }
      
      // Debounced search suggestions
      if (value.length >= 2) {
        searchTimeout = setTimeout(() => {
          this.showSearchSuggestions(value, suggestionsDiv);
        }, 300);
      } else {
        this.hideSearchSuggestions(suggestionsDiv);
      }
      
      this.updateFilterResults();
    });
    
    // Clear search button
    if (clearSearchBtn) {
      clearSearchBtn.addEventListener('click', () => {
        searchInput.value = '';
        this.filters.search = '';
        clearSearchBtn.style.display = 'none';
        this.hideSearchSuggestions(suggestionsDiv);
        this.updateFilterResults();
      });
    }
    
    // Hide suggestions when clicking outside
    document.addEventListener('click', (e) => {
      if (!searchInput.contains(e.target) && !suggestionsDiv.contains(e.target)) {
        this.hideSearchSuggestions(suggestionsDiv);
      }
    });
  }
  
  /**
   * Show search suggestions based on input
   */
  async showSearchSuggestions(searchTerm, container) {
    if (!container) return;
    
    try {
      const suggestions = await this.getSuggestions(searchTerm);
      
      container.innerHTML = '';
      
      if (suggestions.length === 0) {
        container.style.display = 'none';
        return;
      }
      
      suggestions.forEach(suggestion => {
        const item = document.createElement('div');
        item.className = 'suggestion-item';
        item.innerHTML = `
          <div class="suggestion-main">
            <span class="suggestion-name">${this.highlightMatch(suggestion.name, searchTerm)}</span>
            <span class="suggestion-code">${suggestion.code}</span>
          </div>
          <div class="suggestion-meta">
            <span class="suggestion-category">${suggestion.category || 'Unknown'}</span>
            ${suggestion.manufacturer && suggestion.manufacturer !== 'Universal' ? 
              `<span class="suggestion-manufacturer">${suggestion.manufacturer}</span>` : ''}
          </div>
        `;
        
        item.addEventListener('click', () => {
          this.selectSuggestion(suggestion, searchTerm);
          container.style.display = 'none';
        });
        
        container.appendChild(item);
      });
      
      container.style.display = 'block';
      
    } catch (error) {
      console.error('Error loading search suggestions:', error);
      container.style.display = 'none';
    }
  }
  
  /**
   * Hide search suggestions
   */
  hideSearchSuggestions(container) {
    if (container) {
      container.style.display = 'none';
    }
  }
  
  /**
   * Get intelligent search suggestions
   */
  async getSuggestions(searchTerm) {
    const suggestions = [];
    const searchLower = searchTerm.toLowerCase();
    
    try {
      // Get all PIDs from database
      const allPids = await this.pidDatabase.getAllPIDs();
      
      // Exact code matches (highest priority)
      const exactMatches = allPids.filter(pid => 
        pid.code && pid.code.toLowerCase().startsWith(searchLower)
      ).slice(0, 3);
      
      // Name matches (high priority)
      const nameMatches = allPids.filter(pid => 
        pid.name && pid.name.toLowerCase().includes(searchLower) &&
        !exactMatches.find(em => em.code === pid.code)
      ).slice(0, 5);
      
      // Description matches (medium priority)
      const descMatches = allPids.filter(pid => 
        pid.description && pid.description.toLowerCase().includes(searchLower) &&
        !exactMatches.find(em => em.code === pid.code) &&
        !nameMatches.find(nm => nm.code === pid.code)
      ).slice(0, 3);
      
      // Combine and categorize
      [...exactMatches, ...nameMatches, ...descMatches].forEach(pid => {
        const categorization = this.categorizer.categorizePID(pid);
        suggestions.push({
          ...pid,
          category: categorization.primary,
          confidence: categorization.confidence
        });
      });
      
      return suggestions.slice(0, 10);
      
    } catch (error) {
      console.error('Error getting suggestions:', error);
      return [];
    }
  }
  
  /**
   * Highlight matching text in suggestions
   */
  highlightMatch(text, searchTerm) {
    if (!text || !searchTerm) return text;
    
    const regex = new RegExp(`(${searchTerm})`, 'gi');
    return text.replace(regex, '<mark>$1</mark>');
  }
  
  /**
   * Select a search suggestion
   */
  selectSuggestion(suggestion, originalSearchTerm) {
    const searchInput = document.getElementById('pid-search-input');
    if (searchInput) {
      searchInput.value = suggestion.name;
      this.filters.search = suggestion.name;
      this.updateFilterResults();
    }
  }
  
  /**
   * Setup category filter checkboxes
   */
  setupCategoryFilters() {
    const container = document.getElementById('category-filters');
    if (!container) return;
    
    const categories = this.categorizer.getAllCategories();
    
    // Clear existing content
    container.innerHTML = '';
    
    // Group categories by type
    const groupedCategories = {
      standard: {},
      manufacturer: {},
      utility: {}
    };
    
    Object.entries(categories).forEach(([key, category]) => {
      groupedCategories[category.type][key] = category;
    });
    
    // Create category groups
    Object.entries(groupedCategories).forEach(([groupType, groupCategories]) => {
      if (Object.keys(groupCategories).length === 0) return;
      
      const groupDiv = document.createElement('div');
      groupDiv.className = `category-group ${groupType}-group`;
      
      const groupTitle = document.createElement('div');
      groupTitle.className = 'category-group-title';
      groupTitle.textContent = this.getGroupTitle(groupType);
      groupDiv.appendChild(groupTitle);
      
      Object.entries(groupCategories).forEach(([key, category]) => {
        const checkbox = this.createCategoryCheckbox(key, category);
        groupDiv.appendChild(checkbox);
      });
      
      container.appendChild(groupDiv);
    });
  }
  
  /**
   * Create a category checkbox element
   */
  createCategoryCheckbox(key, category) {
    const wrapper = document.createElement('div');
    wrapper.className = 'filter-checkbox-wrapper';
    
    const checkbox = document.createElement('input');
    checkbox.type = 'checkbox';
    checkbox.id = `category-${key}`;
    checkbox.value = key;
    checkbox.className = 'filter-checkbox category-checkbox';
    
    const label = document.createElement('label');
    label.htmlFor = `category-${key}`;
    label.className = 'filter-checkbox-label';
    label.innerHTML = `
      <span class="category-icon">${category.icon}</span>
      <span class="category-name">${category.name}</span>
      <span class="category-count" id="count-${key}">0</span>
    `;
    
    // Add event listener
    checkbox.addEventListener('change', (e) => {
      if (e.target.checked) {
        if (!this.filters.categories.includes(key)) {
          this.filters.categories.push(key);
        }
      } else {
        this.filters.categories = this.filters.categories.filter(cat => cat !== key);
      }
      
      this.updateSubcategoryFilters();
      this.updateCategoryCount();
      this.updateFilterResults();
    });
    
    wrapper.appendChild(checkbox);
    wrapper.appendChild(label);
    
    return wrapper;
  }
  
  /**
   * Setup manufacturer filter checkboxes
   */
  setupManufacturerFilters() {
    const container = document.getElementById('manufacturer-filters');
    if (!container) return;
    
    // Get unique manufacturers from PID database
    this.getUniqueManufacturers().then(manufacturers => {
      container.innerHTML = '';
      
      manufacturers.forEach(manufacturer => {
        const wrapper = document.createElement('div');
        wrapper.className = 'filter-checkbox-wrapper';
        
        const checkbox = document.createElement('input');
        checkbox.type = 'checkbox';
        checkbox.id = `manufacturer-${manufacturer.key}`;
        checkbox.value = manufacturer.key;
        checkbox.className = 'filter-checkbox manufacturer-checkbox';
        
        const label = document.createElement('label');
        label.htmlFor = `manufacturer-${manufacturer.key}`;
        label.className = 'filter-checkbox-label';
        label.innerHTML = `
          <span class="manufacturer-name">${manufacturer.name}</span>
          <span class="manufacturer-count" id="mfg-count-${manufacturer.key}">${manufacturer.count}</span>
        `;
        
        checkbox.addEventListener('change', (e) => {
          if (e.target.checked) {
            if (!this.filters.manufacturers.includes(manufacturer.key)) {
              this.filters.manufacturers.push(manufacturer.key);
            }
          } else {
            this.filters.manufacturers = this.filters.manufacturers.filter(mfg => mfg !== manufacturer.key);
          }
          
          this.updateManufacturerCount();
          this.updateFilterResults();
        });
        
        wrapper.appendChild(checkbox);
        wrapper.appendChild(label);
        container.appendChild(wrapper);
      });
    });
  }
  
  /**
   * Get unique manufacturers from PID database
   */
  async getUniqueManufacturers() {
    try {
      const allPids = await this.pidDatabase.getAllPIDs();
      const manufacturerCounts = {};
      
      allPids.forEach(pid => {
        const manufacturer = pid.manufacturer || 'Universal';
        const key = manufacturer.toLowerCase().replace(/\s+/g, '_');
        
        if (!manufacturerCounts[key]) {
          manufacturerCounts[key] = {
            key: key,
            name: manufacturer,
            count: 0
          };
        }
        manufacturerCounts[key].count++;
      });
      
      return Object.values(manufacturerCounts).sort((a, b) => b.count - a.count);
      
    } catch (error) {
      console.error('Error getting manufacturers:', error);
      return [];
    }
  }
  
  /**
   * Setup year range filter inputs
   */
  setupYearRangeFilters() {
    const minYearInput = document.getElementById('min-year');
    const maxYearInput = document.getElementById('max-year');
    
    if (minYearInput) {
      minYearInput.addEventListener('change', (e) => {
        this.filters.yearRange.min = e.target.value ? parseInt(e.target.value) : null;
        this.updateFilterResults();
      });
    }
    
    if (maxYearInput) {
      maxYearInput.addEventListener('change', (e) => {
        this.filters.yearRange.max = e.target.value ? parseInt(e.target.value) : null;
        this.updateFilterResults();
      });
    }
  }
  
  /**
   * Setup dropdown filter events
   */
  setupDropdownFilters() {
    const availabilityFilter = document.getElementById('availability-filter');
    const responseTimeFilter = document.getElementById('response-time-filter');
    const dataTypeFilter = document.getElementById('data-type-filter');
    
    if (availabilityFilter) {
      availabilityFilter.addEventListener('change', (e) => {
        this.filters.availability = e.target.value;
        this.updateFilterResults();
      });
    }
    
    if (responseTimeFilter) {
      responseTimeFilter.addEventListener('change', (e) => {
        this.filters.responseTime = e.target.value;
        this.updateFilterResults();
      });
    }
    
    if (dataTypeFilter) {
      dataTypeFilter.addEventListener('change', (e) => {
        this.filters.dataType = e.target.value;
        this.updateFilterResults();
      });
    }
  }
  
  /**
   * Setup action button events
   */
  setupActionButtons() {
    const clearAllBtn = document.getElementById('clear-all-filters');
    const savePresetBtn = document.getElementById('save-filter-preset');
    const loadPresetSelect = document.getElementById('load-filter-preset');
    const exportBtn = document.getElementById('export-filtered-pids');
    const applyBtn = document.getElementById('apply-filters');
    
    if (clearAllBtn) {
      clearAllBtn.addEventListener('click', () => this.clearAllFilters());
    }
    
    if (savePresetBtn) {
      savePresetBtn.addEventListener('click', () => this.saveFilterPreset());
    }
    
    if (loadPresetSelect) {
      loadPresetSelect.addEventListener('change', (e) => {
        if (e.target.value) {
          this.loadFilterPreset(e.target.value);
        }
      });
    }
    
    if (exportBtn) {
      exportBtn.addEventListener('click', () => this.exportFilteredPIDs());
    }
    
    if (applyBtn) {
      applyBtn.addEventListener('click', () => this.applyFilters());
    }
  }
  
  /**
   * Setup panel control events
   */
  setupPanelControls() {
    const closeBtn = document.getElementById('close-filter-panel');
    
    if (closeBtn) {
      closeBtn.addEventListener('click', () => this.hideFilterPanel());
    }
  }
  
  /**
   * Apply all active filters to PIDs
   * @param {Array} pids - Array of PID objects to filter
   * @returns {Array} Filtered PID array
   */
  applyFilters(pids = null) {
    return new Promise(async (resolve) => {
      try {
        const targetPids = pids || await this.pidDatabase.getAllPIDs();
        let filtered = [...targetPids];
        
        // Apply search filter
        if (this.filters.search) {
          filtered = this.applySearchFilter(filtered);
        }
        
        // Apply category filter
        if (this.filters.categories.length > 0) {
          filtered = this.applyCategoryFilter(filtered);
        }
        
        // Apply subcategory filter
        if (this.filters.subcategories.length > 0) {
          filtered = this.applySubcategoryFilter(filtered);
        }
        
        // Apply manufacturer filter
        if (this.filters.manufacturers.length > 0) {
          filtered = this.applyManufacturerFilter(filtered);
        }
        
        // Apply year range filter
        if (this.filters.yearRange.min || this.filters.yearRange.max) {
          filtered = this.applyYearRangeFilter(filtered);
        }
        
        // Apply availability filter
        if (this.filters.availability !== 'all') {
          filtered = this.applyAvailabilityFilter(filtered);
        }
        
        // Apply response time filter
        if (this.filters.responseTime !== 'all') {
          filtered = this.applyResponseTimeFilter(filtered);
        }
        
        // Apply data type filter
        if (this.filters.dataType !== 'all') {
          filtered = this.applyDataTypeFilter(filtered);
        }
        
        // Emit filter results event
        this.dispatchEvent(new CustomEvent('filtersApplied', {
          detail: {
            originalCount: targetPids.length,
            filteredCount: filtered.length,
            filteredPids: filtered
          }
        }));
        
        resolve(filtered);
        
      } catch (error) {
        console.error('Error applying filters:', error);
        resolve([]);
      }
    });
  }
  
  /**
   * Apply search text filter
   */
  applySearchFilter(pids) {
    const searchTerms = this.filters.search.toLowerCase().trim().split(/\s+/);
    
    return pids.filter(pid => {
      const searchText = `${pid.name || ''} ${pid.code || ''} ${pid.description || ''} ${pid.manufacturer || ''}`.toLowerCase();
      
      return searchTerms.every(term => searchText.includes(term));
    });
  }
  
  /**
   * Apply category filter
   */
  applyCategoryFilter(pids) {
    return pids.filter(pid => {
      const categorization = this.categorizer.categorizePID(pid);
      return this.filters.categories.some(category => 
        categorization.all.includes(category)
      );
    });
  }
  
  /**
   * Apply subcategory filter
   */
  applySubcategoryFilter(pids) {
    return pids.filter(pid => {
      const categorization = this.categorizer.categorizePID(pid);
      return this.filters.subcategories.some(subcategory => 
        categorization.subcategories.includes(subcategory)
      );
    });
  }
  
  /**
   * Apply manufacturer filter
   */
  applyManufacturerFilter(pids) {
    return pids.filter(pid => {
      const manufacturer = (pid.manufacturer || 'Universal').toLowerCase().replace(/\s+/g, '_');
      return this.filters.manufacturers.includes(manufacturer);
    });
  }
  
  /**
   * Apply year range filter
   */
  applyYearRangeFilter(pids) {
    return pids.filter(pid => {
      if (!pid.yearRange) return true; // Include if no year range specified
      
      const { min, max } = this.filters.yearRange;
      
      if (min && pid.yearRange.max && pid.yearRange.max < min) return false;
      if (max && pid.yearRange.min && pid.yearRange.min > max) return false;
      
      return true;
    });
  }
  
  /**
   * Apply availability filter
   */
  applyAvailabilityFilter(pids) {
    return pids.filter(pid => {
      switch (this.filters.availability) {
        case 'supported':
          return pid.supportedByVehicle === true;
        case 'tested':
          return pid.tested === true;
        case 'popular':
          return pid.popularity >= 0.7;
        case 'universal':
          return pid.manufacturer === 'Universal';
        default:
          return true;
      }
    });
  }
  
  /**
   * Apply response time filter
   */
  applyResponseTimeFilter(pids) {
    return pids.filter(pid => {
      const updateRate = pid.updateRate || 'medium';
      
      switch (this.filters.responseTime) {
        case 'fast':
          return updateRate === 'fast';
        case 'medium':
          return updateRate === 'medium';
        case 'slow':
          return updateRate === 'slow';
        default:
          return true;
      }
    });
  }
  
  /**
   * Apply data type filter
   */
  applyDataTypeFilter(pids) {
    return pids.filter(pid => {
      switch (this.filters.dataType) {
        case 'sensor':
          return pid.dataType === 'sensor' || !pid.dataType;
        case 'calculated':
          return pid.dataType === 'calculated';
        case 'status':
          return pid.dataType === 'status';
        case 'diagnostic':
          return pid.dataType === 'diagnostic';
        default:
          return true;
      }
    });
  }
  
  /**
   * Update filter results count and UI
   */
  async updateFilterResults() {
    try {
      const filtered = await this.applyFilters();
      const countElement = document.getElementById('filter-results-count');
      
      if (countElement) {
        countElement.textContent = `${filtered.length} PIDs match filters`;
      }
      
      // Update category counts
      this.updateCategoryCounts(filtered);
      
    } catch (error) {
      console.error('Error updating filter results:', error);
    }
  }
  
  /**
   * Update category counts in the UI
   */
  updateCategoryCounts(filteredPids) {
    const stats = this.categorizer.getCategoryStats(filteredPids);
    
    Object.entries(stats).forEach(([category, stat]) => {
      const countElement = document.getElementById(`count-${category}`);
      if (countElement) {
        countElement.textContent = stat.count;
      }
    });
  }
  
  /**
   * Clear all active filters
   */
  clearAllFilters() {
    // Reset filter state
    this.filters = {
      search: '',
      categories: [],
      subcategories: [],
      manufacturers: [],
      yearRange: { min: null, max: null },
      availability: 'all',
      custom: false,
      responseTime: 'all',
      dataType: 'all',
      complexity: 'all'
    };
    
    // Reset UI elements
    this.resetFilterUI();
    
    // Update results
    this.updateFilterResults();
    
    console.log('All filters cleared');
  }
  
  /**
   * Reset all filter UI elements
   */
  resetFilterUI() {
    // Clear search
    const searchInput = document.getElementById('pid-search-input');
    if (searchInput) {
      searchInput.value = '';
    }
    
    // Uncheck all checkboxes
    document.querySelectorAll('.filter-checkbox').forEach(checkbox => {
      checkbox.checked = false;
    });
    
    // Reset dropdowns
    document.querySelectorAll('select[id$="-filter"]').forEach(select => {
      select.value = 'all';
    });
    
    // Clear year inputs
    const minYear = document.getElementById('min-year');
    const maxYear = document.getElementById('max-year');
    if (minYear) minYear.value = '';
    if (maxYear) maxYear.value = '';
    
    // Update counts
    this.updateCategoryCount();
    this.updateManufacturerCount();
  }
  
  /**
   * Show the filter panel
   */
  showFilterPanel() {
    const panel = document.getElementById('advanced-pid-filter-panel');
    if (panel) {
      panel.classList.remove('hidden');
      this.isVisible = true;
    }
  }
  
  /**
   * Hide the filter panel
   */
  hideFilterPanel() {
    const panel = document.getElementById('advanced-pid-filter-panel');
    if (panel) {
      panel.classList.add('hidden');
      this.isVisible = false;
    }
  }
  
  /**
   * Toggle filter panel visibility
   */
  toggleFilterPanel() {
    if (this.isVisible) {
      this.hideFilterPanel();
    } else {
      this.showFilterPanel();
    }
  }
  
  /**
   * Save current filter state as a preset
   */
  saveFilterPreset() {
    const name = prompt('Enter a name for this filter preset:');
    if (!name) return;
    
    const preset = {
      name: name,
      filters: JSON.parse(JSON.stringify(this.filters)),
      created: new Date().toISOString()
    };
    
    this.savedPresets.push(preset);
    this.savePres etsToStorage();
    this.updatePresetDropdown();
    
    console.log('Filter preset saved:', name);
  }
  
  /**
   * Load a saved filter preset
   */
  loadFilterPreset(presetName) {
    const preset = this.savedPresets.find(p => p.name === presetName);
    if (!preset) return;
    
    this.filters = JSON.parse(JSON.stringify(preset.filters));
    this.updateUIFromFilters();
    this.updateFilterResults();
    
    console.log('Filter preset loaded:', presetName);
  }
  
  /**
   * Update UI elements to match current filter state
   */
  updateUIFromFilters() {
    // Update search input
    const searchInput = document.getElementById('pid-search-input');
    if (searchInput) {
      searchInput.value = this.filters.search || '';
    }
    
    // Update category checkboxes
    this.filters.categories.forEach(category => {
      const checkbox = document.getElementById(`category-${category}`);
      if (checkbox) checkbox.checked = true;
    });
    
    // Update manufacturer checkboxes
    this.filters.manufacturers.forEach(manufacturer => {
      const checkbox = document.getElementById(`manufacturer-${manufacturer}`);
      if (checkbox) checkbox.checked = true;
    });
    
    // Update year range
    const minYear = document.getElementById('min-year');
    const maxYear = document.getElementById('max-year');
    if (minYear && this.filters.yearRange.min) {
      minYear.value = this.filters.yearRange.min;
    }
    if (maxYear && this.filters.yearRange.max) {
      maxYear.value = this.filters.yearRange.max;
    }
    
    // Update dropdowns
    const availabilityFilter = document.getElementById('availability-filter');
    if (availabilityFilter) {
      availabilityFilter.value = this.filters.availability;
    }
    
    const responseTimeFilter = document.getElementById('response-time-filter');
    if (responseTimeFilter) {
      responseTimeFilter.value = this.filters.responseTime;
    }
    
    const dataTypeFilter = document.getElementById('data-type-filter');
    if (dataTypeFilter) {
      dataTypeFilter.value = this.filters.dataType;
    }
  }
  
  /**
   * Export filtered PIDs to various formats
   */
  async exportFilteredPIDs() {
    try {
      const filteredPids = await this.applyFilters();
      
      // Show export options dialog
      const format = await this.showExportDialog();
      if (!format) return;
      
      let exportData;
      let filename;
      let mimeType;
      
      switch (format) {
        case 'json':
          exportData = JSON.stringify(filteredPids, null, 2);
          filename = 'filtered_pids.json';
          mimeType = 'application/json';
          break;
        case 'csv':
          exportData = this.convertToCSV(filteredPids);
          filename = 'filtered_pids.csv';
          mimeType = 'text/csv';
          break;
        case 'yaml':
          exportData = this.convertToYAML(filteredPids);
          filename = 'filtered_pids.yaml';
          mimeType = 'text/yaml';
          break;
      }
      
      // Create and download file
      const blob = new Blob([exportData], { type: mimeType });
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = filename;
      a.click();
      URL.revokeObjectURL(url);
      
      console.log(`Exported ${filteredPids.length} PIDs as ${format}`);
      
    } catch (error) {
      console.error('Error exporting PIDs:', error);
    }
  }
  
  /**
   * Show export format selection dialog
   */
  showExportDialog() {
    return new Promise((resolve) => {
      const dialog = document.createElement('div');
      dialog.className = 'export-dialog-overlay';
      dialog.innerHTML = `
        <div class="export-dialog">
          <h3>Export Filtered PIDs</h3>
          <p>Choose export format:</p>
          <div class="export-options">
            <button class="export-option-btn" data-format="json">
              📄 JSON Format
            </button>
            <button class="export-option-btn" data-format="csv">
              📊 CSV Format
            </button>
            <button class="export-option-btn" data-format="yaml">
              📋 YAML Format
            </button>
          </div>
          <div class="export-actions">
            <button class="cancel-export-btn">Cancel</button>
          </div>
        </div>
      `;
      
      document.body.appendChild(dialog);
      
      // Handle option selection
      dialog.addEventListener('click', (e) => {
        if (e.target.classList.contains('export-option-btn')) {
          const format = e.target.dataset.format;
          document.body.removeChild(dialog);
          resolve(format);
        } else if (e.target.classList.contains('cancel-export-btn')) {
          document.body.removeChild(dialog);
          resolve(null);
        }
      });
    });
  }
  
  /**
   * Convert PIDs to CSV format
   */
  convertToCSV(pids) {
    const headers = ['Code', 'Name', 'Description', 'Manufacturer', 'Unit', 'Formula', 'Category'];
    const rows = [headers.join(',')];
    
    pids.forEach(pid => {
      const categorization = this.categorizer.categorizePID(pid);
      const row = [
        pid.code || '',
        `"${(pid.name || '').replace(/"/g, '""')}"`,
        `"${(pid.description || '').replace(/"/g, '""')}"`,
        pid.manufacturer || '',
        pid.unit || '',
        `"${(pid.formula || '').replace(/"/g, '""')}"`,
        categorization.primary || ''
      ];
      rows.push(row.join(','));
    });
    
    return rows.join('\n');
  }
  
  /**
   * Convert PIDs to YAML format
   */
  convertToYAML(pids) {
    const yamlData = {
      version: '1.0',
      description: 'Filtered PID Database Export',
      exportDate: new Date().toISOString(),
      pidCount: pids.length,
      pids: {}
    };
    
    pids.forEach(pid => {
      const categorization = this.categorizer.categorizePID(pid);
      yamlData.pids[pid.code] = {
        name: pid.name,
        description: pid.description,
        manufacturer: pid.manufacturer,
        unit: pid.unit,
        formula: pid.formula,
        category: categorization.primary,
        subcategories: categorization.subcategories,
        confidence: categorization.confidence
      };
    });
    
    // Simple YAML serialization (would use js-yaml in production)
    return this.simpleYAMLStringify(yamlData);
  }
  
  /**
   * Simple YAML stringifier (basic implementation)
   */
  simpleYAMLStringify(obj, indent = 0) {
    const spaces = '  '.repeat(indent);
    let result = '';
    
    for (const [key, value] of Object.entries(obj)) {
      if (typeof value === 'object' && value !== null && !Array.isArray(value)) {
        result += `${spaces}${key}:\n`;
        result += this.simpleYAMLStringify(value, indent + 1);
      } else if (Array.isArray(value)) {
        result += `${spaces}${key}:\n`;
        value.forEach(item => {
          result += `${spaces}  - ${item}\n`;
        });
      } else {
        result += `${spaces}${key}: ${value}\n`;
      }
    }
    
    return result;
  }
  
  // Helper methods for UI updates
  getGroupTitle(groupType) {
    switch (groupType) {
      case 'standard': return '📋 Standard Categories';
      case 'manufacturer': return '🏭 Manufacturer-Specific';
      case 'utility': return '🔧 Utility Categories';
      default: return 'Other';
    }
  }
  
  updateCategoryCount() {
    const countElement = document.getElementById('category-count');
    if (countElement) {
      countElement.textContent = `${this.filters.categories.length} selected`;
    }
  }
  
  updateManufacturerCount() {
    const countElement = document.getElementById('manufacturer-count');
    if (countElement) {
      countElement.textContent = `${this.filters.manufacturers.length} selected`;
    }
  }
  
  updateSubcategoryFilters() {
    // Update subcategory filters based on selected categories
    // This would be implemented to show relevant subcategories
  }
  
  updatePresetDropdown() {
    const select = document.getElementById('load-filter-preset');
    if (!select) return;
    
    // Clear existing options except first
    while (select.children.length > 1) {
      select.removeChild(select.lastChild);
    }
    
    // Add preset options
    this.savedPresets.forEach(preset => {
      const option = document.createElement('option');
      option.value = preset.name;
      option.textContent = preset.name;
      select.appendChild(option);
    });
  }
  
  loadSavedPresets() {
    try {
      const saved = localStorage.getItem('gaugeforge-filter-presets');
      return saved ? JSON.parse(saved) : [];
    } catch (error) {
      console.error('Error loading saved presets:', error);
      return [];
    }
  }
  
  savePresetsToStorage() {
    try {
      localStorage.setItem('gaugeforge-filter-presets', JSON.stringify(this.savedPresets));
    } catch (error) {
      console.error('Error saving presets:', error);
    }
  }
  
  loadFilterPresets() {
    this.updatePresetDropdown();
  }
}

module.exports = AdvancedPIDFilter;