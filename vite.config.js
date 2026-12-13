import { defineConfig } from 'vite'
import vue from '@vitejs/plugin-vue'
import { VitePWA } from 'vite-plugin-pwa'

export default defineConfig({
  plugins: [
    vue(),
    VitePWA({
      registerType: 'autoUpdate',
      injectRegister: false,
      workbox: {
        maximumFileSizeToCacheInBytes: 12 * 1024 * 1024,
        globPatterns: ['**/*.{html,js,css,svg,pmtiles}', 'rabat-180.png'],
        skipWaiting: true,
        clientsClaim: true,
      },
      manifest: {
        name: 'Rabat',
        short_name: 'Rabat',
        lang: 'fr',
        start_url: '/',
        display: 'standalone',
        theme_color: '#075653',
        background_color: '#f7f5eb',
        icons: [192, 512].map(size => ({
          src: '/rabat-' + size + '.png',
          sizes: size + 'x' + size,
          type: 'image/png',
          purpose: 'any maskable',
        })),
      },
    }),
  ],
  
  server: {
    open: true,
    proxy: { '/api/couch': { target: 'https://rabat.jcbuisson.dev', changeOrigin: true } },
  },

})
