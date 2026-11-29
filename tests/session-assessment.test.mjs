import assert from 'node:assert/strict'
import test from 'node:test'
import {runnerImport} from 'vite'
import {sessionAssessment} from '../server/session-assessment.mjs'
import {emptyData} from '../src/model.ts'
const load = async file => (await runnerImport(file, {configFile:false})).module
const {assessmentInput, fingerprint, sampleSessionAnalysis, findingsMatch} = await load('./src/session-assessment-data.ts')
const {demoReview, sampleTarget, demoMaterials, previousSampleTranscript} = await load('./src/demo-data.ts')
const {sampleRecordings} = await load('./src/sample-recordings.ts')
const {withoutReviewItems} = await load('./src/review-data.ts')
const {exportRecords, parseRecords, importRecords} = await load('./src/record-transfer.ts')

function interview(material = demoReview) {
  const review = material.map(({question,answer},index)=>({id:String(index),question,answer,confirmed:true,notesSourceId:'t',versions:[],evidence:[]}))
  review.push({...review[0],id:'blank',answer:''}, {...review[1],id:'unconfirmed',confirmed:false})
  return {id:'i',...sampleTarget,review,sourceIds:[],prep:[],checklist:[],round:'',date:'',status:'reviewed'}
}

for (const recording of sampleRecordings) test(recording.name + ' uses only its own confirmed exchanges and rejects edited or mismatched transcripts', () => {
  const room = {...interview(recording.turns),...recording.target}
  const input = assessmentInput(room)
  assert.deepEqual(input.turns.map(turn=>turn.id), recording.turns.flatMap((turn, i) => turn.recordOnly ? [] : [String(i)]))
  const sources=[{id:'t',kind:'txt',name:'Example',text:recording.text}]
  const result = sampleSessionAnalysis(room,input,'en',sources)
  assert.deepEqual(Object.values(result).map(group=>group.length),[3,3,3])
  assert.ok(findingsMatch(result,input))
  for (const finding of result.signals) {
    const index = Number(finding.reviewId)
    assert.ok(recording.guides[index].followUp)
    assert.equal(finding.quote, recording.turns[index].question)
  }
  assert.equal(sampleSessionAnalysis(room,input,'en',[{...sources[0],text:sampleRecordings.find(row => row.id !== recording.id).text}]),undefined)
  assert.equal(sampleSessionAnalysis(room,input,'zh'),undefined)
  const edited = {...room,review:room.review.map((turn,index)=>index===0 ? {...turn,answer:'A personal answer'} : turn)}
  assert.equal(sampleSessionAnalysis(edited,assessmentInput(edited),'en',sources),undefined)
  const old = {...result,fingerprint:fingerprint(input),language:'en',sample:true}
  assert.notEqual(fingerprint(assessmentInput(edited)),old.fingerprint)
  const before = {...emptyData(),interviews:[{...room,sessionAssessment:old}]}
  assert.equal(withoutReviewItems(before,new Set(['0'])).interviews[0].sessionAssessment,undefined)
  assert.equal(withoutReviewItems(before,new Set([String(recording.turns.length - 1)])).interviews[0].sessionAssessment,old)
  assert.deepEqual(importRecords(emptyData(),parseRecords(exportRecords({...emptyData(),interviews:[{...room,sessionAssessment:old}]}))).interviews[0].sessionAssessment,old)
})

test('archived interviews retain their own six exchanges and never borrow coaching from the current case', () => {
  const turns = Array.from(previousSampleTranscript.matchAll(/^面试官：(.+)\n候选人：(.+)$/gmu), ([,question,answer])=>({question,answer}))
  assert.equal(turns.length,6)
  const room = interview(turns)
  const input = assessmentInput(room)
  assert.deepEqual(input.turns.map(turn => turn.id), ['0','1','2','3','4'])
  const source = {id:'t',kind:'txt',name:'Original example',text:previousSampleTranscript}
  assert.equal(sampleSessionAnalysis(room,input,'zh',[source]),undefined)
  const current = interview()
  assert.equal(sampleSessionAnalysis(current,assessmentInput(current),'zh',[source]),undefined)
})

function personalInterview() {
  const entries = Array.from({length:18}, (_, i) => ({
    question:'第 ' + (i + 1) + ' 组：你怎样定位活动报名的问题？',
    answer:i % 3 === 1 ? '回忆：核对名单。' : '先看订单状态。再把 3.5% 的差异和当日的\r\n原始订单清单逐条对照。'.repeat(10),
  }))
  entries[5].answer = '按周复查。\n面试官备注：没有说清分母。'
  entries[12].question = '面试记录：面试官追问为什么选择月活口径。'
  entries[17].answer = '我先核对到店台账。最后一组按渠道拆了退货率。'
  const room = interview(entries)
  return {...room, review:[...room.review, {...room.review[0],id:'reverse',direction:'candidate'}]}
}

test('the 18-turn contract resolves the cited speaker and passage exactly, including late, brief and wrapped records', () => {
  const room = personalInterview()
  const input = assessmentInput(room)
  const spec = sessionAssessment(input)
  assert.equal(input.turns.length,18)
  for (const [index, row] of spec.modelInput.turns.entries()) {
    for (const field of ['question','answer']) for (const passage of row[field]) {
      assert.ok(room.review[index][field].includes(passage.text))
      assert.equal(passage.ref[0],field === 'answer' ? 'A' : 'Q')
    }
  }
  assert.equal(spec.modelInput.turns[5].debriefNote,'面试官备注：没有说清分母。')
  assert.deepEqual(spec.modelInput.turns[5].answer,[{ref:'A6.1',text:'按周复查。'}])
  const output = {strengths:[{evidenceRef:'A18.2',interpretation:'按渠道拆分，便于进一步定位差异。'}],
    losses:[{evidenceRef:'A2.1',interpretation:'只提到名单，缺少核对后如何处理差异的说明。'}],
    signals:[{evidenceRef:'Q13.1',interpretation:'追问集中在指标口径，可以提前解释月活的选择。'}]}
  assert.ok(spec.check(output))
  const projected = spec.project(output)
  assert.deepEqual(projected.strengths[0],{reviewId:'17',quote:'最后一组按渠道拆了退货率。',interpretation:output.strengths[0].interpretation})
  assert.equal(projected.losses[0].quote,room.review[1].answer)
  assert.equal(projected.signals[0].quote,room.review[12].question)
  assert.ok(findingsMatch(projected,input))
  for (const evidenceRef of ['Q18.1', 'A99.1','A18.100']) {
    assert.equal(spec.check({...output,strengths:[{...output.strengths[0],evidenceRef}]}),false)
  }
  assert.equal(spec.check({...output,signals:[{...output.signals[0],evidenceRef:'A13.1'}]}),false)
  assert.equal(spec.check({...output,strengths:[{...output.strengths[0],interpretation:'They will get an offer.'}]}),false)
  assert.equal(sessionAssessment({turns:[{...input.turns[0],direction:'candidate'}]}),undefined)
  assert.equal(sessionAssessment({turns:[{...input.turns[0],answer:''}]}),undefined)
  assert.equal(sessionAssessment({turns:[input.turns[0],input.turns[0]]}),undefined)
  const wrapped = spec.project({...output,strengths:[{...output.strengths[0],evidenceRef:'A1.2'}]}).strengths[0].quote
  assert.match(wrapped,/3\.5%.*\r\n原始订单/u)
})

async function overallEndpoint(t, input, provider) {
  const {createAiHandler} = await import('../server/ai.mjs')
  const fetch = t.mock.method(globalThis,'fetch',async (_url,init) => {
    const request = JSON.parse(init.body)
    const modelInput = JSON.parse(request.messages.at(-1).content)
    const output = provider(modelInput, request.messages[0].content, fetch.mock.callCount())
    return Response.json({choices:[{message:{content:JSON.stringify(output)}}]})
  })
  const handle = createAiHandler({INTERVIEWLOOP_AI_PROVIDER:'openai',INTERVIEWLOOP_AI_MODEL:'test',INTERVIEWLOOP_AI_KEY:'test'})
  const result = await handle(new Request('http://localhost/api/ai/review/overall',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({reportLanguage:'zh',input})}))
  return {result,calls:fetch.mock.callCount(),body:await result.json()}
}

test('the endpoint retries invalid source IDs, saves actual late-turn excerpts, and round-trips without scores', async t => {
  const room = personalInterview()
  const input = assessmentInput(room)
  const {result,body,calls} = await overallEndpoint(t,input,(modelInput, instructions, index) => {
    assert.equal(modelInput.turns.length,18)
    assert.equal(modelInput.turns[0].id,undefined)
    assert.equal(modelInput.turns[0].scores,undefined)
    if (index === 1) {
      assert.match(instructions,/Repair strengths\[0\]/u)
      assert.equal(modelInput.previousDraft.strengths[0].evidenceRef,'Q18.1')
    }
    return {strengths:[{evidenceRef:index ? 'A18.2' : 'Q18.1',interpretation:'说明了怎样按渠道核对。'}],losses:[],signals:[]}
  })
  assert.equal(result.status,200)
  assert.equal(calls,2)
  assert.equal(body.output.strengths[0].quote,'最后一组按渠道拆了退货率。')
  assert.ok(findingsMatch(body.output,input))
  const saved = {...body.output,fingerprint:fingerprint(input),language:'zh'}
  const data = {...emptyData(),interviews:[{...room,sessionAssessment:saved}]}
  const reopened = importRecords(emptyData(),parseRecords(exportRecords(data))).interviews[0]
  assert.deepEqual(reopened.sessionAssessment,saved)
  assert.ok(findingsMatch(reopened.sessionAssessment,assessmentInput(reopened)))
})

test('two imperfect attempts preserve verified findings and suppress wrong-speaker and invented citations', async t => {
  const input = assessmentInput(personalInterview())
  const {result,body,calls} = await overallEndpoint(t,input,() => ({
    strengths:[{evidenceRef:'A18.2',interpretation:'能按渠道拆退货率。'}], losses:[{evidenceRef:'Q1.1',interpretation:'错误说话人'}],
    signals:[{evidenceRef:'Q999.1',interpretation:'引用不存在'}],
  }))
  assert.equal(calls,2)
  assert.equal(result.status,200)
  assert.ok(findingsMatch(body.output,input))
  assert.deepEqual(body.output,{strengths:[{reviewId:'17',quote:'最后一组按渠道拆了退货率。',interpretation:'能按渠道拆退货率。'}],losses:[],signals:[]})
})

test('a session assessment with no valid citations after repair is reported as a failure', async t => {
  const {result,body,calls} = await overallEndpoint(t,assessmentInput(personalInterview()),() => ({
    strengths:[{evidenceRef:'XYZ',interpretation:'无原文依据'}],losses:[],signals:[],
  }))
  assert.equal(calls,2)
  assert.equal(result.status,502)
  assert.equal(body.error,'source_mismatch')
})

test('an empty repair cannot erase a verified finding from the previous attempt', async t => {
  const {result,body,calls} = await overallEndpoint(t,assessmentInput(personalInterview()),(_turns, _instructions, index) => ({
    strengths:index ? [] : [{evidenceRef:'A18.2',interpretation:'按渠道拆了退货率。'}],
    losses:index ? [] : [{evidenceRef:'Q1.1',interpretation:'错误说话人'}],signals:[],
  }))
  assert.equal(calls,2)
  assert.equal(result.status,200)
  assert.equal(body.output.strengths[0].reviewId,'17')
})
