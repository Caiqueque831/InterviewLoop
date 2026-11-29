import assert from 'node:assert/strict'
import test from 'node:test'
import { emptyData } from '../src/model.ts'
import { carryPreparedStudies, findRoleStudy, integratedInterviewId, previousSampleInterviewId, replaceStudy, resumeRevision, sampleInterviewId, storiesForRole, targetRole } from '../src/profile-role.ts'
import { mergeProfileStories } from '../src/profile-stories.ts'

const regional = { company: '区域业务', role: '运营管培生', jd: '分析商品转化率' }
const merchant = { company: '商家业务', role: '运营管培生', jd: '推进商家入驻' }
const portrait = { ...regional, id: 'regional-zh', language: 'zh', competencies: [], storyIds: [], behavioral: [] }
const story = { id: 'story', kind: 'internship', title: '聚焦商品转化', detail: '我分析了商品转化率。', tags: ['数据分析'],
  evidence: { sourceId: 'resume', quote: '商品转化分析' }, roleStudyId: portrait.id }

test('opening interview prep from a company-free target retains the selected résumé’s cases', () => {
  const target = { role:regional.role, jd:regional.jd }
  const data = emptyData()
  const study = { ...portrait, company:undefined, portraitSourceId:'resume', storyIds:[story.id] }
  data.profile = { target, targetInterviewId:'custom', sourceId:'resume', experiences:[story],
    studies:[study, { ...study, id:'other-study', portraitSourceId:'other-résumé' }] }
  const room = { ...regional, id:'new-room' }
  const next = carryPreparedStudies(data, room)
  assert.deepEqual(storiesForRole(next, room), [story])
  assert.deepEqual(storiesForRole(next, target), [story])
  assert.equal(next.profile.studies.length, 3)
  assert.equal(carryPreparedStudies(next, room), next)
  assert.equal(carryPreparedStudies(data, { ...room, jd:'Different requirements' }), data)
})

test('profile uses a real interview’s live JD and keeps custom and legacy role choices available', () => {
  const data = emptyData()
  data.profile.target = { role: '自选岗位', jd: '自选描述' }
  assert.deepEqual(targetRole(data), data.profile.target)
  data.interviews = [{ ...regional, id: 'a' }, { ...merchant, id: 'b' }, { ...regional, id: 'mock', simulation: {} }]
  assert.equal(targetRole(data).id, 'b')
  data.profile.targetInterviewId = 'a'
  data.interviews[0].jd = '更新后的职位描述'
  assert.equal(targetRole(data).jd, '更新后的职位描述')
  data.profile.targetInterviewId = 'custom'
  assert.deepEqual(targetRole(data), data.profile.target)
})

test('role profiles separate employers, edited descriptions and report languages', () => {
  let data = replaceStudy(emptyData(), portrait)
  const english = { ...portrait, language: 'en', id: 'regional-en' }
  data = replaceStudy(data, english)
  const next = { ...portrait, competencies: [{name:'数据分析',quote:regional.jd}] }
  data = replaceStudy(data, next)
  assert.equal(data.profile.studies.length, 2)
  assert.equal(findRoleStudy(data, regional, 'zh'), next)
  assert.equal(findRoleStudy(data, regional, 'en'), english)
  assert.equal(findRoleStudy(data, { ...regional, jd: merchant.jd }), undefined)
  assert.equal(findRoleStudy(data, { ...regional, company: merchant.company }), undefined)
})

test('preparation reads stories for the current role and résumé, including another saved language', () => {
  let data = replaceStudy(emptyData(), { ...portrait, storyIds: [story.id] })
  const otherLanguage = { ...story, id: 'en-story', roleStudyId: 'regional-en', evidence: { ...story.evidence, sourceId: 'other-resume' } }
  data = replaceStudy(data, { ...portrait, id: otherLanguage.roleStudyId, language: 'en', storyIds: [otherLanguage.id] })
  const manual = { ...story, id: 'manual', evidence: null, roleStudyId: undefined }
  data.profile.experiences = [story, manual, otherLanguage]
  data.profile.sourceId = 'resume'
  assert.deepEqual(storiesForRole(data, regional), [story])
  data.profile.sourceId = 'other-resume'
  assert.deepEqual(storiesForRole(data, regional), [otherLanguage])
  assert.deepEqual(storiesForRole(data, merchant), [manual])
})

test('regenerating the same excerpt preserves preparation links and keeps other jobs’ scripts', () => {
  const forMerchant = { ...story, id: 'other-role-story', roleStudyId: 'merchant', detail: '针对商家运营的经历逐字稿' }
  const updated = { ...story, id: 'generated-id', detail: '我通过拆解渠道数据定位转化瓶颈。' }
  const saved = mergeProfileStories([forMerchant, story], [updated])
  assert.deepEqual(saved, [forMerchant, { ...updated, id: story.id }])
  assert.deepEqual(mergeProfileStories([story], [forMerchant]), [story, forMerchant])
})

test('opening the example interview does not replace a personal target or select fictional stories', () => {
  const data = emptyData()
  data.profile.target = regional
  data.interviews.push({ ...merchant, id: sampleInterviewId })
  data.interviews.push({ ...merchant, id: integratedInterviewId })
  data.interviews.push({ company:'雾桥邻里商业',role:'区域运营培训生',jd:'旧版示例职责',id:previousSampleInterviewId })
  assert.equal(targetRole(data), regional)
  data.interviews.unshift({ ...regional, id: 'personal-interview' })
  assert.equal(targetRole(data).id, 'personal-interview')
  data.profile.targetInterviewId = sampleInterviewId
  assert.equal(targetRole(data).id, sampleInterviewId)
  data.profile.targetInterviewId = integratedInterviewId
  assert.equal(targetRole(data).id, integratedInterviewId)

  const example = { ...story, sample: true, roleStudyId: undefined }
  data.profile.experiences = [example]
  assert.deepEqual(storiesForRole(data, regional), [])
  assert.deepEqual(storiesForRole(data, merchant, true), [example])
})

test('switching résumés for the same role preserves both sets of stories and material, and detects edits to the same document', () => {
  const first={...portrait,portraitSourceId:'cv1',portraitSourceRevision:resumeRevision('原文A'),behavioralSources:[{id:'old-ref'}]}
  const second={...portrait,id:'second-study',portraitSourceId:'cv2',portraitSourceRevision:resumeRevision('新文B')}
  let data=replaceStudy(replaceStudy(emptyData(),first),second)
  data.profile.sourceId='cv2'
  assert.equal(findRoleStudy(data,regional,'zh'),second)
  data.profile.sourceId='cv1'
  assert.equal(findRoleStudy(data,regional,'zh'),first)
  assert.notEqual(resumeRevision('原文A'),resumeRevision('原文B'))
  const refresh={...first,competencies:[{name:'沟通协作',quote:'JD'}],portraitSourceRevision:resumeRevision('原文B')}
  data=replaceStudy(data,refresh)
  assert.deepEqual(findRoleStudy(data,regional,'zh').behavioralSources,first.behavioralSources)
  assert.equal(data.profile.studies.length,2)
})

test('identical points under different employers keep distinct evidence spans and regeneration IDs', async () => {
  const {mergeProfileStories}=await import('../src/profile-stories.ts')
  const quote='I checked each dispatch record.',source='Cedar | Analyst\n'+quote+'\nElm | Analyst\n'+quote
  const first=source.indexOf(quote),last=source.lastIndexOf(quote)
  const point=(id,title,start)=>({id,title,kind:'internship',tags:['Data analysis'],detail:'I reconciled the register.',
    evidence:{sourceId:'r',quote,...(start===undefined?{}:{start,end:start+quote.length})}})
  const cedar=point('cedar','Cedar · Dispatch',first),elm=point('elm','Elm · Dispatch',last)
  const next=point('new','Elm · Reviewing dispatch',last)
  assert.deepEqual(mergeProfileStories([cedar,elm],[next],source).map(x=>[x.id,x.title]),
    [['cedar',cedar.title],['elm',next.title]])
  const legacy=point('legacy','Cedar · Dispatch')
  assert.deepEqual(mergeProfileStories([legacy],[next],source).map(x=>x.id),['legacy','new'])
})

test('bulk AI materials from an unranked older study wait in history until the user requests new recommendations',()=>{
  const target={role:'项目运营',jd:'分析运营数据。'}
  const stories=Array.from({length:19},(_,index)=>({id:'old-'+index,title:'旧稿 '+index,kind:'internship',tags:[],
    roleStudyId:'older',generatedLanguage:'zh',detail:'旧逐字稿',evidence:{sourceId:'cv',quote:'旧原文'}}))
  const study={...target,id:'older',language:'zh',portraitSourceId:'cv',storyIds:stories.map(row=>row.id),competencies:[],behavioral:[]}
  const data={...emptyData(),profile:{sourceId:'cv',experiences:stories,studies:[study]}}
  assert.deepEqual(storiesForRole(data,target),[])
  assert.equal(data.profile.experiences.length,19)
  stories[3]={...stories[3],edited:true,detail:'我修改过的经历。'}
  assert.deepEqual(storiesForRole(data,target),[stories[3]])
})
