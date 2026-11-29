import assert from 'node:assert/strict'
import test from 'node:test'
import { createElement as h } from 'react'
import { renderToStaticMarkup } from 'react-dom/server'
import { runnerImport } from 'vite'
import { loadChartViews, viteOptions } from './load-ui.mjs'

const load = async file => (await runnerImport('./src/' + file, viteOptions)).module
const [{ sampleAiResponse, localizedSampleReview }, { demoReview, sampleTarget, sampleResumeText },
  { recipes }, { newDraft }, { displayVersion }, { emptyData }] = await Promise.all([
  'demo-ai.ts','demo-data.ts','coaching-recipes.ts','preparation-deck.ts','preparation-version.ts','model.ts',
].map(load))
const { LanguageContext, Dashboard, CompanionSettings, ConnectionSettings, RecordTransferPanel, SampleMock } = await loadChartViews()
const han = /\p{Script=Han}/u
const saved = value => ({...value, generatedLanguage:'zh'})
const stories = sampleAiResponse('profile/extract', {format:'star',text:sampleResumeText}).experiences.map((story, i) => saved({...story,id:'s'+i}))
const plain = markup => markup.replace(/<[^>]+>/gu,' ')

test('all English teaching cards generate offline with unchanged source quotes and switch back without losing edits', () => {
  for (const [section, directions] of Object.entries(recipes)) for (const recipe of directions) {
    const request = {...sampleTarget,round:'Round 1',interviewerRole:'Business interview',format:'spoken-v4',recipe:recipe.id,
      experiences:stories,resume:{id:'source',text:sampleResumeText},caseId:'s1'}
    const card = sampleAiResponse('prepare/'+section,request,'en').items[0]
    for(const field of [card.question, card.focus, card.script, ...card.followUps.flatMap(row=>[row.question,row.answer]),...card.checklist.map(row=>row.text)]) {
      assert.doesNotMatch(field,han)
    }
    for(const row of card.evidence) assert.ok((row.sourceId==='jd'? sampleTarget.jd:sampleResumeText).includes(row.quote))
    const draft = newDraft(card,section,recipe.id,'en',undefined,true)
    const original = draft.item.versions[0]
    const translated = displayVersion(draft.item,'zh')
    assert.match(translated.content.question,han)
    assert.equal(translated.language,'zh')
    assert.equal(draft.item.versions.length,1)
    if(section!=='questions') assert.match(draft.tasks[0].translations.zh,han)
    if(section!=='intro') {
      const next = sampleAiResponse('prepare/'+section,{...request,expand:true,existingQuestions:[translated.content.question]},'en').items[0]
      assert.notEqual(next.question,card.question)
    }
    const edited = {...original,id:'e',origin:'edited',text:'My own words',content:{...original.content,script:'My own words'}}
    assert.equal(displayVersion({...draft.item,versions:[original,edited]},'zh'),edited)
  }
})

test('English review uses original-language evidence, later clarification and a separate local display for exact presets', () => {
  const row=demoReview[1], followUp=demoReview[2]
  const input={...sampleTarget,question:row.question,answer:row.answer}
  delete input.company
  const score=sampleAiResponse('review/score',{...input,format:'assessment-v3'},'en')
  for(const value of [score.intent,score.strength,...score.suggestions,...score.weaknesses]) assert.doesNotMatch(value,han)
  assert.ok(score.evidence.every(quote=>row.answer.includes(quote)))
  const output=sampleAiResponse('review/optimize',{...input,format:'spoken-review-v2',feedback:{intent:score.intent},
    experiences:[],conversation:[{question:followUp.question,answer:followUp.answer,when:'after',linked:true}]},'en')
  assert.match(output.optimized,/membership page/i)
  assert.match(output.optimized,/same benefit|returned/iu)
  assert.match(output.optimized,/would|proposed/iu)
  const item={...row,sampleAssessment:true,feedback:{...score,language:'en'}}
  const version={id:'v',sampleReference:true,origin:'generated',language:'en',text:output.optimized}
  const translated=localizedSampleReview(item,'zh',version)
  assert.match(translated.version.text,han)
  assert.match(translated.feedback.intent,han)
  assert.deepEqual(localizedSampleReview({...item,feedback:{...item.feedback,strength:'Personal note'}},'zh',{...version,origin:'edited'}),{feedback:undefined,version:undefined})
})

test('each scored sample turn has two distinct offline rewrites without a résumé, with bilingual counterparts', () => {
  for (const item of demoReview.filter(row => !row.recordOnly)) {
    const input = { role:sampleTarget.role, jd:sampleTarget.jd, question:item.question, answer:item.answer,
      format:'spoken-review-v2', experiences:[], conversation:[], feedback:{} }
    for (const language of ['zh','en']) {
      const other = language === 'zh' ? 'en' : 'zh'
      const original = sampleAiResponse('review/optimize', input, language).optimized
      const alternate = sampleAiResponse('review/optimize', {...input,variation:1}, language).optimized
      assert.ok(alternate.length > 35)
      assert.notEqual(alternate,original,item.question)
      const displayed = localizedSampleReview(item, other, {origin:'generated',sampleReference:true,language,text:alternate})
      assert.equal(displayed.version?.text, sampleAiResponse('review/optimize', {...input,variation:1}, other).optimized)
    }
  }
})

test('independent launch questions coach media allocation and retail diagnosis in both languages', () => {
  const budget = demoReview[13], distribution = demoReview[14]
  const review = (item, language) => {
    const input = {role:sampleTarget.role, jd:sampleTarget.jd, question:item.question, answer:item.answer}
    const feedback = sampleAiResponse('review/score', {...input,format:'assessment-v3'}, language)
    assert.ok(feedback.evidence.every(quote => item.answer.includes(quote)))
    return sampleAiResponse('review/optimize', {...input,format:'spoken-review-v2',experiences:[],conversation:[],feedback:{strength:feedback.strength,intent:feedback.intent,weaknesses:feedback.weaknesses,suggestions:feedback.suggestions,missing:feedback.missing}}, language).optimized
  }
  assert.match(budget.question, /内容制作和媒体投放/u)
  assert.match(distribution.question, /便利店销量/u)
  for (const language of ['zh','en']) {
    const remit = review(budget, language)
    assert.match(remit, /素材|creative/iu)
    const spoken = review(distribution, language)
    assert.match(spoken,/有货|stock/iu)
    assert.match(spoken,/顾客|shopper/iu)
  }
})

test('English behavioral references, mock drill and Settings use the selected interface language', t => {
  globalThis.window = new EventTarget()
  t.after(()=>{delete globalThis.window})
  const {answers}=sampleAiResponse('profile/behavioral',{...sampleTarget,experiences:stories},'en')
  assert.equal(answers.length,8)
  assert.ok(answers.every(row=> !han.test(row.question+row.script) && row.alternatives.every(alt=>!han.test(alt.script))))
  const data=emptyData()
  data.settings.reportLanguage='en'
  const markup=renderToStaticMarkup(h(LanguageContext.Provider,{value:'en'},h('main',null,
    h(CompanionSettings,{data,cloud:false}),h(ConnectionSettings,{language:'en',status:{configured:false}}),
    h(RecordTransferPanel,{data}),h(SampleMock,{mode:'quick',language:'en',close:()=>{}}))))
  assert.doesNotMatch(plain(markup),han)
  for(const title of ['Reading voice','AI connection','Export records','the work most relevant to brand marketing']) assert.ok(plain(markup).includes(title))
})

test('English home translates the original sample identity while edited and personal labels stay verbatim', async () => {
  const { createSampleWorkspace } = await load('sample-workspace.ts')
  const data = createSampleWorkspace()
  const sample = data.interviews[0]
  const render = (language, interviews) => renderToStaticMarkup(h(LanguageContext.Provider, {value:language},
    h(Dashboard, {data:{...data, settings:{...data.settings, reportLanguage:language}, interviews}, navigate() {}, onCreated() {}, save() {}})))
  const english = render('en', [sample])
  assert.match(english, /id="focus-title">Marketing and Operations Trainee</)
  assert.match(english, /class="entry-company">Consumer brand/)
  assert.ok(!english.includes(sample.role) && !english.includes(sample.company))
  assert.match(render('zh', [sample]), /id="focus-title">市场营销与运营培训生</)
  const personal = render('en', [{...sample, id:'personal-record'}])
  assert.ok(personal.includes(sample.role) && personal.includes(sample.company))
  const edited = render('en', [{...sample, role:'门店经理'}])
  assert.match(edited, /id="focus-title">门店经理</)
  assert.ok(edited.includes('Consumer brand'))
  assert.equal(sample.role, '市场营销与运营培训生')
})

test('new rehearsals start with the enterprise case while older saved answers retain their original prompt', t => {
  globalThis.window = new EventTarget()
  t.after(() => { delete globalThis.window })
  const previous = globalThis.sessionStorage
  t.after(() => { if (previous === undefined) delete globalThis.sessionStorage; else globalThis.sessionStorage = previous })
  for (const mode of ['quick','full']) {
    for (const deckVersion of [undefined,2]) {
      const old = {id:'sample',mode,answers:['My own introduction'],draft:'My unfinished answer',comparing:false,deckVersion}
      globalThis.sessionStorage = {getItem:key => key === 'interviewloop.mock.example' ? JSON.stringify(old) : null}
      const page = renderToStaticMarkup(h(LanguageContext.Provider,{value:'en'},h(SampleMock,{mode,language:'en',close:()=>{}})))
      const [current, history] = page.split('<details>')
      assert.match(current, /1 \/ (?:5|10)|Question 1/u)
      assert.doesNotMatch(current, /My unfinished answer|replenishment|workshop/iu)
      assert.ok(history.includes('My own introduction') && history.includes('My unfinished answer'))
      assert.match(history, deckVersion === 2 ? /poster|workshop|advertis/i : /stores|replenishment|delivery/i)
    }
  }
})

test('a v4 marketing rehearsal preserves its draft beside the question it originally asked', t => {
  globalThis.window = new EventTarget()
  t.after(() => { delete globalThis.window })
  const previous=globalThis.sessionStorage
  t.after(()=>{ if(previous===undefined) delete globalThis.sessionStorage; else globalThis.sessionStorage=previous })
  const draft={id:'old-marketing',mode:'full',answers:['My intro'],draft:'My answer about paid-user segments',comparing:true}
  globalThis.sessionStorage={getItem:key=>key==='interviewloop.mock.example.enterprise-v1.full'?JSON.stringify(draft):null}
  const page=renderToStaticMarkup(h(LanguageContext.Provider,{value:'zh'},h(SampleMock,{mode:'full',language:'zh',close:()=>{}})))
  const [current,history]=page.split('<details>')
  assert.match(current,/挑跟品牌营销最相关的经历说/)
  assert.doesNotMatch(current,/My answer about paid-user segments/)
  assert.match(history,/做酷狗唱唱的会员增长时，你对不同用户分别做了什么/)
  assert.match(history,/My answer about paid-user segments/)
})
