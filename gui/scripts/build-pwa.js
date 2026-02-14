#!/usr/bin/env node
/**
 * PWA Build Script
 * Prepares the application for PWA deployment
 */

const fs = require('fs');
const path = require('path');

const BUILD_DIR = path.join(__dirname, '../pwa-build');
const RENDERER_DIR = path.join(__dirname, '../renderer');
const ASSETS_DIR = path.join(__dirname, '../assets');

console.log('🔧 Building PWA version of GaugeForge...\n');

// Create build directory
if (!fs.existsSync(BUILD_DIR)) {
    fs.mkdirSync(BUILD_DIR, { recursive: true });
    console.log('✅ Created build directory');
}

// Copy renderer files
copyDirectory(RENDERER_DIR, BUILD_DIR);
console.log('✅ Copied renderer files');

// Copy assets
if (fs.existsSync(ASSETS_DIR)) {
    const assetsBuildDir = path.join(BUILD_DIR, 'assets');
    if (!fs.existsSync(assetsBuildDir)) {
        fs.mkdirSync(assetsBuildDir, { recursive: true });
    }
    copyDirectory(ASSETS_DIR, assetsBuildDir);
    console.log('✅ Copied assets');
}

// Generate additional PWA icons
generatePWAIcons();

// Update HTML for web deployment
updateHTMLForWeb();

// Validate PWA requirements
validatePWA();

console.log('\n🎉 PWA build completed successfully!');
console.log(`📁 Build output: ${BUILD_DIR}`);
console.log('\n📋 Next steps:');
console.log('   1. Test locally: npm run pwa:serve');
console.log('   2. Deploy build directory to your web server');
console.log('   3. Ensure HTTPS is enabled for PWA features');

/**
 * Copy directory recursively
 */
function copyDirectory(source, destination) {
    if (!fs.existsSync(destination)) {
        fs.mkdirSync(destination, { recursive: true });
    }
    
    const items = fs.readdirSync(source, { withFileTypes: true });
    
    for (const item of items) {
        const sourcePath = path.join(source, item.name);
        const destinationPath = path.join(destination, item.name);
        
        if (item.isDirectory()) {
            copyDirectory(sourcePath, destinationPath);
        } else {
            fs.copyFileSync(sourcePath, destinationPath);
        }
    }
}

/**
 * Generate additional PWA icons
 */
function generatePWAIcons() {
    const logoPath = path.join(ASSETS_DIR, 'logo.png');
    const iconsDir = path.join(BUILD_DIR, 'icons');
    
    if (!fs.existsSync(iconsDir)) {
        fs.mkdirSync(iconsDir, { recursive: true });
    }
    
    if (fs.existsSync(logoPath)) {
        // Copy logo as different icon sizes (would need image processing library for real resizing)
        fs.copyFileSync(logoPath, path.join(iconsDir, 'icon-192x192.png'));
        fs.copyFileSync(logoPath, path.join(iconsDir, 'icon-512x512.png'));
        console.log('✅ Generated PWA icons (placeholder - consider adding proper image resizing)');
    } else {
        console.log('⚠️  Logo not found - PWA icons not generated');
    }
}

/**
 * Update HTML for web deployment
 */
function updateHTMLForWeb() {
    const htmlPath = path.join(BUILD_DIR, 'index.html');
    
    if (fs.existsSync(htmlPath)) {
        let html = fs.readFileSync(htmlPath, 'utf8');
        
        // Update asset paths for web deployment
        html = html.replace(/src="\.\.\//g, 'src="');
        html = html.replace(/href="\.\.\//g, 'href="');
        
        // Add PWA web app link
        if (!html.includes('<link rel="manifest"')) {
            const manifestLink = '<link rel="manifest" href="manifest.json">';
            html = html.replace('</head>', `    ${manifestLink}\n</head>`);
        }
        
        fs.writeFileSync(htmlPath, html);
        console.log('✅ Updated HTML for web deployment');
    }
}

/**
 * Validate PWA requirements
 */
function validatePWA() {
    const requiredFiles = [
        'manifest.json',
        'sw.js',
        'index.html',
        'offline.html',
        'pwa-manager.js'
    ];
    
    let allValid = true;
    
    console.log('\n🔍 Validating PWA requirements...');
    
    for (const file of requiredFiles) {
        const filePath = path.join(BUILD_DIR, file);
        if (fs.existsSync(filePath)) {
            console.log(`  ✅ ${file}`);
        } else {
            console.log(`  ❌ ${file} (missing)`);
            allValid = false;
        }
    }
    
    // Validate manifest.json
    const manifestPath = path.join(BUILD_DIR, 'manifest.json');
    if (fs.existsSync(manifestPath)) {
        try {
            const manifest = JSON.parse(fs.readFileSync(manifestPath, 'utf8'));
            
            const requiredManifestFields = ['name', 'short_name', 'start_url', 'display', 'icons'];
            let manifestValid = true;
            
            for (const field of requiredManifestFields) {
                if (!manifest[field]) {
                    console.log(`  ❌ manifest.json missing required field: ${field}`);
                    manifestValid = false;
                }
            }
            
            if (manifestValid) {
                console.log('  ✅ manifest.json is valid');
            }
            
        } catch (error) {
            console.log('  ❌ manifest.json is invalid JSON');
            allValid = false;
        }
    }
    
    if (allValid) {
        console.log('\n✅ PWA validation passed');
    } else {
        console.log('\n⚠️  PWA validation found issues - please fix before deployment');
    }
    
    return allValid;
}