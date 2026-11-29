import assert from 'node:assert/strict'
import test from 'node:test'
import { runnerImport } from 'vite'
import { viteOptions } from './load-ui.mjs'

const load = async name => (await runnerImport('./src/' + name + '.ts', viteOptions)).module
const [{createSampleWorkspace,upgradeSampleMaterials},{sampleRecordings},{importSampleRecords},{preferredReviewVersion},{sampleAiResponse}] =
  await Promise.all(['sample-workspace','sample-recordings','sample-record-import','review-version','demo-ai'].map(load))

// A deliberately frozen fixture from the last release, as saved by the offline rewrite button.
const formerXuOpening = '原来先介绍产品，再演示。我把庭院里的使用动作提前到开头，功能讲解跟在后面。交给剪辑的是新的脚本顺序，回看时要比较到达演示节点的观众比例。'
const formerLinSignal = '我不会只凭一次点击就优先投。先看入口，再看他会不会因为同一个权益主动回来，最后用实际开通检查判断。'
const old = (id, text) => ({id, text, language:'zh',origin:'generated',sampleReference:true})
function saveVersion(data,recording,index,version,overrides = {}) {
  return {...data,interviews:data.interviews.map(room => room.id !== recording.id ? room : {...room,
    review:room.review.map((row,i) => i !== index ? row : {...row,versions:[version],preferredVersionId:version.id,...overrides})})}
}
const rowAt = (data,recording,index) => data.interviews.find(room => room.id === recording.id).review[index]

test('old factory drafts refresh on read, keeping the transcript, preferred language, translations and edits in history', () => {
  const [lin,xu] = sampleRecordings
  let data = createSampleWorkspace()
  const xuOld = old('xu-before',formerXuOpening)
  const translation = {id:'my-translation',origin:'translated',sourceVersionId:xuOld.id,text:'My translation of the old draft',language:'en'}
  const edit = {id:'earlier-edit',origin:'edited',text:'自己保存的另一版',language:'zh'}
  data = saveVersion(data,xu,1,xuOld,{versions:[edit,xuOld,translation],tags:['自留'],evidence:[xu.guides[1].evidence]})
  data = saveVersion(data,lin,2,old('lin-before',formerLinSignal))
  const updated = upgradeSampleMaterials(data)
  assert.equal(updated.sources,data.sources)
  for (const [recording,which] of [[lin,2],[xu,1]]) {
    const before = rowAt(data,recording,which), after = rowAt(updated,recording,which)
    const preferred = preferredReviewVersion(after)
    assert.deepEqual({...after,versions:before.versions,preferredVersionId:before.preferredVersionId},before)
    assert.deepEqual(after.versions.slice(0,-1),before.versions)
    assert.equal(preferred.text,recording.guides[which].zh.compact)
    assert.equal(preferred.sourceVersionId,before.preferredVersionId)
    // Independent restores of the same saved version can merge without adding duplicates.
    assert.equal(preferred.id,preferredReviewVersion(rowAt(upgradeSampleMaterials(data),recording,which)).id)
  }
  assert.equal(upgradeSampleMaterials(updated),updated)
  const freshXu = rowAt(updated,xu,1)
  const reselected = saveVersion(updated,xu,1,xuOld,{versions:freshXu.versions})
  assert.equal(upgradeSampleMaterials(reselected),reselected)
})

test('only proven factory drafts of active sample turns are eligible, including when restoring a previous export', () => {
  const [,xu] = sampleRecordings, version = old('old-opening',formerXuOpening), factory = createSampleWorkspace()
  const source = rowAt(factory,xu,1)
  for (const [chosen,changes] of [
    [{...version,origin:'edited'},{}],[{...version,text:version.text + ' 我的笔记。'},{}],
    [{...version,sampleReference:undefined},{}],[version,{archivedSampleReview:true}],
    [version,{answer:source.answer + ' 当时我的补充。'}],[version,{notesSourceId:'my-import'}],
  ]) {
    const data = saveVersion(factory,xu,1,chosen,changes)
    assert.equal(upgradeSampleMaterials(data),data)
  }
  const data = saveVersion(factory,xu,1,version)
  const renamed = {...data,interviews:data.interviews.map(room => room.id === xu.id ? {...room,jd:'我上传的岗位说明'} : room)}
  assert.equal(upgradeSampleMaterials(renamed),renamed)
  const restored = importSampleRecords(factory,data)
  assert.equal(preferredReviewVersion(rowAt(restored,xu,1)).text,xu.guides[1].zh.compact)
  assert.equal(rowAt(restored,xu,1).answer,source.answer)
})

test('both versions of the overseas-brand walkthrough retain the decision, evidence and personal contribution', () => {
  const [,xu] = sampleRecordings
  const cues = [
    {zh:[/脚本/,/剪辑|观众/,/简报/,/买手/],en:[/script/i,/editor|viewer/i,/brief/i,/buyer/i]},
    {zh:[/脚本/,/剪辑/,/庭院/,/演示|操作/],en:[/script/i,/editor/i,/garden/i,/operation|demo/i]},
    {zh:[/22%/,/250 万/,/相近|相似/,/动作|功能/,/整体|团队/],en:[/22%/,/2.5 million/,/comparab|similar/i,/demo|operation/i,/team/i]},
    {zh:[/三组/,/园艺/,/设计/,/使用|任务/,/点击/],en:[/three/i,/gardening/i,/design/i,/task|use/i,/click/i]},
  ]
  for (const [index,expected] of cues.entries()) {
    const {question,answer} = xu.turns[index]
    const input = {role:xu.target.role,jd:xu.target.jd,format:'spoken-review-v2',question,answer,experiences:[]}
    for (const language of ['zh','en']) for (const variation of [0,1]) {
      const {optimized} = sampleAiResponse('review/optimize',{...input,variation},language)
      for (const cue of expected[language]) assert.match(optimized,cue)
      assert.notEqual(optimized,answer)
    }
  }
})
