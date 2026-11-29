import assert from 'node:assert/strict'
import test from 'node:test'
import { linkedProfileCase } from '../src/profile-case-handoff.ts'
import { coachedPreparation } from '../server/coaching.mjs'
import { createAiHandler } from '../server/ai.mjs'
import { inventoryAnswer } from './deep-dive-fixtures.mjs'

const quote = '核对仓库出库和门店收货单据，整理差异交给仓管复查。'
const original = {id:'original',text:'实习经历\n'+quote}
const start = original.text.indexOf(quote)
const story = {id:'linked',title:'仓储实习 · 交接核对',generatedLanguage:'zh',roleStudyId:'study',kind:'internship',
  evidence:{sourceId:original.id,quote,start,end:start+quote.length},question:'你怎么判断一笔交接差异要不要复盘？',
  detail:inventoryAnswer('我在仓库实习时核对出库和收货单据，任务是把需要仓管复查的差异交给对方。','zh'),
  followUps:[{question:'如果两张单的商品名称不同，你先核对什么？',answer:'我会核对相同批次和实际交接时间，先确定比较的是同一批货。'},
    {question:'仓管接到差异清单后会怎么查？',answer:'我会把出库记录和收货签字放在一起，让仓管回到这笔交接去核实。'}]}
const linked = linkedProfileCase(story,original,'zh')
const input = {format:'spoken-v4',role:'门店运营',jd:'跟踪门店交接并核对库存差异。',recipe:'star',caseId:story.id,
  experiences:[{id:story.id,title:story.title,kind:story.kind,generatedLanguage:'zh',quote,detail:story.detail}],linkedProfileCase:linked}
const taskFor = changes => coachedPreparation('cases',{...input,...changes},'zh')

test('only an accurately linked personal résumé and same language can supply the saved question and probes',()=>{
  assert.deepEqual(linked.followUps,story.followUps)
  assert.equal(linked.sourceId,original.id)
  for (const different of [{sample:true},{sourceDraft:true},{edited:true},{roleStudyId:''},{generatedLanguage:'en'},
    {evidence:{...story.evidence,sourceId:'elsewhere'}},{evidence:{...story.evidence,start:9}}]) {
    assert.equal(linkedProfileCase({...story,...different},original,'zh'),undefined)
  }
  const legacy = {...story,evidence:{sourceId:original.id,quote}}
  assert.ok(linkedProfileCase(legacy,original,'zh'))
  assert.equal(linkedProfileCase(legacy,{...original,text:quote+'\n'+quote},'zh'),undefined)
  assert.equal(linkedProfileCase(story,{...original,text:original.text.slice(0,-1)},'zh'),undefined)
})

test('an exhausted initial case writer can reuse a verified profile case; a new question, expansion, demo or thin source cannot', async t=>{
  let requests=0
  t.mock.method(globalThis,'fetch',async()=>{
    requests++
    return Response.json({choices:[{message:{content:JSON.stringify({question:'无关题目',script:'过短。',focus:'测试。',sourceRefs:[],checklist:[],followUps:[]})}}]})
  })
  const handle=createAiHandler({INTERVIEWLOOP_AI_PROVIDER:'openai',INTERVIEWLOOP_AI_MODEL:'test',INTERVIEWLOOP_AI_KEY:'test-only'})
  const response=await handle(new Request('http://localhost/api/ai/prepare/cases',{method:'POST',
    headers:{'content-type':'application/json'},body:JSON.stringify({input,reportLanguage:'zh'})}))
  assert.equal(requests,2)
  assert.equal(response.status,200)
  const {output:{items:[card]}}=await response.json()
  assert.equal(card.question,story.question)
  assert.equal(card.script,story.detail)
  assert.deepEqual(card.followUps,story.followUps)
  assert.deepEqual(card.evidence,[{sourceId:story.id,quote}])
  assert.match(card.focus,/沿用个人档案/)
  for (const changes of [{expand:true},{selectedQuestion:'这次调整预算怎么分？'},{behavioralId:'influence'},
    {linkedProfileCase:{...linked,sourceId:'interviewloop-example-marketing-resume'}},
    {linkedProfileCase:{...linked,end:linked.end+1}},{linkedProfileCase:{...linked,experienceId:'different'}},
    {experiences:[{...input.experiences[0],detail:quote}]},{experiences:[{...input.experiences[0],sample:true}]},
    {linkedProfileCase:undefined},{existingQuestions:[story.question]}])
    assert.equal(taskFor(changes).savedCase?.(),undefined)
})

test('a saved risk reduction is rehearsed at its documented scope when the earlier draft claimed success beyond the original',()=>{
  const script=story.detail.slice(0,story.detail.lastIndexOf('\n\n'))+'\n\n我的调整避免了后续交接延误。下次核对时，我会先确定两张单据对应同一批货。'
  const recovered=taskFor({experiences:[{...input.experiences[0],detail:script}]}).savedCase()?.items[0]
  assert.ok(recovered)
  assert.doesNotMatch(recovered.script,/避免了后续交接延误/)
  assert.ok(recovered.script.includes(quote.slice(0,-1)))
  assert.ok(recovered.script.endsWith('我会先确定两张单据对应同一批货。'))
})
