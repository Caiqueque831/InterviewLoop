import assert from 'node:assert/strict'
import test from 'node:test'
import { readFileSync } from 'node:fs'
import { act, createElement } from 'react'
import { create } from 'react-test-renderer'
import { runnerImport } from 'vite'
import { emptyData } from '../src/model.ts'
import { integratedInterviewId, previousSampleInterviewId, sampleInterviewId } from '../src/profile-role.ts'
import { loadChartViews, viteOptions } from './load-ui.mjs'
import { sampleModeForTest } from './sample-mode.mjs'

const { Dashboard, Insights } = await loadChartViews()
const { module: { InterviewList } } = await runnerImport('./src/interview-list.tsx', viteOptions)
const { module: { sampleTarget, integratedTarget } } = await runnerImport('./src/sample-roles.ts', viteOptions)
const { module: { rememberInterview, resumeDestination } } = await runnerImport('./src/workspace-navigation.ts', viteOptions)
globalThis.IS_REACT_ACT_ENVIRONMENT = true

function room(id, target) {
  return { id, ...target, round:'1面', interviewerRole:'业务面', date:'', status:'preparing',
    sourceIds:[], prep:[], review:[], checklist:[] }
}
const primary = room(sampleInterviewId, sampleTarget)
const second = room(integratedInterviewId, integratedTarget)
const retired = room(previousSampleInterviewId, {company:'雾桥邻里商业',role:'区域运营培训生',jd:'旧版职责'})

function dashboardWindow(t, sample) {
  const restore = sampleModeForTest(sample)
  window.matchMedia = () => Object.assign(new EventTarget(),{matches:true})
  const originalHistory = Object.getOwnPropertyDescriptor(globalThis,'history')
  Object.defineProperty(globalThis,'history',{value:{state:null},configurable:true})
  t.after(()=>originalHistory ? Object.defineProperty(globalThis,'history',originalHistory) : delete globalThis.history)
  return restore
}

test('sample home, guide and new interview form follow the chosen case, with its own radar entry', async t => {
  const restore = dashboardWindow(t,true)
  const opened = []
  const scoredPrimary = {...primary, review:[{id:'consumer-research', question:'如何理解消费者？', answer:'先观察门店。',
    confirmed:true, rubricVersion:'text-v1', scores:{relevance:4,structure:4,evidence:3,roleFit:4,clarity:4},
    evidence:[], versions:[], sampleAssessment:true}]}
  const data = {...emptyData(), interviews:[scoredPrimary,second,retired]}
  const page = selected => createElement(Dashboard, {data:{...data,profile:{...data.profile,targetInterviewId:selected}},
    navigate: route=>opened.push(route), save:async()=>true, onCreated(){} })
  let tree
  await act(()=>{tree=create(page(primary.id))})
  t.after(async()=>{ await act(()=>tree.unmount()); restore() })
  const root=tree.root
  assert.equal(root.findByProps({className:'guide-toggle'}).props['aria-expanded'],true)
  for (const record of [primary,second]) {
    await act(()=>tree.update(page(record.id)))
    assert.deepEqual(root.findByProps({id:'focus-title'}).children,[record.role])
    const destinations=root.findByProps({className:'guide-shortcuts'}).findAllByType('a').map(link=>link.props.href)
    assert.ok(destinations.includes('/interviews/'+record.id+'/prepare'))
    assert.ok(destinations.includes('/interviews/'+record.id+'/review'))
    const scoreLink = root.findByProps({id:'dashboard-radar'}).findByType('a').props.href
    assert.equal(scoreLink,'/interviews/'+record.id+'/review'+(record.id === primary.id ? '#review-consumer-research' : ''))
    await act(()=>root.findByProps({className:'studio-main-action'}).props.onClick())
    assert.equal(opened.at(-1),'/interviews/'+record.id+'/prepare')
  }
  assert.equal(root.findByProps({id:'history-records'}).findAllByType('a').length,2)
  await act(()=>root.find(node=>node.type==='button'&&node.props.id==='create-interview').props.onClick())
  assert.equal(root.findByProps({name:'role'}).props.value,integratedTarget.role)
  assert.equal(root.findByProps({name:'jd'}).props.value,integratedTarget.jd)
})

test('an existing sample opens its profile at the top from the guide and its own preparation from the task card', async t => {
  const restore = dashboardWindow(t,true)
  const opened = [], switched = []
  window.location = {search:'',hash:'',assign:route=>switched.push(route)}
  const base = emptyData()
  const data = {...base, interviews:[{...second,status:'pending'}],
    profile:{...base.profile,sourceId:'second-resume',targetInterviewId:second.id}}
  let tree
  await act(()=>{tree=create(createElement(Dashboard,{data,navigate:route=>opened.push(route),save:async()=>true,onCreated(){}}))})
  t.after(async()=>{await act(()=>tree.unmount());restore()})
  const guide = tree.root.findByProps({className:'home-onboarding'})
  const paths = guide.findByProps({className:'practice-paths'})
  assert.deepEqual(paths.findAllByType('strong').map(label=>label.children[0]),['用示例试一场','用我的简历准备'])
  await act(()=>paths.findAllByType('button')[0].props.onClick())
  assert.deepEqual(switched,['/profile?from=guide'])
  assert.equal(localStorage.getItem('interviewloop.material-mode'),'example')
  await act(()=>tree.root.findByProps({className:'studio-main-action'}).props.onClick())
  assert.deepEqual(opened,['/interviews/'+second.id+'/prepare'])
})

test('retired samples have no archive, review link or bulk selection in the interview list', async t => {
  const opened = []
  const props = {interviews:[primary,second,retired],mode:'review',navigate:path=>opened.push(path),save:async()=>true}
  let tree
  await act(()=>{tree=create(createElement(InterviewList,props))})
  t.after(()=>act(()=>tree.unmount()))
  const root=tree.root, active=root.findByProps({className:'list interview-list'})
  assert.equal(root.findAllByType('details').length,0)
  assert.deepEqual(root.findAllByType('h3').flatMap(row=>row.children),[second.role,primary.role])
  await act(()=>root.findAllByType('article')[0].find(node=>node.type==='button'&&node.children.includes('复盘')).props.onClick())
  assert.deepEqual(opened,['/interviews/'+second.id+'/review'])
  await act(()=>active.find(node=>node.type==='button'&&node.children.includes('多选')).props.onClick())
  await act(()=>active.findAllByType('input')[0].props.onChange())
  assert.deepEqual(active.findByProps({role:'status'}).children,['已选 2 场'])
  await act(()=>tree.update(createElement(InterviewList,{...props,interviews:[retired]})))
  assert.equal(root.findAllByType('article').length,0)
  assert.ok(root.findByProps({className:'card empty'}))
})

test('personal navigation skips an imported factory case while retaining a similarly named job and past mock', async t => {
  const restore = dashboardWindow(t,false)
  const storage = new Map()
  const original = Object.getOwnPropertyDescriptor(globalThis,'sessionStorage')
  Object.defineProperty(globalThis,'sessionStorage',{configurable:true,value:{
    getItem:key=>storage.get(key) ?? null, setItem:(key,value)=>storage.set(key,value),
  }})
  t.after(()=>original ? Object.defineProperty(globalThis,'sessionStorage',original) : delete globalThis.sessionStorage)
  const oldJd = readFileSync(new URL('../src/legacy-samples/job-description-v3.txt',import.meta.url),'utf8')
  const imported = {...retired,id:'imported-example',jd:oldJd}
  const personal = {...imported,id:'my-application',jd:'跟踪自营门店每周销售并和店长确认改善措施。'}
  const mock = {...imported,id:'old-mock',status:'reviewed',simulation:{mode:'full',completedAt:'2026-06-01T00:00:00Z'}}
  const interviews = [personal,mock,imported]
  const data = {...emptyData(),interviews,profile:{...emptyData().profile,targetInterviewId:imported.id}}
  const paths = []
  const navigate = path => paths.push(path)
  rememberInterview(false,'prepare',imported.id)
  assert.equal(resumeDestination(false,'prepare',interviews),'/prepare')
  rememberInterview(false,'review',personal.id)
  assert.equal(resumeDestination(false,'review',interviews),'/interviews/my-application/review')
  let tree
  await act(()=>{ tree=create(createElement(Dashboard,{data,navigate,save:async()=>true,onCreated(){}})) })
  t.after(async()=>{ await act(()=>tree.unmount()); restore() })
  const root = tree.root
  await act(()=>root.findByProps({className:'studio-main-action'}).props.onClick())
  assert.deepEqual(paths,['/interviews/my-application/prepare'])
  assert.equal(root.findByProps({className:'guide-toggle'}).props['aria-expanded'],true)
  const guide = root.findByProps({className:'guide-shortcuts'}).findAllByType('a').map(link=>link.props.href)
  assert.ok(guide.includes('/interviews/my-application/prepare'))
  assert.ok(guide.includes('/interviews/my-application/review'))
  const recent = root.findByProps({id:'history-records'}).findAllByType('a').map(link=>link.props.href)
  assert.deepEqual(recent,['/mock?report=old-mock','/interviews/my-application/prepare'])
  assert.ok(!root.findByProps({id:'dashboard-radar'}).findByType('a').props.href.includes(imported.id))

  await act(()=>tree.update(createElement(InterviewList,{interviews:[personal,imported],mode:'prepare',navigate,save:async()=>true})))
  assert.equal(tree.root.findAllByType('details').length,0)
  const active = tree.root.findByProps({className:'list interview-list'})
  assert.equal(active.findAllByType('article').length,1)
  await act(()=>active.find(node=>node.type==='button'&&node.children.includes('准备')).props.onClick())
  assert.equal(paths.at(-1),'/interviews/my-application/prepare')

  const personalOnOldId = {...personal,id:previousSampleInterviewId,company:'云岭制造',role:'供应链专员',jd:'跟进供应商与每周交期。'}
  await act(()=>tree.update(createElement(InterviewList,{interviews:[personalOnOldId],mode:'review',navigate,save:async()=>true})))
  await act(()=>tree.root.find(node=>node.type==='button'&&node.children.includes('复盘')).props.onClick())
  assert.equal(paths.at(-1),'/interviews/'+previousSampleInterviewId+'/review')
})

test('growth chart opens on the selected sample even before scoring and never mixes archived ratings', async t => {
  const restore = sampleModeForTest(true)
  window.location = {search:'?interview='+retired.id}
  const scored = { id:'active', question:'怎样研究用户？', answer:'观察购买。', confirmed:true, rubricVersion:'text-v1',
    scores:{evidence:4}, evidence:[], versions:[], sampleAssessment:true }
  const archived = {...scored, id:'previous-edition', archivedSampleReview:true, scores:{evidence:1}}
  const data = {...emptyData(), profile:{...emptyData().profile, targetInterviewId:second.id},
    interviews:[{...primary, review:[archived,scored]}, {...second,review:[{...archived,id:'older-second'}]},
      {...retired,status:'reviewed',review:[{...scored,id:'old-room-score'}]}]}
  let tree
  await act(()=>{ tree=create(createElement(Insights,{data,save:async()=>true})) })
  t.after(async()=>{ await act(()=>tree.unmount()); restore() })
  const profile = tree.root.findByProps({className:'ability-profile'})
  const select = profile.findByProps({id:'ability-interview'})
  assert.equal(select.props.value,second.id)
  assert.deepEqual(tree.root.findByProps({className:'insight-totals'}).findAllByType('dd').map(row=>row.children[0]),['0','1','0'])
  assert.deepEqual(select.findAllByType('option').map(row=>row.props.value),[primary.id,second.id])
  assert.equal(profile.findByType('a').props.href,'/interviews/'+second.id+'/review')
  await act(()=>select.props.onChange({target:{value:primary.id}}))
  assert.match(profile.findByProps({'data-dimension':'evidence'}).props['aria-label'],/均分 4.0.*题数 1/)
  const dated = {...data, interviews:[{...data.interviews[0],date:'2027-01-01'},
    {...second,date:'2027-02-01',review:[{...scored,id:'second-active',scores:{evidence:2}}]}]}
  await act(()=>tree.update(createElement(Insights,{data:dated,save:async()=>true})))
  await act(()=>select.props.onChange({target:{value:second.id}}))
  assert.match(profile.findByProps({'data-dimension':'evidence'}).props['aria-label'],/均分 2.0.*上场 —/)
})
