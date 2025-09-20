/**
 * Template Manager GUI Interface
 * Provides user interface for browsing, selecting, and applying configuration templates
 */

class TemplateManagerInterface {
    constructor(templateSystem, mainApp) {
        this.templateSystem = templateSystem;
        this.mainApp = mainApp;
        this.currentTemplate = null;
        this.filteredTemplates = [];
        this.activeFilters = {
            category: '',
            difficulty: '',
            platform: '',
            search: ''
        };
        
        this.createInterface();
        this.bindEvents();
        this.refreshTemplateList();
    }

    /**
     * Create the main template interface
     */
    createInterface() {
        // Create template browser modal
        this.modalElement = document.createElement('div');
        this.modalElement.className = 'template-browser-modal';
        this.modalElement.innerHTML = `
            <div class="template-modal-overlay">
                <div class="template-modal-content">
                    <div class="template-modal-header">
                        <h2><i class="fas fa-clipboard-list"></i> Configuration Templates</h2>
                        <button class="template-modal-close" title="Close">
                            <i class="fas fa-times"></i>
                        </button>
                    </div>
                    
                    <div class="template-modal-body">
                        <div class="template-sidebar">
                            <div class="template-search">
                                <input type="text" class="template-search-input" 
                                       placeholder="Search templates..." />
                                <i class="fas fa-search"></i>
                            </div>
                            
                            <div class="template-filters">
                                <h3>Filters</h3>
                                
                                <div class="filter-group">
                                    <label>Category</label>
                                    <select class="template-filter" data-filter="category">
                                        <option value="">All Categories</option>
                                        <option value="df-goblin">DF Goblin</option>
                                        <option value="gm-vehicles">GM Vehicles</option>
                                        <option value="beginner">Beginner</option>
                                        <option value="performance">Performance</option>
                                        <option value="custom">Custom</option>
                                    </select>
                                </div>
                                
                                <div class="filter-group">
                                    <label>Difficulty</label>
                                    <select class="template-filter" data-filter="difficulty">
                                        <option value="">Any Difficulty</option>
                                        <option value="beginner">Beginner</option>
                                        <option value="intermediate">Intermediate</option>
                                        <option value="advanced">Advanced</option>
                                    </select>
                                </div>
                                
                                <div class="filter-group">
                                    <label>Platform</label>
                                    <select class="template-filter" data-filter="platform">
                                        <option value="">Any Platform</option>
                                        <option value="arduino_nano">Arduino Nano</option>
                                        <option value="arduino_uno">Arduino Uno</option>
                                        <option value="arduino_mega">Arduino Mega</option>
                                        <option value="esp32">ESP32</option>
                                        <option value="stm32">STM32</option>
                                    </select>
                                </div>
                                
                                <button class="clear-filters-btn">
                                    <i class="fas fa-times"></i> Clear Filters
                                </button>
                            </div>
                            
                            <div class="template-stats">
                                <div class="stat-item">
                                    <span class="stat-label">Templates:</span>
                                    <span class="stat-value template-count">0</span>
                                </div>
                                <div class="stat-item">
                                    <span class="stat-label">Categories:</span>
                                    <span class="stat-value category-count">0</span>
                                </div>
                            </div>
                        </div>
                        
                        <div class="template-main">
                            <div class="template-list-container">
                                <div class="template-list-header">
                                    <h3>Available Templates</h3>
                                    <div class="template-actions">
                                        <button class="import-template-btn" title="Import Template">
                                            <i class="fas fa-file-import"></i> Import
                                        </button>
                                        <button class="create-template-btn" title="Create Template">
                                            <i class="fas fa-plus"></i> Create
                                        </button>
                                    </div>
                                </div>
                                
                                <div class="template-list"></div>
                            </div>
                            
                            <div class="template-details-container">
                                <div class="template-details">
                                    <div class="template-preview">
                                        <h4>Select a template to preview</h4>
                                        <p>Choose from the available templates to see details and preview the configuration.</p>
                                    </div>
                                </div>
                            </div>
                        </div>
                    </div>
                    
                    <div class="template-modal-footer">
                        <button class="btn btn-secondary template-cancel">Cancel</button>
                        <button class="btn btn-primary template-apply" disabled>Apply Template</button>
                    </div>
                </div>
            </div>
        `;
        
        document.body.appendChild(this.modalElement);
        
        // Create template card template
        this.cardTemplate = `
            <div class="template-card" data-template-id="{id}">
                <div class="template-card-header">
                    <div class="template-category {category}">{categoryName}</div>
                    <div class="template-difficulty {difficulty}">{difficulty}</div>
                </div>
                
                <div class="template-card-body">
                    <h4 class="template-name">{name}</h4>
                    <p class="template-description">{description}</p>
                    
                    <div class="template-meta">
                        <div class="template-vehicle">
                            <i class="fas fa-car"></i> {targetVehicle}
                        </div>
                        <div class="template-platform">
                            <i class="fas fa-microchip"></i> {platform}
                        </div>
                        <div class="template-gauges">
                            <i class="fas fa-tachometer-alt"></i> {gaugeCount} gauge{gaugeCountPlural}
                        </div>
                        {setupTime}
                    </div>
                </div>
                
                <div class="template-card-footer">
                    <div class="template-compatibility">
                        <div class="compatibility-score score-{compatibilityClass}">
                            {compatibilityScore}%
                        </div>
                    </div>
                    <button class="btn btn-sm btn-outline preview-btn" data-template-id="{id}">
                        Preview
                    </button>
                </div>
            </div>
        `;
        
        // Create template details template
        this.detailsTemplate = `
            <div class="template-details-content">
                <div class="template-header">
                    <div class="template-title">
                        <h3>{name}</h3>
                        <div class="template-badges">
                            <span class="badge badge-{category}">{categoryName}</span>
                            <span class="badge badge-{difficulty}">{difficulty}</span>
                        </div>
                    </div>
                    
                    <div class="template-info">
                        <div class="info-item">
                            <i class="fas fa-car"></i>
                            <span>{targetVehicle}</span>
                        </div>
                        <div class="info-item">
                            <i class="fas fa-user"></i>
                            <span>by {author}</span>
                        </div>
                        <div class="info-item">
                            <i class="fas fa-clock"></i>
                            <span>{estimatedSetupTime}</span>
                        </div>
                    </div>
                </div>
                
                <div class="template-description-full">
                    <p>{description}</p>
                </div>
                
                <div class="template-specs">
                    <div class="spec-group">
                        <h4><i class="fas fa-microchip"></i> Platform</h4>
                        <div class="spec-details">
                            <div class="spec-item">
                                <span class="spec-label">Type:</span>
                                <span class="spec-value">{platform}</span>
                            </div>
                            <div class="spec-item">
                                <span class="spec-label">Board:</span>
                                <span class="spec-value">{board}</span>
                            </div>
                        </div>
                    </div>
                    
                    <div class="spec-group">
                        <h4><i class="fas fa-tachometer-alt"></i> Gauges ({gaugeCount})</h4>
                        <div class="gauge-list">
                            {gaugeList}
                        </div>
                    </div>
                    
                    <div class="spec-group">
                        <h4><i class="fas fa-exclamation-triangle"></i> Alerts ({alertCount})</h4>
                        <div class="alert-list">
                            {alertList}
                        </div>
                    </div>
                </div>
                
                {requiredComponents}
                
                {setupInstructions}
                
                <div class="template-validation">
                    <h4><i class="fas fa-check-circle"></i> Validation</h4>
                    <div class="validation-results">
                        {validationResults}
                    </div>
                </div>
                
                <div class="template-actions-detailed">
                    <button class="btn btn-outline export-template-btn" data-template-id="{id}">
                        <i class="fas fa-file-export"></i> Export Template
                    </button>
                    <button class="btn btn-primary apply-template-btn" data-template-id="{id}">
                        <i class="fas fa-check"></i> Apply This Template
                    </button>
                </div>
            </div>
        `;
    }

    /**
     * Bind event listeners
     */
    bindEvents() {
        // Modal controls
        this.modalElement.querySelector('.template-modal-close').addEventListener('click', () => {
            this.hide();
        });

        this.modalElement.querySelector('.template-cancel').addEventListener('click', () => {
            this.hide();
        });

        this.modalElement.querySelector('.template-apply').addEventListener('click', () => {
            this.applySelectedTemplate();
        });

        // Search functionality
        this.modalElement.querySelector('.template-search-input').addEventListener('input', (e) => {
            this.activeFilters.search = e.target.value;
            this.applyFilters();
        });

        // Filter controls
        this.modalElement.querySelectorAll('.template-filter').forEach(select => {
            select.addEventListener('change', (e) => {
                const filterType = e.target.dataset.filter;
                this.activeFilters[filterType] = e.target.value;
                this.applyFilters();
            });
        });

        this.modalElement.querySelector('.clear-filters-btn').addEventListener('click', () => {
            this.clearFilters();
        });

        // Template actions
        this.modalElement.querySelector('.import-template-btn').addEventListener('click', () => {
            this.showImportDialog();
        });

        this.modalElement.querySelector('.create-template-btn').addEventListener('click', () => {
            this.showCreateTemplateDialog();
        });

        // Dynamic event delegation for template cards and buttons
        this.modalElement.addEventListener('click', (e) => {
            if (e.target.closest('.template-card')) {
                const card = e.target.closest('.template-card');
                const templateId = card.dataset.templateId;
                this.selectTemplate(templateId);
            }

            if (e.target.closest('.preview-btn')) {
                const templateId = e.target.closest('.preview-btn').dataset.templateId;
                this.previewTemplate(templateId);
            }

            if (e.target.closest('.apply-template-btn')) {
                const templateId = e.target.closest('.apply-template-btn').dataset.templateId;
                this.applyTemplate(templateId);
            }

            if (e.target.closest('.export-template-btn')) {
                const templateId = e.target.closest('.export-template-btn').dataset.templateId;
                this.exportTemplate(templateId);
            }
        });

        // Close modal on overlay click
        this.modalElement.querySelector('.template-modal-overlay').addEventListener('click', (e) => {
            if (e.target === e.currentTarget) {
                this.hide();
            }
        });
    }

    /**
     * Show the template browser
     */
    show() {
        this.modalElement.style.display = 'block';
        document.body.style.overflow = 'hidden';
        this.refreshTemplateList();
    }

    /**
     * Hide the template browser
     */
    hide() {
        this.modalElement.style.display = 'none';
        document.body.style.overflow = '';
        this.currentTemplate = null;
    }

    /**
     * Refresh the template list
     */
    refreshTemplateList() {
        const templates = this.templateSystem.getAllTemplates();
        this.filteredTemplates = [...templates];
        this.applyFilters();
        this.updateStats();
    }

    /**
     * Apply current filters to template list
     */
    applyFilters() {
        let filtered = this.templateSystem.searchTemplates(this.activeFilters);
        
        this.filteredTemplates = filtered;
        this.renderTemplateList();
        this.updateStats();
    }

    /**
     * Clear all filters
     */
    clearFilters() {
        this.activeFilters = {
            category: '',
            difficulty: '',
            platform: '',
            search: ''
        };

        // Reset filter controls
        this.modalElement.querySelector('.template-search-input').value = '';
        this.modalElement.querySelectorAll('.template-filter').forEach(select => {
            select.value = '';
        });

        this.applyFilters();
    }

    /**
     * Render the filtered template list
     */
    renderTemplateList() {
        const listContainer = this.modalElement.querySelector('.template-list');
        
        if (this.filteredTemplates.length === 0) {
            listContainer.innerHTML = `
                <div class="no-templates">
                    <i class="fas fa-search"></i>
                    <h4>No templates found</h4>
                    <p>Try adjusting your filters or search terms.</p>
                </div>
            `;
            return;
        }

        const templateCards = this.filteredTemplates.map(template => {
            const preview = this.templateSystem.generatePreview(template.id);
            const categoryInfo = this.templateSystem.templateCategories.get(template.category) || 
                               { name: template.category, color: '#666' };
            
            return this.cardTemplate
                .replace(/{id}/g, template.id)
                .replace(/{name}/g, template.name)
                .replace(/{description}/g, template.description || '')
                .replace(/{category}/g, template.category)
                .replace(/{categoryName}/g, categoryInfo.name)
                .replace(/{difficulty}/g, template.difficulty || 'intermediate')
                .replace(/{targetVehicle}/g, template.targetVehicle || 'Universal')
                .replace(/{platform}/g, template.config.platform?.type || 'Unknown')
                .replace(/{gaugeCount}/g, preview.stats.gaugeCount)
                .replace(/{gaugeCountPlural}/g, preview.stats.gaugeCount !== 1 ? 's' : '')
                .replace(/{setupTime}/g, template.estimatedSetupTime ? 
                    `<div class="template-time"><i class="fas fa-clock"></i> ${template.estimatedSetupTime}</div>` : '')
                .replace(/{compatibilityScore}/g, preview.compatibility.score)
                .replace(/{compatibilityClass}/g, this.getCompatibilityClass(preview.compatibility.score));
        });

        listContainer.innerHTML = templateCards.join('');
    }

    /**
     * Get CSS class for compatibility score
     */
    getCompatibilityClass(score) {
        if (score >= 90) return 'excellent';
        if (score >= 70) return 'good';
        if (score >= 50) return 'fair';
        return 'poor';
    }

    /**
     * Select a template for preview
     */
    selectTemplate(templateId) {
        this.currentTemplate = templateId;
        
        // Update UI selection
        this.modalElement.querySelectorAll('.template-card').forEach(card => {
            card.classList.remove('selected');
        });
        
        const selectedCard = this.modalElement.querySelector(`[data-template-id="${templateId}"]`);
        if (selectedCard) {
            selectedCard.classList.add('selected');
        }

        // Enable apply button
        this.modalElement.querySelector('.template-apply').disabled = false;
        
        this.showTemplateDetails(templateId);
    }

    /**
     * Show detailed view of template
     */
    showTemplateDetails(templateId) {
        const template = this.templateSystem.getTemplate(templateId);
        if (!template) return;

        const validation = this.templateSystem.validateTemplate(template);
        const preview = this.templateSystem.generatePreview(templateId);
        const categoryInfo = this.templateSystem.templateCategories.get(template.category) || 
                           { name: template.category };

        // Build gauge list
        const gaugeList = template.config.gauges?.map(gauge => `
            <div class="gauge-item">
                <div class="gauge-name">${gauge.name}</div>
                <div class="gauge-details">
                    <span class="gauge-type">${gauge.type}</span>
                    <span class="gauge-range">${gauge.range?.min || 0} - ${gauge.range?.max || 100} ${gauge.unit || ''}</span>
                    <span class="gauge-pins">Pins: ${Object.values(gauge.pins || {}).join(', ')}</span>
                </div>
            </div>
        `).join('') || '<p>No gauges configured</p>';

        // Build alert list
        const alertList = template.config.alerts?.map(alert => `
            <div class="alert-item">
                <div class="alert-type">${alert.type}</div>
                <div class="alert-condition">${alert.condition}</div>
                <div class="alert-severity ${alert.severity}">${alert.severity}</div>
            </div>
        `).join('') || '<p>No alerts configured</p>';

        // Build required components
        const requiredComponents = template.requiredComponents ? `
            <div class="spec-group">
                <h4><i class="fas fa-tools"></i> Required Components</h4>
                <ul class="component-list">
                    ${template.requiredComponents.map(component => `<li>${component}</li>`).join('')}
                </ul>
            </div>
        ` : '';

        // Build setup instructions
        const setupInstructions = template.setupInstructions ? `
            <div class="spec-group">
                <h4><i class="fas fa-list-ol"></i> Setup Instructions</h4>
                <ol class="instruction-list">
                    ${template.setupInstructions.map(instruction => `<li>${instruction}</li>`).join('')}
                </ol>
            </div>
        ` : '';

        // Build validation results
        const validationResults = `
            <div class="validation-summary ${validation.isValid ? 'valid' : 'invalid'}">
                <div class="validation-status">
                    <i class="fas fa-${validation.isValid ? 'check-circle' : 'exclamation-triangle'}"></i>
                    ${validation.isValid ? 'Configuration is valid' : 'Configuration has issues'}
                </div>
                ${validation.errors.length > 0 ? `
                    <div class="validation-errors">
                        <h5>Errors:</h5>
                        <ul>
                            ${validation.errors.map(error => `<li>${error.message}</li>`).join('')}
                        </ul>
                    </div>
                ` : ''}
                ${validation.warnings.length > 0 ? `
                    <div class="validation-warnings">
                        <h5>Warnings:</h5>
                        <ul>
                            ${validation.warnings.map(warning => `<li>${warning.message}</li>`).join('')}
                        </ul>
                    </div>
                ` : ''}
            </div>
        `;

        const detailsHtml = this.detailsTemplate
            .replace(/{id}/g, template.id)
            .replace(/{name}/g, template.name)
            .replace(/{description}/g, template.description || '')
            .replace(/{category}/g, template.category)
            .replace(/{categoryName}/g, categoryInfo.name)
            .replace(/{difficulty}/g, template.difficulty || 'intermediate')
            .replace(/{targetVehicle}/g, template.targetVehicle || 'Universal')
            .replace(/{author}/g, template.author || 'Unknown')
            .replace(/{estimatedSetupTime}/g, template.estimatedSetupTime || 'Not specified')
            .replace(/{platform}/g, template.config.platform?.type || 'Unknown')
            .replace(/{board}/g, template.config.platform?.board || 'Unknown')
            .replace(/{gaugeCount}/g, template.config.gauges?.length || 0)
            .replace(/{alertCount}/g, template.config.alerts?.length || 0)
            .replace(/{gaugeList}/g, gaugeList)
            .replace(/{alertList}/g, alertList)
            .replace(/{requiredComponents}/g, requiredComponents)
            .replace(/{setupInstructions}/g, setupInstructions)
            .replace(/{validationResults}/g, validationResults);

        this.modalElement.querySelector('.template-details').innerHTML = detailsHtml;
    }

    /**
     * Preview template without applying
     */
    previewTemplate(templateId) {
        this.selectTemplate(templateId);
        
        // Scroll to details section
        const detailsContainer = this.modalElement.querySelector('.template-details-container');
        detailsContainer.scrollIntoView({ behavior: 'smooth' });
    }

    /**
     * Apply selected template
     */
    applySelectedTemplate() {
        if (!this.currentTemplate) return;
        this.applyTemplate(this.currentTemplate);
    }

    /**
     * Apply a specific template
     */
    applyTemplate(templateId) {
        try {
            const result = this.templateSystem.applyTemplate(templateId);
            
            if (!result.validation.isValid) {
                const proceed = confirm(
                    `This template has validation issues:\n\n${result.validation.errors.map(e => `• ${e.message}`).join('\n')}\n\nDo you want to apply it anyway?`
                );
                
                if (!proceed) return;
            }

            // Apply configuration to main app
            if (this.mainApp && this.mainApp.loadConfiguration) {
                this.mainApp.loadConfiguration(result.config);
                
                // Show success message
                this.showNotification('success', `Template "${result.template.name}" applied successfully!`);
                
                // Log the application
                console.log('Template applied:', result);
                
                this.hide();
            } else {
                throw new Error('Cannot apply template: Main application not available');
            }
            
        } catch (error) {
            console.error('Error applying template:', error);
            this.showNotification('error', `Failed to apply template: ${error.message}`);
        }
    }

    /**
     * Export template to file
     */
    exportTemplate(templateId) {
        try {
            const exportData = this.templateSystem.exportTemplate(templateId);
            const template = this.templateSystem.getTemplate(templateId);
            
            // Create download
            const dataStr = JSON.stringify(exportData, null, 2);
            const dataBlob = new Blob([dataStr], { type: 'application/json' });
            
            const link = document.createElement('a');
            link.href = URL.createObjectURL(dataBlob);
            link.download = `${template.name.replace(/[^a-z0-9]/gi, '_').toLowerCase()}_template.json`;
            link.click();
            
            this.showNotification('success', `Template "${template.name}" exported successfully!`);
            
        } catch (error) {
            console.error('Error exporting template:', error);
            this.showNotification('error', `Failed to export template: ${error.message}`);
        }
    }

    /**
     * Show import template dialog
     */
    showImportDialog() {
        const input = document.createElement('input');
        input.type = 'file';
        input.accept = '.json';
        input.onchange = (e) => {
            const file = e.target.files[0];
            if (!file) return;

            const reader = new FileReader();
            reader.onload = (e) => {
                try {
                    const templateData = JSON.parse(e.target.result);
                    const templateId = this.templateSystem.importTemplate(templateData);
                    
                    this.showNotification('success', 'Template imported successfully!');
                    this.refreshTemplateList();
                    this.selectTemplate(templateId);
                    
                } catch (error) {
                    console.error('Error importing template:', error);
                    this.showNotification('error', `Failed to import template: ${error.message}`);
                }
            };
            reader.readAsText(file);
        };
        input.click();
    }

    /**
     * Show create template dialog
     */
    showCreateTemplateDialog() {
        // Get current configuration
        const currentConfig = this.mainApp?.getCurrentConfiguration?.() || {};
        
        if (!currentConfig.gauges || currentConfig.gauges.length === 0) {
            this.showNotification('warning', 'No configuration available to create template from. Please configure some gauges first.');
            return;
        }

        // Show template creation form
        const templateName = prompt('Enter template name:');
        if (!templateName) return;

        const templateDescription = prompt('Enter template description (optional):') || '';
        const templateCategory = prompt('Enter template category (optional):') || 'custom';

        try {
            const templateId = this.templateSystem.createCustomTemplate(currentConfig, {
                name: templateName,
                description: templateDescription,
                category: templateCategory,
                author: 'User',
                difficulty: 'intermediate',
                targetVehicle: 'Custom Configuration'
            });

            this.showNotification('success', 'Custom template created successfully!');
            this.refreshTemplateList();
            this.selectTemplate(templateId);

        } catch (error) {
            console.error('Error creating template:', error);
            this.showNotification('error', `Failed to create template: ${error.message}`);
        }
    }

    /**
     * Update statistics display
     */
    updateStats() {
        const templateCount = this.filteredTemplates.length;
        const categoryCount = new Set(this.filteredTemplates.map(t => t.category)).size;

        this.modalElement.querySelector('.template-count').textContent = templateCount;
        this.modalElement.querySelector('.category-count').textContent = categoryCount;
    }

    /**
     * Show notification message
     */
    showNotification(type, message) {
        // Create notification element
        const notification = document.createElement('div');
        notification.className = `notification notification-${type}`;
        notification.innerHTML = `
            <div class="notification-content">
                <i class="fas fa-${type === 'success' ? 'check-circle' : type === 'error' ? 'exclamation-circle' : 'info-circle'}"></i>
                <span>${message}</span>
            </div>
            <button class="notification-close">
                <i class="fas fa-times"></i>
            </button>
        `;

        // Add to page
        document.body.appendChild(notification);

        // Auto remove after 5 seconds
        setTimeout(() => {
            if (notification.parentNode) {
                notification.parentNode.removeChild(notification);
            }
        }, 5000);

        // Remove on click
        notification.querySelector('.notification-close').addEventListener('click', () => {
            if (notification.parentNode) {
                notification.parentNode.removeChild(notification);
            }
        });
    }

    /**
     * Get template system instance
     */
    getTemplateSystem() {
        return this.templateSystem;
    }

    /**
     * Refresh data from template system
     */
    refresh() {
        this.refreshTemplateList();
    }
}

// Export for use in main application
if (typeof module !== 'undefined' && module.exports) {
    module.exports = TemplateManagerInterface;
} else if (typeof window !== 'undefined') {
    window.TemplateManagerInterface = TemplateManagerInterface;
}