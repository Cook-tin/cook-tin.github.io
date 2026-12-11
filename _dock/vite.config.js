import { defineConfig } from 'vite'
import tailwind from '@tailwindcss/vite'

export default defineConfig({
  plugins: [tailwind()],
  define: { 'process.env.NODE_ENV': JSON.stringify('production') },
  build: {
    outDir: '../assets',
    emptyOutDir: false,
    lib: { entry: 'dock.jsx', name: 'TinDock', formats: ['iife'], fileName: () => 'dock.js', cssFileName: 'dock' },
  },
})
