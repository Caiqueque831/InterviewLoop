import { readFileSync } from 'node:fs'
import test from 'node:test'
import assert from 'node:assert/strict'
import { createElement, act } from 'react'
import { create } from 'react-test-renderer'
import { renderToString } from 'react-dom/server'
import { runnerImport } from 'vite'
import { emptyData } from '../src/model.ts'

const {module: mode} = await runnerImport('./src/material-settings.ts', {configFile:false})
const {module: seeds} = await runnerImport('./src/sample-workspace.ts', {configFile:false})
const {module: {integratedInterviewId}} = await runnerImport('./src/profile-role.ts', {configFile:false})
const {module: {integratedResumeId}} = await runnerImport('./src/resume-catalog.ts', {configFile:false})
globalThis.IS_REACT_ACT_ENVIRONMENT = true

function setGlobal(t, name, value) {
  const previous = Object.getOwnPropertyDescriptor(globalThis, name)
  Object.defineProperty(globalThis, name, { configurable:true, value })
  t.after(() => previous ? Object.defineProperty(globalThis,name,previous) : delete globalThis[name])
}

test('personal materials are the server-rendered default', () => {
  assert.equal(mode.readSampleMode(), false)
  function Preference() { return createElement('span', {}, mode.useSampleMode() ? 'example' : 'personal') }
  assert.equal(renderToString(createElement(Preference)), '<span>personal</span>')
})

test('the material preference notifies the same tab and follows the native storage event from other tabs', async t => {
  const win = new EventTarget()
  const values = new Map()
  setGlobal(t,'window',win)
  setGlobal(t,'localStorage',{getItem:key => values.get(key) ?? null, setItem:(key,value) => values.set(key,value)})
  function Preference() { return createElement('span', {}, mode.useSampleMode() ? 'example' : 'personal') }
  let component
  await act(() => { component = create(createElement(Preference)) })
  t.after(() => act(() => component.unmount()))
  assert.deepEqual(component.root.findByType('span').children,['personal'])
  await act(() => mode.setSampleMode(true))
  assert.deepEqual(component.root.findByType('span').children,['example'])
  const [key] = values.keys()
  values.set(key,'personal')
  const changed = new Event('storage')
  Object.defineProperty(changed,'key',{value:key})
  await act(() => win.dispatchEvent(changed))
  assert.deepEqual(component.root.findByType('span').children,['personal'])
})

test('rejecting preference writes retains the last saved mode so Settings can report the error', t => {
  const win = new EventTarget()
  setGlobal(t,'window',win)
  let saved = 'personal'
  setGlobal(t,'localStorage',{getItem:() => saved, setItem:() => { throw new Error('unavailable') }})
  assert.throws(() => mode.setSampleMode(true), /unavailable/)
  assert.equal(mode.readSampleMode(),false)
  saved = 'example'
  assert.throws(() => mode.setSampleMode(false), /unavailable/)
  assert.equal(mode.readSampleMode(),true)
})

test('the initial example has independent editable résumé, role and linked interview notes', () => {
  const fresh = seeds.createSampleWorkspace()
  const another = seeds.createSampleWorkspace()
  assert.deepEqual(fresh.interviews.map(room=>room.id),[seeds.sampleInterviewId,integratedInterviewId])
  const record = fresh.interviews[0]
  assert.equal(record.id,fresh.profile.targetInterviewId)
  assert.ok(fresh.sources.some(row => row.id === fresh.profile.sourceId && seeds.isSampleResume(row)))
  assert.ok(fresh.sources.some(row => record.reviewSourceIds.includes(row.id) && row.text.includes('面试官：')))
  fresh.sources[0].text = 'My edited example'
  const guided = seeds.ensureSampleWorkspace(fresh)
  assert.equal(guided.sources.length,5)
  assert.equal(guided.profile.sourceId, seeds.sampleResumeId)
  assert.ok(guided.sources.some(row => seeds.isSampleResume(row)))
  assert.equal(seeds.ensureSampleWorkspace(fresh).sources[0].text,'My edited example')
  assert.notDeepEqual(another.sources, fresh.sources)
})

// A request queue lets the storage adapter run the same on-success continuations used by IndexedDB.
function databaseWith(records) {
  return { transaction() {
    let pending = 0
    const tx = { objectStore: () => ({ get(key) { return schedule(() => structuredClone(records.get(key))) },
      put(value,key) { return schedule(() => records.set(key,structuredClone(value))) } }), abort:()=>tx.onabort?.() }
    function schedule(read) {
      pending++
      const request = {}
      queueMicrotask(() => {
        request.result = read()
        request.onsuccess?.()
        if (--pending === 0) tx.oncomplete?.()
      })
      return request
    }
    return tx
  }}
}

test('workspace transactions keep legacy personal data isolated, retain edits, and share display settings', async t => {
  const personal = emptyData()
  personal.settings.reportLanguage = 'en'
  personal.sources = [{id:seeds.sampleResumeId,kind:'paste',name:'Legacy modified fixture',text:'private original'}]
  personal.profile.sourceId = seeds.sampleResumeId
  const records = new Map([['current',personal]])
  setGlobal(t,'indexedDB',{open() {
    const request = {}
    queueMicrotask(() => { request.result = databaseWith(records); request.onsuccess() })
    return request
  }})
  const {module: service} = await runnerImport('./src/storage.ts', {configFile:false})
  const sample = await service.readData(true)
  assert.equal(sample.settings.reportLanguage,'en')
  assert.ok(!JSON.stringify(sample).includes('private original'))
  assert.deepEqual((await service.readData(false)).sources,personal.sources)
  await service.updateData(current => ({...current, sources:current.sources.map(row => row.id === seeds.sampleResumeId
    ? {...row,text:'edited in example'} : row),settings:{...current.settings,companionGender:'male'}}),true)
  const restored = await service.readData(false)
  assert.equal(restored.settings.companionGender,'male')
  assert.equal(restored.sources[0].text,'private original')
  await service.updateData(current => ({...current,settings:{...current.settings,reportLanguage:'zh'}}),false)
  const reopened = await service.readData(true)
  assert.equal(reopened.settings.reportLanguage,'zh')
  assert.equal(reopened.sources[0].text,'edited in example')
  await service.updateData(current => ({
    ...current, interviews: [...current.interviews, {...current.interviews[0], id:'imported', role:'Other role'}],
    sources: [...current.sources, {id:'imported-cv', name:'Imported résumé', text:'other résumé', kind:'paste'}],
    profile: {...current.profile, targetInterviewId:'imported', sourceId:'imported-cv'}
  }), true)
  const guided = await service.readData(true, true)
  assert.equal(guided.profile.targetInterviewId, seeds.sampleInterviewId)
  assert.ok(seeds.isSampleResume(guided.sources.find(source=>source.id===guided.profile.sourceId)))
  assert.equal(guided.sources[0].text, 'edited in example')
  assert.ok(guided.interviews.some(i => i.id === 'imported'))
  assert.equal((await service.readData(true)).profile.targetInterviewId, seeds.sampleInterviewId)
  assert.equal(records.get('current').sources[0].text,'private original')
})


const legacyId = 'interviewloop-example-regional-operations'
const legacyResumeId = 'interviewloop-example-lin-he-resume'
const fixture = filename => readFileSync(new URL('../src/legacy-samples/' + filename,import.meta.url),'utf8').trim()
function historicalWorkspace(edition) {
  const room = { id:legacyId, role:'区域运营培训生', company:'雾桥邻里商业', jd:fixture('job-description-v3.txt'),
    status:'pending', round:'1面', interviewerRole:'业务面', date:'', prep:[], checklist:[], review:[],
    sourceIds:[], reviewSourceIds:[legacyId + '-notes'] }
  return { ...emptyData(), sampleMaterialsVersion:edition,
    profile:{ sourceId:legacyResumeId, targetInterviewId:legacyId, experiences:[] }, interviews:[room],
    sources:[{id:legacyResumeId, kind:'paste', name:'旧简历', text:fixture('resume-v'+edition+'.txt')},
      {id:room.reviewSourceIds[0], kind:'txt', name:'旧纪要', text:fixture('interview-v'+edition+'.txt')}] }
}
test('unmodified v1–v3 samples are replaced with the two corporate cases on ordinary workspace read', () => {
  for (const edition of [1,2,3]) {
    const previous=historicalWorkspace(edition)
    const next=seeds.upgradeSampleMaterials(previous)
    assert.equal(next.sampleMaterialsVersion,9)
    assert.equal(next.interviews.length,2)
    assert.equal(next.sources.length,4)
    assert.equal(next.profile.targetInterviewId,next.interviews[0].id)
    assert.equal(next.profile.targetInterviewId,seeds.sampleInterviewId)
    assert.equal(next.interviews[0].role,'市场营销与运营培训生')
    const src=next.sources.find(row=>row.id===next.profile.sourceId)
    assert.ok(seeds.isSampleResume(src))
    assert.match(src.text,/腾讯音乐/)
    assert.doesNotMatch(JSON.stringify(next),/领取提醒|校园书市|雾桥邻里/)
    assert.equal(seeds.upgradeSampleMaterials(next),next)
  }
})

test('v6 target repair removes an unused old room even when another interview has progress, both roles reopen independently', async () => {
  const {module:{importSampleRecords}} = await runnerImport('./src/sample-record-import.ts',{configFile:false})
  const {module:{parseRecords}} = await runnerImport('./src/record-transfer.ts',{configFile:false})
  const data = seeds.createSampleWorkspace(), old = historicalWorkspace(3)
  const original = data.interviews[0]
  original.checklist.push({id:'first-task',text:'我自己的清单',done:true,priority:'high'})
  data.interviews = [old.interviews[0],original,{...old.interviews[0],id:'copied-factory-role',reviewSourceIds:[]}]; data.sources.push(...old.sources)
  data.profile.targetInterviewId = legacyId; data.sampleMaterialsVersion = 6
  const next = seeds.upgradeSampleMaterials(data)
  assert.deepEqual(next.interviews.map(row=>row.id),[seeds.sampleInterviewId,integratedInterviewId])
  assert.equal(next.profile.targetInterviewId,seeds.sampleInterviewId)
  assert.deepEqual(next.interviews[0].checklist,original.checklist)
  const second = seeds.ensureSampleWorkspace(next,integratedInterviewId)
  assert.equal(second.profile.sourceId,integratedResumeId)
  assert.equal(seeds.ensureSampleWorkspace(second),second)
  assert.equal(seeds.ensureSampleWorkspace(second,integratedInterviewId),second)
  assert.equal(seeds.ensureSampleWorkspace(second,seeds.sampleInterviewId).profile.sourceId,seeds.sampleResumeId)
  assert.equal(second.interviews[1].reviewSourceIds.length,1)
  const readOldArchive = () => parseRecords(JSON.stringify({format:'InterviewLoop.records.v1',records:old}))
  const backup = readOldArchive()
  const restored = importSampleRecords(second,backup)
  assert.deepEqual(restored.interviews.map(row=>row.id),[seeds.sampleInterviewId,integratedInterviewId])
  assert.equal(restored.profile.targetInterviewId,integratedInterviewId)
  assert.deepEqual(importSampleRecords(restored,backup),restored)
  old.interviews[0].checklist = [{id:'old-task',text:'旧面试的定稿',done:true,priority:'high'}]
  const withWork=importSampleRecords(second,readOldArchive())
  assert.ok(!withWork.interviews.some(row=>row.id===legacyId))
  assert.equal(withWork.profile.targetInterviewId,integratedInterviewId)
})

test('a CV2 profile saved under the v6 shared JD keeps story IDs, edits and confirmed interview evidence', async () => {
  const {module:{sampleTarget,demoStories}} = await runnerImport('./src/demo-data.ts',{configFile:false})
  const {module:{integratedTarget}} = await runnerImport('./src/sample-roles.ts',{configFile:false})
  const {module:{integratedCompetencies}} = await runnerImport('./src/integrated-marketing.ts',{configFile:false})
  const previous = seeds.createSampleWorkspace()
  previous.sampleMaterialsVersion = 6
  previous.interviews = [previous.interviews[0]]
  previous.profile.sourceId = integratedResumeId
  const [cvFact] = integratedCompetencies('zh')
  previous.profile.studies = [{ ...sampleTarget, id:'old-portrait',language:'zh',portraitSourceId:integratedResumeId,
    sample:true,competencies:[{...cvFact,quote:demoStories[1].requirement}], storyIds:['saved-story'],behavioral:[] }]
  previous.profile.experiences = [{id:'saved-story',title:'手动整理过的经历',detail:'我自己写的',kind:'project',tags:[],edited:true,
    roleStudyId:'old-portrait',evidence:{sourceId:integratedResumeId,quote:cvFact.resumeQuote}}]
  previous.interviews[0].snapshot={createdAt:'2019-03-17',items:[]}
  const next=seeds.upgradeSampleMaterials(previous), study=next.profile.studies[0]
  assert.equal(next.profile.targetInterviewId,integratedInterviewId)
  assert.equal(study.id,'old-portrait'); assert.equal(study.jd,integratedTarget.jd)
  assert.equal(study.competencies[0].quote,cvFact.quote)
  assert.deepEqual(study.storyIds,['saved-story'])
  assert.deepEqual(next.profile.experiences,previous.profile.experiences)
  assert.deepEqual(next.interviews[0],previous.interviews[0])
  assert.equal(seeds.upgradeSampleMaterials(next),next)
})

test('generated stages use the current case while the retired room and its exclusive notes and tasks are removed',async () => {
  const {module:demo}=await runnerImport('./src/demo-data.ts',{configFile:false})
  const before=historicalWorkspace(3)
  const [resume,notes]=before.sources
  const [old]=before.interviews
  const pool=demo.v3StoryQuotes.map((quote,i)=>({id:'e'+i,sample:true,roleStudyId:'study',kind:'internship',
    title:'旧版'+i,detail:'历史逐字稿',tags:['旧标签'],evidence:{sourceId:resume.id,quote}}))
  pool[3].edited=true
  pool[3].detail='自己改写的逐字稿'
  before.profile.experiences=pool
  before.profile.studies=[{...old,id:'study',sample:true,language:'zh',portraitSourceId:resume.id,
    competencies:[],storyIds:pool.map(s=>s.id),behavioral:[]}]
  old.prep=[{id:'card',section:'intro',recipeId:'long',favorite:true,question:'历史问题',sourceIds:[resume.id],
    versions:[{id:'gen',language:'zh',origin:'generated',sampleReference:true,text:'历史参考',updatedAt:'2026-09-01'}]},
    {id:'custom',section:'cases',favorite:false,question:'我加的问题',sourceIds:[],versions:[]},
    {id:'p0',section:'cases',favorite:false,question:'旧追问',sourceIds:['e0'],
      versions:[{id:'v',language:'zh',origin:'generated',sampleReference:true,text:'旧稿',updatedAt:'2026-09-01'}]}]
  old.checklist=[{id:'t',text:'我补充的任务',done:true,priority:'high'}]
  old.review=[{id:'turn',notesSourceId:notes.id,question:'我改写的问题',answer:'实际答复',confirmed:true,
    versions:[{id:'best',text:'我的定稿',origin:'edited',language:'zh',updatedAt:'2026-09-01'}],preferredVersionId:'best',evidence:[]}]
  const [, question, answer] = notes.text.match(/^面试官：(.+)\n候选人：(.+)$/m)
  old.review.push({id:'original',notesSourceId:notes.id,question,answer,confirmed:true,versions:[],evidence:[]})
  before.actions=[{id:'a',reviewItemId:'turn',tag:'business',text:'待练',evidence:[],done:true}]
  const next=seeds.upgradeSampleMaterials(before)
  const room=next.interviews.find(r=>r.id===seeds.sampleInterviewId)
  const source=next.sources.find(s=>s.id===next.profile.sourceId)
  const study=next.profile.studies.find(s=>s.portraitSourceId===source.id)
  assert.equal(study.storyIds.length,3)
  for(const key of study.storyIds) {
    const item=next.profile.experiences.find(s=>s.id===key)
    assert.ok(item.evidence.quote)
    assert.equal(source.text.slice(item.evidence.start,item.evidence.end),item.evidence.quote)
  }
  assert.deepEqual(room.prep.map(c=>c.section),['intro','cases'])
  assert.equal(room.review.length,demo.demoReview.length)
  for(const turn of room.review) {
    const doc=next.sources.find(s=>s.id===turn.notesSourceId)
    assert.ok(demo.sampleTranscriptContains(doc.text,turn))
  }
  assert.ok(!next.interviews.some(r=>r.id===old.id))
  assert.equal(next.profile.experiences.find(s=>s.id==='e3'),pool[3])
  assert.equal(next.profile.studies[0],before.profile.studies[0])
  assert.ok(!next.sources.some(s=>s.id===notes.id))
  assert.deepEqual(next.actions,[])
  assert.equal(seeds.ensureSampleWorkspace(next),next)
})

test('unrelated selected roles and personal source text survive while a pending view cannot recreate an obsolete room', t => {
  const before=historicalWorkspace(3)
  before.sources.push({id:'mine',kind:'paste',name:'我的简历',text:'我自己的来源'})
  before.interviews.push({...before.interviews[0],id:'mine-room',jd:'自填职位',role:'自填岗位',reviewSourceIds:[]})
  before.profile.targetInterviewId='mine-room'
  before.profile.sourceId='mine'
  const next=seeds.upgradeSampleMaterials(before)
  assert.equal(next.profile.sourceId,'mine')
  assert.equal(next.profile.targetInterviewId,'mine-room')
  const guided=seeds.ensureSampleWorkspace(next)
  assert.equal(guided.profile.sourceId,seeds.sampleResumeId)
  assert.equal(guided.profile.targetInterviewId,seeds.sampleInterviewId)
  assert.equal(guided.sources.find(s=>s.id==='mine').text,'我自己的来源')
  const untouched=historicalWorkspace(3)
  setGlobal(t,'sessionStorage',{getItem:key=>key.endsWith(legacyId)?JSON.stringify({practiceByView:{intro:{question:'还没保存的草稿'}}}):null})
  assert.ok(!seeds.upgradeSampleMaterials(untouched).interviews.some(i=>i.id===legacyId))
})

test('v4 marketing workspaces refresh shipped studies and live case cards without replacing a user edit, snapshot or earlier version',async () => {
  const {module:demo}=await runnerImport('./src/demo-data.ts',{configFile:false})
  const {module:sample}=await runnerImport('./src/demo-ai.ts',{configFile:false})
  const {module:forms}=await runnerImport('./src/behavioral-materials.ts',{configFile:false})
  const {module:prepZh}=await runnerImport('./src/sample-preparation.ts',{configFile:false})
  const {module:prepEn}=await runnerImport('./src/sample-preparation-en.ts',{configFile:false})
  const {module:behavior}=await runnerImport('./src/example-behavioral-answers.ts',{configFile:false})
  const v4=JSON.parse(readFileSync(new URL('./fixtures/marketing-v4-study.json',import.meta.url),'utf8'))
  for (const language of ['zh','en']) {
    const before={...seeds.createSampleWorkspace(),sampleMaterialsVersion:4}
    const [room]=before.interviews
    const [resume]=before.sources
    const quote=demo.sampleStoryQuotes[1], start=resume.text.indexOf(quote)
    const original={id:'project',roleStudyId:'study',sample:true,generatedLanguage:'zh',kind:'internship',
      title:v4.title,detail:v4.detail,question:v4.question,tags:[demo.demoStories[1].skill],
      evidence:{sourceId:resume.id,quote,start,end:start+quote.length}}
    const edited={...original,id:'hand-edited',edited:true,detail:'保留我的说法'}
    const importEdit={...original,id:'imported', detail:'An imported personal edit'}
    before.profile.experiences=[original,edited,importEdit]
    const question=forms.behavioralQuestions([],language).find(row=>row.id==='analysis').question
    const manuscript={id:'analysis',question,sample:true,experienceId:original.id,script:v4.behavioral[language],
      alternatives:[{experienceId:edited.id,script:'My saved alternative'}],
      materials:[{id:'story-project',title:'自己的定稿',script:'保留我自己的重点',experienceId:original.id}]}
    const {competencies}=sample.sampleAiResponse('profile/portrait',{...demo.sampleTarget,resumeText:resume.text},language)
    const oldCompetency={...competencies[1],resumeQuote:quote.slice(quote.indexOf('另为啤酒品牌')),resumeQuoteTranslation:'Saved evidence in the previous edition'}
    const importedCompetency={...oldCompetency,resumeQuote:'A manually selected citation'}
    before.profile.studies=[{...demo.sampleTarget,id:'study',sample:true,language,portraitSourceId:resume.id,
      competencies:[oldCompetency,importedCompetency],storyIds:[original.id,edited.id,importEdit.id],behavioral:[manuscript]}]
    const old=v4.oldPrep[language]
    const version={id:'v',language,origin:'generated',sampleReference:true,text:old.script,updatedAt:'2026-11-01',
      content:{question:old.question,script:old.script,focus:'',outline:[],followUps:[],missing:[]}}
    const card={id:'saved',section:'cases',favorite:true,recipeId:'star',sourceIds:['jd',original.id],question:old.question,versions:[version]}
    const handEdit={...version,id:'edit',origin:'edited',text:'Candidate’s own draft'}
    const editedCard={...card,id:'custom-card',versions:[version,handEdit]}
    const oldBehaviorQ=language==='zh'?'以「'+v4.title+'」为例，'+question:'Using '+demo.sampleEnglishStories[1].title+' as your example: '+question
    const oldBehaviorVersion={...version,id:'b',text:v4.behavioral[language],content:{...version.content,question:oldBehaviorQ,script:v4.behavioral[language]}}
    const behaviorCard={...card,id:'bp',question:oldBehaviorQ,versions:[oldBehaviorVersion]}
    room.prep=[card,editedCard,behaviorCard]
    room.snapshot={prep:structuredClone(room.prep),savedAt:'2026-11-01'}
    const checked={id:'check',prepItemId:card.id,text:old.task,done:true,priority:'high',generatedLanguage:language}
    const myTask={...checked,id:'personal-task',text:'保留我的练习提醒'}
    const other=language==='zh'?'en':'zh'
    const earlierTask={...checked,id:'other-language',text:v4.oldPrep[other].task,generatedLanguage:other}
    room.checklist=[checked,myTask,earlierTask]
    const personalSource={id:'my-resume',kind:'txt',name:'个人简历',text:'personal'}
    before.sources.push(personalSource)
    before.profile.sourceId=personalSource.id
    const next=seeds.upgradeSampleMaterials(before)
    assert.equal(next.sampleMaterialsVersion,9)
    assert.equal(next.profile.sourceId,personalSource.id)
    const [project,manual,imported]=next.profile.experiences
    assert.equal(project.id,original.id)
    assert.notEqual(project.detail,original.detail)
    assert.equal(sample.sampleStoryIndex(project),1)
    assert.deepEqual(project.evidence,original.evidence)
    assert.equal(manual,edited)
    assert.equal(imported,importEdit)
    assert.deepEqual(next.profile.studies[0].competencies[0],competencies[1])
    assert.equal(next.profile.studies[0].competencies[1],importedCompetency)
    const answer=next.profile.studies[0].behavioral[0]
    assert.equal(answer.script,behavior.behavioralScript('analysis',1,language))
    assert.notEqual(answer.script,manuscript.script)
    assert.deepEqual(answer.materials,manuscript.materials)
    assert.deepEqual(answer.alternatives,manuscript.alternatives)
    const [updated,custom,behavioralCard]=next.interviews[0].prep
    const currentOptions=(language==='zh'?prepZh.samplePreparationOptions:prepEn.samplePreparationOptionsEn)('cases','star',1)
    const option=currentOptions[language==='zh'?0:1]
    assert.equal(updated.id,card.id)
    assert.equal(updated.favorite,true)
    assert.equal(updated.question,option.question)
    assert.equal(updated.versions.length,2)
    assert.equal(updated.versions[0],version)
    assert.equal(updated.versions.at(-1).text,option.script)
    assert.equal(custom,editedCard)
    assert.equal(behavioralCard.versions.length,2)
    assert.equal(behavioralCard.versions.at(-1).text,answer.script)
    assert.deepEqual(room.snapshot,next.interviews[0].snapshot)
    assert.equal(next.interviews[0].checklist[0].id,checked.id)
    assert.equal(next.interviews[0].checklist[0].done,true)
    assert.equal(next.interviews[0].checklist[0].text,option.task)
    assert.equal(next.interviews[0].checklist[1],myTask)
    assert.equal(next.interviews[0].checklist[2].text,next.interviews[0].checklist[0].translations[other])
    assert.equal(next.interviews[0].checklist[2].translations[language],option.task)
    assert.equal(seeds.upgradeSampleMaterials(next),next)
  }
})


test('saved example picker retires the three book-market editions, preserves edited files and referenced proof on upgrade', async () => {
  const {module: catalog} = await runnerImport('./src/resume-catalog.ts', {configFile:false})
  const before = {...seeds.createSampleWorkspace(), sampleMaterialsVersion:5}
  const original = before.sources.find(row => row.id === seeds.sampleResumeId)
  original.name = '林禾的简历'
  before.sources = before.sources.filter(row => row.id !== catalog.integratedResumeId)
  const old = [1,2,3].map(edition => ({
    id:legacyResumeId + '-' + edition,kind:'paste',name:'示例简历 · 林禾',text:fixture('resume-v'+edition+'.txt'),
  }))
  const edited = {...old[2], id:'my-edit', text:old[2].text + '\n我的补充'}
  const privateCv = {id:'my-pdf', kind:'pdf', name:'我的简历.pdf', text:'自己的工作经历'}
  before.sources.push(...old, edited, privateCv)
  before.profile.sourceId = old[1].id
  before.profile.experiences.push({id:'my-story',kind:'project',title:'我的练习',detail:'自己保存的原稿',tags:[],
    evidence:{sourceId:old[0].id,quote:'校园书市'}})
  const next = seeds.upgradeSampleMaterials(before)
  assert.deepEqual(catalog.savedResumeSources(next,true).map(row => row.name),
    ['示例简历1（市场营销）','示例简历2（整合营销）',edited.name,privateCv.name])
  assert.equal(next.profile.sourceId,original.id)
  assert.deepEqual(next.sources.find(row=>row.id===old[0].id),old[0])
  assert.ok(!next.sources.some(row=>row.id===old[1].id || row.id===old[2].id))
  assert.equal(next.sources.find(row=>row.id===edited.id),edited)
  assert.equal(next.sources.find(row=>row.id===privateCv.id),privateCv)
  assert.equal(seeds.upgradeSampleMaterials(next),next)
  const second = {...next, profile:{...next.profile, sourceId:catalog.integratedResumeId}}
  const matching = seeds.ensureSampleWorkspace(second)
  assert.equal(matching.profile.targetInterviewId,integratedInterviewId)
  assert.equal(matching.profile.sourceId,integratedResumeId)
  assert.equal(seeds.ensureSampleWorkspace(matching),matching)
  assert.deepEqual(catalog.savedResumeSources({...before,sources:[old[0],edited]},false),[old[0],edited])
})

test('referenced copies of a bundled résumé stay available to historical evidence while the picker offers one row per case', async () => {
  const {module: catalog} = await runnerImport('./src/resume-catalog.ts', {configFile:false})
  const before = {...seeds.createSampleWorkspace(), sampleMaterialsVersion:5}
  const original = before.sources[0]
  before.sources.push({...original,id:'copy',name:'duplicate'}, {...original,id:'unreferenced-copy'})
  before.interviews[0].snapshot = {createdAt:'2025-05-07',items:[
    {id:'snap',section:'intro',question:'自己存的问题',versions:[],favorite:false,sourceIds:['copy']},
  ]}
  const next = seeds.upgradeSampleMaterials(before)
  assert.equal(catalog.savedResumeSources(next,true).length,2)
  assert.equal(next.sources.find(row=>row.id==='copy').text,original.text)
  assert.ok(!next.sources.some(row=>row.id==='unreferenced-copy'))
  assert.deepEqual(next.interviews[0].snapshot,before.interviews[0].snapshot)
})

test('restoring a V21 example twice keeps historical answers attached to the original transcript and current recording selected', async () => {
  const read = async file => (await runnerImport('./src/'+file+'.ts', {configFile:false})).module
  const {importSampleRecords} = await read('sample-record-import')
  const {exportRecords,parseRecords} = await read('record-transfer')
  const {demoMaterials,demoReview,v5SampleTranscript} = await read('demo-data')
  const {splitLabelledTranscript} = await read('transcript')
  const historical = seeds.createSampleWorkspace()
  historical.sampleMaterialsVersion = 5
  const room = historical.interviews[0]
  const note = historical.sources.find(row => room.reviewSourceIds.includes(row.id))
  note.text = v5SampleTranscript
  room.review = splitLabelledTranscript(note.text).map((row,i) => ({id:'v21-'+i, question:row.question, answer:row.answer,
    speaker:row.speaker, evidence:[], notesEvidence:row.evidence, notesSourceId:note.id, sampleTranscript:true, confirmed:true, versions:[]}))
  room.review[0].versions.push({id:'my-final', origin:'edited',text:'我自己的定稿',language:'zh',updatedAt:'2026-11-27'})
  room.sessionAssessment = {fingerprint:'before',language:'zh',strengths:[{reviewId:'v21-0',quote:room.review[0].answer,interpretation:'原记录'}],losses:[],signals:[]}
  const backup = parseRecords(exportRecords(historical))
  const merged = importSampleRecords(seeds.createSampleWorkspace(),backup)
  const restored = merged.interviews[0]
  assert.equal(restored.review.filter(row=>!row.archivedSampleReview).length,demoReview.length)
  const mine = restored.review.find(row=>row.id==='v21-0')
  assert.ok(mine.archivedSampleReview)
  assert.deepEqual(mine.versions,room.review[0].versions)
  assert.deepEqual(restored.archivedSampleAssessment,room.sessionAssessment)
  assert.equal(merged.sources.find(row=>row.id===mine.notesSourceId).text,v5SampleTranscript)
  assert.equal(merged.sources.find(row=>row.id===restored.reviewSourceIds.at(-1)).text,demoMaterials[2].text)
  assert.deepEqual(importSampleRecords(merged,backup),merged)
})

test('importing an edited résumé sharing a factory ID preserves its original evidence and the current template', async () => {
  const read = async file => (await runnerImport('./src/'+file+'.ts', {configFile:false})).module
  const {importSampleRecords} = await read('sample-record-import')
  const {exportRecords,parseRecords} = await read('record-transfer')
  const {sampleResumeText} = await read('demo-data')
  const fresh = seeds.createSampleWorkspace(), archive = emptyData()
  const owned = {...fresh.sources[0], name:'自己修订',text:'自己的原文，在客户访谈中整理使用反馈。'}
  archive.sources=[owned]; archive.profile.sourceId=owned.id
  archive.profile.experiences.push({id:'mine',title:'访谈',kind:'project',detail:'原稿',tags:[],evidence:{sourceId:owned.id,quote:'客户访谈'}})
  const backup = parseRecords(exportRecords(archive))
  const merged = importSampleRecords(fresh,backup)
  const linked = merged.sources.find(row=>row.id===merged.profile.experiences[0].evidence.sourceId)
  assert.equal(linked.text,owned.text)
  assert.notEqual(linked.id,owned.id)
  assert.equal(merged.sources.find(row=>row.id===owned.id).text,sampleResumeText)
  assert.deepEqual(importSampleRecords(merged,backup),merged)
})

test('old integrated prep cards, linked tasks and pending drafts follow CV2; review snapshots and ambiguous proofs retain their originals', async t => {
  const read = async file => (await runnerImport('./src/'+file+'.ts',{configFile:false})).module
  const { demoStories } = await read('demo-data')
  const { integratedDuties } = await read('sample-roles')
  const { relocateIntegratedDrafts } = await read('sample-preparation-migration')
  const { preparationView,savePreparationView } = await read('workspace-navigation')
  const { importSampleRecords } = await read('sample-record-import')
  const { exportRecords,parseRecords } = await read('record-transfer')
  const values = new Map()
  let rejectWrites = false
  setGlobal(t,'sessionStorage',{ getItem:key => values.get(key) ?? null, setItem:(key,value) => {
    if (rejectWrites) throw new Error('full')
    values.set(key,value)
  } })
  const before = seeds.createSampleWorkspace()
  before.sampleMaterialsVersion = 6
  const [first] = before.interviews
  before.interviews = [first]
  const cv = before.sources.find(row => row.id === integratedResumeId)
  const evidence = [{sourceId:cv.id,quote:cv.text.slice(0,12)},{sourceId:'jd',quote:demoStories[1].requirement}]
  const card = {id:'cv2-bank',section:'cases',question:'我的案例',favorite:true,sourceIds:['jd',cv.id],evidence,
    versions:[{id:'my-edit',language:'zh',origin:'edited',text:'我的回答',updatedAt:'2026-11-27'}]}
  const mixed = { ...card,id:'mixed',evidence:[...evidence,{sourceId:'jd',quote:'旧职位上手动补充的依据'}] }
  const linked = { ...card,id:'review-linked' }
  first.prep = [card,mixed,linked]
  first.review = [{id:'review',question:'我的复盘',answer:'现场回答',evidence:[],versions:[],matchedPrepItemId:linked.id}]
  first.checklist = [{id:'linked',prepItemId:card.id,text:'我修改过的任务',priority:'high',done:true},
    {id:'free',text:'我写的独立任务',priority:'medium',done:false}]
  first.snapshot = {createdAt:'2026-11-27',items:[structuredClone(card)]}
  const oldArchive = parseRecords(exportRecords(before))
  const migrated = seeds.upgradeSampleMaterials(before)
  const [marketing,integrated] = migrated.interviews
  assert.deepEqual(marketing.prep.map(row=>row.id),[mixed.id,linked.id])
  assert.deepEqual(marketing.snapshot,first.snapshot)
  assert.equal(integrated.prep[0].evidence[1].quote,integratedDuties[1][0])
  assert.deepEqual(integrated.prep[0].versions,card.versions)
  assert.deepEqual(integrated.checklist,[first.checklist[0]])
  assert.deepEqual(marketing.checklist,[first.checklist[1]])
  const once = importSampleRecords(migrated,oldArchive)
  assert.deepEqual(importSampleRecords(once,oldArchive),once)
  assert.equal(once.interviews[0].prep.filter(row=>row.id===card.id).length,0)

  const pending = { item:{...card,id:'cv2-draft'},tasks:[],replacesId:card.id }
  const noProof = { item:{...mixed,id:'mixed-draft'},tasks:[] }
  const unsaved = {section:'cases',question:'待补充',answer:'自己的说法',language:'zh',sourceId:cv.id}
  savePreparationView(true,first.id,{pending:[pending,noProof],practiceByView:{cases:unsaved}})
  rejectWrites = true
  relocateIntegratedDrafts(migrated)
  assert.deepEqual(preparationView(true,first.id).pending,[pending,noProof])
  rejectWrites = false
  relocateIntegratedDrafts(migrated)
  assert.deepEqual(preparationView(true,first.id).pending,[noProof])
  const relocated = preparationView(true,integrated.id)
  assert.equal(relocated.pending[0].item.evidence[1].quote,integratedDuties[1][0])
  assert.equal(relocated.pending[0].replacesId,card.id)
  assert.deepEqual(relocated.practiceByView.cases,unsaved)
  relocateIntegratedDrafts(migrated)
  assert.deepEqual(preparationView(true,integrated.id),relocated)
})

test('both current-version stores permanently remove only the obsolete rooms and their exclusive data', async t => {
  const {module:{readData}} = await runnerImport('./src/storage.ts',{configFile:false})
  const {module:{exportRecords,parseRecords,importRecords}} = await runnerImport('./src/record-transfer.ts',{configFile:false})
  const {module:{importSampleRecords}} = await runnerImport('./src/sample-record-import.ts',{configFile:false})
  const historical = historicalWorkspace(3), [obsolete] = historical.interviews
  const review = (id,notesSourceId) => ({id,question:id,answer:'已答',confirmed:true,evidence:[],versions:[],notesSourceId})
  const action = reviewItemId => ({id:'a-'+reviewItemId,reviewItemId,text:'重练',done:false,tag:'',evidence:[]})
  const copy = {...obsolete,id:'imported-old',review:[review('old-turn','private-note'),review('shared-turn','shared-note')],
    reviewSourceIds:['private-note','shared-note'],checklist:[{id:'old-task',text:'旧练习',priority:'high',done:true}]}
  const personal = {...obsolete,id:'mine',jd:'自编岗位JD',reviewSourceIds:[],review:[review('shared-turn','shared-note')]}
  const mock = {...obsolete,id:'real-practice',simulation:{mode:'quick',completedAt:'2026-05-01'},reviewSourceIds:[],
    review:[review('independent-mock','shared-note')]}
  const records = new Map()
  for (const sample of [false,true]) {
    const mixed = sample ? seeds.createSampleWorkspace() : emptyData()
    mixed.profile = {...mixed.profile,targetInterviewId:copy.id,target:{role:copy.role,company:copy.company,jd:copy.jd}}
    mixed.interviews.push(obsolete,copy,personal,mock)
    mixed.actions = ['old-turn','shared-turn','independent-mock'].map(action)
    mixed.questionGroups = [{id:'group',reviewItemIds:['old-turn','shared-turn','independent-mock']}]
    mixed.sources.push(...[obsolete.reviewSourceIds[0],'private-note','shared-note'].map(id=>({id,name:id,kind:'txt',text:id})))
    records.set(sample?'example-v1':'current',mixed)
  }
  setGlobal(t,'indexedDB',{open() {
    const request = {}
    queueMicrotask(()=>{request.result=databaseWith(records);request.onsuccess()})
    return request
  }})
  for (const sample of [false,true]) {
    const storageKey = sample?'example-v1':'current'
    const original = records.get(storageKey)
    const oldFile = parseRecords(JSON.stringify({format:'InterviewLoop.records.v1',records:original}))
    const first = await readData(sample)
    const expectedRooms = sample ? [seeds.sampleInterviewId,integratedInterviewId,personal.id,mock.id] : [personal.id,mock.id]
    const verify = data => {
      assert.deepEqual(data.interviews.map(row=>row.id),expectedRooms)
      assert.ok(!data.sources.some(source=>['private-note',obsolete.reviewSourceIds[0]].includes(source.id)))
      assert.ok(data.sources.some(source=>source.id==='shared-note'))
      assert.deepEqual(data.actions.map(task=>task.reviewItemId),['shared-turn','independent-mock'])
      assert.deepEqual(data.questionGroups[0].reviewItemIds,['shared-turn','independent-mock'])
      assert.ok(!data.profile.target)
      assert.notEqual(data.profile.targetInterviewId,copy.id)
    }
    verify(first)
    verify(records.get(storageKey))
    assert.deepEqual(await readData(sample),first)
    verify(parseRecords(exportRecords(first)))
    verify(sample?importSampleRecords(first,oldFile):importRecords(first,oldFile))
  }
})

test('an archived copy cannot overwrite a personal interview sharing its ID or resurrect its questions on repeated import', async () => {
  const {module:{importRecords,parseRecords}} = await runnerImport('./src/record-transfer.ts',{configFile:false})
  const {module:{isRetiredSampleRole}} = await runnerImport('./src/profile-role.ts',{configFile:false})
  const previous = historicalWorkspace(3), [old] = previous.interviews
  const personal = {...old,company:'真实企业',role:'真实岗位',jd:'自己负责渠道活动与消费者分析。',reviewSourceIds:[]}
  assert.equal(isRetiredSampleRole(personal),false)
  assert.equal(isRetiredSampleRole({...old,id:seeds.sampleInterviewId}),false)
  const current = {...emptyData(),profile:{experiences:[],targetInterviewId:personal.id},interviews:[personal]}
  const imported = parseRecords(JSON.stringify({format:'InterviewLoop.records.v1',records:previous}))
  const result = importRecords(current,imported)
  assert.deepEqual(result.interviews,[personal])
  assert.equal(result.profile.targetInterviewId,personal.id)
  assert.deepEqual(importRecords(result,imported),result)
})
