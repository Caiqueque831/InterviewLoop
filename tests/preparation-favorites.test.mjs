import assert from 'node:assert/strict'
import test from 'node:test'
import { act, createElement } from 'react'
import { create } from 'react-test-renderer'
import { emptyData } from '../src/model.ts'
import { loadChartViews } from './load-ui.mjs'

const { LanguageContext, PreparationFavorites, PrepareWorkspace } = await loadChartViews()
globalThis.IS_REACT_ACT_ENVIRONMENT = true

const record = (id, prep) => ({ id, company: id, role: 'Analyst', round: '二面', jd: '', status: 'preparing',
  prep, review: [], checklist: [] })
const item = (id, section, favorite) => ({ id, section, question: 'Why this role?', sourceIds: [], versions: [], favorite })

test('favorites from existing interviews show saved answers and open their original category', async t => {
  const win = new EventTarget()
  win.location = { hash: '#favorites' }
  for (const [key, value] of Object.entries({ window: win, location: win.location })) {
    const descriptor = Object.getOwnPropertyDescriptor(globalThis, key)
    Object.defineProperty(globalThis, key, { configurable: true, value })
    t.after(() => descriptor ? Object.defineProperty(globalThis, key, descriptor) : delete globalThis[key])
  }
  const original = { id: 'v1', origin: 'edited', language: 'zh', text: '我从一线实习开始。' }
  const translated = { id: 't1', origin: 'translated', language: 'en', text: 'I started with a field internship.', sourceVersionId: 'v1' }
  const first = { ...item('same', 'motivation', true), versions: [original, translated] }
  const second = { ...item('same', 'cases', true), versions: [original] }
  const other = item('off', 'jd', false)
  let data = { ...emptyData(), interviews: [
    { ...record('A', [first, other]), snapshot: { items: [first] } }, record('B', [second]),
  ] }
  let tree
  async function save(update) { data = update(data); tree.update(list()); return true }
  const list = () => createElement(LanguageContext.Provider, { value: 'en' }, createElement(PreparationFavorites, {
    interviews: data.interviews, language: 'en', save,
  }))
  await act(() => { tree = create(list()) })
  t.after(() => act(() => tree.unmount()))
  const rows = () => tree.root.findAllByType('li')
  assert.equal(rows().length, 2)
  assert.match(rows()[0].findByProps({ className: 'meta' }).children.join(''), /Round 2/)
  assert.ok(rows()[0].findAllByType('p').some(row => row.children.includes(translated.text)))
  assert.ok(rows()[1].findAllByType('p').some(row => row.children.includes(original.text)))
  assert.equal(rows()[1].findByType('a').props.href, '/interviews/B/prepare#prep-same')
  const beforeSnapshot = data.interviews[0].snapshot
  await act(() => rows()[0].findByType('button').props.onClick())
  assert.equal(rows().length, 1)
  assert.equal(data.interviews[0].prep[0].favorite, false)
  assert.equal(data.interviews[0].prep[0].versions, first.versions)
  assert.equal(data.interviews[0].snapshot, beforeSnapshot)
  assert.equal(data.interviews[1].prep[0], second)

  win.location.hash = '#prep-same'
  await act(() => tree.update(createElement(LanguageContext.Provider, { value: 'en' }, createElement(PrepareWorkspace, {
    data, interview: data.interviews[1], save, aiAvailable: false,
  }))))
  const source = tree.root.findByProps({ id: 'prep-same' })
  assert.equal(source.type, 'article')
  assert.equal(source.findAllByType('a').find(link => link.props.href === '/prepare#favorites')?.children.join(''), 'View favorites')
  assert.ok(tree.root.findAllByType('h2').some(heading => heading.children.includes('Case Deep Dive')))
})
