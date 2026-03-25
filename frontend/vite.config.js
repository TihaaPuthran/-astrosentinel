import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'
import { resolve } from 'path'
import { copyFileSync, mkdirSync, readdirSync, statSync } from 'fs'

// Plugin to copy static css/ and js/ asset folders into the build output
function copyStaticAssetsPlugin() {
  return {
    name: 'copy-static-assets',
    closeBundle() {
      const outDir = resolve(__dirname, 'dist')

      // Recursively copy a directory
      function copyDir(src, dest) {
        try {
          mkdirSync(dest, { recursive: true })
          for (const item of readdirSync(src)) {
            const srcPath = `${src}/${item}`
            const destPath = `${dest}/${item}`
            if (statSync(srcPath).isDirectory()) {
              copyDir(srcPath, destPath)
            } else {
              copyFileSync(srcPath, destPath)
            }
          }
        } catch (e) {
          console.error(`⚠️ Could not copy ${src}:`, e.message)
        }
      }

      // Copy css/ and js/ folders that dashboard.html references
      copyDir(resolve(__dirname, 'css'), `${outDir}/css`)
      console.log('✅ Copied css/')
      copyDir(resolve(__dirname, 'js'), `${outDir}/js`)
      console.log('✅ Copied js/')
    }
  }
}

export default defineConfig({
  plugins: [react(), copyStaticAssetsPlugin()],
  build: {
    outDir: 'dist',
    rollupOptions: {
      input: {
        main: resolve(__dirname, 'index.html'),
        dashboard: resolve(__dirname, 'dashboard.html'),
      },
      output: {
        manualChunks: {
          'three': ['three'],
          'react-vendor': ['react', 'react-dom'],
          'react-three': ['@react-three/fiber', '@react-three/drei'],
        }
      }
    }
  }
})

