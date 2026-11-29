import assert from 'node:assert/strict'
import test from 'node:test'
import {act, createElement} from 'react'
import {create} from 'react-test-renderer'
import {runnerImport} from 'vite'
import {emptyData} from '../src/model.ts'
import {portraitVersion, resumeRevision} from '../src/profile-role.ts'
import {answerSkillVersion} from '../src/answer-skill-version.mjs'
import {viteOptions} from './load-ui.mjs'
import {sampleModeForTest} from './sample-mode.mjs'

globalThis.IS_REACT_ACT_ENVIRONMENT = true
const generate = /生成岗位匹配经历与宝洁八大问|继续生成剩余素材/u

function behavioralResponse(url, input) {
  if (url.endsWith('/behavioral-sources')) return Response.json({output:{sources:[]}})
  if (!url.endsWith('/behavioral')) return
  const [primary, alternate] = input.experiences
  return Response.json({output:{answers:input.questionIds.map(id=>({
    id,question:'谈谈你怎样复核票据。',experienceId:primary.id,script:'我核对了票据和登记数据。',
    alternatives:alternate ? [{experienceId:alternate.id,script:'我整理了展台灯具清单。'}] : [],
  }))}})
}

const selectedPoint = '整理体验日的入场登记表，核对遗漏的票据编号，把复核清单交给当班同事。'
const otherPoint = '整理展台灯具清单，记录备用灯的存放位置。'
const source = {id:'personal-document',name:'我的简历.pdf',kind:'pdf',
  text:['实习经历','青栎工作室｜项目实习生','• '+selectedPoint,'• '+otherPoint].join('\n')}
const room = {id:'my-interview',role:'项目运营',company:'个人申请的团队',jd:'核对项目登记数据并交接复核记录。',
  round:'1面',date:'',status:'pending',sourceIds:[],prep:[],review:[],checklist:[]}

async function mount(t, {available=false, portrait=false, remember=true}={}) {
  t.after(sampleModeForTest(false))
  const {module:{RolePractice}} = await runnerImport('./src/role-practice.tsx', viteOptions)
  if (remember) localStorage.setItem('interviewloop.ai.permission.v1.server','allowed')
  const studies = portrait ? [{id:'my-study',role:room.role,company:room.company,jd:room.jd,language:'zh',
    portraitSourceId:source.id,portraitSourceRevision:resumeRevision(source.text),portraitVersion,
    competencies:[{name:'数据分析',quote:room.jd}],storyIds:[],behavioral:[]}] : []
  let data={...emptyData(),sources:[source],interviews:[room],
    profile:{sourceId:source.id,targetInterviewId:room.id,experiences:[],studies}}
  let tree, behavioralTab=false
  const view=()=>createElement(RolePractice,{data,target:room,source,available,save,behavioralTab})
  const save=async update=>{data=update(data);tree.update(view());return true}
  await act(()=>{tree=create(view())})
  t.after(()=>act(()=>tree.unmount()))
  const button=pattern=>tree.root.find(node=>node.type==='button' &&
    node.children.some(child=>typeof child==='string' && pattern.test(child)))
  const setTab=async active=>{behavioralTab=active;await act(()=>tree.update(view()))}
  const reload=async()=>{
    await act(()=>tree.unmount())
    await act(()=>{tree=create(view())})
    return tree
  }
  return {tree, save, button, setTab, reload, data:()=>data}
}

async function waitFor(check) {
  for(let i=0;i<300&&!check();i++) await act(()=>new Promise(resolve=>setTimeout(resolve,10)))
  assert.ok(check())
}

async function click(button, pending=false) {
  await act(async()=>{
    const work=button.props.onClick()
    if (!pending) await work
  })
}

test('a personal résumé without AI links to the connection settings and creates no draft',async t=>{
  const network=t.mock.method(globalThis,'fetch',async()=>{throw new Error('unexpected model request')})
  const {tree,data}=await mount(t)
  assert.equal(tree.root.findAllByProps({type:'checkbox'}).length,2)
  assert.ok(tree.root.findAllByType('a').some(link=>link.props.href==='/settings#ai-connection' && link.children.some(child=>typeof child==='string' && child.includes('连接 AI'))))
  assert.ok(!tree.root.findAllByType('button').some(node=>node.children.some(value=>typeof value==='string' && /简历原文整理|生成岗位匹配经历与宝洁八大问/u.test(value))))
  assert.ok(tree.root.findAllByType('a').some(link=>link.props.href==='/?from=stories#create-interview' && link.children.includes('用此岗位新建面试')))
  assert.deepEqual(data().profile.experiences,[])
  assert.equal(network.mock.callCount(),0)
})

for (const stage of ['portrait','extract']) {
  test('stopping a personal '+stage+' request cancels work without creating source-only drafts',async t=>{
    const calls=[]
    t.mock.method(globalThis,'fetch',(url,{signal})=>{
      calls.push({url,signal})
      return new Promise((_,reject)=>signal.addEventListener('abort',()=>reject(signal.reason),{once:true}))
    })
    const {button,data}=await mount(t,{available:true,portrait:stage==='extract'})
    if(stage==='extract') await click(button(generate),true)
    await waitFor(()=>calls.some(call=>call.url.endsWith('/'+stage)))
    await click(button(/停止生成/u))
    assert.ok(calls[0].signal.aborted)
    assert.deepEqual(data().profile.experiences,[])
    assert.equal(calls.length,1)
  })
}

test('a model failure preserves selection and offers retry without a substitute résumé draft',async t=>{
  const calls=[]
  t.mock.method(globalThis,'fetch',async(url,init)=>{
    const input=JSON.parse(init.body).input
    const behavioral=behavioralResponse(url,input)
    if (behavioral) return behavioral
    calls.push(input)
    if (calls.length===1) return Response.json({error:'model_refused'},{status:422})
    const selected = calls[1].selectedPoints[0]
    return Response.json({output:{experiences:[{kind:'internship',title:'青栎工作室 · 登记复核',detail:'我对照了入场登记表和票据编号。',tags:['数据分析'],quote:selectedPoint,sourceStart:selected.start,sourceEnd:selected.end}]}})
  })
  const {tree,button,data}=await mount(t,{available:true,portrait:true})
  await act(()=>tree.root.findAllByProps({type:'checkbox'})[1].props.onChange())
  await click(button(generate))
  await waitFor(()=>tree.root.findAllByProps({role:'alert'}).length)
  assert.deepEqual(data().profile.experiences,[])
  await click(button(generate))
  await waitFor(()=>data().profile.studies[0].behavioral.length===8)
  assert.deepEqual(calls[0].selectedPoints,calls[1].selectedPoints)
  assert.equal(calls[0].selectedPoints.length,1)
  assert.equal(data().profile.experiences[0].evidence.quote,selectedPoint)
  assert.ok(!data().profile.experiences[0].sourceDraft)
})

test('edited stories keep their ID and text, older bulk and source drafts stay outside recommendations',async t=>{
  const {tree,button,data,save}=await mount(t,{available:true,portrait:true})
  const [edited,old,local]=[
    {id:'edited',edited:true,detail:'本人修改后的描述。',quote:selectedPoint},
    {id:'other',generatedLanguage:'zh',detail:'旧模型输出。',quote:otherPoint},
    {id:'source-draft',sourceDraft:true,detail:selectedPoint,quote:selectedPoint},
  ].map(({quote,...story})=>({...story,kind:'internship',roleStudyId:'my-study',title:'旧标题',tags:[],
    evidence:{sourceId:source.id,quote,start:source.text.indexOf(quote),end:source.text.indexOf(quote)+quote.length}}))
  await act(()=>save(current=>({...current,profile:{...current.profile,experiences:[edited,old,local],
    studies:current.profile.studies.map(st=>({...st,storyIds:[edited.id,old.id,local.id]}))}})))
  let input
  t.mock.method(globalThis,'fetch',async(url,init)=>{
    const request=JSON.parse(init.body).input
    const behavioral=behavioralResponse(url,request)
    if (behavioral) return behavioral
    input=request
    return Response.json({output:{experiences:[{title:'青栎工作室 · 登记核查',kind:'internship',detail:'AI 修改建议',tags:[],quote:selectedPoint}]}})
  })
  await click(button(generate))
  await waitFor(()=>data().profile.studies[0].storyIds.length===1)
  assert.equal(input.selectedPoints.length,2)
  assert.equal(input.coverSelectedPoints,undefined)
  assert.deepEqual(data().profile.studies[0].storyIds,[edited.id])
  assert.deepEqual(data().profile.experiences,[edited,old,local])
  assert.equal(tree.root.findAllByType('a').find(link=>link.props.href?.endsWith('#project-cases')).props.href,
    '/interviews/my-interview/prepare#project-cases')
})

test('one explicit generation first reads the JD when the portrait is missing, then ranks the full selected pool',async t=>{
  const calls=[]
  const {data,button}=await mount(t,{available:true,remember:false})
  t.mock.method(globalThis,'fetch',async(url,init)=>{
    const input=JSON.parse(init.body).input
    calls.push({url,input})
    const behavioral=behavioralResponse(url,input)
    if (behavioral) return behavioral
    if (url.endsWith('/portrait')) return Response.json({output:{competencies:[{name:'沟通协作',quote:room.jd}]}})
    return Response.json({output:{experiences:[{kind:'internship',title:'青栎工作室 · 登记复核',detail:'我核对了登记表和票据。',tags:['沟通协作'],quote:selectedPoint}]}})
  })
  assert.equal(calls.length,0)
  localStorage.setItem('interviewloop.ai.permission.v1.server','allowed')
  await click(button(generate))
  await waitFor(()=>data().profile.studies[0]?.behavioral.length===8)
  assert.deepEqual(calls.map(call=>call.url.split('/').at(-1)),['portrait','extract','behavioral-sources',...Array(4).fill('behavioral')])
  assert.deepEqual(calls[1].input.competencies,['沟通协作'])
  assert.equal(calls[1].input.jd,room.jd)
  assert.equal(calls[1].input.selectedPoints.length,2)
})

test('a successful empty recommendation archives the previous selection; a failed writer keeps it active',async t=>{
  const {data,button,tree}=await mount(t,{available:true,portrait:true})
  let attempts=0
  t.mock.method(globalThis,'fetch',async(url,init)=>{
    const behavioral=behavioralResponse(url,JSON.parse(init.body).input)
    if (behavioral) return behavioral
    attempts++
    if (attempts===1) return Response.json({output:{experiences:[{kind:'internship',title:'青栎工作室 · 登记复核',detail:'我核对了登记表和票据。',tags:['数据分析'],quote:selectedPoint}]}})
    if (attempts===2) return Response.json({output:{experiences:[],omitted:1}})
    if (attempts===3) return Response.json({error:'model_refused'},{status:422})
    return Response.json({output:{experiences:[]}})
  })
  await click(button(generate))
  await waitFor(()=>data().profile.studies[0].behavioral.length===8)
  const original=data().profile.experiences[0]
  assert.deepEqual(data().profile.studies[0].storyIds,[original.id])
  await act(()=>tree.root.findAllByProps({type:'checkbox'})[0].props.onChange())
  await click(button(generate))
  assert.deepEqual(data().profile.studies[0].storyIds,[original.id])
  await click(button(generate))
  assert.deepEqual(data().profile.studies[0].storyIds,[original.id])
  await click(button(generate))
  assert.deepEqual(data().profile.studies[0].storyIds,[])
  assert.equal(data().profile.studies[0].recommendationsRanked,true)
  assert.deepEqual(data().profile.experiences,[original])
  const noEvidence=button(/请更换简历要点/u)
  assert.equal(noEvidence.props.disabled,true)
  await click(noEvidence)
  assert.equal(attempts,4)
  await act(()=>tree.root.findAllByProps({type:'checkbox'})[0].props.onChange())
  assert.equal(button(generate).props.disabled,false)
})

test('ranking the same titled bullet as an archived draft displays the latest writer output and keeps the old text',async t=>{
  const {button,data,save}=await mount(t,{available:true,portrait:true})
  const old={id:'old-generated',kind:'internship',roleStudyId:'my-study',generatedLanguage:'zh',title:'青栎 · 登记复核',
    detail:'旧稿。',tags:[],evidence:{sourceId:source.id,quote:selectedPoint,start:source.text.indexOf(selectedPoint),
      end:source.text.indexOf(selectedPoint)+selectedPoint.length}}
  await act(()=>save(current=>({...current,profile:{...current.profile,experiences:[old],
    studies:current.profile.studies.map(st=>({...st,storyIds:[old.id]}))}})))
  t.mock.method(globalThis,'fetch',async(url,init)=>behavioralResponse(url,JSON.parse(init.body).input) ?? Response.json({output:{experiences:[{
    kind:old.kind,title:old.title,tags:[],detail:'我先把两份清单按票据编号对齐，再查缺项。',quote:selectedPoint
  }]}}))
  await click(button(generate))
  await waitFor(()=>data().profile.studies[0].behavioral.length===8)
  const [original,fresh]=data().profile.experiences
  assert.deepEqual(original,old)
  assert.deepEqual(data().profile.studies[0].storyIds,[fresh.id])
  assert.notEqual(fresh.detail,old.detail)
})

test('stopping the second behavioral batch keeps the first pair and restores its narrowed selection on reload',async t=>{
  const batches=[]
  let blocked, extracts=0, sourceRequests=0
  const {tree,button,data,setTab,reload}=await mount(t,{available:true,portrait:true})
  t.mock.method(globalThis,'fetch',async(url,init)=>{
    const input=JSON.parse(init.body).input
    if (url.endsWith('/extract')) {
      extracts++
      return Response.json({output:{experiences:[{kind:'internship',title:'票据复核',detail:'我核对了票据编号。',tags:[],quote:selectedPoint}]}})
    }
    if (url.endsWith('/behavioral-sources')) sourceRequests++
    if (url.endsWith('/behavioral')) {
      batches.push(input.questionIds)
      if (batches.length===2) {
        blocked=init.signal
        return new Promise((_,reject)=>blocked.addEventListener('abort',()=>reject(blocked.reason),{once:true}))
      }
    }
    return behavioralResponse(url,input)
  })
  await act(()=>tree.root.findAllByProps({type:'checkbox'})[1].props.onChange())
  await click(button(generate),true)
  await waitFor(()=>blocked)
  const completed=data().profile.studies[0].behavioral
  const savedStories=data().profile.experiences
  assert.equal(completed.length,2)
  const progress=()=>tree.root.findByProps({className:'practice-generation-progress'})
  assert.ok(tree.root.findByProps({className:'profile-portrait portrait-overview'}).props.open)
  for (const behavioralTab of [false,true]) {
    await setTab(behavioralTab)
    const strip=progress()
    const status=strip.findByProps({role:'status'})
    assert.ok(status.findAllByType('span').some(node=>node.children.some(text=>typeof text==='string' && text.includes('2/8'))))
    assert.ok(strip.findAllByType('button').some(node=>node.children.includes('停止生成')))
    for (let node=strip;node;node=node.parent) assert.ok(!node.props.hidden)
  }
  await click(button(/停止生成/u))
  assert.equal(blocked.aborted,true)
  assert.deepEqual(data().profile.studies[0].behavioral,completed)
  assert.equal(batches.length,2)
  const refreshed=await reload()
  assert.deepEqual(refreshed.root.findAllByProps({type:'checkbox'}).map(node=>node.props.checked),[true,false])
  await click(button(/继续生成剩余素材/u))
  await waitFor(()=>data().profile.studies[0].behavioral.length===8)
  assert.equal(extracts,1)
  assert.equal(sourceRequests,1)
  assert.deepEqual(batches.slice(2).flat(),['analysis','influence','teamwork','innovation','priorities','learning'])
  assert.deepEqual(data().profile.experiences,savedStories)
  assert.deepEqual(data().profile.studies[0].behavioral.slice(0,2),completed)
})

test('a partially written ranking resumes with only the unfinished résumé points and retains the first script', async t=>{
  const {button,data,tree}=await mount(t,{available:true,portrait:true})
  const extractionInputs=[]
  let scans=0
  t.mock.method(globalThis,'fetch',async(url,init)=>{
    const input=JSON.parse(init.body).input
    if (url.endsWith('/extract')) {
      extractionInputs.push(input)
      const first=extractionInputs.length===1
      return Response.json({output:{
        experiences:[{kind:'internship',title:first?'票据复核':'灯具管理',detail:first?'我复核了票据。':'我清点了备用灯。',tags:[],quote:first?selectedPoint:otherPoint}],
        omitted:first?1:0,
      }})
    }
    if (url.endsWith('/behavioral-sources') && ++scans===1) return Response.json({error:'model_refused'},{status:422})
    return behavioralResponse(url,input)
  })
  await click(button(generate))
  await waitFor(()=>tree.root.findAllByProps({role:'alert'}).length)
  const initial=data().profile.experiences[0]
  assert.equal(initial.evidence.quote,selectedPoint)
  await click(button(generate))
  await waitFor(()=>data().profile.studies[0].behavioral.length===8)
  assert.equal(extractionInputs.length,2)
  const [first,retry]=extractionInputs
  assert.equal(first.selectedPoints.length,2)
  assert.deepEqual(retry.selectedPoints,[first.selectedPoints[1]])
  assert.equal(retry.remainingStoryLimit,1)
  const final=data()
  assert.equal(final.profile.experiences.length,2)
  assert.deepEqual(final.profile.experiences.find(row=>row.id===initial.id),initial)
  assert.deepEqual(final.profile.studies[0].storyIds,final.profile.experiences.map(row=>row.id))
})


for (const completed of [6,8]) {
  test('an existing ranked profile with '+completed+'/8 supported answers reuses its stories and requests only missing answers', async t=>{
    const calls=[]
    t.mock.method(globalThis,'fetch',async(url,init)=>{
      const input=JSON.parse(init.body).input
      calls.push({url,ids:input.questionIds})
      assert.ok(url.endsWith('/behavioral'))
      return behavioralResponse(url,input)
    })
    const {button,data,save,reload}=await mount(t,{available:true,portrait:true})
    const stories=[selectedPoint,otherPoint].map((quote,i)=>{
      const start=source.text.indexOf(quote)
      return {id:'archived-'+i,roleStudyId:'my-study',kind:'internship',title:['登记核对','灯具清点'][i],detail:quote,tags:[],
        generatedLanguage:'zh',...(i ? {edited:true} : {writerVersion:answerSkillVersion}),
        evidence:{sourceId:source.id,quote,start,end:start+quote.length}}
    })
    const ids=['goal','leadership','analysis','influence','teamwork','innovation','priorities','learning']
    const saved=ids.slice(0,completed).map(id=>({id,question:'请分享一个案例。',experienceId:stories[0].id,
      script:'我核对了入场票据。',alternatives:[{experienceId:stories[1].id,script:'我检查了灯具清单。'}]}))
    await act(()=>save(current=>({...current,profile:{...current.profile,experiences:stories,
      studies:current.profile.studies.map(row=>({...row,recommendationsRanked:true,storyIds:stories.map(story=>story.id),behavioral:saved}))}})))
    await reload()
    if (completed===6) {
      const resume=button(/继续生成剩余素材/u)
      assert.equal(resume.props.disabled,false)
      await click(resume)
      assert.deepEqual(calls,[{url:'/api/ai/profile/behavioral',ids:['priorities','learning']}])
    }
    const finished=button(/素材已生成/u)
    assert.equal(finished.props.disabled,true)
    await click(finished)
    assert.equal(calls.length,completed===6?1:0)
    const study=data().profile.studies[0]
    assert.deepEqual(study.behavioral.map(answer=>answer.id),ids)
    assert.deepEqual(study.behavioral.slice(0,completed),saved)
    assert.deepEqual(data().profile.experiences,stories)
  })
}

test('reranking an unproven older selection retains the previous manuscript, answer and personal material', async t=>{
  const {button,data,save}=await mount(t,{available:true,portrait:true})
  const start=source.text.indexOf(selectedPoint)
  const original={id:'previous-ranking',roleStudyId:'my-study',kind:'internship',title:'登记复核',detail:'我核查过入场票据。',
    tags:['数据分析'],generatedLanguage:'zh',writerVersion:answerSkillVersion,
    evidence:{sourceId:source.id,quote:selectedPoint,start,end:start+selectedPoint.length}}
  const material={id:'my-note',title:'我补充的案例',script:'我的补充逐字稿。',experienceId:original.id}
  const oldAnswer={id:'goal',experienceId:original.id,question:'谈谈你设置的目标。',script:'原先的目标回答。',materials:[material]}
  await act(()=>save(current=>({...current,profile:{...current.profile,experiences:[original],
    studies:current.profile.studies.map(row=>({...row,recommendationsRanked:true,storyIds:[original.id],behavioral:[oldAnswer]}))}})))
  const newDetail='我把入场登记表按票据编号排好，再逐行找出遗漏并整理交接清单。'
  const selections=[]
  t.mock.method(globalThis,'fetch',async(url,init)=>{
    const input=JSON.parse(init.body).input
    if (url.endsWith('/extract')) {
      selections.push(input.selectedPoints)
      return Response.json({output:{experiences:[{kind:original.kind,title:original.title,detail:newDetail,tags:original.tags,quote:selectedPoint}]}})
    }
    return behavioralResponse(url,input)
  })
  await click(button(/生成岗位匹配经历与宝洁八大问/u))
  const {experiences,studies:[study]}=data().profile
  assert.equal(selections.length,1)
  assert.deepEqual(selections[0].map(({start,end})=>source.text.slice(start,end)),[selectedPoint,otherPoint])
  assert.deepEqual(experiences.find(row=>row.id===original.id),original)
  assert.equal(study.storyIds.length,1)
  const active=experiences.find(row=>row.id===study.storyIds[0])
  assert.notEqual(active.id,original.id)
  assert.equal(active.detail,newDetail)
  assert.deepEqual(active.evidence,original.evidence)
  const replacement=study.behavioral.find(row=>row.id===oldAnswer.id)
  assert.equal(replacement.experienceId,active.id)
  assert.notEqual(replacement.script,oldAnswer.script)
  assert.deepEqual(replacement.materials,[material])
  assert.deepEqual(study.archivedBehavioral,[oldAnswer])
})

test('only the completed P&G tab can regenerate its eight answers and a stopped refresh keeps earlier scripts', async t=>{
  const {tree,button,data,save,setTab,reload}=await mount(t,{available:true,portrait:true})
  const calls=[]
  let refresh=false, refreshBatches=0, blocked
  t.mock.method(globalThis,'fetch',async(url,init)=>{
    const input=JSON.parse(init.body).input
    calls.push({url,ids:input.questionIds})
    if (!refresh && url.endsWith('/extract')) return Response.json({output:{experiences:[{
      kind:'internship',title:'票据复核',detail:'我复核了票据。',tags:[],quote:selectedPoint,
    }]}})
    if (!refresh && url.endsWith('/behavioral-sources')) return Response.json({output:{sources:[]}})
    assert.equal(url,'/api/ai/profile/behavioral')
    if (refresh && ++refreshBatches===2) {
      blocked=init.signal
      return new Promise((_,reject)=>blocked.addEventListener('abort',()=>reject(blocked.reason),{once:true}))
    }
    return Response.json({output:{answers:input.questionIds.map(id=>({id,question:'谈谈票据复核。',experienceId:input.experiences[0].id,
      script:(refresh?'重新撰写的回答 ':'第一次撰写的回答 ')+id}))}})
  })
  const regen=/重新生成八问推荐素材/u
  const refreshButtons=root=>root.findAllByType('button').filter(node=>node.children.some(child=>typeof child==='string' && regen.test(child)))
  await setTab(true)
  assert.equal(refreshButtons(tree.root).length,0)
  assert.deepEqual(calls,[])
  await setTab(false)
  await click(button(generate))
  const material={id:'note',title:'我的补充',script:'我手写的补充。'}
  await act(()=>save(current=>({...current,profile:{...current.profile,
    studies:current.profile.studies.map(study=>({...study,behavioral:study.behavioral.map((answer,i)=>i?answer:{...answer,materials:[material]})}))}})))
  const original=structuredClone(data().profile.studies[0].behavioral)
  const stories=structuredClone(data().profile.experiences)
  assert.equal(original.length,8)
  refresh=true
  calls.length=0
  assert.equal(refreshButtons(tree.root).length,0)
  await setTab(true)
  await reload()
  assert.ok(!button(regen).props.disabled)
  assert.deepEqual(calls,[])

  await click(button(regen),true)
  await waitFor(()=>blocked)
  await click(button(/停止生成/u))
  assert.equal(blocked.aborted,true)
  const mixed=data().profile.studies[0].behavioral
  assert.deepEqual(mixed.map(row=>row.script),original.map((row,i)=>i<2?'重新撰写的回答 '+row.id:row.script))
  await reload()
  assert.equal(calls.length,2)
  await click(button(/继续生成剩余素材/u))

  const study=data().profile.studies[0]
  const ids=original.map(row=>row.id)
  assert.deepEqual(calls.map(row=>row.url),Array(5).fill('/api/ai/profile/behavioral'))
  assert.deepEqual(calls.map(row=>row.ids),[ids.slice(0,2),ids.slice(2,4),ids.slice(2,4),ids.slice(4,6),ids.slice(6,8)])
  assert.deepEqual(study.behavioral.map(row=>row.script),ids.map(id=>'重新撰写的回答 '+id))
  assert.deepEqual(study.behavioral[0].materials,[material])
  assert.deepEqual(study.archivedBehavioral,original)
  assert.deepEqual(data().profile.experiences,stories)
})
