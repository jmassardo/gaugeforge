// Mock Electron module for testing
const mockBrowserWindow = {
  loadFile: jest.fn(),
  once: jest.fn(),
  show: jest.fn(),
  on: jest.fn(),
  webContents: {
    send: jest.fn(),
    openDevTools: jest.fn(),
  },
};

const mockDialog = {
  showOpenDialog: jest.fn(),
  showSaveDialog: jest.fn(),
  showMessageBox: jest.fn(),
};

const mockMenu = {
  setApplicationMenu: jest.fn(),
  buildFromTemplate: jest.fn(),
};

const mockApp = {
  whenReady: jest.fn().mockResolvedValue(),
  on: jest.fn(),
  quit: jest.fn(),
  dock: {
    setIcon: jest.fn(),
  },
  getPath: jest.fn().mockReturnValue('/mock/path'),
};

const mockIpcMain = {
  handle: jest.fn(),
  on: jest.fn(),
  removeHandler: jest.fn(),
};

const mockIpcRenderer = {
  invoke: jest.fn(),
  on: jest.fn(),
  send: jest.fn(),
  removeAllListeners: jest.fn(),
};

module.exports = {
  BrowserWindow: jest.fn(() => mockBrowserWindow),
  dialog: mockDialog,
  Menu: mockMenu,
  app: mockApp,
  ipcMain: mockIpcMain,
  ipcRenderer: mockIpcRenderer,
  shell: {
    openExternal: jest.fn(),
  },
};