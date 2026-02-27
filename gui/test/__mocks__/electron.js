// Mock Electron module for testing
const mockBrowserWindow = {
  loadFile: jest.fn().mockResolvedValue(),
  loadURL: jest.fn().mockResolvedValue(),
  once: jest.fn(),
  on: jest.fn(),
  show: jest.fn(),
  hide: jest.fn(),
  close: jest.fn(),
  minimize: jest.fn(),
  maximize: jest.fn(),
  setSize: jest.fn(),
  setPosition: jest.fn(),
  focus: jest.fn(),
  blur: jest.fn(),
  isVisible: jest.fn().mockReturnValue(true),
  isFocused: jest.fn().mockReturnValue(false),
  isMaximized: jest.fn().mockReturnValue(false),
  isMinimized: jest.fn().mockReturnValue(false),
  getBounds: jest.fn().mockReturnValue({ x: 0, y: 0, width: 800, height: 600 }),
  webContents: {
    send: jest.fn(),
    openDevTools: jest.fn(),
    closeDevTools: jest.fn(),
    isDevToolsOpened: jest.fn().mockReturnValue(false),
    insertCSS: jest.fn(),
    executeJavaScript: jest.fn(),
    on: jest.fn(),
    once: jest.fn(),
    session: {
      clearStorageData: jest.fn(),
      clearCache: jest.fn(),
    },
  },
};

const mockDialog = {
  showOpenDialog: jest.fn().mockResolvedValue({ 
    canceled: false, 
    filePaths: ['/mock/file/path.yaml'] 
  }),
  showSaveDialog: jest.fn().mockResolvedValue({ 
    canceled: false, 
    filePath: '/mock/save/path.yaml' 
  }),
  showMessageBox: jest.fn().mockResolvedValue({ response: 0 }),
  showErrorBox: jest.fn(),
};

const mockMenu = {
  setApplicationMenu: jest.fn(),
  buildFromTemplate: jest.fn().mockReturnValue({
    popup: jest.fn(),
  }),
  getApplicationMenu: jest.fn(),
};

const mockMenuItem = {
  click: jest.fn(),
  enabled: true,
  visible: true,
  checked: false,
};

const mockApp = {
  whenReady: jest.fn().mockResolvedValue(),
  on: jest.fn(),
  once: jest.fn(),
  quit: jest.fn(),
  exit: jest.fn(),
  relaunch: jest.fn(),
  focus: jest.fn(),
  hide: jest.fn(),
  show: jest.fn(),
  isReady: jest.fn().mockReturnValue(true),
  getPath: jest.fn().mockImplementation((name) => `/mock/${name}/path`),
  getName: jest.fn().mockReturnValue('GaugeForge Config'),
  getVersion: jest.fn().mockReturnValue('1.1.0'),
  dock: {
    setIcon: jest.fn(),
    setBadge: jest.fn(),
    bounce: jest.fn(),
  },
};

const mockIpcMain = {
  handle: jest.fn(),
  on: jest.fn(),
  once: jest.fn(),
  removeHandler: jest.fn(),
  removeAllListeners: jest.fn(),
};

const mockIpcRenderer = {
  invoke: jest.fn().mockResolvedValue({}),
  on: jest.fn(),
  once: jest.fn(),
  send: jest.fn(),
  removeListener: jest.fn(),
  removeAllListeners: jest.fn(),
};

const mockNativeImage = {
  createFromPath: jest.fn().mockReturnValue({}),
  createFromBuffer: jest.fn().mockReturnValue({}),
  createEmpty: jest.fn().mockReturnValue({}),
};

module.exports = {
  BrowserWindow: jest.fn(() => mockBrowserWindow),
  dialog: mockDialog,
  Menu: mockMenu,
  MenuItem: jest.fn(() => mockMenuItem),
  app: mockApp,
  ipcMain: mockIpcMain,
  ipcRenderer: mockIpcRenderer,
  nativeImage: mockNativeImage,
  shell: {
    openExternal: jest.fn().mockResolvedValue(),
    showItemInFolder: jest.fn(),
    openPath: jest.fn().mockResolvedValue(''),
  },
  clipboard: {
    writeText: jest.fn(),
    readText: jest.fn().mockReturnValue(''),
    clear: jest.fn(),
  },
  nativeTheme: {
    shouldUseDarkColors: false,
    themeSource: 'system',
    on: jest.fn(),
  },
  screen: {
    getPrimaryDisplay: jest.fn().mockReturnValue({
      bounds: { x: 0, y: 0, width: 1920, height: 1080 },
      workArea: { x: 0, y: 0, width: 1920, height: 1040 },
      scaleFactor: 1,
    }),
    getAllDisplays: jest.fn().mockReturnValue([]),
    on: jest.fn(),
  },
};