import assert from 'node:assert/strict'
import test from 'node:test'
import { createElement } from 'react'
import { renderToStaticMarkup } from 'react-dom/server'
import { emptyData } from '../src/model.ts'
import { loadChartViews } from './load-ui.mjs'

const { Dashboard, Insights, ReviewWorkspace, LanguageContext, CoverageChart, PreparationChart,
  addPracticeQuestion, coverage, prepBySection, reviewCoverageGroup } = await loadChartViews()

function interview(id, date = '', status = 'pending') {
  return { id, company: id, role: 'Role ' + id, jd: 'Role description', round: '', date, status,
    prep: [], checklist: [], review: [], sourceIds: [] }
}

function markup(View, props, language = 'en') {
  return renderToStaticMarkup(createElement(LanguageContext.Provider, { value: language }, createElement(View, props)))
}

function dashboard(interviews, language = 'en') {
  const data = { ...emptyData(), interviews, settings: { reportLanguage: language } }
  return markup(Dashboard, { data, save: async () => true, navigate: () => {}, onCreated: () => {} }, language)
}

test('seven local calendar days cross leap day and count only scheduled pending/preparing records', t => {
  t.mock.timers.enable({ apis: ['Date'], now: new Date(2028, 1, 27, 23, 30).getTime() })
  const html = dashboard([
    interview('a', '2028-02-29'), interview('b', '2028-02-29', 'preparing'),
    interview('complete', '2028-02-29', 'reviewed'), interview('late', '2028-03-05'),
    interview('earlier', '2028-02-26'), interview('end', '2028-03-04'), interview('undated'),
  ])
  const days = [...html.matchAll(/<button\b[^>]*class="week-day"[^>]*>[\s\S]*?<\/button>/g)].map(match => match[0])
  assert.equal(days.length, 7)
  assert.ok(days[0].includes('2028-02-27'))
  assert.ok(days[6].includes('2028-03-04'))
  assert.deepEqual(days.map(day => Number(day.match(/class="week-count">(\d+)</)[1])), [0, 0, 2, 0, 0, 0, 1])
})

test('the calendar sits beside interview history with empty and single-featured states', () => {
  const empty = dashboard([])
  assert.match(empty, /class="studio-planner"><section class="week-schedule"[\s\S]*?<\/section><section class="journal-history"/)
  assert.match(empty, /Your interviews and completed practice sessions will appear here/)
  assert.doesNotMatch(empty, /preparation-load|studio-walkthrough|journal-directory|journal-summary|journal-counts/)
  const html = dashboard([interview('only')])
  assert.match(html, /id="focus-title">Role only</)
  assert.match(html, /class="interview-line" href="\/interviews\/only\/prepare"/)
})

test('new unanswered drafts, legacy text-only answers, and translations each count once', () => {
  const unscripted = addPracticeQuestion(interview('one'), { section: 'intro', language: 'en', question: 'Introduce yourself', answer: '' })
  assert.equal(unscripted.prep.length, 1)
  const legacy = { ...unscripted.prep[0], id: 'legacy', versions: [
    { id: 'original', language: 'en', origin: 'edited', text: 'Reference answer.' },
    { id: 'translation', sourceVersionId: 'original', language: 'zh', origin: 'translated', text: '参考回答' },
  ] }
  const questions = [...unscripted.prep, legacy]
  const intro = prepBySection(questions).find(item => item.section === 'intro')
  assert.deepEqual(intro, { section: 'intro', total: 2, answered: 1 })
  const html = markup(PreparationChart, { items: questions, active: 'intro', select() {} })
  assert.match(html, /Self-introduction · Answers saved 1 \/ 2/)
  assert.doesNotMatch(html, /NaN|Infinity/)
})

test('review groups distinguish unconfirmed records and unknown from the coverage denominator', () => {
  const items = [
    { confirmed: true, coverage: 'prepared' }, { confirmed: true, coverage: 'partial' },
    { confirmed: true, coverage: 'unprepared' }, { confirmed: true, coverage: 'unknown' },
    { confirmed: false, coverage: 'prepared' }, {}, { confirmed: true },
  ]
  assert.deepEqual(items.map(reviewCoverageGroup), ['prepared', 'partial', 'unprepared', 'unknown', 'pending', 'pending', 'pending'])
  assert.deepEqual(coverage({ review: items }), { prepared: 1, partial: 1, total: 3 })
  const html = markup(CoverageChart, { items, filter: 'partial', select() {} })
  assert.match(html, /coverage-partial" aria-pressed="true"/)
  assert.match(html, /33% \(1\/3\)/)
})

test('review shows five labelled score bars with grounded coaching, without duplicate metadata; missing scores stay ungraded', () => {
  const item = { id: 'record', question: 'How did you prioritise?', questionLanguage: 'en', answer: 'I ranked the highest-value accounts first.',
    confirmed: true, evidence: ['highest-value accounts'], versions: [], scores: { relevance: 4, evidence: 3, structure: null },
    feedback: { language:'en', intent:'The interviewer is looking for a decision rule.', strength:'The ranking is explicit.',
      weaknesses:[], suggestions:['Explain how the top accounts performed.'], missing:[] } }
  const record = { ...interview('report', '', 'reviewed'), review:[item] }
  const data = { ...emptyData(), settings:{reportLanguage:'en'}, interviews:[record] }
  const html = markup(ReviewWorkspace, { data, interview:record, save:async () => true, aiAvailable:false })
  const panel = html.match(/<section class="review-score-panel"[\s\S]*?<\/section>/)[0]
  assert.equal((panel.match(/class="review-score-track"/g) || []).length, 5)
  assert.equal((panel.match(/Not scored/g) || []).length, 3)
  assert.match(panel, /<strong>3.5<small> \/ 5/)
  for (const text of [item.feedback.intent, item.feedback.strength, item.feedback.suggestions[0], item.evidence[0]]) assert.ok(panel.includes(text))
  assert.match(panel,/review-suggestion/)
  assert.doesNotMatch(html,/class="review-practice"|View parent question/)
  assert.doesNotMatch(html, /id="original-answer-record"|class="review-metadata"|Rate my answer/)
})

test('insights counts the filtered lists from real tasks including legacy untagged actions', () => {
  const data = { ...emptyData(), actions: [
    { id: 'one', reviewItemId: 'a', tag: 'data', text: 'Data open', done: false },
    { id: 'two', reviewItemId: 'b', tag: 'data', text: 'Data completed', done: true },
    { id: 'three', reviewItemId: 'c', text: 'Legacy item' },
  ] }
  const html = markup(Insights, { data, save: async () => true })
  assert.match(html, /Data · Open 1 · Done 1/)
  assert.match(html, /Unclassified · Open 1 · Done 0/)
  assert.match(html, /Data open/)
  assert.match(html, /Legacy item/)
  assert.doesNotMatch(html, /Data completed/)
})

test('empty charts render bilingual labels without fabricated percentages or undefined values', () => {
  for (const [language, week, section] of [['zh', '近七天排期', '岗位解读'], ['en', 'Next seven days', 'JD Analysis']]) {
    const home = dashboard([], language)
    assert.ok(home.includes(week))
    const prep = markup(PreparationChart, { items: [], active: 'jd', select() {} }, language)
    assert.ok(prep.includes(section))
    const review = markup(CoverageChart, { items: [], filter: 'all', select() {} }, language)
    const growth = markup(Insights, { data: emptyData(), save: async () => true }, language)
    assert.doesNotMatch([home, prep, review, growth].join(''), /NaN|Infinity|undefined%/)
    assert.doesNotMatch(growth, /data-topic=/)
  }
})

test('growth reuses a strong confirmed answer and keeps candidate questions and single-dimension scores out', () => {
  const strong = {id:'strength', question:'How did you rank the stores?', answer:'I compared like-for-like peak hours.',
    confirmed:true, versions:[], evidence:[], scores:{relevance:4,structure:4,evidence:5},
    feedback:{language:'en',strength:'The comparison controls for time of day.',weaknesses:[],suggestions:[],missing:[]}}
  const entry = {...interview('analysis'), review:[strong, {...strong,id:'thin',answer:'Not enough ratings.',scores:{evidence:5}},
    {...strong,id:'candidate',kind:'candidateQuestion',direction:'candidate',answer:'Hiring-team answer.'},
    {...strong,id:'draft',confirmed:false,answer:'Unconfirmed draft.'}]}
  const html=markup(Insights,{data:{...emptyData(),settings:{reportLanguage:'en'},interviews:[entry]},save:async()=>true})
  assert.match(html,/Answers worth reusing/)
  assert.match(html,/I compared like-for-like peak hours/)
  assert.match(html,/The comparison controls for time of day/)
  assert.doesNotMatch(html,/Not enough ratings|Hiring-team answer|Unconfirmed draft/)
})
