import react from '@vitejs/plugin-react'
import { defineConfig } from 'vite'

export default defineConfig({
  plugins: [react()],
  // PORT lets a preview host pick its reserved port; 5184 is the default.
  server: { port: Number(process.env.PORT) || 5184, strictPort: true },
  preview: { port: 4173, strictPort: true },
  build: { sourcemap: true },
})
