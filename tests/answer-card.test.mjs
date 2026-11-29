import assert from 'node:assert/strict'
import test from 'node:test'
import { act, createElement } from 'react'
import { create } from 'react-test-renderer'
import { runnerImport } from 'vite'
import { viteOptions } from './load-ui.mjs'

const { module: { AnswerCard } } = await runnerImport('./src/answer-card.tsx', viteOptions)
globalThis.IS_REACT_ACT_ENVIRONMENT = true
const content = { question: '我怎么做经营诊断？', focus: '解释指标。', script: '先拆渠道，再看商品。', outline: [], missing: [], followUps: [] }
const initial = { id: 'p1', section: 'cases', question: content.question, sourceIds: [], favorite: false,
  versions: [{ id: 'v1', language: 'zh', content, text: content.script, origin: 'generated', updatedAt: '2026-01-01' }],
  evidence: [{ sourceId: 'jd', quote: '复盘渠道，' }, { sourceId: 'jd', quote: '跟踪销量。' }, { sourceId: 's1', quote: '拆解周销量。' },
    { sourceId: 's1', quote: '拆解周销量。' }, { sourceId: 's1', quote: '增长了三倍。' }] }
const originals = new Map([['jd', '复盘渠道，跟踪销量。'], ['s1', '拆解周销量。']])
const button = (root, text) => root.find(n => n.type === 'button' && n.children.includes(text))
const click = node => act(() => node.props.onClick())

test('editing replaces the script in place, discards cancelled changes, and shares one group per evidence type', async t => {
  let item = structuredClone(initial), tree
  const render = () => createElement(AnswerCard, { item, historyLinks: new Map(), resumeIds: ['s1'], language: 'zh', originals,
    update: async apply => { item = apply(item); tree.update(render()); return true } })
  await act(() => { tree = create(render()) })
  t.after(() => act(() => tree.unmount()))
  const root = tree.root, script = () => root.findByProps({ className: 'card-script' })
  const evidence = root.findAllByType('blockquote').map(row => row.children.join(''))
  assert.deepEqual(evidence, ['复盘渠道，跟踪销量。','拆解周销量。'])
  await click(button(root, '编辑'))
  assert.equal(script().findAllByType('p').length, 0)
  const editScript = value => act(() => script().findByType('textarea').props.onChange({ target: { value } }))
  await editScript('从门店汇总开始。')
  await click(button(root, '取消'))
  assert.equal(script().findByType('p').children.join(''), content.script)
  await click(button(root, '编辑'))
  await editScript('从门店汇总开始。')
  await click(button(root, '保存'))
  assert.equal(item.versions.length, 2)
  assert.equal(item.versions.at(-1).text, '从门店汇总开始。')
  assert.equal(item.versions[0].text, content.script)
})

test('interviewer questions show just the question even when an older card carries an answer, focus and tasks', async t => {
  let tree
  await act(() => { tree = create(createElement(AnswerCard, { item: { ...initial, section: 'questions' },
    historyLinks: new Map(), resumeIds: [], language: 'zh', preview: true, update: async () => true, questionTasks: '旧版任务' })) })
  t.after(() => act(() => tree.unmount()))
  const text = JSON.stringify(tree.toJSON())
  assert.ok(text.includes(content.question))
  assert.ok(!text.includes(content.script) && !text.includes(content.focus) && !text.includes('旧版任务'))
  assert.ok(!text.includes('收藏') && !text.includes('原文证据'))
  await click(button(tree.root, '编辑'))
  assert.equal(tree.root.findAllByType('textarea').length, 1)
})

test('the reader formats the selected script but copying and editing use its exact original text', async t => {
  const script = '  ## 做法\r\n\r\n- 核对 **分母**\r\n- 留存记录  \n'
  const item = { ...initial, versions: [{ ...initial.versions[0], text: script, content: { ...content, script } }] }
  const copied = []
  const clipboard = Object.getOwnPropertyDescriptor(navigator, 'clipboard')
  Object.defineProperty(navigator, 'clipboard', { configurable: true, value: { writeText: value => copied.push(value) } })
  t.after(() => clipboard ? Object.defineProperty(navigator, 'clipboard', clipboard) : delete navigator.clipboard)
  let tree
  await act(() => { tree = create(createElement(AnswerCard, { item, language: 'zh', historyLinks: new Map(),
    resumeIds: [], update: async () => true })) })
  t.after(() => act(() => tree.unmount()))
  const root = tree.root
  const reader = root.findByProps({ className: 'card-script' })
  assert.equal(reader.findByType('strong').children.join(''), '分母')
  assert.equal(reader.findAllByType('li').length, 2)
  await click(button(root, '复制逐字稿'))
  assert.deepEqual(copied, [script])
  await click(button(root, '编辑'))
  assert.equal(reader.findByType('textarea').props.value, script)
})
