import { fileURLToPath } from 'node:url'
import react from '@vitejs/plugin-react'
import { VitePWA } from 'vite-plugin-pwa'
import { defineConfig } from 'vitest/config'

const page = (path: string) => fileURLToPath(new URL(path, import.meta.url))

export default defineConfig({
  // Separate pages. An unknown address is a 404, not the website.
  appType: 'mpa',
  build: {
    // The app and the website share no code, so a change on the website never gives the app an update.
    modulePreload: { polyfill: false },
    rollupOptions: {
      input: { site: page('./index.html'), app: page('./app/index.html'), lost: page('./404.html') },
    },
  },
  plugins: [
    react(),
    VitePWA({
      // The app asks before it updates, so it never reloads during a workout.
      registerType: 'prompt',
      injectRegister: false,
      // The manifest is a plain file in public/app, linked only from the app page.
      manifest: false,
      filename: 'app/sw.js',
      scope: '/app/',
      workbox: {
        globPatterns: ['app/index.html', 'app/*.webmanifest', 'assets/*.{js,css,woff2}', 'icons/*.{png,svg}'],
        globIgnores: ['assets/site-*', 'assets/lost-*'],
        // The service worker lives in /app/, but the files are listed from the root.
        modifyURLPrefix: { '': '/' },
        navigateFallback: '/app/index.html',
        navigateFallbackAllowlist: [/^\/app(\/|$)/],
        cleanupOutdatedCaches: true,
      },
    }),
  ],
  test: { include: ['src/**/*.test.ts', 'build.test.ts'] },
})
