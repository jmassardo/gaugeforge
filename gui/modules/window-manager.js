const { BrowserWindow, app } = require('electron');
const path = require('path');
const fs = require('fs');

/**
 * Window Manager - Handles creation and management of application windows
 */
class WindowManager {
    constructor() {
        this.mainWindow = null;
        this.formulaBuilderWindow = null;
        this.liveDataWindow = null;
    }

    /**
     * Create the main application window
     * @returns {BrowserWindow} The main window instance
     */
    createMainWindow() {
        const iconPath = path.join(__dirname, '..', 'assets', 'icon.png');
        const preloadPath = path.join(__dirname, '..', 'preload.js');
        console.log('Using icon path:', iconPath);
        console.log('Icon file exists:', fs.existsSync(iconPath));
        console.log('Using preload path:', preloadPath);
        console.log('Preload file exists:', fs.existsSync(preloadPath));
        
        this.mainWindow = new BrowserWindow({
            width: 1200,
            height: 800,
            minWidth: 800,
            minHeight: 600,
            title: 'GaugeForge Configuration',
            webPreferences: {
                nodeIntegration: false,
                contextIsolation: true,
                enableRemoteModule: false,
                preload: preloadPath,
                webSecurity: true,
                allowRunningInsecureContent: false,
                experimentalFeatures: false
            },
            icon: iconPath,
            show: false
        });

        this.mainWindow.loadFile('renderer/index.html');

        // Add Content Security Policy and security headers
        this.mainWindow.webContents.session.webRequest.onHeadersReceived((details, callback) => {
            callback({
                responseHeaders: {
                    ...details.responseHeaders,
                    'Content-Security-Policy': [
                        "default-src 'self' 'unsafe-inline'; " +
                        "script-src 'self' 'unsafe-inline'; " +
                        "style-src 'self' 'unsafe-inline'; " +
                        "img-src 'self' data: blob:; " +
                        "font-src 'self'; " +
                        "connect-src 'self'; " +
                        "frame-src 'none'; " +
                        "object-src 'none'; " +
                        "base-uri 'self'; " +
                        "form-action 'self';"
                    ],
                    'X-Content-Type-Options': ['nosniff'],
                    'X-Frame-Options': ['DENY'],
                    'X-XSS-Protection': ['1; mode=block'],
                    'Referrer-Policy': ['strict-origin-when-cross-origin'],
                    'Permissions-Policy': ['geolocation=(), microphone=(), camera=()']
                }
            });
        });

        // Show window when ready
        this.mainWindow.once('ready-to-show', () => {
            this.mainWindow.show();
            
            // Open DevTools in development for debugging
            if (process.env.NODE_ENV === 'development' || !app.isPackaged) {
                this.mainWindow.webContents.openDevTools();
            }
            
            // Try to set the dock icon on macOS
            if (process.platform === 'darwin') {
                try {
                    app.dock.setIcon(iconPath);
                    console.log('Dock icon set to:', iconPath);
                } catch (error) {
                    console.warn('Failed to set dock icon:', error.message);
                }
            }
        });

        // Security: Prevent navigation to external URLs
        this.mainWindow.webContents.on('will-navigate', (event, url) => {
            // Allow navigation only to local files
            if (!url.startsWith('file://')) {
                console.warn('Blocked navigation to external URL:', url);
                event.preventDefault();
            }
        });

        // Security: Prevent opening new windows
        this.mainWindow.webContents.setWindowOpenHandler(({ url }) => {
            console.warn('Blocked attempt to open new window:', url);
            return { action: 'deny' };
        });

        // Security: Disable web security features that could be exploited
        this.mainWindow.webContents.on('certificate-error', (event, url, error, certificate, callback) => {
            // In production, always reject certificate errors
            event.preventDefault();
            callback(false);
            console.error('Certificate error:', error, 'for URL:', url);
        });

        this.mainWindow.on('closed', () => {
            this.mainWindow = null;
        });

        return this.mainWindow;
    }

    /**
     * Create or focus the formula builder window
     */
    openFormulaBuilder() {
        if (this.formulaBuilderWindow && !this.formulaBuilderWindow.isDestroyed()) {
            this.formulaBuilderWindow.focus();
            return;
        }

        this.formulaBuilderWindow = new BrowserWindow({
            width: 900,
            height: 700,
            minWidth: 800,
            minHeight: 600,
            title: 'Formula Builder',
            parent: this.mainWindow,
            modal: false,
            webPreferences: {
                nodeIntegration: false,
                contextIsolation: true,
                enableRemoteModule: false,
                preload: path.join(__dirname, '..', 'preload.js'),
                webSecurity: true,
                allowRunningInsecureContent: false,
                experimentalFeatures: false
            }
        });

        this.formulaBuilderWindow.loadFile('renderer/formula-builder.html');
        this.formulaBuilderWindow.on('closed', () => {
            this.formulaBuilderWindow = null;
        });
    }

    /**
     * Create or focus the live data monitor window
     */
    openLiveDataMonitor() {
        if (this.liveDataWindow && !this.liveDataWindow.isDestroyed()) {
            this.liveDataWindow.focus();
            return;
        }

        this.liveDataWindow = new BrowserWindow({
            width: 1000,
            height: 800,
            minWidth: 900,
            minHeight: 600,
            title: 'Live Data Monitor',
            parent: this.mainWindow,
            modal: false,
            webPreferences: {
                nodeIntegration: false,
                contextIsolation: true,
                enableRemoteModule: false,
                preload: path.join(__dirname, '..', 'preload.js'),
                webSecurity: true,
                allowRunningInsecureContent: false,
                experimentalFeatures: false
            }
        });

        this.liveDataWindow.loadFile('renderer/live-data.html');
        this.liveDataWindow.on('closed', () => {
            this.liveDataWindow = null;
        });
    }

    /**
     * Get the main window instance
     * @returns {BrowserWindow|null} Main window or null if not created
     */
    getMainWindow() {
        return this.mainWindow;
    }

    /**
     * Check if main window exists and is not destroyed
     * @returns {boolean} True if main window is available
     */
    isMainWindowAvailable() {
        return this.mainWindow && !this.mainWindow.isDestroyed();
    }

    /**
     * Close all windows
     */
    closeAllWindows() {
        if (this.formulaBuilderWindow && !this.formulaBuilderWindow.isDestroyed()) {
            this.formulaBuilderWindow.close();
        }
        if (this.liveDataWindow && !this.liveDataWindow.isDestroyed()) {
            this.liveDataWindow.close();
        }
        if (this.mainWindow && !this.mainWindow.isDestroyed()) {
            this.mainWindow.close();
        }
    }
}

module.exports = WindowManager;