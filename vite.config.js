import path from 'node:path'
import tailwindcss from '@tailwindcss/vite'
import react from '@vitejs/plugin-react'
import { defineConfig } from 'vite'

// https://vite.dev/config/
export default defineConfig({
  plugins: [react(), tailwindcss()],
  resolve: {
    alias: { '@': path.resolve(import.meta.dirname, './src') },
  },
  server: {
    proxy: {
      // Same-origin `/api` → Express backend on :3000 (no CORS, works in
      // Codespaces regardless of the forwarded *.app.github.dev host).
      '/api': 'http://localhost:3000',
      // Socket.IO chat (websocket upgrade + polling fallback).
      '/socket.io': { target: 'http://localhost:3000', ws: true },
    },
  },
})
