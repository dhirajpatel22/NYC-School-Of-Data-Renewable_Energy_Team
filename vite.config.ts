import { copyFileSync } from 'node:fs'
import { resolve } from 'node:path'
import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'
import tailwindcss from '@tailwindcss/vite'

const repositoryBase = '/NYC-School-Of-Data-Renewable_Energy_Team/'

export default defineConfig(({ command }) => ({
  base: command === 'build' ? repositoryBase : '/',
  plugins: [
    react(),
    tailwindcss(),
    {
      name: 'github-pages-spa-fallback',
      apply: 'build',
      writeBundle({ dir }) {
        const outputDirectory = resolve(dir ?? 'dist')
        copyFileSync(
          resolve(outputDirectory, 'index.html'),
          resolve(outputDirectory, '404.html'),
        )
      },
    },
  ],
}))
