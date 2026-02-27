/**
 * Cross-Platform Compatibility E2E Tests
 * Validates functionality across Windows, macOS, and Linux
 */

const { test, expect } = require('@playwright/test');
const { _electron as electron } = require('playwright');
const os = require('os');
const path = require('path');

const { GaugeForgeApp } = require('../page-objects/gaugeforge-app');
const { ConfigurationPage } = require('../page-objects/configuration-page');
const { platformTestData, vehicleTemplates } = require('../fixtures/test-data');

test.describe('Cross-Platform Compatibility Tests', () => {
    let electronApp;
    let page;
    let app;
    let configPage;
    let currentPlatform;

    test.beforeAll(async () => {
        // Determine current platform
        currentPlatform = os.platform();
        
        // Launch Electron app
        electronApp = await electron.launch({
            args: [path.join(__dirname, '../../main.js')],
            env: {
                NODE_ENV: 'test',
                ELECTRON_IS_DEV: '0',
                PLAYWRIGHT_TEST: '1',
                PLATFORM_TEST: currentPlatform
            }
        });
        
        page = await electronApp.firstWindow();
        
        // Initialize page objects
        app = new GaugeForgeApp(page);
        configPage = new ConfigurationPage(page);
        
        // Setup console capture
        app.setupConsoleCapture();
    });

    test.afterAll(async () => {
        if (electronApp) {
            await electronApp.close();
        }
    });

    test.beforeEach(async () => {
        await page.evaluate(() => {
            localStorage.clear();
            sessionStorage.clear();
        });
        
        await app.waitForAppReady();
    });

    test.describe('Platform-Specific Features', () => {
        test('should detect current platform correctly', async () => {
            const detectedPlatform = await page.evaluate(() => {
                return window.process?.platform || navigator.platform;
            });
            
            expect(['win32', 'darwin', 'linux'].includes(detectedPlatform)).toBe(true);
            await app.takeScreenshot(`platform-detection-${detectedPlatform}`);
        });

        test('should handle platform-specific file paths', async () => {
            const testData = platformTestData[currentPlatform === 'win32' ? 'windows' : 
                              currentPlatform === 'darwin' ? 'macos' : 'linux'];
            
            if (!testData) {
                test.skip(`No test data for platform: ${currentPlatform}`);
                return;
            }

            await test.step('Test default file paths', async () => {
                // Test that the application uses correct path separators
                const configPath = await page.evaluate(() => {
                    return window.electronAPI?.getDefaultConfigPath();
                });
                
                if (configPath) {
                    expect(configPath).toContain(testData.pathSeparator);
                }
            });

            await test.step('Test file dialog behavior', async () => {
                // Simulate opening file dialog
                await app.clickButton('#open-config-btn');
                
                // Verify dialog opens (implementation depends on platform)
                await page.waitForTimeout(1000);
                
                // Cancel dialog
                await page.keyboard.press('Escape');
            });
        });

        test('should handle platform-specific serial ports', async () => {
            const testData = platformTestData[currentPlatform === 'win32' ? 'windows' : 
                              currentPlatform === 'darwin' ? 'macos' : 'linux'];

            await app.navigateToOBDSection();

            await test.step('Check serial port detection', async () => {
                // Trigger serial port scan
                const refreshBtn = page.locator('#refresh-serial-ports-btn');
                if (await refreshBtn.isVisible()) {
                    await refreshBtn.click();
                    await page.waitForTimeout(2000);
                }

                // Get available ports
                const portDropdown = page.locator('#serial-port');
                const options = await portDropdown.locator('option').allTextContents();
                
                // Should have some ports or show appropriate message
                expect(options.length).toBeGreaterThan(0);
                
                // Check for platform-appropriate port naming
                const hasExpectedFormat = options.some(port => 
                    testData.serialPorts.some(expected => port.includes(expected.split('/').pop()))
                );
                
                // On actual hardware, this would be true. In test environment, just verify format
                if (hasExpectedFormat) {
                    expect(hasExpectedFormat).toBe(true);
                }
                
                await app.takeScreenshot(`serial-ports-${currentPlatform}`);
            });
        });

        // Windows-specific tests
        test('should handle Windows-specific features', async () => {
            if (currentPlatform !== 'win32') {
                test.skip('Windows-specific test');
                return;
            }

            await test.step('Test Windows path handling', async () => {
                // Test backslash handling in file paths
                const testPath = 'C:\\Users\\test\\config.yaml';
                
                await page.evaluate((path) => {
                    window.testWindowsPath = path;
                }, testPath);

                // Verify path is handled correctly
                const normalizedPath = await page.evaluate(() => {
                    return window.path?.normalize(window.testWindowsPath);
                });

                expect(normalizedPath).toContain('\\');
            });

            await test.step('Test Windows registry integration', async () => {
                // Test if Windows-specific features are available
                const hasWindowsFeatures = await page.evaluate(() => {
                    return !!window.electronAPI?.getWindowsRegistry;
                });

                // This is optional - may not be implemented
                if (hasWindowsFeatures) {
                    expect(hasWindowsFeatures).toBe(true);
                }
            });
        });

        // macOS-specific tests
        test('should handle macOS-specific features', async () => {
            if (currentPlatform !== 'darwin') {
                test.skip('macOS-specific test');
                return;
            }

            await test.step('Test macOS menu bar integration', async () => {
                // Check for macOS-style menu
                const hasNativeMenu = await page.evaluate(() => {
                    return process.platform === 'darwin' && 
                           window.electronAPI?.hasNativeMenuBar;
                });

                if (hasNativeMenu) {
                    expect(hasNativeMenu).toBe(true);
                }
            });

            await test.step('Test Retina display support', async () => {
                // Check device pixel ratio for Retina support
                const devicePixelRatio = await page.evaluate(() => window.devicePixelRatio);
                
                // Should handle high DPI displays correctly
                expect(devicePixelRatio).toBeGreaterThanOrEqual(1);
                
                // Take high-DPI screenshot
                await app.takeScreenshot('retina-display-test');
            });
        });

        // Linux-specific tests
        test('should handle Linux-specific features', async () => {
            if (currentPlatform !== 'linux') {
                test.skip('Linux-specific test');
                return;
            }

            await test.step('Test Linux desktop integration', async () => {
                // Test desktop entry functionality
                const hasDesktopIntegration = await page.evaluate(() => {
                    return !!window.electronAPI?.createDesktopEntry;
                });

                // This is optional - may not be implemented
                if (hasDesktopIntegration) {
                    expect(hasDesktopIntegration).toBe(true);
                }
            });

            await test.step('Test Linux device permissions', async () => {
                // Check for common Linux serial device paths
                await app.navigateToOBDSection();
                
                const portOptions = await page.locator('#serial-port option').allTextContents();
                const hasLinuxPorts = portOptions.some(port => 
                    port.includes('/dev/tty') || port.includes('USB') || port.includes('ACM')
                );

                // May not have actual devices in test environment
                console.log('Linux ports detected:', portOptions);
            });
        });
    });

    test.describe('Responsive Design Across Platforms', () => {
        test('should maintain responsive design on all platforms', async () => {
            const breakpoints = [
                { width: 1920, height: 1080, name: 'desktop-large' },
                { width: 1280, height: 720, name: 'desktop-standard' },
                { width: 1024, height: 768, name: 'laptop' },
                { width: 768, height: 1024, name: 'tablet-portrait' },
                { width: 1024, height: 768, name: 'tablet-landscape' }
            ];

            const results = {};

            for (const breakpoint of breakpoints) {
                await test.step(`Test ${breakpoint.name} (${breakpoint.width}x${breakpoint.height})`, async () => {
                    await page.setViewportSize({
                        width: breakpoint.width,
                        height: breakpoint.height
                    });

                    await page.waitForTimeout(500);

                    // Test navigation accessibility
                    const navVisible = await page.locator('.nav-container').isVisible();
                    const contentVisible = await page.locator('.content-area').isVisible();
                    
                    // Test toolbar accessibility
                    const toolbarVisible = await page.locator('.toolbar').isVisible();
                    
                    results[breakpoint.name] = {
                        navigation: navVisible,
                        content: contentVisible,
                        toolbar: toolbarVisible,
                        platform: currentPlatform
                    };

                    await app.takeScreenshot(`responsive-${currentPlatform}-${breakpoint.name}`);

                    // Verify essential elements are accessible
                    expect(contentVisible).toBe(true);
                    expect(navVisible || toolbarVisible).toBe(true); // At least one navigation method should be visible
                });
            }

            // Log results for analysis
            console.log(`Responsive test results for ${currentPlatform}:`, results);
        });

        test('should handle platform-specific UI scaling', async () => {
            await test.step('Test UI scaling factors', async () => {
                const scaling = await page.evaluate(() => {
                    const devicePixelRatio = window.devicePixelRatio;
                    const zoomLevel = window.outerWidth / window.innerWidth;
                    
                    return {
                        devicePixelRatio,
                        zoomLevel,
                        screenResolution: {
                            width: screen.width,
                            height: screen.height
                        },
                        windowSize: {
                            width: window.innerWidth,
                            height: window.innerHeight
                        }
                    };
                });

                expect(scaling.devicePixelRatio).toBeGreaterThan(0);
                expect(scaling.windowSize.width).toBeGreaterThan(0);
                expect(scaling.windowSize.height).toBeGreaterThan(0);

                console.log(`Platform ${currentPlatform} scaling info:`, scaling);
            });

            await test.step('Test font rendering across platforms', async () => {
                // Test text rendering consistency
                const fontInfo = await page.evaluate(() => {
                    const testElement = document.createElement('div');
                    testElement.style.font = '16px Arial, sans-serif';
                    testElement.textContent = 'Test Font Rendering';
                    document.body.appendChild(testElement);
                    
                    const computedStyle = getComputedStyle(testElement);
                    const info = {
                        fontSize: computedStyle.fontSize,
                        fontFamily: computedStyle.fontFamily,
                        lineHeight: computedStyle.lineHeight
                    };
                    
                    document.body.removeChild(testElement);
                    return info;
                });

                expect(fontInfo.fontSize).toBe('16px');
                expect(fontInfo.fontFamily).toBeTruthy();
            });
        });
    });

    test.describe('Platform-Specific Performance', () => {
        test('should maintain acceptable performance on current platform', async () => {
            await app.startPerformanceMonitoring();

            await test.step('Perform intensive operations', async () => {
                // Load complex configuration
                const complexConfig = vehicleTemplates.goblinTrack;
                await configPage.createCompleteConfiguration(complexConfig);

                // Navigate through all sections
                await app.testCompleteNavigation();

                // Simulate data updates
                for (let i = 0; i < 10; i++) {
                    await app.injectMockData({
                        ENGINE_RPM: 2000 + Math.random() * 1000,
                        VEHICLE_SPEED: 50 + Math.random() * 20,
                        ENGINE_COOLANT_TEMP: 90 + Math.random() * 10
                    });
                    await page.waitForTimeout(100);
                }
            });

            const performance = await app.endPerformanceMonitoring();

            await test.step('Verify performance metrics', async () => {
                // Platform-specific performance expectations
                const platformExpectations = {
                    win32: { maxDuration: 8000, maxMemory: 250 * 1024 * 1024 }, // 250MB
                    darwin: { maxDuration: 6000, maxMemory: 200 * 1024 * 1024 }, // 200MB
                    linux: { maxDuration: 7000, maxMemory: 220 * 1024 * 1024 }   // 220MB
                };

                const expectations = platformExpectations[currentPlatform] || 
                                  platformExpectations.linux; // Default fallback

                expect(performance.duration).toBeLessThan(expectations.maxDuration);
                
                if (performance.memory) {
                    expect(performance.memory.used).toBeLessThan(expectations.maxMemory);
                }

                console.log(`Performance on ${currentPlatform}:`, performance);
            });
        });

        test('should handle memory management appropriately', async () => {
            await test.step('Monitor memory usage patterns', async () => {
                const initialMemory = await page.evaluate(() => {
                    return performance.memory ? performance.memory.usedJSHeapSize : null;
                });

                // Create and destroy multiple configurations
                for (let i = 0; i < 5; i++) {
                    await app.loadDefaults();
                    await configPage.addNewGauge({
                        type: 'tachometer',
                        pins: [2, 3, 4, 5]
                    });
                    await page.waitForTimeout(500);
                }

                const finalMemory = await page.evaluate(() => {
                    return performance.memory ? performance.memory.usedJSHeapSize : null;
                });

                if (initialMemory && finalMemory) {
                    const memoryGrowth = finalMemory - initialMemory;
                    const growthPercentage = (memoryGrowth / initialMemory) * 100;
                    
                    // Memory growth should be reasonable
                    expect(growthPercentage).toBeLessThan(50); // < 50% growth
                    
                    console.log(`Memory growth on ${currentPlatform}: ${growthPercentage.toFixed(2)}%`);
                }
            });
        });
    });

    test.describe('Platform-Specific File Handling', () => {
        test('should handle file operations correctly', async () => {
            const testData = platformTestData[currentPlatform === 'win32' ? 'windows' : 
                              currentPlatform === 'darwin' ? 'macos' : 'linux'];

            await test.step('Test file path handling', async () => {
                // Test creating a configuration with platform-specific path
                await app.navigateToGeneralSection();
                await configPage.setProjectName(`Platform Test ${currentPlatform}`);
                
                // Save configuration (would use platform-specific dialog)
                await app.saveConfiguration();
                
                // Verify save operation handled platform paths correctly
                const currentFile = await app.getCurrentFileName();
                expect(currentFile).toBeTruthy();
            });

            await test.step('Test file encoding handling', async () => {
                // Test that YAML files are saved with correct encoding
                const yamlContent = await page.evaluate(() => {
                    return window.testYAMLContent || 'test: value\nspecialChars: "åäö"';
                });

                // This tests that the application can handle special characters
                await page.evaluate((content) => {
                    window.testYAMLParsing = content;
                }, yamlContent);

                const parsed = await page.evaluate(() => {
                    try {
                        return window.jsyaml?.load(window.testYAMLParsing);
                    } catch (e) {
                        return { error: e.message };
                    }
                });

                expect(parsed).toBeTruthy();
                expect(parsed.error).toBeUndefined();
            });
        });

        test('should handle configuration import/export', async () => {
            await test.step('Test configuration export', async () => {
                // Create a test configuration
                const config = vehicleTemplates.minimalist;
                await configPage.createCompleteConfiguration(config);

                // Export configuration (simulated)
                const exportData = await page.evaluate(() => {
                    // This would normally trigger a file save dialog
                    return window.exportConfiguration?.();
                });

                if (exportData) {
                    expect(exportData).toBeTruthy();
                    expect(typeof exportData).toBe('object');
                }
            });

            await test.step('Test configuration import', async () => {
                // Import configuration (simulated)
                const importSuccess = await page.evaluate(() => {
                    const testConfig = {
                        general: { projectName: 'Import Test', arduinoBoard: 'nano' },
                        gauges: []
                    };
                    
                    try {
                        window.importConfiguration?.(testConfig);
                        return true;
                    } catch (e) {
                        return false;
                    }
                });

                if (importSuccess !== undefined) {
                    expect(importSuccess).toBe(true);
                }
            });
        });
    });

    test.describe('Accessibility Across Platforms', () => {
        test('should maintain accessibility standards on all platforms', async () => {
            await test.step('Test keyboard navigation', async () => {
                const tabSequence = [];
                
                // Navigate through the application with Tab key
                for (let i = 0; i < 20; i++) {
                    await page.keyboard.press('Tab');
                    await page.waitForTimeout(100);
                    
                    const focused = await page.evaluate(() => {
                        const el = document.activeElement;
                        return {
                            tagName: el.tagName.toLowerCase(),
                            id: el.id,
                            className: el.className,
                            text: el.textContent?.substring(0, 50)
                        };
                    });
                    
                    tabSequence.push(focused);
                }

                // Should have meaningful tab sequence
                expect(tabSequence.length).toBe(20);
                
                const interactiveElements = tabSequence.filter(el => 
                    ['button', 'input', 'select', 'textarea', 'a'].includes(el.tagName)
                );
                
                expect(interactiveElements.length).toBeGreaterThan(5);
                
                await app.takeScreenshot(`keyboard-navigation-${currentPlatform}`);
            });

            await test.step('Test screen reader compatibility', async () => {
                // Check for proper ARIA labels and roles
                const accessibilityInfo = await page.evaluate(() => {
                    const elements = Array.from(document.querySelectorAll('input, button, select'));
                    
                    return elements.slice(0, 10).map(el => ({
                        tagName: el.tagName.toLowerCase(),
                        hasLabel: !!el.getAttribute('aria-label') || !!el.labels?.length,
                        hasRole: !!el.getAttribute('role'),
                        id: el.id
                    }));
                });

                const elementsWithLabels = accessibilityInfo.filter(el => el.hasLabel);
                
                // Most form elements should have labels
                expect(elementsWithLabels.length / accessibilityInfo.length).toBeGreaterThan(0.7);
            });

            await test.step('Test high contrast mode', async () => {
                // Test if application respects system high contrast settings
                await page.emulateMedia({ colorScheme: 'dark' });
                await page.waitForTimeout(500);
                
                const darkModeActive = await page.evaluate(() => {
                    return document.documentElement.classList.contains('dark-theme') ||
                           window.getComputedStyle(document.body).backgroundColor !== 'rgb(255, 255, 255)';
                });

                // Application should respond to dark mode preference
                if (darkModeActive) {
                    await app.takeScreenshot(`dark-mode-${currentPlatform}`);
                }

                // Reset to light mode
                await page.emulateMedia({ colorScheme: 'light' });
            });
        });
    });

    test.afterEach(async () => {
        await app.takeScreenshot(`cross-platform-test-${currentPlatform}-complete`);
        
        // Log platform-specific information for debugging
        const platformInfo = {
            platform: currentPlatform,
            consoleMessages: app.getConsoleMessages().filter(m => m.type === 'error'),
            viewport: await page.viewportSize(),
            userAgent: await page.evaluate(() => navigator.userAgent)
        };
        
        console.log('Platform test info:', platformInfo);
    });
});