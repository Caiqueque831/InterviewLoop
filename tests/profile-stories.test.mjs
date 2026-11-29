import assert from 'node:assert/strict'
import test from 'node:test'
import { claimedNumbers, deepDiveIssue } from '../server/experience-deep-dive.mjs'
import { inventoryActions } from './deep-dive-fixtures.mjs'
import { createAiHandler } from '../server/ai.mjs'
import { pointStories } from '../server/point-stories.mjs'
import { mergeProfileStories } from '../src/profile-stories.ts'

const ledgerPoint = '核对包装清单时，我把移库单与签收底单按批次配对，检查箱号和封条编号的对应关系，再按交接时间确认出现差异的记录究竟属于本次收货还是之前的登记。整理后我把口径一致但编号仍有差异的记录单独标记，交给当班同事复核。'
const otherPoint = '设计回收箱的仓位标签，并与排班员核对摆放位置。'
const source = ['教育：统计学本科。','松舟包装｜仓库运营实习生','• '+ledgerPoint,'• '+otherPoint,'技能：Excel、数据分析。'].join('\n')
const match = {point:1,focusQuote:ledgerPoint,skill:'数据分析'}
const card = {
  title:'复核包装清单中的箱号',question:'你怎样判断清单上的箱号差异需要现场复核？',
  situation:'箱号对不上时，我需要先判断两个编号指的是不是同一批包装，才能告诉同事哪条记录值得回查。',
  action:inventoryActions,
  result:'我把仍有差异的记录标出来，让当班同事知道应当优先核查哪些箱号。下次看到两张记录对不上，我会先找同一批实物在交接两端留下的凭据，再决定要不要请现场同事复核。',
  followUps:[
    {question:'为什么要核对交接时间？',answer:'同一位置可能接收不同批次的包装，只有先确认时间对应到这次交接，箱号之间的比较才有共同依据。'},
    {question:'为什么还需要封条编号？',answer:'我会把封条编号作为与箱号相互核对的另一个线索，用它检查底单上两条相似的记录是否指向同一件包装。'},
  ],
  missing:['现场复核后确认了哪些异常？'],
}

test('an old cover-all request for a role still ranks the full selection before writing three distinct projects', () => {
  const bullets = ['我核对包装清单和签收底单。','我整理每周包装差异。','我对比冷藏交接记录。','我跟进货架补货申请。','我分析入库差异。']
  const text = ['实习经历','北庭物流｜运营实习生','项目：清单复核','• '+bullets[0],'• '+bullets[1],'项目：冷藏交接','• '+bullets[2],
    '项目：补货申请','• '+bullets[3],'校园经历','校内物流社｜负责人','• '+bullets[4]].join('\n')
  const selectedPoints = bullets.map(quote=>({start:text.indexOf(quote),end:text.indexOf(quote)+quote.length}))
  const task = pointStories({text, jd:'核对库存交接及库内补货。', role:'仓储专员',coverSelectedPoints:true,selectedPoints,competencies:['数据分析']},'zh')
  assert.equal(task.batches,undefined)
  assert.equal(task.modelInput.points.length,5)
  const matches=task.adapt({matches:[5,1,2,3,4].map(point=>({point,skill:'数据分析'}))})
  assert.ok(task.check(matches))
  const jobs=task.writers(task.project(matches))
  assert.deepEqual(jobs.map(job=>job.modelInput.point),[bullets[0],bullets[2],bullets[3]])
  assert.deepEqual(jobs[0].modelInput.sameProjectContext,[bullets[1]])
  assert.ok(!JSON.stringify(jobs[0].modelInput).includes(bullets[2]))
  assert.equal(jobs[1].modelInput.sameProjectContext,undefined)
  assert.equal(jobs[0].modelInput.jd,'核对库存交接及库内补货。')
})

test('only a selected verbatim context clause from the same bullet accompanies its decision', () => {
  const focus='我核对库存和门店登记，排查数量差异。', support='把异常记录交给门店负责人。'
  const text='实习经历\n库存公司｜运营实习生\n• '+focus+support+'\n• '+otherPoint
  const spec=pointStories({text,role:'库存运营',jd:'核对库存。'},'zh')
  const candidate={point:1,focusQuote:focus,skill:'数据分析',contextQuote:support}
  assert.ok(spec.check({matches:[candidate]}))
  assert.equal(spec.writers(spec.project({matches:[candidate]}))[0].modelInput.sameBulletContext,support)
  assert.equal(spec.check({matches:[{...candidate,contextQuote:otherPoint}]}),false)
})

test('action boundaries recognize developed numbered paragraphs and keep real figures separate from step numbers', () => {
  const check = actions => deepDiveIssue([card.situation,actions,card.result].join('\n\n'),ledgerPoint,'zh',actions)
  assert.equal(check(inventoryActions),'')
  const falseStarts = inventoryActions.replace('第一步','第一时间').replace('第二步','第二天').replace('第三步','第三方')
  assert.ok(check(falseStarts))
  assert.ok(check(inventoryActions+'\n第四步，我把手头的资料整理成复核单。'))
  assert.equal(check(inventoryActions+'\n第四步，同事交回核对结果后，我会对照清单查看还有哪些批次需要向收货人确认，再决定是否可以结束复核。'),'')
  assert.equal(check(inventoryActions+'。最后，我会把复核表交还给之前负责留档的同事，确认他们能用同一批次查回交接单，再把它纳入日常流程。'),'')
  assert.ok(check(inventoryActions+'目前没有具体记录说明项目遇到的阻碍。'))
  assert.ok(check(inventoryActions+'\n第二步，我另行比较交接时间。'))
  const alternative = inventoryActions.replace('第一步','第1步').replace('第二步','2.').replace('第三步','3、')
  assert.equal(check(alternative),'')
  assert.deepEqual(claimedNumbers(alternative+'\n3.5个百分点与5%分别记录。'),['3.5pp','5%'])
})

function request(t, select, write = () => card, input = {}) {
  const handler = createAiHandler({INTERVIEWLOOP_AI_PROVIDER:'openai',INTERVIEWLOOP_AI_MODEL:'test',INTERVIEWLOOP_AI_KEY:'fixture'})
  const calls = {selectors:0,writers:0}
  t.mock.method(globalThis,'fetch',async (_url,options)=>{
    const messages = JSON.parse(options.body).messages
    const data = JSON.parse(messages.find(message=>message.role==='user').content)
    const output = data.points ? select(data,calls.selectors++) : write(data,calls.writers++)
    return output instanceof Response ? output : Response.json({choices:[{message:{content:JSON.stringify(output)}}]})
  })
  const response = handler(new Request('http://localhost/api/ai/profile/extract',{
    method:'POST',headers:{'content-type':'application/json'},
    body:JSON.stringify({reportLanguage:'zh',input:{format:'star',text:source,...input}}),
  }))
  return {response,calls}
}

test('generic STAR extraction isolates a single point for writing and preserves its exact source and question', async t=>{
  const {response,calls}=request(t,data=>{
    assert.deepEqual(data.points.map(point=>point.text),[ledgerPoint,otherPoint])
    return {matches:[match]}
  },data=>{
    assert.equal(data.organization,'松舟包装')
    assert.equal(data.point,ledgerPoint)
    assert.ok(!JSON.stringify(data).includes(otherPoint))
    return card
  })
  const result=await response
  assert.equal(result.status,200)
  const {output:{experiences:[saved]}}=await result.json()
  assert.deepEqual(calls,{selectors:1,writers:1})
  assert.equal(saved.quote,ledgerPoint)
  assert.equal(source.slice(saved.sourceStart,saved.sourceEnd),ledgerPoint)
  assert.equal(saved.detail,[card.situation,card.action,card.result].join('\n\n'))
  assert.equal(saved.question,card.question)
  assert.deepEqual(saved.followUps,card.followUps)
  assert.deepEqual(saved.missing,card.missing)
  assert.deepEqual(saved.tagEvidence,[{tag:'数据分析',quote:ledgerPoint}])
})

for (const [label,replace] of [
  ['a first-person copy of the original point',{action:'我'+ledgerPoint}],
  ['an invented percentage',{result:'最终差异减少了69%。'}],
  ['an invented quantity',{result:'我为三个班次处理了150份清单。'}],
  ['an invented quantity inside a probe',{followUps:[card.followUps[0],{...card.followUps[1],answer:card.followUps[1].answer+'这项核对减少了312条异常记录。'}]}],
]) {
  test('generic story writer rejects '+label,async t=>{
    const {response,calls}=request(t,()=>({matches:[match]}),()=>({...card,...replace}))
    assert.equal((await response).status,502)
    assert.deepEqual(calls,{selectors:1,writers:2})
  })
}

for (const [label,invalid] of [
  ['an unsupported competency',{...match,skill:'仓库包装清单的运营管理和字段跟进能力'}],
  ['a skill list used as evidence',{...match,focusQuote:'技能：Excel、数据分析。'}],
  ['an out-of-range point ID',{...match,point:7}],
  ['a quotation stitched across points',{...match,focusQuote:ledgerPoint+otherPoint}],
]) {
  test('generic point selection rejects '+label+' before writing',async t=>{
    const {response,calls}=request(t,()=>({matches:[invalid]}))
    assert.equal((await response).status,502)
    assert.deepEqual(calls,{selectors:2,writers:0})
  })
}

test('duplicate matches for one point are corrected before a single story is written',async t=>{
  const {response,calls}=request(t,(_data,attempt)=>({matches:attempt?[match]:[match,{...match,focusQuote:'整理后我把口径一致但编号仍有差异的记录单独标记，交给当班同事复核。'}]}))
  const result=await response
  assert.equal(result.status,200)
  assert.equal((await result.json()).output.experiences.length,1)
  assert.deepEqual(calls,{selectors:2,writers:1})
})

test('a string ID and canonical English competency still resolve to the chosen complete Chinese source',async t=>{
  const {response,calls}=request(t,()=>({matches:[{point:'1',skill:'Data analysis'}]}),undefined,
    {role:'物流分析',competencies:['数据分析']})
  const result=await response
  assert.equal(result.status,200)
  const [saved]=(await result.json()).output.experiences
  assert.deepEqual(saved.tagEvidence,[{tag:'数据分析',quote:ledgerPoint}])
  assert.equal(saved.sourceStart,source.indexOf(ledgerPoint))
  assert.deepEqual(calls,{selectors:1,writers:1})
})

test('a range sliced across two résumé points is rejected before contacting the provider',async t=>{
  const {response,calls}=request(t,()=>({matches:[match]}),undefined,{selectedPoints:[{start:source.indexOf(ledgerPoint),end:source.indexOf(otherPoint)+otherPoint.length}]})
  assert.equal((await response).status,400)
  assert.deepEqual(calls,{selectors:0,writers:0})
})

for (const background of ['MSc Marketing','技能：SQL、Excel、数据分析']) {
  test('standalone education or skills stay out of stories: '+background,async t=>{
    const {response,calls}=request(t,()=>({matches:[match]}),undefined,{text:background})
    assert.deepEqual(await (await response).json(),{output:{experiences:[]}})
    assert.deepEqual(calls,{selectors:0,writers:0})
  })
}
test('regeneration upgrades old summaries in place and preserves preparation IDs', () => {
  const old = { id:'old', kind:'internship', title:'活动运营', detail:'原简历摘要', tags:[], evidence:{sourceId:'résumé', quote:source.split('\n')[1]} }
  const background = { ...old, id:'degree', kind:'education' }
  const story = { ...old, id:'new', title:'大促准备', detail:'第一人称逐字稿', evidence:{sourceId:'résumé', quote:source.split('\n').slice(1).join('\n')} }
  const merged = mergeProfileStories([background, old], [story])
  assert.equal(merged.length, 2)
  assert.equal(merged[0], background)
  assert.equal(merged[1].id, 'old')
  assert.equal(merged[1].detail, story.detail)
  assert.deepEqual(mergeProfileStories(merged, [story]), merged)
})

test('a 24-point PDF accepts a uniquely reflowed subquote and stores the original source span',async t=>{
  const raw = '我核对包装清单，检\n查箱号与封条编号，再\u00a0确认这批记录的交接时间。'
  const label = '按移库日期筛选。'
  const points = Array.from({length:23},(_,i)=>'我整理不同仓位的任务记录，并复核交接数据。工作批次为'+String(i)+'。')
  const full = ['实习经历','江沅物流 | 仓储实习生',...points.map(point=>'• '+point),'• '+raw+label].join('\n')
  const focus = raw.replace(/\s/gu,'')
  const {response,calls} = request(t,data=>{
    assert.equal(data.points.length,24)
    return {matches:[{point:24,focusQuote:focus,skill:'数据分析'}]}
  },data=>{
    assert.equal(data.point,raw.replace("\n",""))
    return card
  },{text:full})
  const result = await response
  assert.equal(result.status,200)
  const [saved] = (await result.json()).output.experiences
  assert.equal(saved.quote,raw)
  assert.equal(saved.sourceStart,full.indexOf(raw))
  assert.equal(saved.sourceEnd,full.indexOf(raw)+raw.length)
  assert.deepEqual(calls,{selectors:1,writers:1})
})

test('after a selector repair fails, keep a sourced candidate and discard an unrelated quotation',async t=>{
  const {response,calls}=request(t,()=>({matches:[match,{point:2,focusQuote:'在另一个项目中发放问卷。',skill:'数据分析'}]}))
  const result=await response
  assert.equal(result.status,200)
  assert.deepEqual((await result.json()).output.experiences.map(row=>row.quote),[ledgerPoint])
  assert.deepEqual(calls,{selectors:2,writers:1})
})

test('one rejected STAR writer does not discard the accepted story or supply an unverified replacement',async t=>{
  const {response,calls}=request(t,()=>({matches:[{point:2,focusQuote:'',skill:'数据分析'},match]}),
    data=>data.point===ledgerPoint?card:{...card,result:'我使交付率提高了99%。'})
  const result=await response
  assert.equal(result.status,200)
  const {output}=await result.json()
  assert.deepEqual(output.experiences.map(row=>row.quote),[ledgerPoint])
  assert.equal(output.omitted,1)
  assert.deepEqual(calls,{selectors:1,writers:3})
})

test('a later provider timeout returns a completed story and an incomplete count',async t=>{
  const {response,calls}=request(t,()=>({matches:[match,{point:2,focusQuote:'',skill:'数据分析'}]}),
    data=>data.point===ledgerPoint?card:Response.json({error:{message:'upstream timeout'}},{status:504}))
  const result=await response
  assert.equal(result.status,200)
  const {output}=await result.json()
  assert.deepEqual(output.experiences.map(row=>row.quote),[ledgerPoint])
  assert.equal(output.omitted,1)
  assert.deepEqual(calls,{selectors:1,writers:2})
})

test('a transient timeout on the first writer leaves the second point eligible',async t=>{
  const {response,calls}=request(t,()=>({matches:[{point:2,focusQuote:'',skill:'数据分析'},match]}),
    data=>data.point===ledgerPoint?card:Response.json({error:{message:'upstream timeout'}},{status:504}))
  const result=await response
  assert.equal(result.status,200)
  const {output}=await result.json()
  assert.deepEqual(output.experiences.map(row=>row.quote),[ledgerPoint])
  assert.equal(output.omitted,1)
  assert.deepEqual(calls,{selectors:1,writers:2})
})

const shortActions = [
  '先按移库时间把签收底单和包装清单配到同一批，避免把前一批的记录拿来比较。',
  '再逐项核对箱号和封条，遇到两个编号不一致时，我会先找签收底单上对应的交接记录。',
  '最后把仍然对不上的箱号标记给当班同事，让接手的人能直接找到需要复核的那一行。',
]
const lean = {title:'复查签收时的箱号差异',question:'你是怎么发现包装交接记录中的差异的？',
  situation:'我负责核对包装清单。交接先后会影响登记时间，单看一张表上的箱号容易误判。',
  action:shortActions, result:'我整理出了需要同事复核的箱号。下次遇到类似问题，我也会先把两份记录对到同一批交接。',
  followUps:[{question:'为什么先比交接时间？',answer:'这样可以排除前一批登记对本次核查的影响。'}]}

test('a single selected point without a target goes straight to the writer and can yield a grounded concise draft',async t=>{
  const start=source.indexOf(ledgerPoint)
  const {response,calls}=request(t,()=>assert.fail('a single chosen point needs no ranking'),data=>{
    assert.equal(data.point,ledgerPoint)
    return lean
  },{selectedPoints:[{start,end:start+ledgerPoint.length}]})
  const result=await response
  assert.equal(result.status,200)
  const [saved]=(await result.json()).output.experiences
  assert.equal(saved.quote,ledgerPoint)
  assert.equal(saved.sourceStart,start)
  assert.deepEqual(saved.tags,[])
  assert.match(saved.detail,/第一步，先按移库时间[\s\S]*第二步，[\s\S]*第三步，/u)
  assert.ok(saved.detail.length<375)
  assert.deepEqual(calls,{selectors:0,writers:1})
})

test('role generation repairs a concise paraphrase and never saves a research disclaimer as a fallback', async t=>{
  const {response,calls}=request(t,()=>({matches:[match]}),(_data,attempt)=>
    attempt ? {...card,result:card.result+'现有资料没有说明具体结果。'} : lean,
    {role:'仓库运营',jd:'核对收发货记录。',competencies:['数据分析']})
  const result=await response
  assert.equal(result.status,502)
  assert.deepEqual(calls,{selectors:1,writers:2})
})

test('an empty job match for an untargeted résumé still offers the real source points for writing',async t=>{
  const offered=[]
  const {response,calls}=request(t,data=>{
    assert.equal(data.role,undefined)
    return {matches:[]}
  },data=>{
    offered.push(data.point)
    return data.point===ledgerPoint ? lean : {...lean,result:'我节约了99%的成本。'}
  })
  const result=await response
  assert.equal(result.status,200)
  const {output}=await result.json()
  assert.deepEqual(output.experiences.map(story=>story.quote),[ledgerPoint])
  assert.deepEqual(output.experiences[0].tags,[])
  assert.equal(output.omitted,1)
  assert.deepEqual(new Set(offered),new Set([ledgerPoint,otherPoint]))
  assert.deepEqual(calls,{selectors:1,writers:3})
})

test('a short sourced account stays available if a formatting repair times out',async t=>{
  const {response,calls}=request(t,()=>({matches:[match]}),(_data,attempt)=>attempt
    ? Response.json({error:'timeout'},{status:504})
    : {...lean,action:shortActions.join('')})
  const result=await response
  assert.equal(result.status,200)
  const [saved]=(await result.json()).output.experiences
  assert.equal(saved.quote,ledgerPoint)
  assert.ok(saved.detail.includes('仍然对不上的箱号'))
  assert.deepEqual(calls,{selectors:1,writers:2})
})

test('common inline Mandarin numbering and Markdown labels are saved as three readable steps',async t=>{
  const action='**首先，**'+shortActions[0]+'**其次，**'+shortActions[1]+'**最后，**'+shortActions[2]
  const {response}=request(t,()=>({matches:[match]}),()=>({...lean,action}))
  const result=await response
  assert.equal(result.status,200)
  const [saved]=(await result.json()).output.experiences
  assert.match(saved.detail,/首先，[^\n]+\n\n其次，[^\n]+\n\n最后，/u)
  assert.ok(!saved.detail.includes('**'))
})

test('shorter manuscripts cannot introduce an unquoted improvement even in spelled-out percentages',async t=>{
  const {response,calls}=request(t,()=>({matches:[match]}),()=>({...lean,result:'最后交接差错率降低了百分之四十五。'}))
  const result=await response
  assert.equal(result.status,502)
  assert.deepEqual(calls,{selectors:1,writers:2})
  assert.deepEqual(claimedNumbers('第一步，B2B 调研显示百分之四十五点五，增加三个百分点。'),['45.5%','3pp'])
})
