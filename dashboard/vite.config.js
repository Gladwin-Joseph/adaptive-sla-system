import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'
import tailwindcss from '@tailwindcss/vite'

export default defineConfig({
  plugins: [react(), tailwindcss()],
  server: {
    port: 3000,
    open: true,
    proxy: {
      '/svc/order': { target: 'http://localhost:8081', changeOrigin: true, rewrite: (path) => path.replace(/^\/svc\/order/, '') },
      '/svc/payment': { target: 'http://localhost:8082', changeOrigin: true, rewrite: (path) => path.replace(/^\/svc\/payment/, '') },
      '/svc/inventory': { target: 'http://localhost:8083', changeOrigin: true, rewrite: (path) => path.replace(/^\/svc\/inventory/, '') },
      '/svc/shipping': { target: 'http://localhost:8084', changeOrigin: true, rewrite: (path) => path.replace(/^\/svc\/shipping/, '') },
      '/svc/notification': { target: 'http://localhost:8085', changeOrigin: true, rewrite: (path) => path.replace(/^\/svc\/notification/, '') },
      '/ai': { target: 'http://localhost:8086', changeOrigin: true, rewrite: (path) => path.replace(/^\/ai/, '') },
    }
  }
})