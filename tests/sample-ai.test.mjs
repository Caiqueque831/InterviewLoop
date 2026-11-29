import assert from 'node:assert/strict'
import test from 'node:test'
import { readFileSync } from 'node:fs'
import { act, createElement } from 'react'
import { create } from 'react-test-renderer'
import { runnerImport } from 'vite'
import { viteOptions } from './load-ui.mjs'
import { emptyData } from '../src/model.ts'

const { module: { aiRequest } } = await runnerImport('./src/ai.ts', viteOptions)
const { module: { demoMaterials, demoStories, demoReview, sampleTarget, sampleResumeText } } = await runnerImport('./src/demo-data.ts', viteOptions)
const { module: { integratedTarget } } = await runnerImport('./src/sample-roles.ts', viteOptions)
const { module: { integratedDemoReview, integratedTranscript } } = await runnerImport('./src/sample-integrated-review.ts', viteOptions)
const { module: { transcriptPages, joinTranscriptTurns } } = await runnerImport('./src/transcript.ts', viteOptions)
const { module: { recipes } } = await runnerImport('./src/coaching-recipes.ts', viteOptions)
const { module: { ReviewCard } } = await runnerImport('./src/review-card.tsx', viteOptions)
const { module: { RolePractice } } = await runnerImport('./src/role-practice.tsx', viteOptions)
const { module: { PrepareWorkspace } } = await runnerImport('./src/prepare.tsx', viteOptions)
const sample = (route,input) => aiRequest(route, 'zh', input, false, undefined, true)
const checked = (t) => {
  const fetch = t.mock.method(globalThis, 'fetch', () => { throw Error('offline adapter contacted a service') })
  t.after(() => assert.equal(fetch.mock.callCount(), 0))
}

test('a saved, authorized connection leaves unmodified examples local in all three workspaces, even on a second sample interview', async t => {
  globalThis.IS_REACT_ACT_ENVIRONMENT = true
  const before = ['window', 'localStorage', 'location', 'sessionStorage'].map(key => [key, Object.getOwnPropertyDescriptor(globalThis, key)])
  Object.defineProperty(globalThis, 'window', { configurable: true, value: new EventTarget() })
  const storage = new Map([
    ['interviewloop.material-mode','example'],
    ['interviewloop.ai.connections.v1',JSON.stringify({active:'openai', profiles:{openai:{model:'test',key:'test-only'}}})],
    ['interviewloop.ai.permission.v1.openai','allowed'],
  ])
  Object.defineProperty(globalThis, 'localStorage', { configurable:true, value:{getItem:key=>storage.get(key) ?? null} })
  t.after(() => { for (const [key, value] of before) { if (value) Object.defineProperty(globalThis,key,value); else delete globalThis[key] } })
  checked(t)
  const source = { id:'example-resume', kind:'paste', text:sampleResumeText, name:'example' }
  let data = emptyData()
  const review = { id:'turn', ...demoReview[0], confirmed:true, sampleTranscript:true, versions:[], evidence:[] }
  data = { ...data, settings:{...data.settings,reportLanguage:'en'}, sources:[source],
    profile:{...data.profile, sourceId:source.id, targetInterviewId:'second-example'},
    interviews:[{...sampleTarget,id:'second-example',round:'',date:'',status:'pending',review:[review],prep:[],checklist:[],sourceIds:[]}] }
  let tree, render
  async function save(update) { data=update(data); tree.update(render()); return true }
  async function show(makeView) {
    render=makeView
    await act(async()=>{ if (tree) tree.update(render()); else tree=create(render()) })
  }
  const button = label => tree.root.find(node => node.type === 'button' && node.children.includes(label))
  const click = label => act(async()=>{ await button(label).props.onClick() })
  t.after(()=>act(()=>tree.unmount()))
  await show(()=>createElement(RolePractice,{data, target:data.interviews[0], source, save, available:true}))
  await act(async()=>{ await new Promise(resolve=>setTimeout(resolve,10)) })
  assert.equal(data.profile.studies[0].sample,true)
  const followUpLink = () => tree.root.findAllByType('a').find(link => link.props.href?.endsWith('#project-cases'))
  assert.equal(followUpLink(), undefined)
  await click('生成岗位匹配经历与宝洁八大问')
  assert.equal(data.profile.experiences.filter(story=>story.sample).length,3)
  assert.equal(data.profile.studies[0].behavioral.filter(answer=>answer.sample).length,8)
  const destination = followUpLink()?.props.href
  assert.equal(destination,'/interviews/second-example/prepare#project-cases')
  Object.defineProperty(globalThis,'location',{configurable:true,value:new URL(destination,'https://example.test')})
  const session = new Map([['interviewloop.view.example.prep.second-example', JSON.stringify({active:'intro',recipes:{cases:'skill:old'},caseIds:['old-case'],behaviorId:'old-behavior'})]])
  Object.defineProperty(globalThis,'sessionStorage',{configurable:true,value:{
    getItem:key=>session.get(key) ?? null,setItem:(key,value)=>session.set(key,value),
  }})
  await show(()=>createElement(PrepareWorkspace,{data,interview:data.interviews[0],save,aiAvailable:true}))
  assert.equal(tree.root.findByProps({id:'project-cases'}).type,'section')
  const choices = tree.root.findByProps({className:'prep-story-picker'}).findAllByProps({type:'checkbox'})
  assert.equal(choices.length,3)
  await act(() => choices[2].props.onChange())
  await click('生成回答逐字稿')
  await click('加入准备题库')
  assert.equal(data.interviews[0].prep[0].versions[0].sampleReference,true)
  assert.equal(data.interviews[0].prep[0].section,'cases')
  assert.ok(data.interviews[0].prep[0].sourceIds.includes(data.profile.studies[0].storyIds[2]))
  await show(()=>createElement(ReviewCard,{data, interview:data.interviews[0], item:data.interviews[0].review[0], save, aiAvailable:true,
    update:change=>save(current=>({...current,interviews:[change(current.interviews[0])]}))}))
  await click('查看示例评分')
  assert.equal(data.interviews[0].review[0].sampleAssessment,true)
  // Preserve scores from an older live assessment while offering the exact example its local reference.
  await act(()=>save(current=>({...current,interviews:[{...current.interviews[0],review:current.interviews[0].review.map(item=>({
    ...item,sampleAssessment:undefined,feedback:{...item.feedback,strength:'historical assessment'},
  }))}]})))
  await click('查看示例优化稿')
  assert.equal(data.interviews[0].review[0].versions[0].sampleReference,true)
  assert.equal(data.interviews[0].review[0].feedback.strength,'historical assessment')
  await act(()=>save(current=>({...current,interviews:[{...current.interviews[0],review:[{...review,answer:'我修改过的回答。'}]}]})))
  assert.ok(button('获取 AI 评分'))
  storage.set('interviewloop.material-mode','personal')
  await act(()=>{ window.dispatchEvent(new Event('interviewloop:material-mode')) })
  await act(()=>save(current=>({...current,interviews:[{...current.interviews[0],review:[review]}]})))
  assert.ok(button('获取 AI 评分'))
})

test('explicit sample mode uses the normal client without network for every type, binds actual source IDs and completes all eight behavioral answers', async t => {
  checked(t)
  const { competencies } = await sample('profile/portrait', sampleTarget)
  assert.equal(competencies.length, 4)
  assert.ok(competencies.every(row => sampleTarget.jd.includes(row.quote)))
  const { experiences } = await sample('profile/extract', { ...sampleTarget, text: sampleResumeText, format:'star',competencies:competencies.map(row=>row.name) })
  assert.equal(experiences.length, 3)
  const sources = experiences.map((story,i) => ({ ...story, id:'classroom-'+i }))
  const { answers } = await sample('profile/behavioral',{...sampleTarget, experiences:sources})
  assert.equal(new Set(answers.map(row=>row.id)).size,8)
  assert.ok(answers.every(row=>sources.some(s=>s.id===row.experienceId) && row.script.length>90))
  for (const [section, presets] of Object.entries(recipes)) {
    for (const recipe of presets) {
      const {items:[card]} = await sample('prepare/'+section, {...sampleTarget,format:'spoken-v3', recipe:recipe.id, experiences:sources,
        caseId:sources[1].id, capability:section==='cases'?demoStories[1].skill:'', history:[], existingQuestions:[] })
      assert.ok(card.question.length>5)
      if(section==='questions') assert.equal(card.script,'')
      else {assert.ok(card.script.length>50); assert.ok(card.evidence.length>0)}
      for (const ref of card.evidence) assert.ok((ref.sourceId==='jd'?sampleTarget.jd:sources.find(row=>row.id===ref.sourceId)?.quote)?.includes(ref.quote))
      if(section==='cases') assert.equal(card.script,demoStories[1].script)
    }
  }
})

const supersededContent = /云岑学院|栖果|雾桥|澄湾|校园书市|领取提醒|领书|weekend stockout|Qiguo|Wuqiao|Chengwan|Yuncen|pickup reminder/iu
const archives = [1,2,3].map(edition => ({
  resume:readFileSync(new URL('../src/legacy-samples/resume-v' + edition + '.txt',import.meta.url),'utf8').trim(),
  interview:readFileSync(new URL('../src/legacy-samples/interview-v' + edition + '.txt',import.meta.url),'utf8').trim(),
}))

test('every current profile, preparation, behavioral and review reference stays in the same de-identified enterprise case', async t => {
  checked(t)
  const {module:{sampleAiResponse}} = await runnerImport('./src/demo-ai.ts', viteOptions)
  const texts = demoMaterials.map(material=>material.text)
  const companies = [/腾讯音乐|酷狗/u, /奥美/u, /蔚来/u, /TCL/u]
  companies.forEach(company => assert.match(sampleResumeText, company))
  assert.doesNotMatch(texts.join('\n'), /[A-Z0-9._%+-]+@[A-Z0-9.-]+\.[A-Z]{2,}|小红书号|(?:电话|手机).{0,8}\d{5,}/iu)
  for (const language of ['zh','en']) {
    const {experiences} = sampleAiResponse('profile/extract',{...sampleTarget,text:sampleResumeText,format:'star'},language)
    const stories = experiences.map((item,i) => ({...item,id:'internship-'+i}))
    for (const story of stories) {
      assert.ok(sampleResumeText.includes(story.quote))
      assert.equal(story.kind,'internship')
      assert.ok(story.tagEvidence.every(row => story.quote.includes(row.quote)))
    }
    const scan = output => assert.doesNotMatch(JSON.stringify(output),supersededContent)
    scan(stories)
    const {answers} = sampleAiResponse('profile/behavioral',{...sampleTarget,experiences:stories},language)
    assert.equal(answers.length,8)
    scan(answers)
    const request = {...sampleTarget,format:'spoken-v4',resume:{id:'resume',text:sampleResumeText},experiences:stories}
    for (const [section,directions] of Object.entries(recipes)) for (const {id:recipe} of directions) {
      for (const story of section === 'cases' ? stories : [stories[0]]) {
        const {items} = sampleAiResponse('prepare/'+section,{...request,recipe,caseId:story.id},language)
        scan(items)
      }
    }
    for (const turn of demoReview.filter(row=>!row.recordOnly)) {
      const input = {role:sampleTarget.role,jd:sampleTarget.jd,question:turn.question,answer:turn.answer}
      const feedback = sampleAiResponse('review/score',{...input,format:'assessment-v3'},language)
      assert.ok(feedback.evidence.every(part=>turn.answer.includes(part)))
      scan(feedback)
      scan(sampleAiResponse('review/optimize',{...input,format:'spoken-review-v2',experiences:[],conversation:[],feedback:{strength:feedback.strength,intent:feedback.intent,weaknesses:feedback.weaknesses,suggestions:feedback.suggestions,missing:feedback.missing}},language))
    }
  }
  texts.forEach(text=>assert.doesNotMatch(text,supersededContent))
})

test('archived résumés cannot provide evidence for the new enterprise case', async t => {
  checked(t)
  for (const {resume} of archives) {
    await assert.rejects(sample('profile/portrait',{...sampleTarget,resumeText:resume}),/sample_mismatch/)
    await assert.rejects(sample('profile/extract',{...sampleTarget,text:resume,format:'star'}),/sample_mismatch/)
  }
})

for (const [edition, transcript, expectedCount, followUpIndices] of [
  ['enterprise', demoMaterials[2].text.trim(),19,[2,3,6,9,17]],
  ['overseas brand', integratedTranscript,12,[1,2,7]],
  ['previous tea round',readFileSync(new URL('../src/legacy-samples/interview-v6.txt',import.meta.url),'utf8').trim(),13,[2,5,7,8,9]],
  ['previous enterprise',readFileSync(new URL('../src/legacy-samples/interview-v5.txt',import.meta.url),'utf8').trim(),10,[2,5,6,8]],
  ['original', archives[0].interview,6,[2]],
  ['second', archives[1].interview,8,[2,5,6]],
  ['third', archives[2].interview,10,[2,5,6,8]],
]) test(edition + ' sample transcript is parsed against its own exchanges and source evidence', async t => {
  checked(t)
  const expected = [...transcript.matchAll(/^面试官：(.+)\n候选人：(.+)$/gmu)].map(([,question,answer]) => ({question,answer}))
  const {pages,segments}=transcriptPages(transcript)
  const windows=[]
  for (const {offset,...page} of pages){
    const output=await sample('review/parse',{format:'segments-v2',...page})
    windows.push({offset,turns:output.turns})
  }
  const result=joinTranscriptTurns(transcript,segments,windows)
  assert.equal(result.length, expectedCount)
  assert.deepEqual(result.flatMap((turn,i)=>turn.followUp ? [i] : []), followUpIndices)
  for (const [i,turn] of result.entries()){
    assert.equal(turn.question,expected[i].question)
    assert.equal(turn.answer,expected[i].answer)
    assert.ok(turn.evidence.some(quote=>quote === '面试官：' + turn.question))
    assert.ok(turn.evidence.some(quote=>quote === '候选人：' + turn.answer))
    const target = edition === 'overseas brand' ? integratedTarget : sampleTarget
    const input={role:target.role,jd:target.jd,question:turn.question,answer:turn.answer}
    if (edition !== 'enterprise' && edition !== 'overseas brand') {
      await assert.rejects(sample('review/score',{...input,format:'assessment-v3'}),/sample_mismatch|candidate_question/)
      continue
    }
    const reviews = edition === 'overseas brand' ? integratedDemoReview : demoReview
    if (reviews[i].recordOnly) {
      await assert.rejects(sample('review/score',{...input,format:'assessment-v3'}),/candidate_question/)
      await assert.rejects(sample('review/optimize',{...input,evidence:[],feedback:{},experiences:[]}),/candidate_question/)
      continue
    }
    const scores=await sample('review/score',{...input,format:'assessment-v3'})
    assert.equal(scores.optimized,undefined)
    assert.ok(scores.evidence.every(part=>turn.answer.includes(part)))
    if (edition === 'enterprise' && i === 9) assert.match(scores.strength, /单篇咨询.*门店试驾/u)
    const otherTarget = target === integratedTarget ? sampleTarget : integratedTarget
    await assert.rejects(sample('review/score',{...input,role:otherTarget.role,jd:otherTarget.jd,format:'assessment-v3'}),/sample_mismatch/u)
    const {optimized}=await sample('review/optimize',{...input,evidence:scores.evidence,feedback:{strength:scores.strength,intent:scores.intent,suggestions:scores.suggestions,weaknesses:scores.weaknesses,missing:[]}, experiences:[]})
    assert.ok(optimized.length>25)
  }
})

test('explicit samples reject private résumés, altered roles, private past answers and arbitrary evidence without network fallback', async t => {
  checked(t)
  const {experiences} = await sample('profile/extract', {text: sampleResumeText,format:'star'})
  const real = { ...experiences[0], id:'my-private-case', detail:'我在真实公司负责招聘业务。' }
  const qa={role:sampleTarget.role,jd:sampleTarget.jd,question:demoReview[0].question, answer:demoReview[0].answer}
  const rejected=[
    ['profile/portrait',{...sampleTarget,jd:sampleTarget.jd+'外部资料'}],['profile/extract',{text:sampleResumeText+'含个人信息',format:'star'}],
    ['profile/behavioral',{...sampleTarget,experiences:[real]}],['prepare/cases',{...sampleTarget,format:'spoken-v3',recipe:'star',caseId:real.id,experiences:[real]}],
    ['prepare/jd',{...sampleTarget,format:'spoken-v3',recipe:'role',experiences:[],history:[{id:'other',answer:'真实反馈'}]}],
    ['review/parse',{format:'segments-v2',segments:['私人纪要'],before:'',after:''}],
    ['review/score',{...qa,format:'assessment-v3',answer:'我自己的回答'}],['review/optimize',{...qa,experiences:['我的真实简历']}],
    ['review/optimize',{...qa,feedback:{suggestions:['我自己写的建议']}}],['mock/question',sampleTarget]
  ]
  for(const [route,input] of rejected) await assert.rejects(sample(route,input),/sample_mismatch/,route)
})

test('all six offline question banks can expand, including two different two-minute introduction prompts', async t => {
  checked(t)
  const { experiences } = await sample('profile/extract', { ...sampleTarget,text:sampleResumeText,format:'star' })
  const sources = experiences.map((row,i) => ({...row,id:'sample-'+i}))
  const { answers } = await sample('profile/behavioral',{...sampleTarget,experiences:sources})
  for (const [section, options] of Object.entries(recipes)) {
    for (const recipe of options) {
      const input = { ...sampleTarget, format:'spoken-v4', recipe:recipe.id, experiences: section === 'cases' ? [sources[0]] : [],
        caseId: section === 'cases' ? sources[0].id : undefined,
        resume: ['intro','motivation'].includes(section) ? {id:'resume',text:sampleResumeText} : undefined }
      const result = async previous => (await sample('prepare/'+section,{...input,expand:true,existingQuestions:previous})).items[0]
      const first = await result([])
      const second = await result([first.question])
      assert.notEqual(first.question,second.question)
      if (section === 'intro') {
        assert.match(second.question, /介绍.*自己/)
        assert.ok(second.script.length > 250)
        assert.doesNotMatch(second.script, /校园|书市/)
        assert.notEqual(first.script, second.script)
      }
      assert.equal(section === 'questions',second.script === '')
    }
  }
  const answer = answers[0]
  const original = sources.find(row=>row.id===answer.experienceId)
  const input = {...sampleTarget, format:'spoken-v4', recipe:'star', experiences:[original],caseId:original.id, behavioralId:answer.id}
  const [first] = (await sample('prepare/cases',input)).items
  assert.equal(first.script, answer.script)
  assert.ok(first.question.includes(answer.question))
  const [next] = (await sample('prepare/cases',{...input,expand:true,existingQuestions:[first.question]})).items
  assert.notEqual(first.question,next.question)
  await assert.rejects(sample('prepare/cases',{ ...input,behavioralId:'arbitrary' }),/sample_mismatch/)
})

test('an enterprise sample résumé saved with Windows line endings supports offline analysis and exact source selection', async t => {
  checked(t)
  const {module:{sampleStoryQuotes}} = await runnerImport('./src/demo-data.ts', viteOptions)
  const {module:{isSampleResume}} = await runnerImport('./src/sample-workspace.ts', viteOptions)
  const source = sampleResumeText.replaceAll('\n','\r\n')
  const target = {...sampleTarget,jd:sampleTarget.jd.replaceAll('\n','\r\n')}
  assert.equal(isSampleResume({text:source}),true)
  const {competencies} = await sample('profile/portrait',{...target,resumeText:source})
  assert.ok(competencies.length)
  const quote = sampleStoryQuotes[1], start = source.indexOf(quote)
  const {experiences} = await sample('profile/extract',{...target,format:'star',text:source,selectedPoints:[{start,end:start+quote.length}]})
  assert.deepEqual(experiences.map(item=>item.quote),[quote])
})
