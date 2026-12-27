import react from '@vitejs/plugin-react'
import { defineConfig } from 'vite'

// base relativo: funciona em GitHub Pages (subpasta) e localmente
export default defineConfig({
  base: './',
  plugins: [react()],
  server: {
    port: 5173,
  },
  build: {
    rollupOptions: {
      output: {
        // Separa as bibliotecas grandes em chunks próprios (cache melhor e bundle inicial menor).
        manualChunks(id) {
          if (!id.includes('node_modules')) return undefined
          if (id.includes('@mantine')) return 'mantine'
          if (id.includes('lucide-react')) return 'icons'
          if (id.includes('/react/') || id.includes('/react-dom/') || id.includes('/scheduler/')) {
            return 'react'
          }
          return undefined
        },
      },
    },
  },
})
