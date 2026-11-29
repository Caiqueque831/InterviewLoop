import assert from 'node:assert/strict'
import test from 'node:test'
import { answerSkill, answerSkillVersion } from '../server/answer-skill.mjs'
import { deepDiveIssue, personalRemitIssue, stripDraftNotes, unsupportedOutcomeClaim } from '../server/experience-deep-dive.mjs'
import { pointStories } from '../server/point-stories.mjs'
import { resumePoints } from '../src/resume-points.mjs'
import { inventoryAnswer } from './deep-dive-fixtures.mjs'

const bulb = '我核对包装箱的签收底单，将未配对的交接单交给值班同事复核。'
const biography = '实习经历\n山径物流｜入库运营实习生\n• '+bulb+'\n• 我汇总货架规格并拍照核查摆放位置。'
const selected = resumePoints(biography).map(({start,end})=>({start,end}))
const fakeAnswer = {
  title:'核查交接单',question:'你怎么判断哪一张交接单需要复核？',situation:'我需要把底单对回同一批包装箱，混在一起会让接手的同事误判。',
  action:inventoryAnswer('', 'zh').split('\n\n').filter(Boolean).slice(0,3).join('\n\n'),
  result:'我交给值班同事的清单有18条待核查的交接记录。',
  followUps:[{question:'为什么按交接批次核对？',answer:'批次不同，即使编号相同也可能对应两套包装。'}],missing:[],
}

test('the versioned skill applies decision reconstruction only to relevant interview tasks', () => {
  assert.match(answerSkillVersion,/^\d{4}-\d{2}-\d{2}\.\d+$/u)
  for (const name of ['story','behavioral','cases']) {
    assert.ok(answerSkill(name).includes(answerSkillVersion))
    assert.match(answerSkill(name),/missing middle/u)
  }
  for (const name of ['intro','role','scenario','motivation','questions','review','mock']) {
    assert.ok(answerSkill(name).includes(answerSkillVersion))
    assert.doesNotMatch(answerSkill(name),/résumé records endpoints/u)
  }
  assert.match(answerSkill('cases',{followUp:true}),/narrow project probe/u)
  assert.doesNotMatch(answerSkill('cases',{followUp:true}),/at least three developed/u)
  assert.throws(()=>answerSkill('unknown'),TypeError)
})

test('single-point rewrite binds only candidate-supplied facts to that exact bullet; the evidence span remains unchanged', () => {
  const input={text:biography,role:'仓储运营',jd:'核对仓库记录。',selectedPoints:[selected[0]],rewriteSelectedPoint:true}
  const notes='我确认自己移交了18条待核查的交接记录。'
  const [writer]=pointStories({...input,candidateFacts:notes},'zh').batches
  assert.equal(writer.modelInput.point,bulb)
  assert.equal(writer.modelInput.candidateFacts,notes)
  assert.ok(!JSON.stringify(writer.modelInput).includes('货架'))
  assert.equal(writer.correction(fakeAnswer),'')
  assert.equal(writer.project(fakeAnswer).quote,bulb)
  assert.equal(writer.project(fakeAnswer).sourceStart,selected[0].start)
  assert.ok(!pointStories(input,'zh').batches[0].check(fakeAnswer))
  assert.equal(pointStories({...input,selectedPoints:selected,candidateFacts:notes},'zh'),undefined)
  assert.equal(pointStories({...input,rewriteSelectedPoint:false,candidateFacts:notes},'zh'),undefined)
  assert.equal(pointStories({...input,candidateFacts:'x'.repeat(2401)},'zh'),undefined)
  assert.equal(writer.repairInput(fakeAnswer).action,fakeAnswer.action)
})

test('numbering and padding cannot disguise three paraphrases of the same source, or a caveat about missing evidence', () => {
  const text='汇总票据并整理相关资料，核对包装箱信息，交付盘点清单，帮助同事跟进这批业务的核对。'
  const steps=['第一步，我会根据业务需要，'+text,'第二步，我的任务就是在团队里'+text,'第三步，我针对当前项目持续'+text].join('\n\n')
  const script='我的工作目标是把当前仓库盘点弄清楚。'+steps+'\n\n'+'我把已经处理的情况整理给接手的人，讲清楚为什么做这个项目。'.repeat(7)
  assert.match(deepDiveIssue(script,text,'zh',steps),/restate|repeat|working method|decision fork/iu)
  for (const format of ['full','compact','spoken']) {
    const draft=fakeAnswer.situation+'\n'+fakeAnswer.action+'\n相关资料并未明确描述。'
    assert.match(deepDiveIssue(draft,bulb,'zh',fakeAnswer.action,format),/commentary/iu)
  }
})

test('a role selector returning no matches still honors one expressly selected bullet and preserves no-match for broad pools', () => {
  const base={text:biography,role:'运营',jd:'核查入库数据。',competencies:['数据分析','执行推进']}
  const explicit=pointStories({...base,selectedPoints:[selected[0]]},'zh')
  const [writer]=explicit.writers(explicit.project({matches:[]}))
  assert.equal(writer.modelInput.point,bulb)
  assert.deepEqual(writer.modelInput.capabilities,base.competencies)
  const row=writer.adapt({...fakeAnswer,skill:'Data analysis',result:'我给值班同事移交了待核查的交接记录。'})
  assert.equal(writer.check(row),true)
  assert.deepEqual(writer.project(row).tags,['数据分析'])
  assert.deepEqual(pointStories({...base,selectedPoints:selected},'zh').project({matches:[]}),[])
})

test('a selected compound bullet keeps its first decision and evidenced outcome together, and a saved second-clause story can be rewritten in place', () => {
  const first='处理春季补货，核查门店申报商品和价值覆盖，清单覆盖率超过90%；'
  const second='另行承接季度客服问卷，分组回访并整理满意度报告。'
  const text='实习经历\n橡木仓配｜品类运营实习生\n• '+first+second
  const [{start,end}]=resumePoints(text)
  const base={role:'区域业务培训生',jd:'诊断门店问题。',text,selectedPoints:[{start,end}]}
  for (const flag of [false,true]) {
    const task=pointStories({...base,rewriteSelectedPoint:flag},'zh')
    const [writer]=task.batches
    assert.equal(writer.modelInput.point,first)
    assert.equal(writer.modelInput.pastRole,'品类运营实习生')
    assert.equal(writer.modelInput.targetRole,base.role)
    assert.ok(!JSON.stringify(writer.modelInput).includes('问卷'))
    assert.deepEqual(Object.keys(writer.wireSchema.properties.action.properties),['diagnosis','intervention','verification'])
    const [diagnosis,intervention,verification]=fakeAnswer.action.split(/\n\n/u)
    assert.equal(writer.adapt({...fakeAnswer,action:{diagnosis,intervention,verification}}).action,fakeAnswer.action)
  }
  const pool=pointStories({...base,selectedPoints:undefined},'zh')
  const matched={matches:[{point:1,focusQuote:first+second,contextQuote:second,skill:'数据分析'}]}
  assert.ok(pool.check(matched))
  assert.equal(pool.writers(pool.project(matched))[0].modelInput.point,first)
  assert.ok(!JSON.stringify(pool.writers(pool.project(matched))[0].modelInput).includes('问卷'))
  const [writer]=pointStories({...base,rewriteSelectedPoint:true,rewriteFocus:second},'zh').batches
  assert.equal(writer.modelInput.point,second)
  assert.equal(writer.project(fakeAnswer).sourceStart,text.indexOf(second))
  assert.equal(pointStories({...base,rewriteSelectedPoint:true,rewriteFocus:'来自另外一段的内容'},'zh'),undefined)
})

test('positive outcomes keep their original scope: coverage is not sales lift, advice is not adoption, and the target title is not a former title', () => {
  const first=selected[0]
  const [writer]=pointStories({text:biography,role:'区域业务运营管培生',jd:'分析经营数据。',selectedPoints:[first],rewriteSelectedPoint:true,
    candidateFacts:'我确认清单覆盖率超过90%，并把核查建议交给了值班同事。'},'zh').batches
  for (const [outcome,reason] of [
    ['我们显著提升了整体参与度和成交额。',/unverified business outcome/],
    ['最终推动方案落地，形成了跨部门的闭环管理。',/implementation/],
    ['我在仓库担任区域业务运营管培生时，做了这件事。',/prospective job/],
    ['在项目中我使用了内部CRM系统和Excel追踪结果。',/unverified tool/],
  ]) assert.match(writer.correction({...fakeAnswer,result:outcome}),reason)
  assert.equal(writer.check({...fakeAnswer,result:'这张清单覆盖率超过90%。要确认这些建议是否带动销售，我会用同一批货的交接记录去核对后续的成交情况。'}),true)
})

test('worked examples may propose a method, while staffing, training and confirmed root causes need support', () => {
  const note='参与仓储交接，核对两个仓库的签收底单，提交需要复核的清单。'
  for (const invented of ['对于延迟交接的库区，我安排专人协调。','对不熟悉流程的人，我主导召开培训会。','根据反馈，确认交接规则不一致是主要原因。'])
    assert.ok(personalRemitIssue(invented,note))
  assert.equal(personalRemitIssue('我会先区分录入和实物交接延迟。如果底单已经签字，我会检查登记时间，再把错位的那行交给当班同事。',note),'')
  assert.equal(personalRemitIssue('根据盘点结果，确认交接规则不一致是主要原因。',note+'当时找到的主要原因是两个仓库的交接规则不一致。'),'')
  assert.equal(personalRemitIssue('我组织召开培训会。','我负责组织仓管培训会，并向各仓库讲解规则。'),'')
  assert.ok(unsupportedOutcomeClaim('我帮团队提升了库存登记的准确性，减少了交付延误。',note))
  assert.equal(unsupportedOutcomeClaim('我会把两份清单逐项对照，检查能否改善库存登记的准确性。',note),'')
})

test('adaptation drops an isolated drafting aside while retaining valid evidence boundaries in the oral script', () => {
  const handoff='我把已复核的清单交给了当班同事。', scope='跨批次的数据无法直接比较。'
  const editorial='现有信息支持的是清单交接，不足以声称已实现具体改善。'
  assert.equal(stripDraftNotes(handoff+editorial+scope),handoff+scope)
  assert.equal(stripDraftNotes(scope+'我不会在未确认分母前，自行补出一个计算公式。'),scope)
  assert.equal(stripDraftNotes('I delivered the records. The source only supports a handoff. I would compare like with like.'),'I delivered the records. I would compare like with like.')
  const [writer]=pointStories({text:biography,role:'仓储运营',jd:'核对仓库记录。',selectedPoints:[selected[0]],rewriteSelectedPoint:true},'zh').batches
  const adapted=writer.adapt({...fakeAnswer,result:handoff+editorial+scope,followUps:[{question:'为什么按批次核对？',answer:editorial+scope}]})
  assert.equal(adapted.result,handoff+scope)
  assert.equal(adapted.followUps[0].answer,scope)
})

test('independent professional research projects can supplement an internship on the same capability without duplicating it or admitting a campus club', () => {
  const repeated='纺织工艺热负荷预测及协同节能技术研究'
  const text=['实习经历','北嶺实验室｜科研助理','• 参与'+repeated+'，核对设备负荷记录。','科研项目',
    repeated,'项目负责人','• 对比设备负荷变化，验证模型误差。',
    '合作企业工业时序预测平台','项目成员','• 对比多种时间窗口，验证预测误差。','• 检查平台接入的信号质量。',
    '复杂环境车辆传感器目标检测技术研究','项目成员','• 搭建实验平台，对比不同干扰条件下的检测表现。',
    '校园经历','学生会｜负责人','• 对比活动数据，汇总现场记录。'].join('\n')
  const spec=pointStories({text,role:'工业工程师',jd:'分析实验数据、验证工业模型。',competencies:['数据分析']},'zh')
  const records=spec.project({matches:spec.modelInput.points.map(p=>({point:p.id,focusQuote:p.text,skill:'数据分析'}))})
  assert.deepEqual(records.map(r=>r.point.organization),['北嶺实验室','合作企业工业时序预测平台','复杂环境车辆传感器目标检测技术研究'])
  assert.equal(spec.storyLimit,3)
  const technical=records.slice(1).map(r=>({organization:r.point.organization,quote:r.quote,start:r.start,end:r.start+r.quote.length,skill:'数据分析'}))
  const withPortrait=pointStories({text,role:'工业工程师',jd:'分析实验数据、验证工业模型。',competencies:['数据分析'],competencyEvidence:technical},'zh')
  assert.deepEqual(withPortrait.project({matches:[{point:1,focusQuote:records[0].quote,skill:'数据分析'}]}).map(r=>r.point.organization),
    records.map(r=>r.point.organization))
})
