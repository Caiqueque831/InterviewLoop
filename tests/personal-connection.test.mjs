import assert from 'node:assert/strict'
import test from 'node:test'
import { createAiHandler } from '../server/ai.mjs'
import { activeConnection, clearConnections, defaultModel, readConnections, writeConnection } from '../src/ai-connection.ts'

test('browser profiles survive rereading, changes, switching and individual removal', () => {
  const values = new Map()
  globalThis.window = new EventTarget()
  Object.defineProperty(globalThis, 'localStorage', { configurable: true, value: {
    getItem: name => values.get(name), setItem: (name, value) => values.set(name, value), removeItem: name => values.delete(name),
  } })
  assert.equal(defaultModel('openai'), 'gpt-6-luna')
  writeConnection('openai', { model: defaultModel('openai'), key: 'first' })
  writeConnection('groq', { model: 'other', key: 'second' })
  assert.equal(activeConnection().key, 'second')
  writeConnection('openai', { ...readConnections().profiles.openai, model: 'updated' })
  assert.deepEqual(activeConnection(), { provider: 'openai', key: 'first', model: 'updated' })
  writeConnection('groq')
  assert.equal(activeConnection().key, 'first')
  assert.equal(readConnections().profiles.groq, undefined)
  clearConnections()
  assert.equal(activeConnection(), undefined)
})

test('each request uses its own credentials and model while preserving existing server settings', async t => {
  const handle = createAiHandler({ INTERVIEWLOOP_AI_PROVIDER: 'openai', INTERVIEWLOOP_AI_MODEL: 'shared-model', INTERVIEWLOOP_AI_KEY: 'shared-key' })
  const sent = []
  t.mock.method(globalThis, 'fetch', async (url, options) => {
    sent.push([url, options.headers.Authorization, JSON.parse(options.body).model])
    return Response.json({ choices: [{ message: { content: '{"connected":true}' } }] })
  })
  const call = (headers = {}) => handle(new Request('http://localhost/api/ai/test', { method: 'POST',
    headers: { 'Content-Type': 'application/json', ...headers }, body: JSON.stringify({ reportLanguage: 'zh', input: {} }) }))
  for (const provider of ['openai', 'groq']) {
    assert.equal((await call({ 'X-InterviewLoop-Provider': provider, 'X-InterviewLoop-Model': 'personal', Authorization: 'Bearer test-key' })).status, 200)
  }
  assert.equal((await call({ 'X-InterviewLoop-Provider': 'other' })).status, 400)
  assert.equal((await call()).status, 200)
  assert.deepEqual(sent, [
    ['https://api.openai.com/v1/chat/completions','Bearer test-key','personal'],
    ['https://api.groq.com/openai/v1/chat/completions','Bearer test-key','personal'],
    ['https://api.openai.com/v1/chat/completions','Bearer shared-key','shared-model'],
  ])
})
