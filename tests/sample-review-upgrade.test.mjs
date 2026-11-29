import test from 'node:test'
import assert from 'node:assert/strict'
import { runnerImport } from 'vite'
import { emptyData } from '../src/model.ts'

const options = {configFile:false}
const { module: { upgradeSampleReviews } } = await runnerImport('./src/sample-review-upgrade.ts', options)
const { module: { demoMaterials, demoReview, v5SampleTranscript, sampleParentQuestion, sampleTarget } } = await runnerImport('./src/demo-data.ts', options)
const { module: { splitLabelledTranscript } } = await runnerImport('./src/transcript.ts', options)
const { module: { sampleInterviewId } } = await runnerImport('./src/profile-role.ts', options)
const { module: { assessmentInput } } = await runnerImport('./src/session-assessment-data.ts', options)
const { module: { exportRecords, parseRecords } } = await runnerImport('./src/record-transfer.ts', options)

function previousWorkspace(parsed = true) {
  const data = emptyData()
  const note = { id:sampleInterviewId + '-notes', kind:'txt', name:'林禾的面试记录.txt', text:v5SampleTranscript }
  const review = parsed ? splitLabelledTranscript(note.text).map((pair, i) => ({
    id:'old' + i, question:pair.question, answer:pair.answer, sampleTranscript:true, speaker:pair.speaker, confirmed:true,
    evidence:[], versions:[], notesEvidence:pair.evidence, notesSourceId:note.id,
    parentId:[2, 5, 6, 8].includes(i) ? 'old' + (i - 1) : undefined,
  })) : []
  data.sources = [note]
  data.interviews = [{ id:sampleInterviewId, ...sampleTarget, round:'1面', date:'', status:'reviewPending', reviewSourceIds:[note.id],
    sourceIds:[], prep:[], checklist:[], review }]
  return data
}
const compact = value => value.replace(/\s+/gu, '')

test('the same bundled interview upgrades all ten untouched exchanges to the new transcript, in order and with correct evidence and parent links', () => {
  const data = previousWorkspace()
  const next = upgradeSampleReviews(data)
  const room = next.interviews[0], note = next.sources[0]
  assert.equal(room.id, data.interviews[0].id)
  assert.equal(note.id, data.sources[0].id)
  assert.equal(next.sources.length, 1)
  assert.equal(note.text, demoMaterials[2].text)
  assert.equal(room.review.length, demoReview.length)
  assert.ok(room.review.every(row => row.sampleTranscript && !row.archivedSampleReview && row.notesSourceId === note.id))
  assert.equal(new Set(room.review.map(row => row.id)).size, room.review.length)
  assert.deepEqual(upgradeSampleReviews(structuredClone(data)).interviews[0].review.map(row => row.id), room.review.map(row => row.id))
  for (const [i, row] of room.review.entries()) {
    const original = demoReview[i]
    assert.equal(compact(row.question), compact(original.question))
    assert.equal(compact(row.answer), compact(original.answer))
    const parent = sampleParentQuestion(original.question)
    assert.equal(row.parentId, parent && room.review.find(item => compact(item.question) === compact(parent))?.id)
    for (const quote of row.notesEvidence) assert.ok(note.text.includes(quote))
  }
  assert.strictEqual(upgradeSampleReviews(next), next)
})

test('mixed legacy reviews keep edits, source evidence, saved scores, their parent chain, and links from other records', () => {
  const data = previousWorkspace()
  const room = data.interviews[0], oldNote = data.sources[0]
  const changed = room.review[4]
  changed.answer = '我亲手改过的现场原答'
  changed.sampleTranscript = false
  room.review[2].versions.push({id:'edited-version', language:'zh', origin:'edited', updatedAt:'2026-01-01', text:'修改后的说法'})
  room.review[2].preferredVersionId='edited-version'
  room.review[7].scores={relevance:4, clarity:3}
  room.review[7].sampleAssessment=true
  const own = {id:'mine', question:'自己的问题', answer:'自己的回答', evidence:[], versions:[], confirmed:true}
  room.review.push(own)
  data.actions=[{id:'act', reviewItemId:'old6', tag:'data', text:'练习我的回答', done:true, evidence:[]}]
  data.questionGroups=[{id:'group', reviewItemIds:['old7','mine']}]
  const linked = {...room, id:'other-room', reviewSourceIds:[oldNote.id], review:[], sourceIds:['old3']}
  data.interviews.push(linked)
  room.sessionAssessment = { language:'zh', fingerprint:'old-report', sample:true,
    strengths:[{reviewId:'old3', quote:room.review[3].answer, interpretation:'之前的整场判断'}], losses:[], signals:[] }
  const next = upgradeSampleReviews(data)
  const [updated, other] = next.interviews
  assert.equal(other, linked)
  const active = updated.review.filter(row => !row.archivedSampleReview)
  assert.equal(active.length, demoReview.length + 1)
  assert.equal(active.at(-1), own)
  const preserved = updated.review.filter(row => row.archivedSampleReview)
  assert.deepEqual(preserved.map(row => row.id), ['old1', 'old2', 'old3', 'old4', 'old5', 'old6', 'old7'])
  assert.equal(preserved.find(row => row.id === 'old2').preferredVersionId, 'edited-version')
  assert.equal(preserved.find(row => row.id === 'old4').answer, changed.answer)
  assert.equal(preserved.find(row => row.id === 'old7').scores, room.review[7].scores)
  assert.ok(preserved.every(row => row.notesSourceId === oldNote.id))
  assert.equal(next.sources.find(source => source.id === oldNote.id), oldNote)
  assert.equal(active[0].notesSourceId, updated.reviewSourceIds.at(-1))
  assert.ok(next.sources.some(source => source.id === active[0].notesSourceId && source.text === demoMaterials[2].text))
  assert.equal(next.actions, data.actions)
  assert.equal(next.questionGroups, data.questionGroups)
  assert.deepEqual(updated.archivedSampleAssessment, room.sessionAssessment)
  assert.equal(updated.sessionAssessment, undefined)
  assert.ok(assessmentInput(updated).turns.every(row => !preserved.some(earlier => earlier.id === row.id)))
  assert.equal(upgradeSampleReviews(next), next)
  const restored = parseRecords(exportRecords(next))
  assert.deepEqual(restored.interviews[0].archivedSampleAssessment, updated.archivedSampleAssessment)
  assert.deepEqual(restored.interviews[0].review.filter(row => row.archivedSampleReview).map(row => row.id), preserved.map(row => row.id))
})

test('old unparsed shipped notes produce complete examples; user source edits and unrelated rooms survive', () => {
  const data=previousWorkspace(false)
  const next=upgradeSampleReviews(data)
  assert.equal(next.interviews[0].review.length, demoReview.length)
  assert.equal(next.sources[0].text, demoMaterials[2].text)
  const original = data.sources[0].text
  data.sources[0].text += '\n我的面试手记'
  assert.equal(upgradeSampleReviews(data).sources.find(note => note.id === data.sources[0].id), data.sources[0])
  data.sources[0].text = original
  data.sources[0].originalBase64 = 'YQ=='
  assert.equal(upgradeSampleReviews(data).sources.find(note => note.id === data.sources[0].id), data.sources[0])
  delete data.sources[0].originalBase64
  data.interviews[0].id = 'mine'
  assert.equal(upgradeSampleReviews(data), data)
})

test('upgrading a V24 workspace installs complete independent recordings while retaining two generations of assessed answers', async () => {
  const {module: seeds} = await runnerImport('./src/sample-workspace.ts',options)
  const {module: {sampleRecordings}} = await runnerImport('./src/sample-recordings.ts',options)
  const {module: {v6SampleTranscript}} = await runnerImport('./src/demo-data.ts',options)
  const {module: {isReverseReviewQuestion}} = await runnerImport('./src/review-direction.ts',options)
  const {module: {importSampleRecords}} = await runnerImport('./src/sample-record-import.ts',options)
  const data = seeds.createSampleWorkspace()
  data.sampleMaterialsVersion = 7
  const [manager,integrated] = data.interviews
  const first = data.sources.find(note => manager.reviewSourceIds.includes(note.id))
  first.text = v6SampleTranscript
  const oldPairs = splitLabelledTranscript(first.text)
  manager.review = oldPairs.map((entry,i) => ({id:manager.id+'-v6-q'+(i+1),question:entry.question,answer:entry.answer,
    notesSourceId:first.id,notesEvidence:entry.evidence,speaker:entry.speaker,direction:entry.direction,sampleTranscript:true,confirmed:true,evidence:[],versions:[]}))
  const originalId = manager.review[3].id
  manager.review[3].answer = '上次复盘时我补充了现场细节。'
  const report = (key,reviewId) => ({fingerprint:key,language:'zh',strengths:[{reviewId,quote:'原答',interpretation:'原判断'}],losses:[],signals:[]})
  manager.archivedSampleAssessment = report('older-edition',manager.review[0].id)
  manager.sessionAssessment = report('v24-edition',originalId)
  data.actions.push({id:'my-task',reviewItemId:originalId,tag:'数据',text:'复习这道题',done:true,evidence:[]})
  data.sources = data.sources.filter(note => !integrated.reviewSourceIds.includes(note.id))
  integrated.review = []
  delete integrated.reviewSourceIds
  const v24Archive = parseRecords(exportRecords(data))
  const ready = seeds.upgradeSampleMaterials(data)
  for (const recording of sampleRecordings) {
    const room = ready.interviews.find(row => row.id === recording.id)
    const rows = room.review.filter(row => !row.archivedSampleReview)
    assert.deepEqual(rows.map(row => compact(row.question)),recording.turns.map(row => compact(row.question)))
    assert.equal(rows.length,recording.turns.length)
    assert.equal(rows.filter(isReverseReviewQuestion).length,1)
    assert.ok(rows.every(row => row.sampleTranscript && row.notesSourceId === room.reviewSourceIds.at(-1)))
    const original = ready.sources.find(note => note.id === room.reviewSourceIds.at(-1))
    assert.equal(original.name,recording.name)
    assert.ok(rows.every(row => row.notesEvidence.every(quote => original.text.includes(quote))))
    for (const [index,row] of rows.entries()) if (recording.guides[index]?.followUp) assert.equal(row.parentId,rows[index-1].id)
  }
  const migrated = ready.interviews[0]
  assert.equal(migrated.review.find(row => row.id === originalId).answer,manager.review[3].answer)
  assert.equal(migrated.review.find(row => row.id === originalId).archivedSampleReview,true)
  assert.deepEqual(migrated.earlierSampleAssessments,[manager.archivedSampleAssessment])
  assert.deepEqual(migrated.archivedSampleAssessment,manager.sessionAssessment)
  assert.deepEqual(ready.actions,data.actions)
  assert.notEqual(ready.interviews[0].reviewSourceIds.at(-1),ready.interviews[1].reviewSourceIds.at(-1))
  const removed = ready.interviews[1].review.pop()
  assert.equal(seeds.upgradeSampleMaterials(ready),ready)
  assert.ok(!seeds.ensureSampleWorkspace(ready).interviews[1].review.some(row => row.id === removed.id))
  const restored = importSampleRecords(ready,v24Archive)
  assert.ok(!restored.interviews[1].review.some(row => row.id === removed.id))
  assert.deepEqual(importSampleRecords(restored,v24Archive),restored)
})

test('current backup retains edits to either fixture; restoring twice keeps their own sources, rows and links', async () => {
  const {module:{createSampleWorkspace}} = await runnerImport('./src/sample-workspace.ts',options)
  const {module:{importSampleRecords}} = await runnerImport('./src/sample-record-import.ts',options)
  const from = createSampleWorkspace()
  for (const room of from.interviews) {
    room.review[0].answer = room.role + '，这是我自己的现场回答'
    room.review[1].versions.push({id:room.id+'-edit',text:'我自己的改写',language:'zh',origin:'edited',updatedAt:'2026-12-01'})
  }
  const archive = parseRecords(exportRecords(from))
  const restored = importSampleRecords(createSampleWorkspace(),archive)
  for (const [i,room] of restored.interviews.entries()) {
    assert.equal(room.review[0].answer,from.interviews[i].review[0].answer)
    assert.deepEqual(room.review[1].versions,from.interviews[i].review[1].versions)
    assert.equal(new Set(room.review.map(row=>row.id)).size,from.interviews[i].review.length)
    assert.equal(new Set(room.reviewSourceIds).size,1)
  }
  assert.deepEqual(importSampleRecords(restored,archive),restored)
})

test('hand-edited text of an old factory recording retains its archived exchanges alongside the new original', async () => {
  const {module: {v6SampleTranscript}} = await runnerImport('./src/demo-data.ts',options)
  const data=previousWorkspace(false)
  const old=data.sources[0]
  old.text=v6SampleTranscript+'\n我的手写补充'
  const [original]=splitLabelledTranscript(v6SampleTranscript)
  data.interviews[0].review.push({id:sampleInterviewId+'-v6-q1',question:original.question,answer:'我重新听了一遍后补的现场回答',
    sampleTranscript:true,notesSourceId:old.id,confirmed:true,evidence:[],versions:[]},
    {id:'authored',question:'自己的问题',answer:'手写补充',notesSourceId:old.id,confirmed:true,evidence:[],versions:[]})
  const next=upgradeSampleReviews(data), room=next.interviews[0]
  assert.equal(next.sources.find(row => row.id === old.id).text,old.text)
  assert.equal(room.review.find(row=>row.id.endsWith('-v6-q1')).archivedSampleReview,true)
  assert.equal(room.review.find(row=>row.id==='authored').archivedSampleReview,undefined)
  assert.notEqual(room.reviewSourceIds.at(-1),old.id)
  assert.equal(next.sources.find(row=>row.id===room.reviewSourceIds.at(-1)).text,demoMaterials[2].text)
})

async function v25Workspace() {
  const {module:{createSampleWorkspace}} = await runnerImport('./src/sample-workspace.ts',options)
  const {module:{v8Recordings}} = await runnerImport('./src/legacy-samples/recordings-v8.ts',options)
  const data = createSampleWorkspace()
  data.sampleMaterialsVersion = 8
  for (const room of data.interviews) {
    const recording = v8Recordings[room.id]
    const note = data.sources.find(source => room.reviewSourceIds.includes(source.id))
    note.text = recording.text
    const rowId = i => room.id + '-v8-q' + (i + 1)
    room.review = splitLabelledTranscript(note.text).map((entry,i) => ({
      id:rowId(i),sampleTranscript:true,question:entry.question,answer:entry.answer,speaker:entry.speaker,
      direction:i === recording.turns.zh.length - 1 ? 'candidate' : entry.direction,
      parentId:recording.followUps.includes(i) ? rowId(i - 1) : undefined,evidence:[],notesSourceId:note.id,
      notesEvidence:entry.evidence,versions:[],confirmed:true,
    }))
  }
  return data
}

test('v25 migrates the two shipped recordings independently, keeps deletions and does not leave an unedited closing exchange behind', async () => {
  const {module:{upgradeSampleMaterials}} = await runnerImport('./src/sample-workspace.ts',options)
  const {module:{sampleRecordings}} = await runnerImport('./src/sample-recordings.ts',options)
  const {module:{importSampleRecords}} = await runnerImport('./src/sample-record-import.ts',options)
  const data = await v25Workspace()
  const [first,second] = data.interviews
  first.review.splice(1,1)
  const before = parseRecords(exportRecords(data))
  second.review = []
  const current = upgradeSampleMaterials(data)
  for (const [index,room] of current.interviews.entries()) {
    const expected = index === 0 ? sampleRecordings[index].turns.filter((_,i) => i !== 1) : []
    assert.deepEqual(room.review.map(turn=>compact(turn.question)),expected.map(turn=>compact(turn.question)))
    assert.ok(room.review.every(turn => turn.id.startsWith(room.id+'-v9-q')))
    assert.ok(room.review.every(turn => !turn.parentId || room.review.some(parent => parent.id === turn.parentId)))
    assert.equal(room.reviewSourceIds.length,1)
    assert.equal(current.sources.find(s => s.id === room.reviewSourceIds[0]).text,sampleRecordings[index].text)
  }
  assert.equal(current.sources.length,4)
  assert.strictEqual(upgradeSampleMaterials(current),current)
  const local = current.interviews[1]
  current.sources = current.sources.filter(source => !local.reviewSourceIds.includes(source.id))
  local.reviewSourceIds = []
  const restored = importSampleRecords(current,before)
  assert.deepEqual(restored.interviews[1].review,[])
  assert.deepEqual(restored.interviews[1].reviewSourceIds,[])
  assert.ok(!restored.sources.some(source => compact(source.text) === compact(sampleRecordings[1].text)))
  assert.deepEqual(importSampleRecords(restored,before),restored)
})

test('v25 edited sources, cross-room links, pending mock evidence and scores remain attached to the former edition in both roles', async () => {
  const {module:{upgradeSampleMaterials}} = await runnerImport('./src/sample-workspace.ts',options)
  const {module:{sampleRecordings}} = await runnerImport('./src/sample-recordings.ts',options)
  const {module:{importSampleRecords}} = await runnerImport('./src/sample-record-import.ts',options)
  const data = await v25Workspace()
  const [first,second] = data.interviews
  const noteId = second.reviewSourceIds[0]
  const note = data.sources.find(source => source.id === noteId)
  note.text += '\n我补充的展后回访记录'
  first.review[3].scores = {relevance:3}
  first.review[3].versions = [{id:'my-v25-answer',origin:'edited',language:'zh',updatedAt:'2026-11-28',text:'复盘后的答法'}]
  second.review[1].answer = '我把当时的做法重新补充了一遍。'
  second.sourceIds.push(first.review[5].id)
  data.mockDraft = {id:'ongoing',role:second.role,jd:second.jd,language:'zh',mode:'quick',startedAt:'2026-11-28',
    question:'我在练的原题',answers:[{...second.review[0],id:'my-mock-turn',parentId:first.review[10].id}]}
  const archive = parseRecords(exportRecords(data))
  const next = upgradeSampleMaterials(data)
  assert.deepEqual(next.mockDraft,data.mockDraft)
  for (const [i,room] of next.interviews.entries()) {
    const active = room.review.filter(row => !row.archivedSampleReview)
    assert.deepEqual(active.map(row=>compact(row.question)),sampleRecordings[i].turns.map(row=>compact(row.question)))
    assert.equal(room.reviewSourceIds.length,2)
    assert.notEqual(room.reviewSourceIds[0],room.reviewSourceIds.at(-1))
  }
  for (const key of [first.review[3].id,first.review[5].id,first.review[10].id]) {
    assert.equal(next.interviews[0].review.find(row=>row.id===key).archivedSampleReview,true)
  }
  assert.deepEqual(next.interviews[0].review.find(row=>row.id===first.review[3].id).versions,first.review[3].versions)
  assert.equal(next.sources.find(source=>source.id===noteId).text,note.text)
  const saved = next.interviews[1].review.find(row=>row.id===second.review[1].id)
  assert.equal(saved.notesSourceId,noteId)
  assert.equal(saved.answer,second.review[1].answer)
  assert.equal(saved.archivedSampleReview,true)
  const once=importSampleRecords(next,archive)
  assert.deepEqual(importSampleRecords(once,archive),once)
})
