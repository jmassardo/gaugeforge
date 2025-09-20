/**
 * Context Menu System Tests
 * Tests the context menu functionality for gauges, PIDs, and config sections
 */

const { JSDOM } = require('jsdom');

describe('Context Menu System', () => {
  let dom, document, window, contextMenuManager;

  beforeEach(() => {
    // Set up JSDOM environment
    dom = new JSDOM(`
      <!DOCTYPE html>
      <html>
      <body>
        <!-- Context Menus -->
        <div id="gauge-context-menu" class="context-menu" style="display: none;">
          <ul>
            <li data-action="configure">📊 Configure Gauge</li>
            <li data-action="duplicate">📋 Duplicate</li>
            <li data-action="test">🧪 Test Gauge</li>
            <li class="separator"></li>
            <li data-action="calibrate">🎯 Calibrate</li>
            <li data-action="reset-position">↺ Reset Position</li>
            <li class="separator"></li>
            <li data-action="delete" class="danger">🗑️ Delete</li>
          </ul>
        </div>

        <div id="pid-context-menu" class="context-menu" style="display: none;">
          <ul>
            <li data-action="edit">✏️ Edit PID</li>
            <li data-action="duplicate">📋 Duplicate</li>
            <li data-action="test">🧪 Test PID</li>
            <li class="separator"></li>
            <li data-action="export">📤 Export</li>
            <li data-action="view-details">📋 View Details</li>
            <li class="separator"></li>
            <li data-action="delete" class="danger">🗑️ Delete</li>
          </ul>
        </div>

        <div id="config-section-context-menu" class="context-menu" style="display: none;">
          <ul>
            <li data-action="export-section">📤 Export Section</li>
            <li data-action="import-section">📥 Import Section</li>
            <li data-action="reset-section">↺ Reset to Defaults</li>
            <li class="separator"></li>
            <li data-action="copy-settings">📋 Copy Settings</li>
            <li data-action="paste-settings">📄 Paste Settings</li>
          </ul>
        </div>

        <!-- Test elements -->
        <div id="test-gauge" class="gauge-element" data-context-menu="gauge" data-gauge-id="test-gauge-1" data-gauge-type="analog" data-pid="010C">
          Test Gauge
        </div>

        <tr id="test-pid" class="pid-row" data-context-menu="pid" data-pid-id="010C" data-custom="false">
          <td class="pid-name">Engine RPM</td>
        </tr>

        <section id="test-section" class="config-section" data-context-menu="config-section">
          Test Section
        </section>
      </body>
      </html>
    `, {
      url: 'http://localhost',
      pretendToBeVisual: true,
      resources: 'usable'
    });

    document = dom.window.document;
    window = dom.window;

    // Mock global objects
    global.document = document;
    global.window = window;
    global.localStorage = {
      getItem: jest.fn(),
      setItem: jest.fn()
    };

    // Load the ContextMenuManager class
    const contextMenuCode = require('fs').readFileSync(
      require('path').join(__dirname, '../renderer/script.js'), 
      'utf8'
    );

    // Extract just the ContextMenuManager class (simplified approach)
    const ContextMenuManager = eval(`
      (function() {
        let ContextMenuManager;
        ${contextMenuCode.match(/class ContextMenuManager[\s\S]*?^}/m)[0]}
        return ContextMenuManager;
      })()
    `);

    contextMenuManager = new ContextMenuManager();
  });

  afterEach(() => {
    if (dom) {
      dom.window.close();
    }
  });

  describe('Context Menu Visibility', () => {
    test('should show gauge context menu on right-click', () => {
      const gaugeElement = document.getElementById('test-gauge');
      const gaugeMenu = document.getElementById('gauge-context-menu');

      // Simulate right-click
      const rightClickEvent = new window.MouseEvent('contextmenu', {
        clientX: 100,
        clientY: 100,
        bubbles: true,
        cancelable: true
      });

      gaugeElement.dispatchEvent(rightClickEvent);

      expect(gaugeMenu.style.display).not.toBe('none');
      expect(gaugeMenu.style.left).toBe('100px');
      expect(gaugeMenu.style.top).toBe('100px');
    });

    test('should show PID context menu on right-click', () => {
      const pidElement = document.getElementById('test-pid');
      const pidMenu = document.getElementById('pid-context-menu');

      const rightClickEvent = new window.MouseEvent('contextmenu', {
        clientX: 150,
        clientY: 150,
        bubbles: true,
        cancelable: true
      });

      pidElement.dispatchEvent(rightClickEvent);

      expect(pidMenu.style.display).not.toBe('none');
      expect(pidMenu.style.left).toBe('150px');
      expect(pidMenu.style.top).toBe('150px');
    });

    test('should show config section context menu on right-click', () => {
      const sectionElement = document.getElementById('test-section');
      const sectionMenu = document.getElementById('config-section-context-menu');

      const rightClickEvent = new window.MouseEvent('contextmenu', {
        clientX: 200,
        clientY: 200,
        bubbles: true,
        cancelable: true
      });

      sectionElement.dispatchEvent(rightClickEvent);

      expect(sectionMenu.style.display).not.toBe('none');
      expect(sectionMenu.style.left).toBe('200px');
      expect(sectionMenu.style.top).toBe('200px');
    });
  });

  describe('Context Menu Actions', () => {
    test('should handle gauge actions', () => {
      const actionSpy = jest.fn();
      document.addEventListener('contextMenuAction', actionSpy);

      const gaugeElement = document.getElementById('test-gauge');
      contextMenuManager.currentTarget = gaugeElement;

      // Simulate clicking configure action
      contextMenuManager.handleAction('configure', gaugeElement);

      expect(actionSpy).toHaveBeenCalledWith(
        expect.objectContaining({
          detail: {
            action: 'configure',
            target: gaugeElement
          }
        })
      );
    });

    test('should handle PID actions', () => {
      const actionSpy = jest.fn();
      document.addEventListener('contextMenuAction', actionSpy);

      const pidElement = document.getElementById('test-pid');
      contextMenuManager.currentTarget = pidElement;

      // Simulate clicking edit action
      contextMenuManager.handleAction('edit', pidElement);

      expect(actionSpy).toHaveBeenCalledWith(
        expect.objectContaining({
          detail: {
            action: 'edit',
            target: pidElement
          }
        })
      );
    });

    test('should handle section actions', () => {
      const actionSpy = jest.fn();
      document.addEventListener('contextMenuAction', actionSpy);

      const sectionElement = document.getElementById('test-section');
      contextMenuManager.currentTarget = sectionElement;

      // Simulate clicking export action
      contextMenuManager.handleAction('export-section', sectionElement);

      expect(actionSpy).toHaveBeenCalledWith(
        expect.objectContaining({
          detail: {
            action: 'export-section',
            target: sectionElement
          }
        })
      );
    });
  });

  describe('Menu Item State Updates', () => {
    test('should disable test action for gauges without PID', () => {
      const gaugeElement = document.getElementById('test-gauge');
      gaugeElement.dataset.pid = 'none'; // No PID assigned

      const menu = document.getElementById('gauge-context-menu');
      const testItem = menu.querySelector('[data-action="test"]');

      contextMenuManager.updateMenuItems(menu, gaugeElement);

      expect(testItem.classList.contains('disabled')).toBe(true);
      expect(testItem.title).toBe('Assign a PID to test this gauge');
    });

    test('should disable delete action for built-in PIDs', () => {
      const pidElement = document.getElementById('test-pid');
      pidElement.dataset.custom = 'false'; // Built-in PID

      const menu = document.getElementById('pid-context-menu');
      const deleteItem = menu.querySelector('[data-action="delete"]');

      contextMenuManager.updateMenuItems(menu, pidElement);

      expect(deleteItem.classList.contains('disabled')).toBe(true);
      expect(deleteItem.title).toBe('Cannot delete built-in PIDs');
    });

    test('should enable actions appropriately', () => {
      const gaugeElement = document.getElementById('test-gauge');
      gaugeElement.dataset.pid = '010C'; // Has PID assigned

      const menu = document.getElementById('gauge-context-menu');
      const testItem = menu.querySelector('[data-action="test"]');

      contextMenuManager.updateMenuItems(menu, gaugeElement);

      expect(testItem.classList.contains('disabled')).toBe(false);
      expect(testItem.title).toBe('Send test value to gauge');
    });
  });

  describe('Menu Hiding', () => {
    test('should hide menu on click outside', () => {
      const gaugeMenu = document.getElementById('gauge-context-menu');
      gaugeMenu.style.display = 'block';

      const clickEvent = new window.MouseEvent('click', {
        bubbles: true
      });

      document.body.dispatchEvent(clickEvent);

      expect(gaugeMenu.style.display).toBe('none');
    });

    test('should hide menu on escape key', () => {
      const gaugeMenu = document.getElementById('gauge-context-menu');
      gaugeMenu.style.display = 'block';

      const escapeEvent = new window.KeyboardEvent('keydown', {
        key: 'Escape',
        bubbles: true
      });

      document.dispatchEvent(escapeEvent);

      expect(gaugeMenu.style.display).toBe('none');
    });
  });

  describe('Viewport Positioning', () => {
    test('should adjust menu position when near viewport edge', () => {
      // Mock viewport dimensions
      Object.defineProperty(window, 'innerWidth', { value: 1000, configurable: true });
      Object.defineProperty(window, 'innerHeight', { value: 800, configurable: true });

      const gaugeElement = document.getElementById('test-gauge');
      const gaugeMenu = document.getElementById('gauge-context-menu');

      // Mock menu dimensions
      gaugeMenu.getBoundingClientRect = jest.fn().mockReturnValue({
        width: 200,
        height: 250,
        right: 1050, // Would go off-screen
        bottom: 900  // Would go off-screen
      });

      const rightClickEvent = new window.MouseEvent('contextmenu', {
        clientX: 950, // Near right edge
        clientY: 700, // Near bottom edge
        bubbles: true,
        cancelable: true
      });

      contextMenuManager.show(rightClickEvent);

      // Menu should be repositioned to stay within viewport
      expect(gaugeMenu.style.left).toBe('795px'); // 1000 - 200 - 5
      expect(gaugeMenu.style.top).toBe('545px');  // 800 - 250 - 5
    });
  });
});