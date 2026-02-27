/**
 * Base Page Object Model for GaugeForge E2E Tests
 * Provides common functionality for all page objects
 */

const { expect } = require('@playwright/test');
const fs = require('fs').promises;
const path = require('path');

/**
 * Base Page Object - Common functionality for all pages
 */
class BasePage {
    constructor(page) {
        this.page = page;
        this.timeout = 10000;
    }

    /**
     * Navigate to a specific section of the application
     */
    async navigateToSection(sectionName) {
        const navLink = this.page.locator(`[data-section="${sectionName}"]`);
        await navLink.click();
        await this.waitForSectionActive(sectionName);
    }

    /**
     * Wait for a section to become active
     */
    async waitForSectionActive(sectionName) {
        await this.page.locator(`#${sectionName}-section.active`).waitFor({
            state: 'visible',
            timeout: this.timeout
        });
    }

    /**
     * Take a screenshot with timestamp
     */
    async takeScreenshot(name) {
        const timestamp = new Date().toISOString().replace(/[:.]/g, '-');
        const filename = `${name}-${timestamp}.png`;
        const screenshotPath = path.join('test-results', 'screenshots', filename);
        
        await this.page.screenshot({ 
            path: screenshotPath,
            fullPage: true 
        });
        
        return screenshotPath;
    }

    /**
     * Wait for application to be fully loaded
     */
    async waitForAppReady() {
        // Wait for main app container
        await this.page.locator('#app').waitFor({ state: 'visible' });
        
        // Wait for navigation to be loaded
        await this.page.locator('.nav-container').waitFor({ state: 'visible' });
        
        // Wait for any loading spinners to disappear
        await this.page.locator('.loading, .spinner').waitFor({ 
            state: 'hidden',
            timeout: 5000 
        }).catch(() => {
            // Loading spinners might not exist, that's okay
        });
        
        // Wait for network to be idle
        await this.page.waitForLoadState('networkidle');
    }

    /**
     * Check for error messages on the page
     */
    async getErrorMessages() {
        const errorElements = await this.page.locator('.error-message, .alert-danger, .error').all();
        const errors = [];
        
        for (const element of errorElements) {
            const text = await element.textContent();
            if (text && text.trim()) {
                errors.push(text.trim());
            }
        }
        
        return errors;
    }

    /**
     * Verify no error messages are present
     */
    async expectNoErrors() {
        const errors = await this.getErrorMessages();
        expect(errors).toHaveLength(0);
    }

    /**
     * Fill a form field with validation
     */
    async fillField(selector, value, options = {}) {
        const field = this.page.locator(selector);
        await field.waitFor({ state: 'visible' });
        
        if (options.clear !== false) {
            await field.clear();
        }
        
        await field.fill(value);
        
        if (options.validate !== false) {
            await expect(field).toHaveValue(value);
        }
        
        // Trigger change events
        await field.blur();
    }

    /**
     * Select from dropdown with validation
     */
    async selectFromDropdown(selector, value) {
        const dropdown = this.page.locator(selector);
        await dropdown.waitFor({ state: 'visible' });
        await dropdown.selectOption(value);
        await expect(dropdown).toHaveValue(value);
    }

    /**
     * Click button and wait for action to complete
     */
    async clickButton(selector, options = {}) {
        const button = this.page.locator(selector);
        await button.waitFor({ state: 'visible' });
        
        if (options.expectDisabled) {
            await expect(button).toBeDisabled();
            return;
        }
        
        await expect(button).toBeEnabled();
        await button.click();
        
        // Wait for any loading states
        if (options.waitForLoad !== false) {
            await this.page.waitForTimeout(100); // Small delay for UI updates
        }
    }

    /**
     * Wait for a toast/notification message
     */
    async waitForNotification(message, type = 'success') {
        const notification = this.page.locator(`.notification, .toast, .alert-${type}`);
        await notification.waitFor({ state: 'visible' });
        
        if (message) {
            await expect(notification).toContainText(message);
        }
        
        return notification;
    }

    /**
     * Verify page title
     */
    async expectTitle(expectedTitle) {
        await expect(this.page).toHaveTitle(expectedTitle);
    }

    /**
     * Get current configuration file name
     */
    async getCurrentFileName() {
        const fileDisplay = this.page.locator('#current-file-name');
        return await fileDisplay.textContent();
    }

    /**
     * Verify configuration has been modified
     */
    async expectConfigurationModified(isModified = true) {
        const indicator = this.page.locator('.modified-indicator, .unsaved-changes');
        
        if (isModified) {
            await expect(indicator).toBeVisible();
        } else {
            await expect(indicator).not.toBeVisible();
        }
    }

    /**
     * Verify responsive design at different screen sizes
     */
    async testResponsiveBreakpoints() {
        const breakpoints = [
            { width: 1920, height: 1080, name: 'desktop-large' },
            { width: 1280, height: 720, name: 'desktop' },
            { width: 1024, height: 768, name: 'tablet' },
            { width: 375, height: 667, name: 'mobile' }
        ];

        const results = {};

        for (const breakpoint of breakpoints) {
            await this.page.setViewportSize({ 
                width: breakpoint.width, 
                height: breakpoint.height 
            });
            
            await this.page.waitForTimeout(500); // Allow for responsive transitions
            
            // Check if navigation is accessible
            const navVisible = await this.page.locator('.nav-container').isVisible();
            const contentVisible = await this.page.locator('.content-area').isVisible();
            
            results[breakpoint.name] = {
                navigation: navVisible,
                content: contentVisible,
                screenshot: await this.takeScreenshot(`responsive-${breakpoint.name}`)
            };
        }

        return results;
    }

    /**
     * Performance monitoring utilities
     */
    async startPerformanceMonitoring() {
        await this.page.evaluate(() => {
            window.performanceMarks = [];
            window.performanceStart = performance.now();
        });
    }

    async endPerformanceMonitoring() {
        const metrics = await this.page.evaluate(() => {
            const endTime = performance.now();
            const duration = endTime - window.performanceStart;
            
            return {
                duration,
                memory: performance.memory ? {
                    used: performance.memory.usedJSHeapSize,
                    total: performance.memory.totalJSHeapSize,
                    limit: performance.memory.jsHeapSizeLimit
                } : null,
                marks: window.performanceMarks || []
            };
        });

        return metrics;
    }

    /**
     * Accessibility testing helpers
     */
    async runAccessibilityCheck() {
        // This would integrate with axe-core
        const accessibilityResults = await this.page.evaluate(() => {
            if (window.axe) {
                return window.axe.run();
            }
            return { violations: [], passes: [] };
        });

        return accessibilityResults;
    }

    /**
     * Keyboard navigation testing
     */
    async testKeyboardNavigation() {
        const focusableElements = await this.page.locator('a, button, input, select, textarea, [tabindex]:not([tabindex="-1"])').all();
        const results = [];

        for (let i = 0; i < focusableElements.length; i++) {
            await this.page.keyboard.press('Tab');
            const focused = await this.page.locator(':focus').first();
            const tagName = await focused.evaluate(el => el.tagName.toLowerCase());
            const id = await focused.evaluate(el => el.id);
            
            results.push({ index: i, tagName, id });
        }

        return results;
    }

    /**
     * Mock data injection for testing
     */
    async injectMockData(mockData) {
        await this.page.evaluate((data) => {
            window.mockData = data;
            window.postMessage({ type: 'MOCK_DATA_INJECTED', data }, '*');
        }, mockData);
    }

    /**
     * Wait for and capture console messages
     */
    setupConsoleCapture() {
        this.consoleMessages = [];
        
        this.page.on('console', (msg) => {
            this.consoleMessages.push({
                type: msg.type(),
                text: msg.text(),
                timestamp: new Date().toISOString()
            });
        });

        this.page.on('pageerror', (error) => {
            this.consoleMessages.push({
                type: 'error',
                text: error.message,
                stack: error.stack,
                timestamp: new Date().toISOString()
            });
        });
    }

    getConsoleMessages(type = null) {
        if (!type) return this.consoleMessages;
        return this.consoleMessages.filter(msg => msg.type === type);
    }

    expectNoConsoleErrors() {
        const errors = this.getConsoleMessages('error');
        expect(errors).toHaveLength(0);
    }
}

module.exports = { BasePage };