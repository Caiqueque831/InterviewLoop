import assert from 'node:assert/strict'
import test from 'node:test'
import { createElement, act } from 'react'
import { create } from 'react-test-renderer'
import { runnerImport } from 'vite'
import { loadChartViews, viteOptions } from './load-ui.mjs'

const { ConnectionSettings } = await loadChartViews()
const { module: { testAiConnection, aiError } } = await runnerImport('./src/ai.ts', viteOptions)
globalThis.IS_REACT_ACT_ENVIRONMENT = true

test('connection checks keep app gateway failures distinct from provider errors and never render raw bodies', async t => {
  const mockFetch = t.mock.method(globalThis, 'fetch')
  const input = { provider: 'openai', key: 'synthetic-draft', model: 'fixture-model' }
  const checks = [
    [() => new Response('<html>sign in</html>', { status: 401, headers: { 'Content-Type': 'text/html' } }), 'app_proxy_access', 401],
    [() => Response.json({error: 'unauthorized'}, {status:403}), 'app_proxy_access', 403],
    [() => new Response(null, {status:404}), 'app_proxy_missing', 404],
    [() => new Response('<html>index</html>', {headers:{'Content-Type':'text/html'}}), 'app_proxy_html', 200],
    [() => new Response('invalid', {status:502}), 'app_proxy_unavailable', 502],
    [() => new Response('invalid'), 'app_proxy_response', 200],
    [() => Response.json({error:'provider_network'}, {status:502}), 'provider_network', 502],
    [() => Response.json({error:'provider_auth'}, {status:502}), 'provider_auth', 502],
    [() => Response.json({error:'provider_auth_missing'}, {status:502}), 'provider_auth_missing', 502],
    [() => Response.json({error:'provider_auth_unconfirmed'}, {status:502}), 'provider_auth_unconfirmed', 502],
    [() => Response.json({error:'provider_gateway_auth'}, {status:502}), 'provider_gateway_auth', 502],
    [() => Response.json({error:'provider_permission'}, {status:502}), 'provider_permission', 502],
    [() => Response.json({error:'provider_billing'}, {status:429}), 'provider_billing', 429],
    [() => Response.json({error:'model_not_found'}, {status:502}), 'model_not_found', 502],
    [() => Response.json({error:'should-never-show-a-private-string'}, {status:502}), 'app_proxy_unavailable', 502],
    [() => Response.json({output: {connected:'yes'}}), 'app_proxy_response', undefined],
    [() => { throw new TypeError('unsafe exception detail') }, 'app_proxy_network', undefined],
  ]
  for (const [make, code, httpStatus] of checks) {
    mockFetch.mock.mockImplementation(async (url, options) => {
      assert.equal(url, '/api/ai/test')
      assert.equal(options.redirect, 'error')
      assert.deepEqual(JSON.parse(options.body), {reportLanguage:'zh',input:{}})
      assert.equal(options.headers.Authorization, 'Bearer synthetic-draft')
      return make()
    })
    await assert.rejects(testAiConnection('zh', input, new AbortController().signal),
      error => error.message === code && error.httpStatus === httpStatus, code)
  }
  assert.equal(mockFetch.mock.callCount(), checks.length)
})

test('only known diagnostics, a numeric upstream HTTP status and a bounded provider request ID leave the response parser', async t => {
  const secret = 'req_0123456789abcdef'
  const uuid = 'req_adbdabda-1234-5678-9000-abcdefabcdef'
  const input = { provider:'openai', model:'fixture-model', key:secret }
  const mockFetch = t.mock.method(globalThis,'fetch')
  for (const [upstreamStatus, requestId, status, id] of [
    [401, uuid, 401, uuid],
    [401, 'req_FEDCBA9876543210', 401, 'req_FEDCBA9876543210'],
    [401, secret, 401, undefined],
    [401, uuid + ' ' + secret, 401, undefined],
    [403, 'req_' + 'f'.repeat(65), 403, undefined],
    [401, 'sk-not-a-request-id', 401, undefined],
    ['401', 'req_abc', undefined, undefined],
    [999, {code:secret}, undefined, undefined],
  ]) {
    mockFetch.mock.mockImplementation(async()=>Response.json({error:'provider_auth_missing',upstreamStatus,requestId,detail:secret},{status:502}))
    await assert.rejects(testAiConnection('en',input,new AbortController().signal),error=>{
      assert.equal(error.message,'provider_auth_missing')
      assert.equal(error.httpStatus,502)
      assert.equal(error.upstreamStatus,status)
      assert.equal(error.requestId,id)
      assert.ok(!JSON.stringify(error).includes(secret))
      assert.match(aiError(error),/provider reported that the API key was missing/i)
      return true
    })
  }
})

test('preview a different model and temporary key, retry, persist verification only on save, and distinguish a subsequent failed test', async t => {
  const storageKey = 'interviewloop.ai.connections.v1'
  const initial = JSON.stringify({active:'openai',profiles:{openai:{model:'saved-model',key:'fixture-saved-key'}}})
  const values = new Map([[storageKey, initial]])
  const old = ['localStorage','window'].map(k => [k, Object.getOwnPropertyDescriptor(globalThis,k)])
  Object.defineProperty(globalThis,'localStorage',{configurable:true,value:{
    getItem:k=>values.get(k)??null,setItem:(k,v)=>values.set(k,v),removeItem:k=>values.delete(k),
  }})
  Object.defineProperty(globalThis,'window',{configurable:true,value:new EventTarget()})
  let tree
  const mount=()=>act(()=>{tree=create(createElement(ConnectionSettings,{language:'zh',status:{configured:true},onboarding:true}))})
  await mount()
  t.after(async()=>{
    await act(()=>tree.unmount())
    for(const [k,desc] of old) { if(desc) Object.defineProperty(globalThis,k,desc); else delete globalThis[k] }
  })
  const button=name=>tree.root.find(node=>node.type==='button'&&node.children.includes(name))
  const status=()=>tree.root.findByProps({className:'meta connection-state'}).children.join('')
  const change=(field,text)=>act(()=>tree.root.findAllByType('input')[field].props.onChange({target:{value:text}}))
  let reply=()=>Response.json({error:'model_not_found'},{status:502})
  let headers
  const calls = t.mock.method(globalThis,'fetch',async(_url,options)=>{headers=options.headers;return reply()})
  assert.equal(status(),'已保存 · 待验证')
  for (const href of ['/profile#resume','/profile#edit-target-role']) assert.match(tree.root.findByProps({href}).props.className,/next-step-action/)
  await change(0,'other-model')
  await change(1,'fixture-temporary-key')
  assert.equal(button('测试连接').props.disabled,false)
  await act(button('测试连接').props.onClick)
  assert.equal(headers.Authorization,'Bearer fixture-temporary-key')
  assert.equal(headers['X-InterviewLoop-Model'],'other-model')
  assert.equal(status(),'尚未保存 · 上次测试失败')
  assert.equal(tree.root.findByType('code').children[0],'model_not_found')
  assert.equal(values.get(storageKey),initial)
  reply=()=>Response.json({output:{connected:true}})
  await act(button('测试连接').props.onClick)
  assert.equal(status(),'尚未保存 · 上次测试通过')
  assert.equal(tree.root.findAllByProps({href:'/profile#resume'}).length,0)
  assert.equal(values.get(storageKey),initial)
  await act(()=>tree.root.findByType('form').props.onSubmit({preventDefault(){}}))
  const config=()=>JSON.parse(values.get(storageKey)).profiles.openai
  assert.equal(config().model,'other-model')
  assert.equal(config().key,'fixture-temporary-key')
  assert.equal(config().check.state,'verified')
  assert.equal(status(),'已保存 · 上次测试通过')
  assert.equal(tree.root.findAllByProps({href:'/profile#resume'}).length,1)
  const requestId='req_0123456789abcdef0123456789abcdef'
  reply=()=>Response.json({error:'provider_auth',upstreamStatus:401,requestId,detail:'raw-server-error'},{status:502})
  await act(button('测试连接').props.onClick)
  await act(()=>tree.unmount())
  await mount()
  assert.equal(status(),'已保存 · 上次测试失败')
  assert.deepEqual(tree.root.findAllByType('code').map(node=>node.children[0]),['provider_auth',requestId])
  const screen = () => JSON.stringify(tree.toJSON(),(key,value)=>key==='props'?undefined:value)
  assert.match(screen(),/明确返回了 invalid_api_key/)
  assert.match(screen(),/本站 HTTP/)
  assert.match(screen(),/服务商 HTTP/)
  assert.doesNotMatch(screen(),/raw-server-error|fixture-temporary-key/)
  assert.equal(tree.root.findAllByType('input')[1].props.value,'')
  assert.equal(config().key,'fixture-temporary-key')
  assert.equal(config().check.httpStatus,502)
  assert.equal(config().check.upstreamStatus,401)
  assert.equal(config().check.requestId,requestId)
  assert.doesNotMatch(values.get(storageKey),/raw-server-error/)
  assert.equal(calls.mock.callCount(),3)

  const legacy = JSON.parse(values.get(storageKey))
  const historical = legacy.profiles.openai.check
  delete historical.upstreamStatus
  delete historical.requestId
  values.set(storageKey,JSON.stringify(legacy))
  await act(()=>tree.unmount())
  await mount()
  assert.match(screen(),/上次认证未通过。请重新测试/)
  assert.doesNotMatch(screen(),/invalid_api_key|服务商 HTTP|请求编号/)

  historical.code = 'arbitrary-stored-sensitive-content'
  historical.httpStatus = 'sk-private'
  historical.upstreamStatus = '401'
  historical.requestId = 'req_bad-id private-storage-content'
  values.set(storageKey,JSON.stringify(legacy))
  await act(()=>tree.unmount())
  await mount()
  assert.doesNotMatch(screen(),/arbitrary-stored-sensitive-content|private-storage-content|sk-private|请求编号|本站 HTTP|服务商 HTTP/)
})
