/**
 * Template Preview Integration
 * 
 * Integrates the template preview system with the existing template browser
 * and configuration management system.
 * 
 * @version 1.0.0
 * @author GaugeForge Team
 */

class TemplatePreviewIntegration {
    constructor() {
        this.previewSystem = null;
        this.templateBrowser = null;
        this.configManager = null;
        this.currentTemplate = null;
        
        this.init();
    }

    async init() {
        try {
            // Initialize the preview system
            this.previewSystem = new TemplatePreviewSystem();
            
            // Set up event listeners
            this.setupEventListeners();
            
            // Wait for other systems to be ready
            await this.waitForSystems();
            
            // Integrate with existing systems
            this.integrateWithTemplateBrowser();
            this.integrateWithConfigManager();
            
            console.log('Template Preview Integration initialized');
        } catch (error) {
            console.error('Failed to initialize Template Preview Integration:', error);
        }
    }

    /**
     * Set up global event listeners for preview system
     */
    setupEventListeners() {
        // Listen for template preview requests
        document.addEventListener('template-preview-request', (event) => {
            this.showTemplatePreview(event.detail.template);
        });

        // Listen for template application from preview
        document.addEventListener('template-apply', (event) => {
            this.handleTemplateApplication(event.detail.template);
        });

        // Listen for template comparison requests
        document.addEventListener('template-compare', (event) => {
            this.handleTemplateComparison(event.detail.template);
        });

        // Listen for template browser integration requests
        document.addEventListener('template-browser-ready', (event) => {
            this.templateBrowser = event.detail.browser;
            this.integrateWithTemplateBrowser();
        });

        // Listen for config manager integration requests
        document.addEventListener('config-manager-ready', (event) => {
            this.configManager = event.detail.manager;
            this.integrateWithConfigManager();
        });
    }

    /**
     * Wait for required systems to be available
     */
    async waitForSystems() {
        return new Promise((resolve) => {
            const checkInterval = 100;
            const maxWait = 5000;
            let elapsed = 0;

            const check = () => {
                // Check if we have the minimum required systems
                if (window.TemplatePreviewSystem) {
                    resolve();
                    return;
                }

                elapsed += checkInterval;
                if (elapsed >= maxWait) {
                    console.warn('Template systems not fully available, proceeding anyway');
                    resolve();
                    return;
                }

                setTimeout(check, checkInterval);
            };

            check();
        });
    }

    /**
     * Integrate with the existing template browser
     */
    integrateWithTemplateBrowser() {
        // Add preview buttons to existing template cards
        this.addPreviewButtonsToTemplateCards();
        
        // Enhance template browser with preview integration
        this.enhanceTemplateBrowser();
        
        // Set up template browser event listeners
        this.setupTemplateBrowserIntegration();
    }

    /**
     * Add preview buttons to existing template cards
     */
    addPreviewButtonsToTemplateCards() {
        // Find all existing template cards
        const templateCards = document.querySelectorAll('.template-card, [data-template-id]');
        
        templateCards.forEach(card => {
            if (card.querySelector('.template-preview-btn')) {
                return; // Already has preview button
            }
            
            const templateId = card.dataset.templateId || card.getAttribute('data-template');
            if (!templateId) return;
            
            // Create preview button
            const previewBtn = document.createElement('button');
            previewBtn.className = 'template-preview-btn btn btn-secondary btn-sm';
            previewBtn.innerHTML = '<i class="fas fa-eye"></i> Preview';
            previewBtn.title = 'Preview template before applying';
            
            // Add click handler
            previewBtn.addEventListener('click', (e) => {
                e.stopPropagation();
                this.requestTemplatePreview(templateId);
            });
            
            // Find the best place to add the button
            const actionsContainer = card.querySelector('.template-actions, .card-actions');
            if (actionsContainer) {
                // Add to existing actions container
                actionsContainer.appendChild(previewBtn);
            } else {
                // Create actions container if it doesn't exist
                const newActionsContainer = document.createElement('div');
                newActionsContainer.className = 'template-actions';
                newActionsContainer.appendChild(previewBtn);
                card.appendChild(newActionsContainer);
            }
        });
    }

    /**
     * Enhance the template browser with preview functionality
     */
    enhanceTemplateBrowser() {
        // Add global preview functionality to template browser modal
        const templateBrowserModal = document.querySelector('.template-browser-modal');
        if (templateBrowserModal) {
            // Add preview-related CSS classes
            templateBrowserModal.classList.add('preview-enhanced');
            
            // Enhance template grid with preview functionality
            this.enhanceTemplateGrid(templateBrowserModal);
        }
    }

    /**
     * Enhance template grid with preview functionality
     */
    enhanceTemplateGrid(browserModal) {
        const templateGrid = browserModal.querySelector('#templateGrid, .template-grid');
        if (!templateGrid) return;
        
        // Add event delegation for dynamically added template cards
        templateGrid.addEventListener('click', (e) => {
            // Handle preview button clicks
            if (e.target.closest('.template-preview-btn')) {
                const templateCard = e.target.closest('.template-card, [data-template-id]');
                const templateId = templateCard?.dataset.templateId || templateCard?.getAttribute('data-template');
                
                if (templateId) {
                    this.requestTemplatePreview(templateId);
                }
            }
            
            // Handle template card double-click for preview
            if (e.detail === 2 && e.target.closest('.template-card')) {
                const templateCard = e.target.closest('.template-card');
                const templateId = templateCard?.dataset.templateId || templateCard?.getAttribute('data-template');
                
                if (templateId) {
                    this.requestTemplatePreview(templateId);
                }
            }
        });
        
        // Add keyboard shortcuts
        templateGrid.addEventListener('keydown', (e) => {
            if (e.key === 'Enter' || e.key === ' ') {
                const focusedCard = templateGrid.querySelector('.template-card:focus');
                if (focusedCard) {
                    const templateId = focusedCard.dataset.templateId || focusedCard.getAttribute('data-template');
                    if (templateId) {
                        this.requestTemplatePreview(templateId);
                    }
                }
            }
        });
    }

    /**
     * Set up template browser integration event listeners
     */
    setupTemplateBrowserIntegration() {
        // Listen for template browser opening
        document.addEventListener('template-browser-opened', () => {
            // Refresh preview buttons when browser opens
            setTimeout(() => {
                this.addPreviewButtonsToTemplateCards();
            }, 500);
        });
        
        // Listen for template grid refresh
        document.addEventListener('template-grid-refreshed', () => {
            // Re-add preview buttons to new cards
            setTimeout(() => {
                this.addPreviewButtonsToTemplateCards();
            }, 100);
        });
    }

    /**
     * Integrate with the config manager
     */
    integrateWithConfigManager() {
        // Add preview functionality to config manager
        if (this.configManager && typeof this.configManager.addPreviewSupport === 'function') {
            this.configManager.addPreviewSupport(this.previewSystem);
        }
        
        // Enhance configuration loading with preview support
        this.enhanceConfigurationManagement();
    }

    /**
     * Enhance configuration management with preview support
     */
    enhanceConfigurationManagement() {
        // Add preview option to configuration dialogs
        const configDialogs = document.querySelectorAll('.config-dialog, .template-selection-dialog');
        
        configDialogs.forEach(dialog => {
            if (dialog.classList.contains('preview-enhanced')) {
                return; // Already enhanced
            }
            
            dialog.classList.add('preview-enhanced');
            
            // Add preview buttons to template selection options
            const templateOptions = dialog.querySelectorAll('.template-option, .config-template-item');
            templateOptions.forEach(option => {
                this.addPreviewButtonToConfigOption(option);
            });
        });
    }

    /**
     * Add preview button to configuration template option
     */
    addPreviewButtonToConfigOption(option) {
        if (option.querySelector('.template-preview-btn')) {
            return; // Already has preview button
        }
        
        const templateId = option.dataset.templateId || option.getAttribute('data-template');
        if (!templateId) return;
        
        const previewBtn = document.createElement('button');
        previewBtn.className = 'template-preview-btn btn btn-sm btn-outline';
        previewBtn.innerHTML = '<i class="fas fa-eye"></i>';
        previewBtn.title = 'Preview template';
        
        previewBtn.addEventListener('click', (e) => {
            e.stopPropagation();
            e.preventDefault();
            this.requestTemplatePreview(templateId);
        });
        
        // Add to option
        const actionsContainer = option.querySelector('.template-actions');
        if (actionsContainer) {
            actionsContainer.appendChild(previewBtn);
        } else {
            option.appendChild(previewBtn);
        }
    }

    /**
     * Request template preview by template ID
     */
    async requestTemplatePreview(templateId) {
        try {
            // Load template data
            const template = await this.loadTemplateData(templateId);
            if (!template) {
                console.error('Template not found:', templateId);
                this.showErrorMessage('Template not found');
                return;
            }
            
            // Show preview
            this.showTemplatePreview(template);
            
        } catch (error) {
            console.error('Failed to load template for preview:', error);
            this.showErrorMessage('Failed to load template preview');
        }
    }

    /**
     * Load template data by ID
     */
    async loadTemplateData(templateId) {
        // Try to get template from various sources
        
        // 1. Try template library if available
        if (window.templateLibrary && typeof window.templateLibrary.getTemplate === 'function') {
            const template = window.templateLibrary.getTemplate(templateId);
            if (template) return template;
        }
        
        // 2. Try configuration template manager
        if (window.configurationTemplateManager && typeof window.configurationTemplateManager.getTemplate === 'function') {
            const template = window.configurationTemplateManager.getTemplate(templateId);
            if (template) return template;
        }
        
        // 3. Try to load from examples directory
        try {
            const response = await fetch(`../examples/templates/${templateId}.yaml`);
            if (response.ok) {
                const yamlText = await response.text();
                const template = this.parseYAMLTemplate(yamlText);
                if (template) return template;
            }
        } catch (error) {
            console.warn('Failed to load template from examples:', error);
        }
        
        // 4. Try to get from global template cache
        if (window.templateCache && window.templateCache[templateId]) {
            return window.templateCache[templateId];
        }
        
        return null;
    }

    /**
     * Parse YAML template data
     */
    parseYAMLTemplate(yamlText) {
        try {
            // Simple YAML parsing for template data
            // In a real implementation, you'd use a proper YAML parser
            const template = this.simpleYAMLParse(yamlText);
            return template;
        } catch (error) {
            console.error('Failed to parse YAML template:', error);
            return null;
        }
    }

    /**
     * Simple YAML parser for template data
     * Note: This is a simplified parser for basic YAML structures
     */
    simpleYAMLParse(yamlText) {
        // This is a very basic YAML parser for demonstration
        // In production, use a proper YAML parsing library like js-yaml
        try {
            // Remove comments and empty lines
            const lines = yamlText.split('\n').filter(line => 
                line.trim() && !line.trim().startsWith('#')
            );
            
            const result = {};
            let currentSection = result;
            let sectionStack = [result];
            let currentIndent = 0;
            
            lines.forEach(line => {
                const trimmed = line.trim();
                if (!trimmed) return;
                
                const indent = line.length - line.trimLeft().length;
                const parts = trimmed.split(':');
                
                if (parts.length >= 2) {
                    const key = parts[0].trim();
                    const value = parts.slice(1).join(':').trim();
                    
                    // Handle indentation changes
                    if (indent > currentIndent) {
                        // Going deeper
                        currentIndent = indent;
                    } else if (indent < currentIndent) {
                        // Going back up
                        while (sectionStack.length > 1 && indent < currentIndent) {
                            sectionStack.pop();
                            currentIndent -= 2; // Assuming 2-space indentation
                        }
                        currentSection = sectionStack[sectionStack.length - 1];
                    }
                    
                    if (value) {
                        // Parse value
                        let parsedValue = value;
                        if (value === 'true') parsedValue = true;
                        else if (value === 'false') parsedValue = false;
                        else if (!isNaN(value) && value.trim() !== '') parsedValue = Number(value);
                        else if (value.startsWith('"') && value.endsWith('"')) {
                            parsedValue = value.slice(1, -1);
                        }
                        
                        currentSection[key] = parsedValue;
                    } else {
                        // New section
                        currentSection[key] = {};
                        sectionStack.push(currentSection[key]);
                        currentSection = currentSection[key];
                        currentIndent = indent;
                    }
                }
            });
            
            return result;
        } catch (error) {
            console.error('YAML parsing error:', error);
            return null;
        }
    }

    /**
     * Show template preview
     */
    showTemplatePreview(template) {
        if (!this.previewSystem) {
            console.error('Preview system not available');
            return;
        }
        
        this.currentTemplate = template;
        this.previewSystem.showPreview(template);
    }

    /**
     * Handle template application from preview
     */
    handleTemplateApplication(template) {
        // Emit event for main application to handle
        const event = new CustomEvent('apply-template-from-preview', {
            detail: { 
                template: template,
                source: 'preview'
            }
        });
        document.dispatchEvent(event);
        
        // If config manager is available, apply template
        if (this.configManager && typeof this.configManager.applyTemplate === 'function') {
            this.configManager.applyTemplate(template);
        }
        
        // Show success notification
        this.showSuccessMessage('Template applied successfully');
    }

    /**
     * Handle template comparison
     */
    handleTemplateComparison(template) {
        // Emit event for comparison system
        const event = new CustomEvent('open-template-comparison', {
            detail: { 
                template: template,
                source: 'preview'
            }
        });
        document.dispatchEvent(event);
        
        console.log('Template comparison requested for:', template.id || template.name);
    }

    /**
     * Show success message
     */
    showSuccessMessage(message) {
        this.showNotification(message, 'success');
    }

    /**
     * Show error message
     */
    showErrorMessage(message) {
        this.showNotification(message, 'error');
    }

    /**
     * Show notification
     */
    showNotification(message, type = 'info') {
        // Try to use existing notification system
        if (window.notificationManager && typeof window.notificationManager.show === 'function') {
            window.notificationManager.show(message, type);
            return;
        }
        
        // Fallback to simple notification
        const notification = document.createElement('div');
        notification.className = `notification notification-${type}`;
        notification.textContent = message;
        notification.style.cssText = `
            position: fixed;
            top: 20px;
            right: 20px;
            background: ${type === 'success' ? '#4caf50' : type === 'error' ? '#f44336' : '#2196f3'};
            color: white;
            padding: 12px 20px;
            border-radius: 4px;
            box-shadow: 0 4px 12px rgba(0,0,0,0.3);
            z-index: 10000;
            animation: slideInRight 0.3s ease;
        `;
        
        document.body.appendChild(notification);
        
        // Remove after 3 seconds
        setTimeout(() => {
            notification.style.animation = 'slideOutRight 0.3s ease';
            setTimeout(() => {
                if (notification.parentNode) {
                    notification.parentNode.removeChild(notification);
                }
            }, 300);
        }, 3000);
    }

    /**
     * Initialize integration with existing systems
     */
    static async initialize() {
        const integration = new TemplatePreviewIntegration();
        
        // Make integration globally available
        window.templatePreviewIntegration = integration;
        
        // Emit ready event
        document.dispatchEvent(new CustomEvent('template-preview-integration-ready', {
            detail: { integration }
        }));
        
        return integration;
    }

    /**
     * Destroy the integration
     */
    destroy() {
        if (this.previewSystem) {
            this.previewSystem.destroy();
        }
        
        // Remove preview buttons
        const previewButtons = document.querySelectorAll('.template-preview-btn');
        previewButtons.forEach(btn => btn.remove());
        
        // Remove enhanced classes
        const enhancedElements = document.querySelectorAll('.preview-enhanced');
        enhancedElements.forEach(el => el.classList.remove('preview-enhanced'));
    }
}

// Auto-initialize when DOM is ready
if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', () => {
        TemplatePreviewIntegration.initialize();
    });
} else {
    TemplatePreviewIntegration.initialize();
}

// Export for use in other modules
if (typeof module !== 'undefined' && module.exports) {
    module.exports = TemplatePreviewIntegration;
} else {
    window.TemplatePreviewIntegration = TemplatePreviewIntegration;
}

// Add animation styles
const style = document.createElement('style');
style.textContent = `
@keyframes slideInRight {
    from {
        transform: translateX(100%);
        opacity: 0;
    }
    to {
        transform: translateX(0);
        opacity: 1;
    }
}

@keyframes slideOutRight {
    from {
        transform: translateX(0);
        opacity: 1;
    }
    to {
        transform: translateX(100%);
        opacity: 0;
    }
}

.template-preview-btn {
    margin: 4px;
    transition: all 0.2s ease;
}

.template-preview-btn:hover {
    transform: translateY(-1px);
    box-shadow: 0 2px 8px rgba(0, 122, 204, 0.3);
}

.template-actions {
    display: flex;
    gap: 8px;
    margin-top: 8px;
    flex-wrap: wrap;
}

.notification {
    font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', sans-serif;
    font-size: 14px;
    font-weight: 500;
}
`;
document.head.appendChild(style);