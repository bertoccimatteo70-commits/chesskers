import react from '@vitejs/plugin-react'
import { defineConfig } from 'vite'

export default defineConfig(({ mode }) => ({
  plugins: [react()],
  // PORT lets a preview host pick its reserved port; 5184 is the default.
  server: { port: Number(process.env.PORT) || 5184, strictPort: true },
  preview: { port: 4173, strictPort: true },
  // Source maps are useful in the debug build, but they are dead weight (and
  // source disclosure) inside the APK.
  build: { sourcemap: mode !== 'production' },
}))
