import test from 'node:test'
import assert from 'node:assert/strict'
import { runnerImport } from 'vite'
const { module: { importRecords, parseRecords, exportRecords } } = await runnerImport('./src/record-transfer.ts', {configFile:false})
const { module: { emptyData, withStatus } } = await runnerImport('./src/model.ts', {configFile:false})
const interview = id => ({id, company:'星桥',role:'运营',jd:'协助门店',round:'2面',date:'2026-11-21',sourceIds:[],
  status:'preparing',checklist:[],prep:[{id:'p-'+id,section:'cases',question:'如何盘点？',sourceIds:[],versions:[],favorite:true}],review:[]})
test('additive transfer between addresses keeps distinct interview rounds, snapshots and linked sources on repeated imports',()=>{
  const previous=emptyData(), current=emptyData()
  previous.interviews=[withStatus(interview('old'),'reviewPending')]
  previous.sources=[{id:'resume',kind:'paste',name:'简历',text:'参与盘点'}]
  previous.profile.sourceId='resume'
  const archived=parseRecords(exportRecords(previous))
  current.interviews=[{...interview('new'),round:'3面'}]
  current.settings.reportLanguage='en'
  let restored=importRecords(current,archived)
  restored.interviews[1]={...restored.interviews[1],role:'Edited after importing'}
  restored=importRecords(restored,archived)
  assert.deepEqual(restored.interviews.map(x=>x.id),['new','old'])
  assert.equal(restored.interviews[1].snapshot.items[0].question,'如何盘点？')
  assert.equal(restored.interviews[1].role,'Edited after importing')
  assert.equal(restored.settings.reportLanguage,'en')
  assert.equal(restored.sources.length,1)
  assert.equal(restored.profile.sourceId,'resume')
})
test('refuses incompatible or incomplete files before writing user records',()=>{
  for (const input of ['null','{}',JSON.stringify({format:'InterviewLoop.records.v1',records:{...emptyData(),interviews:[{}]}})])
    assert.throws(()=>parseRecords(input))
})

test('same-interview imports recover missing questions without reverting local edits or duplicating versions', () => {
  const local = emptyData(), old = emptyData()
  const answer = (id,text) => ({id,text,language:'zh',origin:'edited',updatedAt:'2026-11-01'})
  const question = { id:'r',question:'一问',answer:'原答',evidence:[],versions:[],confirmed:true }
  old.interviews = [interview('shared')]
  local.interviews = [structuredClone(old.interviews[0])]
  const older = answer('older','更早的建议'), current = answer('v1','早期建议')
  const translation = source => ({ ...answer('en-'+source.id, 'English script'), origin:'translated', language:'en', sourceVersionId:source.id })
  old.interviews[0].review = [{...question,versions:[older,translation(older),current,translation(current)]},{...question,id:'r2'}]
  local.interviews[0].review = [{...question,versions:[answer('v2','本机修改')]}]
  local.interviews[0].role = '已编辑岗位'
  old.interviews[0].prep.push({...old.interviews[0].prep[0],id:'p2'})
  old.interviews[0].review[0].preferredVersionId = older.id
  const file = parseRecords(exportRecords(old))
  assert.equal(file.interviews[0].review[0].preferredVersionId, older.id)
  const rawLegacy = {format:'InterviewLoop.records.v1',records:old}
  const fresh = importRecords(emptyData(),parseRecords(JSON.stringify(rawLegacy)))
  assert.deepEqual(fresh.interviews[0].review[0].versions.map(row=>row.id),['older','en-older','v1','en-v1'])
  const result = importRecords(local,file)
  assert.equal(result.interviews[0].role,'已编辑岗位')
  assert.deepEqual(result.interviews[0].prep.map(row=>row.id),['p-shared','p2'])
  assert.deepEqual(result.interviews[0].review.map(row=>row.id),['r','r2'])
  assert.deepEqual(result.interviews[0].review[0].versions.map(row=>row.id),['older','en-older','v1','en-v1','v2'])
  assert.equal(result.interviews[0].review[0].preferredVersionId,'v2')
  assert.deepEqual(importRecords(result,file),result)
})

test('portable records omit unrelated settings, secrets and unknown nested fields', () => {
  const data = emptyData()
  data.settings.connection = { apiKey:'private-token' }
  data.mockDraft = { secret:'private-draft' }
  data.profile.unrelated = 'private-profile-state'
  data.interviews = [{...interview('stored'),requestHeaders:{Authorization:'secret'},snapshot:{items:[]}}]
  data.interviews[0].prep[0].transport = 'private-client'
  data.questionGroups = [{id:'group',reviewItemIds:['earlier']}]
  const raw = exportRecords(data)
  assert.doesNotMatch(raw,/private-|secret|Authorization|settings|mockDraft|transport/)
  assert.equal(parseRecords(raw).interviews[0].snapshot.items.length,0)
  assert.deepEqual(parseRecords(raw).questionGroups,data.questionGroups)
})

test('rejects malformed optional report structures before they can enter the workspace', () => {
  const data = emptyData()
  data.interviews = [{...interview('stored'),review:[{id:'q',question:'问题',answer:'答复',versions:[],evidence:[]}]}]
  for (const corrupt of [
    records=>{records.interviews[0].review[0].questionTranslations = {en:{invalid:true}}},
    records=>{records.interviews[0].simulation = { mode:'full',completedAt:'2026-10-12',summary:{overview:[],strength:'x',practice:'y',focusIndex:0}}},
    records=>{records.interviews[0].review[0].scores = {structure:[]}},
    records=>{records.interviews[0].prep[0].recipeId = {}},
    records=>{records.interviews[0].review[0].localizedFeedback = {zh:{suggestions:'malformed'}}},
    records=>{records.profile.experiences = [{id:'e',kind:'project',title:'项目',detail:'内容',tags:[],translations:{en:{title:{},detail:'',tags:[]}}}]},
  ]) {
    const file = JSON.parse(exportRecords(data))
    corrupt(file.records)
    assert.throws(()=>parseRecords(JSON.stringify(file)))
  }
})

test('legacy untagged actions migrate with safe defaults', () => {
  const data = emptyData()
  data.actions = [{id:'a',reviewItemId:'q',text:'确认数据口径'}]
  assert.deepEqual(parseRecords(exportRecords(data)).actions[0],{id:'a',reviewItemId:'q',text:'确认数据口径',tag:'',done:false,evidence:[]})
})

test('example references keep their provenance across browser transfers', () => {
  const data = emptyData()
  data.interviews = [{...interview('sample'),review:[{id:'q',question:'示例问题',answer:'示例答复',versions:[
    {id:'v',language:'zh',origin:'generated',sampleReference:true,text:'示例逐字稿'},
  ],evidence:[],sampleTranscript:true,sampleAssessment:true}]}]
  data.profile.experiences = [{id:'story',kind:'project',title:'示例经历',detail:'内容',tags:[],sample:true,evidence:null}]
  data.profile.studies = [{id:'study',sample:true,role:'示例岗位',jd:'岗位职责',language:'zh',competencies:[],storyIds:['story'],
    behavioral:[{id:'goal',sample:true,question:'问题',script:'回答',experienceId:'story'}]}]
  const restored = importRecords(emptyData(),parseRecords(exportRecords(data)))
  assert.ok(restored.profile.experiences[0].sample)
  assert.ok(restored.profile.studies[0].sample)
  assert.ok(restored.profile.studies[0].behavioral[0].sample)
  const review = restored.interviews[0].review[0]
  assert.ok(review.sampleTranscript && review.sampleAssessment && review.versions[0].sampleReference)
})

test('source-anchored story practice and translated portrait citations survive a browser transfer', () => {
  const data=emptyData()
  const practice={title:'改进交接',detail:'我先核对交接表，再核查遗漏的字段。',tags:['执行推进'],
    question:'你如何发现交接遗漏？',followUps:[{question:'为什么先看字段？',answer:'交接表能指出需要核查的项目。'}],missing:['交接时长']}
  const en={title:'Handover review',detail:'I checked the handover register.',tags:['Execution'],
    question:'How did you find the omission?',followUps:[{question:'Why start there?',answer:'The register identified which field to check.'}],missing:['Handover time']}
  const shared={id:'r',kind:'paste',name:'履历',text:'我对照交接表检查遗漏。'}
  data.sources=[shared]
  data.profile.experiences=[{...practice,id:'point',kind:'internship',evidence:{sourceId:'r',quote:shared.text},translations:{en}}]
  data.profile.studies=[{id:'s',language:'en',portraitVersion:'resume-point-matching-v2',role:'Coordinator',jd:'协调交接。',storyIds:['point'],behavioral:[],
    competencies:[{name:'Execution',quote:'协调交接。',quoteTranslation:'Coordinate handovers.',resumeQuote:shared.text,resumeStart:0,resumeEnd:shared.text.length,
      resumeQuoteTranslation:'I checked the handover register for omissions.',resumeOrganization:'远帆',resumeOrganizationTranslation:'Yuanfan'}]}]
  const restored=parseRecords(exportRecords(data))
  assert.deepEqual(restored.profile.experiences,data.profile.experiences)
  assert.deepEqual(restored.profile.studies,data.profile.studies)
})

test('public market citations survive record transfer and cannot contain executable links', () => {
  const data = emptyData()
  const source = {title:'Public report',url:'https://metric.vn/report'}
  data.interviews = [{ ...interview('report'), review: [{id:'q', question:'Which categories sell?', answer:'Fashion.', evidence:[],
    versions:[{id:'v', language:'en',origin:'generated',text:'Fashion and accessories.',publicSources:[source]}]}]}]
  const restored = importRecords(emptyData(),parseRecords(exportRecords(data)))
  assert.deepEqual(restored.interviews[0].review[0].versions[0].publicSources, [source])
  source.url = 'javascript:alert(1)'
  assert.throws(() => parseRecords(exportRecords(data)))
})
