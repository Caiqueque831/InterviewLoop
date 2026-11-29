import { readdirSync, readFileSync } from 'node:fs'
import { defineConfig, loadEnv } from 'vite'
import { aiMiddleware } from './server/vite-ai.mjs'

export default defineConfig(({ mode }) => {
  const env = { ...loadEnv(mode, process.cwd(), 'INTERVIEWLOOP_AI_'), ...process.env }
  const install = server => {
    server.middlewares.use(aiMiddleware(env))
  }
  return {
    plugins: [
      { name: 'interviewloop-ai', configureServer: install, configurePreviewServer: install },
      { name: 'pdf-local-assets', apply: 'build', generateBundle() {
        for (const [source, target] of [['cmaps','pdf-cmaps'], ['standard_fonts','pdf-fonts'], ['wasm','pdf-wasm'], ['iccs','pdf-icc']]) {
          const folder = new URL('./node_modules/pdfjs-dist/' + source + '/', import.meta.url)
          for (const name of readdirSync(folder)) {
            if (name.startsWith('quickjs') || name.startsWith('LICENSE_QUICKJS')) continue
            this.emitFile({type:'asset', fileName:target + '/' + name, source:readFileSync(new URL(name, folder))})
          }
        }
      } },
    ],
  }
})
