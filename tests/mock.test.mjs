import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import test from 'node:test'
import { act, createElement, useState } from 'react'
import { create } from 'react-test-renderer'
import { runnerImport } from 'vite'
import { loadChartViews, viteOptions } from './load-ui.mjs'
import { emptyData } from '../src/model.ts'
import { createAiHandler } from '../server/ai.mjs'

const { module: { sampleInterviewId, previousSampleInterviewId } } = await runnerImport('./src/profile-role.ts', viteOptions)
const { MockInterview, VoiceAnswer, StudioGuide, CompanionSettings } = await loadChartViews()
const { module: model } = await runnerImport('./src/mock-data.ts',viteOptions)
globalThis.IS_REACT_ACT_ENVIRONMENT = true

function setup(t) {
  const win = new EventTarget()
  win.addEventListener('interviewloop:confirm', event => { event.preventDefault(); event.detail.resolve(true) })
  const state = new Map()
  const storage = {getItem:k=>state.get(k)??null,setItem:(k,v)=>state.set(k,v),removeItem:k=>state.delete(k)}
  for(const [name,value] of Object.entries({window:win,sessionStorage:storage,localStorage:storage})){
    const old=Object.getOwnPropertyDescriptor(globalThis,name)
    Object.defineProperty(globalThis,name,{value,configurable:true})
    t.after(()=>{if(old)Object.defineProperty(globalThis,name,old);else delete globalThis[name]})
  }
  return win
}
const score = {scores:{relevance:4,structure:3,evidence:2,roleFit:4,clarity:null},evidence:['I measured registrations'],weaknesses:['Give denominator'],suggestions:['Explain the denominator'],missing:[],optimized:'I measured registrations',tags:['data']}

function practiceInterview(id, role, bankSize) {
  const prep = Array.from({length:bankSize}, (_, i) => ({
    id:id+'-'+i, section:'cases', question:'你如何协调项目 '+i+' 的交付？', sourceIds:[], favorite:false, versions:[],
  }))
  return { id,role,company:id,jd:'',round:'1',date:'',status:'preparing',sourceIds:[],prep,checklist:[],review:[] }
}

for(const [mode,count,bankSize] of [['quick',5,0],['full',10,0],['full',10,1],['full',10,12]]) test(mode+' round trip with '+bankSize+' saved questions: adaptive questions, scoring, saved report and one practice action',async t=>{
  setup(t)
  const calls = []
  t.mock.method(globalThis,'fetch',async(url,opts)=>{
    const input=JSON.parse(opts.body).input
    calls.push([url,input])
    const output=url.endsWith('/question')?{question:'Question '+(input.history.length+1)+'?'}:
      url.endsWith('/score')?score:{overview:'Session complete',strength:'Clear account of measurement',practice:'Explain the denominator',focusIndex:0}
    return Response.json({output})
  })
  let data=emptyData(),tree
  const currentFact = 'I compared signed receiving slips with the stock ledger.'
  data.sources.push({id:'chosen-cv',kind:'paste',name:'Current résumé',text:'Contact: candidate@example.test\n\n' + currentFact},
    {id:'older-cv',kind:'paste',name:'Other résumé',text:'I tested warehouse scanners.'})
  data.profile.sourceId = 'chosen-cv'
  data.interviews.push(practiceInterview('unrelated','Legal',3))
  if (bankSize) data.interviews.push({...practiceInterview('campaign team','Marketing',bankSize),jd:'Plan marketing campaigns.'})
  function App(){ const [workspace,set]=useState(data);return createElement(MockInterview,{data:workspace,available:true,navigate:()=>{},save:async transform=>{data=transform(data);set(data);return true}}) }
  await act(()=>{tree=create(createElement(App))})
  const button=part=>tree.root.findAllByType('button').find(b=>b.children.some(c=>typeof c==='string'&&c.includes(part)))
  async function click(b){assert.ok(b);assert.ok(!b.props.disabled);await act(async()=>{await b.props.onClick()})}
  if(mode==='full')await click(tree.root.findAllByType('button').filter(b=>b.props['aria-pressed']!==undefined)[1])
  await act(()=>tree.root.findByType('input').props.onChange({target:{value:'Marketing'}}))
  await act(()=>tree.root.findByType('textarea').props.onChange({target:{value:'Plan marketing campaigns.'}}))
  await click(button('开始第一题'))
  for(let i=0;i<count;i++){
    const bankQuestion=data.mockDraft.plan.bank.find(item=>item.turn===i)
    assert.equal(data.mockDraft.question,bankQuestion?.text ?? 'Question '+(i+1)+'?')
    assert.equal(data.mockDraft.practiceSource,bankQuestion ? 'bank' : 'model')
    const q=tree.root.findByType('textarea')
    await act(()=>q.props.onChange({target:{value:'I measured registrations '+i}}))
    await click(button('提交回答并评分'))
    assert.equal(data.mockDraft.answers.length,i+1)
    if(i<count-1) await click(button('继续下一题'))
  }
  assert.equal(button('继续下一题'),undefined)
  await click(button('结束并查看复盘'))
  assert.equal(data.mockDraft,undefined)
  const report=data.interviews.at(-1)
  assert.equal(report.review.length,count)
  assert.equal(new Set(report.review.map(item=>item.question)).size,count)
  assert.equal(report.review.filter(item=>item.practiceSource==='bank').length,Math.min(5,bankSize))
  assert.equal(calls.filter(c=>c[0].endsWith('/question')).length,count-Math.min(5,bankSize))
  assert.equal(calls.filter(c=>c[0].endsWith('/score')).length,count)
  assert.equal(calls.find(c=>c[0].endsWith('/summary'))[1].turns.length,count)
  for (const [url, input] of calls.filter(([url]) => url.endsWith('/question') || url.endsWith('/score'))) {
    assert.ok(input.resumeEvidence.some(row => row.includes(currentFact)), url)
    assert.doesNotMatch(JSON.stringify(input), /warehouse scanners|candidate@example/)
    if (url.endsWith('/score')) assert.ok(input.priorTurns.length <= 2)
  }
  assert.equal(calls.filter(([url]) => url.endsWith('/score')).at(-1)[1].priorTurns.at(-1).answer,'I measured registrations '+(count-2))
  assert.equal(report.simulation.summary.overview,'Session complete')
  assert.equal(calls.filter(c=>c[0].endsWith('/question')).at(-1)[1].history.length,count-1)
  await click(button('加入练习清单'))
  assert.equal(data.actions[0].reviewItemId,report.review[0].id)
  assert.ok(button('已加入练习').props.disabled)
  await act(()=>tree.unmount())
})

test('bank draws distinct candidate prompts for the selected interview and keeps previous drafts at their original length',()=>{
  const data=emptyData()
  const a=practiceInterview('A','Marketing',3), b=practiceInterview('B','Marketing',1)
  data.interviews.push(a,b)
  a.prep.push({...a.prep[0],id:'copy',question:a.prep[0].question.replace('？','?')}, {...a.prep[0],id:'reverse',section:'questions',question:'贵团队的目标是什么？'})
  assert.equal(model.interviewForPractice(data,'marketing','',''),undefined)
  assert.equal(model.interviewForPractice(data,'Marketing','','B'),b)
  assert.equal(model.interviewForPractice(data,'Sales','','B'),undefined)
  assert.equal(model.newMockPlan('full',a).bank.length,3)
  assert.equal(model.newMockPlan('quick',a).bank.length,0)
  for (const [mode,oldCount] of [['quick',2],['full',5]]) assert.equal(model.draftQuestionCount({mode}),oldCount)
})

test('a mock follows its selected source when the profile switches and drops removed source material', () => {
  const data=emptyData()
  const source={id:'initial',kind:'paste',name:'Résumé',text:'I traced an unsigned delivery slip back to the stockroom.'}
  const other={...source,id:'other',text:'I edited exhibits for the town museum.'}
  data.sources.push(source,other)
  data.profile.sourceId=other.id
  const draft={plan:model.newMockPlan('quick',undefined,source.id)}
  assert.deepEqual(model.mockResumeEvidence(data,draft),[source.text])
  data.sources=[other]
  assert.deepEqual(model.mockResumeEvidence(data,draft),[])
  assert.deepEqual(model.mockResumeEvidence(data,{mode:'quick',answers:[]}),[])
  assert.deepEqual(model.resumeEvidenceForSource({text:'name@example.test\n课程：运筹学、库存管理与统计学。'}), ['课程：运筹学、库存管理与统计学。'])
})

test('growth compares same-day sessions of the same mode and role and leaves unrated axes empty',()=>{
  let data=emptyData()
  for(const [id,mode,role,value] of [['first','quick','Marketing',2],['other','full','Marketing',1],['third','quick','Design',1],['last','quick','Marketing',4]]){
    const item=model.scoredAnswer('Q','I measured registrations',{...score,scores:{...score.scores,evidence:value}},'en')
    data.mockDraft={id,mode,role,jd:'',language:'en',answers:[item]}
    data=model.finishMock(data,id,new Date(2026,10,27,8+data.interviews.length))
  }
  const dims=model.mockComparison(data,data.interviews.at(-1))
  assert.equal(dims.find(d=>d.key==='evidence').delta,2)
  assert.equal(dims.find(d=>d.key==='clarity').value,null)
  assert.equal(model.finishMock(data,'last'),data)
})

test('voice separates live interim text and editable final text and releases the microphone',async t=>{
  const win=setup(t);let r,answer='Opening',aborted=false
  win.SpeechRecognition=class{constructor(){r=this}start(){}stop(){this.onend()}abort(){aborted=true}}
  let tree
  await act(()=>{tree=create(createElement(VoiceAnswer,{question:'Q',language:'en',value:answer,change:s=>answer=s,submit:()=>{},busy:false,available:true}))})
  const buttons=()=>tree.root.findAllByType('button')
  await act(()=>buttons()[0].props.onClick())
  await act(()=>r.onresult({results:[{isFinal:false,0:{transcript:'rough'}}]}))
  assert.equal(answer,'Opening')
  assert.ok(buttons().at(-1).props.disabled)
  await act(()=>r.onresult({results:[{isFinal:true,0:{transcript:'Final sentence.'}}]}))
  assert.equal(answer,'Opening Final sentence.')
  await act(()=>buttons()[0].props.onClick())
  assert.equal(tree.root.findByType('textarea').props.readOnly,false)
  await act(()=>buttons()[0].props.onClick())
  await act(()=>tree.unmount())
  assert.equal(aborted,true)
})

test('dictation preserves partial words and unlocks typing after a dropped recognition session', async t => {
  const win = setup(t)
  let recognizer, answer = 'I checked', tree
  win.SpeechRecognition = class {
    constructor() { recognizer = this }
    start() {}
    abort() {}
  }
  function Editor() {
    const [text, setText] = useState(answer)
    return createElement(VoiceAnswer, { question: 'Q', language: 'en', value: text,
      change: value => { answer = value; setText(value) }, submit() {}, busy: false, available: true })
  }
  await act(() => { tree = create(createElement(Editor)) })
  const click = text => act(() => tree.root.findAllByType('button').find(btn => btn.children.includes(text)).props.onClick())
  const partial = text => act(() => recognizer.onresult({ results: [{ isFinal: false, 0: { transcript: text } }] }))
  await click('开始语音回答')
  await partial('stock')
  const lateResult = recognizer.onresult
  await act(() => recognizer.onerror({ error: 'network' }))
  assert.equal(answer, 'I checked stock')
  assert.equal(tree.root.findByType('textarea').props.readOnly, false)
  await click('开始语音回答')
  await partial('before opening')
  await click('改用键盘')
  await act(() => tree.root.findByType('textarea').props.onChange({ target: { value: answer + '.' } }))
  await act(() => lateResult({ results: [{ isFinal: true, 0: { transcript: 'late replacement' } }] }))
  assert.equal(answer, 'I checked stock before opening.')
  await click('开始语音回答')
  await partial('Then I compared stores.')
  await act(() => recognizer.onend())
  assert.equal(answer, 'I checked stock before opening. Then I compared stores.')
  await act(() => tree.unmount())
})

test('deployed site requests microphone access only for its own origin', () => {
  const headers = readFileSync(new URL('../public/_headers', import.meta.url), 'utf8')
  assert.match(headers, /Permissions-Policy:[^\n]*microphone=\(self\)/)
})

test('question and summary handlers enforce mode length, unique prompts and indexed summary evidence',async t=>{
  let output={question:'How did you measure visits?'}
  const handle=createAiHandler({INTERVIEWLOOP_AI_PROVIDER:'openai',INTERVIEWLOOP_AI_KEY:'test',INTERVIEWLOOP_AI_MODEL:'test'})
  t.mock.method(globalThis,'fetch',async()=>Response.json({choices:[{message:{content:JSON.stringify(output)}}]}))
  const call=(path,input)=>handle(new Request('http://localhost/api/ai/mock/'+path,{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({reportLanguage:'en',input})}))
  const q={role:'Analyst',mode:'quick',jd:'',history:[]}
  assert.equal((await call('question',q)).status,200)
  assert.equal((await call('question',{...q,reservedQuestions:['HOW did you measure visits？']})).status,502)
  assert.equal((await call('question',{...q,preparedQuestions:['HOW did you measure visits？']})).status,502)
  q.history.push({question:output.question,answer:'I counted registrations'})
  assert.equal((await call('question',q)).status,502)
  assert.equal((await call('question',{...q,history:Array(5).fill(q.history[0])})).status,400)
  output={overview:'clear',strength:'specific',practice:'state denominator',focusIndex:1}
  assert.equal((await call('summary',{role:q.role,turns:q.history})).status,502)
  output.focusIndex=9
  assert.equal((await call('summary',{role:q.role,turns:Array(10).fill(q.history[0])})).status,200)
  assert.equal((await call('summary',{role:q.role,turns:Array(11).fill(q.history[0])})).status,400)
  output.focusIndex=0
  assert.equal((await call('summary',{role:q.role,turns:q.history})).status,200)
})

test('one full narrated interview reaches question ten, receives ten evidence-based scores and finishes within proxy limits',async t=>{
  const handle=createAiHandler({INTERVIEWLOOP_AI_PROVIDER:'openai',INTERVIEWLOOP_AI_KEY:'test',INTERVIEWLOOP_AI_MODEL:'test'})
  let output, count=0
  t.mock.method(globalThis,'fetch',async(_url,options)=>{
    count++
    if (JSON.parse(options.body).modalities) return Response.json({choices:[{message:{audio:{data:'YQ=='}}}]})
    return Response.json({choices:[{message:{content:JSON.stringify(output)}}]})
  })
  const call=async(path,input)=>{
    const resp=await handle(new Request('http://localhost/api/ai/'+path,{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({reportLanguage:'en',input})}))
    const payload=await resp.json()
    assert.equal(resp.status,200,JSON.stringify(payload))
    return payload.output
  }
  const history=[]
  for(let i=0;i<10;i++){
    output={question:'How did you evaluate metric '+i+'?'}
    const turn=await call('mock/question',{role:'Analyst',jd:'measure registrations',mode:'full',history,totalQuestions:10})
    await call('speech',{gender:'male',text:turn.question})
    const answer='I compared confirmed registrations from the same two-week period.'
    output={scores:score.scores,sourceRefs:[0],strength:'You used a consistent window.',intent:'Identify whether you made the comparison periods consistent.',
      weaknesses:[],suggestions:['Explain how a registration qualified for inclusion.'],optimized:answer,tags:['data']}
    const rating=await call('review/score',{format:'coached-v2',role:'Analyst',jd:'measure registrations',question:turn.question,answer})
    assert.deepEqual(rating.evidence,[answer])
    history.push({question:turn.question,answer})
  }
  output={overview:'You consistently defined the comparison window.',strength:'You specified when registrations were counted.',practice:'Define which registrations qualify.',focusIndex:9}
  assert.equal((await call('mock/summary',{role:'Analyst',turns:history})).focusIndex,9)
  assert.equal(count,31)
})

test('guide provides four direct links in each workspace and remembers dismissal', async t => {
  setup(t)
  let data = emptyData(), tree
  const props = () => ({data,save:async update=>{data=update(data);return true}})
  await act(()=>{tree=create(createElement(StudioGuide,props()))})
  const links = () => tree.root.findAllByType('a')
  const hrefs = () => links().map(link => link.props.href)
  const guideToggle = () => tree.root.findByProps({className:'guide-toggle'})
  const toggle = () => act(() => guideToggle().props.onClick())
  const materialLabels = () => tree.root.findAllByProps({className:'practice-paths'})
    .flatMap(group=>group.findAllByType('strong').map(label=>label.children[0]))
  assert.equal(guideToggle().props['aria-expanded'],true)
  assert.deepEqual(materialLabels(),['用示例试一场','用我的简历准备'])
  assert.deepEqual(links().map(link => link.children.filter(child => typeof child === 'string').join('')), ['编辑档案','准备面试','模拟面试','复盘面试'])
  assert.deepEqual(hrefs(), ['/profile?from=guide','/#create-interview','/mock?from=guide','/#create-interview'])
  await act(() => links()[2].props.onFocus())
  assert.equal(tree.root.findByProps({className:'guide-caption'}).children[0], '开口练一场模拟面试。')
  await toggle()
  assert.equal(data.settings.guideDismissed,true)
  assert.equal(links().length,0)
  assert.deepEqual(materialLabels(),[])
  assert.equal(tree.root.findAllByProps({className:'guide-caption'}).length,0)
  assert.equal(guideToggle().props['aria-expanded'],false)
  await act(()=>tree.unmount())
  await act(()=>{tree=create(createElement(StudioGuide,props()))})
  assert.deepEqual(materialLabels(),[])
  await toggle()
  assert.deepEqual(materialLabels(),['用示例试一场','用我的简历准备'])
  assert.equal(data.settings.guideDismissed,false)

  data.interviews.push(practiceInterview('regional','区域运营培训生',0))
  await act(() => tree.update(createElement(StudioGuide,props())))
  assert.deepEqual(hrefs(), ['/profile?from=guide','/interviews/regional/prepare','/mock?from=guide','/interviews/regional/review'])
  await act(()=>tree.unmount())
  localStorage.setItem('interviewloop.material-mode','example')
  await act(()=>{tree=create(createElement(StudioGuide,props()))})
  assert.deepEqual(hrefs(), ['/profile?from=guide',`/interviews/${sampleInterviewId}/prepare`,'/mock?from=guide',`/interviews/${sampleInterviewId}/review`])
  await act(()=>tree.unmount())
})

test('first-run requires the job description, saves a role without a company, and prefills the quick drill', async t => {
  const { module: { TargetRoleForm } } = await runnerImport('./src/first-steps.tsx', viteOptions)
  const win = setup(t)
  win.location = { search: '?from=guide' }
  let workspace = emptyData()
  let tree
  let connected = false
  const form = () => createElement(TargetRoleForm, { data: workspace, available: connected,
    save: async update => { workspace = update(workspace); tree.update(form()); return true } })
  await act(() => { tree = create(form()) })
  await act(() => tree.root.findByType('input').props.onChange({target: {value:'Market analyst'}}))
  const description=tree.root.findByType('textarea')
  assert.equal(description.props.required,true)
  assert.equal(tree.root.findByType('button').props.disabled,true)
  await act(() => description.props.onChange({target:{value:'  \n  '}}))
  await act(() => tree.root.findByType('form').props.onSubmit({preventDefault(){}}))
  assert.equal(workspace.profile.target,undefined)
  await act(() => description.props.onChange({target:{value:'  Research customers and evaluate campaigns.  '}}))
  await act(() => tree.root.findByType('form').props.onSubmit({preventDefault(){}}))
  assert.deepEqual(workspace.profile.target,{role:'Market analyst',jd:'Research customers and evaluate campaigns.'})
  assert.equal(tree.root.findByType('a').props.href,'/settings?from=guide#ai-connection')
  connected = true
  await act(() => tree.update(form()))
  assert.equal(tree.root.findByType('a').props.href,'/mock?from=guide')
  sessionStorage.setItem('interviewloop.mock.setup',JSON.stringify({role:'Old role',mode:'full',jd:'Old JD'}))
  await act(() => tree.update(createElement(MockInterview,{data:workspace,available:true,save:async()=>true,navigate:()=>{}})))
  assert.equal(tree.root.findByType('input').props.value,'Market analyst')
  assert.equal(tree.root.findByType('textarea').props.value,'Research customers and evaluate campaigns.')
  assert.equal(tree.root.findAllByType('button').find(b=>b.props['aria-pressed']!==undefined).props['aria-pressed'],true)
  await act(() => tree.unmount())
})

test('read-aloud uses the selected buddy and language, can pause, resume and stop', async t=>{
  const win=setup(t), spoken=[]
  const synth=Object.assign(new EventTarget(),{
    getVoices:()=>[
      {lang:'zh-CN',name:'Microsoft Xiaoxiao',voiceURI:'xf'},{lang:'zh-CN',name:'Microsoft Yunxi',voiceURI:'ym'},
      {lang:'en-US',name:'Microsoft David',voiceURI:'dm'},{lang:'en-US',name:'Microsoft Zira',voiceURI:'zf'}],
    speak(line){spoken.push(line)},cancel(){},pause(){this.paused=true},resume(){this.paused=false},
  })
  win.speechSynthesis=synth
  const original=Object.getOwnPropertyDescriptor(globalThis,'SpeechSynthesisUtterance')
  Object.defineProperty(globalThis,'SpeechSynthesisUtterance',{value:class{constructor(text){this.text=text}},configurable:true})
  t.after(()=>{if(original)Object.defineProperty(globalThis,'SpeechSynthesisUtterance',original);else delete globalThis.SpeechSynthesisUtterance})
  const props={value:'',change(){},submit(){},busy:false,available:true}
  let tree
  const element=(language,gender,question)=>createElement(VoiceAnswer,{...props,language,gender,question})
  await act(()=>{tree=create(element('zh','female','先做了什么？'))})
  const click=async text=>{
    const button=tree.root.findAllByType('button').find(btn=>btn.children.includes(text))
    assert.ok(button,text);await act(async()=>{await button.props.onClick()})
  }
  await click('朗读题目');assert.equal(spoken[0].voice.voiceURI,'xf')
  await click('暂停朗读');assert.equal(synth.paused,true)
  await click('继续朗读');assert.equal(synth.paused,false)
  await click('停止朗读')
  await act(()=>tree.update(element('en','male','What did you do first?')))
  await click('朗读题目');assert.equal(spoken.at(-1).voice.voiceURI,'dm')
  assert.equal(spoken.at(-1).lang,'en-US');assert.equal(spoken.at(-1).text,'What did you do first?')
  await act(()=>tree.unmount())
})

test('settings and mock prefer the newly loaded Xiaoxiao Natural voice, honor overrides and fall back to device speech', async t => {
  const win = setup(t)
  const spoken = []
  const other = {lang:'zh-CN', name:'Microsoft Xiaoyi', voiceURI:'other'}
  const natural = {lang:'zh-CN', name:'Microsoft Xiaoxiao Online (Natural) - Chinese (Mainland)', voiceURI:'natural'}
  const generic = {lang:'zh-CN', name:'Mandarin', voiceURI:'generic'}
  const english = {lang:'en-US', name:'Microsoft Zira', voiceURI:'english'}
  let voices = []
  win.speechSynthesis = Object.assign(new EventTarget(), {
    getVoices:() => voices, speak:line => spoken.push(line), cancel(){},
  })
  t.mock.method(globalThis, 'fetch', async () => assert.fail('An automatic reading must use device speech'))
  const original = Object.getOwnPropertyDescriptor(globalThis, 'SpeechSynthesisUtterance')
  Object.defineProperty(globalThis, 'SpeechSynthesisUtterance', {value:class{}, configurable:true})
  t.after(() => { if(original) Object.defineProperty(globalThis,'SpeechSynthesisUtterance',original); else delete globalThis.SpeechSynthesisUtterance })
  let tree, data = emptyData()
  const settings = () => createElement(CompanionSettings, {data, cloud:true, save:async update => {
    data = update(data); tree.update(settings()); return true
  }})
  const button = label => tree.root.findByType('section').findAllByType('button').find(node => node.children.includes(label))
  const choose = value => act(() => tree.root.findByType('select').props.onChange({currentTarget:{value}}))
  const preview = async () => {
    await act(async () => { await button('试听搭子声音').props.onClick() })
    await act(() => button('停止朗读').props.onClick())
    return spoken.at(-1)
  }
  await act(() => { tree = create(settings()) })
  const defaultLabel = () => tree.root.findByType('select').findAllByType('option')[0].children.join('')
  assert.match(defaultLabel(), /浏览器默认音色/)
  voices = [english, other, {lang:'zh-CN', name:'Microsoft Xiaoxiao Multilingual Online', voiceURI:'multilingual'}, natural]
  await act(() => win.speechSynthesis.dispatchEvent(new Event('voiceschanged')))
  assert.ok(defaultLabel().includes(natural.name))
  assert.equal((await preview()).voice, natural)
  await choose('other')
  assert.equal(data.settings.voices.zh.female, 'other')
  assert.equal((await preview()).voice, other)
  await choose('')
  const mock = voiceURI => createElement(VoiceAnswer, {question:'说说你做的项目。', language:'zh', gender:'female',
    voiceURI, cloud:true, value:'', change(){}, submit(){}, busy:false, available:true})
  const read = async () => {
    const click = label => act(async () => { await tree.root.findAllByType('button').find(node => node.children.includes(label)).props.onClick() })
    await click('朗读题目'); await click('停止朗读')
    return spoken.at(-1)
  }
  await act(() => tree.update(mock(undefined)))
  assert.equal((await read()).voice, natural)
  await act(() => tree.update(mock('other')))
  assert.equal((await read()).voice, other)
  voices = [english, generic]
  assert.equal((await read()).voice, generic)
  voices = []
  assert.equal((await read()).lang, 'zh-CN')
  await act(() => tree.unmount())
})

test('global materials govern mock entry, old links cannot override them, and preset rehearsal makes no AI calls even with a key', async t => {
  const win = setup(t)
  const data = emptyData()
  sessionStorage.setItem('interviewloop.mock.setup', JSON.stringify({role:'Personal analyst',jd:'Needs SQL',material:'example'}))
  let archived = emptyData(), saves = 0, calls = 0, tree
  t.mock.method(globalThis,'fetch',async()=>{calls++;throw new Error('Unexpected model request')})
  const mount = async (globalSample, available, search, workspace = data) => {
    if (tree) await act(()=>tree.unmount())
    localStorage.setItem('interviewloop.material-mode', globalSample ? 'example' : 'personal')
    win.location = {search}
    await act(()=>{tree=create(createElement(MockInterview,{data:workspace,available,save:async change=>{saves++;archived=change(archived);return true},navigate:()=>{}}))})
  }
  const button = label => tree.root.find(node => node.type === 'button' && node.children.includes(label))
  const click = async label => act(async()=>{const b = button(label);assert.ok(!b.props.disabled);await b.props.onClick()})
  const role = () => tree.root.findByType('input')
  await mount(false,false,'?material=sample')
  assert.equal(role().props.value,'Personal analyst')
  assert.equal(button('开始第一题').props.disabled,true)
  await act(()=>role().props.onChange({target:{value:'我的区域运营'}}))
  await mount(true,true,'?from=guide&material=own')
  assert.equal(role().props.value,'市场营销与运营培训生')
  assert.equal(tree.root.findAll(b=>b.type==='button' && b.children.includes('用自己的材料')).length,0)
  await click('开始示例排练')
  for (let index = 0; index < 5; index++) {
    const textarea = tree.root.findByType('textarea')
    await act(()=>textarea.props.onChange({target:{value:'自己的回答 '+index}}))
    await click('对照示例回答')
    assert.equal(tree.root.findAll(node=>node.type==='h3' && node.children.includes('示例参考回答')).length,1)
    await click(index<4 ? '继续下一题' : '完成排练')
  }
  assert.ok(tree.root.find(node=>node.type==='h2' && node.children.includes('排练完成')))
  assert.equal(tree.root.findAllByType('details').length,5)
  assert.equal(saves,1)
  assert.equal(archived.interviews.length,1)
  const rehearsal = archived.interviews[0]
  assert.equal(rehearsal.simulation.preset,true)
  assert.equal(rehearsal.review.length,5)
  assert.equal(rehearsal.review[0].answer,'自己的回答 0')
  const pinned = JSON.parse(sessionStorage.getItem('interviewloop.mock.example.enterprise-v2.quick')).deck
  assert.deepEqual(rehearsal.review.map(turn=>turn.question),pinned.zh.map(turn=>turn.question))
  assert.deepEqual(rehearsal.review.map(turn=>turn.questionTranslations.en),pinned.en.map(turn=>turn.question))
  assert.match(rehearsal.review[1].question,/实习/u)
  assert.match(rehearsal.review[2].question,/识别.*付费/u)
  assert.match(rehearsal.review[3].question,/竞品分析/u)
  assert.match(rehearsal.review[4].question,/新品传播提案/u)
  assert.equal(rehearsal.review[0].scores,undefined)
  assert.equal(rehearsal.review[0].versions[0].sampleReference,true)
  assert.match(rehearsal.review[0].questionTranslations.en, /[a-z]/i)
  assert.equal(data.interviews.length,0)
  assert.equal(calls,0)
  await click('返回练习设置')
  await mount(true,false,'')
  assert.equal(button('开始示例排练').props.disabled,false)
  await act(()=>role().props.onChange({target:{value:'自定义示例岗位'}}))
  assert.equal(button('使用 AI 开始第一题').props.disabled,true)
  await mount(true,true,'')
  assert.equal(role().props.value,'自定义示例岗位')
  assert.equal(button('使用 AI 开始第一题').props.disabled,false)
  assert.equal(calls,0)
  await mount(false,false,'?material=sample')
  assert.equal(role().props.value,'我的区域运营')
  assert.equal(tree.root.findByType('textarea').props.value,'Needs SQL')
  await act(()=>tree.unmount())
})

test('sample mock entry ignores a previous role, cached setup and unrelated mock draft, while explicit personal profile links use the chosen role', async t => {
  const win = setup(t)
  const { module: { createSampleWorkspace, sampleInterviewId } } = await runnerImport('./src/sample-workspace.ts', viteOptions)
  const data = createSampleWorkspace()
  const other = practiceInterview('old-role', 'Personal role', 0)
  data.interviews.push(other)
  data.profile.targetInterviewId = other.id
  data.mockDraft = {id:'old-draft',role:other.role,jd:'private job',language:'zh',question:'Previous interview',answers:[],mode:'full'}
  localStorage.setItem('interviewloop.material-mode','example')
  sessionStorage.setItem('interviewloop.mock.setup.sample', JSON.stringify({role:other.role, jd:'private job',sourceId:other.id}))
  win.location = {search:'?from=guide'}
  let tree
  const props = {data, available:false, save:async () => true, navigate:() => {}}
  await act(() => {tree = create(createElement(MockInterview,props))})
  assert.equal(tree.root.findByType('input').props.value, data.interviews[0].role)
  assert.equal(tree.root.findByType('select').props.value, sampleInterviewId)
  assert.equal(data.mockDraft.id,'old-draft')
  await act(() => tree.unmount())
  localStorage.setItem('interviewloop.material-mode','personal')
  const selected = practiceInterview('other-role','Selected by profile',0)
  win.location = {search:'?interview='+selected.id}
  await act(() => {tree = create(createElement(MockInterview,{...props,data:{...data,mockDraft:undefined,interviews:[other,selected]}}))})
  assert.equal(tree.root.findByType('select').props.value, selected.id)
  assert.equal(tree.root.findByType('input').props.value, selected.role)
  await act(() => tree.unmount())
})

test('main navigation returns to the live interview in the current mode and ignores deleted or foreign targets', async t => {
  setup(t)
  const { module: nav } = await runnerImport('./src/workspace-navigation.ts', viteOptions)
  const records = [practiceInterview('a','First role',0),practiceInterview('b','Second role',0)]
  nav.rememberInterview(false,'prepare','b')
  nav.rememberInterview(false,'review','a')
  assert.equal(nav.resumeDestination(false,'prepare',records),'/interviews/b/prepare')
  assert.equal(nav.resumeDestination(false,'review',records),'/interviews/a/review')
  assert.equal(nav.resumeDestination(false,'prepare',records.slice(0,1)),'/prepare')
  const archived = {...records[1],simulation:{mode:'full',completedAt:'2026-06-01T00:00:00Z'}}
  assert.deepEqual(nav.jobInterviews([records[0],archived,records[1]]),records)
  assert.equal(nav.resumeDestination(false,'prepare',[records[0],archived]),'/prepare')
  assert.equal(nav.resumeDestination(true,'prepare',records),`/interviews/${sampleInterviewId}/prepare`)
  nav.rememberInterview(false,'prepare',null)
  assert.equal(nav.resumeDestination(false,'prepare',records),'/prepare')
})

test('mock history includes full and quick sessions and opens a saved report without losing an ongoing draft', async t => {
  setup(t)
  const real = practiceInterview('real','Company interview',0)
  const finished = (id, mode, date) => model.completedMock({id, mode, role:'Operations', jd:'', language:'zh',
    answers:[model.scoredAnswer(id + ' question','my answer',score,'zh')]},new Date(date))
  const full = finished('full-record','full','2026-03-01T10:00Z')
  const quick = finished('quick-record','quick','2026-03-01T11:00Z')
  const draft = {id:'working',role:'Other role',jd:'',mode:'quick',language:'zh',answers:[],question:'Draft question',startedAt:'2026-03-02'}
  const data = {...emptyData(),interviews:[quick,real,full],mockDraft:draft}
  let tree
  await act(() => {tree=create(createElement(MockInterview,{data,available:false,navigate:()=>{},save:async()=>true}))})
  const history = () => tree.root.findByProps({id:'mock-history'})
  const links = history().findAllByProps({className:'mock-history'})
  assert.equal(links.length,2)
  assert.match(links[0].findByType('small').children.join(''),/极速小测/)
  assert.match(links[1].findByType('small').children.join(''),/完整面试/)
  await act(()=>links[1].props.onClick())
  assert.ok(tree.root.findByProps({className:'card mock-report'}))
  assert.ok(tree.root.findByProps({href:'/interviews/full-record/review'}))
  const resume = tree.root.find(node=>node.type==='button' && node.children.includes('继续进行中的模拟'))
  await act(()=>resume.props.onClick())
  assert.ok(tree.root.find(node=>node.type==='h2' && node.children.includes('Draft question')))
  assert.equal(history().findAllByType('li').length,2)
  assert.strictEqual(data.mockDraft, draft)
  await act(()=>tree.unmount())
})

test('personal reference Q&A uses the active résumé and role, survives failed refresh and discards stale responses', async t => {
  const win = setup(t)
  win.location = {search:'?interview=East+depot'}
  const data = emptyData()
  const role = practiceInterview('East depot', 'Inventory lead', 1)
  role.prep[0].question = 'Which shipment needed a signature?'
  role.jd = 'Improve store replenishment.'
  data.interviews.push(role)
  const fact = 'I compared dispatch records with receiving slips.'
  const alt = 'I traced late deliveries to missing signatures.'
  data.sources = [{id:'cv-a',kind:'paste',name:'First',text:fact}, {id:'cv-b',kind:'paste',name:'Second',text:alt}]
  data.profile.sourceId = 'cv-a'
  const calls = []
  let respond = () => Response.json({output:{turns:Array.from({length:8}, (_, i) => ({
    question:'Where did you start '+(i+1)+'?', answer:'I looked at the dispatch record.', resumeQuote:i<2 ? 'receiving slips' : '',
  }))}})
  t.mock.method(globalThis,'fetch', (url, opts) => {
    assert.equal(url, '/api/ai/mock/reference')
    calls.push({payload:JSON.parse(opts.body),signal:opts.signal})
    return respond()
  })
  const props = {available:true,navigate:()=>{},save:async()=>assert.fail('a reference dialogue must not create a practice record')}
  const page = workspace => createElement(MockInterview,{...props,data:workspace})
  let tree
  await act(()=>{tree=create(page(data))})
  t.after(()=>act(()=>tree.unmount()))
  const button = label => tree.root.findAllByType('button').find(b=>b.children.includes(label))
  const initial = () => button('用我的简历生成模拟问答')
  const refresh = () => button('重新生成模拟问答')
  const downloads = () => tree.root.findAllByType('a').filter(a=>a.props.download)
  assert.equal(initial().props.disabled,false)
  await act(async()=>{await initial().props.onClick()})
  assert.deepEqual(calls[0].payload, {reportLanguage:'zh',input:{role:role.role,jd:role.jd,company:role.company,resumeEvidence:[fact],preparedQuestions:[role.prep[0].question]}})
  assert.equal(downloads().length,1)
  assert.match(decodeURIComponent(downloads()[0].props.href), /Q8\. Where did you start 8\?\n候选人 · I looked at the dispatch record\./)
  assert.equal(tree.root.findAllByType('blockquote').length,2)

  respond = () => Response.json({error:'upstream_failure'},{status:503})
  await act(async()=>{await refresh().props.onClick()})
  assert.equal(tree.root.findAllByProps({role:'alert'}).length,1)
  assert.equal(downloads().length,1)

  let action
  const started = Promise.withResolvers(), pending = Promise.withResolvers()
  respond = () => {started.resolve(); return pending.promise}
  await act(async()=>{action=refresh().props.onClick(); await started.promise})
  const switched = {...data,profile:{...data.profile,sourceId:'cv-b'},settings:{...data.settings, reportLanguage:'en'}}
  await act(()=>{tree.update(page(switched))})
  assert.ok(calls.at(-1).signal.aborted)
  assert.equal(downloads().length,0)
  await act(async()=>{
    pending.resolve(Response.json({output:{turns:[{question:'Stale question?',answer:'Stale answer.',resumeQuote:''}]}}))
    await action
  })
  assert.equal(downloads().length,0)
  assert.equal(tree.root.findAllByType('blockquote').length,0)
  respond = () => Response.json({output:{turns:[{question:'What would you change?',answer:alt,resumeQuote:alt}]}})
  await act(async()=>{await button('Generate a mock Q&A from my résumé').props.onClick()})
  assert.deepEqual(calls.at(-1).payload.input.resumeEvidence,[alt])
  assert.equal(calls.at(-1).payload.reportLanguage,'en')
  assert.match(downloads()[0].props.download,/\.txt$/)
  await act(()=>tree.root.findByType('input').props.onChange({target:{value:'Warehouse analyst'}}))
  assert.equal(downloads().length,0)
  await act(async()=>{await button('Generate a mock Q&A from my résumé').props.onClick()})
  assert.equal(calls.at(-1).payload.input.company,'')
  assert.equal(calls.at(-1).payload.input.role,'Warehouse analyst')
  assert.equal(data.interviews.length,1)
  assert.deepEqual(data.interviews[0].review,[])
})

test('a guided or explicit overseas rehearsal uses its own job, CV, deck, draft and saved history', async t => {
  const win = setup(t)
  localStorage.setItem('interviewloop.material-mode','example')
  const load = async file => (await runnerImport('./src/'+file,viteOptions)).module
  const {createSampleWorkspace} = await load('sample-workspace.ts')
  const {selectSampleRole, integratedResumeId} = await load('resume-catalog.ts')
  const {integratedInterviewId} = await load('profile-role.ts')
  const {integratedTarget} = await load('sample-roles.ts')
  const fetch = t.mock.method(globalThis,'fetch',() => { throw new Error('Unexpected provider request') })
  let data = createSampleWorkspace()
  const original = data.interviews.find(row=>row.id===sampleInterviewId)
  const legacy = {...practiceInterview('retired-user-copy','区域运营培训生',0),company:'雾桥邻里商业'}
  data = {...data,interviews:[...data.interviews,legacy],
    mockDraft:{id:'other-job',role:original.role,jd:original.jd,mode:'quick',language:'zh',answers:[],question:'Unrelated draft',startedAt:'2026-11-28',plan:{bank:[],count:5,resumeSourceId:data.profile.sourceId}}}
  let tree
  function Harness() {
    const [workspace,set] = useState(data)
    return createElement(MockInterview,{data:workspace,available:false,navigate(){},save:async change=>{
      data=change(data);set(data);return true
    }})
  }
  const mount = async search => {
    if (tree) await act(()=>tree.unmount())
    win.location = {search}
    await act(()=>{tree=create(createElement(Harness))})
  }
  const click = label => act(async()=>{await tree.root.find(node=>node.type==='button'&&node.children.includes(label)).props.onClick()})
  const change = id => act(async()=>{await tree.root.findByType('select').props.onChange({target:{value:id}})})
  // An old bookmark can request résumé 2 directly while résumé 1 is still selected in Profile.
  await mount('?interview='+integratedInterviewId)
  t.after(()=>act(()=>tree.unmount()))
  const dropdown = () => tree.root.findByType('select')
  assert.deepEqual(dropdown().findAllByType('option').map(option=>option.props.value), [sampleInterviewId,integratedInterviewId])
  assert.equal(dropdown().props.value, integratedInterviewId)
  assert.equal(tree.root.findByType('textarea').props.value, integratedTarget.jd)
  await click('开始示例排练')
  for(let i=0;i<5;i++) {
    await act(()=>tree.root.findByType('textarea').props.onChange({target:{value:'许澄的练习 '+i}}))
    await click('对照示例回答')
    const text=tree.root.findAllByType('p').flatMap(p=>p.children).filter(x=>typeof x==='string').join('')
    assert.doesNotMatch(text,/林禾|酷狗|奥美|蔚来|区域运营|会员广告/u)
    if (!i) assert.match(text,/许澄/u)
    await click(i<4?'继续下一题':'完成排练')
  }
  const report = data.interviews.find(row=>row.simulation)
  assert.deepEqual([report.role,report.company,report.jd,report.sourceIds],[integratedTarget.role,integratedTarget.company,integratedTarget.jd,[integratedResumeId]])
  assert.equal(data.mockDraft.id,'other-job')
  await click('返回练习设置')
  data = selectSampleRole(data,integratedInterviewId)
  await mount('?from=guide')
  assert.equal(dropdown().props.value,integratedInterviewId)
  const history = tree.root.find(node=>node.type==='button'&&node.props.className==='mock-history')
  await act(()=>history.props.onClick())
  assert.match(tree.root.findByProps({className:'card mock-report'}).findAllByProps({className:'meta'})[0].children.join(''), /海外整合营销/u)
  await click('再练一场')
  // Editing the mock interview's role also updates the pair in the profile.
  data = {...data,mockDraft:undefined}
  await mount('?from=guide')
  await change(sampleInterviewId)
  assert.equal(data.profile.targetInterviewId,sampleInterviewId)
  assert.notEqual(data.profile.sourceId,integratedResumeId)
  await change(integratedInterviewId)
  assert.equal(data.profile.sourceId,integratedResumeId)
  assert.equal(fetch.mock.callCount(),0)
})

test('personal mock setup retires the regional factory JD but preserves a user interview with the same title and employer', async t => {
  const win=setup(t)
  const regional=readFileSync(new URL('../src/legacy-samples/job-description-v3.txt',import.meta.url),'utf8').trim()
  const retired={...practiceInterview('archived-example-copy','区域运营培训生',0),company:'雾桥邻里商业',jd:regional}
  const kept={...retired,id:'my-own-role',jd:'管理门店排班与客户服务。'}
  const data={...emptyData(),interviews:[retired,kept]}
  data.profile.targetInterviewId=retired.id
  sessionStorage.setItem('interviewloop.mock.setup',JSON.stringify({sourceId:retired.id,role:retired.role,jd:retired.jd}))
  win.location={search:'?interview='+retired.id}
  let tree
  await act(()=>{tree=create(createElement(MockInterview,{data,available:false,save:async()=>true,navigate(){}}))})
  t.after(()=>act(()=>tree.unmount()))
  const options=tree.root.findByType('select').findAllByType('option').map(option=>option.props.value)
  assert.deepEqual(options,['',kept.id])
  assert.equal(tree.root.findByType('select').props.value,kept.id)
  assert.equal(tree.root.findByType('textarea').props.value,kept.jd)
})

test('a repurposed interview opens with its personal job even when its old regional mock setup is remembered', async t => {
  setup(t)
  const id = previousSampleInterviewId
  const job = {...practiceInterview(id,'采购专员',0),company:'远山制造',jd:'向生产团队确认交付节奏，协调供应商到货。'}
  const data = {...emptyData(),interviews:[job]}
  data.profile.targetInterviewId = id
  sessionStorage.setItem('interviewloop.mock.setup',JSON.stringify({sourceId:id,role:'区域运营培训生',jd:'旧版职责'}))
  let tree
  await act(()=>{tree=create(createElement(MockInterview,{data,available:false,save:async()=>true,navigate(){}}))})
  t.after(()=>act(()=>tree.unmount()))
  assert.equal(tree.root.findByType('select').props.value,id)
  assert.equal(tree.root.findByType('textarea').props.value,job.jd)
})

test('new questions use the actual rehearsal stage and keep the source out of manager instructions', async t => {
  const handle = createAiHandler({INTERVIEWLOOP_AI_PROVIDER:'openai', INTERVIEWLOOP_AI_KEY:'fixture', INTERVIEWLOOP_AI_MODEL:'fixture'})
  let messages
  t.mock.method(globalThis,'fetch',async (_url,options) => {
    messages = JSON.parse(options.body).messages
    return Response.json({choices:[{message:{content:JSON.stringify({question:'What did you personally hand over? The team result is clear.'})}}]})
  })
  const request = async input => {
    const response = await handle(new Request('http://localhost/api/ai/mock/question',{method:'POST',
      headers:{'Content-Type':'application/json'},body:JSON.stringify({reportLanguage:'en',input})}))
    assert.equal(response.status,200)
    return messages.filter(message=>message.role !== 'user').map(message=>message.content).join('\n')
  }
  const setup = {mode:'quick',role:'Service planner',jd:'Plan service visits.',history:[]}
  assert.match(await request(setup), /no résumé was supplied/iu)
  const evidence = ['I grouped urgent repairs by the symptom a caller reported.']
  assert.match(await request({...setup,resumeEvidence:evidence}), /one supplied résumé entry/u)
  assert.match(await request({...setup,mode:'full'}), /there is no prior interview answer/iu)
  const history = [{question:'How did you group repairs?',answer:'We checked which symptoms prevented use.'}]
  const follow = await request({...setup,history,resumeEvidence:evidence})
  assert.match(follow, /start with the latest answer/iu)
  assert.ok(!follow.includes(history[0].answer))
  assert.deepEqual(JSON.parse(messages.find(message=>message.role==='user').content).history,history)
  assert.match(await request({...setup,history:[{...history[0],answer:' '}]}), /no answer was recorded/iu)
  assert.match(await request({...setup,history,totalQuestions:2}), /this is the last turn/iu)
})

test('generated reference questions permit a paired choice and reject checklists without rewriting wording', async () => {
  const {referenceDialogue} = await import('../server/reference-dialogue.mjs')
  const evidence = 'I checked the weekly receiving slips.'
  const task = referenceDialogue({role:'Planner',jd:'Reconcile shipments.',resumeEvidence:[evidence],preparedQuestions:['What did the warehouse team track?']})
  assert.equal(referenceDialogue({role:'Planner',jd:'   ',resumeEvidence:[evidence]}),undefined)
  const turns = Array.from({length:8},(_,i)=>({question:'Which shipment was yours at stage '+i+'?',
    answer:'I checked the weekly receiving slips.',resumeQuote:i < 2 ? 'receiving slips' : ''}))
  turns[0].question = 'How did responsibility break down between you and the team? Your résumé mentions both.'
  assert.equal(task.check({turns}),true)
  turns[0].question = 'What did the warehouse team track？'
  assert.equal(task.check({turns}),false)
  turns[0].question = "Let's role-play. I'll play the customer. Sell me this service."
  assert.equal(task.check({turns}),false)
  turns[0].question = '假设我现在是你的客户，你当场给我推销一下。'
  assert.equal(task.check({turns}),false)
  turns[0].question = '1. Explain your background.\n2. Give us three reasons to hire you.'
  assert.equal(task.check({turns}),false)
  turns[0].question = 'Who owned the roster? When can you start?'
  assert.equal(task.check({turns}),false)
})


test('standalone rehearsal questions use a new angle on the job, while older session answers retain their original wording',async t=>{
  const load = async file => (await runnerImport('./src/'+file,viteOptions)).module
  const {sampleRehearsalDeck}=await load('sample-rehearsal.ts')
  const {samplePreparationOptions}=await load('sample-preparation.ts')
  const {samplePreparationOptionsEn}=await load('sample-preparation-en.ts')
  const {integratedOptions}=await load('integrated-marketing.ts')
  const {recipes}=await load('coaching-recipes.ts')
  const slots=Object.entries(recipes).flatMap(([section,items])=>items.flatMap(({id})=>
    [0,1,2,3].map(story=>[section,id,story])))
  for(const integrated of [true,false]) for(const lang of ['zh','en']) {
    const prep=slots.flatMap(([section,recipe,story]) => integrated
      ? integratedOptions(section,recipe,story,lang)
      : (lang==='zh'?samplePreparationOptions:samplePreparationOptionsEn)(section,recipe,story))
    const known=new Set(prep.map(card=>model.questionKey(card.question)))
    const deck=sampleRehearsalDeck(integrated,'full',lang)
    assert.equal(new Set(deck.map(card=>card.question)).size,10)
    assert.ok(deck.every(card=>card.script.trim() && !known.has(model.questionKey(card.question))))
    assert.deepEqual(sampleRehearsalDeck(integrated,'quick',lang),deck.slice(0,5))
  }
  setup(t)
  const {renderToStaticMarkup}=await import('react-dom/server')
  const {SampleMock}=await load('sample-mock.tsx')
  for(const integrated of [true,false]) {
    const key='interviewloop.mock.example.'+(integrated?'integrated-v2.':'enterprise-v2.')+'quick'
    sessionStorage.setItem(key,JSON.stringify({id:'original',mode:'quick',deckVersion:3,answers:['old introduction'],draft:'my original reply',comparing:true}))
    const page=renderToStaticMarkup(createElement(SampleMock,{integrated,mode:'quick',language:'zh',close(){}}))
    assert.match(page,integrated?/你做过内容，也做过展会/u:/你为什么想做我们这个市场营销管培生/u)
    assert.match(page,/my original reply/u)
  }
})

test('new mock sessions and reference Q&A require a nonblank JD, including a role imported from an old interview',async t=>{
  let data=emptyData(),tree
  t.after(()=>tree && act(()=>tree.unmount()))
  const win=setup(t)
  const room=practiceInterview('saved-room','仓储主管',2)
  const complete={...practiceInterview('other-room','产品经理',0),jd:'安排产品路线图。'}
  win.location={search:'?interview=other-room'}
  data.interviews=[room,complete]
  data.sources=[{id:'cv',kind:'paste',name:'简历',text:'我协调仓库与门店的到货时间，并核对每周差异。'}]
  data.profile.sourceId='cv'
  const calls=[]
  t.mock.method(globalThis,'fetch',async(url,opts)=>{
    calls.push({url,input:JSON.parse(opts.body).input})
    return Response.json({output:{question:'你如何复核仓储账目？'}})
  })
  const render=()=>createElement(MockInterview,{data,available:true,navigate(){},save:async update=>{data=update(data);tree.update(render());return true}})
  await act(()=>{tree=create(render())})
  const root=tree.root
  const action=label=>root.find(el=>el.type==='button'&&el.children.includes(label))
  const enter=text=>act(()=>root.findByType('textarea').props.onChange({target:{value:text}}))
  const start=()=>action('开始第一题'),reference=()=>action('用我的简历生成模拟问答')
  assert.equal(start().props.disabled,false)
  await act(()=>root.findByType('select').props.onChange({target:{value:room.id}}))
  assert.equal(root.findByProps({className:'mock-jd'}).props.open,true)
  assert.equal(root.findByType('textarea').props.required,true)
  await enter('  \n　')
  assert.equal(start().props.disabled,true)
  assert.equal(reference().props.disabled,true)
  await act(()=>start().props.onClick())
  await act(()=>reference().props.onClick())
  assert.deepEqual(calls,[])
  assert.equal(data.mockDraft,undefined)
  await enter('  核对仓储账目的差异。  ')
  assert.equal(reference().props.disabled,false)
  assert.equal(start().props.disabled,false)
  await act(()=>start().props.onClick())
  assert.equal(data.mockDraft.jd,'核对仓储账目的差异。')
  assert.equal(data.mockDraft.plan.interview.id,room.id)
  assert.equal(data.interviews[0].jd,'')
  assert.equal(calls.length,1)
  assert.equal(calls[0].input.jd,data.mockDraft.jd)
})

test('an in-progress mock without a JD keeps its responses and can continue with its original role',async t=>{
  let data=emptyData(),tree
  t.after(()=>tree && act(()=>tree.unmount()))
  setup(t)
  data.mockDraft={id:'old-in-progress',role:'运营',jd:'',mode:'quick',startedAt:'2025-01-01',language:'zh',answers:[],question:null}
  const calls=t.mock.method(globalThis,'fetch',async()=>Response.json({output:{question:'你会怎样了解门店的经营状况？'}}))
  const render=()=>createElement(MockInterview,{data,available:true,navigate(){},save:async update=>{data=update(data);tree.update(render());return true}})
  await act(()=>{tree=create(render())})
  assert.equal(tree.root.findAllByProps({className:'mock-setup'}).length,0)
  const next=tree.root.find(el=>el.type==='button'&&el.children.includes('继续下一题'))
  assert.equal(next.props.disabled,false)
  await act(()=>next.props.onClick())
  assert.equal(data.mockDraft.id,'old-in-progress')
  assert.equal(data.mockDraft.jd,'')
  assert.ok(data.mockDraft.question)
  assert.equal(calls.mock.callCount(),1)
})
