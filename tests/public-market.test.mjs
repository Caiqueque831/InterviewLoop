import assert from 'node:assert/strict'
import test from 'node:test'
import { createAiHandler } from '../server/ai.mjs'
import { marketTopic } from '../server/public-market.mjs'

const privateData = '顾问公司的保密复盘 PRIVATE123'
const input = { format: 'spoken-review-v2', role: privateData, jd: privateData, experiences: [privateData],
  question: '东南亚的线上零售有哪些畅销品类？', answer: privateData }
const asChat = row => Response.json({ choices: [{ message: { content: JSON.stringify(row) } }] })
async function optimize(overrides = {}, provider = 'openai') {
  const handler = createAiHandler({ INTERVIEWLOOP_AI_PROVIDER: provider, INTERVIEWLOOP_AI_MODEL: 'unit-test',
    INTERVIEWLOOP_AI_KEY: 'test-placeholder' })
  const response = await handler(new Request('http://localhost/api/ai/review/optimize', {
    method: 'POST', headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ reportLanguage: 'zh', input: { ...input, ...overrides } }),
  }))
  return { status: response.status, body: await response.json() }
}
const grounded = '服饰配件和美妆个护在东南亚的视频电商里表现突出。2025年两类商品分别占成交额的27%和21%。视频里可以直观看到裤子的上身效果和口红的颜色，用户更容易判断合不合适。'

test('category questions are distinct from autobiographical and research-method questions', () => {
  assert.equal(marketTopic(input.question).subject, 'product categories and local consumer demand')
  assert.equal(marketTopic('What products are popular in Indonesia?').geography[0], 'Indonesia')
  assert.equal(marketTopic('你在菲律宾的零售实习负责哪些品类？'), undefined)
  assert.equal(marketTopic('你是如何判断东南亚哪些商品适合当地需求的？'), undefined)
  assert.equal(marketTopic('Which products did you manage in Vietnam?'), undefined)
  assert.equal(marketTopic('How would you assess consumer demand for Shopee products?'), undefined)
  assert.equal(marketTopic('你怎么把总体需求预测拆到各个片区？'), undefined)
})

test('Groq uses dated public material without an external search and returns links outside the script', async t => {
  t.mock.method(globalThis, 'fetch', async (url, options) => {
    assert.equal(new URL(url).hostname, 'api.groq.com')
    const sent = JSON.parse(options.body).messages.at(-1).content
    assert.doesNotMatch(sent, /PRIVATE123/)
    assert.match(sent, /27%/)
    assert.match(sent, /Q3 2026/)
    return asChat({ optimized: grounded, sourceRefs: [0] })
  })
  const result = await optimize({}, 'groq')
  assert.equal(result.status, 200)
  assert.equal(result.body.output.optimized, grounded)
  assert.match(result.body.output.publicSources[0].url, /^https:\/\/www.temasek.com.sg\//)
  assert.doesNotMatch(result.body.output.optimized, /https:/)
})

test('live search uses a public vocabulary, validates cited evidence and keeps private inputs out of the search', async t => {
  const title = 'Vietnam Q3 2026'
  const url = 'https://metric.vn/verified-report'
  const finding = 'In Q3 2026 Vietnamese home appliance sales across four tracked platforms grew 51.4% year on year.'
  let searches = 0
  t.mock.method(globalThis, 'fetch', async (endpoint, options) => {
    const body = JSON.parse(options.body)
    if (new URL(endpoint).pathname.endsWith('/responses')) {
      searches++
      assert.match(body.input, /Vietnam/)
      assert.doesNotMatch(options.body, /PRIVATE123|公司|想知道|面试/)
      assert.deepEqual(body.tools[0].type, 'web_search')
      assert.equal(body.store, false)
      return Response.json({ output: [{ type: 'web_search_call', status: 'completed' }, { type: 'message', content: [
        { type: 'output_text', text: finding + ' [Source]', annotations: [
          { type: 'url_citation', title: 'Invalid', url: 'https://metric.vn.evil.test/unsupported', start_index: finding.length },
          { type: 'url_citation', title, url, start_index: finding.length + 1 },
        ] },
      ] }] })
    }
    const input = JSON.parse(body.messages.at(-1).content)
    assert.ok(input.publicFacts.some(({fact}) => fact === finding))
    return asChat({ optimized: '越南家电品类增长很快。2026年第三季度，四个平台的家电销售额同比增长51.4%。小家电也容易通过视频演示，买家能直观看到使用效果。', sourceRefs: [0] })
  })
  const result = await optimize({ question: '我想知道越南哪些品类畅销？' + privateData })
  assert.equal(result.status, 200)
  assert.equal(searches, 1)
  assert.deepEqual(result.body.output.publicSources, [{ title, url }])
})

test('unavailable search falls back to dated evidence and repairs an invented number or résumé detour', async t => {
  let completions = 0
  t.mock.method(globalThis, 'fetch', async (url, options) => {
    if (new URL(url).pathname.endsWith('/responses')) return new Response('', { status: 400 })
    completions++
    if (completions === 1) return asChat({ optimized: '我参与过书展，纪念品预订率达到72%。下一步我会验证需求。', sourceRefs: [0] })
    assert.match(JSON.parse(options.body).messages[0].content, /Correct the previous attempt/)
    return asChat({ optimized: grounded, sourceRefs: [0] })
  })
  assert.equal((await optimize()).status, 200)
  assert.equal(completions, 2)
})

test('unknown market does not inherit regional numbers or unverifiable rankings', async t => {
  t.mock.method(globalThis, 'fetch', async (url, options) => {
    const modelInput = JSON.parse(JSON.parse(options.body).messages.at(-1).content)
    assert.deepEqual(modelInput.publicFacts, [])
    return asChat({ optimized: '泰国家电在全网排名第一，销售占比70%。', sourceRefs: [] })
  })
  assert.equal((await optimize({ question: '泰国哪些类目做得好？' }, 'groq')).status, 502)
})

test('percentage measured only in video commerce cannot be presented as all of Southeast Asian retail', async t => {
  t.mock.method(globalThis, 'fetch', async () => asChat({
    optimized: '东南亚所有零售渠道里，服饰配件占27%，美妆个护占21%。', sourceRefs: [0],
  }))
  const result = await optimize({}, 'groq')
  assert.equal(result.status, 502)
})

test('a plan to examine an unspecified category cannot pass by citing a valid report', async t => {
  t.mock.method(globalThis, 'fetch', async () => asChat({
    optimized: '我会把市场数据分地区拆开研究。这样比较容易判别哪种商品适合当地需求。', sourceRefs: [0],
  }))
  assert.equal((await optimize({}, 'groq')).status, 502)
})

test('a narrower category request never gets unrelated fashion evidence as an answer', async t => {
  t.mock.method(globalThis, 'fetch', async (_url, options) => {
    const selected = JSON.parse(JSON.parse(options.body).messages.at(-1).content)
    assert.deepEqual(selected.publicFacts, [])
    return asChat({ optimized: '在菲律宾，我更看好适合长时间储存的主食，比如干面，方便家庭按需分次取用和补货。', sourceRefs: [] })
  })
  const result = await optimize({ question:'菲律宾食品类目里，哪些商品适合当地需求？' }, 'groq')
  assert.equal(result.status, 200)
  assert.equal(result.body.output.publicSources, undefined)
})
