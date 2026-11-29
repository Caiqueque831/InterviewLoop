import assert from 'node:assert/strict'
import test from 'node:test'
import { act, createElement } from 'react'
import { create } from 'react-test-renderer'
import { runnerImport } from 'vite'
import { viteOptions } from './load-ui.mjs'

globalThis.IS_REACT_ACT_ENVIRONMENT = true
const load = async file => (await runnerImport('./src/' + file, viteOptions)).module
const [{ PrepareWorkspace }, { previousSampleIntros }, { newDraft }, { displayVersion }, { sampleAiResponse },
  { createSampleWorkspace }, { refreshPendingSampleIntro }, { savePreparationView, preparationView }] = await Promise.all([
  'prepare.tsx', 'previous-sample-intros.ts', 'preparation-deck.ts', 'preparation-version.ts', 'demo-ai.ts',
  'sample-workspace.ts', 'sample-intro-draft.ts', 'workspace-navigation.ts',
].map(load))

function fixture(language = 'zh') {
  const data = createSampleWorkspace(), interview = data.interviews[0]
  const resume = data.sources.find(row => row.id === data.profile.sourceId)
  const original = previousSampleIntros[language][1]
  const { items: [current] } = sampleAiResponse('prepare/intro', {
    role:interview.role, jd:interview.jd, recipe:'long', format:'spoken-v4', experiences:[], resume:{id:resume.id,text:resume.text},
  }, language)
  const prior = newDraft({ ...current, question: original.question, script:original.script, focus:original.focus, outline:[],
    evidence: current.evidence.filter((row,index) => index === 0 || row.sourceId !== 'jd'),
    checklist:[{text:original.task, priority:'medium'}] }, 'intro', 'long', language, undefined, true)
  return { data, interview, prior, current }
}

for (const language of ['zh', 'en']) test('restores the untouched ' + language + ' preview with its original references, task progress, translation and history', () => {
  const { data, interview, prior, current } = fixture(language)
  const other = language === 'zh' ? 'en' : 'zh'
  prior.tasks[0].done = true
  const archived = structuredClone(prior)
  const refreshed = refreshPendingSampleIntro(prior, interview, data)
  assert.equal(refreshed.item.id, prior.item.id)
  assert.equal(refreshed.item.versions.length, 2)
  assert.deepEqual(refreshed.item.versions[0], prior.item.versions[0])
  assert.equal(refreshed.item.versions[1].text, current.script)
  assert.deepEqual(refreshed.item.versions[1].content.outline, current.outline)
  assert.deepEqual(refreshed.item.evidence, current.evidence)
  assert.deepEqual(prior, archived)
  assert.equal(refreshed.tasks[0].id, prior.tasks[0].id)
  assert.equal(refreshed.tasks[0].done, true)
  assert.equal(refreshed.tasks[0].text, current.checklist[0].text)
  assert.notEqual(refreshed.tasks[0].translations[other], prior.tasks[0].translations[other])
  assert.equal(displayVersion(prior.item, other).text, previousSampleIntros[other][1].script)
  assert.equal(displayVersion(refreshed.item, other).text, fixture(other).current.script)
  assert.strictEqual(refreshPendingSampleIntro(refreshed, interview, data), refreshed)
  assert.strictEqual(refreshPendingSampleIntro(prior, {...interview, id:'personal'}, data), prior)
  assert.strictEqual(refreshPendingSampleIntro(prior, interview, {...data,sources:[]}), prior)
  const edited = structuredClone(prior)
  edited.item.versions.push({...edited.item.versions[0], origin:'edited', text:'我的编辑'})
  assert.strictEqual(refreshPendingSampleIntro(edited, interview, data), edited)
  const personal = structuredClone(prior)
  delete personal.item.versions[0].sampleReference
  assert.strictEqual(refreshPendingSampleIntro(personal, interview, data), personal)
})

test('resuming a pending example and explicitly regenerating a saved example work without a key or a network call', async t => {
  const storage = new Map()
  for (const [key,value] of Object.entries({
    window: new EventTarget(), localStorage: {getItem:key => key === 'interviewloop.material-mode' ? 'example' : null},
    sessionStorage:{getItem:key => storage.get(key) ?? null,setItem:(key,val) => storage.set(key,val)},
  })) {
    const orig = Object.getOwnPropertyDescriptor(globalThis,key)
    Object.defineProperty(globalThis,key,{value,configurable:true})
    t.after(() => orig ? Object.defineProperty(globalThis,key,orig) : delete globalThis[key])
  }
  const fetch = t.mock.method(globalThis,'fetch',() => { throw Error('Unexpected network call') })
  const { data:initial, interview, prior, current } = fixture()
  let data = initial, tree
  const render = () => createElement(PrepareWorkspace,{data,interview:data.interviews[0],aiAvailable:false,save:async update => {
    data = update(data); tree.update(render()); return true
  }})
  const click = name => act(async () => {
    await tree.root.find(node => node.type === 'button' && node.children.includes(name)).props.onClick()
  })
  const mount = () => act(() => { tree = create(render()) })
  const oldText = prior.item.versions[0].text
  savePreparationView(true,interview.id,{active:'intro',pending:[prior]})
  await mount()
  const upgraded = preparationView(true,interview.id).pending[0]
  assert.equal(upgraded.item.versions.at(-1).text,current.script)
  assert.equal(upgraded.item.id,prior.item.id)
  assert.equal(data.interviews[0].prep.length,0)
  await act(() => tree.unmount())
  interview.prep = [prior.item]
  interview.snapshot = {createdAt:'2026-01-01',items:[structuredClone(prior.item)]}
  savePreparationView(true,interview.id,{active:'intro',pending:[]})
  await mount()
  t.after(() => act(() => tree.unmount()))
  assert.equal(data.interviews[0].prep[0].versions.length,1)
  await click('重新生成逐字稿')
  assert.equal(data.interviews[0].prep[0].versions.length,1)
  const pending = preparationView(true,interview.id).pending[0]
  assert.ok(pending, JSON.stringify(tree.root.findAll(node => node.props?.role === 'alert').map(node => node.children)))
  assert.equal(pending.replacesId,prior.item.id)
  assert.equal(pending.item.versions[0].text,current.script)
  await click('加入准备题库')
  assert.equal(data.interviews[0].prep.length,1)
  assert.deepEqual(data.interviews[0].prep[0].versions.map(row => row.text),[oldText,current.script])
  assert.equal(data.interviews[0].snapshot.items[0].versions[0].text,oldText)
  assert.equal(fetch.mock.callCount(),0)
})
