import assert from 'node:assert/strict'
import test from 'node:test'
import { runnerImport } from 'vite'
import { viteOptions } from './load-ui.mjs'

const load = async file => (await runnerImport('./src/' + file + '.ts', viteOptions)).module
const [{ sampleAiResponse, samplePrepCounterpart }, { sampleResumeText }, { integratedResumeText }, { sampleRecordings },
  { priorMotivationCopies }] = await Promise.all(
  ['demo-ai','demo-data','resume-catalog','sample-recordings','legacy-samples/motivation-copies'].map(load))
const resumes = [sampleResumeText,integratedResumeText]

for (const [index,recording] of sampleRecordings.entries()) {
  const text = resumes[index], target = recording.target
  const projects = sampleAiResponse('profile/extract', { ...target,text,format:'star' }).experiences
    .map((story,i) => ({...story,id:'project-'+i}))

  test(recording.name + ' answers the motivation first and uses case-specific evidence for a project or a behavioral question', () => {
    assert.equal(projects.length,3)
    for (const language of ['zh','en']) {
      const card = sampleAiResponse('prepare/motivation',{...target,format:'spoken-v4',recipe:'motivation',
        experiences:[],resume:{id:'resume',text}},language).items[0]
      assert.match(card.script,language==='zh' ? /^我想/ : /^I want /u)
      const personalInterest = language === 'zh' ? /喜欢|最投入|最享受/u : /enjoy|favourite part|I like/u
      assert.match(card.script,personalInterest)
      const whyUs = recording.guides[0][language]
      for (const draft of [whyUs.full,whyUs.compact]) {
        assert.match(draft,language==='zh' ? /^我想/ : /^I(?: want|’d like) /u)
        assert.match(draft,personalInterest)
      }
      const exactSource = projects.find(row => row.id==='project-1')
      assert.ok(text.includes(exactSource.quote))
      const project = sampleAiResponse('prepare/cases',{...target,format:'spoken-v4',recipe:'star',caseId:exactSource.id,
        experiences:projects},language).items[0]
      assert.ok(project.evidence.some(row => row.sourceId===exactSource.id && text.includes(row.quote)))
      const noun = index===0 ? (language==='zh' ? /盲测/u : /blind tasting/i) : (language==='zh' ? /登记|报名/u : /registrat/i)
      assert.match(project.script,noun)
      const {answers} = sampleAiResponse('profile/behavioral',{...target,experiences:projects,questionIds:['analysis','influence']},language)
      const analysis = answers.find(row=>row.id==='analysis'), influence = answers.find(row=>row.id==='influence')
      assert.match(analysis.script,noun)
      for (const row of [analysis,influence]) {
        assert.equal(row.alternatives.length,1)
        assert.notEqual(row.alternatives[0].experienceId,row.experienceId)
        assert.ok(projects.some(story=>story.id === row.alternatives[0].experienceId))
      }
      assert.notEqual(analysis.script.split('\n\n')[2],influence.script.split('\n\n')[2])
    }
  })
}

test('both candidate reviews preserve the actual signal and specify how a contrary result changes a decision', () => {
  for (const language of ['zh','en']) {
    const intent = sampleRecordings[0].guides[1][language], retention = sampleRecordings[1].guides[2][language]
    for (const draft of [intent.full,intent.compact,intent.limited,intent.clarified]) {
      assert.match(draft,language==='zh' ? /同一|同样|相近/u : /equally active/u)
      assert.match(draft,language==='zh' ? /比例|开通率/u : /rates?|size of that group/i)
      assert.match(draft,language==='zh' ? /周期/u : /same period/u)
    }
    for (const draft of [retention.full,retention.compact]) {
      assert.match(draft,/22%/u)
      assert.match(draft,language==='zh' ? /250 万/u : /2\.5 million/u)
      assert.match(draft,language==='zh' ? /过渡/u : /revisit the transition|shots between/u)
    }
  }
})

test('an old saved motivation still has its original bilingual counterpart, while edits remain the learner’s own', () => {
  for (const pair of priorMotivationCopies) for (const language of ['zh','en']) {
    const candidate = pair[language], other = language==='en' ? 'zh' : 'en'
    const version = {origin:'generated',sampleReference:true,language,content:candidate,text:candidate.script}
    const counterpart = samplePrepCounterpart({section:'motivation'},version,other)
    assert.equal(counterpart.script,pair[other].script)
    assert.equal(counterpart.focus,pair[other].focus)
    assert.equal(samplePrepCounterpart({section:'motivation'},{...version,origin:'edited'},other),undefined)
  }
})
