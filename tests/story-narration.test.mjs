import assert from 'node:assert/strict'
import test from 'node:test'
import { pointStories } from '../server/point-stories.mjs'
import { renderNarration, sourceFactList } from '../server/story-narration.mjs'
import { resumePoints } from '../src/resume-points.mjs'

const bullet='参与样衣送检，针对缺少到件记录的样衣向仓库定向核对，推动样衣记录覆盖率超过90%。'
const source='实习经历\n青原制衣｜运营实习生\n• '+bullet
const [selected]=resumePoints(source)
const input={text:source,role:'运营分析',jd:'核对交接记录，跟进未覆盖的物品。',rewriteSelectedPoint:true,selectedPoints:[{start:selected.start,end:selected.end}]}
const writer=pointStories(input,'zh').batches[0]
const fact=id=>({id,translation:''})
const narrative={
  title:'送检样衣核对',question:'你怎么判断哪些样衣需要找仓库复核？',skill:'数据分析',missing:[],
  situation:{fact:fact(2),decision:'明明送了一批样衣，哪一件是真的没到，哪一件只是名字没对上'},
  action:{
    diagnosis:{operation:'把送检清单和仓库到件记录按同一批次并排，逐件核对样衣编码和收件时间，先排除只有款名相似的记录',signal:'同一个款名下可能有不同尺码，如果只认款名，就容易把一件已经签收的样衣当成另一件'},
    intervention:{condition:'两边样衣编码一致，只差登记时间',onMatch:'把签收日期和送检批次放在同一行，请仓库核对这件样衣是不是登在了下一批',otherwise:'把没有对应签收凭据的那件单独标出，附上送检编号，让对方查实物，不把其余样衣再查一遍'},
    verification:{operation:'拿仓库补回的收件回单对照最初那张送检清单，从原来没有对应回单的样衣逐件核查',next:'如果能找到同一件的签收凭据，就更新那行记录；遇到只有口头答复的，仍留在待查清单里'},
  },
  result:{facts:[fact(3)],reuse:'把交接进度落到每件样衣和它的签收凭据，交接单又多又乱时，先核对同一件实物，再比较两边的总数'},
  followUps:[{question:'只看两边的总数会漏掉什么？',operation:'抽一件有送检编号的样衣，检查收件记录里是否有同批次和尺码',reason:'两边的总数相同，也可能是一件重复登记、另一件没有入账'}],
}

test('rehearsal writes a concrete causal story and inserts only document-backed historical work and results',()=>{
  assert.deepEqual(writer.modelInput.sourceFacts.map(f=>f.id),[1,2,3])
  const row=writer.adapt(narrative)
  assert.equal(writer.correction(row),'')
  const card=writer.project(row)
  assert.match(card.detail,/第一步，先把送检清单/u)
  assert.match(card.detail,/第二步，如果两边样衣编码一致，只差登记时间，我就/u)
  assert.match(card.detail,/第三步，再拿仓库补回/u)
  assert.match(card.detail,/这项工作推动样衣记录覆盖率超过90%/u)
  assert.equal((card.detail.match(/90%/gu)??[]).length,1)
  assert.ok((card.detail.match(/我会/gu)??[]).length<3)
  assert.equal(card.quote,bullet)
  assert.ok(!card.detail.includes('翻译') && !card.detail.includes('现有信息'))
})

test('freeform editorial history cannot become a real past outcome by claiming a fact ID',()=>{
  const raw={...narrative,result:{facts:[{id:3,translation:'我另外组建团队优化了流程，编写了全公司的操作手册。'}],reuse:narrative.result.reuse}}
  const row=writer.adapt(raw)
  assert.ok(writer.check(row))
  assert.ok(!row.result.includes('手册') && row.result.includes('90%'))
  assert.ok(!writer.check(writer.adapt({...raw,result:{...raw.result,facts:[fact(42)]}})))
  assert.ok(!writer.check(writer.adapt({...raw,action:{...raw.action,diagnosis:{...raw.action.diagnosis,signal:'我们发现登记延迟是根本问题，随后优化了整个流程'}}})))
  const validOther={...narrative.followUps[0],question:'你为什么还要保留原始送检批次？'}
  const noProbe={...narrative,followUps:[{...validOther,reason:'我最后提高了样衣周转率'}]}
  assert.ok(!writer.check(writer.adapt(noProbe)))
  assert.ok(writer.check(writer.adapt({...narrative,followUps:[...narrative.followUps,...noProbe.followUps]})))
})

test('cross-language facts preserve the measured number and procedure phrases remain in the target language',()=>{
  const facts=sourceFactList('Compared signed receipts, improving coverage to 87%.')
  const english={...narrative,situation:{fact:{id:1,translation:'核对签收回单，覆盖率达到87%'},decision:narrative.situation.decision},
    result:{facts:[{id:1,translation:'核对签收回单，覆盖率达到87%'}],reuse:narrative.result.reuse}}
  assert.ok(renderNarration(english,facts,'zh'))
  assert.equal(renderNarration({...english,result:{...english.result,facts:[{id:1,translation:'覆盖率达到99%'}]}},facts,'zh'),undefined)
})

test('one unsupported optional follow-up does not cost a complete verified project after repair',()=>{
  const bad={question:'要花多久？',operation:'安排200名同事同时核查送检记录',reason:'这种估算还需要看同一批样衣的数量'}
  const row=writer.adapt({...narrative,followUps:[...narrative.followUps,bad]})
  assert.ok(!writer.check(row))
  assert.equal(writer.recoverValid(row).followUps.length,1)
})

test('a supplied closing condition reads once in the final spoken answer',()=>{
  for (const reuse of ['下次遇到交接差异，我会先核对登记时间', '在下一次交接时，我会先核对登记时间']) {
    const draft=writer.adapt({...narrative,result:{...narrative.result,reuse}})
    assert.ok(draft.result.endsWith(reuse+'。'))
    assert.doesNotMatch(draft.result,/我会(?:在)?下(?:一)?次/)
  }
})

test('practice questions address the candidate while preserving interviewer context',()=>{
  const answers=narrative.followUps.map(probe=>({...probe,question:'我看你做过交接核查，怎么排优先级？'}))
  const row=writer.adapt({...narrative,question:'我如何区分漏登和晚到？',followUps:answers})
  assert.equal(row.question,'你如何区分漏登和晚到？')
  assert.equal(row.followUps[0].question,answers[0].question)
})

test('English museum story joins model phrases and full conditions into spoken steps',()=>{
  const evidence='I compared faint accession labels with the object register. When two objects shared a label, I held both records for curator review.'
  const text='Project experience\nMuseum Catalogue Project | Collections Assistant\n• '+evidence
  const [point]=resumePoints(text)
  const target={text,role:'Collections assistant',jd:'Reconcile accession labels before publishing.',
    rewriteSelectedPoint:true,selectedPoints:[{start:point.start,end:point.end}]}
  const englishWriter=pointStories(target,'en').batches[0]
  const fields={
    title:'Accession label reconciliation',question:'Which matches were safe to publish?',missing:[],
    situation:{fact:fact(1),decision:'Which matches were safe to publish'},
    action:{
      diagnosis:{operation:'Compare each readable character with the object register',signal:'A shared label can refer to two different objects'},
      intervention:{condition:'The register points to one shelf ID',onMatch:'Retain that identifier',otherwise:'I would hold both records for review'},
      verification:{operation:'Check the identifier against each shelf ID',next:'If a competing match remains, I would keep both records out of publication'},
    },
    result:{facts:[fact(2)],reuse:'When labels conflict, I would ask the curator to resolve the match'},
    followUps:[{question:'Why preserve the shelf IDs?',operation:'List both shelf IDs beside the accession label',reason:'If the label is shared, the IDs distinguish the records'}],
  }
  const row=englishWriter.adapt(fields)
  assert.match(row.situation,/My first question is which matches were safe to publish\./u)
  assert.equal(row.action,[
    'First, I would compare each readable character with the object register. A shared label can refer to two different objects.',
    'Second, if the register points to one shelf ID, I would retain that identifier. Otherwise I would hold both records for review.',
    'Third, I would check the identifier against each shelf ID. If a competing match remains, I would keep both records out of publication.',
  ].join('\n\n'))
  assert.match(row.followUps[0].answer,/^I would list both shelf IDs/u)
  assert.match(row.result,/When two objects shared a label, I held both records for curator review\./u)
  const namedCondition={...fields.action.intervention,condition:'River Museum confirms the accession label'}
  const named=englishWriter.adapt({...fields,action:{...fields.action,intervention:namedCondition}})
  assert.match(named.action,/Second, if River Museum confirms/u)
})
