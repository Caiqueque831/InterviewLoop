import test from 'node:test'
import assert from 'node:assert/strict'
import { act, createElement } from 'react'
import { create } from 'react-test-renderer'
import { runnerImport } from 'vite'
import { viteOptions } from './load-ui.mjs'
import { emptyData } from '../src/model.ts'
import { behavioralQuestions, behavioralSourceStories, distinctBehavioralSources, hasBehavioralPair, materialsForAnswer, retainedBehavioralStories, withGeneratedAnswers } from '../src/behavioral-materials.ts'
import { legacyExampleStories } from '../src/legacy-example-stories.ts'
import { mergeProfileStories } from '../src/profile-stories.ts'

const { module: { BehavioralCards } } = await runnerImport('./src/behavioral-cards.tsx',viteOptions)
const { module: { sampleAiResponse, sampleStoryIndex } } = await runnerImport('./src/demo-ai.ts',viteOptions)
const { module: { exportRecords, parseRecords, importRecords } } = await runnerImport('./src/record-transfer.ts',viteOptions)
const { module: { sampleTarget, sampleStoryQuotes, sampleResumeText } } = await runnerImport('./src/demo-data.ts',viteOptions)
globalThis.IS_REACT_ACT_ENVIRONMENT = true

test('four source projects supply two distinct, question-specific references for each of eight questions', () => {
  const job = sampleAiResponse('profile/portrait',{...sampleTarget,resumeText:sampleResumeText})
  assert.equal(job.competencies.length,4)
  assert.equal(new Set(job.competencies.map(row => row.resumeQuote)).size, 4)
  for (const row of job.competencies) {
    assert.ok(sampleResumeText.includes(row.resumeQuote))
    assert.ok(sampleTarget.jd.includes(row.quote))
    assert.ok(['数据分析','沟通协作','执行推进','市场分析'].includes(row.name))
  }
  const stories = sampleAiResponse('profile/extract',{format:'star',text:sampleResumeText}).experiences
    .map((row,i)=>({...row,id:'s'+i}))
  const lookup = new Set(stories.map(row=>row.id))
  const ids = behavioralQuestions([],'zh').map(row=>row.id)
  const all = []
  const used = new Set()
  for(let i=0;i<ids.length;i+=2){
    const batch = sampleAiResponse('profile/behavioral',{...sampleTarget,experiences:stories,questionIds:ids.slice(i,i+2)})
    assert.deepEqual(batch.answers.map(row=>row.id),ids.slice(i,i+2))
    for (const answer of batch.answers) {
      const [alternate] = answer.alternatives
      assert.ok(lookup.has(answer.experienceId) && lookup.has(alternate.experienceId))
      assert.notEqual(alternate.experienceId,answer.experienceId)
      assert.ok(answer.script.length>90 && alternate.script.length>90)
      used.add(answer.experienceId)
      used.add(alternate.experienceId)
      for(const script of [answer.script,alternate.script]) {
        assert.ok(script.split(/\n\s*\n/u).length >= 3)
      }
      all.push(answer.script,alternate.script)
    }
  }
  assert.equal(new Set(all).size,16)
  assert.ok(used.has('s3'), 'At least one behavioral question draws on the TCL internship')
  for(const choices of [[stories[2]], [stories[3]], [stories[0],stories[1]], [stories[1],stories[2]], [stories[0],stories[3]]]) {
    const {answers} = sampleAiResponse('profile/behavioral',{...sampleTarget,experiences:choices})
    assert.equal(answers.length,8)
    assert.ok(answers.every(answer => answer.alternatives.length === choices.length-1 &&
      [answer,...answer.alternatives].every(item=>choices.some(story=>story.id===item.experienceId))))
  }
  for(const [i,old] of legacyExampleStories.entries()){
    const story={...stories[i],title:old.title,detail:old.script,tags:[old.skill],tagEvidence:undefined,quote:sampleStoryQuotes[i]}
    assert.equal(sampleStoryIndex(story),-1)
    assert.equal(sampleStoryIndex({...story,detail:story.detail+'我的后续经验'}),-1)
  }
})

test('legacy single answers remain visible, and regeneration keeps user stories and alternate scripts',()=>{
  const before = { id:'goal',question:'目标是什么？',experienceId:'s1',script:'第一则' }
  const stories = [{id:'s1',title:'实习'},{id:'s2',title:'校园活动'}]
  assert.equal(materialsForAnswer(before,stories,'zh').length,1)
  const mine = {id:'personal',title:'自己的志愿活动',script:'我协调过志愿者。'}
  const edit = {id:'story-s1',experienceId:'s1',title:'实习复盘',script:'修改后的回答'}
  const [updated] = withGeneratedAnswers([{...before,materials:[mine,edit]}],[{...before,script:'新的主稿',alternatives:[{experienceId:'s2',script:'第二个推荐'}]}])
  assert.deepEqual(materialsForAnswer(updated,stories,'zh').map(row=>row.script),[edit.script,'第二个推荐',mine.script])
  const project = {id:'old',kind:'project',roleStudyId:'r',title:'一段经历',detail:'我写的',edited:true,tags:[],evidence:{sourceId:'source',quote:'quote'}}
  const generated = {...project,id:'new',detail:'生成稿',edited:undefined}
  assert.deepEqual(mergeProfileStories([project],[generated]).map(row=>row.detail),['我写的','生成稿'])
})

test('selecting one sample internship gives each behavioral question its own action and a full spoken answer', async () => {
  const { module: { behavioralScript } } = await runnerImport('./src/example-behavioral-answers.ts', viteOptions)
  for (let story = 0; story < 4; story++) {
    for (const language of ['zh', 'en']) {
      const scripts = behavioralQuestions([], language).map(({ id }) => behavioralScript(id, story, language))
      const actionsByQuestion = []
      for (const script of scripts) {
        const paragraphs = script.split(/\n\s*\n/u)
        assert.equal(paragraphs.length, 5)
        if (language === 'zh') {
          const length = Array.from(script.replace(/\s/gu, '')).length
          assert.ok(length >= 400 && length <= 500, `Expected 400–500 characters; found ${length}`)
        }
        const labels = language === 'zh' ? ['第一，','第二，','第三，'] : ['First, ','Second, ','Third, ']
        const actions = paragraphs.slice(1, 4).map((line, i) => {
          assert.ok(line.startsWith(labels[i]))
          return line.slice(labels[i].length)
        })
        assert.equal(new Set(actions).size, 3)
        actionsByQuestion.push(actions)
      }
      // A different ordering of the same three actions is still the same story angle.
      const allActions = actionsByQuestion.flat()
      for (const actions of actionsByQuestion) {
        assert.ok(actions.some(action => allActions.indexOf(action) === allActions.lastIndexOf(action)))
      }
    }
  }
})

test('new stories can be added and edited per question before generation, then exported, imported and reopened',async t=>{
  const target={company:'C',role:'Analyst',jd:'分析业务需求'}
  let data=emptyData(), tree
  const props=()=>({target,stories:[],language:'zh',available:false,study:data.profile.studies?.[0],save:async update=>{
    data=update(data); tree.update(createElement(BehavioralCards,props())); return true
  }})
  await act(()=>{tree=create(createElement(BehavioralCards,props()))})
  t.after(()=>act(()=>tree.unmount()))
  const button=caption=>tree.root.find(row=>row.type==='button' && row.children.includes(caption))
  const click=caption=>act(()=>button(caption).props.onClick())
  const fill=async(tag,value)=>{await act(()=>tree.root.findByType(tag).props.onChange({target:{value}}))}
  await click('新增素材'); await fill('input','社区志愿协调'); await fill('textarea','我先收集不同班次的空档。')
  await act(async()=>tree.root.findByType('form').props.onSubmit({preventDefault(){}}))
  assert.equal(data.profile.studies[0].behavioral[0].materials[0].title,'社区志愿协调')
  await click('编辑素材'); await fill('textarea','我核对了两个班次的空档。')
  await act(async()=>tree.root.findByType('form').props.onSubmit({preventDefault(){}}))
  const nav=label=>act(()=>tree.root.findByProps({'aria-label':label}).props.onClick())
  await nav('下一问'); assert.ok(!JSON.stringify(tree.toJSON()).includes('社区志愿协调'))
  await nav('上一问'); assert.ok(JSON.stringify(tree.toJSON()).includes('我核对了两个班次的空档。'))
  const imported=importRecords(emptyData(),parseRecords(exportRecords(data)))
  assert.deepEqual(imported.profile.studies,data.profile.studies)
  assert.deepEqual(importRecords(imported,parseRecords(exportRecords(data))).profile.studies,imported.profile.studies)
})

test('additional P&G projects stay tied to the current résumé and carry verified evidence through archive transfer', () => {
  const profile = {id:'p', role:'运营', jd:'分析数据', language:'zh', competencies:[{name:'数据分析',quote:'分析数据',resumeQuote:'核对每周库存'}],
    storyIds:[],behavioral:[{id:'analysis',question:'你怎样分析？',experienceId:'r:extra',script:'我核对每周库存。'}],
    behavioralSources:[{id:'r:extra',kind:'internship',title:'库存实习',sourceId:'r',quote:'我的工作是核对每周库存。'}]}
  const source={id:'r',kind:'paste',name:'简历',text:'我的工作是核对每周库存。'}
  const [row]=behavioralSourceStories(profile,[source],'r')
  assert.deepEqual(row.tags,['数据分析'])
  assert.equal(row.evidence.quote,profile.behavioralSources[0].quote)
  assert.equal(materialsForAnswer(profile.behavioral[0],[row],'zh')[0].title,'库存实习')
  assert.deepEqual(behavioralSourceStories(profile,[source],'other'),[])
  assert.deepEqual(behavioralSourceStories(profile,[{...source,text:'一份新简历'}],'r'),[])
  const data=emptyData()
  data.profile.studies=[profile]
  const transferred=parseRecords(exportRecords(data))
  assert.deepEqual(transferred.profile.studies[0],profile)
})

test('the topic directory and mobile picker retain independent question drafts and expose the chosen manuscript', async t => {
  const target = { company:'Demo', role:'Designer', jd:'Research' }
  const primary = { id:'primary', title:'访谈招募', script:'我先列出了招募条件。' }
  const other = { id:'alternate', title:'原型访谈', script:'我和同事准备了一份访谈提纲。\n\n只在展开后出现的第二段。' }
  const question = behavioralQuestions([], 'zh').find(q => q.id === 'analysis')
  let data = emptyData(), tree
  data.profile.studies = [{ ...target, id:'study', language:'zh', competencies:[], storyIds:[], behavioral:[{ ...question, materials:[primary, other] }] }]
  let successful = false
  const props = () => ({ target, study:data.profile.studies[0], stories:[], language:'zh', available:false, save:async update => {
    if (!successful) return false
    data = update(data)
    tree.update(createElement(BehavioralCards, props()))
    return true
  } })
  await act(() => { tree = create(createElement(BehavioralCards, props())) })
  t.after(() => act(() => tree.unmount()))
  const directory = () => tree.root.findByType('nav').findAllByType('button')
  const pick = index => act(() => tree.root.findByProps({className:'behavioral-picker'}).findByType('select').props.onChange({target:{value:String(index)}}))
  const button = caption => tree.root.find(row => row.type === 'button' && row.children.includes(caption))
  const fill = (tag, value) => act(() => tree.root.findByType(tag).props.onChange({target:{value}}))
  const submit = () => act(async () => tree.root.findByType('form').props.onSubmit({preventDefault(){}}))
  await act(() => directory()[2].props.onClick())
  assert.equal(directory()[2].props['aria-current'], 'true')
  assert.deepEqual(tree.root.findAllByProps({className:'behavioral-story-toggle'}).map(row => row.props['aria-expanded']), [true,false])
  assert.ok(!JSON.stringify(tree.toJSON()).includes('只在展开后出现的第二段'))
  await act(() => tree.root.findAllByProps({className:'behavioral-story-toggle'})[1].props.onClick())
  assert.ok(JSON.stringify(tree.toJSON()).includes('只在展开后出现的第二段'))
  await act(() => tree.root.findAll(row => row.type === 'button' && row.children.includes('编辑素材'))[1].props.onClick())
  await fill('textarea','第 3 题改稿')
  await pick(7)
  await act(() => button('新增素材').props.onClick())
  await fill('input','第 8 题补充')
  await fill('textarea','第 8 题新故事')
  await pick(2)
  assert.equal(tree.root.findByType('textarea').props.value, '第 3 题改稿')
  await submit()
  assert.equal(tree.root.findByType('textarea').props.value, '第 3 题改稿')
  successful = true
  await submit()
  assert.equal(data.profile.studies[0].behavioral[0].materials[1].script, '第 3 题改稿')
  await act(() => directory()[7].props.onClick())
  assert.equal(tree.root.findByType('textarea').props.value, '第 8 题新故事')
  await act(() => button('取消').props.onClick())
  assert.ok(!data.profile.studies[0].behavioral.some(row => row.id === 'learning'))
})

test('drafts from separately generated language studies stay with the study being edited', async t => {
  const target = { company:'C', role:'Analyst', jd:'Analysis' }
  const study = language => ({ ...target, id:language, language, competencies:[], storyIds:[], behavioral:[] })
  let data = emptyData(), tree, language = 'zh'
  data.profile.studies = [study('zh'), study('en')]
  const props = () => ({ target, study:data.profile.studies.find(row => row.language === language), stories:[], language, available:false, save:async update => {
    data = update(data)
    tree.update(createElement(BehavioralCards, props()))
    return true
  } })
  await act(() => { tree = create(createElement(BehavioralCards, props())) })
  t.after(() => act(() => tree.unmount()))
  const add = () => act(() => tree.root.find(row => row.type === 'button' && row.children.includes('新增素材')).props.onClick())
  const fill = (tag, value) => act(() => tree.root.findByType(tag).props.onChange({target:{value}}))
  const changeLanguage = next => act(() => { language = next; tree.update(createElement(BehavioralCards, props())) })
  await add()
  await fill('input','访谈'); await fill('textarea','中文草稿')
  await changeLanguage('en')
  assert.equal(tree.root.findAllByType('form').length, 0)
  await add()
  await fill('input','Interviews'); await fill('textarea','English draft')
  await changeLanguage('zh')
  assert.equal(tree.root.findByType('textarea').props.value, '中文草稿')
  await act(async () => tree.root.findByType('form').props.onSubmit({preventDefault(){}}))
  assert.equal(data.profile.studies.find(row => row.language === 'zh').behavioral[0].materials[0].script, '中文草稿')
  assert.equal(data.profile.studies.find(row => row.language === 'en').behavioral.length, 0)
  await changeLanguage('en')
  assert.equal(tree.root.findByType('textarea').props.value, 'English draft')
})


test('a saved primary with a stale or duplicate alternative is repaired against distinct selected sources', () => {
  const unique = distinctBehavioralSources([{id:'primary',quote:'用户 访谈。'},{id:'duplicate',quote:'用户访谈'},{id:'alternate',quote:'拆解到店率'}])
  assert.deepEqual(unique.map(row => row.id), ['primary','alternate'])
  const ids = new Set(unique.map(row => row.id))
  const primary = {experienceId:'primary', script:'我和用户一起回看了使用过程。'}
  assert.equal(hasBehavioralPair(primary, ids), false)
  assert.equal(hasBehavioralPair({...primary, alternatives:[{...primary}]}, ids), false)
  assert.equal(hasBehavioralPair({...primary, alternatives:[{...primary,experienceId:'removed-source'}]}, ids), false)
  assert.equal(hasBehavioralPair({...primary, alternatives:[{...primary,experienceId:'alternate'}]}, ids), true)
  assert.equal(hasBehavioralPair(primary, new Set(['primary'])), true)
  const archive = ['primary','alternate','personal','unrelated'].map(id => ({id,evidence:{sourceId:'r'}}))
  const study = {behavioral:[{...primary, alternatives:[{experienceId:'alternate',script:'我核对了预约和到店。'}],materials:[{id:'a',experienceId:'personal',script:'我改过的稿子'}]}]}
  assert.deepEqual(retainedBehavioralStories(study, archive, 'r', [archive[0]]).map(row=>row.id), ['alternate','personal'])
  assert.deepEqual(retainedBehavioralStories(study, archive, 'other', []), [])
})
