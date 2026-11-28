import { defineConfig, loadEnv } from 'vite'
import react from '@vitejs/plugin-react'
import tailwind from '@tailwindcss/vite'

export default defineConfig(({ mode }) => {
  const env = loadEnv(mode, process.cwd(), '')
  const proxy = { '/api': { target: env.BACKEND_PROXY_TARGET || 'http://localhost:8080', changeOrigin: false } }
  return { plugins: [react(), tailwind()], server: { proxy }, preview: { proxy } }
})
