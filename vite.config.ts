/// <reference types="vitest/config" />
import react from '@vitejs/plugin-react'
import { defineConfig } from 'vite'
import { VitePWA } from 'vite-plugin-pwa'

export default defineConfig({
  plugins: [
    react(),
    VitePWA({
      registerType: 'autoUpdate',
      injectRegister: 'auto',
      pwaAssets: { image: 'public/icon.svg', preset: 'minimal-2023' },
      manifest: {
        name: 'Gym Log',
        short_name: 'Gym Log',
        description: 'Log sets in one tap and see weekly sets per muscle.',
        display: 'standalone',
        orientation: 'portrait',
        start_url: '.',
        background_color: '#0e1012',
        theme_color: '#0e1012',
        // Long-press the app icon (handled in App.tsx, ShortcutHandler).
        shortcuts: [
          {
            name: 'Start next workout',
            short_name: 'Start workout',
            description: 'Resume your workout or start the next day in your rotation',
            url: './?go=start',
            icons: [{ src: 'shortcuts/start.png', sizes: '192x192', type: 'image/png' }],
          },
          {
            name: "Log today's weight",
            short_name: 'Log weight',
            url: './?go=weight',
            icons: [{ src: 'shortcuts/weight.png', sizes: '192x192', type: 'image/png' }],
          },
          {
            name: 'Snap a meal',
            short_name: 'Snap a meal',
            description: 'Photograph a meal to log its protein',
            url: './?go=meal',
            icons: [{ src: 'shortcuts/meal.png', sizes: '192x192', type: 'image/png' }],
          },
          {
            name: 'Your week',
            short_name: 'Your week',
            url: './?go=week',
            icons: [{ src: 'shortcuts/week.png', sizes: '192x192', type: 'image/png' }],
          },
        ],
      },
      workbox: {
        globPatterns: ['**/*.{js,css,html,svg,png,ico,woff2}'],
        // Buttons on the rest-timer notification.
        importScripts: ['sw-notify.js'],
      },
    }),
  ],
  server: { host: true },
  test: {
    environment: 'node',
    include: ['src/**/*.test.ts'],
  },
})
