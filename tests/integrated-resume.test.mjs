import test from 'node:test'
import assert from 'node:assert/strict'
import {runnerImport} from 'vite'
import {act,createElement} from 'react'
import {create} from 'react-test-renderer'
import {resumePoints} from '../src/resume-points.mjs'
import {viteOptions} from './load-ui.mjs'
import {sampleModeForTest} from './sample-mode.mjs'

const load=async file=>(await runnerImport('./src/'+file,viteOptions)).module
const {integratedResumeText, integratedResumeId}=await load('resume-catalog.ts')
const {createSampleWorkspace}=await load('sample-workspace.ts')
const {sampleAiResponse,samplePrepCounterpart}=await load('demo-ai.ts')
const {sampleTarget,sampleResumeText}=await load('demo-data.ts')
const {integratedTarget}=await load('sample-roles.ts')
const {integratedInterviewId}=await load('profile-role.ts')
const {recipes}=await load('coaching-recipes.ts')
const {RolePractice}=await load('role-practice.tsx')
const {PrepareWorkspace}=await load('prepare.tsx')
const source={id:integratedResumeId,name:'示例简历2（整合营销）',kind:'paste',text:integratedResumeText}
const oldPersona=/林禾|酷狗|奥美|蔚来|腾讯|Ogilvy|NIO|Kugou|Lin He|TCL/iu

test('second résumé goes from actual role generation to a cited project question with no service',async t=>{
  t.after(sampleModeForTest())
  globalThis.IS_REACT_ACT_ENVIRONMENT=true
  t.mock.method(globalThis,'fetch',()=>{throw Error('unexpected network request')})
  let data=createSampleWorkspace()
  data={...data,sources:[...data.sources.filter(s=>s.id!==source.id),source],profile:{...data.profile,sourceId:source.id,target:integratedTarget,targetInterviewId:integratedInterviewId}}
  const interview=()=>data.interviews.find(row=>row.id===data.profile.targetInterviewId)
  let tree,view
  const save=async change=>{data=change(data);tree.update(view());return true}
  view=()=>createElement(RolePractice,{data,target:interview(),source,save,available:false})
  await act(()=>{tree=create(view())})
  t.after(()=>act(()=>tree.unmount()))
  for(let i=0;i<100 && !data.profile.studies?.length;i++) await act(async()=>{await new Promise(resolve=>setTimeout(resolve,5))})
  const button=label=>tree.root.find(node=>node.type==='button' && node.children.includes(label))
  await act(async()=>{await button('生成岗位匹配经历与宝洁八大问').props.onClick()})
  const study=data.profile.studies.find(row=>row.portraitSourceId===source.id)
  assert.equal(study.behavioral.length,8)
  assert.equal(study.storyIds.length,3)
  assert.ok(study.competencies.every(row=>source.text.includes(row.resumeQuote)))
  const sources = new Set([...study.storyIds,...(study.behavioralSources ?? []).map(row=>row.id)])
  assert.ok(study.behavioral.every(row=>sources.has(row.experienceId) && row.script.length>250 && row.alternatives?.some(alt=>alt.experienceId!==row.experienceId && sources.has(alt.experienceId))))
  assert.doesNotMatch(JSON.stringify(study.behavioral),oldPersona)
  const previous=Object.getOwnPropertyDescriptor(globalThis,'location')
  Object.defineProperty(globalThis,'location',{configurable:true,value:new URL('https://example.test/#project-cases')})
  t.after(()=>previous?Object.defineProperty(globalThis,'location',previous):delete globalThis.location)
  view=()=>createElement(PrepareWorkspace,{data,interview:interview(),save,aiAvailable:false})
  await act(()=>tree.update(view()))
  const picks=tree.root.findByProps({className:'prep-story-picker'}).findAllByProps({type:'checkbox'})
  assert.equal(picks.length,3)
  await act(()=>picks[1].props.onChange())
  await act(async()=>{await button('生成回答逐字稿').props.onClick()})
  await act(async()=>{await button('加入准备题库').props.onClick()})
  const card=interview().prep.at(-1)
  assert.equal(card.section,'cases')
  assert.ok(card.evidence.some(ref=>ref.sourceId===study.storyIds[1] && source.text.includes(ref.quote)))
  assert.doesNotMatch(JSON.stringify(card),oldPersona)
  assert.equal(globalThis.fetch.mock.callCount(),0)
})

test('selected second résumé spans and localized prep stay grounded across both languages',()=>{
  const points=resumePoints(integratedResumeText)
  assert.equal(points.length,4)
  const {experiences}=sampleAiResponse('profile/extract',{format:'star',text:integratedResumeText,selectedPoints:[points[3]]})
  assert.equal(experiences.length,1)
  assert.equal(experiences[0].quote,points[3].text)
  const input={...integratedTarget,format:'spoken-v4',recipe:'long',resume:source,experiences:[]}
  const {items:[content]}=sampleAiResponse('prepare/intro',input)
  assert.match(content.script,/许澄/u)
  assert.match(content.script,/海外整合营销培训生/u)
  assert.doesNotMatch(content.script,oldPersona)
  assert.ok(content.evidence.every(ref=>(ref.sourceId==='jd'?integratedTarget.jd:source.text).includes(ref.quote)))
  const en=samplePrepCounterpart({section:'intro'},{origin:'generated',sampleReference:true,language:'zh',content,text:content.script},'en')
  assert.match(en.script,/Xu Cheng/u)
  assert.throws(()=>sampleAiResponse('prepare/intro',{...input,resume:{...source,text:source.text+'个人编辑'}}),/sample_mismatch/u)
})

test('every second-role offline direction quotes its own JD and rejects a mismatched CV',()=>{
  const experiences=sampleAiResponse('profile/extract',{...integratedTarget,format:'star',text:source.text}).experiences
    .map((item,i)=>({...item,id:'story-'+i}))
  for (const language of ['zh','en']) {
    const portrait=sampleAiResponse('profile/portrait',{...integratedTarget,resumeText:source.text},language).competencies
    assert.equal(portrait.length,4)
    assert.ok(portrait.every(row=>integratedTarget.jd.includes(row.quote) && source.text.includes(row.resumeQuote)))
    for (const [section,directions] of Object.entries(recipes)) for(const {id:recipe} of directions) {
      const payload={...integratedTarget,format:'spoken-v4',recipe,experiences:section==='cases'?experiences:[],
        resume:['intro','motivation'].includes(section)?source:undefined,caseId:experiences[0].id}
      const card=sampleAiResponse('prepare/'+section,payload,language).items[0]
      assert.doesNotMatch(JSON.stringify(card),oldPersona)
      assert.ok(card.evidence.some(ref=>ref.sourceId==='jd' && integratedTarget.jd.includes(ref.quote)))
      assert.ok(card.evidence.every(ref=>ref.sourceId!=='jd' || !sampleTarget.jd.includes(ref.quote)))
      const next=sampleAiResponse('prepare/'+section,{...payload,existingQuestions:[card.question],expand:true},language).items[0]
      assert.notEqual(next.question,card.question)
      const other=samplePrepCounterpart({section},{origin:'generated',sampleReference:true,language,content:card,text:card.script},language==='en'?'zh':'en')
      assert.ok(other)
    }
  }
  for (const [target,resume] of [[sampleTarget,source.text],[integratedTarget,sampleResumeText]]) {
    assert.throws(()=>sampleAiResponse('profile/portrait',{...target,resumeText:resume}),/sample_mismatch/u)
    assert.throws(()=>sampleAiResponse('profile/extract',{...target,text:resume,format:'star'}),/sample_mismatch/u)
    assert.throws(()=>sampleAiResponse('prepare/intro',{...target,format:'spoken-v4',recipe:'long',resume:{id:'invalid',text:resume},experiences:[]}),/sample_mismatch/u)
  }
  assert.throws(()=>sampleAiResponse('profile/behavioral',{...sampleTarget,experiences}),/sample_mismatch/u)
})

test('both rehearsal lengths use only the selected second candidate deck and keep first-candidate sessions separate',async t=>{
  const {renderToStaticMarkup}=await import('react-dom/server')
  const {SampleMock}=await load('sample-mock.tsx')
  t.after(sampleModeForTest())
  const descriptor=Object.getOwnPropertyDescriptor(globalThis,'sessionStorage')
  t.after(()=>descriptor?Object.defineProperty(globalThis,'sessionStorage',descriptor):delete globalThis.sessionStorage)
  for (const mode of ['quick','full']) {
    const length=mode==='quick'?5:10
    for (const language of ['zh','en']) {
      const titles=new Set()
      for(let i=0;i<length;i++) {
        const state={id:'integration-test',mode,answers:Array(i).fill('practice'),draft:'current',comparing:true}
        Object.defineProperty(globalThis,'sessionStorage',{configurable:true,value:{getItem(key) {
          if (key==='interviewloop.mock.example.integrated-v2.'+mode) return JSON.stringify(state)
          return key.includes('.enterprise-') ? JSON.stringify({...state,draft:'old-candidate-draft'}) : null
        }}})
        const page=renderToStaticMarkup(createElement(SampleMock,{integrated:true,mode,language,close(){}}))
        assert.doesNotMatch(page,oldPersona)
        assert.doesNotMatch(page,/old-candidate-draft/u)
        if (!i) assert.match(page,/许澄|Xu Cheng/u)
        titles.add(page.match(/<h2>(.*?)<\/h2>/u)?.[1])
      }
      assert.equal(titles.size,length)
    }
  }
})

test('an overseas rehearsal from the previous edition keeps the saved text with its original question', async t => {
  t.after(sampleModeForTest())
  const {renderToStaticMarkup}=await import('react-dom/server')
  const {SampleMock}=await load('sample-mock.tsx')
  const descriptor=Object.getOwnPropertyDescriptor(globalThis,'sessionStorage')
  t.after(()=>descriptor?Object.defineProperty(globalThis,'sessionStorage',descriptor):delete globalThis.sessionStorage)
  const previous={id:'previous',mode:'quick',answers:['之前的介绍','之前的经历'],draft:'我当时选择增加曝光',comparing:true}
  Object.defineProperty(globalThis,'sessionStorage',{configurable:true,value:{getItem(key) {
    return key==='interviewloop.mock.example.integrated-v1.quick'?JSON.stringify(previous):null
  }}})
  const markup=renderToStaticMarkup(createElement(SampleMock,{mode:'quick',language:'zh',integrated:true,close(){}}))
  const [current,archive]=markup.split('<details>')
  assert.doesNotMatch(current,/增加曝光|会员广告/u)
  assert.match(archive,/扩大会员广告曝光/u)
  assert.match(archive,/我当时选择增加曝光/u)
})
