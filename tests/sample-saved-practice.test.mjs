import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import test from 'node:test'
import { runnerImport } from 'vite'
import { viteOptions } from './load-ui.mjs'

const load = async name => (await runnerImport('./src/' + name + '.ts',viteOptions)).module
const [{upgradeSampleMaterials},{storiesForRole},{sourceVersion},{preferredReviewVersion},{importSampleRecords},{createSampleWorkspace},
  {refreshPendingSampleMotivation},{savePreparationView,preparationView}] = await Promise.all(
  ['sample-workspace','profile-role','preparation-version','review-version','sample-record-import','sample-workspace','sample-saved-practice','workspace-navigation'].map(load))
// Unedited bilingual materials produced with the shipped v33 generator and opened/saved by v34.
// Keep the serialized old records independent of the generator and migration under test.
const read = () => JSON.parse(readFileSync(new URL('./fixtures/saved-sample-v34.json',import.meta.url),'utf8'))

test('opening or restoring the v34 browser records upgrades both factory shortlists and saved motivation versions immediately', () => {
  const old = read()
  assert.deepEqual(old.profile.studies.map(s=>s.storyIds.length),[4,4])
  for (const state of [upgradeSampleMaterials(old),importSampleRecords(createSampleWorkspace(),old)]) {
    for (const prior of old.profile.studies) {
      const study = state.profile.studies.find(s=>s.id===prior.id)
      const projects = storiesForRole({...state,profile:{...state.profile,sourceId:study.portraitSourceId}},study,true)
      assert.equal(projects.length,3)
      assert.ok(projects.every(item=>item.kind==='internship'))
      assert.ok(prior.storyIds.every(key=>state.profile.experiences.some(s=>s.id===key)))
      const formerlySelected=old.profile.experiences.filter(s=>prior.storyIds.includes(s.id))
      assert.deepEqual(state.profile.experiences.filter(s=>prior.storyIds.includes(s.id)),formerlySelected)
      const before=old.interviews.find(r=>r.role===study.role), room=state.interviews.find(r=>r.id===before.id)
      const card=room.prep.find(item=>item.id===before.prep[0].id)
      assert.match(sourceVersion(card).text,/^我想/)
      assert.equal(card.versions[0].text,before.prep[0].versions[0].text)
    }
    const lin=state.interviews.find(r=>r.id===old.interviews[0].id), first=lin.review.find(turn=>turn.id===old.interviews[0].review[0].id)
    assert.match(first.answer,/^确实，光看公司挺跳的/u)
    assert.match(preferredReviewVersion(first).text,/^我想做市场营销管培生/u)
    assert.equal(first.versions[0].text,old.interviews[0].review[0].versions[0].text)
    assert.equal(upgradeSampleMaterials(state),state)
  }
})

test('retains deliberate order, edited manuscripts, replacement sources and private or edited preparatory scripts', () => {
  for (const customize of [
    data => data.profile.studies[0].storyIds.reverse(),
    data => {data.profile.studies[0].recommendationsRanked=true},
    data => {data.profile.experiences[2].edited=true},
    data => {data.profile.experiences[1].translations.en.detail+=' A private note.'},
    data => {data.sources.find(doc=>doc.id===data.profile.studies[0].portraitSourceId).text+='\nMy notes'},
  ]) {
    const prior=read(), first=prior.interviews[0].prep[0];customize(prior)
    first.versions.push({...first.versions[0],id:'my-draft',origin:'edited',text:'我会用自己的说法'})
    const updated=upgradeSampleMaterials(prior)
    assert.deepEqual(updated.profile.studies[0].storyIds,prior.profile.studies[0].storyIds)
    assert.equal(updated.interviews[0].prep[0],first)
  }
})

test('a draft left in the same browser tab upgrades from its original room and keeps its ID', () => {
  const data=read(), room=data.interviews[0], entries=new Map()
  globalThis.sessionStorage={getItem:key=>entries.get(key)??null,setItem:(key,val)=>entries.set(key,val)}
  try {
    const item=room.prep[0]
    savePreparationView(true,room.id,{active:'motivation',pending:[{item,tasks:[]}]})
    refreshPendingSampleMotivation(data)
    const updated=preparationView(true,room.id).pending[0].item
    assert.match(sourceVersion(updated).text,/^我想/)
    assert.equal(updated.id,item.id)
    const encoded=[...entries.values()]
    refreshPendingSampleMotivation(data)
    assert.deepEqual([...entries.values()],encoded)
  } finally {delete globalThis.sessionStorage}
})

test('a learner’s change to the focus of an otherwise factory motivation card survives an upgrade', () => {
  const data = read(), before = data.interviews[0].prep[0]
  sourceVersion(before).content.focus = '我想讲选择这个行业的个人原因。'
  assert.equal(upgradeSampleMaterials(data).interviews[0].prep[0],before)
})
