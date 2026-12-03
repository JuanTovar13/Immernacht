import react from '@vitejs/plugin-react'
import { defineConfig, type Plugin } from 'vite'
import tailwindcss from '@tailwindcss/vite'
import { readFileSync } from 'node:fs'

/** Identificador de esta versión: la app lo compara con /version.json para saber si hay una nueva. */
const VERSION = Date.now().toString(36)

/** Publica /version.json con la versión y sus novedades (novedades.json). */
function archivoVersion(): Plugin {
  return {
    name: 'immernacht-version',
    apply: 'build',
    generateBundle() {
      const novedades = JSON.parse(readFileSync(new URL('./novedades.json', import.meta.url), 'utf8')) as string[]
      this.emitFile({ type: 'asset', fileName: 'version.json', source: JSON.stringify({ version: VERSION, novedades }) })
    },
  }
}

// https://vite.dev/config/
export default defineConfig({
  plugins: [react(), tailwindcss(), archivoVersion()],
  define: { __VERSION__: JSON.stringify(VERSION) },
})
