import assert from 'node:assert/strict'
import test from 'node:test'
import { runnerImport } from 'vite'
import { viteOptions } from './load-ui.mjs'

const { module: { samplePreparationOptions } } = await runnerImport('./src/sample-preparation.ts', viteOptions)
const { module: { recipes } } = await runnerImport('./src/coaching-recipes.ts', viteOptions)
const { module: { demoStories } } = await runnerImport('./src/demo-data.ts', viteOptions)

test('each sample preparation direction has a different second question with the correct sources and answer type', () => {
  for (const [section, directions] of Object.entries(recipes)) {
    for (const { id } of directions) {
      const projects = section === 'cases' ? demoStories.map((_, i) => i) : [0]
      for (const project of projects) {
        const options = samplePreparationOptions(section, id, project)
        assert.ok(options.length >= 2, section + '/' + id)
        assert.equal(new Set(options.map(row => row.question)).size, options.length)
        for (const option of options) {
          if (section === 'questions') assert.equal(option.script, '')
          else assert.ok(option.script.length > 90)
          if (['jd', 'scenarios'].includes(section)) assert.equal(option.storyIndex, undefined)
          if (section === 'intro') {
            assert.match(option.script, /林禾/)
            assert.match(option.script, /腾讯音乐/)
            assert.match(option.script, /奥美/)
            assert.doesNotMatch(option.script, /校园|书市/)
          }
          if (section === 'cases') {
            assert.equal(option.storyIndex, project)
            assert.equal(option.followUps.length, 2)
          }
        }
      }
    }
  }
})

test('a project and its alternate each drill a different decision in three spoken steps and carry their own probes', async () => {
  const { module: { samplePreparationOptionsEn } } = await runnerImport('./src/sample-preparation-en.ts', viteOptions)
  for (const [index, story] of demoStories.entries()) {
    const [first, alternate] = samplePreparationOptions('cases', 'star', index)
    assert.equal(first.script, story.script)
    assert.deepEqual(first.followUps, story.followUps)
    assert.notEqual(first.followUps[0].question, alternate.followUps[0].question)
    for (const card of [first, alternate]) {
      const characters = [...card.script.matchAll(/\p{Script=Han}/gu)].length
      assert.ok(characters >= 400 && characters <= 500, card.question)
      assert.deepEqual(card.script.split('\n\n').slice(1, 4).map(step => step.slice(0, 3)), ['第一，','第二，','第三，'])
      assert.ok(card.followUps.every(probe => probe.question && probe.answer))
    }
    for (const english of samplePreparationOptionsEn('cases', 'star', index)) {
      assert.deepEqual(english.script.split('\n\n').slice(1, 4).map(step => step.split(',')[0]), ['First','Second','Third'])
      assert.ok(english.followUps.every(probe => probe.question && probe.answer))
    }
  }
  const [beverage, report] = samplePreparationOptions('cases', 'star', 1)
  assert.match(beverage.question, /饮品品牌.*调研/u)
  assert.doesNotMatch(beverage.script, /月报|母婴/u)
  assert.match(report.question, /竞品.*月报/u)
})

test('behavioral preparation follows the specific project in the spoken answer and answers a probe without repeating the original', async () => {
  const { module: { caseBehaviorOptions } } = await runnerImport('./src/demo-ai.ts', viteOptions)
  for (const language of ['zh', 'en']) {
    const flavor = language === 'zh' ? /口味|饮品|喜欢/u : /taste|drink|pick/i
    const report = language === 'zh' ? /月报|互动/u : /report|engagement/i
    const pitch = language === 'zh' ? /母婴|比稿/u : /pitch|mother-and-baby/i
    for (const [id, topic] of [['analysis', flavor], ['influence', report], ['goal', report], ['leadership', report], ['innovation', report], ['priorities', pitch]]) {
      const [main, probe] = caseBehaviorOptions(id, 1, language)
      assert.match(main.followUps[0].question, topic)
      assert.ok(probe.question.includes(main.followUps[0].question))
      assert.equal(probe.script, main.followUps[0].answer)
      assert.deepEqual(probe.followUps, main.followUps.slice(1))
    }
  }
})

test('selecting a saved career question regenerates its three-stage plan and grounded probes in either offline language', async () => {
  const { module: { sampleAiResponse } } = await runnerImport('./src/demo-ai.ts', viteOptions)
  const { module: { sampleTarget, sampleResumeText } } = await runnerImport('./src/demo-data.ts', viteOptions)
  const { module: { samplePreparationOptionsEn } } = await runnerImport('./src/sample-preparation-en.ts', viteOptions)
  const selectedQuestion = samplePreparationOptions('motivation', 'motivation', 0)[1].question
  for (const language of ['zh', 'en']) {
    const { items: [card] } = sampleAiResponse('prepare/motivation', { ...sampleTarget, format:'spoken-v4', expand:false,
      recipe:'motivation', experiences:[], existingQuestions:[], history:[], resume:{id:'r', text:sampleResumeText}, selectedQuestion }, language)
    const expected = (language === 'zh' ? samplePreparationOptions : samplePreparationOptionsEn)('motivation', 'motivation', 0)[1]
    assert.equal(card.question, expected.question)
    assert.equal(card.script.split('\n\n').length, 3)
    assert.equal(card.followUps.length, 2)
    for (const row of card.followUps) {
      const phrase = row.question.match(/“([^”]+)”/u)?.[1]
      assert.ok(phrase && card.script.includes(phrase))
      assert.ok(row.answer)
    }
  }
})

test('the full composite introduction cites the four enterprise projects and never substitutes them for historical evidence', async () => {
  const { module: { sampleAiResponse, sampleStoryIndex } } = await runnerImport('./src/demo-ai.ts', viteOptions)
  const { module: { sampleTarget, sampleResumeText, sampleStoryQuotes, previousSampleResume, v2SampleResume, v3SampleResume } } = await runnerImport('./src/demo-data.ts', viteOptions)
  const { module: { displayVersion } } = await runnerImport('./src/preparation-version.ts', viteOptions)
  const { experiences } = sampleAiResponse('profile/extract', {format:'star', text:sampleResumeText})
  assert.deepEqual(experiences.map(sampleStoryIndex), [0,1,2,3])
  assert.ok(experiences.every(row => row.kind === 'internship' && sampleResumeText.includes(row.quote)))
  const portrait = sampleAiResponse('profile/portrait', {...sampleTarget, resumeText:sampleResumeText})
  assert.deepEqual(portrait.competencies.map(row => row.resumeOrganization), ['腾讯音乐娱乐集团','奥美广告','蔚来','TCL 实业控股'])
  for (const language of ['en','zh']) {
    const input = {...sampleTarget, format:'spoken-v4', recipe:'long', experiences:[], resume:{id:'doc', text:sampleResumeText}}
    const { items:[card] } = sampleAiResponse('prepare/intro', input, language)
    const organisations = language === 'en' ? ['Tencent Music','Ogilvy','NIO','TCL'] : ['腾讯音乐','奥美','蔚来','TCL']
    assert.ok(organisations.every(company => card.script.includes(company)))
    assert.deepEqual(new Set(card.evidence.filter(row=>row.sourceId==='doc').map(row=>row.quote)), new Set(sampleStoryQuotes))
    const { items:[partial] } = sampleAiResponse('prepare/intro', {
      ...input, resume:undefined, experiences:experiences.slice(0,2).map((row,i)=>({...row, id:'experience-'+i})),
    }, language)
    assert.doesNotMatch(partial.script, /NIO|蔚来|TCL/u)
    assert.deepEqual(partial.sourceIds, ['jd','experience-0','experience-1'])
    for (const version of [card, partial]) {
      assert.equal(version.outline.length, 2)
      assert.match(version.outline[0], language === 'zh' ? /消费者.*奥美.*盲测/u : /consumer.*ogilvy.*tasting/iu)
      assert.match(version.outline[1], language === 'zh' ? /会员.*点击率.*开通量/u : /membership.*clicks.*activations/iu)
      assert.deepEqual(version.evidence.filter(row=>row.sourceId==='jd').map(row=>row.quote), demoStories.slice(0,2).map(story=>story.requirement))
      const translation = language === 'zh' ? 'en' : 'zh'
      const opposite = displayVersion({ section:'intro', versions:[{
        id:'v1', origin:'generated', sampleReference:true, language, text:version.script, content:version,
      }] }, translation)
      assert.equal(opposite.language, translation)
      assert.deepEqual(opposite.content.outline, sampleAiResponse('prepare/intro', input, translation).items[0].outline)
    }
    for (const historical of [previousSampleResume, v2SampleResume, v3SampleResume]) {
      assert.throws(() => sampleAiResponse('prepare/intro', {...input, resume:{id:'doc',text:historical}}, language), /sample_mismatch/)
    }
  }
})

test('the TCL programme alone supports eight different behavioral angles and follow-ups in both languages', async () => {
  const { module: { sampleAiResponse, samplePrepCounterpart } } = await runnerImport('./src/demo-ai.ts', viteOptions)
  const { module: { sampleTarget, sampleResumeText, sampleStoryQuotes } } = await runnerImport('./src/demo-data.ts', viteOptions)
  const point = sampleStoryQuotes[3]
  const start = sampleResumeText.indexOf(point)
  const {experiences} = sampleAiResponse('profile/extract', {format:'star',text:sampleResumeText,selectedPoints:[{start,end:start+point.length}]})
  assert.equal(experiences.length,1)
  const story = {...experiences[0],id:'programme'}
  for (const language of ['zh','en']) {
    const { answers } = sampleAiResponse('profile/behavioral',{...sampleTarget,experiences:[story]},language)
    assert.equal(answers.length,8)
    assert.equal(new Set(answers.map(row=>row.script)).size,8)
    for(const answer of answers) {
      assert.equal(answer.experienceId,'programme')
      const input = {...sampleTarget,format:'spoken-v4',recipe:'star',experiences:[story],caseId:'programme',behavioralId:answer.id}
      const {items:[card]} = sampleAiResponse('prepare/cases',input,language)
      assert.equal(card.script,answer.script)
      assert.ok(card.followUps.length && card.followUps.every(row=>row.question && row.answer))
      assert.equal(card.evidence.find(row=>row.sourceId==='programme').quote,point)
      const translated = samplePrepCounterpart({section:'cases'},{sampleReference:true,origin:'generated',language,content:{question:card.question},text:card.script},language==='en'?'zh':'en')
      assert.ok(translated.script)
    }
  }
})
