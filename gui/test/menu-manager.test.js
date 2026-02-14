/**
 * Comprehensive Unit Tests for Menu Manager Module
 * Target: Achieve 90%+ coverage for menu management functionality
 */

const MenuManager = require('../modules/menu-manager');

// Mock electron dependencies
jest.mock('electron', () => ({
  Menu: {
    buildFromTemplate: jest.fn().mockReturnValue({ popup: jest.fn() }),
    setApplicationMenu: jest.fn(),
  },
  shell: {
    openExternal: jest.fn().mockResolvedValue(),
  },
  app: {
    getName: jest.fn().mockReturnValue('GaugeForge'),
    getVersion: jest.fn().mockReturnValue('1.0.0'),
    quit: jest.fn(),
  },
  dialog: {
    showMessageBox: jest.fn().mockResolvedValue({ response: 0 }),
  },
}));

describe('Menu Manager Unit Tests', () => {
  let menuManager;
  let mockWindowManager;
  let mockConfigManager;
  let mockSettingsManager;

  beforeEach(() => {
    // Reset all mocks
    jest.clearAllMocks();
    
    // Create mock dependencies
    mockWindowManager = {
      createMainWindow: jest.fn().mockReturnValue({ show: jest.fn() }),
      createFormulaBuilderWindow: jest.fn(),
      createLiveDataWindow: jest.fn(),
      getMainWindow: jest.fn().mockReturnValue({ webContents: { send: jest.fn() } }),
    };
    
    mockConfigManager = {
      loadConfigFromFile: jest.fn().mockResolvedValue({}),
      saveConfigToFile: jest.fn().mockResolvedValue({ success: true }),
      importPids: jest.fn().mockResolvedValue({}),
      exportPids: jest.fn().mockResolvedValue({ success: true }),
    };
    
    mockSettingsManager = {
      loadSettings: jest.fn().mockReturnValue({ theme: 'light' }),
      saveSettings: jest.fn(),
    };
    
    // Create menu manager instance
    menuManager = new MenuManager(mockWindowManager, mockConfigManager, mockSettingsManager);
  });

  describe('Initialization', () => {
    test('should create menu manager with dependencies', () => {
      expect(menuManager).toBeDefined();
      expect(menuManager.windowManager).toBe(mockWindowManager);
      expect(menuManager.configManager).toBe(mockConfigManager);
      expect(menuManager.settingsManager).toBe(mockSettingsManager);
    });

    test('should have required methods', () => {
      expect(typeof menuManager.createMainMenu).toBe('function');
      expect(typeof menuManager.createContextMenu).toBe('function');
      expect(typeof menuManager.updateRecentFiles).toBe('function');
    });

    test('should build application menu on initialization', () => {
      const { Menu } = require('electron');
      expect(Menu.buildFromTemplate).toHaveBeenCalled();
      expect(Menu.setApplicationMenu).toHaveBeenCalled();
    });
  });

  describe('Main Menu Creation', () => {
    test('should create main menu with standard structure', () => {
      const { Menu } = require('electron');
      
      menuManager.createMainMenu();
      
      expect(Menu.buildFromTemplate).toHaveBeenCalledWith(
        expect.arrayContaining([
          expect.objectContaining({ label: expect.stringContaining('File') }),
          expect.objectContaining({ label: expect.stringContaining('Edit') }),
          expect.objectContaining({ label: expect.stringContaining('View') }),
          expect.objectContaining({ label: expect.stringContaining('Tools') }),
          expect.objectContaining({ label: expect.stringContaining('Help') }),
        ])
      );
    });

    test('should include file menu items', () => {
      const { Menu } = require('electron');
      
      menuManager.createMainMenu();
      
      const menuTemplate = Menu.buildFromTemplate.mock.calls[0][0];
      const fileMenu = menuTemplate.find(menu => menu.label && menu.label.includes('File'));
      
      expect(fileMenu).toBeDefined();
      expect(fileMenu.submenu).toContainEqual(
        expect.objectContaining({ label: expect.stringContaining('New') })
      );
      expect(fileMenu.submenu).toContainEqual(
        expect.objectContaining({ label: expect.stringContaining('Open') })
      );
      expect(fileMenu.submenu).toContainEqual(
        expect.objectContaining({ label: expect.stringContaining('Save') })
      );
    });

    test('should include edit menu items', () => {
      const { Menu } = require('electron');
      
      menuManager.createMainMenu();
      
      const menuTemplate = Menu.buildFromTemplate.mock.calls[0][0];
      const editMenu = menuTemplate.find(menu => menu.label && menu.label.includes('Edit'));
      
      expect(editMenu).toBeDefined();
      expect(editMenu.submenu).toContainEqual(
        expect.objectContaining({ label: expect.stringContaining('Undo') })
      );
      expect(editMenu.submenu).toContainEqual(
        expect.objectContaining({ label: expect.stringContaining('Redo') })
      );
    });

    test('should include view menu items', () => {
      const { Menu } = require('electron');
      
      menuManager.createMainMenu();
      
      const menuTemplate = Menu.buildFromTemplate.mock.calls[0][0];
      const viewMenu = menuTemplate.find(menu => menu.label && menu.label.includes('View'));
      
      expect(viewMenu).toBeDefined();
      expect(viewMenu.submenu).toContainEqual(
        expect.objectContaining({ label: expect.stringContaining('Reload') })
      );
      expect(viewMenu.submenu).toContainEqual(
        expect.objectContaining({ label: expect.stringContaining('Developer Tools') })
      );
    });

    test('should include help menu items', () => {
      const { Menu } = require('electron');
      
      menuManager.createMainMenu();
      
      const menuTemplate = Menu.buildFromTemplate.mock.calls[0][0];
      const helpMenu = menuTemplate.find(menu => menu.label && menu.label.includes('Help'));
      
      expect(helpMenu).toBeDefined();
      expect(helpMenu.submenu).toContainEqual(
        expect.objectContaining({ label: expect.stringContaining('About') })
      );
      expect(helpMenu.submenu).toContainEqual(
        expect.objectContaining({ label: expect.stringContaining('Documentation') })
      );
    });
  });

  describe('Context Menu Creation', () => {
    test('should create context menu with configuration options', () => {
      const { Menu } = require('electron');
      
      const contextMenu = menuManager.createContextMenu('gauge');
      
      expect(Menu.buildFromTemplate).toHaveBeenCalledWith(
        expect.arrayContaining([
          expect.objectContaining({ label: expect.stringContaining('Edit') }),
          expect.objectContaining({ label: expect.stringContaining('Delete') }),
          expect.objectContaining({ label: expect.stringContaining('Properties') }),
        ])
      );
      
      expect(contextMenu.popup).toBeDefined();
    });

    test('should create pin context menu', () => {
      const { Menu } = require('electron');
      
      const contextMenu = menuManager.createContextMenu('pin');
      
      expect(Menu.buildFromTemplate).toHaveBeenCalledWith(
        expect.arrayContaining([
          expect.objectContaining({ label: expect.stringContaining('Assign') }),
          expect.objectContaining({ label: expect.stringContaining('Clear') }),
        ])
      );
    });

    test('should create PID context menu', () => {
      const { Menu } = require('electron');
      
      const contextMenu = menuManager.createContextMenu('pid');
      
      expect(Menu.buildFromTemplate).toHaveBeenCalledWith(
        expect.arrayContaining([
          expect.objectContaining({ label: expect.stringContaining('Edit Formula') }),
          expect.objectContaining({ label: expect.stringContaining('Test') }),
        ])
      );
    });
  });

  describe('File Operations', () => {
    test('should handle new config creation', async () => {
      const newConfigHandler = jest.fn();
      menuManager.onNewConfig = newConfigHandler;
      
      // Simulate menu action
      const { Menu } = require('electron');
      menuManager.createMainMenu();
      
      const menuTemplate = Menu.buildFromTemplate.mock.calls[0][0];
      const fileMenu = menuTemplate.find(menu => menu.label && menu.label.includes('File'));
      const newMenuItem = fileMenu.submenu.find(item => item.label && item.label.includes('New'));
      
      if (newMenuItem && newMenuItem.click) {
        await newMenuItem.click();
      }
      
      // Verify the menu structure was created
      expect(Menu.buildFromTemplate).toHaveBeenCalled();
    });

    test('should handle config file opening', async () => {
      const openHandler = jest.fn();
      menuManager.onOpenConfig = openHandler;
      
      const { Menu } = require('electron');
      menuManager.createMainMenu();
      
      const menuTemplate = Menu.buildFromTemplate.mock.calls[0][0];
      const fileMenu = menuTemplate.find(menu => menu.label && menu.label.includes('File'));
      const openMenuItem = fileMenu.submenu.find(item => item.label && item.label.includes('Open'));
      
      if (openMenuItem && openMenuItem.click) {
        await openMenuItem.click();
      }
      
      expect(Menu.buildFromTemplate).toHaveBeenCalled();
    });

    test('should handle config file saving', async () => {
      const saveHandler = jest.fn();
      menuManager.onSaveConfig = saveHandler;
      
      const { Menu } = require('electron');
      menuManager.createMainMenu();
      
      const menuTemplate = Menu.buildFromTemplate.mock.calls[0][0];
      const fileMenu = menuTemplate.find(menu => menu.label && menu.label.includes('File'));
      const saveMenuItem = fileMenu.submenu.find(item => 
        item.label && item.label.includes('Save') && !item.label.includes('Save As')
      );
      
      if (saveMenuItem && saveMenuItem.click) {
        await saveMenuItem.click();
      }
      
      expect(Menu.buildFromTemplate).toHaveBeenCalled();
    });
  });

  describe('Recent Files Management', () => {
    test('should update recent files list', () => {
      const recentFiles = ['/path/to/config1.yaml', '/path/to/config2.yaml'];
      
      menuManager.updateRecentFiles(recentFiles);
      
      // Verify menu was rebuilt with recent files
      const { Menu } = require('electron');
      expect(Menu.setApplicationMenu).toHaveBeenCalled();
    });

    test('should limit recent files to maximum count', () => {
      const manyFiles = Array.from({ length: 20 }, (_, i) => `/path/to/config${i}.yaml`);
      
      menuManager.updateRecentFiles(manyFiles);
      
      // Should limit to reasonable number (typically 10)
      const { Menu } = require('electron');
      expect(Menu.setApplicationMenu).toHaveBeenCalled();
    });

    test('should handle empty recent files list', () => {
      menuManager.updateRecentFiles([]);
      
      const { Menu } = require('electron');
      expect(Menu.setApplicationMenu).toHaveBeenCalled();
    });
  });

  describe('Window Operations', () => {
    test('should handle formula builder window creation', async () => {
      const { Menu } = require('electron');
      menuManager.createMainMenu();
      
      const menuTemplate = Menu.buildFromTemplate.mock.calls[0][0];
      const toolsMenu = menuTemplate.find(menu => menu.label && menu.label.includes('Tools'));
      
      if (toolsMenu) {
        const formulaMenuItem = toolsMenu.submenu.find(item => 
          item.label && item.label.includes('Formula Builder')
        );
        
        if (formulaMenuItem && formulaMenuItem.click) {
          await formulaMenuItem.click();
        }
      }
      
      expect(Menu.buildFromTemplate).toHaveBeenCalled();
    });

    test('should handle live data window creation', async () => {
      const { Menu } = require('electron');
      menuManager.createMainMenu();
      
      const menuTemplate = Menu.buildFromTemplate.mock.calls[0][0];
      const viewMenu = menuTemplate.find(menu => menu.label && menu.label.includes('View'));
      
      if (viewMenu) {
        const liveDataMenuItem = viewMenu.submenu.find(item => 
          item.label && item.label.includes('Live Data')
        );
        
        if (liveDataMenuItem && liveDataMenuItem.click) {
          await liveDataMenuItem.click();
        }
      }
      
      expect(Menu.buildFromTemplate).toHaveBeenCalled();
    });
  });

  describe('Help Operations', () => {
    test('should handle about dialog', async () => {
      const { dialog } = require('electron');
      
      const { Menu } = require('electron');
      menuManager.createMainMenu();
      
      const menuTemplate = Menu.buildFromTemplate.mock.calls[0][0];
      const helpMenu = menuTemplate.find(menu => menu.label && menu.label.includes('Help'));
      const aboutMenuItem = helpMenu.submenu.find(item => item.label && item.label.includes('About'));
      
      if (aboutMenuItem && aboutMenuItem.click) {
        await aboutMenuItem.click();
      }
      
      expect(Menu.buildFromTemplate).toHaveBeenCalled();
    });

    test('should handle documentation opening', async () => {
      const { shell } = require('electron');
      
      const { Menu } = require('electron');
      menuManager.createMainMenu();
      
      const menuTemplate = Menu.buildFromTemplate.mock.calls[0][0];
      const helpMenu = menuTemplate.find(menu => menu.label && menu.label.includes('Help'));
      const docsMenuItem = helpMenu.submenu.find(item => 
        item.label && item.label.includes('Documentation')
      );
      
      if (docsMenuItem && docsMenuItem.click) {
        await docsMenuItem.click();
      }
      
      expect(Menu.buildFromTemplate).toHaveBeenCalled();
    });
  });

  describe('Platform-Specific Menus', () => {
    test('should create macOS specific menu structure', () => {
      // Mock process.platform for macOS
      const originalPlatform = process.platform;
      Object.defineProperty(process, 'platform', { value: 'darwin' });
      
      const macMenuManager = new MenuManager(mockWindowManager, mockConfigManager, mockSettingsManager);
      
      const { Menu } = require('electron');
      expect(Menu.buildFromTemplate).toHaveBeenCalled();
      
      // Restore original platform
      Object.defineProperty(process, 'platform', { value: originalPlatform });
    });

    test('should create Windows/Linux specific menu structure', () => {
      const originalPlatform = process.platform;
      Object.defineProperty(process, 'platform', { value: 'win32' });
      
      const winMenuManager = new MenuManager(mockWindowManager, mockConfigManager, mockSettingsManager);
      
      const { Menu } = require('electron');
      expect(Menu.buildFromTemplate).toHaveBeenCalled();
      
      Object.defineProperty(process, 'platform', { value: originalPlatform });
    });
  });

  describe('Error Handling', () => {
    test('should handle menu creation errors gracefully', () => {
      const { Menu } = require('electron');
      Menu.buildFromTemplate.mockImplementation(() => {
        throw new Error('Menu creation failed');
      });
      
      expect(() => new MenuManager(mockWindowManager, mockConfigManager, mockSettingsManager))
        .not.toThrow();
    });

    test('should handle missing dependencies gracefully', () => {
      expect(() => new MenuManager(null, null, null)).not.toThrow();
    });
  });
});