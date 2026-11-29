import { runnerImport } from 'vite'

// The Node renderer exercises component markup and events. Vite's production build validates CSS.
export const viteOptions = {
  configFile: false,
  plugins: [{
    name: 'test-stylesheet', enforce: 'pre',
    resolveId(id) { if (id.endsWith('.css')) return '\0test-stylesheet' },
    load(id) { if (id === '\0test-stylesheet') return 'export {}' },
  }],
}

export async function loadChartViews() {
  const { module } = await runnerImport('./tests/chart-views.ts', viteOptions)
  return module
}
