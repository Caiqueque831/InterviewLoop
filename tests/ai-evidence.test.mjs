import assert from 'node:assert/strict'
import test from 'node:test'
import { createAiHandler } from '../server/ai.mjs'

// Exercise the real request handler. Each test supplies a local stub for model output.
function requestWithOutput(context, output, inspect = () => {}) {
  context.mock.method(globalThis, 'fetch', async (_url, options) => {
    const body = JSON.parse(options.body)
    inspect(JSON.parse(body.messages.at(-1).content))
    return Response.json({ choices: [{ message: { content: JSON.stringify(output) } }] })
  })
  const handle = createAiHandler({
    INTERVIEWLOOP_AI_PROVIDER: 'openai', INTERVIEWLOOP_AI_MODEL: 'test-model', INTERVIEWLOOP_AI_KEY: 'test-only',
  })
  return (route, input) => handle(new Request('http://localhost/api/ai/' + route, {
    method: 'POST', headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ reportLanguage: 'zh', input }),
  }))
}

const experience = { id: 'project-1', kind: 'project', title: '拣选实验', detail: '记录了失败样本', quote: '用相机标注偏差' }
const job = { company: '松原书店', role: '研究助理', jd: '整理实验记录', experiences: [experience] }
const card = {
  question: '你怎样记录实验？', focus: '说明测量方法', outline: ['实验记录'],
  script: '我记录了失败样本。', missing: ['失败次数'], sourceIds: [experience.id, 'jd'],
  followUps: Array.from({ length: 3 }, () => ({ question: '如何复核？', answer: '待补充' })), checklist: [],
}

test('profile extraction forwards only the submitted text and retains the exact quote', async t => {
  const output = { experiences: [{ kind: 'project', title: '样本记录', detail: experience.detail, tags: [], quote: experience.detail }] }
  const request = requestWithOutput(t, output, sent => assert.deepEqual(sent, { text: experience.detail }))
  const result = await request('profile/extract', { text: experience.detail, fileName: 'unneeded.pdf' })
  assert.equal(result.status, 200)
  assert.deepEqual(await result.json(), { output })
})

test('profile extraction rejects a quote missing from the submitted excerpt', async t => {
  const output = { experiences: [{ kind: 'project', title: '样本记录', detail: experience.detail, tags: [], quote: '成功率为90%' }] }
  const result = await requestWithOutput(t, output)('profile/extract', { text: experience.detail })
  assert.equal(result.status, 502)
  assert.deepEqual(await result.json(), { error: 'source_mismatch' })
})

for (const [name, evidence, status] of [
  ['an excerpt of the selected experience', [{ sourceId: experience.id, quote: experience.detail }], 200],
  ['only a source ID', [], 502],
  ['only a quote from the job description', [{ sourceId: 'jd', quote: job.jd }], 502],
  ['a quote stitched across separate fields', [{ sourceId: experience.id, quote: experience.detail + '\n' + experience.quote }], 502],
]) {
  test('case card with ' + name, async t => {
    const output = { items: [{ ...card, evidence }] }
    const result = await requestWithOutput(t, output)('prepare/cases', job)
    assert.equal(result.status, status)
    assert.deepEqual(await result.json(), status === 200 ? { output } : { error: 'source_mismatch' })
  })
}

const unscored = { relevance: null, structure: null, evidence: null, roleFit: null, clarity: null }
for (const [name, scores, evidence, status] of [
  ['insufficient evidence can remain unscored', unscored, [], 200],
  ['a numeric score needs a quote', { ...unscored, clarity: 3 }, [], 502],
  ['a numeric score needs an authentic quote', { ...unscored, clarity: 3 }, ['不存在的引文'], 502],
  ['a grounded score can coexist with unscored dimensions', { ...unscored, clarity: 3 }, [experience.detail], 200],
]) {
  test(name, async t => {
    const output = { scores, evidence, weaknesses: [], suggestions: [], optimized: experience.detail, missing: [], tags: ['experience'] }
    const result = await requestWithOutput(t, output)('review/score', { question: card.question, answer: experience.detail, jd: job.jd })
    assert.equal(result.status, status)
    assert.deepEqual(await result.json(), status === 200 ? { output } : { error: 'source_mismatch' })
  })
}
