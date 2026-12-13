import { readFileSync } from 'node:fs'
import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'

// Wersja w zgloszeniach bledow: numer z package.json i data zbudowania (w dev: startu serwera)
const { version } = JSON.parse(readFileSync(new URL('./package.json', import.meta.url)))
const appVersion = `${version} (${new Date().toISOString().slice(0, 16).replace('T', ' ')} UTC)`

export default defineConfig({
  plugins: [react()],
  define: { __APP_VERSION__: JSON.stringify(appVersion) },
  server: {
    host: '0.0.0.0',
    port: 5173,
    proxy: {
      '/api': {
        target: 'http://backend:8080',
        changeOrigin: true,
      },
      // Nagrania serwuje kontener media (nginx) - jak w prod
      '/media': {
        target: 'http://media:80',
        changeOrigin: true,
      },
    },
  },
})
