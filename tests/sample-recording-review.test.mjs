import assert from 'node:assert/strict'
import test from 'node:test'
import { runnerImport } from 'vite'
import { viteOptions } from './load-ui.mjs'

const load = async file => (await runnerImport(file, viteOptions)).module
const [{sampleAiResponse, localizedSampleReview, sampleReviewExperiences}, {sampleRecordings}, {resumeCatalog}, {relatedHistory}] =
  await Promise.all([load('./src/demo-ai.ts'), load('./src/sample-recordings.ts'), load('./src/resume-catalog.ts'), load('./src/review-data.ts')])

for (const recording of sampleRecordings) {
  const other = sampleRecordings.find(row => row.id !== recording.id)
  const resume = resumeCatalog.find(row => row.interviewId === recording.id)
  const otherResume = resumeCatalog.find(row => row.interviewId === other.id)
  const roles = ({role, jd}) => ({role, jd})
  const exchange = ({question, answer}) => ({question, answer})
  const ownQuotes = sampleReviewExperiences(recording, resume.text)
  const otherQuotes = sampleReviewExperiences(other, otherResume.text)
  const index = recording.guides.findIndex(row => row.sourceStory !== undefined)
  const turn = recording.turns[index]
  const guide = recording.guides[index]

  test(recording.name + ' keeps review evidence, rewrites and translations with the matching résumé and role', () => {
    assert.ok(ownQuotes.length && otherQuotes.length)
    assert.deepEqual(sampleReviewExperiences(recording, otherResume.text), [])
    const base = {...roles(recording.target), ...exchange(turn)}
    for (const language of ['zh', 'en']) {
      const targetLanguage = language === 'en' ? 'zh' : 'en'
      const score = sampleAiResponse('review/score', {...base, format:'assessment-v3'}, language)
      assert.deepEqual(score.evidence, [guide.evidence])
      assert.ok(turn.answer.includes(guide.evidence))
      assert.equal(score.intent, guide[language].intent)
      const {optimized} = sampleAiResponse('review/optimize', {...base, format:'spoken-review-v2',
        experiences:[ownQuotes[guide.sourceStory]], evidence:score.evidence, feedback:{intent:score.intent}}, language)
      assert.equal(optimized, guide[language].full)
      const item = {...turn, sampleAssessment:true, feedback:{...score, language}}
      const version = {id:'saved', origin:'generated', sampleReference:true, language, text:optimized}
      const translation = localizedSampleReview(item, targetLanguage, version)
      assert.equal(translation.feedback.strength, guide[targetLanguage].strength)
      assert.equal(translation.version.text, guide[targetLanguage].full)
      // Saved feedback and personal revisions are authoritative in either source language.
      const editedItem = {...item, feedback:{...item.feedback, suggestions:['My own rehearsal note']}}
      const editedVersion = {...version, text:optimized + ' My own wording.'}
      const original = structuredClone([editedItem, editedVersion])
      assert.deepEqual(localizedSampleReview(editedItem, targetLanguage, editedVersion), {feedback:undefined,version:undefined})
      assert.deepEqual([editedItem, editedVersion], original)
      assert.equal(localizedSampleReview(item, targetLanguage, {...version, origin:'edited'}).version, undefined)
    }
  })

  test(recording.name + ' rejects the other case and never assesses the candidate’s closing question', () => {
    for (const language of ['zh', 'en']) {
      for (const [route, format] of [['review/score','assessment-v3'], ['review/optimize','spoken-review-v2']]) {
        const input = {format, ...roles(recording.target), ...exchange(turn)}
        assert.throws(() => sampleAiResponse(route, {...input, ...roles(other.target)}, language), /sample_mismatch/)
        const closing = recording.turns.filter(row => row.recordOnly)
        assert.equal(closing.length, 1)
        assert.throws(() => sampleAiResponse(route, {...input, ...exchange(closing[0])}, language), /candidate_question/)
        if (route === 'review/optimize') {
          const foreign = other.turns[0]
          for (const wrongInput of [
            {experiences:[otherQuotes[0]]},
            {evidence:[other.guides[0].evidence]},
            {conversation:[{...exchange(foreign), when:'after', linked:true}]},
          ]) assert.throws(() => sampleAiResponse(route, {...input,...wrongInput}, language), /sample_mismatch/)
        }
      }
    }
  })
}


test('a manually recorded follow-up stays with its candidate when preparing from related history', () => {
  for (const current of sampleRecordings) {
    const other = sampleRecordings.find(row => row.id !== current.id)
    const interview = {id:current.id, ...current.target, prep:[], review:[]}
    const followUp = {question:current.target.role, answer:'My hand-written answer.', confirmed:true}
    const earlier = {...interview, id:'earlier', review:[{...followUp, id:'my-follow-up'}]}
    const unrelated = {id:other.id, ...other.target, prep:[], review:[{...followUp, id:'foreign-follow-up'}]}
    const data = {interviews:[interview, earlier, unrelated], actions:[]}
    assert.deepEqual(relatedHistory(data, interview, current.id).map(match => match.item.id), ['my-follow-up'])
    assert.equal(relatedHistory(data, interview).length, 2)
  }
})
