import { defineConfig } from 'vite'
import react, { reactCompilerPreset } from '@vitejs/plugin-react'
import babel from '@rolldown/plugin-babel'

// Without VITE_API_URL the app falls back to http://localhost:3002, which a
// deployed site can't reach. Render sets RENDER=true, so fail the build there.
if (process.env.RENDER && !process.env.VITE_API_URL) {
  throw new Error('Set VITE_API_URL to the public URL of the API before building on Render')
}

// https://vite.dev/config/
export default defineConfig({
  plugins: [
    react(),
    babel({ presets: [reactCompilerPreset()] })
  ],
})
