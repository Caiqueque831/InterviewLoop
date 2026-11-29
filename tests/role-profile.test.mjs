import assert from 'node:assert/strict'
import test from 'node:test'
import { inventoryActions, inventoryAnswer } from './deep-dive-fixtures.mjs'
import {resumePoints} from '../src/resume-points.mjs'
import {pdfPageText} from '../src/transcript.ts'
import { createAiHandler } from '../server/ai.mjs'

const role = { role: 'Regional operations', jd: 'Diagnose replenishment issues using inventory records.\nCoordinate supplier follow-up.' }
const story = { id: 'restock', title: 'Tracing stock discrepancies', detail: 'I compared the shelf counts and receipts for the stores, then coordinated a recount with the supplier.', tags: ['Data analysis'], quote: 'Compared inventory counts, contacted suppliers and established a shared recount routine.' }
function client(t, produce) {
  const handle = createAiHandler({ INTERVIEWLOOP_AI_PROVIDER: 'openai', INTERVIEWLOOP_AI_MODEL: 'test', INTERVIEWLOOP_AI_KEY: 'local-test' })
  let count = 0
  t.mock.method(globalThis, 'fetch', async (_url, opts) => {
    const request = JSON.parse(opts.body)
    const response = produce(JSON.parse(request.messages[1].content), count++, request.messages[0].content)
    return Response.json({ choices: [{ message: { content: JSON.stringify(response) } }] })
  })
  return async (name, input, reportLanguage = 'en') => {
    const response = await handle(new Request('http://localhost/api/ai/profile/' + name, { method: 'POST',
      headers: { 'content-type': 'application/json' }, body: JSON.stringify({ reportLanguage, input }) }))
    return { status: response.status, ...await response.json() }
  }
}

test('role portrait derives labels from the selected JD with exact source references and retries empty grounding', async t => {
  const post = client(t, (data, n) => {
    assert.equal(data.role, role.role)
    assert.deepEqual(data.passages[1], [2, 'Coordinate supplier follow-up.'])
    if (!n) return { competencies: [{ name: 'Marketing', line: 18 }] }
    return { competencies: [{ name: 'Inventory analysis', line: '1' }, { name: 'Supplier coordination', line: 2 }, { name: 'Inventory analysis', line: 1 }] }
  })
  const result = await post('portrait', role)
  assert.equal(result.status, 200)
  assert.deepEqual(result.output.competencies, [{ name: 'Data analysis', quote: role.jd.split('\n')[0] },
    { name: 'Communication and collaboration', quote: role.jd.split('\n')[1] }])
})

function writeCard(topic='交接记录') {
  return {title:topic,question:'你如何判断哪些'+topic+'需要复核？',
    situation:'我负责梳理'+topic+'，我会先看清记录反映的是什么，再解释其中的差异。',
    action:inventoryActions,
    result:'如果能找到对应的原始记录，我会据此说明差异的来源。下次我再看到不同部门汇报的数目对不上，会先把它们放回同一笔业务，确认记的是同一种交接，再决定是否需要请现场同事核查。',
    followUps:[{question:'怎样排除登记时间带来的偏差？',answer:'我会先把两份交接记录对到同一时间段，再核对差异是否保留，这样能区分交接延迟和真正漏记。'},
      {question:'哪种情况值得回查原始交接单？',answer:'如果同一批货的登记口径已经一致，数量仍然对不上，我会查交接单，确认问题发生在哪个环节。'}],
    missing:['这次复核最后确认了哪些差异？']}
}
test('targeted STAR selects only a single action inside a point and keeps all neighboring topics out of the writer', async t => {
  const quote='核对库存记录与门店登记，发现两端使用不同口径。'
  const resume='苔原零售｜库存实习生\n• '+quote+'另外协助制作店庆海报。\n• 联络志愿者参加周末清洁。'
  let writes=0
  const post=client(t,(data,attempt,instructions)=>{
    if (data.points) {
      assert.match(instructions,/UP TO THREE/)
      assert.deepEqual(data.capabilities,['数据分析','沟通协作'])
      return {matches:[{point:1,focusQuote:quote,skill:attempt?'数据分析':'抗压能力'}]}
    }
    writes++
    assert.deepEqual(data,{targetRole:role.role,pastRole:'库存实习生',jd:role.jd,competency:'数据分析',organization:'苔原零售',point:quote,sourceFacts:[{id:1,quote:quote.slice(0,-1)}]})
    assert.doesNotMatch(JSON.stringify(data),/海报|志愿者/)
    return writeCard('库存记录')
  })
  const result=await post('extract',{...role,format:'star',text:resume,competencies:['数据分析','供应商协作']},'zh')
  assert.equal(result.status,200)
  assert.equal(writes,1)
  const [saved]=result.output.experiences
  assert.equal(saved.quote,quote)
  assert.equal(saved.title,'苔原零售 · 库存记录')
  assert.deepEqual(saved.tags,['数据分析'])
  assert.equal(saved.followUps.length,2)
  assert.ok(saved.detail.includes('我会先核对'))
  assert.ok(!saved.detail.includes(saved.missing[0]))
})

test('behavioral set orders all eight distinct questions, localizes prompts and rejects metrics invented for an episode', async t => {
  const post = client(t, (data, n, instructions) => {
    assert.equal(data.questions.length,1)
    const lang = instructions.includes('in Simplified Chinese') ? 'zh' : 'en'
    assert.equal(data.experiences[0].id,story.id)
    return { answers:data.questions.toReversed().map(({id},k) => ({ id, experienceId:story.id,
      script:(!n && !k) ? 'I saved 250 dollars.' : inventoryAnswer(lang === 'zh' ? '我做这个项目时需要确定收到的是哪一批货，关键的判断来自签收的记录。对于这个问题，我会从'+id+'谈起。' : 'I compared the counts with the supplier, focusing on '+id+'.',lang) })) }
  })
  const response = await post('behavioral', { ...role, experiences:[story] })
  assert.equal(response.status,200)
  assert.deepEqual(response.output.answers.map(row=>row.id),['goal','leadership','analysis','influence','teamwork','innovation','priorities','learning'])
  assert.equal(response.output.answers[0].experienceId,story.id)
  assert.match(response.output.answers[0].question,/challenging goal/)
  assert.ok(response.output.answers.every(row=>!row.script.includes('250')))

  const zh = await post('behavioral', { ...role, experiences:[story] },'zh')
  assert.match(zh.output.answers[0].question,/目标/)
})

test('a concise behavioral account uses its canonical source and keeps its three spoken actions',async t=>{
  const quote='核对入库记录和签收单，将同一批货中未能配对的单据交给值班同事复核。'
  const script=[
    '我需要找出尚未完成交接的入库记录。两边的登记时间不总是一致，如果只看一份表格，就很容易误判。',
    '第一步，我先核对签收单对应的货物批次，确保手上比较的是同一次交接。',
    '第二步，我把每张单据配到这一批的入库记录，判断有没有一边已经登记而另一边还没有对应项。',
    '第三步，我把暂时配不上的单据交给值班同事复核，让接手的人知道从哪些记录查起。',
    '这次核对让我记住，看到差异时应该先确认比较对象，再决定哪一笔值得追查。',
  ].join('\n\n')
  const post=client(t,()=>({answers:[{id:'analysis',experienceId:'receipt',script}]}))
  const result=await post('behavioral',{role:'仓储运营',questionIds:['analysis'],experiences:[{id:'receipt',quote}]},'zh')
  assert.equal(result.status,200)
  assert.equal(result.output.answers[0].experienceId,'receipt')
  assert.equal(result.output.answers[0].script,script)
})

test('two structured behavioral responses become editable scripts, with each action numbered once', async t => {
  const work = [{id:'receipts',quote:'核对两端登记的交接批次。'}, {id:'returns',quote:'复核退回货物的原始凭据。'}]
  function material(experienceId,opening){
    return {experienceId,opening,actions:inventoryActions.split('\n\n'),
      result:'我可以把已经对上的凭证和仍需查找原单的条目分别交给同事。下次遇到这种跨环节的差异，我会先对齐交接对象和时间，才决定是请库房复点，还是先等另一端补登。'}
  }
  const post=client(t,()=>({answers:[{id:'analysis',...material('receipts','我接手的时候，库房收到的记录和发出时登记的批次对不上。我需要判断手里的两张单到底是不是在记录同一次交接。'),
    alternatives:[material('returns','退回的货在两边登记的时间不同，我要判断该让同事继续追原单，还是已经可以把这笔差异解释清楚。')]}]}))
  const response=await post('behavioral',{role:'库存运营',questionIds:['analysis'],experiences:work},'zh')
  assert.equal(response.status,200)
  const [row]=response.output.answers
  assert.deepEqual([row.experienceId,row.alternatives[0].experienceId],['receipts','returns'])
  for (const version of [row,...row.alternatives]) {
    assert.equal(version.script.split('第一步').length,2)
    assert.equal(version.script.split('\n\n').length,5)
  }
})

test('a thin answer or a metric invented in a probe is repaired against the isolated point', async t => {
  const source='核对批次到货记录。'
  let writerAttempt=0
  const post=client(t,(data)=>{
    if (data.points) return {matches:[{point:1,focusQuote:source,skill:'数据分析'}]}
    assert.equal(data.point,source)
    const card=writeCard('到货记录')
    if (!writerAttempt++) {
      card.action='我比较了到货记录。'
      card.followUps[0].answer='核查的记录节约了99%的成本。'
    }
    return card
  })
  const result=await post('extract',{...role,format:'star',text:source,competencies:['数据分析']},'zh')
  assert.equal(result.status,200)
  assert.equal(writerAttempt,2)
  assert.ok(result.output.experiences[0].detail.includes('避免调整正常的记录'))
  assert.ok(!JSON.stringify(result.output).includes('99%'))
})

test('eight behavioral answers treat source excerpts as evidence and never inherit a synthetic metric added to a practice narrative', async t => {
  const saved = { ...story, detail: story.detail + ' The team saved 95% in review time.' }
  const post = client(t, (data, attempt, prompt) => {
    assert.match(prompt, /quoted résumé passage is the factual source/)
    return { answers: data.questions.map(({ id }, index) => ({ id, experienceId: saved.id,
      script: !attempt && !index ? 'My comparison saved 95% in review time.'
        : inventoryAnswer('I compared inventory records with the supplier, focusing on ' + id + '.') })) }
  })
  const result = await post('behavioral', { ...role, experiences: [saved] })
  assert.equal(result.status, 200)
  assert.ok(result.output.answers.every(answer => !answer.script.includes('95%')))
})

test('portrait links general abilities to separate JD and résumé excerpts, omits unsupported claims and list numbers', async t => {
  const jd = '1、核查门店进销存并比较缺货情况。\n（二）与区域供应商协调分批到货。\n3. 面对旺季变化调整工作安排。'
  const resumeText = '澄溪零售｜库存实习\n对比两个门店的实际收货记录，发现少登记的商品。\n技能：沟通协作、抗压能力。'
  const post = client(t, data => {
    assert.deepEqual(data.passages.map(line => line[1]), ['核查门店进销存并比较缺货情况。','与区域供应商协调分批到货。','面对旺季变化调整工作安排。'])
    assert.deepEqual(data.resumePassages,[[1,resumeText.split('\n')[1],'work','澄溪零售']])
    return { competencies:[
      {name:'库存数据分析',line:1,workLine:'1'}, {name:'供应商协调',line:2,workLine:3},
      {name:'抗压能力',line:3,resumeLine:0},
    ] }
  })
  const response = await post('portrait', {role:'库存分析师',jd,resumeText},'zh')
  assert.equal(response.status,200)
  assert.deepEqual(response.output.competencies,[
    {name:'数据分析',quote:'核查门店进销存并比较缺货情况。',resumeQuote:resumeText.split('\n')[1],resumeStart:resumeText.indexOf('对比'),resumeEnd:resumeText.indexOf('。')+1,resumeOrganization:'澄溪零售'},
    {name:'沟通协作',quote:'与区域供应商协调分批到货。'},
    {name:'抗压能力',quote:'面对旺季变化调整工作安排。'},
  ])
})

test('three equally relevant internship projects precede campus material and short titles name only the evidenced employer', async t => {
  const labels = ['校园社团｜场地规划','清林零售｜排班分析实习','海明物流｜路线分析实习','山城商贸｜选品分析实习']
  const resume = labels.map((title,i) => title + '\n对比' + ['场馆','班组','路线','商品'][i] + '的使用记录，整理差异原因。').join('\n')
  const post=client(t,data=>{
    if (data.points) return {matches:data.points.map(p=>({point:p.id,focusQuote:p.text,skill:'数据分析'}))}
    return writeCard(data.point.slice(2,4)+'记录')
  })
  const result=await post('extract',{format:'star',role:'区域运营',company:'目标雇主',jd:'分析经营数据。',competencies:['数据分析'],text:resume},'zh')
  assert.equal(result.status,200)
  assert.deepEqual(result.output.experiences.map(row=>row.title),['清林零售 · 班组记录','海明物流 · 路线记录','山城商贸 · 商品记录'])
  assert.ok(result.output.experiences.every(row=>row.tags.includes('数据分析') && row.quote.startsWith('对比')))
})

test('a fourth ranked professional project replaces an exhausted draft and the fifth is not requested',async t=>{
  const fields=['箱号','封条','票据','签收','发运']
  const bullets=fields.map(field=>'核对'+field+'交接记录，整理需复查的清单。')
  const text=['实习经历','谷禾物流｜业务实习生',...bullets.map(line=>'• '+line)].join('\n')
  const attempts=[]
  const post=client(t,data=>{
    if (data.points) return {matches:data.points.map(point=>({point:point.id,focusQuote:point.text,skill:'数据分析'}))}
    attempts.push(data.point)
    const card=writeCard(data.point.slice(2,4)+'交接记录')
    return data.point===bullets[1] ? {...card,result:'我安排专人闭环负责仓库交接。'} : card
  })
  const result=await post('extract',{text,role:'仓库运营',jd:'核对仓库交接数据。',competencies:['数据分析'],format:'star'},'zh')
  assert.equal(result.status,200)
  assert.deepEqual(attempts,[bullets[0],bullets[1],bullets[1],bullets[2],bullets[3]])
  assert.deepEqual(result.output.experiences.map(row=>row.quote),[bullets[0],bullets[2],bullets[3]])
  assert.equal(result.output.omitted,undefined)
})

test('a two-question behavioral batch requires distinct projects and validates each second script against its own source', async t => {
  const warehouse = {...story, quote:'I compared 27 inventory records.'}
  const shipping = {id:'shipping',title:'Dispatch handover',kind:'internship',detail:'I reviewed delivery notes with drivers.',quote:'I reviewed 14 dispatch notes with the drivers.'}
  const post = client(t,(data,n) => {
    assert.deepEqual(data.questions.map(q=>q.id),[n<2?'analysis':'influence'])
    assert.ok(data.questions.every(q=>q.focus))
    return {answers:data.questions.map(q=>({id:q.id,experienceId:'restock',script:inventoryAnswer('I compared 27 inventory records to check the basis for '+q.id+'.'),
      alternatives:[{experienceId:n?'shipping':'restock',script:inventoryAnswer('I reviewed '+(n?14:27)+' dispatch notes with the drivers. The choice in '+q.id+' depended on what was confirmed.')}]}))}
  })
  const response = await post('behavioral',{...role,questionIds:['analysis','influence'],experiences:[warehouse,shipping]})
  assert.equal(response.status,200)
  assert.equal(response.output.answers.length,2)
  assert.ok(response.output.answers.every(row=>row.experienceId==='restock' && row.alternatives[0].experienceId==='shipping' && row.alternatives[0].script.includes('14')))
})

test('an eight-question request with two sources retries only the affected provider batch and returns all sixteen scripts in canonical order', async t => {
  const second = {id:'inbound',kind:'internship',title:'Receiving',quote:'I compared the intake book with the signed receipt.'}
  const history = []
  const post = client(t, data => {
    const ids = data.questions.map(q => q.id)
    history.push(ids)
    assert.equal(ids.length,1)
    return {answers: ids.toReversed().map(id => ({
      id,experienceId:story.id,script:inventoryAnswer('I would explain '+id+' through the supplier recount.'),
      alternatives:[{experienceId:second.id,script:history.length===2 ? 'I checked the receipt.' : inventoryAnswer('I would explain '+id+' through the comparison of incoming receipts.')}],
    }))}
  })
  const result = await post('behavioral',{...role,experiences:[story,second]})
  assert.equal(result.status,200)
  assert.deepEqual(history.flat(),['goal','leadership','leadership','analysis','influence','teamwork','innovation','priorities','learning'])
  assert.deepEqual(result.output.answers.map(q=>q.id),['goal','leadership','analysis','influence','teamwork','innovation','priorities','learning'])
  assert.ok(result.output.answers.every(q=>q.alternatives.length===1 && q.alternatives[0].experienceId===second.id))
})

test('duplicate sources count as one behavioral material, and undocumented numbers in second material fail verification', async t => {
  const post=client(t,data=>({answers:data.questions.map(q=>({
    id:q.id,experienceId:story.id,script:inventoryAnswer('I compared the records with the supplier to clarify the decision for '+q.id+'.'),
    alternatives:data.experiences.length===1 ? [] : [{experienceId:'other',script:'I worked with 99 people to settle the disputed entries.'}],
  }))}))
  const one=await post('behavioral',{...role,experiences:[story,{...story,id:'duplicated-id'}],questionIds:['teamwork']})
  assert.equal(one.status,200)
  assert.deepEqual(one.output.answers[0].alternatives,[])
  const other={...story,id:'other',quote:'I verified disputed entries with store managers.'}
  const invalid=await post('behavioral',{...role,experiences:[story,other],questionIds:['teamwork']})
  assert.equal(invalid.status,502)
})

test('the complete résumé material catalog keeps two projects at one employer distinct and adds an unrelated campus project to the behavioral pool', async t => {
  const text = [
    '榆青零售｜分析实习生','项目一 库存校验','核对到货单，整理遗漏的日期。','逐日复核异常库存。',
    '项目二 交接规则','设计简化表单，和店员核实现场字段。','松庭学院｜书市活动负责人','项目三 书市签到','协调志愿者分批核对到场名单。',
  ].join('\n')
  const candidates=[{point:1,title:'库存校验'},{point:3,title:'交接规则'},{point:4,title:'书市签到'}]
  const post = client(t,(input,n)=>{
    if (input.points) return {sources:n ? candidates : [...candidates,candidates[0]]}
    assert.equal(input.experiences.length,3)
    const campus=input.experiences.find(row=>row.kind==='project')
    const office=input.experiences.find(row=>row.kind==='internship')
    assert.match(campus.title,/^松庭学院/)
    return {answers:[{id:'leadership',experienceId:office.id,script:inventoryAnswer('我带着店员一起核对数据，先确定我们都能看懂的记录。门店登记涉及不同班次，我们要找出哪一笔交接还要复核。','zh'),alternatives:[{experienceId:campus.id,script:inventoryAnswer('我和志愿者一起按批次核对交接名单，我负责让接手的同事知道哪一笔记录要找谁核实，哪些已经可以确认。','zh')}]}]}
  })
  const catalog=await post('behavioral-sources',{text},'zh')
  assert.equal(catalog.status,200)
  assert.deepEqual(catalog.output.sources.map(row=>row.title),['榆青零售 · 库存校验','榆青零售 · 交接规则','松庭学院 · 书市签到'])
  assert.ok(catalog.output.sources.every(row=>text.includes(row.quote)))
  const answers=await post('behavioral',{role:'区域运营',jd:'分析商品库存。',experiences:catalog.output.sources,questionIds:['leadership']},'zh')
  assert.equal(answers.status,200)
  assert.equal(answers.output.answers[0].alternatives[0].experienceId,catalog.output.sources[2].id)
})

test('materials cannot combine multiple project and organization sections into one answer citation', async t => {
  const text='榆青零售｜数据实习生\n项目一 记录整理\n整理交接记录。\n桐安商贸｜运营实习生\n项目二 供货分析\n对比两批到货时间。'
  const post=client(t,()=>({sources:[{kind:'internship',title:'交接与供货',start:1,end:6,organization:'榆青零售',organizationLine:1}]}))
  assert.equal((await post('behavioral-sources',{text},'zh')).status,502)
})

test('transferable families retain specific planning, market and management responsibilities',async()=>{
  const {generalCompetency,stripDutyMarker}=await import('../src/competencies.mjs')
  const names=['运营活动策划与效果评估','市场与商品分析','经营分析与运营迭代','经营数据分析'].map(v=>generalCompetency(v))
  assert.deepEqual(names,['活动策划','市场分析','经营管理','数据分析'])
  assert.equal(generalCompetency('活动策划','en'),'Campaign planning')
  assert.equal(stripDutyMarker('（二）协调门店交接。'),'协调门店交接。')
  assert.equal(stripDutyMarker('3.5% 为试点目标。'),'3.5% 为试点目标。')
  const {dutyPassages}=await import('../src/competencies.mjs')
  const numbered='2、负责商品活动策划及效果评估分析;3、收集市场和热销商品数据4、制定未来运营策略。'
  const parts=dutyPassages(numbered)
  assert.deepEqual(parts,['负责商品活动策划及效果评估分析;','收集市场和热销商品数据','制定未来运营策略。'])
  assert.equal(stripDutyMarker(numbered),parts.join('\n'))
  assert.ok(parts.every(part=>numbered.includes(part)))
  assert.equal(stripDutyMarker('分析 2026 年与 2025 年数据，目标 12.5%。'),'分析 2026 年与 2025 年数据，目标 12.5%。')
})

test('English portrait citations distinguish three duties on one line', async t => {
  const duties = [
    'Reconcile accession identifiers against object registers before catalogue publication.',
    'Document uncertain matches for curator review.',
    'Coordinate image files and catalogue metadata for the collections team.',
  ]
  const jd = duties.join(' ')
  const names = ['Data analysis','Problem solving','Communication and collaboration']
  const post = client(t, data => {
    assert.deepEqual(data.passages, duties.map((quote,i) => [i+1,quote]))
    return {competencies:names.map((name,i) => ({name,line:i+1}))}
  })
  const result = await post('portrait',{role:'Collections assistant',jd})
  assert.equal(result.status,200)
  assert.deepEqual(result.output.competencies.map(row => row.quote),duties)
  assert.ok(result.output.competencies.every(row => jd.includes(row.quote)))
})

test('English and bilingual duties preserve abbreviations, decimals and numeric list markers', async()=>{
  const {dutyPassages} = await import('../src/competencies.mjs')
  const jd = '1. Reconcile U.S. and U.K. identifiers with Dr. A. Chen at 99.5% accuracy. ' +
    '2. Document exceptions, e.g. QR codes and ref. numbers. 3. Coordinate image files.核实登记表。'
  assert.deepEqual(dutyPassages(jd),[
    'Reconcile U.S. and U.K. identifiers with Dr. A. Chen at 99.5% accuracy.',
    'Document exceptions, e.g. QR codes and ref. numbers.', 'Coordinate image files.', '核实登记表。',
  ])
})

test('each capability prefers matching workplace actions, with campus or no evidence for other abilities', async t=>{
  const rows=['实习经历','垂柳工坊  运营实习生','• 对比门店库存数据，核对异常出库量。','校园活动','松庭学院｜学生会负责人','• 分析活动预算数据。','• 策划迎新活动，和志愿者确认人员排期。']
  const jd='对比门店库存数据。\n制定迎新活动方案。\n培养团队成员。'
  const post=client(t,data=>{
    assert.deepEqual(data.resumePassages.map(r=>r[2]),['work','campus','campus'])
    return {competencies:[{name:'数据分析',line:1,workLine:0,otherLine:2},{name:'活动策划',line:2,workLine:0,otherLine:3},{name:'领导力',line:3,workLine:0,otherLine:0}]}
  })
  const result=await post('portrait',{role:'区域运营',jd,resumeText:rows.join('\n')},'zh')
  assert.equal(result.status,200)
  assert.deepEqual(result.output.competencies.map(r=>r.resumeOrganization),['垂柳工坊','松庭学院',undefined])
  assert.deepEqual(result.output.competencies.map(r=>r.resumeQuote),[rows[2].slice(2),rows[6].slice(2),undefined])
})

test('PDF heading columns, wrapped lines, explicit bullets and new sections bind to the original offsets',()=>{
  const glyph=(str,x,y,width,hasEOL=false)=>({str,transform:[12,0,0,12,x,y],width,hasEOL})
  const page=pdfPageText([glyph('松庭工坊',0,685,48),glyph('运营实习生',110,685,60,true),glyph('• 对比门店数据，',0,665,90,true),glyph('核对异常库存。',0,646,90,true),glyph('• 访谈客户并整理反馈。',0,626,100,true)])
  const text=page+'Mar 2023 – Apr 2023\nAnalyst Intern at Juniper Ledger\n• I reconciled dispatch totals from\nthe local receiving desk.\nCampus activities\n• Planned an orientation event and coordinated volunteers.'
  const points=resumePoints(text)
  assert.deepEqual(points.map(p=>[p.organization,p.setting]),[['松庭工坊','work'],['松庭工坊','work'],['Juniper Ledger','work'],['','campus']])
  assert.ok(points[0].text.includes('，\n核对'))
  assert.ok(points[2].text.includes('from\nthe'))
  assert.ok(points.every(p=>text.slice(p.start,p.end)===p.text))
})

test('narrowed selections never expose unchosen text and forged offsets never reach a model',async t=>{
  const text='芦湾商贸｜经营实习生\n• 核查样本记录。\n• 制作上架横幅。'
  const [first]=resumePoints(text),selectedPoints=[{start:first.start,end:first.end}]
  let calls=0
  const post=client(t,data=>{
    calls++
    assert.doesNotMatch(JSON.stringify(data),/横幅/)
    if(data.points) return {matches:data.points.map(p=>({point:p.id,focusQuote:p.text,skill:'数据分析'}))}
    return writeCard()
  })
  const input={format:'star',role:'库存分析',jd:'核查交接数据。',competencies:['数据分析'],text,selectedPoints}
  assert.equal((await post('extract',input,'zh')).status,200)
  assert.equal(calls,2)
  assert.equal((await post('extract',{...input,selectedPoints:[{start:first.start+1,end:first.end}]},'zh')).status,400)
  assert.equal(calls,2)
})

test('spaced date dashes and bare business role labels stay in employer headings across consecutive internships',()=>{
  const resume=['实习经历','春岚织造 | 生产运营 2023.04 - 至今','• 班组记录：核对每次设备交接的签收表。',
    'Riverlane | 仓储运营 2022.02 - 2022.07','• 原料入库：记录布料的收货批次。',
    '柞木工坊 产品运营 2021.03 - 2021.08','• 样品管理：协助技师复核材料封样。','• 流程改进：修订封样借用记录模板。',
    '行舟商贸渠道运营2020.09-2020.12','• 整理经销点的备件清单。'].join('\n')
  const points=resumePoints(resume)
  assert.deepEqual(points.map(p=>p.organization),['春岚织造','Riverlane','柞木工坊','柞木工坊','行舟商贸'])
  assert.ok(points.every(p=>p.setting==='work' && !/[0-9]{4}\.[0-9]{2}/u.test(p.text) && !p.text.includes('|')))
})

test('an already-covered skill cannot add a campus story to a spare slot, but explicit campus-only selection still works',async t=>{
  const text=['实习经历','莳木作坊 | 库存运营','• 分析周转数据。','• 排查退货原因。','松庭学院｜学生会负责人','• 对比活动签到数据。'].join('\n')
  const points=resumePoints(text)
  assert.deepEqual(points.map(p=>p.setting),['work','work','campus'])
  const post=client(t,data=>data.points ? {matches:data.points.toReversed().map(p=>({
    point:p.id,focusQuote:p.text,skill:p.text.includes('退货')?'问题解决':'数据分析'
  }))} : writeCard(data.point.replace('。','')))
  const input={text,format:'star',role:'库存运营',jd:'分析经营数据，解决退货问题。',competencies:['数据分析','问题解决']}
  const result=await post('extract',input,'zh')
  assert.equal(result.status,200)
  assert.deepEqual(result.output.experiences.map(row=>row.kind),['internship','internship'])
  const {start,end}=points[2]
  const narrowed=await post('extract',{...input,selectedPoints:[{start,end}]},'zh')
  assert.equal(narrowed.status,200)
  assert.equal(narrowed.output.experiences[0].quote,points[2].text)
  assert.equal(narrowed.output.experiences[0].kind,'project')
})

test('selection reuses verified work evidence when the ranker overlooks the portrait match',async t=>{
  const text='云槐商贸 | 库存实习生\n• 核对到货批次并比较仓库记录。\n校园经历\n• 分析支出数据。'
  const points=resumePoints(text)
  const input={format:'star',role:'库存运营',jd:'比较各批次库存数据。',competencies:['数据分析'],text,
    competencyEvidence:[{skill:'数据分析',organization:'云槐商贸',quote:points[0].text}]}
  const post=client(t,data=>{
    if(!data.points) return writeCard(data.point.replace('。',''))
    const campus=data.points.find(p=>p.setting==='campus')
    return {matches:[{point:campus.id,skill:'数据分析',focusQuote:campus.text}]}
  })
  const result=await post('extract',input,'zh')
  assert.equal(result.status,200)
  assert.deepEqual(result.output.experiences.map(row=>row.quote),[points[0].text])
  const {start,end}=points[1]
  const campus=await post('extract',{...input,selectedPoints:[{start,end}]},'zh')
  assert.deepEqual(campus.output.experiences.map(row=>row.quote),[points[1].text])
})

test('an explicit PDF bullet keeps an action split by a line wrap and ends before the next numbered point',()=>{
  const text='春苑工坊 | 活动运营\n① 我整理每家门店的预约记录\n建立每周汇总表。\n最终整理出重复预约清单。② 策划门店开业活动。'
  const points=resumePoints(text)
  assert.equal(points.length,2)
  assert.match(points[0].text,/预约记录\n建立每周汇总表。\n最终整理出重复预约清单。/u)
  assert.equal(points[1].text,'策划门店开业活动。')
})

test('market research and inventory analysis each cite their exact action inside one internship bullet even when the model repeats its first choice', async t=>{
  const insight='市场调研：收集同类文具品牌的定价和规格，整理竞品资料供采购团队选品参考；'
  const diagnosis='库存复核：对比纸张到货记录和每批领用数据，找出包装规格不同引起的登记差异，汇总给仓库。'
  const source='实习经历\n青枝文具 | 行业运营实习生\n• '+insight+diagnosis+'\n校园经历\n• 调研市场趋势，分析活动预算数据。'
  const jd='调研市场趋势与竞品规格，支持采购。\n分析库存数据，核对收货记录。'
  let repeatedRef=1
  const post=client(t,data=>{
    assert.deepEqual(data.resumePassages.slice(0,2).map(row=>row[1]),[insight,diagnosis])
    return {competencies:[{name:'Market analysis',line:1,workLine:repeatedRef,otherLine:3},{name:'Data analysis',line:2,workLine:repeatedRef,otherLine:3}]}
  })
  for(const language of ['zh','en']){
    repeatedRef=language==='zh'?1:2
    const response=await post('portrait',{role:'运营',jd,resumeText:source},language)
    assert.equal(response.status,200)
    assert.deepEqual(response.output.competencies.map(row=>row.resumeQuote),[insight,diagnosis])
    for(const row of response.output.competencies){
      assert.equal(source.slice(row.resumeStart,row.resumeEnd),row.resumeQuote)
      assert.equal(row.resumeOrganization,'青枝文具')
    }
  }
})

test('two verified professional alternatives are allocated before repeating proof; a genuinely shared sole action can remain',async t=>{
  const shared='I documented intake decisions; the turnover was 2.7%.'
  const alternative='I wrote a supplier handout.'
  const source='Willow Trading | Operations Intern\n• '+shared+'\n• '+alternative+'\nCampus activities\n• I wrote a poster for the fair.'
  const post=client(t,data=>{
    assert.equal(data.resumePassages[0][1],shared)
    return {competencies:[
      {name:'Execution',line:1,workLine:1,workAlternatives:[2],otherLine:3},
      {name:'Learning agility',line:2,workLine:1,otherLine:3},
      {name:'Leadership',line:3,workLine:1,otherLine:3},
    ]}
  })
  const result=await post('portrait',{role:'Operations',jd:'Deliver the launch.\nLearn industry terminology.\nLead the team.',resumeText:source})
  assert.equal(result.status,200)
  assert.deepEqual(result.output.competencies.map(row=>row.resumeQuote),[alternative,shared,shared])
})

test('the story writer receives only the verified action even when ranking skips or proposes the entire compound bullet',async t=>{
  const quote='我核对库存记录并排查交接差异。'
  const source='实习经历\n风原商贸 | 运营实习生\n• 制作店庆海报；'+quote+'\n校园活动\n• 分析社团支出数据。'
  const start=source.indexOf(quote)
  let rankWhole=false
  const post=client(t,data=>{
    if(data.points){
      assert.deepEqual(data.points[0].matchedSkills,['数据分析'])
      return {matches:rankWhole?[{point:1,focusQuote:data.points[0].text,skill:'数据分析'}]:[]}
    }
    assert.equal(data.point,quote)
    assert.doesNotMatch(JSON.stringify(data),/海报/)
    return writeCard()
  })
  for (rankWhole of [false,true]) {
    const result=await post('extract',{format:'star',role:'经营分析',jd:'核查库存数据',competencies:['数据分析'],text:source,
      competencyEvidence:[{skill:'数据分析',quote,organization:'风原商贸',start,end:start+quote.length}]},'zh')
    assert.equal(result.status,200)
    assert.equal(result.output.experiences[0].sourceStart,start)
  }
})

test('an explicitly narrowed résumé supplies only its selected points to the portrait model',async t=>{
  const text='实习经历\n松竹物流｜仓库运营实习生\n• 核对包装交接记录，整理差异清单。\n• 整理门店访谈，记录客户关心的使用问题。'
  const [omitted,kept]=resumePoints(text)
  const post=client(t,data=>{
    assert.equal(data.resumePassages.length,1)
    assert.equal(data.resumePassages[0][1],kept.text)
    assert.ok(!JSON.stringify(data).includes(omitted.text))
    return {competencies:[{name:'用户洞察',line:1,workLine:1,otherLine:0,workAlternatives:[],otherAlternatives:[]}]}
  })
  const result=await post('portrait',{role:'市场运营',jd:'开展客户访谈，分析用户反馈。',resumeText:text,selectedPoints:[{start:kept.start,end:kept.end}]},'zh')
  assert.equal(result.status,200)
  assert.equal(result.output.competencies[0].resumeQuote,kept.text)
})

test('a behavioral repair failure leaves successful earlier and later questions in order and reports the missing count',async t=>{
  const attempted = []
  const post=client(t,data=>{
    const [prompt]=data.questions
    attempted.push(prompt.id)
    return {answers:[{id:prompt.id,experienceId:story.id,
      script:prompt.id==='analysis'?'This project saved 99%.':inventoryAnswer('I compared the receiving notes with inventory records to verify '+prompt.id+'.')}]}
  })
  const result=await post('behavioral',{...role,experiences:[story],questionIds:['leadership','analysis','learning']})
  assert.equal(result.status,200)
  assert.deepEqual(attempted,['leadership','analysis','analysis','learning'])
  assert.deepEqual(result.output.answers.map(row=>row.id),['leadership','learning'])
  assert.equal(result.output.omitted,1)
})

test('a larger saved portfolio can supply a source outside the first 24 for a behavioral question',async t=>{
  const experiences = Array.from({length:30},(_,i)=>({...story,id:'case-'+i,quote:'I compared inventory records for warehouse '+i+'.',detail:'Long draft with unsupported claims.'}))
  const post = client(t,data=>{
    assert.equal(data.experiences.length,30)
    assert.equal(data.experiences.at(-1).quote,experiences.at(-1).quote)
    return {answers:[{id:'analysis',experienceId:'case-29',script:inventoryAnswer('I compared records at warehouse 29 for the receiving team.'),
      alternatives:[{experienceId:'case-2',script:inventoryAnswer('I checked the receipt for the delivery at warehouse 2.')}]}]}
  })
  const result = await post('behavioral',{...role,experiences,questionIds:['analysis']})
  assert.equal(result.status,200)
  assert.equal(result.output.answers[0].experienceId,'case-29')
})

test('independent professional engineering projects can supply stronger actions than one broad internship bullet, while class or club work remains separate',async t=>{
  const brief='作为项目负责人，带领团队研究节能方案，并向工厂与设备供应商汇报结果。'
  const forecast='搭建预测流程，完成历史数据预处理、滑动窗口样本构建和模型训练验证。'
  const radar='搭建软硬件实验台，开展性能评估并验证抗干扰设计。'
  const integration='推进平台数据读取、远程 API 联动及前端功能集成。'
  const poster='策划面向全校的活动，编写招新海报。'
  const source=['实习经历','城西技术中心 | 科研助理','• '+brief,'项目经历','海岸工业平台时序预测应用开发 | 项目负责人',
    '• '+forecast,'• '+integration,'无线检测技术研究 | 项目成员','• '+radar,
    '控制系统课程设计 | 项目负责人','• 分析样例数据，完成训练集测试。','校园活动','学生社团 | 项目负责人','• '+poster].join('\n')
  const jd=['对工业时序数据进行清洗和模型验证。','结合实际工艺定位性能问题。','向工厂及供应商沟通和汇报进展。','推进平台联动和组件集成。'].join('\n')
  const post=client(t,data=>{
    const byText=new Map(data.resumePassages.map(row=>[row[1],row]))
    assert.deepEqual([forecast,radar,integration].map(txt=>byText.get(txt)[2]),Array(3).fill('professional-project'))
    assert.equal(byText.get(poster)[2],'campus')
    assert.equal(byText.get('分析样例数据，完成训练集测试。')[2],'other')
    // This is the observed failure: every role requirement was attached to the same managerial bullet.
    return {competencies:['数据分析','问题解决','沟通协作','执行推进'].map((name,i)=>({name,line:i+1,workLine:1,otherLine:0}))}
  })
  const response=await post('portrait',{role:'工业数据工程师',jd,resumeText:source},'zh')
  assert.equal(response.status,200)
  assert.deepEqual(response.output.competencies.map(r=>r.resumeQuote),[forecast,radar,brief,integration])
  for(const row of response.output.competencies) assert.equal(source.slice(row.resumeStart,row.resumeEnd),row.resumeQuote)
})
