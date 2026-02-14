/**
 * Enhanced Template Browser Interface
 * Provides comprehensive vehicle template browsing, preview, and application
 * 
 * Features:
 * - Visual template browser with filtering and search
 * - Template preview with gauge layout visualization
 * - One-click template application
 * - Template comparison and recommendations
 * - Custom template creation wizard
 * 
 * @version 2.0.0
 * @author GaugeForge Team
 */

class TemplateUserInterface {
    constructor(templateLibrary, mainApp) {
        this.templateLibrary = templateLibrary;
        this.mainApp = mainApp;
        this.currentTemplate = null;
        this.activeFilters = {
            category: '',
            difficulty: '',
            platform: 'all',
            tested: false,
            search: ''
        };
        
        this.modalElement = null;
        this.previewElement = null;
        
        this.createInterface();
        this.bindEvents();
    }

    /**
     * Create the template browser modal interface
     */
    createInterface() {
        // Create main modal container
        this.modalElement = document.createElement('div');
        this.modalElement.className = 'template-browser-modal hidden';
        this.modalElement.innerHTML = `
            <div class="template-modal-overlay">
                <div class="template-modal-container">
                    <!-- Header -->
                    <div class="template-modal-header">
                        <div class="template-header-content">
                            <h2><i class="fas fa-car"></i> Vehicle Template Library</h2>
                            <p class="template-subtitle">Choose from professionally designed templates or create your own</p>
                        </div>
                        <button class="template-modal-close" title="Close Browser">
                            <i class="fas fa-times"></i>
                        </button>
                    </div>

                    <div class="template-modal-body">
                        <!-- Sidebar with filters and search -->
                        <div class="template-sidebar">
                            <!-- Search -->
                            <div class="template-search-section">
                                <div class="template-search">
                                    <input type="text" 
                                           class="template-search-input" 
                                           placeholder="Search templates..." />
                                    <i class="fas fa-search"></i>
                                </div>
                            </div>

                            <!-- Filters -->
                            <div class="template-filters-section">
                                <h3><i class="fas fa-filter"></i> Filters</h3>
                                
                                <!-- Category Filter -->
                                <div class="filter-group">
                                    <label>Category</label>
                                    <select class="filter-category">
                                        <option value="">All Manufacturers</option>
                                    </select>
                                </div>

                                <!-- Platform Filter -->
                                <div class="filter-group">
                                    <label>Platform</label>
                                    <select class="filter-platform">
                                        <option value="all">All Platforms</option>
                                        <option value="arduino_mega">Arduino Mega</option>
                                        <option value="arduino_nano">Arduino Nano</option>
                                        <option value="esp32">ESP32</option>
                                    </select>
                                </div>

                                <!-- Difficulty Filter -->
                                <div class="filter-group">
                                    <label>Difficulty</label>
                                    <select class="filter-difficulty">
                                        <option value="">All Levels</option>
                                        <option value="Beginner">Beginner</option>
                                        <option value="Intermediate">Intermediate</option>
                                        <option value="Advanced">Advanced</option>
                                    </select>
                                </div>

                                <!-- Tested Only Checkbox -->
                                <div class="filter-group">
                                    <label class="checkbox-label">
                                        <input type="checkbox" class="filter-tested" />
                                        <span class="checkmark"></span>
                                        Tested Templates Only
                                    </label>
                                </div>

                                <!-- Clear Filters -->
                                <button class="btn-clear-filters">
                                    <i class="fas fa-eraser"></i> Clear Filters
                                </button>
                            </div>

                            <!-- Quick Actions -->
                            <div class="template-quick-actions">
                                <h3><i class="fas fa-bolt"></i> Quick Actions</h3>
                                <button class="btn-create-custom">
                                    <i class="fas fa-plus"></i> Create Custom Template
                                </button>
                                <button class="btn-import-template">
                                    <i class="fas fa-upload"></i> Import Template
                                </button>
                            </div>
                        </div>

                        <!-- Main content area -->
                        <div class="template-main-content">
                            <!-- Template grid -->
                            <div class="template-grid-container">
                                <div class="template-grid-header">
                                    <h3>Available Templates <span class="template-count">(0)</span></h3>
                                    <div class="template-view-controls">
                                        <button class="btn-view-grid active" title="Grid View">
                                            <i class="fas fa-th"></i>
                                        </button>
                                        <button class="btn-view-list" title="List View">
                                            <i class="fas fa-list"></i>
                                        </button>
                                    </div>
                                </div>
                                <div class="template-grid" id="templateGrid">
                                    <!-- Template cards will be inserted here -->
                                </div>
                            </div>
                        </div>

                        <!-- Template preview panel -->
                        <div class="template-preview-panel" id="templatePreview">
                            <div class="preview-placeholder">
                                <i class="fas fa-car"></i>
                                <p>Select a template to see preview</p>
                            </div>
                        </div>
                    </div>

                    <!-- Footer actions -->
                    <div class="template-modal-footer">
                        <div class="template-footer-info">
                            <span class="template-selection-info"></span>
                        </div>
                        <div class="template-footer-actions">
                            <button class="btn btn-secondary template-cancel">Cancel</button>
                            <button class="btn btn-primary template-apply" disabled>
                                <i class="fas fa-download"></i> Apply Template
                            </button>
                        </div>
                    </div>
                </div>
            </div>
        `;

        // Append to document
        document.body.appendChild(this.modalElement);
        
        console.log('✅ Template Browser UI created');
    }

    /**
     * Bind event listeners
     */
    bindEvents() {
        // Modal close events
        this.modalElement.querySelector('.template-modal-close').addEventListener('click', () => this.hide());
        this.modalElement.querySelector('.template-cancel').addEventListener('click', () => this.hide());
        this.modalElement.querySelector('.template-modal-overlay').addEventListener('click', (e) => {
            if (e.target === this.modalElement.querySelector('.template-modal-overlay')) {
                this.hide();
            }
        });

        // Search functionality
        this.modalElement.querySelector('.template-search-input').addEventListener('input', (e) => {
            this.activeFilters.search = e.target.value;
            this.refreshTemplateGrid();
        });

        // Filter change events
        this.modalElement.querySelector('.filter-category').addEventListener('change', (e) => {
            this.activeFilters.category = e.target.value;
            this.refreshTemplateGrid();
        });

        this.modalElement.querySelector('.filter-platform').addEventListener('change', (e) => {
            this.activeFilters.platform = e.target.value;
            this.refreshTemplateGrid();
        });

        this.modalElement.querySelector('.filter-difficulty').addEventListener('change', (e) => {
            this.activeFilters.difficulty = e.target.value;
            this.refreshTemplateGrid();
        });

        this.modalElement.querySelector('.filter-tested').addEventListener('change', (e) => {
            this.activeFilters.tested = e.target.checked;
            this.refreshTemplateGrid();
        });

        // Clear filters
        this.modalElement.querySelector('.btn-clear-filters').addEventListener('click', () => {
            this.clearFilters();
        });

        // View controls
        this.modalElement.querySelector('.btn-view-grid').addEventListener('click', () => {
            this.setViewMode('grid');
        });

        this.modalElement.querySelector('.btn-view-list').addEventListener('click', () => {
            this.setViewMode('list');
        });

        // Apply template
        this.modalElement.querySelector('.template-apply').addEventListener('click', () => {
            this.applySelectedTemplate();
        });

        // Quick actions
        this.modalElement.querySelector('.btn-create-custom').addEventListener('click', () => {
            this.openCustomTemplateWizard();
        });

        this.modalElement.querySelector('.btn-import-template').addEventListener('click', () => {
            this.importTemplate();
        });

        // Keyboard shortcuts
        document.addEventListener('keydown', (e) => {
            if (!this.modalElement.classList.contains('hidden')) {
                if (e.key === 'Escape') {
                    this.hide();
                } else if (e.key === 'Enter' && this.currentTemplate) {
                    this.applySelectedTemplate();
                }
            }
        });
    }

    /**
     * Show the template browser
     */
    show() {
        this.modalElement.classList.remove('hidden');
        this.refreshFilterOptions();
        this.refreshTemplateGrid();
        
        // Focus search input
        setTimeout(() => {
            this.modalElement.querySelector('.template-search-input').focus();
        }, 100);
        
        console.log('🚀 Template Browser opened');
    }

    /**
     * Hide the template browser
     */
    hide() {
        this.modalElement.classList.add('hidden');
        this.currentTemplate = null;
        this.updatePreview();
    }

    /**
     * Refresh filter dropdown options
     */
    refreshFilterOptions() {
        const categorySelect = this.modalElement.querySelector('.filter-category');
        const categories = this.templateLibrary.getCategories();
        
        // Clear existing options (except "All")
        categorySelect.innerHTML = '<option value="">All Manufacturers</option>';
        
        // Add category options
        categories.forEach(category => {
            const option = document.createElement('option');
            option.value = category.name.toLowerCase();
            option.textContent = `${category.name} (${category.count})`;
            categorySelect.appendChild(option);
        });
    }

    /**
     * Refresh the template grid based on current filters
     */
    refreshTemplateGrid() {
        const templates = this.getFilteredTemplates();
        const grid = this.modalElement.querySelector('#templateGrid');
        const countSpan = this.modalElement.querySelector('.template-count');
        
        // Update count
        countSpan.textContent = `(${templates.length})`;
        
        // Clear existing cards
        grid.innerHTML = '';
        
        if (templates.length === 0) {
            grid.innerHTML = `
                <div class="no-templates-message">
                    <i class="fas fa-search"></i>
                    <h3>No Templates Found</h3>
                    <p>Try adjusting your filters or search terms</p>
                </div>
            `;
            return;
        }
        
        // Create template cards
        templates.forEach(template => {
            const card = this.createTemplateCard(template);
            grid.appendChild(card);
        });
    }

    /**
     * Get filtered templates based on active filters
     */
    getFilteredTemplates() {
        let templates = this.templateLibrary.getAllTemplates();
        
        // Apply search filter
        if (this.activeFilters.search) {
            templates = this.templateLibrary.searchTemplates(this.activeFilters.search);
        }
        
        // Apply category filter
        if (this.activeFilters.category) {
            templates = templates.filter(t => 
                t.vehicle.make.toLowerCase() === this.activeFilters.category
            );
        }
        
        // Apply platform filter
        if (this.activeFilters.platform !== 'all') {
            templates = templates.filter(t => 
                t.configuration.platform === this.activeFilters.platform
            );
        }
        
        // Apply difficulty filter
        if (this.activeFilters.difficulty) {
            templates = templates.filter(t => 
                t.getDifficulty() === this.activeFilters.difficulty
            );
        }
        
        // Apply tested filter
        if (this.activeFilters.tested) {
            templates = templates.filter(t => t.tested === true);
        }
        
        return templates;
    }

    /**
     * Create a template card element
     */
    createTemplateCard(template) {
        const card = document.createElement('div');
        card.className = 'template-card';
        card.dataset.templateId = template.id;
        
        const difficultyClass = template.getDifficulty().toLowerCase();
        const testedBadge = template.tested ? '<span class="badge badge-tested">Tested</span>' : '';
        const typeBadge = template.type === 'custom' ? '<span class="badge badge-custom">Custom</span>' : '';
        
        card.innerHTML = `
            <div class="template-card-header">
                <div class="template-card-badges">
                    ${testedBadge}
                    ${typeBadge}
                    <span class="badge badge-${difficultyClass}">${template.getDifficulty()}</span>
                </div>
                <div class="template-card-favorite">
                    <i class="far fa-heart"></i>
                </div>
            </div>
            
            <div class="template-card-content">
                <div class="template-card-icon">
                    <i class="fas fa-car"></i>
                </div>
                <h4 class="template-card-title">${template.name}</h4>
                <p class="template-card-vehicle">${template.preview.vehicleInfo}</p>
                <p class="template-card-description">${template.description}</p>
                
                <div class="template-card-stats">
                    <div class="stat">
                        <i class="fas fa-tachometer-alt"></i>
                        <span>${template.preview.gaugeCount} Gauges</span>
                    </div>
                    <div class="stat">
                        <i class="fas fa-microchip"></i>
                        <span>${template.configuration.platform.replace('_', ' ')}</span>
                    </div>
                    <div class="stat">
                        <i class="fas fa-clock"></i>
                        <span>${template.preview.estimatedTime}</span>
                    </div>
                </div>
                
                <div class="template-card-tags">
                    ${template.tags.slice(0, 3).map(tag => `<span class="tag">${tag}</span>`).join('')}
                </div>
            </div>
            
            <div class="template-card-actions">
                <button class="btn btn-secondary btn-preview">
                    <i class="fas fa-eye"></i> Preview
                </button>
                <button class="btn btn-primary btn-select">
                    <i class="fas fa-check"></i> Select
                </button>
            </div>
        `;
        
        // Add event listeners
        card.querySelector('.btn-preview').addEventListener('click', (e) => {
            e.stopPropagation();
            this.previewTemplate(template.id);
        });
        
        card.querySelector('.btn-select').addEventListener('click', (e) => {
            e.stopPropagation();
            this.selectTemplate(template.id);
        });
        
        card.addEventListener('click', () => {
            this.selectTemplate(template.id);
        });
        
        return card;
    }

    /**
     * Select a template
     */
    selectTemplate(templateId) {
        // Remove previous selection
        this.modalElement.querySelectorAll('.template-card').forEach(card => {
            card.classList.remove('selected');
        });
        
        // Select new template
        const card = this.modalElement.querySelector(`[data-template-id="${templateId}"]`);
        if (card) {
            card.classList.add('selected');
        }
        
        this.currentTemplate = this.templateLibrary.getTemplate(templateId);
        this.updatePreview();
        this.updateFooterInfo();
        
        // Enable apply button
        this.modalElement.querySelector('.template-apply').disabled = false;
    }

    /**
     * Preview a template in the preview panel
     */
    previewTemplate(templateId) {
        this.currentTemplate = this.templateLibrary.getTemplate(templateId);
        this.updatePreview();
    }

    /**
     * Update the preview panel
     */
    updatePreview() {
        const previewPanel = this.modalElement.querySelector('#templatePreview');
        
        if (!this.currentTemplate) {
            previewPanel.innerHTML = `
                <div class="preview-placeholder">
                    <i class="fas fa-car"></i>
                    <p>Select a template to see preview</p>
                </div>
            `;
            return;
        }
        
        const template = this.currentTemplate;
        
        previewPanel.innerHTML = `
            <div class="template-preview-content">
                <div class="preview-header">
                    <h3>${template.name}</h3>
                    <p class="preview-vehicle">${template.preview.vehicleInfo}</p>
                </div>
                
                <div class="preview-gauges">
                    <h4><i class="fas fa-tachometer-alt"></i> Gauge Configuration</h4>
                    <div class="gauge-preview-grid">
                        ${template.configuration.gauges.map(gauge => `
                            <div class="gauge-preview-item">
                                <div class="gauge-preview-icon">
                                    <i class="fas fa-gauge"></i>
                                </div>
                                <div class="gauge-preview-details">
                                    <span class="gauge-name">${gauge.name}</span>
                                    <span class="gauge-range">${gauge.minValue} - ${gauge.maxValue} ${gauge.unit}</span>
                                    <span class="gauge-pid">PID: ${gauge.pidCode}</span>
                                </div>
                            </div>
                        `).join('')}
                    </div>
                </div>
                
                <div class="preview-compatibility">
                    <h4><i class="fas fa-microchip"></i> Compatibility</h4>
                    <div class="compatibility-grid">
                        <div class="compatibility-item">
                            <span class="platform-name">Arduino Mega</span>
                            <i class="fas fa-${template.compatibility.arduinoMega ? 'check text-success' : 'times text-danger'}"></i>
                        </div>
                        <div class="compatibility-item">
                            <span class="platform-name">Arduino Nano</span>
                            <i class="fas fa-${template.compatibility.arduinoNano ? 'check text-success' : 'times text-danger'}"></i>
                        </div>
                        <div class="compatibility-item">
                            <span class="platform-name">ESP32</span>
                            <i class="fas fa-${template.compatibility.esp32 ? 'check text-success' : 'times text-danger'}"></i>
                        </div>
                    </div>
                    ${template.compatibility.notes ? `
                        <div class="compatibility-notes">
                            <h5>Notes:</h5>
                            <ul>
                                ${template.compatibility.notes.map(note => `<li>${note}</li>`).join('')}
                            </ul>
                        </div>
                    ` : ''}
                </div>
                
                <div class="preview-actions">
                    <button class="btn btn-secondary btn-export-template">
                        <i class="fas fa-download"></i> Export Template
                    </button>
                    <button class="btn btn-primary btn-apply-preview">
                        <i class="fas fa-play"></i> Apply This Template
                    </button>
                </div>
            </div>
        `;
        
        // Bind preview action events
        previewPanel.querySelector('.btn-export-template').addEventListener('click', () => {
            this.exportTemplate(template.id);
        });
        
        previewPanel.querySelector('.btn-apply-preview').addEventListener('click', () => {
            this.applySelectedTemplate();
        });
    }

    /**
     * Update footer information
     */
    updateFooterInfo() {
        const infoSpan = this.modalElement.querySelector('.template-selection-info');
        
        if (this.currentTemplate) {
            infoSpan.textContent = `Selected: ${this.currentTemplate.name} (${this.currentTemplate.preview.gaugeCount} gauges, ${this.currentTemplate.getDifficulty()})`;
        } else {
            infoSpan.textContent = '';
        }
    }

    /**
     * Apply the selected template
     */
    applySelectedTemplate() {
        if (!this.currentTemplate) {
            console.error('❌ No template selected');
            return;
        }
        
        try {
            const config = this.templateLibrary.applyTemplate(this.currentTemplate.id);
            this.mainApp.loadConfiguration(config);
            
            // Show success message
            this.showNotification(`✅ Template "${this.currentTemplate.name}" applied successfully!`, 'success');
            
            this.hide();
            console.log(`✅ Applied template: ${this.currentTemplate.name}`);
        } catch (error) {
            console.error('❌ Failed to apply template:', error);
            this.showNotification('❌ Failed to apply template. Please try again.', 'error');
        }
    }

    /**
     * Clear all filters
     */
    clearFilters() {
        this.activeFilters = {
            category: '',
            difficulty: '',
            platform: 'all',
            tested: false,
            search: ''
        };
        
        // Reset form controls
        this.modalElement.querySelector('.template-search-input').value = '';
        this.modalElement.querySelector('.filter-category').value = '';
        this.modalElement.querySelector('.filter-platform').value = 'all';
        this.modalElement.querySelector('.filter-difficulty').value = '';
        this.modalElement.querySelector('.filter-tested').checked = false;
        
        this.refreshTemplateGrid();
    }

    /**
     * Set view mode (grid or list)
     */
    setViewMode(mode) {
        const gridBtn = this.modalElement.querySelector('.btn-view-grid');
        const listBtn = this.modalElement.querySelector('.btn-view-list');
        const grid = this.modalElement.querySelector('#templateGrid');
        
        if (mode === 'grid') {
            gridBtn.classList.add('active');
            listBtn.classList.remove('active');
            grid.classList.remove('list-view');
        } else {
            listBtn.classList.add('active');
            gridBtn.classList.remove('active');
            grid.classList.add('list-view');
        }
    }

    /**
     * Export template to file
     */
    exportTemplate(templateId) {
        try {
            // This would typically trigger a file save dialog
            const template = this.templateLibrary.getTemplate(templateId);
            console.log(`Exporting template: ${template.name}`);
            
            // For now, just log the template data
            console.log(template.originalData);
            this.showNotification('Template export feature coming soon!', 'info');
        } catch (error) {
            console.error('❌ Failed to export template:', error);
            this.showNotification('❌ Failed to export template', 'error');
        }
    }

    /**
     * Import template from file
     */
    importTemplate() {
        this.showNotification('Template import feature coming soon!', 'info');
    }

    /**
     * Open custom template wizard
     */
    openCustomTemplateWizard() {
        this.showNotification('Custom template wizard coming soon!', 'info');
    }

    /**
     * Show notification message
     */
    showNotification(message, type = 'info') {
        // This would integrate with the main app's notification system
        console.log(`[${type.toUpperCase()}] ${message}`);
    }
}

module.exports = { TemplateUserInterface };