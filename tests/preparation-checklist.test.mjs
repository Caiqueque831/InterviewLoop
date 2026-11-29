import assert from 'node:assert/strict'
import test from 'node:test'
import { act, createElement } from 'react'
import { create } from 'react-test-renderer'
import { emptyData } from '../src/model.ts'
import { loadChartViews } from './load-ui.mjs'

const { PrepareWorkspace, LanguageContext } = await loadChartViews()
globalThis.IS_REACT_ACT_ENVIRONMENT = true
const button = (root, name) => root.find(node => node.type === 'button' && node.children.includes(name))
const click = control => act(async () => { await control.props.onClick() })
const change = (control, target) => act(() => control.props.onChange({ target }))

async function mount(t, aiAvailable = false) {
  const card = { id: 'prep', section: 'jd', question: 'Why this company?', versions: [], sourceIds: [], favorite: false }
  const legacy = { id: 'old', text: 'Read the annual report', priority: 'low', done: true }
  const interview = { id: 'company', company: 'Foods', role: 'Ops', date: '', jd: 'Track product availability and prioritize stock replenishment.', round: '', status: 'preparing',
    prep: [card], checklist: [legacy], review: [], sourceIds: [] }
  const other = { ...interview, id: 'other', checklist: [{ ...legacy, text: 'Check another employer' }] }
  let data = { ...emptyData(), settings: { reportLanguage: 'en' }, interviews: [interview, other] }
  let tree, failNext = false, pageKey = 0
  async function save(transform) {
    if (failNext) { failNext = false; return false }
    data = transform(data)
    tree.update(element())
    return true
  }
  function element() {
    return createElement(LanguageContext.Provider, { value: 'en' }, createElement(PrepareWorkspace,
      { key: pageKey, data, save, aiAvailable, interview: data.interviews[0] }))
  }
  await act(() => { tree = create(element()) })
  t.after(() => act(() => tree.unmount()))
  return { get root() { return tree.root }, tasks: () => data.interviews[0].checklist, otherTasks: () => data.interviews[1].checklist,
    failNextSave: () => { failNext = true }, reopen: () => act(() => { pageKey++; tree.update(element()) }),
    view: () => tree.root.findByProps({ id: 'preparation-checklist' }) }
}

test('an existing practice question can be added once, with progress shared between its card and checklist', async t => {
  const { root, view, tasks } = await mount(t)
  assert.deepEqual(tasks().map(row => row.id), ['old'])
  const add = button(root, 'Add to checklist')
  await act(() => { add.props.onClick(); add.props.onClick() })
  assert.equal(tasks().length, 2)
  assert.equal(tasks()[1].prepItemId, 'prep')
  assert.match(tasks()[1].text, /Why this company\?/)
  const card = root.findByType('article')
  await change(card.findByProps({ type: 'checkbox' }), { checked: true })
  assert.equal(view().findByType('progress').props.value, 2)
  assert.equal(view().findByType('progress').props.max, 2)
  const first = view().findAllByType('li')[0]
  assert.equal(first.findByProps({ type: 'checkbox' }).props.checked, true)
  await change(first.findByProps({ type: 'checkbox' }), { checked: false })
  assert.equal(card.findByProps({ type: 'checkbox' }).props.checked, false)
})

test('bulk selection never changes completion, deletes only confirmed rows in this interview, and can retry a failed save', async t => {
  const room = await mount(t)
  const { view, tasks, otherTasks, failNextSave, reopen } = room
  await click(button(room.root, 'Add to checklist'))
  const win = new EventTarget()
  const previous = Object.getOwnPropertyDescriptor(globalThis, 'window')
  Object.defineProperty(globalThis, 'window', { configurable: true, value: win })
  t.after(() => previous ? Object.defineProperty(globalThis, 'window', previous) : delete globalThis.window)
  const replies = [false, true, true, true]
  const titles = []
  win.addEventListener('interviewloop:confirm', event => {
    event.preventDefault()
    titles.push(event.detail.title)
    assert.equal(event.detail.destructive, true)
    event.detail.resolve(replies.shift())
  })
  const controls = () => view().findAllByProps({ type: 'checkbox' })
  const deleteSelected = () => button(view(), 'Delete selected tasks')

  await click(button(view(), 'Bulk delete'))
  assert.equal(deleteSelected().props.disabled, true)
  await change(controls()[0], { checked: true })
  assert.equal(view().findByProps({ role: 'status' }).children[0], '2 selected')
  assert.deepEqual(tasks().map(row => row.done), [true, false])
  await click(button(view(), 'Cancel'))
  assert.equal(view().findByType('progress').props.value, 1)
  await click(button(view(), 'Bulk delete'))
  assert.equal(deleteSelected().props.disabled, true)
  await change(view().findByProps({ 'aria-label': 'Select task: Answer aloud without notes: Why this company?' }), { checked: true })
  await click(deleteSelected())
  assert.equal(tasks().length, 2)
  failNextSave()
  await click(deleteSelected())
  assert.equal(view().findByProps({ role: 'alert' }).children[0], 'Deletion could not be saved. Please try again.')
  assert.equal(tasks().length, 2)
  await click(deleteSelected())
  assert.deepEqual(tasks().map(row => [row.id, row.done]), [['old', true]])
  await reopen()
  assert.ok(button(room.root, 'Add to checklist'))
  assert.deepEqual(tasks().map(row => row.id), ['old'])
  assert.equal(view().findByType('progress').props.max, 1)
  await click(button(room.root, 'Add to checklist'))
  await click(button(view(), 'Bulk delete'))
  await change(controls()[0], { checked: true })
  await click(deleteSelected())
  assert.deepEqual(tasks(), [])
  assert.equal(titles.at(-1), 'Delete 2 selected preparation tasks?')
  assert.equal(otherTasks()[0].id, 'old')
  assert.equal(otherTasks()[0].done, true)
  assert.equal(view().findAllByType('progress').length, 0)
  assert.ok(button(room.root, 'Add to checklist'))
})

test('standalone historic and new tasks can be cancelled, created, reprioritized and deleted', async t => {
  const { view, tasks } = await mount(t)
  await click(button(view(), 'Add task'))
  const edit = () => view().findByType('form')
  const submit = () => act(() => edit().props.onSubmit({ preventDefault() {} }))
  await change(edit().findByType('textarea'), { value: 'Practice closing questions' })
  await click(button(edit(), 'Cancel'))
  assert.equal(tasks().length, 1)
  await click(button(view(), 'Add task'))
  await change(edit().findByType('textarea'), { value: 'Practice closing questions' })
  await change(edit().findByType('select'), { value: 'high' })
  await submit()
  assert.equal(tasks()[1].priority, 'high')
  const first = () => view().findAllByType('li')[0]
  await click(button(first(), 'Edit'))
  await change(edit().findByType('textarea'), { value: 'Ask about team goals' })
  await change(edit().findByType('select'), { value: 'medium' })
  await submit()
  assert.equal(tasks()[1].text, 'Ask about team goals')
  assert.equal(tasks()[1].priority, 'medium')
  const win = new EventTarget()
  const previous = Object.getOwnPropertyDescriptor(globalThis, 'window')
  Object.defineProperty(globalThis, 'window', { configurable: true, value: win })
  t.after(() => previous ? Object.defineProperty(globalThis, 'window', previous) : delete globalThis.window)
  const choices = [false, true]
  win.addEventListener('interviewloop:confirm', event => {
    event.preventDefault()
    assert.equal(event.detail.description, 'Ask about team goals')
    event.detail.resolve(choices.shift())
  })
  await click(button(first(), 'Delete'))
  assert.equal(tasks().length, 2)
  await click(button(first(), 'Delete'))
  assert.deepEqual(tasks().map(task => task.id), ['old'])
})

test('saving AI scripts attaches supplied actions and turns a compact follow-up into a concrete rehearsal task', async t => {
  const { root, tasks } = await mount(t, true)
  const previous = Object.getOwnPropertyDescriptor(globalThis, 'localStorage')
  Object.defineProperty(globalThis, 'localStorage', { configurable: true,
    value: { getItem: key => key.includes('permission') ? 'allowed' : null } })
  t.after(() => previous ? Object.defineProperty(globalThis, 'localStorage', previous) : delete globalThis.localStorage)
  const content = { question: 'How would you measure the impact?', script: 'I would compare the measured outcomes.',
    focus: 'Choice of baseline', sourceIds: [], evidence: [], outline: [], missing: [], checklist: [],
    followUps: [{ question: 'Which baseline would you use?', answer: 'I would compare to last month.' }] }
  const requested = Promise.withResolvers()
  t.mock.method(globalThis, 'fetch', async () => {
    requested.resolve()
    return Response.json({ output: { items: [content,
    { ...content, question: 'Which products would you prioritize?', checklist: [{ text: 'Rank your three products.', priority: 'high' }] }] } })
  })
  await act(async () => {
    button(root, 'Regenerate scripts').props.onClick()
    // The request computes its Web Crypto cache key before invoking fetch.
    await requested.promise
  })
  assert.equal(tasks().length, 1)
  await click(button(root, 'Add to question bank'))
  assert.equal(tasks().length, 2)
  await click(root.findByProps({ 'aria-label': 'Next question' }))
  await click(button(root, 'Add to question bank'))
  assert.equal(tasks().length, 3)
  assert.deepEqual(tasks().slice(1).map(task => [task.text, task.priority, task.done, Boolean(task.prepItemId)]),
    [['Rehearse the follow-up aloud: Which baseline would you use?', 'medium', false, true],
     ['Rank your three products.', 'high', false, true]])
  assert.notEqual(tasks()[1].prepItemId, tasks()[2].prepItemId)
})
