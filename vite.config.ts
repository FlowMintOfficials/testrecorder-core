import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';
import { resolve } from 'path';
import { copyFileSync, mkdirSync, existsSync, readFileSync, writeFileSync } from 'fs';

/**
 * Wrap content script in an IIFE so it can be safely injected multiple times
 * (e.g. manifest + programmatic injection during playback) without "Identifier has already been declared".
 */
function wrapContentScriptIIFE() {
  const path = resolve(__dirname, 'dist/content/content-script.js');
  if (!existsSync(path)) return;
  const code = readFileSync(path, 'utf-8');
  writeFileSync(path, `(function() {\n${code}\n})();\n`, 'utf-8');
}

/**
 * Vite configuration for Chrome Extension
 * Builds multiple entry points: side panel, content script, and service worker
 */
export default defineConfig({
  plugins: [
    react(),
    {
      name: 'copy-manifest-and-config',
      closeBundle() {
        if (!existsSync('dist')) {
          mkdirSync('dist', { recursive: true });
        }
        copyFileSync('manifest.json', 'dist/manifest.json');
        const configPath = resolve(__dirname, 'public/extension-config.json');
        if (existsSync(configPath)) {
          copyFileSync(configPath, 'dist/extension-config.json');
        }
      }
    },
    {
      name: 'wrap-content-script-iife',
      closeBundle() {
        wrapContentScriptIIFE();
      }
    }
  ],
  resolve: {
    alias: {
      '@': resolve(__dirname, './src')
    }
  },
  build: {
    outDir: 'dist',
    emptyOutDir: true,
    minify: false,
    rollupOptions: {
      input: {
        sidepanel: resolve(__dirname, 'src/sidepanel/index.html'),
        'content-script': resolve(__dirname, 'src/content/recorder.ts'),
        'service-worker': resolve(__dirname, 'src/background/service-worker.ts')
      },
      output: {
        entryFileNames: (chunkInfo) => {
          if (chunkInfo.name === 'content-script') {
            return 'content/[name].js';
          }
          if (chunkInfo.name === 'service-worker') {
            return 'background/[name].js';
          }
          return 'assets/[name]-[hash].js';
        },
        chunkFileNames: 'assets/[name]-[hash].js',
        assetFileNames: (assetInfo) => {
          if (assetInfo.name === 'index.html') {
            return 'src/sidepanel/[name].[ext]';
          }
          return 'assets/[name]-[hash].[ext]';
        }
      }
    }
  }
});
