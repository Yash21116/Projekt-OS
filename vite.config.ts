import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'
import path from 'path'

export default defineConfig({
  plugins: [react()],
  root: 'packages/renderer',
  base: './',
  build: {
    outDir: '../../dist/renderer',
    emptyOutDir: true,
  },
  resolve: {
    alias: {
      '@': path.resolve(__dirname, './packages/renderer/src'),
    },
  },
  server: {
    port: Number(process.env.PORT) || 5173,
    host: true,
    strictPort: false,
  },
})
