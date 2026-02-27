/**
 * Playwright Configuration for GaugeForge E2E Testing
 * Modern Electron testing with cross-platform support
 */

const { defineConfig, devices } = require('@playwright/test');
const path = require('path');

module.exports = defineConfig({
  // Test directory
  testDir: './specs',
  
  // Test timeout
  timeout: 30 * 1000,
  expect: {
    timeout: 5000
  },

  // Retry strategy
  retries: process.env.CI ? 2 : 0,
  workers: process.env.CI ? 1 : undefined,

  // Reporter configuration
  reporter: [
    ['html', { outputFolder: 'test-results/html-report' }],
    ['junit', { outputFile: 'test-results/junit-results.xml' }],
    ['json', { outputFile: 'test-results/test-results.json' }],
    ['github'] // For GitHub Actions integration
  ],

  // Global test settings
  use: {
    // Screenshot on failure
    screenshot: 'only-on-failure',
    
    // Video recording
    video: 'retain-on-failure',
    
    // Trace collection
    trace: 'retain-on-failure',
    
    // Base URL for web components
    baseURL: 'http://localhost:3000',
  },

  // Test project configurations
  projects: [
    {
      name: 'electron-main',
      testMatch: '**/*main*.spec.js',
      use: {
        ...devices['Desktop Chrome'],
        // Electron-specific configuration
        launchOptions: {
          executablePath: require('electron'),
          args: [
            path.join(__dirname, '../main.js'),
            '--disable-web-security',
            '--disable-features=VizDisplayCompositor'
          ],
          env: {
            NODE_ENV: 'test',
            ELECTRON_IS_DEV: '0',
            PLAYWRIGHT_TEST: '1'
          }
        }
      }
    },
    
    {
      name: 'user-workflows',
      testMatch: '**/*workflow*.spec.js',
      use: {
        ...devices['Desktop Chrome'],
        viewport: { width: 1280, height: 720 }
      }
    },
    
    {
      name: 'cross-platform-windows',
      testMatch: '**/*cross-platform*.spec.js',
      use: {
        ...devices['Desktop Chrome'],
        platform: 'win32'
      }
    },
    
    {
      name: 'cross-platform-macos',
      testMatch: '**/*cross-platform*.spec.js',
      use: {
        ...devices['Desktop Safari'],
        platform: 'darwin'
      }
    },
    
    {
      name: 'cross-platform-linux',
      testMatch: '**/*cross-platform*.spec.js',
      use: {
        ...devices['Desktop Firefox'],
        platform: 'linux'
      }
    },
    
    {
      name: 'mobile-responsive',
      testMatch: '**/*responsive*.spec.js',
      use: {
        ...devices['iPad Pro']
      }
    },
    
    {
      name: 'accessibility',
      testMatch: '**/*accessibility*.spec.js',
      use: {
        ...devices['Desktop Chrome']
      }
    },
    
    {
      name: 'performance',
      testMatch: '**/*performance*.spec.js',
      use: {
        ...devices['Desktop Chrome'],
        launchOptions: {
          args: ['--enable-precise-memory-info']
        }
      }
    }
  ],

  // Global setup and teardown
  globalSetup: require.resolve('./global-setup.js'),
  globalTeardown: require.resolve('./global-teardown.js'),

  // Web server for testing
  webServer: process.env.CI ? undefined : {
    command: 'npm run dev',
    port: 3000,
    reuseExistingServer: !process.env.CI
  }
});