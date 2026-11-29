import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { create } from 'react-test-renderer'
import test from 'node:test'
import { act, createElement } from 'react'
import { emptyData } from '../src/model.ts'
import { isReverseReviewQuestion } from '../src/review-direction.ts'
import { loadChartViews, viteOptions } from './load-ui.mjs'
import { runnerImport } from 'vite'
import { sampleModeForTest } from './sample-mode.mjs'

const { module: { sampleRecordings } } = await runnerImport('./src/sample-recordings.ts', viteOptions)
const { ReviewWorkspace, Insights, LanguageContext } = await loadChartViews()
globalThis.IS_REACT_ACT_ENVIRONMENT = true

function dataFor(interviews) { return { ...emptyData(), interviews, settings: { reportLanguage: 'en' } } }
function interview(id, date, review) {
  return { id, company: id, role: 'Analyst', date, status: 'reviewed', round: '', jd: '', sourceIds: [],
    prep: [], checklist: [], review }
}
function question(id, extra = {}) {
  return { id, question: 'Question ' + id, answer: 'My answer ' + id, confirmed: true, evidence: [], versions: [], ...extra }
}
function self(scores) { return { rubricVersion: 'self-text-v1', scores } }
async function mount(t, View, data, aiAvailable = false) {
  let tree
  const app = { data, language: 'en', failNextSave: false }
  async function save(transform) {
    if (app.failNextSave) { app.failNextSave = false; return false }
    app.data = transform(app.data)
    tree.update(element())
    return true
  }
  function element() {
    const props = { data: app.data, save, ...(View === ReviewWorkspace ? { interview: app.data.interviews[0], aiAvailable } : {}) }
    return createElement(LanguageContext.Provider, { value: app.language }, createElement(View, props))
  }
  await act(() => { tree = create(element()) })
  t.after(() => act(() => tree.unmount()))
  app.root = tree.root
  app.render = () => act(() => tree.update(element()))
  return app
}

function byText(root, name) { return root.find(node => node.type === 'button' && node.children.includes(name)) }
function click(node) { return act(() => node.props.onClick()) }
function reviewPanelOrder(root) {
  return root.findAllByType('section')
    .filter(node => node.props.className === 'card form review-recording' || node.props.id === 'session-assessment')
    .map(node => node.props.id === 'session-assessment' ? 'assessment' : 'recording')
}

function confirmation(t, decide) {
  const descriptor = Object.getOwnPropertyDescriptor(globalThis, 'window')
  const tab = new EventTarget()
  Object.defineProperty(globalThis, 'window', { configurable: true, value: tab })
  tab.addEventListener('interviewloop:confirm', event => {
    event.preventDefault()
    event.detail.resolve(decide(event.detail))
  })
  t.after(() => { if (descriptor) Object.defineProperty(globalThis, 'window', descriptor); else delete globalThis.window })
}

test('review scores first and generates a separate practice script only when requested, with inline edits and deduplicated practice', async t => {
  const history = self({ evidence: 2 })
  const item = question('one', { selfAssessment: history })
  const calls = []
  const suggestion = 'Explain why you chose that metric.'
  Object.defineProperty(globalThis, 'localStorage', { configurable: true, value: {
    getItem: key => key.includes('.permission.') ? 'allowed' : null,
  } })
  t.after(() => { delete globalThis.localStorage })
  t.mock.method(globalThis, 'fetch', async (url, options) => {
    const {input} = JSON.parse(options.body)
    calls.push([url, input])
    return Response.json({output: url.endsWith('/score')
      ? { scores: {evidence:3}, evidence: [item.answer], weaknesses: ['Metric missing'], suggestions: [suggestion], missing: [],
        tags: ['data'], intent: 'Test analytic reasoning.', strength: 'Names a decision.' } : {optimized: 'I would compare the before and after measurements.'}})
  })
  const initial = dataFor([interview('first', '', [item])])
  initial.sources = [{id:'resume',kind:'paste',name:'Résumé',text:'I checked the original sales ledger.'}]
  initial.profile = {sourceId:'resume',experiences:[
    {id:'stale',kind:'project',title:'Stale',detail:'A former model story.',tags:[],evidence:{sourceId:'resume',quote:'A claim absent from the current source.'}},
    {id:'checked',kind:'project',title:'Sales',detail:'Generated paraphrase.',tags:[],evidence:{sourceId:'resume',quote:initial.sources[0].text}},
    {id:'manual',kind:'internship',title:'My note',detail:'I compared the weekly totals.',tags:[]},
  ]}
  const app = await mount(t, ReviewWorkspace, initial, true)
  const { root } = app
  const row = () => app.data.interviews[0].review[0]
  assert.deepEqual(reviewPanelOrder(root), ['assessment', 'recording'])
  await click(byText(root, 'Add Q&A manually'))
  const manualQuestion = root.findByProps({ name: 'question' })
  await click(byText(root, 'Get AI scores'))
  assert.deepEqual(reviewPanelOrder(root), ['assessment', 'recording'])
  assert.equal(root.findByProps({ name: 'question' }), manualQuestion)
  assert.equal(calls.length, 1)
  assert.ok(calls[0][0].endsWith('/review/score'))
  assert.equal(calls[0][1].format, 'assessment-v3')
  assert.deepEqual(row().versions, [])
  assert.equal(root.findAll(node => node.type === 'button' && node.children.includes('Get AI scores')).length, 0)
  await click(byText(root, 'Optimize answer with AI'))
  assert.ok(calls[1][0].endsWith('/review/optimize'))
  assert.equal(calls[1][1].feedback.intent, row().feedback.intent)
  assert.deepEqual(calls[1][1].experiences,['I checked the original sales ledger.','I compared the weekly totals.'])
  const original = row().versions[0].text
  await click(byText(root, 'Edit script'))
  const panel = root.findByProps({ className: 'review-script' })
  assert.equal(panel.findAllByType('p').length, 0)
  await act(() => panel.findByType('textarea').props.onChange({target:{value:'An unsaved change.'}}))
  await click(byText(panel, 'Cancel'))
  assert.equal(row().versions.length, 1)
  await click(byText(root, 'Edit script'))
  assert.equal(panel.findByType('textarea').props.value, original)
  await act(() => panel.findByType('textarea').props.onChange({target:{value:'My revised spoken script.'}}))
  app.failNextSave = true
  await click(byText(panel, 'Save'))
  assert.equal(panel.findByType('textarea').props.value, 'My revised spoken script.')
  await click(byText(panel, 'Save'))
  assert.equal(row().versions.at(-1).text, 'My revised spoken script.')
  assert.equal(row().versions.length, 2)
  assert.equal(row().versions[0].text, original)
  assert.equal(row().preferredVersionId, row().versions.at(-1).id)
  assert.deepEqual(row().selfAssessment, history)
  const choice = () => root.findByProps({className:'review-suggestions'}).findByType('input')
  const check = choice().props.onChange
  await act(() => check({target:{checked:true}}))
  await act(() => check({target:{checked:true}}))
  assert.equal(app.data.actions.length, 1)
  assert.equal(app.data.actions[0].text, suggestion)
  assert.equal(app.data.actions[0].reviewItemId, item.id)
  assert.equal(choice().props.checked,true)
  await act(() => choice().props.onChange({target:{checked:false}}))
  assert.equal(choice().props.checked,false)
  assert.equal(app.data.actions.length,0)

})

test('transcript check permits corrections and removing a pair before bulk confirmation while retaining verbatim notes', async t => {
  const app = await mount(t, ReviewWorkspace, dataFor([interview('first', '', [])]))
  const { root } = app
  const source = 'Q: How did you validate it?\nA: I compared sales.\nQ: Is that all?\nA: Yes.'
  await act(() => root.findByProps({maxLength:100000}).props.onChange({target:{value:source}}))
  await click(byText(root, 'Extract Q&A'))
  const pairs = () => root.findAll(node => node.type === 'details' && node.props.className === 'review-check')
  assert.equal(pairs().length, 2)
  await act(() => pairs()[0].findAllByType('textarea')[1].props.onChange({target:{value:'I compared weekly sales.'}}))
  await click(byText(pairs()[1], 'Remove this pair'))
  await click(byText(root, 'Confirm Q&A and review answers'))
  assert.equal(app.data.sources[0].text, source)
  const rows = app.data.interviews[0].review
  assert.equal(rows.length, 1)
  assert.equal(rows[0].answer, 'I compared weekly sales.')
  assert.equal(rows[0].confirmed, true)
  assert.ok(rows[0].notesEvidence.includes('I compared sales.'))
  assert.equal(rows[0].notesSourceId, app.data.sources[0].id)
})

for (const recording of sampleRecordings) test(recording.english.file + ' uploads as ordinary English notes and preserves the closing candidate question offline', async t => {
  const resetMode = sampleModeForTest(false)
  const fetch = t.mock.method(globalThis, 'fetch', () => { throw new Error('Unexpected model request') })
  const bytes = readFileSync(new URL('../public/demo-materials/' + recording.english.file, import.meta.url))
  const file = new File([bytes], recording.english.file, {type:'text/plain'})
  const app = await mount(t, ReviewWorkspace, dataFor([interview('my-interview','',[])]))
  t.after(resetMode)
  const input = app.root.findByProps({type:'file'})
  await act(async () => { input.props.onChange({currentTarget:{files:[file],value:file.name}}) })
  const pairs = app.root.findAll(node => node.type === 'details' && node.props.className === 'review-check')
  assert.equal(pairs.length, recording.english.turns.length)
  await click(byText(app.root, 'Confirm Q&A and review answers'))
  const [source] = app.data.sources
  assert.equal(source.name, file.name)
  assert.equal(Buffer.from(source.originalBase64,'base64').compare(bytes),0)
  const rows = app.data.interviews[0].review
  assert.deepEqual(rows.map(({question,answer}) => ({question,answer})),recording.english.turns)
  assert.ok(rows.every(row => row.confirmed && row.notesSourceId === source.id &&
    row.notesEvidence.every(excerpt => source.text.includes(excerpt))))
  assert.ok(rows.every(row => !row.sampleTranscript && !row.sampleAssessment && !row.feedback && !row.versions.length))
  assert.deepEqual(rows.filter(isReverseReviewQuestion).map(row=>row.id),[rows.at(-1).id])
  assert.equal(fetch.mock.callCount(),0)
})

for (const recording of sampleRecordings) test(recording.name + ' uses its own transcript and assessments alongside personal review notes', async t => {
  const resetMode = sampleModeForTest()
  const sample = { ...interview(recording.id, '', []), ...recording.target }
  const personal = interview('private', '', [question('private-question')])
  const app = await mount(t, ReviewWorkspace, dataFor([sample, personal]))
  t.after(resetMode)
  const {root} = app
  await click(byText(root, 'Extract Q&A'))
  const pairs = root.findAll(node => node.type === 'details' && node.props.className === 'review-check')
  assert.equal(pairs.length, recording.turns.length)
  await act(() => pairs[0].findAllByType('textarea')[1].props.onChange({target:{value:'A custom answer.'}}))
  const confirm = byText(root, 'Confirm Q&A and review answers').props.onClick
  await act(confirm)
  await act(confirm)
  assert.equal(app.data.interviews[0].review.length, recording.turns.length)
  assert.equal(app.data.interviews[0].review.filter(item => item.sampleTranscript).length, recording.turns.length - 1)
  assert.equal(app.data.interviews[0].review[0].sampleTranscript, undefined)
  assert.deepEqual(app.data.interviews[1], personal)
  assert.equal(app.data.sources.length, 1)
  const presetButtons = root.findAll(node => node.type === 'button' && node.children.includes('View sample scores'))
  assert.equal(presetButtons.length, recording.guides.length - 1)
  const verified = app.data.interviews[0].review
  assert.deepEqual(verified.map(turn => turn.question), recording.turns.map(turn => turn.question))
  for (const [index, guide] of recording.guides.entries()) {
    if (guide.followUp && index > 1) assert.equal(verified[index].parentId, verified[index-1].id)
  }
  assert.equal(verified.at(-1).question, recording.turns.at(-1).question)
  t.mock.method(globalThis, 'fetch', async () => { throw new Error('Sample requests must remain local') })
  assert.deepEqual(reviewPanelOrder(root), ['assessment', 'recording'])
  await click(presetButtons[0])
  assert.deepEqual(reviewPanelOrder(root), ['assessment', 'recording'])
  await click(byText(root, 'View sample improvement'))
  const scored = app.data.interviews[0].review.find(item => item.sampleAssessment)
  assert.equal(scored.feedback.language, 'en')
  assert.equal(scored.versions[0].language, 'en')
  assert.equal(scored.versions[0].sampleReference, true)
  assert.ok(scored.versions[0].text.length > 40)
  confirmation(t, () => true)
  const scripts = () => app.data.interviews[0].review.find(row => row.id === scored.id).versions
  await click(byText(root, 'Regenerate script'))
  assert.equal(scripts().length,2)
  assert.notEqual(scripts()[0].text,scripts()[1].text)
  await click(byText(root, 'Regenerate script'))
  await click(byText(root, 'Regenerate script'))
  assert.equal(new Set(scripts().map(row => row.text)).size,scripts().length)

  assert.deepEqual(app.data.interviews[1], personal)
  assert.ok(root.findAll(node => node.type === 'a' && node.children.includes('Connect a model to assess the revised materials')).length)
  assert.ok(!root.findAll(node => node.type === 'button' && node.children.includes('Extract Q&A')).length)
})

test('ability chart compares interviews and dimensions using only AI scores', async t => {
  const result = (id, rating, aiRating) => question(id, { rubricVersion: 'text-v1', scores: { evidence: aiRating },
    selfAssessment: self({ evidence: rating }) })
  const data = dataFor([interview('before', '2028-02-29', [result('old', 5, 1)]),
    interview('latest', '2028-03-03', [result('high', 4, 1), result('low', 2, 3)])])
  const { root } = await mount(t, Insights, data)
  assert.equal(root.findAll(node => node.props['data-rating-source']).length, 0)
  assert.equal(root.findByProps({ 'data-dimension': 'evidence' }).props['aria-label'], 'Evidence · Mean 2.0 · Previous 1.0 · Change +1.0 · Questions 2')
  await click(root.findByProps({ 'data-dimension': 'roleFit' }))
  await click(root.findByProps({ 'data-ability-view': 'comparison' }))
  assert.equal(root.findByProps({ 'data-dimension': 'roleFit' }).props['aria-pressed'], true)
  const evidenceBars = root.findByProps({ 'data-dimension': 'evidence' }).findAllByProps({ className: 'ability-bar-fill' })
  assert.deepEqual(evidenceBars.map(bar => bar.props.style.width), ['40%', '20%'])
  assert.equal(root.findByProps({ 'data-dimension': 'roleFit' }).findAllByProps({ className: 'ability-bar-fill' }).length, 0)
  await click(root.findByProps({ 'data-ability-view': 'radar' }))
  assert.equal(root.findByProps({ 'data-dimension': 'roleFit' }).props['aria-pressed'], true)
  await act(() => root.findByProps({ id: 'ability-interview' }).props.onChange({ target: { value: 'before' } }))
  assert.match(root.findByProps({ 'data-dimension': 'evidence' }).props['aria-label'], /Mean 1.0 · Previous — · Change —/)
})

test('low-score practice pages by 20 and completed questions keep their original links', async t => {
  const review = Array.from({length:21}, (_,index) => question('q'+index, {rubricVersion:'text-v1', scores:{evidence:2}}))
  const { root } = await mount(t, Insights, dataFor([interview('session', '2028-03-02', review)]))
  const list = root.findByProps({ id:'practice-actions' })
  const entries = () => list.findAll(node => node.type === 'article' && node.props['data-practice-question'])
  assert.equal(entries().length, 20)
  await click(byText(list, 'Next page'))
  assert.equal(entries().length, 1)
  assert.equal(entries()[0].findByType('a').props.href, '/interviews/session/review#review-q20')
  await click(byText(entries()[0], 'Mark complete'))
  assert.equal(entries().length, 20)
  await act(() => list.findAllByType('select')[0].props.onChange({target:{value:'done'}}))
  assert.equal(entries().length, 1)
  assert.equal(entries()[0].findByType('a').props.href, '/interviews/session/review#review-q20')
})

test('sample grades and their practice notes live only in the example view', async t => {
  const personal = question('personal', {rubricVersion:'text-v1',scores:{evidence:2}})
  const reference = question('sample', {sampleTranscript:true, sampleAssessment:true, rubricVersion:'text-v1',scores:{structure:2}})
  const data = dataFor([interview('real','2028-03-02',[personal]), interview('example','2028-03-03',[reference])])
  data.actions = [{id:'next',reviewItemId:reference.id,tag:'data',text:'Test in two shops.',done:false,evidence:[]}]
  const {root} = await mount(t,Insights,data)
  const rows = () => root.findAll(node=>node.type==='article' && node.props['data-practice-question']).map(node=>node.props['data-practice-question'])
  assert.deepEqual(rows(),['personal'])
  assert.equal(root.findByProps({id:'ability-interview'}).props.value,'real')
  assert.equal(root.findAllByProps({'aria-label':'Practice source'}).length, 0)
  const restore = sampleModeForTest()
  t.after(restore)
  const exampleData = { ...data, interviews: [data.interviews[1]] }
  const example = await mount(t, Insights, exampleData)
  assert.deepEqual(example.root.findAll(node => node.type === 'article' && node.props['data-practice-question'])
    .map(node => node.props['data-practice-question']), ['sample'])
  assert.equal(example.root.findByProps({id:'ability-interview'}).props.value,'example')
})

test('edited example transcripts use the connected provider after consent and reopen with the last saved text', async t => {
  const resetMode = sampleModeForTest()
  const consent = []
  window.addEventListener('interviewloop:confirm', event => {
    event.preventDefault()
    consent.push(event.detail.title)
    event.detail.resolve(true)
  })
  const calls = []
  t.mock.method(globalThis, 'fetch', async (url, options) => {
    calls.push([url, JSON.parse(options.body)])
    return Response.json({ output: { turns: [
      { kind: 'question', start: 0, end: 0 }, { kind: 'answer', start: 1, end: 1 },
    ] } })
  })
  const source = 'How would you compare shop performance?\nI would use like-for-like stores.'
  const app = await mount(t, ReviewWorkspace, dataFor([interview('new-teaching-room', '', [])]), true)
  await act(() => app.root.findByType('textarea').props.onChange({ target: { value: source } }))
  await click(byText(app.root, 'Extract Q&A'))
  assert.equal(consent.length, 1)
  assert.deepEqual(calls.map(([url]) => url), ['/api/ai/review/parse'])
  await click(byText(app.root, 'Confirm Q&A and review answers'))
  assert.equal(app.data.interviews[0].review[0].sampleTranscript, undefined)
  assert.equal(app.data.sources[0].text, source)
  const reopened = await mount(t, ReviewWorkspace, app.data, true)
  t.after(resetMode)
  assert.equal(reopened.root.findByProps({placeholder: 'Paste the interview conversation here. You can keep Q and A labels.'}).props.value, source)
  assert.ok(!reopened.root.findAll(node => node.type === 'button' && node.children.includes('Extract Q&A')).length)
})

test('overall assessment keeps a grounded history and updates it only when requested after a recorded answer changes', async t => {
  const item = question('answered')
  const unanswered = question('unanswered', {answer:''})
  const reverse = question('candidate', {direction:'candidate'})
  Object.defineProperty(globalThis,'localStorage',{configurable:true,value:{getItem:key=>key.includes('.permission.')?'allowed':null}})
  t.after(()=>{delete globalThis.localStorage})
  const calls=[]
  t.mock.method(globalThis,'fetch',async (url,opts) => {
    assert.ok(url.endsWith('/review/overall'))
    const {input}=JSON.parse(opts.body)
    calls.push(input)
    const row=input.turns[0]
    return Response.json({output:{strengths:[{reviewId:row.id,quote:row.answer,interpretation:'Explains their reasoning.'}],losses:[],signals:[]}})
  })
  const app=await mount(t,ReviewWorkspace,dataFor([interview('history','',[unanswered,item,reverse])]),true)
  const section=app.root.findByProps({id:'session-assessment'})
  await click(byText(section,'Generate assessment'))
  assert.deepEqual(calls[0].turns.map(turn=>turn.id),['answered'])
  const finding=section.findByProps({className:'session-finding'})
  assert.ok(finding.findAllByType('p').some(node=>node.children.includes('Explains their reasoning.')))
  const evidence=finding.findByType('details')
  assert.equal(evidence.props.open,undefined)
  assert.ok(evidence.findByType('summary').children.includes('Question 2'))
  assert.ok(evidence.findByType('blockquote').children.includes(item.answer))
  assert.ok(evidence.findByProps({href:'#record-answered'}))
  assert.ok(evidence.findByProps({href:'#review-answered'}))
  assert.ok(app.root.findByProps({id:'review-answered'}).findByProps({className:'review-question-number'}).children.includes('Question 2'))
  const reopened=await mount(t,ReviewWorkspace,app.data,true)
  assert.ok(reopened.root.findByProps({href:'#record-answered'}))
  const room=reopened.data.interviews[0]
  reopened.data={...reopened.data,interviews:[{...room,review:[{...item,answer:'A revised answer.'},unanswered,reverse]}]}
  await reopened.render()
  assert.equal(reopened.root.findAllByProps({href:'#record-answered'}).length,0)
  assert.equal(calls.length,1)
  await click(byText(reopened.root,'Update assessment'))
  assert.equal(reopened.data.interviews[0].sessionAssessment.strengths[0].quote,'A revised answer.')
})

test('the visible overall review retries with the same 18 unscored exchanges and preserves the saved result on failure', async t => {
  Object.defineProperty(globalThis,'localStorage',{configurable:true,value:{getItem:key=>key.includes('.permission.')?'allowed':null}})
  t.after(()=>{delete globalThis.localStorage})
  const rows = Array.from({length:18}, (_, index) => question('session-' + (index + 1), {
    question:'Follow-up on order ' + (index + 1) + '?',
    answer:'I checked the source order ' + (index + 1) + '.',
  }))
  const replies = ['invalid', 'valid', 'invalid']
  const requests = []
  t.mock.method(globalThis,'fetch',async (url, opts) => {
    assert.ok(url.endsWith('/review/overall'))
    const {input} = JSON.parse(opts.body)
    requests.push(input)
    const last = input.turns.at(-1)
    return Response.json({output:{strengths:[{reviewId:last.id,quote:replies.shift() === 'valid' ? last.answer : last.question,
      interpretation:'Gives an example of checking the original order.'}],losses:[],signals:[]}})
  })
  const app = await mount(t,ReviewWorkspace,dataFor([interview('unscored-session','',rows)]),true)
  const panel = app.root.findByProps({id:'session-assessment'})
  const review = () => app.data.interviews[0]
  const heading = panel.findByProps({className:'assessment-heading'})
  assert.equal(heading.type,'div')
  assert.ok(byText(heading,'Generate assessment'))
  assert.equal(heading.findByType('h2').children.join(''),'Overall interview assessment')
  assert.ok(panel.findByProps({className:'meta'}).children.includes('Based on 18 confirmed exchanges'))
  assert.deepEqual(reviewPanelOrder(app.root),['assessment','recording'])
  await click(byText(panel,'Generate assessment'))
  assert.match(panel.findByProps({role:'alert'}).children.join(''),/Try again to check the evidence/u)
  assert.equal(review().sessionAssessment,undefined)
  await click(byText(panel,'Generate assessment'))
  const saved = review().sessionAssessment
  assert.equal(saved.strengths[0].quote,rows[17].answer)
  assert.ok(panel.findByType('summary').children.includes('Question 18'))
  assert.ok(panel.findByProps({href:'#record-session-18'}))
  assert.deepEqual(review().review,rows)
  await click(byText(panel,'Update assessment'))
  assert.ok(panel.findByProps({role:'alert'}))
  assert.deepEqual(review().sessionAssessment,saved)
  assert.deepEqual(requests,[requests[0],requests[0],requests[0]])
  const reopened = await mount(t,ReviewWorkspace,app.data,true)
  assert.ok(reopened.root.findByProps({href:'#review-session-18'}))
})

test('failed file save preserves checked Q&A and lets the user explicitly save text only', async t => {
  const app=await mount(t,ReviewWorkspace,dataFor([interview('upload','',[])]))
  const original='Q: What did you measure?\r\nA: Daily stock checks.\r\n'
  const file=new File([original],'meeting.txt',{type:'text/plain'})
  const upload=app.root.findByProps({type:'file'})
  await act(async()=>{upload.props.onChange({currentTarget:{files:[file]}}); await new Promise(resolve=>setImmediate(resolve))})
  app.failNextSave=true
  await click(byText(app.root,'Confirm Q&A and review answers'))
  assert.equal(app.data.sources.length,0)
  assert.ok(byText(app.root,'Confirm Q&A and review answers'))
  await click(byText(app.root,'Save text and Q&A only'))
  assert.equal(app.data.sources.length,1)
  assert.equal(app.data.sources[0].text,original)
  assert.equal(app.data.sources[0].originalBase64,undefined)
  assert.equal(app.root.findAll(node=>node.type==='button'&&node.children.includes('Open original file')).length,0)
})

test('review retains uploaded, pasted, and text-only legacy notes without original-file controls or helper copy',async t=>{
  const sources=[
    {id:'upload',name:'Meeting.txt',kind:'txt',text:'Uploaded answers',originalBase64:'YQ=='},
    {id:'paste',name:'',kind:'paste',text:'Pasted answers'},
    {id:'legacy',name:'Old.pdf',kind:'pdf',text:'Historical answers'},
  ]
  const room=interview('notes','',sources.map(source=>question(source.id,{notesSourceId:source.id})))
  const data={...dataFor([{...room,reviewSourceIds:sources.map(source=>source.id)}]),sources}
  const app=await mount(t,ReviewWorkspace,data)
  assert.deepEqual(app.data.sources,sources)
  assert.equal(app.root.findAll(node=>node.type==='button'&&node.children.includes('Open original file')).length,0)
  assert.equal(app.root.findAll(node=>node.type==='small'&&node.children.some(child=>typeof child==='string'&&/opens? as text/i.test(child))).length,0)
  for(const row of room.review) assert.ok(app.root.findByProps({id:'record-'+row.id}))
})

test('historical reverse-question scores, self-ratings and exercises stay out of assessment views',async t=>{
  const [{module:{scoreSessions}}, {module:{growthPractice}}] = await Promise.all([
    runnerImport('./src/ability-data.ts',viteOptions), runnerImport('./src/growth-practice.ts',viteOptions),
  ])
  const common={scores:{evidence:1},rubricVersion:'text-v1',selfAssessment:self({evidence:2}),feedback:{language:'en',weaknesses:[],suggestions:['old suggestion'],missing:[]}}
  const closing=question('closing',{...common,question:'反问——您近期最有压力、最具挑战的业务问题是什么？',answer:'我们目前需要优化门店补货。'})
  const origin=question('ordinary',{...common,question:'What did you change?'})
  const data=dataFor([interview('session','',[closing,origin])])
  data.actions=[{id:'old',reviewItemId:'closing',text:'old suggestion',tag:'',evidence:[],done:false}]
  for(const type of ['ai','self']) assert.deepEqual(scoreSessions(data.interviews,type).map(s=>s.questionCount),[1])
  assert.deepEqual(growthPractice(data).map(row=>row.key),['ordinary'])
  const app=await mount(t,ReviewWorkspace,data,true)
  const card=app.root.findByProps({id:'review-closing'})
  assert.ok(card.findByType('p').children.includes(closing.answer))
  assert.equal(card.findAllByType('button').length,0)
  assert.equal(card.findAllByType('input').length,0)
})

test('regenerating a saved answer sends the confirmed exchange including later clarifications and keeps inference outside copied speech', async t => {
  const previous = { id:'prior',origin:'edited',language:'en',text:'My earlier draft.',updatedAt:'2026-01-01' }
  const target = question('current',{notesSourceId:'notes',scores:{clarity:3},versions:[previous]})
  const earlier = question('before',{notesSourceId:'notes'})
  const later = question('after',{notesSourceId:'notes',parentId:target.id,answer:'I deliberately moved into inventory planning.'})
  const omitted = [question('unconfirmed',{confirmed:false}),question('reverse',{direction:'candidate'}),
    question('different-source',{notesSourceId:'different'})]
  const data = dataFor([interview('release','',[earlier,target,later,...omitted]), interview('other','',[question('private')])])
  const text = 'I see the move as a deliberate shift toward inventory planning because I wanted to understand how book orders affect replenishment.'
  Object.defineProperty(globalThis, 'localStorage', {configurable:true,value:{getItem: key => key.includes('.permission.') ? 'allowed' : null}})
  t.after(() => { delete globalThis.localStorage })
  let copied, sent, allowGeneration = false, nextOutput, concurrentEdit
  confirmation(t, dialog => {
    assert.equal(dialog.action, 'Generate version')
    assert.match(dialog.description, /compare drafts/)
    return allowGeneration
  })
  Object.defineProperty(globalThis.navigator, 'clipboard', {configurable:true,value:{writeText: async value => { copied = value }}})
  t.after(() => { delete globalThis.navigator.clipboard })
  t.mock.method(globalThis,'fetch',async (url,options) => {
    assert.ok(url.endsWith('/review/optimize'))
    sent = JSON.parse(options.body).input
    concurrentEdit?.()
    return Response.json({output:nextOutput ?? {optimized:text,basis:'inferred'}})
  })
  const app = await mount(t,ReviewWorkspace,data,true)
  const panel = app.root.findByProps({className:'review-script'})
  await click(byText(panel,'Regenerate script'))
  assert.equal(sent, undefined)
  assert.deepEqual(app.data.interviews[0].review[1].versions, [previous])
  allowGeneration = true
  nextOutput = {optimized:' '}
  await click(byText(panel,'Regenerate script'))
  assert.deepEqual(app.data.interviews[0].review[1].versions, [previous])
  nextOutput = undefined
  app.failNextSave = true
  await click(byText(panel,'Regenerate script'))
  assert.deepEqual(app.data.interviews[0].review[1].versions, [previous])
  await click(byText(panel,'Regenerate script'))
  assert.equal(sent.format,'spoken-review-v2')
  assert.deepEqual(sent.conversation,[
    {question:earlier.question,answer:earlier.answer,when:'before',linked:false},
    {question:later.question,answer:later.answer,when:'after',linked:true},
  ])
  const versions = app.data.interviews[0].review[1].versions
  assert.equal(versions.length,2)
  assert.equal(versions[1].inferredReference,true)
  assert.equal(app.data.interviews[0].review[1].preferredVersionId, previous.id)
  assert.ok(panel.findAllByType('span').some(node => node.children.join('').includes('Inferred reference answer')))
  await click(byText(panel,'Copy'))
  assert.equal(copied,text)
  assert.equal(panel.findAllByType('blockquote').length,0)
  await click(panel.findByProps({'aria-label':'Previous version'}))
  await click(byText(panel,'Copy'))
  assert.equal(copied,previous.text)
  assert.ok(!panel.findAllByType('span').some(node => node.children.join('').includes('Inferred reference answer')))
  await click(panel.findByProps({'aria-label':'Next version'}))
  app.failNextSave = true
  await click(byText(panel,'Use this version'))
  assert.equal(app.data.interviews[0].review[1].preferredVersionId, previous.id)
  await click(byText(panel,'Use this version'))
  assert.equal(app.data.interviews[0].review[1].preferredVersionId, versions[1].id)
  const manual = {...versions[0],id:'new-edit',origin:'edited',text:'A newer edit saved in another tab.'}
  concurrentEdit = () => { app.data.interviews[0].review[1].versions.push(manual) }
  await click(byText(panel,'Regenerate script'))
  assert.equal(app.data.interviews[0].review[1].versions.length,4)
  assert.equal(app.data.interviews[0].review[1].versions[2].id,manual.id)
  assert.equal(app.data.interviews[0].review[1].preferredVersionId, versions[1].id)
  concurrentEdit = () => { app.data.interviews[0].review[1].versions = [manual] }
  await click(byText(panel,'Regenerate script'))
  assert.deepEqual(app.data.interviews[0].review[1].versions, [manual])
})

test('comparing against the interview answer follows the viewed draft and preserves practice selection and edits', async t => {
  const version = (id, text, origin='generated') => ({ id, text, origin, language:'zh', updatedAt:'2026-04-19' })
  const first = {...version('v1','我的第一版'), publicSources:[{title:'First report',url:'https://example.org/first'}]}
  const second = {...version('v2','我的第二版','edited'), publicSources:[{title:'Second report',url:'https://example.org/second'}]}
  const translation = {...version('v1-en','English version one.','translated'), language:'en', sourceVersionId:first.id}
  const q = question('history',{scores:{clarity:3},versions:[first,translation,second],preferredVersionId:first.id})
  const app = await mount(t,ReviewWorkspace,dataFor([interview('role','',[q])]))
  const panel = app.root.findByProps({className:'review-script'})
  assert.ok(panel.findByType('p').children.includes(translation.text))
  assert.equal(panel.findByType('a').props.href,first.publicSources[0].url)
  const toggle = byText(panel, 'Compare with original')
  const spoken = () => panel.findByProps({className:'review-reading-original'}).findByType('p')
  const viewed = () => panel.findByProps({className:'review-reading-draft'}).findByType('p')
  assert.equal(toggle.props['aria-pressed'], false)
  assert.equal(panel.findAllByProps({className:'review-reading-original'}).length, 0)
  await click(toggle)
  assert.equal(toggle.props['aria-pressed'], true)
  assert.ok(spoken().children.includes(q.answer))
  assert.ok(viewed().children.includes(translation.text))
  await click(panel.findByProps({'aria-label':'Next version'}))
  assert.ok(viewed().children.includes(second.text))
  assert.ok(spoken().children.includes(q.answer))
  assert.ok(panel.findAllByType('span').some(node => node.children.includes('Original script in Chinese')))
  assert.equal(panel.findByType('a').props.href,second.publicSources[0].url)
  assert.equal(app.data.interviews[0].review[0].preferredVersionId,first.id)
  await click(byText(panel,'Use this version'))
  const reopened = await mount(t,ReviewWorkspace,app.data)
  assert.ok(reopened.root.findByProps({className:'review-script'}).findByType('p').children.includes(second.text))
  await click(panel.findByProps({'aria-label':'Previous version'}))
  await click(byText(panel,'Edit script'))
  assert.ok(spoken().children.includes(q.answer))
  assert.equal(panel.findByType('textarea').props.value,translation.text)
  await act(() => panel.findByType('textarea').props.onChange({target:{value:'My revised English version.'}}))
  await click(toggle)
  assert.equal(panel.findAllByProps({className:'review-reading-original'}).length, 0)
  assert.equal(panel.findByType('textarea').props.value, 'My revised English version.')
  await click(byText(panel,'Save'))
  const current = app.data.interviews[0].review[0]
  assert.equal(current.preferredVersionId,second.id)
  assert.equal(current.versions.length,4)
  assert.equal(current.versions.at(-1).language,'en')
  assert.deepEqual(current.versions.at(-1).publicSources,first.publicSources)
  assert.ok(panel.findByType('p').children.includes('My revised English version.'))
})

test('recorded exchanges support scoped selection, cancellation, and clearing the confirmed set', async t => {
  let decision = false, afterPrompt
  const dialogs = []
  confirmation(t, dialog => {
    dialogs.push(dialog)
    afterPrompt?.()
    return decision
  })
  const notes = {id:'transcript',kind:'paste',name:'Notes',text:'Saved transcript'}
  const first = question('first',{notesSourceId:notes.id})
  const follow = question('follow',{parentId:'first'})
  const keep = question('keep')
  const other = interview('unrelated','',[question('elsewhere')])
  const data = dataFor([interview('this','',[first,follow,keep]), other])
  data.sources = [notes]
  data.actions = ['first','keep','elsewhere'].map(reviewItemId => ({id:'a-'+reviewItemId,reviewItemId,text:'Practice',tag:'',done:false,evidence:[]}))
  data.questionGroups = [{id:'group',reviewItemIds:['first','keep','elsewhere']}]
  const app = await mount(t, ReviewWorkspace, data)
  const records = () => app.root.findByProps({className:'review-records'})
  await click(byText(records(),'Select multiple'))
  const label = 'Select question 1: ' + first.question
  await act(() => records().findByProps({'aria-label':label}).props.onChange({target:{checked:true}}))
  await click(byText(records(),'Delete selected exchanges'))
  assert.match(dialogs.at(-1).title,/1 selected/)
  assert.equal(app.data.interviews[0].review.length,3)
  decision = true
  await click(byText(records(),'Delete selected exchanges'))
  assert.deepEqual(app.data.interviews[0].review.map(row => row.id), ['follow','keep'])
  assert.equal(app.data.interviews[0].review[0].parentId, undefined)
  assert.deepEqual(app.data.questionGroups[0].reviewItemIds,['keep','elsewhere'])
  assert.deepEqual(app.data.actions.map(task => task.reviewItemId), ['keep','elsewhere'])
  afterPrompt = () => { app.data.interviews[0].review = [...app.data.interviews[0].review,question('late')] }
  await click(byText(records(),'Clear all exchanges'))
  assert.match(dialogs.at(-1).title,/all 2 recorded/)
  assert.deepEqual(app.data.interviews[0].review.map(row => row.id), ['late'])
  assert.deepEqual(app.data.interviews[0].reviewSourceIds, [notes.id])
  assert.deepEqual(app.data.sources, [notes])
  assert.deepEqual(app.data.questionGroups,[])
  assert.deepEqual(app.data.interviews[1].review,other.review)
  assert.deepEqual(app.data.actions.map(task => task.reviewItemId), ['elsewhere'])
})

test('personal review sources follow the recorded résumé after a switch and isolate multiple candidates', async t => {
  const {module:{personalReviewSources}} = await runnerImport('./src/review-sources.ts', viteOptions)
  const {module:{completedMock}} = await runnerImport('./src/mock-data.ts', viteOptions)
  const old = {id:'first-cv',kind:'txt',name:'First CV',text:'I inspected delivery slips.'}
  const other = {id:'active-cv',kind:'paste',name:'Second CV',text:'I designed the customer survey.'}
  const stories = [old,other].map(source => ({id:source.id+'-story',kind:'internship',detail:source.text,tags:[],evidence:{sourceId:source.id,quote:source.text}}))
  const note = {id:'unbound-story',kind:'project',detail:'An unrelated private case',tags:[],evidence:null}
  const item=question('intro',{question:'Please introduce yourself.',matchedPrepItemId:'frozen',scores:{evidence:3}})
  const room=interview('archive','',[item])
  const makeCard=(id,sourceId)=>({id,section:'intro',sourceIds:[sourceId],versions:[],question:'Intro',favorite:false})
  room.prep=[makeCard('new', other.id)]
  room.snapshot={createdAt:'2026-01-01',items:[makeCard('frozen',stories[0].id)]}
  const data={...dataFor([room]),sources:[old,other],profile:{sourceId:other.id,experiences:[...stories,note]}}
  assert.deepEqual(personalReviewSources(data,room,item),{resume:old,experiences:[old.text]})
  const mixed={...room, snapshot:{...room.snapshot,items:[...room.snapshot.items, ...room.prep]}}
  assert.deepEqual(personalReviewSources(data,mixed,{...item,matchedPrepItemId:undefined}),{resume:undefined,experiences:[]})
  assert.deepEqual(personalReviewSources(data,{...room,prep:[],snapshot:undefined},item),{resume:undefined,experiences:[]})
  const recordedMock = completedMock({id:'saved-mock',mode:'quick',role:'Analyst',jd:'',plan:{resumeSourceId:old.id},answers:[],language:'en'}, new Date('2026-01-01T00:00:00Z'))
  assert.deepEqual(personalReviewSources(data,recordedMock,item),{resume:old,experiences:[old.text]})
  Object.defineProperty(globalThis,'localStorage',{configurable:true,value:{getItem:key=>key.includes('.permission.')?'allowed':null}})
  t.after(()=>{delete globalThis.localStorage})
  let sent
  t.mock.method(globalThis,'fetch',async (_url,options)=>{
    sent=JSON.parse(options.body).input
    return Response.json({output:{optimized:'I checked the signed delivery slips.'}})
  })
  const app=await mount(t,ReviewWorkspace,data,true)
  await click(byText(app.root,'Optimize answer with AI'))
  assert.equal(sent.introductionResume,old.text)
  assert.deepEqual(sent.experiences,[old.text])
  assert.ok(!JSON.stringify(sent).includes(other.text) && !JSON.stringify(sent).includes(note.detail))
})
