import assert from 'node:assert/strict'
import test from 'node:test'
import { act, createElement } from 'react'
import { create } from 'react-test-renderer'
import { runnerImport } from 'vite'
import { emptyData } from '../src/model.ts'
import { resumePoints } from '../src/resume-points.mjs'
import { answerSkillVersion } from '../src/answer-skill-version.mjs'
import { mergeProfileStories } from '../src/profile-stories.ts'
import { viteOptions } from './load-ui.mjs'
import { sampleModeForTest } from './sample-mode.mjs'

const { module:{ RewriteStory } } = await runnerImport('./src/rewrite-story.tsx',viteOptions)
const { module:{ exportRecords,parseRecords } } = await runnerImport('./src/record-transfer.ts',viteOptions)
globalThis.IS_REACT_ACT_ENVIRONMENT = true

const source={id:'personal',name:'个人简历.pdf',kind:'pdf',
  text:'实习经历\n青栎工作室｜运营实习生\n• 核对报名登记表，整理漏报商品，联系负责人补报。\n• 设计现场访谈提纲，记录消费者试用体验。'}
const [point,other]=resumePoints(source.text)
const target={company:'青栎',role:'经营分析',jd:'分析报名与经营数据，推进改善。'}
const candidateFacts='我按店铺和商品两个口径分别检查了遗漏。'
const original={id:'edited-original',roleStudyId:'prior-study',edited:true,generatedLanguage:'zh',kind:'internship',
  detail:'我自己修改过的旧稿。',tags:['数据分析'],title:'报名项目',
  evidence:{sourceId:source.id,quote:point.text,start:point.start,end:point.end}}

async function mount(t,{available=true,active=false,record=original}={}) {
  t.after(sampleModeForTest(false))
  localStorage.setItem('interviewloop.ai.permission.v1.server','allowed')
  const study={...target,id:'prior-study',language:'zh',portraitSourceId:source.id,
    competencies:[{name:'数据分析',quote:target.jd}],storyIds:active ? [original.id,'another'] : ['another'],
    behavioral:[{id:'first',question:'如何解决难题？',script:'本人保存的回答。',experienceId:original.id}]}
  let data={...emptyData(),sources:[source],profile:{sourceId:source.id,targetInterviewId:'custom',target,experiences:[record],studies:[study]}}
  let created,tree
  const save=async update=>{data=update(data);return true}
  await act(()=>{tree=create(createElement(RewriteStory,{original:record,point,target,source,study,language:'zh',available,
    save,onSaved:key=>{created=key}}))})
  t.after(()=>act(()=>tree.unmount()))
  const click=async(waitForCompletion=true)=>{
    await act(async()=>{tree.root.findByType('button').props.onClick()})
    if (waitForCompletion) {
      for (let i=0;i<200 && tree.root.findByType('button').props.disabled;i++)
        await act(()=>new Promise(resolve=>setTimeout(resolve,5)))
      assert.ok(!tree.root.findByType('button').props.disabled)
    }
  }
  return {tree,click,save,created:()=>created,data:()=>data}
}

function output(p=point) {
  return Response.json({output:{experiences:[{kind:'internship',title:'青栎报名核对',detail:'我先对齐两份登记表所用的商品标识，再逐项核对。',
    tags:['数据分析'],quote:p.text,sourceStart:p.start,sourceEnd:p.end}]}})
}

for(const active of [false,true]) test('rewriting an '+(active?'active':'archived')+' personal story keeps the original, its edits and linked materials',async t=>{
  const view=await mount(t,{active})
  let input
  const network=t.mock.method(globalThis,'fetch',async (url,init)=>{
    assert.ok(url.endsWith('/profile/extract'))
    input=JSON.parse(init.body).input
    return output()
  })
  await act(()=>view.tree.root.findByType('textarea').props.onChange({target:{value:candidateFacts}}))
  await view.click()
  assert.equal(network.mock.callCount(),1)
  assert.deepEqual(input.selectedPoints,[{start:point.start,end:point.end}])
  assert.equal(input.rewriteSelectedPoint,true)
  assert.equal(input.rewriteFocus,original.evidence.quote)
  assert.equal(input.candidateFacts,candidateFacts)
  assert.equal(input.text,source.text)
  assert.equal(input.jd,target.jd)
  assert.deepEqual(input.competencies,['数据分析'])
  assert.ok(!JSON.stringify(input).includes(original.detail))
  const data=view.data(),copy=data.profile.experiences[1]
  assert.deepEqual(data.profile.experiences[0],original)
  assert.equal(copy.id,view.created())
  assert.notEqual(copy.id,original.id)
  assert.deepEqual(copy.evidence,original.evidence)
  assert.equal(copy.writerVersion,answerSkillVersion)
  assert.equal(copy.rewrittenFromId,original.id)
  assert.equal(copy.candidateFacts,candidateFacts)
  assert.deepEqual(data.profile.studies[0].storyIds,active?[copy.id,'another']:['another'])
  assert.equal(data.profile.studies[0].behavioral[0].experienceId,original.id)
  assert.equal(data.profile.studies[0].behavioral[0].script,'本人保存的回答。')
  const restored=parseRecords(exportRecords(data)).profile.experiences
  assert.deepEqual(restored,[original,copy])
})

test('an outdated archive quotation falls back to the selected original bullet',async t=>{
  const record={...original,evidence:{...original.evidence,quote:other.text}}
  const view=await mount(t,{record})
  let request
  t.mock.method(globalThis,'fetch',async(url,init)=>{request=JSON.parse(init.body).input;return output()})
  await view.click()
  assert.deepEqual(request.selectedPoints,[{start:point.start,end:point.end}])
  assert.ok(!Object.hasOwn(request,'rewriteFocus'))
  assert.ok(view.created())
})

test('a different bullet or a provider failure cannot overwrite a historical script',async t=>{
  const view=await mount(t)
  const calls=[]
  t.mock.method(globalThis,'fetch',async(url,init)=>{
    calls.push(JSON.parse(init.body).input)
    return calls.length===1 ? output(other) : Response.json({error:'model_refused'},{status:422})
  })
  for(let index=0;index<2;index++){
    await view.click()
    assert.equal(view.tree.root.findAllByProps({role:'alert'}).length,1)
    assert.equal(view.created(),undefined)
    assert.deepEqual(view.data().profile.experiences,[original])
  }
  assert.ok(calls.every(input=>!Object.hasOwn(input,'candidateFacts')))
})

test('a changed active role cannot receive a delayed single-point rewrite',async t=>{
  const view=await mount(t)
  let respond
  t.mock.method(globalThis,'fetch',()=>new Promise(resolve=>{respond=resolve}))
  await view.click(false)
  for (let i=0;i<200 && !respond;i++) await act(()=>new Promise(resolve=>setTimeout(resolve,5)))
  assert.ok(respond)
  await view.save(current=>({...current,profile:{...current.profile,target:{...target,role:'另一岗位'}}}))
  await act(async()=>{respond(output());await new Promise(resolve=>setTimeout(resolve,0))})
  assert.equal(view.created(),undefined)
  assert.deepEqual(view.data().profile.experiences,[original])
})

test('a disconnected personal profile offers settings and keeps the archive intact',async t=>{
  const view=await mount(t,{available:false})
  assert.equal(view.tree.root.findAllByType('button').length,0)
  assert.equal(view.tree.root.findByType('a').props.href,'/settings#ai-connection')
  assert.deepEqual(view.data().profile.experiences,[original])
})

test('new ranking protects legacy unedited drafts and prior single-point rewrites',()=>{
  const old={...original,edited:false}
  const rewritten={...old,id:'point-copy',writerVersion:answerSkillVersion,candidateFacts,rewrittenFromId:old.id}
  const fresh={...old,id:'fresh-recommendation',detail:'本轮生成的新逐字稿。',writerVersion:answerSkillVersion}
  assert.deepEqual(mergeProfileStories([old],[fresh],source.text,source,[point]),[old,fresh])
  assert.deepEqual(mergeProfileStories([old,rewritten],[fresh],source.text,source,[point]),[old,rewritten,fresh])
})
