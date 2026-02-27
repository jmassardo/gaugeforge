// Global test setup
global.console = {
  ...console,
  // Uncomment to suppress console.log during tests
  // log: jest.fn(),
  debug: jest.fn(),
  info: jest.fn(),
  warn: jest.fn(),
  error: jest.fn(),
};

// Mock DOM globals for renderer tests only when needed
if (typeof window !== 'undefined') {
  Object.defineProperty(window, 'matchMedia', {
    writable: true,
    value: jest.fn().mockImplementation(query => ({
      matches: false,
      media: query,
      onchange: null,
      addListener: jest.fn(), // deprecated
      removeListener: jest.fn(), // deprecated
      addEventListener: jest.fn(),
      removeEventListener: jest.fn(),
      dispatchEvent: jest.fn(),
    })),
  });
}

// Mock localStorage for tests that need it
const localStorageMock = {
  getItem: jest.fn(),
  setItem: jest.fn(),
  removeItem: jest.fn(),
  clear: jest.fn(),
  length: 0,
  key: jest.fn(),
};

// Mock sessionStorage
const sessionStorageMock = {
  getItem: jest.fn(),
  setItem: jest.fn(),
  removeItem: jest.fn(),
  clear: jest.fn(),
  length: 0,
  key: jest.fn(),
};

if (typeof global !== 'undefined') {
  global.localStorage = localStorageMock;
  global.sessionStorage = sessionStorageMock;
}

// Mock fetch for any HTTP requests
global.fetch = jest.fn().mockImplementation(() =>
  Promise.resolve({
    ok: true,
    status: 200,
    statusText: 'OK',
    json: () => Promise.resolve({}),
    text: () => Promise.resolve(''),
    blob: () => Promise.resolve(new Blob()),
    headers: new Map(),
  })
);

// Mock File API
global.File = jest.fn().mockImplementation((fileBits, fileName, options = {}) => ({
  name: fileName,
  size: 1024,
  type: options.type || 'application/octet-stream',
  lastModified: Date.now(),
  webkitRelativePath: '',
  arrayBuffer: () => Promise.resolve(new ArrayBuffer(1024)),
  text: () => Promise.resolve(fileBits.join('')),
  stream: () => new ReadableStream(),
}));

global.FileReader = jest.fn().mockImplementation(() => ({
  readAsText: jest.fn(),
  readAsArrayBuffer: jest.fn(),
  readAsDataURL: jest.fn(),
  addEventListener: jest.fn(),
  removeEventListener: jest.fn(),
  abort: jest.fn(),
  result: null,
  error: null,
  readyState: 0,
}));

// Mock URL and URLSearchParams
global.URL = jest.fn().mockImplementation((url, base) => ({
  href: url,
  origin: 'http://localhost',
  protocol: 'http:',
  hostname: 'localhost',
  pathname: '/',
  search: '',
  hash: '',
  toString: () => url,
}));

global.URLSearchParams = jest.fn().mockImplementation((init) => {
  const params = new Map();
  return {
    append: (key, value) => params.set(key, value),
    delete: (key) => params.delete(key),
    get: (key) => params.get(key),
    has: (key) => params.has(key),
    set: (key, value) => params.set(key, value),
    toString: () => Array.from(params.entries()).map(([k, v]) => `${k}=${v}`).join('&'),
    [Symbol.iterator]: () => params.entries(),
  };
});

// Mock crypto for secure random values
global.crypto = {
  getRandomValues: jest.fn().mockImplementation((array) => {
    for (let i = 0; i < array.length; i++) {
      array[i] = Math.floor(Math.random() * 256);
    }
    return array;
  }),
  randomUUID: jest.fn().mockImplementation(() => 
    'xxxxxxxx-xxxx-4xxx-yxxx-xxxxxxxxxxxx'.replace(/[xy]/g, function(c) {
      const r = Math.random() * 16 | 0;
      const v = c === 'x' ? r : (r & 0x3 | 0x8);
      return v.toString(16);
    })
  ),
};

// Mock performance API
global.performance = {
  now: jest.fn().mockImplementation(() => Date.now()),
  mark: jest.fn(),
  measure: jest.fn(),
  getEntriesByName: jest.fn().mockReturnValue([]),
  getEntriesByType: jest.fn().mockReturnValue([]),
  clearMarks: jest.fn(),
  clearMeasures: jest.fn(),
};

// Mock IntersectionObserver
global.IntersectionObserver = jest.fn().mockImplementation((callback) => ({
  observe: jest.fn(),
  unobserve: jest.fn(),
  disconnect: jest.fn(),
}));

// Mock ResizeObserver
global.ResizeObserver = jest.fn().mockImplementation((callback) => ({
  observe: jest.fn(),
  unobserve: jest.fn(),
  disconnect: jest.fn(),
}));

// Cleanup after each test
afterEach(() => {
  jest.clearAllMocks();
  // Reset localStorage and sessionStorage
  localStorageMock.getItem.mockClear();
  localStorageMock.setItem.mockClear();
  localStorageMock.removeItem.mockClear();
  localStorageMock.clear.mockClear();
  sessionStorageMock.getItem.mockClear();
  sessionStorageMock.setItem.mockClear();
  sessionStorageMock.removeItem.mockClear();
  sessionStorageMock.clear.mockClear();
});