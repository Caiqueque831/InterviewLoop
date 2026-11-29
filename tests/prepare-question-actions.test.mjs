import assert from 'node:assert/strict'
import test from 'node:test'
import { act, createElement } from 'react'
import { create } from 'react-test-renderer'
import { runnerImport } from 'vite'
import { emptyData } from '../src/model.ts'
import { viteOptions } from './load-ui.mjs'

const { module: { PrepareWorkspace } } = await runnerImport('./src/prepare.tsx', viteOptions)
globalThis.IS_REACT_ACT_ENVIRONMENT = true

const click = node => act(async () => { await node.props.onClick() })
const buttons = root => root.findAllByType('button')
const button = (root, name) => root.find(node => node.type === 'button' && node.children.includes(name))
const category = (root, name) => buttons(root).find(node => node.props['aria-label']?.startsWith(name))
const question = (id, title, answer, origin = 'edited', sourceIds = []) => ({
  id, question: title, section: 'scenarios', favorite: true, sourceIds,
  versions: [{ id: id + '-version', language: 'zh', text: answer, origin, updatedAt: '2026-01-01' }],
})

function listenForDecisions(t, handler) {
  const original = Object.getOwnPropertyDescriptor(globalThis, 'window')
  const win = new EventTarget()
  Object.defineProperty(globalThis, 'window', { configurable: true, value: win })
  t.after(() => { if (original) Object.defineProperty(globalThis, 'window', original); else delete globalThis.window })
  win.addEventListener('interviewloop:confirm', event => {
    event.preventDefault()
    handler(event.detail)
  })
}

async function workspace(t, initial, aiAvailable = true) {
  let data = initial
  let tree
  const render = () => createElement(PrepareWorkspace, { data, interview: data.interviews[0], aiAvailable, save: async update => {
    data = update(data)
    tree.update(render())
    return true
  } })
  await act(() => { tree = create(render()) })
  t.after(() => act(() => tree.unmount()))
  return { root: tree.root, state: () => data }
}
function interview() {
  return { id: 'target', role: '运营', jd: '商家运营', company: '', round: '', date: '', status: 'preparing',
    prep: [], checklist: [], review: [], sourceIds: [] }
}

test('cancel or delete a saved question from the card, removing linked tasks and keeping independent tasks, frozen review and ongoing mock', async t => {
  let allow = false, prompt
  listenForDecisions(t, detail => {
    prompt = detail
    prompt.resolve(allow)
  })
  const cards = [
    question('manual', '为什么选择快消行业？', ''),
    question('generated', '案例中的取舍？', '我优先完成了数据核验。', 'generated'),
    question('history', '遇到过什么困难？', '我先确认了目标。', 'edited', ['past-turn']),
  ]
  const source = { ...interview(), id: 'past', review: [{ id: 'past-turn', confirmed: true, question: '遇到过什么困难？',
    answer: '此前的真实回答', tags: [], versions: [] }] }
  const target = { ...interview(), prep: cards, sourceIds: ['past-turn'],
    checklist: [{ id: 'linked', text: '核对经历', priority: 'high', done: true, prepItemId: 'manual' },
      { id: 'standalone', text: '带好简历', priority: 'low', done: false }],
    snapshot: { createdAt: '2026-01-01', items: [structuredClone(cards[0])] },
    review: [{ id: 'review-1', coverage: 'prepared', matchedPrepItemId: 'manual' }] }
  const initial = { ...emptyData(), interviews: [target, source], mockDraft: { plan: { bank: [{ prepItemId: 'manual', text: cards[0].question }] } } }
  const { root, state } = await workspace(t, initial)
  await click(category(root, '业务情景题'))
  const findCard = name => root.find(node => node.type === 'article' && node.findAllByType('h3').some(h => h.children.includes(name)))
  await click(button(findCard(cards[0].question), '删除准备题'))
  assert.equal(prompt.title, '删除这道准备题？')
  assert.ok(prompt.description.startsWith(cards[0].question))
  assert.ok(prompt.destructive)
  assert.strictEqual(state(), initial)
  assert.match(category(root, '业务情景题').props['aria-label'], /2 \/ 3/)
  allow = true
  for (const [index, card] of cards.entries()) {
    await click(button(findCard(card.question), '删除准备题'))
    assert.equal(state().interviews[0].prep.some(row => row.id === card.id), false)
    assert.equal(state().interviews[0].prep.filter(row => row.favorite).length, 2 - index)
    if (!index) assert.match(category(root, '业务情景题').props['aria-label'], /2 \/ 2/)
  }
  const current = state().interviews[0]
  assert.deepEqual(current.checklist, [target.checklist[1]])
  assert.deepEqual(current.sourceIds, [])
  assert.strictEqual(current.snapshot, target.snapshot)
  assert.strictEqual(current.review, target.review)
  assert.strictEqual(state().interviews[1], source)
  assert.strictEqual(state().mockDraft, initial.mockDraft)
})

test('manual and AI drafts stay in their own categories while browsing, saving or cancelling other drafts', async t => {
  listenForDecisions(t, detail => detail.resolve(true))
  let deliver, started
  const request = new Promise(resolve => { started = resolve })
  t.mock.method(globalThis, 'fetch', async url => {
    assert.equal(url, '/api/ai/prepare/jd')
    started()
    return new Promise(resolve => { deliver = resolve })
  })
  const { root, state } = await workspace(t, { ...emptyData(), interviews: [interview()] })
  await act(async () => { button(root, '生成回答逐字稿').props.onClick(); await request })
  await click(category(root, '业务情景题'))
  assert.equal(button(root, '生成回答逐字稿').props.disabled, true)
  assert.equal(root.findAllByType('select').length, 0)
  assert.ok(button(root, '查看生成进度'))
  await click(button(root, '写一道准备题'))
  const title = () => root.find(node => node.type === 'textarea' && node.props.required)
  await act(() => title().props.onChange({ target: { value: '为什么选择快消行业？' } }))
  await act(() => { deliver(Response.json({ output: { items: [{ question: '如何理解岗位？', script: '我先梳理岗位目标。',
    focus: '', outline: [], missing: [], checklist: [], followUps: [], evidence: [], sourceIds: [] }] } })) })
  assert.equal(root.findAllByType('h3').some(node => node.children.includes('如何理解岗位？')), false)
  assert.equal(button(root, '生成回答逐字稿').props.disabled, false)
  await click(category(root, '岗位解读'))
  assert.ok(button(root, '加入准备题库'))
  assert.equal(root.findAllByType('textarea').length, 0)
  await click(button(root, '写一道准备题'))
  await click(button(root.findByType('form'), '取消'))
  await click(category(root, '业务情景题'))
  assert.equal(title().props.value, '为什么选择快消行业？')
  await act(() => root.findByType('form').props.onSubmit({ preventDefault() {} }))
  assert.equal(state().interviews[0].prep[0].section, 'scenarios')
  await click(category(root, '岗位解读'))
  await click(button(root, '加入准备题库'))
  assert.deepEqual(state().interviews[0].prep.map(row => row.section), ['scenarios', 'jd'])
  assert.equal(buttons(root).some(node => node.children.includes('加入准备题库')), false)
})

test('motivation keeps every archived subtype in one navigable bank', async t => {
  const rows = ['why', 'career', 'fit', undefined].map((recipeId, index) => ({
    ...question('m' + index, '动机题 ' + index, '我的回答'), section: 'motivation', recipeId,
  }))
  const { root, state } = await workspace(t, { ...emptyData(), interviews: [{ ...interview(), prep: rows }] })
  await click(category(root, '动机题'))
  assert.equal(root.findAllByType('select').length, 0)
  for (const [index, row] of rows.entries()) {
    if (index) await click(root.findByProps({ 'aria-label': '下一题' }))
    assert.equal(root.findByType('article').findByType('h3').children[0], row.question)
  }
  assert.deepEqual(state().interviews[0].prep, rows)
})

test('explicitly adding a regenerated card keeps the prior edited version, favorite, and checklist progress without duplicating tasks', async () => {
  const { module: { addDraftToBank, newDraft } } = await runnerImport('./src/preparation-deck.ts', viteOptions)
  const title = '选择这个岗位的原因？'
  const manual = { ...question('old', title, '原有编辑回答'), section: 'motivation', recipeId: 'why' }
  const task = { id: 'done', text: '朗读核心案例', prepItemId: manual.id, done: true, priority: 'medium' }
  const own = { id: 'solo', text: '查看通勤路线', done: false, priority: 'low' }
  const initial = { ...emptyData(), interviews: [{ ...interview(), prep: [manual], checklist: [task, own] }] }
  const generated = { question: title, script: '我希望把核对交付记录的经验用到新项目里。', focus: '岗位匹配', outline: [], followUps: [],
    missing: [], sourceIds: ['jd'], evidence: [], checklist: [{ text: task.text, priority: 'medium' }, { text: task.text, priority: 'medium' }] }
  let data = initial
  for (let i = 0; i < 2; i++) data = addDraftToBank(data, initial.interviews[0].id, newDraft(generated, 'motivation', 'motivation', 'zh'))
  const { prep, checklist } = data.interviews[0]
  assert.equal(prep.length, 1)
  assert.equal(prep[0].id, manual.id)
  assert.equal(prep[0].favorite, true)
  assert.deepEqual(prep[0].versions.map(row => row.text), ['原有编辑回答', generated.script])
  assert.deepEqual(checklist, [own, task])
})

test('introduction offers only a two-minute draft and keeps older versions accessible', async t => {
  listenForDecisions(t, detail => detail.resolve(true))
  const saved = { ...question('older', '请在六十秒内自我介绍', '旧稿'), section: 'intro', recipeId: 'short' }
  const initial = emptyData()
  const { root, state } = await workspace(t, { ...initial, sources: [{ id:'personal', kind:'paste', name:'简历', text:'教育：统计本科。实习：核对库存。' }],
    profile:{ ...initial.profile, sourceId:'personal' }, interviews: [{ ...interview(), prep: [saved] }] })
  const call = Promise.withResolvers()
  const title = '请用两分钟介绍自己。'
  t.mock.method(globalThis, 'fetch', async (_url, init) => {
    const { input } = JSON.parse(init.body)
    assert.equal(input.recipe, 'long')
    assert.equal(input.expand, false)
    call.resolve()
    return Response.json({ output: { items: [{ question: title, script: '模拟服务输出',
      sourceIds: [], evidence: [], outline: [], focus: '岗位匹配', missing: [], followUps: [], checklist: [] }] } })
  })
  await click(category(root, '自我介绍'))
  assert.equal(root.findAllByType('select').length, 0)
  assert.ok(!button(root, '拓展题库').props.disabled)
  await act(async () => { button(root, '重新生成逐字稿').props.onClick(); await call.promise })
  await click(button(root, '加入准备题库'))
  const rows = state().interviews[0].prep
  assert.equal(rows.length, 1)
  assert.equal(rows[0].question, title)
  assert.equal(rows[0].id, saved.id)
  assert.deepEqual(rows[0].versions[0], saved.versions[0])
})

test('project filters offer only supported profile skills, include a linked P&G alternative, and every question bank can expand', async t => {
  listenForDecisions(t, detail => detail.resolve(true))
  const base = emptyData()
  const row = interview()
  const source = { id:'resume', name:'文本简历',kind:'paste',text:'教育：经济学本科。录入并核对库存。沟通仓配交接要求。' }
  const dataStory = {id:'one',kind:'internship',roleStudyId:'study',title:'核对库存',detail:'我从源数据核对了库存。',tags:['经营数据分析'],evidence:{sourceId:'resume',quote:'录入并核对库存。'}}
  const otherStory = {id:'foreign',kind:'internship',roleStudyId:'other-study',title:'另一个岗位',detail:'另一份工作。',tags:['创新能力'],evidence:null}
  const handStory = {id:'manual',kind:'project',title:'交接',detail:'我和仓配确认交接要求。',tags:['沟通协作'],evidence:null,edited:true}
  const study = {...row,id:'study',language:'zh',portraitSourceId:'resume',storyIds:['one'],competencies:[{name:'数据分析'},{name:'领导力'},{name:'沟通协作'}],
    behavioral:[{id:'analysis',question:'你如何分析这个问题？', experienceId:'foreign',script:'另一项目稿',alternatives:[{experienceId:'one',script:'这是关联到库存的八问优化稿。'}]}] }
  const {root} = await workspace(t,{...base,sources:[source],profile:{...base.profile,sourceId:'resume',targetInterviewId:row.id,studies:[study],experiences:[dataStory,otherStory,handStory]}, interviews:[row]})
  for (const [label, selects] of [['岗位解读',0],['自我介绍',0],['动机题',0],['业务情景题',0],['反问',0],['项目案例及追问',2]]) {
    await click(category(root,label))
    const expand = buttons(root).find(node => node.children.includes('拓展题库'))
    assert.equal(expand.props.disabled, false)
    assert.equal(root.findAllByType('select').length,selects,label)
  }
  const [skills] = root.findAllByType('select')
  assert.deepEqual(skills.findAllByType('option').map(node => node.children[0]),['全部能力','数据分析','领导力','沟通协作'])
  await act(()=>skills.props.onChange({target:{value:'skill:数据分析'}}))
  await act(()=>root.findAllByType('select')[1].props.onChange({target:{value:'analysis'}}))
  let sent
  const finished=Promise.withResolvers()
  t.mock.method(globalThis,'fetch',async(_url,opts)=>{
    sent=JSON.parse(opts.body).input
    finished.resolve()
    return Response.json({output:{items:[{question:'你怎样核对库存？',script:'参考回答',checklist:[],followUps:[],outline:[],missing:[],sourceIds:[],evidence:[],focus:'数据分析'}]}})
  })
  await act(async()=>{button(root,'拓展题库').props.onClick();await finished.promise})
  assert.deepEqual(sent.experiences.map(row=>row.id),['one'])
  assert.deepEqual(sent.behavioralExamples,[{question:'你如何分析这个问题？',script:'这是关联到库存的八问优化稿。',experienceId:'one'}])
  assert.equal(sent.capability,'数据分析')
  assert.equal(sent.resume,undefined)
  assert.equal(sent.expand,true)
})

test('a behavioral project outside the three featured stories retains its original résumé citation after adding to the bank', async t => {
  listenForDecisions(t, detail=>detail.resolve(true))
  const base=emptyData(), row=interview()
  const source={id:'résumé',kind:'paste',name:'个人简历',text:'我核对了门店库存记录，并标记了重复退货单。'}
  const study={role:row.role,jd:row.jd,company:row.company,id:'study',language:'zh',storyIds:[],portraitSourceId:source.id,
    competencies:[{name:'数据分析',quote:'商家运营',resumeQuote:'核对了门店库存记录'}],
    behavioralSources:[{id:'fourth',title:'库存核验',quote:source.text,sourceId:source.id,kind:'internship'}],
    behavioral:[{id:'analysis',question:'如何分析问题？',experienceId:'fourth',script:'我先从库存记录判断哪些行需要复核。'}]}
  const {root,state}=await workspace(t,{...base,sources:[source],profile:{...base.profile,sourceId:source.id,studies:[study]},interviews:[row]})
  await click(category(root,'项目案例及追问'))
  await act(()=>root.findAllByType('select')[1].props.onChange({target:{value:'analysis'}}))
  const done=Promise.withResolvers()
  t.mock.method(globalThis,'fetch',async(_url,opts)=>{
    const {input}=JSON.parse(opts.body)
    assert.equal(input.caseId,'fourth')
    assert.equal(input.experiences[0].quote,source.text)
    done.resolve()
    return Response.json({output:{items:[{question:'你通过核对库存记录发现了什么？',script:'我标记了重复退货单。',focus:'准确性',outline:[],missing:[],checklist:[],followUps:[],
      sourceIds:['fourth'],evidence:[{sourceId:'fourth',quote:'标记了重复退货单。'}]}]}})
  })
  await act(async()=>{button(root,'生成回答逐字稿').props.onClick();await done.promise})
  await click(button(root,'加入准备题库'))
  const card=state().interviews[0].prep[0]
  assert.deepEqual(card.sourceIds,[source.id])
  assert.deepEqual(card.evidence,[{sourceId:source.id,quote:'标记了重复退货单。'}])
  assert.equal(state().profile.experiences.length,0)
})

test('projects require a profile manuscript for this target before generation', async t => {
  const base = emptyData()
  const target = interview()
  const source = { id:'r',name:'resume',kind:'paste',text:'校园推广完成了线下招募。' }
  const story = {id:'note',kind:'project',title:'校园推广',detail:source.text,tags:['执行推进'],evidence:null}
  const {root} = await workspace(t,{...base, sources:[source], profile:{...base.profile, targetInterviewId:target.id, sourceId:'r', experiences:[story]}, interviews:[target]})
  await click(category(root,'项目案例及追问'))
  assert.ok(root.findAllByType('a').some(node => node.props.href === '/profile#experiences'))
  assert.equal(button(root,'拓展题库').props.disabled,true)
})

test('old introduction timings change in bank titles, translated titles and linked practice instructions only', async () => {
  const { normalizeIntroductionTiming, twoMinuteLabel } = await import('../src/introduction-timing.ts')
  assert.equal(twoMinuteLabel('请用一分钟左右的时间，介绍一下自己。'),'请用两分钟左右的时间，介绍一下自己。')
  assert.equal(twoMinuteLabel('我在一分钟内完成盘点。请介绍自己在一分钟内做完了什么。'),'我在一分钟内完成盘点。请介绍自己在一分钟内做完了什么。')
  const initial = emptyData()
  const cvScript = '实习时我剪辑了一分钟的视频。'
  const original = {...question('intro', '请用1分钟做一个自我介绍。', cvScript), section:'intro'}
  original.versions.push({...original.versions[0], id:'en', language:'en', origin:'translated', content:{question:'Give a 60-second introduction.', script:cvScript}})
  const tasks = [{id:'t1',prepItemId:'intro',text:'练习在一分钟内完成介绍，突出数据分析。', translations:{en:'Rehearse your introduction in one minute.'},done:true},
    {id:'t2',prepItemId:'intro',text:'核实剪辑一分钟视频的结果。',done:false}, {id:'t3',text:'请在一分钟内完成介绍。',done:true}]
  const interviewRow = {...interview(),prep:[original],checklist:tasks,snapshot:{items:[original]}}
  initial.interviews = [interviewRow]
  const updated = normalizeIntroductionTiming(initial)
  const [entry] = updated.interviews
  assert.equal(entry.prep[0].question,'请用两分钟做一个自我介绍。')
  assert.equal(entry.prep[0].versions[0].text,cvScript)
  assert.equal(entry.prep[0].versions[1].content.question,'Give a two-minute introduction.')
  assert.equal(entry.checklist[0].text,'练习在两分钟内完成介绍，突出数据分析。')
  assert.equal(entry.checklist[0].translations.en,'Rehearse your introduction in two minutes.')
  assert.ok(entry.checklist[0].done)
  assert.deepEqual(entry.checklist.slice(1),tasks.slice(1))
  assert.equal(entry.snapshot,interviewRow.snapshot)
  assert.equal(normalizeIntroductionTiming(updated),updated)
})

test('returning to preparation restores the section, card and unfinished manual question for this interview', async t => {
  const previous = Object.getOwnPropertyDescriptor(globalThis, 'sessionStorage')
  const values = new Map()
  Object.defineProperty(globalThis, 'sessionStorage', {configurable:true,
    value:{getItem:key => values.get(key) ?? null, setItem:(key, value) => values.set(key, value)}})
  t.after(() => previous ? Object.defineProperty(globalThis, 'sessionStorage', previous) : delete globalThis.sessionStorage)
  const base = interview()
  const data = {...emptyData(), interviews:[{...base, prep:[question('first','第一道题？','回答一'),question('second','第二道题？','回答二')]}]}
  function view(interview) { return createElement(PrepareWorkspace, {data, interview, save:async () => true}) }
  let tree
  await act(() => {tree = create(view(data.interviews[0]))})
  await click(category(tree.root, '业务情景题'))
  await click(tree.root.findByProps({'aria-label':'下一题'}))
  await click(button(tree.root, '写一道准备题'))
  await act(() => tree.root.findByProps({rows:2,maxLength:3000}).props.onChange({target:{value:'还没写完的问题'}}))
  await act(() => tree.unmount())
  await act(() => {tree = create(view(data.interviews[0]))})
  assert.equal(tree.root.findByProps({rows:2,maxLength:3000}).props.value, '还没写完的问题')
  assert.ok(tree.root.findAllByType('h3').some(title => title.children.includes('第二道题？')))
  await act(() => tree.update(view({...base,id:'other'})))
  assert.equal(tree.root.findAllByProps({rows:2,maxLength:3000}).length,0)
  assert.equal(tree.root.findAllByType('h3').some(title => title.children.includes('第二道题？')), false)
  await act(() => tree.unmount())
})

for (const [aiAvailable,jd] of [[false,''],[true,'  '],[true,'复核售后记录，分析退货原因。']]) test('personal project scripts remain usable '+
  (jd.trim()?'after a provider failure with a real JD':aiAvailable?'with AI connected and a missing JD':'with no AI or JD'), async t => {
  listenForDecisions(t, detail => detail.resolve(true))
  const room = {...interview(), jd}
  const base = emptyData()
  const source = { id:'my-cv',kind:'txt',name:'个人简历',text:'核对班次交接里的缺件记录。分析退货备注中重复的尺码问题。' }
  const other = { id:'different-cv',kind:'paste',name:'另一份简历',text:'完全不同的另一份简历。' }
  const story = { id:'base-story',kind:'internship',sourceDraft:true,edited:true,title:'退货原因',tags:[],
    detail:'我先把同一款产品的退货备注放在一起，再核对同一尺码是否重复出现。',
    question:'你是怎样从退货备注里发现尺码问题的？',followUps:[{question:'怎么判断不是同一笔订单重复记录？',answer:'我会先核对订单号。'}],
    evidence:{sourceId:source.id,quote:'分析退货备注中重复的尺码问题。'} }
  const bound = {...story,id:'role-story',sourceDraft:false,roleStudyId:'study',title:'缺件核对',question:'哪项交接记录帮助你找到缺件？',detail:'我对照相邻班次的交接记录，逐项核实缺件。',
    evidence:{sourceId:source.id,quote:'核对班次交接里的缺件记录。'}}
  const foreign = {...story,id:'wrong-cv',title:'另一份简历的经历',evidence:{sourceId:other.id,quote:other.text}}
  const stale = {...story,id:'missing-quote',title:'失效证据',evidence:{sourceId:source.id,quote:'这段话不在原文里'}}
  const otherRole = {...story,id:'different-job',roleStudyId:'other-study',title:'另一个岗位'}
  const study = {...room,id:'study',language:'zh',portraitSourceId:source.id,storyIds:[bound.id,story.id,foreign.id,stale.id],behavioral:[],competencies:[]}
  const calls=[]
  t.mock.method(globalThis,'fetch',async(_url,options)=>{calls.push(JSON.parse(options.body).input); return Response.json({error:'upstream_error'},{status:502})})
  const {root,state} = await workspace(t,{...base, sources:[source,other], interviews:[room],
    profile:{...base.profile,sourceId:source.id,targetInterviewId:room.id,experiences:[bound,story,foreign,stale,otherRole],studies:[study]}},aiAvailable)
  await click(category(root,'项目案例及追问'))
  const picker = root.findByProps({className:'prep-story-picker'})
  assert.equal(picker.findAllByType('input').length,2)
  const panel = () => root.findByProps({'aria-label':'个人档案逐字稿'})
  const scriptText = () => panel().findAllByType('p').map(row=>row.children.join(''))
  assert.ok(scriptText().includes(bound.detail))
  assert.ok(scriptText().includes(story.detail))
  await act(()=>picker.findAllByType('input')[1].props.onChange())
  assert.ok(!scriptText().includes(bound.detail))
  assert.deepEqual(panel().findAllByType('summary').map(row=>row.children.join('')),[story.question,'追问与参考回答'])
  assert.ok(panel().findAllByType('strong').some(row=>row.children.includes(story.followUps[0].question)))
  assert.ok(scriptText().includes(story.followUps[0].answer))
  if (aiAvailable && jd.trim()) {
    await click(button(root,'生成回答逐字稿'))
    assert.ok(root.findByProps({role:'alert'}))
    assert.equal(calls.length,1)
    assert.deepEqual(calls[0].experiences.map(row=>row.id),[story.id])
    assert.equal(calls[0].jd,jd)
  } else {
    assert.equal(calls.length,0)
    assert.equal(root.findAllByProps({href:'/profile#edit-target-role'}).length,1)
    assert.ok(button(root,'拓展题库').props.disabled)
    assert.equal(buttons(root).some(node=>node.children.includes('生成回答逐字稿')),false)
  }
  assert.ok(scriptText().includes(story.detail))
  assert.equal(state().interviews[0].prep.length,0)
  assert.deepEqual(state().profile.experiences.map(row=>row.id),[bound.id,story.id,foreign.id,stale.id,otherRole.id])
})

test('only the current three role stories are available while a default AI request uses one selected bullet',async t=>{
  listenForDecisions(t, detail=>detail.resolve(true))
  const room={...interview(),id:'many-real-stories'}
  const quotes=['编制门店排班表','整理退款申请','检查仓库库存','跟踪订单交付','核对发票金额','分析季度支出'].map(text=>'我'+text+'，整理清单交给同事复核。')
  const source={id:'source-many',kind:'paste',name:'个人简历',text:['实习经历','青森工坊｜项目实习生',...quotes.map(s=>'• '+s),'技能','掌握数据分析和项目跟踪。'].join('\n')}
  const stories=quotes.map((quote,i)=>({id:'story-'+i,kind:'internship',generatedLanguage:'zh',sourceDraft:i === 5,title:quote.slice(1,7),detail:quote,question:'怎么'+quote.slice(1,7)+'？',tags:[],
    roleStudyId:'many-study',evidence:{sourceId:source.id,quote,start:source.text.indexOf(quote),end:source.text.indexOf(quote)+quote.length}}))
  stories[0].followUps=[{question:'你先核对哪个班次？',answer:'先核对交接时间相同的班次。'},{question:'怎样知道排班调整有效？',answer:'我会请排班同事复核同一天的交接记录。'}]
  const nonStory={...stories[0],sourceDraft:true,id:'stale-skill',title:'旧技能标签',evidence:{sourceId:source.id,quote:'掌握数据分析和项目跟踪。'}}
  const study={...room,id:'many-study',language:'zh',portraitSourceId:source.id,storyIds:[nonStory,...stories.slice(0,3),stories[5]].map(story=>story.id),behavioral:[],competencies:[]}
  const received=[]
  t.mock.method(globalThis,'fetch',async(url,options)=>{
    assert.equal(url,'/api/ai/prepare/cases')
    const packet=JSON.parse(options.body).input
    received.push(packet.experiences.map(row=>row.id))
    if(packet.caseId===stories[0].id){
      assert.equal(packet.linkedProfileCase.question,stories[0].question)
      assert.deepEqual(packet.linkedProfileCase.followUps,stories[0].followUps)
      assert.equal(source.text.slice(packet.linkedProfileCase.start,packet.linkedProfileCase.end),quotes[0])
    }
    return Response.json({output:{items:[]}})
  })
  const {root}=await workspace(t,{...emptyData(),sources:[source], interviews:[room],
    profile:{sourceId:source.id,targetInterviewId:room.id,experiences:[nonStory,...stories].reverse(),studies:[study]}})
  await click(category(root,'项目案例及追问'))
  const picker=root.findByProps({className:'prep-story-picker'})
  assert.deepEqual(picker.findAllByType('label').map(node=>node.children.at(-1)),stories.slice(0,3).map(story=>story.title))
  assert.equal(root.findByProps({'aria-label':'个人档案逐字稿'}).findAllByProps({className:'experience'}).length,3)
  assert.deepEqual(received,[])
  await click(button(root,'生成回答逐字稿'))
  assert.deepEqual(received,[['story-0']])
  for (const input of picker.findAllByType('input').slice(1)) await act(()=>input.props.onChange())
  await click(button(root,'生成回答逐字稿'))
  assert.deepEqual(received.slice(1),[['story-1'],['story-2']])
})
