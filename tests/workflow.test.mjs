import assert from 'node:assert/strict'
import test from 'node:test'
import { runnerImport } from 'vite'
import { emptyData, withStatus } from '../src/model.ts'
import { createElement } from 'react'
import { renderToStaticMarkup } from 'react-dom/server'

// Vite resolves the app's extensionless TypeScript imports in the same way it does for the UI.
import { viteOptions } from './load-ui.mjs'
const { module: { displayVersion } } = await runnerImport('./src/localize-reports.ts', viteOptions)
const { module: { addPracticeQuestion, appendReviewActions, coverage, relatedHistory, validScores } } =
  await runnerImport('./src/review-data.ts', viteOptions)

function interview(id) {
  return { id, company: 'Example', role: 'Process engineer', jd: 'Temperature calibration',
    date: '', round: '', status: 'pending', sourceIds: [], prep: [], checklist: [], review: [] }
}

function question(id, text, confirmed = true) {
  return { id, question: text, answer: 'I compared two reference readings.', confirmed, evidence: [], versions: [] }
}

function action(id, reviewItemId, text, done = false) {
  return { id, reviewItemId, text, tag: 'data', evidence: [], done }
}

test('first review snapshot retains the original manual answer after preparation changes', () => {
  const added = addPracticeQuestion(interview('first'), { section: 'cases', question: 'How did you calibrate?',
    answer: 'I used a reference probe.', language: 'en' })
  assert.equal(added.status, 'preparing')
  const prepared = added.prep[0]
  assert.equal(prepared.versions[0].origin, 'edited')
  assert.equal(prepared.versions[0].text, 'I used a reference probe.')
  const review = withStatus(added, 'reviewPending')
  assert.equal(review.snapshot.items[0].id, prepared.id)
  prepared.versions[0].text = 'Revised after the interview.'
  const reopened = withStatus(withStatus(review, 'preparing'), 'reviewPending')
  assert.equal(reopened.snapshot.items[0].versions[0].text, 'I used a reference probe.')
  assert.equal(reopened.snapshot.createdAt, review.snapshot.createdAt)
})

test('manual coverage excludes undecided and unconfirmed items and reports partial matches separately', () => {
  const first = interview('first')
  first.review = [
    { ...question('a', 'A'), coverage: 'prepared' }, { ...question('b', 'B'), coverage: 'partial' },
    { ...question('c', 'C'), coverage: 'unprepared' }, { ...question('d', 'D'), coverage: 'unknown' },
    { ...question('e', 'E', false), coverage: 'prepared' }, question('f', 'F'),
  ]
  assert.deepEqual(coverage(first), { prepared: 1, partial: 1, total: 3 })
  assert.deepEqual(validScores(first.review[0]), [])
})

test('saving a practice action twice keeps one copy and rejects stale or unconfirmed answers', () => {
  const first = interview('first')
  const original = question('a', 'How did you calibrate?')
  first.review.push(original)
  const data = { ...emptyData(), interviews: [first] }
  const candidate = action('action-1', 'a', 'Prepare the readings for the next interview.')
  const saved = appendReviewActions(data, first.id, original, [candidate])
  assert.equal(saved.actions.length, 1)
  const retry = appendReviewActions(saved, first.id, original, [{ ...candidate, id: 'retry' }])
  assert.deepEqual(retry.actions, saved.actions)
  const stale = appendReviewActions(data, first.id, { ...original, answer: 'Earlier wording.' }, [candidate])
  assert.deepEqual(stale.actions, [])
  const pending = { ...data, interviews: [{ ...first, review: [{ ...original, confirmed: false }] }] }
  assert.deepEqual(appendReviewActions(pending, first.id, original, [candidate]).actions, [])
})

test('the next interview can find an earlier question via an open action and retain its source on reuse', () => {
  const previous = interview('previous'), current = interview('current')
  previous.review = [question('past', 'Describe that moment.'), question('pending', 'Temperature calibration', false)]
  current.review = [question('self', 'Temperature calibration')]
  const data = { ...emptyData(), interviews: [previous, current], actions: [
    action('a', 'past', 'Temperature calibration'), action('b', 'past', 'Archived action', true),
  ] }
  const matches = relatedHistory(data, current)
  assert.deepEqual(matches.map(row => row.item.id), ['past'])
  assert.deepEqual(matches[0].actions.map(task => task.id), ['a'])
  const item = matches[0].item
  const reused = addPracticeQuestion(current, { section: 'cases', question: item.question,
    answer: item.answer, language: 'en', sourceId: item.id })
  assert.ok(reused.prep[0].sourceIds.includes('past'))
  assert.ok(reused.sourceIds.includes('past'))
  assert.deepEqual(current.prep, [])
})

test('displaying another language falls back to the latest original until its translation exists', () => {
  const prepared = addPracticeQuestion(interview('first'), { section: 'intro',
    question: '介绍一下自己。', answer: '我参与过校内项目。', language: 'zh' }).prep[0]
  const original = prepared.versions[0]
  const translated = { ...original, id: 'translation', origin: 'translated', language: 'en',
    sourceVersionId: original.id, text: 'I worked on a campus project.' }
  prepared.versions.push(translated)
  assert.equal(displayVersion(prepared, 'en').id, translated.id)
  const latest = { ...original, id: 'later-edit', origin: 'edited', text: '我负责传感器标定。' }
  prepared.versions.push(latest)
  assert.equal(displayVersion(prepared, 'en').id, latest.id)
  assert.equal(displayVersion(prepared, 'zh').text, latest.text)
})

test('history is reusable offline, and sending history to AI starts unchecked', async () => {
  const { module: { PrepareWorkspace } } = await runnerImport('./src/prepare.tsx', viteOptions)
  const previous = interview('old'), current = interview('new')
  const past = question('past', 'Temperature calibration')
  past.versions = [
    { id: 'original', language: 'en', origin: 'edited', text: 'Original wording.' },
    { id: 'old-translation', language: 'zh', origin: 'translated', sourceVersionId: 'original', text: '过期译文' },
    { id: 'latest', language: 'en', origin: 'edited', text: 'Current wording.' },
  ]
  previous.review.push(past)
  const data = { ...emptyData(), interviews: [previous, current] }
  const render = aiAvailable => renderToStaticMarkup(createElement(PrepareWorkspace, {
    interview: current, data, save: async () => true, aiAvailable,
  }))
  const offline = render(false)
  assert.match(offline, /带入本场准备/)
  assert.match(offline, /Current wording\./)
  assert.doesNotMatch(offline, /过期译文/)
  assert.doesNotMatch(offline, /type="checkbox"/)
  past.preferredVersionId = 'original'
  assert.match(render(false), /过期译文/)
  assert.doesNotMatch(render(false), /Current wording\./)
  const online = render(true)
  const checkbox = online.match(/<input\b[^>]*type="checkbox"[^>]*>/g)
  assert.equal(checkbox?.length, 1)
  assert.doesNotMatch(checkbox[0], /\bchecked\b/)
})
