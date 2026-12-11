/// <reference types="vitest/config" />
import react from '@vitejs/plugin-react'
import { defineConfig, loadEnv, type Plugin } from 'vite'
import { VitePWA } from 'vite-plugin-pwa'

/**
 * Link previews and search need the site's full address. It comes from VITE_SITE_URL (set it for a custom
 * domain), or on Vercel from the production domain it provides at build time. Without either (local builds)
 * the links stay relative.
 */
function siteUrl(env: Record<string, string>): string {
  const vercel = env.VERCEL_PROJECT_PRODUCTION_URL
  const raw = env.VITE_SITE_URL || (vercel ? `https://${vercel}` : '')
  return raw.trim().replace(/\/+$/, '')
}

/** Fills __SITE_URL__ in index.html and writes robots.txt (and, with a known address, sitemap.xml). */
function seo(site: string): Plugin {
  return {
    name: 'gym-log-seo',
    transformIndexHtml: (html) => html.replaceAll('__SITE_URL__', site),
    generateBundle() {
      this.emitFile({ type: 'asset', fileName: 'robots.txt', source: `User-agent: *\nAllow: /\n${site ? `\nSitemap: ${site}/sitemap.xml\n` : ''}` })
      if (site)
        this.emitFile({
          type: 'asset',
          fileName: 'sitemap.xml',
          source: `<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n  <url><loc>${site}/</loc><changefreq>weekly</changefreq></url>\n</urlset>\n`,
        })
    },
  }
}

export default defineConfig(({ mode }) => ({
  plugins: [
    react(),
    seo(siteUrl({ ...loadEnv(mode, process.cwd(), ''), ...process.env } as Record<string, string>)),
    VitePWA({
      registerType: 'autoUpdate',
      injectRegister: 'auto',
      pwaAssets: { image: 'public/icon.svg', preset: 'minimal-2023' },
      manifest: {
        name: 'Gym Log',
        short_name: 'Gym Log',
        description: 'Log sets in one tap, see which muscles you trained, track weight and protein, follow guided yoga and get a monthly recap.',
        categories: ['health', 'fitness', 'sports', 'lifestyle'],
        lang: 'en',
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
}))
