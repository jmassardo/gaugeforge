/**
 * GaugeForge PWA Service Worker
 * Handles caching, offline functionality, and background sync
 */

const CACHE_NAME = 'gaugeforge-v1.0.0';
const CACHE_VERSION = '1.0.0';

// Core application files to cache
const CORE_CACHE = [
  '/',
  '/index.html',
  '/styles.css',
  '/script.js',
  '/manifest.json',
  '/pwa-manager.js',
  
  // Template and preview CSS
  '/template-browser.css',
  '/template-preview.css',
  '/diagnostic-dashboard.css',
  '/hardware-testing.css',
  '/gauge-simulation-dashboard.css',
  '/alert-dashboard.css',
  '/enhanced-context-menu-styles.css',
  
  // Core JavaScript modules
  '/client-error-handler.js',
  '/alert-system-integration.js',
  '/live-data-monitor.js',
  '/enhanced-context-menu-system.js',
  '/formula-builder.js',
  
  // Assets
  '/assets/logo.png',
  '/assets/logo copy.png',
  
  // Fallback pages
  '/offline.html'
];

// Dynamic content patterns to cache with network-first strategy
const DYNAMIC_CACHE_PATTERNS = [
  /\/examples\//,
  /\/modules\//,
  /\.yaml$/,
  /\.yml$/
];

// Install event - cache core resources
self.addEventListener('install', (event) => {
  console.log('[SW] Installing service worker...');
  
  event.waitUntil(
    caches.open(CACHE_NAME)
      .then((cache) => {
        console.log('[SW] Caching core resources...');
        return cache.addAll(CORE_CACHE.map(url => new Request(url, {
          // Handle relative URLs properly
          mode: 'cors',
          credentials: 'same-origin'
        })));
      })
      .then(() => {
        console.log('[SW] Core resources cached successfully');
        // Skip waiting to activate immediately
        return self.skipWaiting();
      })
      .catch((error) => {
        console.error('[SW] Failed to cache core resources:', error);
      })
  );
});

// Activate event - cleanup old caches
self.addEventListener('activate', (event) => {
  console.log('[SW] Activating service worker...');
  
  event.waitUntil(
    Promise.all([
      // Clean up old caches
      caches.keys().then((cacheNames) => {
        return Promise.all(
          cacheNames
            .filter(cacheName => cacheName !== CACHE_NAME)
            .map(cacheName => {
              console.log('[SW] Deleting old cache:', cacheName);
              return caches.delete(cacheName);
            })
        );
      }),
      // Take control of all pages immediately
      self.clients.claim()
    ])
  );
});

// Fetch event - implement caching strategies
self.addEventListener('fetch', (event) => {
  const { request } = event;
  const url = new URL(request.url);
  
  // Skip non-GET requests and chrome-extension URLs
  if (request.method !== 'GET' || url.protocol === 'chrome-extension:') {
    return;
  }
  
  // Handle different request types with appropriate strategies
  event.respondWith(
    handleRequest(request)
  );
});

/**
 * Handle different types of requests with appropriate caching strategies
 */
async function handleRequest(request) {
  const url = new URL(request.url);
  
  try {
    // Core app files - Cache first strategy
    if (isCoreFile(request.url)) {
      return cacheFirst(request);
    }
    
    // Dynamic content - Network first strategy
    if (isDynamicContent(request.url)) {
      return networkFirst(request);
    }
    
    // Assets - Cache first strategy
    if (isAsset(request.url)) {
      return cacheFirst(request);
    }
    
    // HTML pages - Network first with cache fallback
    if (request.destination === 'document') {
      return networkFirstWithOfflinePage(request);
    }
    
    // Default - Network first strategy
    return networkFirst(request);
    
  } catch (error) {
    console.error('[SW] Request handling failed:', error);
    return handleOffline(request);
  }
}

/**
 * Cache first strategy - check cache first, fallback to network
 */
async function cacheFirst(request) {
  const cache = await caches.open(CACHE_NAME);
  const cached = await cache.match(request);
  
  if (cached) {
    console.log('[SW] Serving from cache:', request.url);
    return cached;
  }
  
  console.log('[SW] Cache miss, fetching:', request.url);
  const response = await fetch(request);
  
  // Cache successful responses
  if (response.status === 200) {
    cache.put(request, response.clone());
  }
  
  return response;
}

/**
 * Network first strategy - try network first, fallback to cache
 */
async function networkFirst(request) {
  const cache = await caches.open(CACHE_NAME);
  
  try {
    console.log('[SW] Network first for:', request.url);
    const response = await fetch(request);
    
    // Cache successful responses
    if (response.status === 200) {
      cache.put(request, response.clone());
    }
    
    return response;
  } catch (error) {
    console.log('[SW] Network failed, trying cache:', request.url);
    const cached = await cache.match(request);
    
    if (cached) {
      return cached;
    }
    
    throw error;
  }
}

/**
 * Network first with offline page fallback for HTML documents
 */
async function networkFirstWithOfflinePage(request) {
  try {
    return await networkFirst(request);
  } catch (error) {
    console.log('[SW] Showing offline page for:', request.url);
    const cache = await caches.open(CACHE_NAME);
    const offlinePage = await cache.match('/offline.html');
    return offlinePage || new Response('Offline', { status: 503 });
  }
}

/**
 * Handle completely offline scenarios
 */
async function handleOffline(request) {
  const cache = await caches.open(CACHE_NAME);
  
  // Try to find a cached version
  const cached = await cache.match(request);
  if (cached) {
    return cached;
  }
  
  // Return appropriate offline response based on request type
  if (request.destination === 'document') {
    const offlinePage = await cache.match('/offline.html');
    return offlinePage || new Response('Offline', { status: 503 });
  }
  
  return new Response('Resource not available offline', { status: 503 });
}

/**
 * Check if request is for a core application file
 */
function isCoreFile(url) {
  const corePatterns = [
    /\/(index\.html|styles\.css|script\.js|manifest\.json)$/,
    /\/pwa-manager\.js$/,
    /\/(template-browser|template-preview|diagnostic-dashboard|hardware-testing|gauge-simulation-dashboard|alert-dashboard)\.css$/
  ];
  
  return corePatterns.some(pattern => pattern.test(url));
}

/**
 * Check if request is for dynamic content
 */
function isDynamicContent(url) {
  return DYNAMIC_CACHE_PATTERNS.some(pattern => pattern.test(url));
}

/**
 * Check if request is for an asset
 */
function isAsset(url) {
  const assetPatterns = [
    /\.(png|jpg|jpeg|gif|svg|ico|webp)$/i,
    /\/assets\//,
    /\/gauge-icons\//
  ];
  
  return assetPatterns.some(pattern => pattern.test(url));
}

// Background sync for configuration changes
self.addEventListener('sync', (event) => {
  console.log('[SW] Background sync triggered:', event.tag);
  
  if (event.tag === 'config-sync') {
    event.waitUntil(syncConfigurations());
  }
});

/**
 * Sync configuration changes when back online
 */
async function syncConfigurations() {
  try {
    console.log('[SW] Syncing configuration changes...');
    
    // Get pending configurations from IndexedDB
    const pendingConfigs = await getPendingConfigurations();
    
    for (const config of pendingConfigs) {
      try {
        // Attempt to sync configuration
        const response = await fetch('/api/config/sync', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify(config)
        });
        
        if (response.ok) {
          await removePendingConfiguration(config.id);
          console.log('[SW] Configuration synced:', config.id);
        }
      } catch (syncError) {
        console.error('[SW] Failed to sync configuration:', config.id, syncError);
      }
    }
  } catch (error) {
    console.error('[SW] Background sync failed:', error);
  }
}

/**
 * Get pending configurations from storage (placeholder)
 */
async function getPendingConfigurations() {
  // This would integrate with the offline storage system
  // For now, return empty array
  return [];
}

/**
 * Remove synced configuration from pending list (placeholder)
 */
async function removePendingConfiguration(configId) {
  // This would integrate with the offline storage system
  console.log('[SW] Removing synced configuration:', configId);
}

// Handle messages from main thread
self.addEventListener('message', (event) => {
  const { type, data } = event.data;
  
  switch (type) {
    case 'SKIP_WAITING':
      self.skipWaiting();
      break;
      
    case 'GET_VERSION':
      event.ports[0].postMessage({ version: CACHE_VERSION });
      break;
      
    case 'CLEAR_CACHE':
      clearAllCaches().then(() => {
        event.ports[0].postMessage({ success: true });
      });
      break;
      
    default:
      console.log('[SW] Unknown message type:', type);
  }
});

/**
 * Clear all caches
 */
async function clearAllCaches() {
  const cacheNames = await caches.keys();
  await Promise.all(cacheNames.map(name => caches.delete(name)));
  console.log('[SW] All caches cleared');
}

// Handle push notifications (future feature)
self.addEventListener('push', (event) => {
  if (!event.data) return;
  
  const options = {
    body: event.data.text(),
    icon: '/assets/logo.png',
    badge: '/assets/logo.png',
    tag: 'gaugeforge-notification',
    renotify: true
  };
  
  event.waitUntil(
    self.registration.showNotification('GaugeForge', options)
  );
});

console.log('[SW] Service worker script loaded');