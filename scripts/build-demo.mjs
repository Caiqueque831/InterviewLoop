import { build } from 'vite'
import { mkdir, readFile, writeFile } from 'node:fs/promises'
import { dirname, resolve } from 'node:path'
import { fileURLToPath } from 'node:url'

const root = fileURLToPath(new URL('..', import.meta.url))
const result = await build({
  configFile: false, root, publicDir: false, logLevel: 'error',
  define: { 'process.env.NODE_ENV': '"production"' },
  build: { write: false, lib: { entry: resolve(root, 'src/demo-entry.tsx'), name: 'InterviewLoopDemo', formats: ['iife'] },
    rollupOptions: { output: { inlineDynamicImports: true } } },
})
const outputs = (Array.isArray(result) ? result : [result]).flatMap(bundle => bundle.output)
const js = outputs.find(file=>file.type === 'chunk').code.replace(/<\/script/gi, '<\\/script')
let css = outputs.filter(file=>file.type === 'asset' && file.fileName.endsWith('.css')).map(file=>file.source).join('\n')
for (const weight of ['regular','bold']) {
  const url = '/fonts/studio-sans-' + weight + '.woff2'
  const bytes = await readFile(resolve(root, 'public' + url))
  css = css.replaceAll(url, 'data:font/woff2;base64,' + bytes.toString('base64'))
}
const license = await readFile(resolve(root,'public/fonts/OFL.txt'),'utf8')
const html = '<!doctype html><html lang="zh"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>InterviewLoop · 面试练习演示</title><style>' + css + '</style></head><body><div id="root"></div><script>' + js + '</script><!-- Font license\n' + license.replaceAll('--','—') + '\n--></body></html>'
const output = resolve(process.argv[2] || resolve(root,'dist-demo/InterviewLoop_Demo.html'))
await mkdir(dirname(output),{recursive:true})
await writeFile(output,html)
console.log(output)
