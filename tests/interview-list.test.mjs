import assert from 'node:assert/strict'
import test from 'node:test'
import { act, createElement } from 'react'
import { create } from 'react-test-renderer'
import { runnerImport } from 'vite'
import { emptyData } from '../src/model.ts'
import { viteOptions } from './load-ui.mjs'

const { module: { InterviewList } } = await runnerImport('./src/interview-list.tsx', viteOptions)
const { module: { withoutInterviews } } = await runnerImport('./src/review-data.ts', viteOptions)
globalThis.IS_REACT_ACT_ENVIRONMENT = true

function interview(id) {
  return { id, role: id, company: '示例公司', round: '初面', date: '2026-06-01', status: 'preparing',
    sourceIds: [], review: [], prep: [], checklist: [] }
}
function note(id) {
  return { id, name: id + '.pdf', kind: 'pdf', originalBase64: 'ZmFrZQ==', text: '示例纪要' }
}
function turn(id, notesSourceId) {
  return { id, notesSourceId, question: '示例题', answer: '示例回答', confirmed: true, versions: [], evidence: [] }
}
const prep = (id, sourceIds, evidence = []) => ({ id, question: '准备题', section: 'jd', favorite: true, sourceIds, evidence, versions: [] })

test('bulk deletion collects exclusive transcript originals and cleans linked practice and historical references in one update', () => {
  const a = { ...interview('A'), reviewSourceIds: ['exclusive', 'shared', 'activeCv', 'experienceCv', 'studyCv', 'frozen', 'sameBatch'],
    review: [turn('qA', 'exclusive'), turn('qUnique', 'legacyExclusive'), turn('qDup', 'shared')] }
  const b = { ...interview('B'), reviewSourceIds: ['sameBatch', 'sharedLegacy'], review: [turn('qB', 'sameBatch')] }
  const c = { ...interview('C'), sourceIds: ['qA', 'shared'], review: [turn('qC', 'sharedLegacy'), turn('qDup', 'shared')],
    prep: [prep('p1', ['qA', 'shared'], [{ sourceId: 'qB', quote: '旧题' }, { sourceId: 'shared', quote: '保留' }])],
    snapshot: { createdAt: '2026-05-01', items: [prep('snap', ['qB'], [{ sourceId: 'frozen', quote: '仍然可查' }])] } }
  const list = ['exclusive', 'legacyExclusive', 'sameBatch', 'shared', 'sharedLegacy', 'activeCv', 'experienceCv', 'studyCv', 'frozen', 'freeCv']
  const initial = { ...emptyData(), interviews: [a,b,c], sources: list.map(note),
    profile: { targetInterviewId: 'A', target: { role: '独立保留的目标', jd: '' }, sourceId: 'activeCv',
      experiences: [{ id: 'story', evidence: { sourceId: 'experienceCv', quote: '引文' } }], studies: [{ id: 'study', portraitSourceId: 'studyCv' }] },
    actions: ['qA', 'qB', 'qC', 'qDup'].map(id => ({ id: 'act-' + id, reviewItemId: id })),
    questionGroups: [{ id: 'split', reviewItemIds: ['qA','qC'] }, { id: 'two', reviewItemIds: ['qC','qB','qDup'] }] }
  const result = withoutInterviews(initial, new Set(['A','B','already-gone']))
  assert.deepEqual(result.interviews.map(row => row.id), ['C'])
  assert.deepEqual(result.sources, initial.sources.slice(3))
  assert.deepEqual(result.actions.map(row => row.reviewItemId), ['qC','qDup'])
  assert.deepEqual(result.questionGroups, [{ id: 'two', reviewItemIds: ['qC','qDup'] }])
  assert.deepEqual(result.interviews[0].sourceIds, ['shared'])
  assert.deepEqual(result.interviews[0].prep, [prep('p1',['shared'],[{ sourceId: 'shared', quote: '保留' }])])
  assert.deepEqual(result.interviews[0].snapshot.items, [prep('snap',[],[{ sourceId: 'frozen', quote: '仍然可查' }])])
  assert.equal(result.profile.targetInterviewId, undefined)
  assert.deepEqual(result.profile.target, initial.profile.target)
  assert.equal(initial.sources.length, list.length)
  assert.strictEqual(result, withoutInterviews(result, new Set(['A','B'])))
})

for (const mode of ['prepare','review']) test(mode + ' list supports row navigation, cancel, partial selection, all and confirmed deletion', async t => {
  const win = new EventTarget()
  const previous = Object.getOwnPropertyDescriptor(globalThis, 'window')
  Object.defineProperty(globalThis, 'window', { configurable: true, value: win })
  t.after(() => previous ? Object.defineProperty(globalThis, 'window', previous) : delete globalThis.window)
  let allow = false, request, opened, saves = 0, tree
  win.addEventListener('interviewloop:confirm', event => { event.preventDefault(); request = event.detail; request.resolve(allow) })
  let data = { ...emptyData(), interviews: ['one','two','three'].map(interview) }
  const render = () => createElement(InterviewList, { mode, interviews: data.interviews, navigate: path => { opened = path }, save: async change => {
    saves++; data = change(data); tree.update(render()); return true
  } })
  await act(() => { tree = create(render()) })
  t.after(() => act(() => tree.unmount()))
  const root = tree.root
  const byLabel = label => root.find(node => node.type === 'button' && node.children.includes(label))
  const click = node => act(async () => { await node.props.onClick() })
  await click(root.findAllByType('article')[0].find(node => node.type === 'button' && node.children.includes(mode === 'review' ? '复盘' : '准备')))
  assert.equal(opened, '/interviews/three/' + mode)
  const deleteLast = () => root.findAllByType('article')[0].find(node => node.type === 'button' && node.children.includes('删除'))
  await click(deleteLast())
  assert.equal(saves, 0)
  assert.match(request.description, /three.*\n\n.*准备清单.*复盘问答.*专属纪要文件/)
  allow = true
  await click(deleteLast())
  assert.equal(saves, 1)
  assert.deepEqual(data.interviews.map(row => row.id), ['one','two'])
  await click(byLabel('多选'))
  const batch = () => byLabel('删除所选面试')
  const boxes = () => root.findAllByType('input')
  assert.equal(batch().props.disabled, true)
  await act(() => boxes()[1].props.onChange({ currentTarget: { checked: true } }))
  assert.deepEqual(boxes().map(row => row.props.checked), [false,true,false])
  await click(byLabel('取消多选'))
  assert.equal(boxes().length, 0)
  await click(byLabel('多选'))
  await act(() => boxes()[0].props.onChange())
  assert.deepEqual(boxes().map(row => row.props.checked), [true,true,true])
  await act(() => boxes()[0].props.onChange())
  assert.equal(batch().props.disabled, true)
  await act(() => boxes()[0].props.onChange())
  allow = false
  await click(batch())
  assert.equal(request.action, '删除 2 场面试')
  assert.equal(saves, 1)
  assert.equal(boxes()[0].props.checked, true)
  allow = true
  await click(batch())
  assert.equal(saves, 2)
  assert.equal(data.interviews.length, 0)
  assert.ok(byLabel('前往首页创建'))
})
