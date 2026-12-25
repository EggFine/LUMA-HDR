import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'
import { optics } from './tools/shaders.ts'
export default defineConfig({
  // Keep entry chunks, dynamic imports, fonts and media under the project URL.
  base: './',
  plugins: [react(), optics()],
  server: { port: 5173 },
  build: { target: 'es2022' },
})
