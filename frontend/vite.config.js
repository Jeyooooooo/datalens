import tailwindcss from '@tailwindcss/vite'
import react from '@vitejs/plugin-react'
import { defineConfig } from 'vite'

// https://vite.dev/config/
export default defineConfig({
  plugins: [react(), tailwindcss()],
  build: {
    // The Analysis page chunk (~500 kB, mostly the Recharts library) is
    // lazy-loaded, so it doesn't slow down the landing page.
    chunkSizeWarningLimit: 600,
  },
})
