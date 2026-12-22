/// <reference types="vitest/config" />
import { fileURLToPath } from 'node:url'
import react from '@vitejs/plugin-react'
import { defineConfig } from 'vite'

const pagina = (caminho: string) => fileURLToPath(new URL(caminho, import.meta.url))

export default defineConfig({
  plugins: [react()],
  // caminhos relativos: funciona na raiz (richard-rvo.github.io) ou numa pasta (…/portfolio/); rotas ficam no #
  base: './',
  // duas páginas: a apresentação (raiz) e a demo (demo/)
  build: { rollupOptions: { input: { inicio: pagina('index.html'), demo: pagina('demo/index.html') } } },
  // Porta fixa: os dados ficam no localStorage da origem; trocar de porta pareceria perda de dados.
  server: { port: 5173, strictPort: true },
  preview: { port: 4173, strictPort: true },
  test: {
    environment: 'jsdom',
    include: ['src/**/*.test.ts'],
    testTimeout: 10000,
  },
})
