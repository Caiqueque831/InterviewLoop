import assert from 'node:assert/strict'
import test from 'node:test'
import { runnerImport } from 'vite'
import { createElement } from 'react'
import { renderToStaticMarkup } from 'react-dom/server'
import { emptyData, scoreDimensions } from '../src/model.ts'
import { loadChartViews, viteOptions } from './load-ui.mjs'

const { module: { scoreSessions, previousSession } } = await runnerImport('./src/ability-data.ts', viteOptions)

function interview(id, date, review) {
  return { id, date, review, company: id, role: 'Test role', round: '', jd: '', status: 'reviewed',
    prep: [], checklist: [], sourceIds: [] }
}

function answer(id, extra = {}) {
  return { id, question: 'Question ' + id, answer: 'Original answer ' + id,
    confirmed: true, evidence: [], versions: [], ...extra }
}

function selfAssessment(scores) {
  return { rubricVersion: 'self-text-v1', scores }
}

test('each source keeps its own rubric, contributing questions and missing dimensions', () => {
  const row = interview('one', '2026-11-03', [
    answer('both', { rubricVersion: 'text-v1', scores: { evidence: 2, clarity: 3 },
      selfAssessment: selfAssessment({ evidence: 5, relevance: 0, structure: null }) }),
    answer('second', { selfAssessment: selfAssessment({ evidence: 2, clarity: 4, roleFit: 1.5 }) }),
    answer('unconfirmed', { confirmed: false, selfAssessment: selfAssessment({ evidence: 1 }) }),
    answer('blank', { answer: ' \n\t', rubricVersion: 'text-v1', scores: { clarity: 4 }, selfAssessment: selfAssessment({ evidence: 4 }) }),
    answer('no valid axes', { selfAssessment: selfAssessment({ evidence: 6, structure: '3', clarity: NaN }) }),
    answer('old standard', { rubricVersion: 'text-v0', scores: { evidence: 1 }, selfAssessment: { rubricVersion: 'self-v0', scores: { clarity: 1 } } }),
    answer('no standard', { scores: { roleFit: 2 } }),
  ])
  const [self] = scoreSessions([row], 'self'), [ai] = scoreSessions([row], 'ai')
  assert.equal(self.questionCount, 2)
  assert.equal(ai.questionCount, 1)
  assert.equal(self.dimensions.evidence.mean, 3.5)
  assert.deepEqual(self.dimensions.evidence.entries.map(({ item, score }) => [item.id, score]), [['second', 2], ['both', 5]])
  assert.equal(ai.dimensions.evidence.mean, 2)
  assert.equal(self.dimensions.clarity.mean, 4)
  assert.equal(ai.dimensions.clarity.mean, 3)
  assert.deepEqual(Object.keys(self.dimensions), scoreDimensions)
  for (const missing of ['roleFit', 'relevance', 'structure']) {
    assert.deepEqual(self.dimensions[missing], { mean: null, entries: [] })
    assert.deepEqual(ai.dimensions[missing], { mean: null, entries: [] })
  }
  const blank = interview('blank', '', [answer('no answer', { answer: '', selfAssessment: selfAssessment({ evidence: 5 }) })])
  assert.deepEqual(scoreSessions([blank], 'self'), [])
})

test('previous assessment requires a valid strictly earlier calendar date, identical source and rubric', () => {
  const dates = [['undated', ''], ['first', '2028-02-28'], ['invalid', '2028-02-30'], ['selected', '2028-03-01'],
    ['same day', '2028-03-01'], ['latest', '2028-03-04'], ['nearest', '2028-02-29']]
  const records = dates.map(([id, date]) => interview(id, date, [answer(id, {
    selfAssessment: selfAssessment({ relevance: 4 }), rubricVersion: 'text-v1', scores: { evidence: 3 },
  })]))
  const sessions = scoreSessions(records, 'self')
  assert.deepEqual(sessions.map(row => row.interview.date).slice(0, 5), ['2028-03-04', '2028-03-01', '2028-03-01', '2028-02-29', '2028-02-28'])
  const selected = sessions.find(row => row.interview.id === 'selected')
  const nearest = sessions.find(row => row.interview.id === 'nearest')
  const mixed = [...scoreSessions(records, 'ai'), { ...nearest, standard: 'self-text-v0' }, ...sessions]
  assert.equal(previousSession(mixed, selected), nearest)
  for (const id of ['first', 'undated', 'invalid']) {
    assert.equal(previousSession(mixed, sessions.find(row => row.interview.id === id)), undefined)
  }
})

const { Insights, ReviewWorkspace, LanguageContext, growthPractice, setPracticeDone } = await loadChartViews()
function render(View, props, language) {
  return renderToStaticMarkup(createElement(LanguageContext.Provider, { value: language }, createElement(View, props)))
}

test('the ability chart shows all five dimensions, per-axis denominators and links to the lowest rated original answer', () => {
  const data = { ...emptyData(), interviews: [
    interview('prior', '2028-02-29', [answer('early', { rubricVersion: 'text-v1', scores: { evidence: 4, clarity: 5 } })]),
    interview('current', '2028-03-02', [answer('high', { rubricVersion: 'text-v1', scores: { evidence: 4 } }),
      answer('low', { rubricVersion: 'text-v1', scores: { evidence: 1, structure: 4 }, selfAssessment: selfAssessment({ evidence: 5 }) })]),
  ] }
  for (const [language, missing, evidence] of [
    ['en', 'Clarity · Mean — · Previous 5.0 · Change — · Questions 0', 'Evidence · Mean 2.5 · Previous 4.0 · Change -1.5 · Questions 2'],
    ['zh', '表达清晰度 · 均分 — · 上场 5.0 · 变化 — · 题数 0', '证据支撑 · 均分 2.5 · 上场 4.0 · 变化 -1.5 · 题数 2'],
  ]) {
    const html = render(Insights, { data, save: async () => true }, language)
    assert.deepEqual([...html.matchAll(/<button[^>]+data-dimension="(\w+)"/g)].map(match => match[1]), scoreDimensions)
    assert.ok(html.includes(missing))
    assert.ok(html.includes(evidence))
    assert.match(html, /href="\/interviews\/current\/review#review-low"/)
    assert.doesNotMatch(html, /ability-question-evidence|data-rating-source|Question library|Suggested question groups|各场准备覆盖率/)
  }
})

test('offline review can complete unfinished records and read historical AI scores without duplicate editing or self-ratings', () => {
  const current = interview('review', '', [answer('unconfirmed', { confirmed: false }), answer('blank', { answer: '   ' }),
    answer('editable'), answer('saved', { rubricVersion: 'text-v1', scores: { evidence: 2 }, selfAssessment: selfAssessment({ evidence: 5 }) })])
  const html = render(ReviewWorkspace, { data: { ...emptyData(), interviews: [current] }, interview: current,
    aiAvailable: false, save: async () => true }, 'en')
  function row(id) { return html.match(new RegExp('<article id="review-' + id + '"[\\s\\S]*?</article>'))?.[0] ?? '' }
  for (const id of ['unconfirmed', 'blank']) {
    assert.match(row(id), /Interview answer/)
    assert.doesNotMatch(row(id), /Rate my answer|Edit self-assessment/)
  }
  assert.match(row('editable'), /Connect a model to get AI scores/)
  assert.match(row('saved'), /AI reference scores/)
  assert.doesNotMatch(row('saved'), /Edit Q&A|Rate my answer|self-assessment|Coverage match|Interview answer/)
  assert.doesNotMatch(html, /Save notes only|Get AI scores|Request new AI scores/)
})


test('automatic practice uses assessable AI dimensions and includes manually recorded practice once per question', () => {
  const rated = (id, scores) => answer(id, { rubricVersion:'text-v1', scores })
  const low = rated('low', { evidence:2, clarity:4, relevance:null })
  const mock = { ...interview('simulation', '', [rated('mock-low', { evidence:1 })]), simulation: { mode:'quick' } }
  const real = interview('real', '', [low, rated('strong', { clarity:4 }), rated('invalid', { evidence:0 }),
    answer('self', { selfAssessment:selfAssessment({ relevance:1 }) }), { ...low, id:'draft', confirmed:false }])
  const tasks = ['low','low','strong'].map((reviewItemId, index) => ({ id: 'task'+index, reviewItemId,
    text:'Practice '+index, tag:'data', done:false, evidence:[] }))
  const data = { ...emptyData(), interviews:[real, mock], actions: tasks }
  const rows = growthPractice(data)
  assert.deepEqual(rows.map(row => [row.key, row.mean, row.tasks.length]), [['mock-low',1,0], ['low',3,2], ['strong',4,1]])
  const done = setPracticeDone(data, 'low', true)
  assert.deepEqual(done.actions.map(t => t.done), [true,true,false])
  assert.equal(growthPractice(done).find(row => row.key === 'low').done, true)
  const mockDone = setPracticeDone(done, 'mock-low', true)
  assert.equal(growthPractice(mockDone)[0].done, true)
  assert.equal(mockDone.actions.length, tasks.length)
  assert.equal(growthPractice(setPracticeDone(mockDone, 'mock-low', false))[0].done, false)
  assert.equal(data.interviews[0].review[0].practiceDone, undefined)
})

test('radar overlays complete and partial scores without closing a polygon through unknown dimensions', () => {
  const scored = (key, scores) => answer(key, { rubricVersion: 'text-v1', scores })
  const data = { ...emptyData(), interviews: [
    interview('full', '2028-02-29', [scored('older', { relevance: 3, structure: 2, evidence: 2, roleFit: 5, clarity: 4 })]),
    interview('partial', '2028-03-01', [scored('latest', { relevance: 5, evidence: 2, roleFit: 3 })]),
  ] }
  const html = render(Insights, { data, save: async () => true }, 'en')
  const radar = html.match(/<svg[^>]*data-skill-radar[^>]*>[\s\S]*?<\/svg>/)?.[0] ?? ''
  const series = type => radar.match(new RegExp('<g[^>]*data-radar-series="' + type + '"[^>]*>([\\s\\S]*?)</g>'))?.[1] ?? ''
  const current = series('current'), prior = series('previous')
  assert.ok(radar)
  assert.equal((prior.match(/<circle\b/g) ?? []).length, 5)
  assert.equal((prior.match(/<polygon\b/g) ?? []).length, 1)
  assert.equal((current.match(/<circle\b/g) ?? []).length, 3)
  assert.equal((current.match(/<polygon\b/g) ?? []).length, 0)
  assert.equal((current.match(/<line\b/g) ?? []).length, 1)
  assert.doesNotMatch(radar, /NaN|Infinity/)
})
