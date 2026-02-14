/**
 * PWA Manager - Handles Progressive Web App functionality
 * Including service worker registration, install prompts, and offline management
 */

class PWAManager {
    constructor() {
        this.serviceWorker = null;
        this.deferredPrompt = null;
        this.isOnline = navigator.onLine;
        this.installable = false;
        
        // Configuration storage
        this.offlineStorage = new OfflineConfigurationManager();
        
        this.init();
    }
    
    /**
     * Initialize PWA functionality
     */
    async init() {
        console.log('[PWA] Initializing PWA Manager...');
        
        // Register service worker
        await this.registerServiceWorker();
        
        // Set up event listeners
        this.setupEventListeners();
        
        // Initialize offline storage
        await this.offlineStorage.init();
        
        // Update UI state
        this.updateOnlineStatus();
        this.checkInstallability();
        
        console.log('[PWA] PWA Manager initialized successfully');
    }
    
    /**
     * Register service worker with Electron context detection
     */
    async registerServiceWorker() {
        // Check if running in Electron context
        const isElectron = window.process && window.process.type;
        
        if (isElectron) {
            console.log('[PWA] Running in Electron - Service Worker registration skipped');
            return;
        }
        
        if (!('serviceWorker' in navigator)) {
            console.warn('[PWA] Service Worker not supported');
            return;
        }
        
        // Only register in HTTPS context (not file://)
        if (window.location.protocol === 'file:') {
            console.log('[PWA] File protocol detected - Service Worker registration skipped');
            return;
        }
        
        try {
            const registration = await navigator.serviceWorker.register('/sw.js', {
                scope: '/'
            });
            
            this.serviceWorker = registration;
            console.log('[PWA] Service Worker registered:', registration.scope);
            
            // Handle service worker updates
            registration.addEventListener('updatefound', () => {
                const newWorker = registration.installing;
                if (newWorker) {
                    newWorker.addEventListener('statechange', () => {
                        if (newWorker.state === 'installed' && navigator.serviceWorker.controller) {
                            this.showUpdatePrompt();
                        }
                    });
                }
            });
            
        } catch (error) {
            console.error('[PWA] Service Worker registration failed:', error);
        }
    }
    
    /**
     * Set up event listeners for PWA functionality
     */
    setupEventListeners() {
        // Install prompt handling
        window.addEventListener('beforeinstallprompt', (e) => {
            e.preventDefault();
            this.deferredPrompt = e;
            this.installable = true;
            this.showInstallPrompt();
        });
        
        // App installed
        window.addEventListener('appinstalled', () => {
            console.log('[PWA] App was installed');
            this.hideInstallPrompt();
            this.showInstalledMessage();
        });
        
        // Online/offline status
        window.addEventListener('online', () => {
            this.isOnline = true;
            this.updateOnlineStatus();
            this.syncOfflineChanges();
        });
        
        window.addEventListener('offline', () => {
            this.isOnline = false;
            this.updateOnlineStatus();
        });
        
        // Visibility change for background sync
        document.addEventListener('visibilitychange', () => {
            if (!document.hidden && this.isOnline) {
                this.syncOfflineChanges();
            }
        });
    }
    
    /**
     * Show install prompt UI
     */
    showInstallPrompt() {
        if (!this.installable || !this.deferredPrompt) return;
        
        // Create install prompt UI
        const installBanner = this.createInstallBanner();
        document.body.appendChild(installBanner);
    }
    
    /**
     * Create install banner element
     */
    createInstallBanner() {
        const banner = document.createElement('div');
        banner.id = 'pwa-install-banner';
        banner.className = 'pwa-install-banner';
        banner.innerHTML = `
            <div class="install-banner-content">
                <div class="install-info">
                    <img src="/assets/logo.png" alt="GaugeForge" class="install-icon">
                    <div class="install-text">
                        <h4>Install GaugeForge</h4>
                        <p>Add to your home screen for quick access</p>
                    </div>
                </div>
                <div class="install-actions">
                    <button id="pwa-install-btn" class="btn btn-primary">Install</button>
                    <button id="pwa-install-dismiss" class="btn btn-secondary">Not Now</button>
                </div>
            </div>
        `;
        
        // Add event listeners
        banner.querySelector('#pwa-install-btn').addEventListener('click', () => {
            this.triggerInstall();
        });
        
        banner.querySelector('#pwa-install-dismiss').addEventListener('click', () => {
            this.hideInstallPrompt();
        });
        
        return banner;
    }
    
    /**
     * Trigger PWA install
     */
    async triggerInstall() {
        if (!this.deferredPrompt) return;
        
        // Show the install prompt
        this.deferredPrompt.prompt();
        
        // Wait for the user to respond
        const result = await this.deferredPrompt.userChoice;
        console.log('[PWA] Install prompt result:', result.outcome);
        
        // Clear the deferred prompt
        this.deferredPrompt = null;
        this.installable = false;
        this.hideInstallPrompt();
    }
    
    /**
     * Hide install prompt
     */
    hideInstallPrompt() {
        const banner = document.getElementById('pwa-install-banner');
        if (banner) {
            banner.remove();
        }
    }
    
    /**
     * Show installed message
     */
    showInstalledMessage() {
        const message = document.createElement('div');
        message.className = 'pwa-notification success';
        message.innerHTML = `
            <div class="notification-content">
                <span class="notification-icon">✅</span>
                <span class="notification-text">GaugeForge installed successfully!</span>
                <button class="notification-close" onclick="this.parentElement.parentElement.remove()">×</button>
            </div>
        `;
        
        document.body.appendChild(message);
        
        // Auto-remove after 5 seconds
        setTimeout(() => {
            if (message.parentElement) {
                message.remove();
            }
        }, 5000);
    }
    
    /**
     * Show service worker update prompt
     */
    showUpdatePrompt() {
        const updatePrompt = document.createElement('div');
        updatePrompt.className = 'pwa-notification update';
        updatePrompt.innerHTML = `
            <div class="notification-content">
                <span class="notification-icon">🔄</span>
                <span class="notification-text">A new version of GaugeForge is available!</span>
                <button id="pwa-update-btn" class="btn btn-primary btn-small">Update</button>
                <button class="notification-close" onclick="this.parentElement.parentElement.remove()">×</button>
            </div>
        `;
        
        updatePrompt.querySelector('#pwa-update-btn').addEventListener('click', () => {
            this.updateServiceWorker();
            updatePrompt.remove();
        });
        
        document.body.appendChild(updatePrompt);
    }
    
    /**
     * Update service worker to new version
     */
    updateServiceWorker() {
        if (!this.serviceWorker || !this.serviceWorker.waiting) return;
        
        // Tell the waiting service worker to skip waiting
        this.serviceWorker.waiting.postMessage({ type: 'SKIP_WAITING' });
        
        // Reload the page to activate new service worker
        window.location.reload();
    }
    
    /**
     * Update online/offline status in UI
     */
    updateOnlineStatus() {
        const statusElements = document.querySelectorAll('.network-status');
        const offlineIndicators = document.querySelectorAll('.offline-indicator');
        
        statusElements.forEach(element => {
            element.textContent = this.isOnline ? 'Online' : 'Offline';
            element.className = `network-status ${this.isOnline ? 'online' : 'offline'}`;
        });
        
        offlineIndicators.forEach(indicator => {
            indicator.style.display = this.isOnline ? 'none' : 'block';
        });
        
        // Add/remove offline class from body
        document.body.classList.toggle('app-offline', !this.isOnline);
        
        // Show offline notification if offline
        if (!this.isOnline) {
            this.showOfflineNotification();
        }
    }
    
    /**
     * Show offline notification
     */
    showOfflineNotification() {
        const existing = document.getElementById('offline-notification');
        if (existing) return;
        
        const notification = document.createElement('div');
        notification.id = 'offline-notification';
        notification.className = 'pwa-notification offline';
        notification.innerHTML = `
            <div class="notification-content">
                <span class="notification-icon">📡</span>
                <span class="notification-text">You're offline. Changes will sync when reconnected.</span>
            </div>
        `;
        
        document.body.appendChild(notification);
        
        // Remove when back online
        const removeOnOnline = () => {
            if (navigator.onLine) {
                notification.remove();
                window.removeEventListener('online', removeOnOnline);
            }
        };
        window.addEventListener('online', removeOnOnline);
    }
    
    /**
     * Sync offline changes when back online
     */
    async syncOfflineChanges() {
        if (!this.isOnline) return;
        
        console.log('[PWA] Syncing offline changes...');
        
        try {
            await this.offlineStorage.syncPendingChanges();
            console.log('[PWA] Offline changes synced successfully');
        } catch (error) {
            console.error('[PWA] Failed to sync offline changes:', error);
        }
    }
    
    /**
     * Check if app can be installed
     */
    checkInstallability() {
        // Check if already installed
        if (window.matchMedia('(display-mode: standalone)').matches) {
            console.log('[PWA] App is running in standalone mode');
            this.addStandaloneStyles();
            return;
        }
        
        // Check for install prompt availability
        if (this.installable) {
            this.showInstallPrompt();
        }
    }
    
    /**
     * Add styles for standalone mode
     */
    addStandaloneStyles() {
        document.body.classList.add('pwa-standalone');
    }
    
    /**
     * Get PWA status information
     */
    getStatus() {
        return {
            serviceWorkerSupported: 'serviceWorker' in navigator,
            serviceWorkerRegistered: !!this.serviceWorker,
            installable: this.installable,
            online: this.isOnline,
            standalone: window.matchMedia('(display-mode: standalone)').matches
        };
    }
    
    /**
     * Clear all cached data
     */
    async clearCache() {
        if (!this.serviceWorker) return;
        
        try {
            // Send message to service worker to clear cache
            const messageChannel = new MessageChannel();
            
            return new Promise((resolve) => {
                messageChannel.port1.onmessage = (event) => {
                    resolve(event.data.success);
                };
                
                this.serviceWorker.active.postMessage(
                    { type: 'CLEAR_CACHE' },
                    [messageChannel.port2]
                );
            });
        } catch (error) {
            console.error('[PWA] Failed to clear cache:', error);
            return false;
        }
    }
}

/**
 * Offline Configuration Manager
 * Handles storing and syncing configurations when offline
 */
class OfflineConfigurationManager {
    constructor() {
        this.dbName = 'GaugeForgeOffline';
        this.dbVersion = 1;
        this.db = null;
    }
    
    /**
     * Initialize offline storage
     */
    async init() {
        if (!('indexedDB' in window)) {
            console.warn('[PWA] IndexedDB not supported, using localStorage fallback');
            return;
        }
        
        return new Promise((resolve, reject) => {
            const request = indexedDB.open(this.dbName, this.dbVersion);
            
            request.onerror = () => reject(request.error);
            request.onsuccess = () => {
                this.db = request.result;
                resolve();
            };
            
            request.onupgradeneeded = (event) => {
                const db = event.target.result;
                
                // Create object stores
                if (!db.objectStoreNames.contains('configurations')) {
                    const configStore = db.createObjectStore('configurations', { keyPath: 'id' });
                    configStore.createIndex('timestamp', 'timestamp');
                    configStore.createIndex('synced', 'synced');
                }
                
                if (!db.objectStoreNames.contains('pendingChanges')) {
                    const changesStore = db.createObjectStore('pendingChanges', { keyPath: 'id' });
                    changesStore.createIndex('timestamp', 'timestamp');
                }
            };
        });
    }
    
    /**
     * Save configuration for offline use
     */
    async saveConfiguration(config) {
        if (!this.db) {
            // Fallback to localStorage
            localStorage.setItem(`config_${config.id}`, JSON.stringify(config));
            return;
        }
        
        const transaction = this.db.transaction(['configurations'], 'readwrite');
        const store = transaction.objectStore('configurations');
        
        const configData = {
            ...config,
            timestamp: Date.now(),
            synced: navigator.onLine
        };
        
        return store.put(configData);
    }
    
    /**
     * Get configuration for offline use
     */
    async getConfiguration(id) {
        if (!this.db) {
            // Fallback to localStorage
            const data = localStorage.getItem(`config_${id}`);
            return data ? JSON.parse(data) : null;
        }
        
        const transaction = this.db.transaction(['configurations'], 'readonly');
        const store = transaction.objectStore('configurations');
        
        return new Promise((resolve, reject) => {
            const request = store.get(id);
            request.onsuccess = () => resolve(request.result);
            request.onerror = () => reject(request.error);
        });
    }
    
    /**
     * Add pending change for sync
     */
    async addPendingChange(change) {
        if (!this.db) return;
        
        const transaction = this.db.transaction(['pendingChanges'], 'readwrite');
        const store = transaction.objectStore('pendingChanges');
        
        const changeData = {
            ...change,
            id: Date.now().toString(),
            timestamp: Date.now()
        };
        
        return store.put(changeData);
    }
    
    /**
     * Sync pending changes when back online
     */
    async syncPendingChanges() {
        if (!this.db || !navigator.onLine) return;
        
        const transaction = this.db.transaction(['pendingChanges'], 'readwrite');
        const store = transaction.objectStore('pendingChanges');
        
        return new Promise((resolve, reject) => {
            const request = store.getAll();
            request.onsuccess = async () => {
                const pendingChanges = request.result;
                
                for (const change of pendingChanges) {
                    try {
                        // Attempt to sync the change
                        await this.syncChange(change);
                        
                        // Remove from pending if successful
                        await store.delete(change.id);
                    } catch (error) {
                        console.error('[PWA] Failed to sync change:', change.id, error);
                    }
                }
                
                resolve();
            };
            request.onerror = () => reject(request.error);
        });
    }
    
    /**
     * Sync a single change
     */
    async syncChange(change) {
        // This would integrate with the main configuration system
        // For now, just log the sync attempt
        console.log('[PWA] Syncing change:', change);
        
        // Emit event for main application to handle
        window.dispatchEvent(new CustomEvent('offlineChangeSync', {
            detail: change
        }));
    }
}

// Auto-initialize PWA when DOM is ready
if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', () => {
        window.pwaManager = new PWAManager();
    });
} else {
    window.pwaManager = new PWAManager();
}

// Export for use in other modules
if (typeof module !== 'undefined' && module.exports) {
    module.exports = { PWAManager, OfflineConfigurationManager };
}