/**
 * DOM Helper Utilities
 * 
 * Pure utility functions for DOM manipulation and element creation.
 * Extracted from renderer/script.js to improve maintainability.
 */

'use strict';

class DOMHelpers {
  /**
   * Create a DOM element with optional class and content
   * @param {string} tag - HTML tag name
   * @param {string} className - CSS class name
   * @param {string} textContent - Text content for the element
   * @returns {HTMLElement} Created element
   */
  static createElement(tag, className = '', textContent = '') {
    const element = document.createElement(tag);
    if (className) {
      element.className = className;
    }
    if (textContent) {
      element.textContent = textContent;
    }
    return element;
  }

  /**
   * Find existing element or create new one
   * @param {string} selector - CSS selector
   * @param {Element} parent - Parent element to search in
   * @returns {HTMLElement} Found or created element
   */
  static findOrCreate(selector, parent = document) {
    let element = parent.querySelector(selector);
    if (!element) {
      // Extract tag from selector (simple cases only)
      const tag = selector.startsWith('#') ? 'div' : 
                  selector.startsWith('.') ? 'div' : 
                  selector.toLowerCase();
      element = this.createElement(tag);
      
      // Apply ID or class from selector
      if (selector.startsWith('#')) {
        element.id = selector.slice(1);
      } else if (selector.startsWith('.')) {
        element.className = selector.slice(1);
      }
    }
    return element;
  }

  /**
   * Toggle element visibility
   * @param {HTMLElement} element - Element to toggle
   * @param {boolean} show - Whether to show the element
   */
  static toggleVisibility(element, show) {
    if (!element) {
      return;
    }
    element.style.display = show ? 'block' : 'none';
  }

  /**
   * Add multiple CSS classes to an element
   * @param {HTMLElement} element - Target element
   * @param {...string} classNames - Class names to add
   */
  static addClasses(element, ...classNames) {
    if (!element) {
      return;
    }
    element.classList.add(...classNames);
  }

  /**
   * Remove multiple CSS classes from an element
   * @param {HTMLElement} element - Target element
   * @param {...string} classNames - Class names to remove
   */
  static removeClasses(element, ...classNames) {
    if (!element) {
      return;
    }
    element.classList.remove(...classNames);
  }

  /**
   * Clear all child elements from a parent
   * @param {HTMLElement} parent - Parent element to clear
   */
  static clearChildren(parent) {
    if (!parent) {
      return;
    }
    while (parent.firstChild) {
      parent.removeChild(parent.firstChild);
    }
  }

  /**
   * Set multiple attributes on an element
   * @param {HTMLElement} element - Target element
   * @param {Object} attributes - Object with attribute key-value pairs
   */
  static setAttributes(element, attributes) {
    if (!element || !attributes) {
      return;
    }
    
    Object.entries(attributes).forEach(([key, value]) => {
      element.setAttribute(key, value);
    });
  }

  /**
   * Escape HTML special characters to prevent XSS
   * @param {string} text - Text to escape
   * @returns {string} Escaped text
   */
  static escapeHTML(text) {
    if (typeof text !== 'string') {
      return '';
    }
    
    const div = document.createElement('div');
    div.textContent = text;
    return div.innerHTML;
  }
}

// For Node.js testing environment
if (typeof module !== 'undefined' && module.exports) {
  module.exports = { DOMHelpers };
}

// For browser environment
if (typeof window !== 'undefined') {
  window.DOMHelpers = DOMHelpers;
}