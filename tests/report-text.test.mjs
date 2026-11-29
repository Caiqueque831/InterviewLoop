import assert from 'node:assert/strict'
import test from 'node:test'
import { createElement } from 'react'
import { renderToStaticMarkup } from 'react-dom/server'
import { runnerImport } from 'vite'
import { viteOptions } from './load-ui.mjs'

const { module: { ReportText } } = await runnerImport('./src/report-text.tsx', viteOptions)
const render = (text, language) => renderToStaticMarkup(createElement(ReportText, { text, language }))

test('displays only the structure supplied in the report, including soft breaks and nested lists', () => {
  const html = render('## Research\r\n\r\nAsked once.\r\nAsked again.\n\n3. **Design**\n   - *Interview*\n   - __Observe__\n4. Summarise', 'en')
  assert.match(html, /lang="en"/u)
  assert.match(html, /<h5[^>]*>Research<\/h5>/u)
  assert.match(html, /<p>Asked once\.\nAsked again\.<\/p>/u)
  assert.match(html, /<ol start="3"><li><p><strong>Design<\/strong><\/p><ul><li><p><em>Interview<\/em>/u)
  assert.match(html, /<strong>Observe<\/strong>/u)
  assert.equal(render('我首先看了记录，随后访谈了门店。', 'zh'), '<div class="report-text" lang="zh"><p>我首先看了记录，随后访谈了门店。</p></div>')
})

test('renders HTML, incomplete formatting, identifiers and fenced passages as inert text', () => {
  const html = render('<script>alert(1)</script>\n<img src=x onerror=alert(1)>\n\nroad_map_id 和 **未闭合\n\n~~~\n# 标题\n- 证据\n~~~')
  assert.ok(html.includes('&lt;script&gt;alert(1)&lt;/script&gt;'))
  assert.ok(html.includes('&lt;img src=x onerror=alert(1)&gt;'))
  assert.ok(html.includes('road_map_id 和 **未闭合'))
  assert.ok(html.includes('~~~\n# 标题\n- 证据\n~~~'))
  assert.doesNotMatch(html, /<(script|img|ul|h[1-6])\b/iu)
})
