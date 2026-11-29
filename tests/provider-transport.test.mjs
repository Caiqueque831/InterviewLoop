import assert from 'node:assert/strict'
import { createServer } from 'node:http'
import test from 'node:test'
import { createAiHandler } from '../server/ai.mjs'

const ok = content => ({ choices: [{ message: { content } }] })
function ping(handle) {
  return handle(new Request('http://localhost/api/ai/test', {
    method: 'POST', headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ reportLanguage: 'en', input: {} }),
  }))
}

test('a compatible HTTP provider can require a legacy token field and prompt-only JSON without losing validation', async t => {
  const calls = []
  let successes = 0
  const upstream = createServer(async (req, res) => {
    let body = ''
    for await (const chunk of req) body += chunk
    const call = JSON.parse(body)
    calls.push(call)
    let status = 200, result
    if ('max_completion_tokens' in call) {
      status = 400
      result = { error: { param: 'max_completion_tokens', message: 'Unsupported parameter; use max_tokens.' } }
    } else if (call.response_format) {
      status = 422
      result = { error: { param: 'response_format', message: 'JSON mode is not supported for this model.' } }
    } else {
      // The first unconstrained output has the wrong schema. It must be repaired before reaching the UI.
      result = ok(successes++ ? [{ type: 'text', text: '{"connected":true}' }] : '{"ready":true}')
    }
    res.writeHead(status, { 'Content-Type': 'application/json' })
    res.end(JSON.stringify(result))
  })
  await new Promise(resolve => upstream.listen(0, '127.0.0.1', resolve))
  t.after(() => new Promise(resolve => upstream.close(resolve)))
  const handle = createAiHandler({ INTERVIEWLOOP_AI_PROVIDER: 'openai-compatible', INTERVIEWLOOP_AI_MODEL: 'local-contract',
    INTERVIEWLOOP_AI_KEY: 'local-test', INTERVIEWLOOP_AI_BASE_URL: 'http://127.0.0.1:' + upstream.address().port + '/v1' })
  assert.deepEqual(await (await ping(handle)).json(), { output: { connected: true } })
  assert.equal(calls.length, 4)
  assert.match(calls[3].messages[0].content, /output.connected is missing/)
  assert.deepEqual(await (await ping(handle)).json(), { output: { connected: true } })
  assert.equal(calls.length, 5)
  assert.equal(calls[4].max_tokens, 512)
  assert.equal(calls[4].response_format, undefined)
})

test('Groq generation failures reported as HTTP 400 are retried once at the same output contract', async t => {
  const calls = []
  t.mock.method(globalThis, 'fetch', async (_url, req) => {
    calls.push(JSON.parse(req.body))
    return calls.length === 1
      ? Response.json({ error: { code: 'json_validate_failed' } }, { status: 400 })
      : Response.json(ok('{"connected":true}'))
  })
  const handle = createAiHandler({ INTERVIEWLOOP_AI_PROVIDER: 'groq', INTERVIEWLOOP_AI_MODEL: 'test', INTERVIEWLOOP_AI_KEY: 'test' })
  assert.deepEqual(await (await ping(handle)).json(), { output: { connected: true } })
  assert.deepEqual(calls.map(call => call.response_format.type), ['json_schema', 'json_schema'])
  assert.match(calls[1].messages[0].content, /Correct the previous attempt/)
})

test('provider errors distinguish billing, context length and retired models without repeating the request', async t => {
  const failures = [
    [429, 'insufficient_quota', 'provider_billing'],
    [429, 'credit_balance_exhausted', 'provider_billing'],
    [401, 'invalid_api_key', 'provider_auth'],
    [401, 'ip_not_authorized', 'provider_permission'],
    [403, 'unsupported_country_region_territory', 'provider_permission'],
    [404, 'model_not_found', 'model_not_found'],
    [400, 'context_length_exceeded', 'too_large'],
    [400, 'model_decommissioned', 'model_not_found'],
    [400, 'invalid_request_error', 'provider_request'],
    [503, 'service_unavailable', 'provider_unavailable'],
    [504, 'gateway_timeout', 'timeout'],
  ]
  const response = t.mock.method(globalThis, 'fetch')
  const handle = createAiHandler({ INTERVIEWLOOP_AI_PROVIDER: 'openai', INTERVIEWLOOP_AI_MODEL: 'test', INTERVIEWLOOP_AI_KEY: 'test' })
  for (const [status, code, expected] of failures) {
    response.mock.mockImplementation(async () => Response.json({ error: { code } }, { status }))
    assert.deepEqual(await (await ping(handle)).json(), { error: expected, ...([401,403].includes(status) && { upstreamStatus: status }) })
  }
  assert.equal(response.mock.callCount(), failures.length)
})

test('text and speech distinguish missing, denied, gateway and unknown credentials with only allowlisted diagnostics', async t => {
  const id = 'req_1234567890abcdef1234567890abcdef'
  const uuid = 'req_a0b1c2d3-e4f5-6789-9012-123456789abc'
  const secret = 'sk-example-never-display'
  const json = (error, requestId) => Response.json({ error, privateInfo:secret }, {
    status:401, headers:{'x-request-id':requestId},
  })
  const cases = [
    [() => json({code:'invalid_api_key', message:'Incorrect API key provided: ' + secret},id), 'provider_auth', id],
    [() => json({message:'Invalid API Key'},uuid), 'provider_auth', uuid],
    [() => json({message:"You didn't provide an API key. Use Bearer auth."},secret), 'provider_auth_missing'],
    [() => json({message:'Missing bearer or basic authentication in header'},'req_f'), 'provider_auth_missing'],
    [() => json({code:'missing_api_key'},'req_0123456789abcde'), 'provider_auth_missing'],
    [() => json({code:'account_deactivated'},id), 'provider_permission', id],
    [() => json({message:'You must be a member of an organization to use the API'},id), 'provider_permission', id],
    [() => json({message:'This IP address does not match the project IP allowlist'},id), 'provider_permission', id],
    [() => json({code:'invalid_project'},id), 'provider_permission', id],
    [() => json({message:'Missing or invalid API key'},'req_wrong-format'), 'provider_auth_unconfirmed'],
    [() => json({type:'authentication_error',message:'Unable to authenticate'},'req_' + 'f'.repeat(65)), 'provider_auth_unconfirmed'],
    [() => new Response(null,{status:401}), 'provider_auth_unconfirmed'],
    [() => new Response('<html>Sign in ' + secret + '</html>',{status:401,headers:{'content-type':'text/html'}}), 'provider_gateway_auth'],
    [() => Response.json({statusCode:401, message:'Unauthorized'},{status:401}), 'provider_gateway_auth'],
    [() => new Response(null,{status:401,headers:{'proxy-authenticate':'Basic realm="Gateway"'}}), 'provider_gateway_auth'],
    [() => Response.json({error:{message:secret}},{status:403,headers:{'x-request-id':id}}), 'provider_permission', id, 403],
  ]
  const mock = t.mock.method(globalThis, 'fetch')
  for (const [route, input] of [['test',{}],['speech',{gender:'female',text:'A test question.'}]]) {
    const handle = createAiHandler({ INTERVIEWLOOP_AI_PROVIDER:'openai', INTERVIEWLOOP_AI_MODEL:'gpt-6-luna', INTERVIEWLOOP_AI_KEY:secret })
    for (const [response, error, requestId, upstreamStatus = 401] of cases) {
      mock.mock.mockImplementation(async () => response())
      const res = await handle(new Request('http://localhost/api/ai/' + route,{method:'POST', headers:{'Content-Type':'application/json'},
        body:JSON.stringify({reportLanguage:'zh',input})}))
      assert.equal(res.status,502)
      assert.deepEqual(await res.json(), {error,upstreamStatus,...(requestId && {requestId})}, route + ' ' + error)
    }
  }
  assert.equal(mock.mock.callCount(),cases.length * 2)
})

test('a hosted personal connection can reach OpenAI when the Worker only supports manual redirects and has no request signal', async t => {
  const handle = createAiHandler({}, { publicDeployment: true, allowRequest: async () => true })
  const calls = []
  t.mock.method(globalThis, 'fetch', async (url, options) => {
    if (!['manual','follow'].includes(options.redirect)) throw new TypeError('Invalid redirect value')
    calls.push({url, options})
    return Response.json(ok('{"connected":true}'))
  })
  for (const get of [() => undefined, () => { throw new Error('Request.signal is unavailable') }]) {
    const request = new Request('https://workspace.site/api/ai/test', {
      method: 'POST', headers: { Origin: 'https://workspace.site', 'Content-Type': 'application/json',
        'X-InterviewLoop-Provider': 'openai', 'X-InterviewLoop-Model': 'gpt-6-luna', Authorization: 'Bearer test-only' },
      body: JSON.stringify({ reportLanguage: 'zh', input: {} }),
    })
    Object.defineProperty(request, 'signal', { get })
    assert.deepEqual(await (await handle(request)).json(), { output: { connected: true } })
  }
  assert.equal(calls.length, 2)
  for (const { url, options } of calls) {
    assert.equal(url, 'https://api.openai.com/v1/chat/completions')
    assert.equal(options.redirect, 'manual')
    assert.ok(options.signal instanceof AbortSignal)
    const body = JSON.parse(options.body)
    assert.equal(body.reasoning_effort, 'none')
    assert.equal(body.response_format.json_schema.strict, true)
  }
})

test('a redirect is rejected at its first reply and never receives forwarded credentials', async t => {
  const paths = []
  const upstream = createServer((req, res) => {
    paths.push(req.url)
    res.writeHead(307, { Location: '/unexpected-destination' }).end()
  })
  await new Promise(resolve => upstream.listen(0, '127.0.0.1', resolve))
  t.after(() => new Promise(resolve => upstream.close(resolve)))
  const handle = createAiHandler({ INTERVIEWLOOP_AI_MODEL: 'example', INTERVIEWLOOP_AI_KEY: 'test-only',
    INTERVIEWLOOP_AI_BASE_URL: 'http://127.0.0.1:' + upstream.address().port + '/v1' })
  assert.deepEqual(await (await ping(handle)).json(), { error: 'provider_request' })
  assert.deepEqual(paths, ['/v1/chat/completions'])
})

test('an unreachable provider, a non-API reply and a cancelled request have distinct results', async t => {
  const handle = createAiHandler({ INTERVIEWLOOP_AI_PROVIDER: 'openai', INTERVIEWLOOP_AI_MODEL: 'gpt-6-luna', INTERVIEWLOOP_AI_KEY: 'test' })
  const mock = t.mock.method(globalThis, 'fetch', async () => { throw new TypeError('fetch failed') })
  assert.deepEqual(await (await ping(handle)).json(), { error: 'provider_network' })
  mock.mock.mockImplementation(async () => new Response('<html>Proxy</html>'))
  assert.deepEqual(await (await ping(handle)).json(), { error: 'provider_request' })
  mock.mock.mockImplementation(async () => Response.json({ data: [] }))
  assert.deepEqual(await (await ping(handle)).json(), { error: 'provider_request' })
  const controller = new AbortController()
  mock.mock.mockImplementation(async (_url, {signal}) => {
    controller.abort()
    assert.ok(signal.aborted)
    throw signal.reason
  })
  const request = new Request('http://localhost/api/ai/test', { signal: controller.signal, method: 'POST',
    headers: {'Content-Type': 'application/json'}, body: JSON.stringify({reportLanguage: 'en', input: {}}) })
  assert.deepEqual(await (await handle(request)).json(), {error: 'timeout'})
})

test('a truncated connection check gets more room on its one repair attempt', async t => {
  const budgets = []
  t.mock.method(globalThis, 'fetch', async (_url, req) => {
    budgets.push(JSON.parse(req.body).max_completion_tokens)
    return budgets.length === 1
      ? Response.json({ choices: [{ finish_reason: 'length', message: { content: '' } }] })
      : Response.json(ok('{"connected":true}'))
  })
  const handle = createAiHandler({ INTERVIEWLOOP_AI_PROVIDER: 'openai', INTERVIEWLOOP_AI_MODEL: 'test', INTERVIEWLOOP_AI_KEY: 'test' })
  assert.deepEqual(await (await ping(handle)).json(), { output: { connected: true } })
  assert.deepEqual(budgets, [512, 2048])
})
