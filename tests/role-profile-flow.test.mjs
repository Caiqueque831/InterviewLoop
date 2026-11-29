import assert from 'node:assert/strict'
import test from 'node:test'
import {act, createElement} from 'react'
import {create} from 'react-test-renderer'
import {runnerImport} from 'vite'
import {emptyData} from '../src/model.ts'
import {portraitVersion, resumeRevision} from '../src/profile-role.ts'
import {resumePoints} from '../src/resume-points.mjs'
import {viteOptions} from './load-ui.mjs'
import {sampleModeForTest} from './sample-mode.mjs'

const {module:{RolePractice}}=await runnerImport('./src/role-practice.tsx',viteOptions)
globalThis.IS_REACT_ACT_ENVIRONMENT=true

test('changing report language retains the same résumé point while generating the new language portrait', async t => {
  t.after(sampleModeForTest())
  const {module:{createSampleWorkspace}} = await runnerImport('./src/sample-workspace.ts', viteOptions)
  let data = createSampleWorkspace(), tree
  const source = data.sources[0], target = data.interviews[0]
  const save = async change => { data = change(data); tree.update(view()); return true }
  const view = () => createElement(RolePractice, { data, target, source, available:false, save })
  const waitForPortrait = async language => {
    const ready = () => data.profile.studies?.some(study => study.language === language && study.competencies.length)
    for (let i = 0; !ready() && i < 100; i++) await act(async () => { await new Promise(resolve => setTimeout(resolve, 5)) })
    assert.ok(ready())
  }
  const points = () => tree.root.findAllByProps({ type:'checkbox' })
  await act(() => { tree = create(view()) })
  t.after(() => act(() => tree.unmount()))
  await waitForPortrait('zh')
  const disclosure = () => tree.root.findByProps({className:'profile-portrait portrait-overview'})
  const closed = {open:false}
  await act(() => disclosure().props.onToggle({target:closed,currentTarget:closed}))
  await act(() => tree.root.find(node => node.type === 'button' && node.children.includes('清空选择')).props.onClick())
  await act(() => points()[1].props.onChange())
  const before = points().map(input => input.props.checked)
  assert.equal(before.filter(Boolean).length, 1)
  assert.equal(disclosure().props.open,false)
  await act(() => {
    data = { ...data, settings:{ ...data.settings, reportLanguage:'en' } }
    tree.update(view())
  })
  await waitForPortrait('en')
  assert.equal(disclosure().props.open,true)
  assert.deepEqual(points().map(input => input.props.checked), before)
})

test('behavioral generation scans only selected résumé passages and stores additional projects separately from the featured three', async t=>{
  t.after(sampleModeForTest(false))
  localStorage.setItem('interviewloop.ai.permission.v1.server','allowed')
  const target={role:'运营管理',jd:'分析库存和调拨情况。'}
  const quotes=['我核对两仓库存。','我跟踪调拨记录。','我复核门店接货。','我与志愿者协调书市的领取时间。','我对照七份试验材料检查编码。']
  const source={id:'resume',kind:'paste',text:quotes.join('\n'),name:'履历'}
  const stories=quotes.slice(0,3).map((quote,i)=>({id:'work-'+i,title:'库存案例'+i,kind:'internship',detail:'我负责相关库存工作。'+quote,tags:['数据分析'],evidence:{sourceId:'resume',quote}}))
  const study={id:'study',...target,language:'zh',competencies:[{name:'数据分析',quote:target.jd}],portraitSourceId:source.id,portraitSourceRevision:resumeRevision(source.text),portraitVersion,
    storyIds:stories.map(story=>story.id),behavioral:[]}
  let data=emptyData(),tree
  data={...data,sources:[source],profile:{experiences:stories,sourceId:source.id,target,targetInterviewId:'custom',studies:[study]}}
  const selected=resumePoints(source.text).slice(0,4).map(({start,end})=>({start,end})), batches=[]
  const response=output=>Response.json({output})
  t.mock.method(globalThis,'fetch',async(url,init)=>{
    const input=JSON.parse(init.body).input
    if (url.endsWith('/portrait')) return response({competencies:study.competencies})
    if (url.endsWith('/extract')) {
      assert.deepEqual(input.selectedPoints,selected)
      return response({experiences:stories.map(({evidence,kind,title,tags,detail})=>({kind,title,tags,detail,quote:evidence.quote}))})
    }
    if (url.endsWith('/behavioral-sources')) {
      assert.equal(input.text,source.text)
      assert.deepEqual(input.selectedPoints,selected)
      return response({sources:[{id:'raw-0',title:'重复项目',kind:'internship',quote:quotes[0]},
        {id:'raw-3',title:'松庭学院 · 活动领书',kind:'project',quote:quotes[3]}]})
    }
    assert.equal(url,'/api/ai/profile/behavioral')
    assert.ok(!JSON.stringify(input).includes(quotes[4]))
    assert.deepEqual(input.experiences.map(row=>row.quote),quotes.slice(0,4))
    batches.push(input.questionIds)
    return response({answers:input.questionIds.map(id=>({id,question:'题目 '+id,experienceId:input.experiences[0].id,script:'我核查库存记录。',
      alternatives:[{experienceId:input.experiences.at(-1).id,script:'我跟志愿者核实了领取安排。'}]}))})
  })
  const view=()=>createElement(RolePractice,{data,target,source,available:true,
    save:async update=>{data=update(data);tree.update(view());return true}})
  await act(async()=>{tree=create(view())})
  t.after(()=>act(()=>tree.unmount()))
  const choices=tree.root.findAllByProps({type:'checkbox'})
  assert.equal(choices.length,5)
  await act(()=>choices[4].props.onChange())
  const button=tree.root.find(node=>node.type==='button' && node.children.includes('生成岗位匹配经历与宝洁八大问'))
  await act(async()=>{await button.props.onClick()})
  // The button starts an asynchronous chain. Wait for the committed state.
  for(let tries=0;tries<100 && data.profile.studies[0].behavioral.length<8;tries++) {
    await act(async()=>{await new Promise(resolve=>setTimeout(resolve,5))})
  }
  assert.equal(batches.length,4)
  assert.equal(batches.flat().length,8)
  const result=data.profile.studies[0]
  assert.equal(result.behavioral.length,8)
  assert.deepEqual(result.storyIds.map(id=>data.profile.experiences.find(row=>row.id===id).evidence.quote),quotes.slice(0,3))
  assert.deepEqual(result.behavioralSources.map(row=>[row.title,row.quote,row.sourceId]),[['松庭学院 · 活动领书',quotes[3],source.id]])
  assert.ok(result.behavioral.every(answer=>answer.alternatives[0].experienceId===result.behavioralSources[0].id))
})


test('the English portrait displays translated source text and keeps the exact quotations in a disclosure', async t => {
  t.after(sampleModeForTest(false))
  const {module:{LanguageContext}} = await runnerImport('./src/locale.ts', viteOptions)
  const target={role:'Service coordinator',jd:'协调区域调度。'}
  const source={id:'r',kind:'paste',name:'cv',text:'青石工作室｜运营实习生\n我核查并调整调度时间。'}
  const row={name:'Execution',quote:target.jd,quoteTranslation:'Coordinate regional dispatch.',
    resumeQuote:'我核查并调整调度时间。',resumeQuoteTranslation:'I reviewed and adjusted dispatch times.',
    resumeOrganization:'青石工作室',resumeOrganizationTranslation:'Qingshi Studio'}
  const study={id:'s',...target,language:'en',competencies:[row],portraitVersion,portraitSourceId:'r',
    portraitSourceRevision:resumeRevision(source.text),storyIds:[],behavioral:[]}
  const data=emptyData()
  data.settings.reportLanguage='en'
  data.sources=[source]
  data.profile={sourceId:'r',experiences:[],target,targetInterviewId:'custom',studies:[study]}
  let tree
  await act(()=>{tree=create(createElement(LanguageContext.Provider,{value:'en'},createElement(RolePractice,{data,target,source,available:false,save:()=>false})))})
  t.after(()=>act(()=>tree.unmount()))
  const card=tree.root.findByProps({className:'portrait-match'})
  const visible=node=>typeof node==='string'?node:node.type==='details'?'':node.children.map(visible).join(' ')
  assert.match(visible(card),/Coordinate regional dispatch/)
  assert.match(visible(card),/Qingshi Studio/)
  assert.match(visible(card),/reviewed and adjusted/)
  assert.doesNotMatch(visible(card),/区域调度|工作室|调整调度/u)
  assert.deepEqual(card.findAllByType('blockquote').map(node=>node.children[0]),[target.jd,row.resumeQuote])
})

test('refreshing a cached whole-bullet portrait keeps the linked practice and replaces its stale translation', async t=>{
  t.after(sampleModeForTest(false))
  localStorage.setItem('interviewloop.ai.permission.v1.server','allowed')
  const target={role:'Analyst',jd:'Analyze commercial opportunities.'}
  const source={id:'cv',kind:'paste',name:'cv',text:'山桐｜分析实习生\n整理回访问卷；分析订单交付所用的时间。'}
  const quote='分析订单交付所用的时间。', start=source.text.indexOf(quote)
  const row={name:'Data analysis',quote:target.jd,resumeQuote:quote,resumeStart:start,resumeEnd:start+quote.length,
    resumeQuoteTranslation:'I analysed order fulfilment times.'}
  const study={id:'cached',...target,language:'en',portraitVersion:'resume-point-matching-v2',portraitSourceId:source.id,
    portraitSourceRevision:resumeRevision(source.text),storyIds:['existing-story'],behavioral:[],
    competencies:[{...row,resumeQuote:'整理回访问卷；'+quote,resumeQuoteTranslation:'An old mixed passage.'}]}
  let data=emptyData(), tree, calls=0
  data.settings.reportLanguage='en'
  data.sources=[source]
  data.profile={sourceId:source.id,target,targetInterviewId:'custom',experiences:[],studies:[study]}
  t.mock.method(globalThis,'fetch',async url=>{
    assert.equal(url,'/api/ai/profile/portrait')
    calls++
    return Response.json({output:{competencies:[row]}})
  })
  const view=()=>createElement(RolePractice,{data,target,source,available:true,
    save:async update=>{data=update(data);tree.update(view());return true}})
  await act(()=>{tree=create(view())})
  t.after(()=>act(()=>tree.unmount()))
  for(let i=0;i<100 && !calls;i++) await act(async()=>{await new Promise(resolve=>setTimeout(resolve,5))})
  const fresh=data.profile.studies[0]
  assert.equal(calls,1)
  assert.equal(fresh.id,study.id)
  assert.equal(fresh.portraitVersion,portraitVersion)
  assert.deepEqual(fresh.storyIds,study.storyIds)
  assert.deepEqual(fresh.competencies,[row])
})

test('an English example workspace can rehearse each selectable point on its own, with its question and reusable answers offline', async t => {
  t.after(sampleModeForTest())
  t.mock.method(globalThis,'fetch',async()=>{throw new Error('Offline example made a network request')})
  const {module:{createSampleWorkspace}}=await runnerImport('./src/sample-workspace.ts',viteOptions)
  let data=createSampleWorkspace(), tree
  data.settings.reportLanguage='en'
  const target=data.interviews[0], source=data.sources[0]
  const update=async change=>{data=change(data);tree.update(view());return true}
  const view=()=>createElement(RolePractice,{data,source,target,available:false,save:update})
  await act(()=>{tree=create(view())})
  t.after(()=>act(()=>tree.unmount()))
  const waitFor=async fn=>{
    for (let i=0;i<100 && !fn();i++) await act(async()=>{await new Promise(resolve=>setTimeout(resolve,5))})
    assert.ok(fn())
  }
  await waitFor(()=>data.profile.studies?.[0]?.competencies.length)
  assert.equal(data.profile.studies[0].language,'en')
  const btn=label=>tree.root.find(node=>node.type==='button' && node.children.includes(label))
  const points=resumePoints(source.text)
  const checkboxRows=()=>tree.root.findAllByProps({type:'checkbox'})
  assert.ok(points.length>0)
  assert.equal(checkboxRows().length,points.length)
  for(const [index,point] of points.entries()){
    await act(()=>btn('清空选择').props.onClick())
    await act(()=>checkboxRows()[index].props.onChange())
    await act(async()=>{btn('生成岗位匹配经历与宝洁八大问').props.onClick(); await new Promise(resolve=>setTimeout(resolve,5))})
    const selectedStory=()=>data.profile.experiences.find(story=>story.evidence.quote===point.text)
    await waitFor(()=>{
      const story=selectedStory()
      const answers=data.profile.studies[0]?.behavioral
      return story && answers?.length===8 && answers.every(answer=>answer.experienceId===story.id)
    })
    const story=selectedStory()
    assert.deepEqual(data.profile.studies[0].storyIds,[story.id])
    assert.ok(story.question && story.followUps.some(probe=>probe.question && probe.answer))
    assert.ok(story.translations.en.question && story.translations.en.followUps[0].answer)
    for(const answer of data.profile.studies[0].behavioral){
      assert.match(answer.script,/^[A-Z]/)
      assert.ok(!answer.alternatives?.length)
    }
  }
})

test('an altered archived sample can switch to the offline résumé in the stories section and retain its edited evidence', async t => {
  t.after(sampleModeForTest())
  t.mock.method(globalThis,'fetch',async()=>{throw new Error('Offline sample contacted a model')})
  const {module:{createSampleWorkspace,sampleResumeId}}=await runnerImport('./src/sample-workspace.ts',viteOptions)
  const {module:{v2SampleResume,sampleResumeText}}=await runnerImport('./src/demo-data.ts',viteOptions)
  let data=createSampleWorkspace(),tree
  const older={...data.sources[0],text:v2SampleResume+'\n我的改写。'}
  data.sources[0]=older
  const edited={id:'saved-edit',title:'我保留的回答',kind:'project',detail:'已修改',tags:[],edited:true,evidence:{sourceId:older.id,quote:'我的改写。'}}
  data.profile.experiences.push(edited)
  const save=async fn=>{data=fn(data);tree.update(view());return true}
  const view=()=>createElement(RolePractice,{key:data.profile.sourceId,data,source:data.sources.find(row=>row.id===data.profile.sourceId),target:data.interviews[0],available:false,save})
  await act(()=>{tree=create(view())})
  t.after(()=>act(()=>tree.unmount()))
  assert.equal(tree.root.findAll(node=>node.type==='p' && node.children.includes('示例参考 · 无需 API Key')).length,0)
  const resumeButton=tree.root.find(node=>node.type==='button' && node.children.includes('使用预置简历，无需 API Key'))
  await act(()=>resumeButton.props.onClick())
  assert.notEqual(data.profile.sourceId,sampleResumeId)
  assert.equal(data.sources.filter(row=>row.text===sampleResumeText).length,1)
  assert.equal(data.sources.find(row=>row.id===older.id).text,older.text)
  assert.ok(data.profile.experiences.some(row=>row===edited))
  for(let i=0;i<100 && !data.profile.studies?.length;i++) await act(async()=>{await new Promise(resolve=>setTimeout(resolve,5))})
  assert.ok(tree.root.find(node=>node.type==='button' && node.children.includes('生成岗位匹配经历与宝洁八大问')))
})

test('creating a new round with a résumé opens its stories and returns to that round even when its JD matches an existing interview', async t => {
  t.after(sampleModeForTest())
  window.matchMedia = () => Object.assign(new EventTarget(), {matches:true})
  const oldHistory = Object.getOwnPropertyDescriptor(globalThis,'history')
  Object.defineProperty(globalThis,'history',{configurable:true,value:{state:null}})
  t.after(() => oldHistory ? Object.defineProperty(globalThis,'history',oldHistory) : delete globalThis.history)
  const {module:{createSampleWorkspace}} = await runnerImport('./src/sample-workspace.ts',viteOptions)
  const {module:{Dashboard, PrepareWorkspace}} = await runnerImport('./tests/chart-views.ts',viteOptions)
  const {module:{selectResume}} = await runnerImport('./src/resume-input.tsx',viteOptions)
  let data = createSampleWorkspace(), tree, render
  const destinations = []
  const original = data.interviews.find(room => room.id === data.profile.targetInterviewId)
  const save = async change => { data = change(data); tree.update(render()); return true }
  const button = name => tree.root.find(node => node.type === 'button' && node.children.includes(name))
  async function show(view) {
    render = view
    await act(() => { if (tree) tree.update(render()); else tree = create(render()) })
  }
  await show(() => createElement(Dashboard,{data,save,navigate:path=>destinations.push(path),onCreated(){}}))
  t.after(() => act(() => tree.unmount()))
  await act(() => tree.root.findByProps({id:'create-interview',type:'button'}).props.onClick())
  const fields = new FormData()
  for (const key of ['company','role','jd']) fields.set(key,original[key])
  t.mock.method(globalThis,'FormData',function () { return fields })
  await act(() => tree.root.findByType('form').props.onSubmit({preventDefault(){},currentTarget:{}}))
  const room = data.interviews.at(-1)
  assert.notEqual(room.id, original.id)
  assert.equal(data.profile.targetInterviewId, room.id)
  assert.deepEqual(destinations, ['/profile#experiences'])
  const source = data.sources.find(row => row.id === data.profile.sourceId)
  data = selectResume(data, source, true)
  assert.equal(data.profile.targetInterviewId, room.id)
  await show(() => createElement(RolePractice,{data,target:room,source,available:false,save}))
  async function until(check) {
    for (let index=0; index<100 && !check(); index++) await act(async () => { await new Promise(resolve => setTimeout(resolve,5)) })
    assert.ok(check())
  }
  const portrait = () => tree.root.findAllByProps({className:'profile-portrait portrait-overview'})[0]
  await until(() => portrait()?.props.open)
  const collapse = () => act(() => {
    const details = {open:false}
    portrait().props.onToggle({target:details,currentTarget:details})
  })
  await collapse()
  await act(() => tree.update(render()))
  assert.equal(portrait().props.open,false)
  await act(() => button('生成岗位匹配经历与宝洁八大问').props.onClick())
  const followUps = () => tree.root.findAllByType('a').find(link => link.props.href?.endsWith('#project-cases'))
  await until(followUps)
  assert.equal(portrait().props.open,false)
  const destination = followUps().props.href
  assert.equal(destination,'/interviews/'+room.id+'/prepare#project-cases')
  await collapse()
  await act(() => button('重新分析岗位').props.onClick())
  await until(() => portrait().props.open)
  const before = Object.getOwnPropertyDescriptor(globalThis,'location')
  Object.defineProperty(globalThis,'location',{configurable:true,value:new URL(destination,'https://example.test')})
  t.after(() => before ? Object.defineProperty(globalThis,'location',before) : delete globalThis.location)
  await show(() => createElement(PrepareWorkspace,{data,interview:room,save,aiAvailable:false}))
  assert.equal(tree.root.findByProps({id:'project-cases'}).type,'section')
  assert.ok(tree.root.findByProps({className:'prep-story-picker'}).findAllByProps({type:'checkbox'}).length > 0)
})
