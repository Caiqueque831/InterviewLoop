import assert from 'node:assert/strict'
import test from 'node:test'
import { createAiHandler } from '../server/ai.mjs'
import { allowAiUse, clearConnections } from '../src/ai-connection.ts'
import { pdfPageText, splitLabelledTranscript } from '../src/transcript.ts'

function upstream(t, responses) {
  const calls = []
  t.mock.method(globalThis, 'fetch', async (_url, opts) => {
    calls.push(JSON.parse(opts.body))
    assert.ok(responses.length, 'unexpected upstream retry')
    return responses.shift()
  })
  const handle = createAiHandler({ INTERVIEWLOOP_AI_PROVIDER: 'openai', INTERVIEWLOOP_AI_KEY: 'fixture', INTERVIEWLOOP_AI_MODEL: 'fixture' })
  return { calls, post: (path, input) => handle(new Request('http://localhost/api/ai/' + path, {
    method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ reportLanguage: 'en', input }),
  })) }
}
const completion = value => Response.json({ choices: [{ message: { content: JSON.stringify(value) } }] })

test('structured responses repair a named missing property and recover an authentic PDF excerpt', async t => {
  const experience = { kind: 'project', title: '实验记录', detail: '整理了实验记录', tags: [], quote: '实验记录' }
  const {calls,post} = upstream(t, [completion({}), completion({ experiences: [experience] })])
  const response = await post('profile/extract', { text: '整理了实 验\n记 录。' })
  assert.equal(response.status, 200)
  assert.equal((await response.json()).output.experiences[0].quote, '实 验\n记 录')
  assert.equal(calls.length, 2)
  assert.equal(calls[0].response_format.type, 'json_schema')
  assert.equal(calls[0].response_format.json_schema.strict, true)
  assert.match(calls[1].messages[0].content, /output.experiences is missing/)
})
test('only unsupported structured format falls back to JSON mode', async t => {
  const {calls,post} = upstream(t, [Response.json({ error: { param: 'response_format', message: 'json_schema unsupported' } }, { status: 400 }),
    completion({connected:true})])
  assert.equal((await post('test', {})).status, 200)
  assert.deepEqual(calls.map(call=>call.response_format.type), ['json_schema','json_object'])
})
test('authentication failure stops before a repair attempt', async t => {
  const {calls,post} = upstream(t, [new Response(null, {status:401})])
  assert.deepEqual(await (await post('test', {})).json(), {error:'provider_auth_unconfirmed',upstreamStatus:401})
  assert.equal(calls.length,1)
})
test('model-assisted transcript parsing resolves source spans without rewriting the answer', async t => {
  const {post,calls} = upstream(t,[completion({items:[{qStart:1,qEnd:1,aStart:2,aEnd:3,followUp:false}]})])
  const response = await post('review/parse',{text:'面试开始。\n怎么验证判断？\n我检查了 30 条记录。\n然后做了复核。\n复盘备忘。'})
  const {output} = await response.json()
  assert.equal(output.items[0].answer,'我检查了 30 条记录。\n然后做了复核。')
  assert.equal(output.items[0].question,'怎么验证判断？')
  assert.equal(JSON.parse(calls[0].messages[1].content).transcript[2][0],2)
})
test('explicit transcript labels retain multiline answers and omit debrief notes', () => {
  const text='面试笔记\nQ1: 你做了什么？\nA: 我记录了数据。\n复核了五条。\n追问：怎样核对？\n回答：回看记录。\n复盘备忘\n需要改进'
  const rows=splitLabelledTranscript(text)
  assert.equal(rows.length,2)
  assert.equal(rows[0].answer,'我记录了数据。\n复核了五条。')
  assert.equal(rows[1].answer,'回看记录。')
  assert.equal(rows[1].followUp,true)
  assert.equal(splitLabelledTranscript('Q: Answer missing'),undefined)
  assert.equal(splitLabelledTranscript('面试官提问，候选人回答。'),undefined)
})
test('PDF glyph chunks do not insert spaces inside Chinese or split English runs',()=>{
  const f=(str,x,w,end=false)=>({str,width:w,transform:[12,0,0,12,x,40],hasEOL:end})
  assert.equal(pdfPageText([f('实',0,12),f('习 经 历',12,35,true),f('inter',0,24),f('view',24,21),f('notes',50,27,true)]),'实习经历\ninterview notes\n')
})
test('remember permission after acceptance per provider, retain it on refresh, clear it on reset', async t=>{
  const store=new Map(), answers=[false,true,true,true], prompts=[]
  const win=new EventTarget()
  const ask = msg => async () => { prompts.push(msg); return answers.shift() }
  for(const [name,value] of Object.entries({window:win,localStorage:{getItem:k=>store.get(k),setItem:(k,v)=>store.set(k,v),removeItem:k=>store.delete(k)}})){
    const old=Object.getOwnPropertyDescriptor(globalThis,name)
    Object.defineProperty(globalThis,name,{value,configurable:true})
    t.after(()=>{if(old)Object.defineProperty(globalThis,name,old);else delete globalThis[name]})
  }
  assert.equal(await allowAiUse('openai',ask('openai')),false)
  assert.ok(await allowAiUse('openai',ask('openai')))
  assert.ok(await allowAiUse('openai',ask('score')))
  assert.ok(await allowAiUse('groq',ask('groq')))
  assert.ok(await allowAiUse('openai',ask('back')))
  clearConnections()
  assert.ok(await allowAiUse('openai',ask('reset')))
  assert.deepEqual(prompts,['openai','openai','groq','reset'])
})
test('the optional speech route selects distinct buddy voices and sends only the question', async t=>{
  const audio=()=>Response.json({choices:[{message:{audio:{data:'YXVkaW8='}}}]})
  const {post,calls}=upstream(t,[audio(),audio()])
  for(const gender of ['female','male']) {
    assert.equal((await post('speech',{text:'Tell me about your project.',gender})).status,200)
  }
  assert.deepEqual(calls.map(c=>c.audio.voice),['nova','onyx'])
  assert.deepEqual(JSON.parse(calls[0].messages[1].content),{text:'Tell me about your project.'})
})
test('a mixed résumé keeps verified entries after repair and identifies the omitted count', async t=>{
  const valid={kind:'project',title:'Field study',detail:'Interviewed shop owners',tags:[],quote:'shop owners'}
  const result={experiences:[valid,{...valid,title:'Other job',quote:'totally different source'}]}
  const {post,calls}=upstream(t,[completion(result),completion(result)])
  const response=await post('profile/extract',{text:'Interviewed shop owners'})
  assert.equal(calls.length,2)
  assert.deepEqual(await response.json(),{output:{experiences:[valid],omitted:1}})
})
test('a model question in the wrong active language is retried before reaching the reader',async t=>{
  const {post,calls}=upstream(t,[completion({question:'你怎样判断这个结果？'}),completion({question:'How did you assess the result?'})])
  const response=await post('mock/question',{role:'Analyst',jd:'',history:[],mode:'quick'})
  assert.equal((await response.json()).output.question,'How did you assess the result?')
  assert.equal(calls.length,2)
})
