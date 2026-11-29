import assert from 'node:assert/strict'
import test from 'node:test'
import { createAiHandler } from '../server/ai.mjs'
import { coachedPreparation, optimizeAnswer, coachedScore } from '../server/coaching.mjs'
import { answerSkillVersion } from '../server/answer-skill.mjs'
import { exactQuestionBrief, questionFocusIssue } from '../server/interview-writing.mjs'
import { recipes } from '../src/coaching-recipes.ts'

const job = {format:'spoken-v4', role:'市场营销管培生', company:'消费品牌', jd:'研究用户的购买需求，和产品团队共同确定新品定位。', experiences:[]}
const why = '你为什么想投我们这个市场营销管培生？我看你之前做的挺杂的。'
const answer = '我想做市场营销，因为我喜欢从顾客为什么买来判断新品该怎么讲。这个岗位能让我跟着产品团队，把访谈里几种不同的购买理由变成可以拿给顾客验证的卖点。'
const recital = '我在前一家公司负责内容运营。第一步是检查每天发布的素材，第二步和负责设计的同事核对活动稿，之后也参与过几次线下展示。这些经历让我积累了多方面的营销能力。'
const row = (question, script) => ({question, script, focus:'选择这个方向的原因。', sourceRefs:[], followUps:[], checklist:[]})
const resume = {id:'user-file', text:'实习经历\n某书店｜数据分析实习生\n• 把图书采购记录按品类核对，整理了冷门书目采购清单。'}

test('known why-role regeneration omits the résumé and accepts a specific reason without an accomplishment', () => {
  const writer = coachedPreparation('motivation', {...job, resume, recipe:'motivation', selectedQuestion:why})
  assert.equal(writer.modelInput.selectedQuestion, why)
  assert.deepEqual([...new Set(writer.modelInput.passages.map(p => p.sourceId))], ['jd'])
  assert.equal(writer.check(row(why, answer)), true)
  assert.match(writer.correction(row(why, answer + '我在上一次活动中把用户回购率提高了57%。')), /unsupported personal achievement/)
  assert.match(writer.correction(row(why, recital)), /reason for applying/)
  assert.equal(writer.check(row('未来三年想承担哪些职责？', answer)), false)
  assert.match(questionFocusIssue(why, '这个岗位的工作内容与我的实习经历和专业背景高度契合。我在两家公司做过相关工作，希望与公司共同成长。'), /reason for applying/)
  assert.equal(questionFocusIssue('为什么选择同类商品作为对照组？', '我在项目中先核对两组价格，再比较点击变化。'), '')
})

test('why-role, a long-term goal, a weakness and a business risk each keep their own ask', () => {
  assert.match(exactQuestionBrief('为什么选择晴桥？', {company:'晴桥'}), /personal reason for applying/)
  assert.match(exactQuestionBrief('Why do you want this role?'), /personal reason for applying/)
  assert.match(exactQuestionBrief('你未来的长期规划是什么？'), /requested time horizon/)
  assert.match(exactQuestionBrief('你还需要弥补哪方面的不足？'), /development gap/)
  assert.match(exactQuestionBrief('What could go wrong with that rollout?'), /earliest observable signal/)
  const writer = coachedPreparation('motivation', {...job, recipe:'motivation', selectedQuestion:'你未来的长期职业规划是什么？'})
  assert.equal(writer.check(row('你未来的长期职业规划是什么？', '长期来看，我希望独立负责一个品类，从研究需求到验证定位，能带着产品和渠道团队一起判断该把研发投入用在哪里。')), true)
})

test('new cards and expanded banks for all six modules load their versioned on-server workflow', () => {
  const labels = {jd:'role', intro:'intro', cases:'cases', motivation:'motivation', scenarios:'scenario', questions:'questions'}
  const story = {id:'p', kind:'internship', detail:'我核对购买记录，按品类拆解变化。', quote:'按品类拆解购买记录。'}
  for (const [section, label] of Object.entries(labels)) {
    for (const expand of [false, true]) {
      const writer = coachedPreparation(section, {...job, recipe: recipes[section][0].id, expand, experiences:[story], caseId:story.id, resume})
      assert.ok(writer.instructions.includes('[InterviewLoop coaching ' + answerSkillVersion + ' / ' + label + ']'))
      if (section === 'cases' && expand) assert.match(writer.instructions, /narrow project probe/)
      if (section !== 'cases') assert.equal(writer.modelInput.caseNotes, undefined)
    }
  }
})

test('review fixes the live reasoning while keeping team attribution and rejecting unsupported achievements', () => {
  const question = '怎么判断这次改开场的效果？'
  const original = '我比较两版视频第一次演示时的留存率。团队运营期间的流失率下降22%，这只是整段运营的结果。要验证这次改稿，我要把流量来源相近的两版单独比较。'
  const task = optimizeAnswer({...job, format:'spoken-review-v2', question, answer:original})
  assert.ok(task.instructions.includes('[InterviewLoop coaching ' + answerSkillVersion + ' / review]'))
  const revised = optimized => ({optimized, basis:'documented'})
  assert.match(task.correction(revised('这次改稿后流失率下降22%，所以新开场有效。')), /attribution boundary/)
  assert.match(task.correction(revised('团队运营期间流失率下降52%。')), /invented results/)
  assert.equal(task.check(revised('我会比较流量来源相近的两版视频，看观众到第一次实际演示时还有多少留了下来。团队运营期间流失率下降22%，这项成绩不能直接归到这次改稿上。如果只是前几秒留住了人，到了演示仍然流失，我会继续改演示前的过渡。')), true)
  const roleRewrite = optimizeAnswer({...job, question:why, answer:recital, experiences:[resume.text]})
  assert.deepEqual(roleRewrite.modelInput.experiences, [])
  assert.equal(roleRewrite.check({optimized:answer}), true)
  assert.match(roleRewrite.correction({optimized:recital}), /reason for applying/)
  const mock = coachedScore({...job, format:'coached-v2', question:why, answer:recital, resumeEvidence:[resume.text]})
  assert.deepEqual(mock.modelInput.resumeEvidence, [])
})

test('the same request repairs a semantic failure using its rejected draft as data', async t => {
  const seen = []
  t.mock.method(globalThis, 'fetch', async (_, opts) => {
    const {messages} = JSON.parse(opts.body)
    seen.push(messages)
    const generated = seen.length === 1 ? recital : answer
    return Response.json({choices:[{message:{content:JSON.stringify(row(why, generated))}}]})
  })
  const handle = createAiHandler({INTERVIEWLOOP_AI_PROVIDER:'openai', INTERVIEWLOOP_AI_MODEL:'test', INTERVIEWLOOP_AI_KEY:'test-only'})
  const result = await handle(new Request('http://localhost/api/ai/prepare/motivation', {method:'POST',
    headers:{'content-type':'application/json'}, body:JSON.stringify({reportLanguage:'zh', input:{...job, resume, recipe:'motivation', selectedQuestion:why}})}))
  assert.equal(result.status, 200)
  assert.equal((await result.json()).output.items[0].script, answer)
  assert.equal(seen.length, 2)
  assert.equal(JSON.parse(seen[0][1].content).previousDraft, undefined)
  assert.equal(JSON.parse(seen[1][1].content).previousDraft.script, recital)
  assert.match(seen[1][0].content, /reason for applying/)
  assert.ok(!seen.flat().some(message => message.content.includes('冷门书目') || message.content.includes('test-only')))
})

test('the live why-role failure and its follow-up trigger all necessary repairs in a single attempt', () => {
  // Shortened, company-neutral excerpts of the accepted provider output which prompted this regression.
  const testedJob = {...job, jd:'负责市场调研与商家分析，及时反馈信息并输出业务建议，制定品类规划并推动落地；梳理商家经营问题，提出改进方案与建议；区域目标拆解及日常经营分析。'}
  const field = '请问你为什么想申请这个岗位？'
  const recital = '我想申请这个岗位，是因为这份工作让我能直接参与到市场调研和商家分析中，及时反馈市场和商家的实际问题，帮助制定并推动品类规划实施，这正是我喜欢且擅长的业务环节。这个岗位让我能够运用数据和分析洞察发现问题，提出可行的改进方案，并亲自参与推进问题解决。这能让我不断学习并成长，提升自身的业务判断力。您能分享一下在这个岗位上，日常工作中对业务洞察能力的具体要求是什么吗？'
  const madeUp = '我曾参与一个项目，通过对用户数据的分析，发现某类产品转化率较低，提出优化产品页面和推广策略的方案，实施后该产品的转化率提升了近20%。'
  const prep = coachedPreparation('motivation',{...testedJob, selectedQuestion:field, recipe:'motivation'})
  const faulty = {...row(field,recital), followUps:[{question:'效果如何？',answer:madeUp}], sourceRefs:[0]}
  const issues = prep.correction(faulty)
  for (const issue of [/reverse question/, /personal reason for applying/, /unsupported personal achievement/]) assert.match(issues, issue)
  assert.equal(prep.check({...faulty,script:answer,followUps:[]}), true)

  const task = optimizeAnswer({...testedJob, question:field, answer})
  assert.match(task.correction({optimized:recital}), /hiring team/)
  const score = coachedScore({...testedJob, format:'coached-v2', question:field, answer})
  const feedback = {scores:{evidence:3}, intent:'了解候选人想做哪种工作。', sourceRefs:[0], suggestions:['解释为什么喜欢做这个决定。'], weaknesses:[], optimized:recital}
  assert.match(score.correction(feedback), /reverse question/)
})

test('a directly relevant candidate clue can ground a why-role answer without loading the whole CV or requiring a citation for a preference', () => {
  const writer = coachedPreparation('motivation', {...job, recipe:'motivation', selectedQuestion:why, resume:{id:'r', text:
    '实习经历\n晴桥食品｜研究实习生\n• 用户需求：整理用户访谈记录，比较两组用户的购买需求与价格偏好。\n• 其他项目：处理供应商发票和对账单。'}})
  const optional = writer.modelInput.passages.filter(p => p.sourceId !== 'jd')
  assert.equal(optional.length, 1)
  assert.ok(optional[0].text.includes('购买需求'))
  assert.ok(!JSON.stringify(writer.modelInput).includes('发票'))
  assert.equal(writer.check(row(why, answer)), true)
})

test('a funnel rewrite retains participation and the limits of what the measured change proves', () => {
  const before = '我参与了入驻流程优化，我先按开户和确认两个环节比较流失。我们和商家沟通发现材料打回、审核等待时间较长，再协助修改操作说明。确认环节的转化率从38%提高到49%。'
  const original = { ...job, question:'你怎么判断商家在哪一步流失？', answer:before }
  const review = optimizeAnswer(original)
  const issue = review.correction({optimized:'我主导分析了商家入驻流程的卡点。确认环节的转化率从38%提高到49%，同时提升了平台招商质量和客户满意度。'})
  assert.match(issue,/scope of responsibility/)
  assert.match(issue,/unsupported qualitative outcome/)
  assert.equal(review.check({optimized:'我先把开户后进入确认的商家单独拿出来，看他们是等审核，还是交了材料又被打回。前者要看审核队列，后者要看退回说明是否清楚。我参与修改了操作说明。确认环节的转化率从38%提高到49%。如果要判断改说明起了多少作用，我会把材料打回的商家分出来，再看他们下次能否顺利提交。'}),true)
})

test('a pure why-role card develops a personal interest and removes an optional fabricated past success before saving', () => {
  const duties = '负责市场调研与商家分析，输出业务建议。梳理商家经营问题并提出改进方案。区域目标拆解及日常经营分析。'
  const writer = coachedPreparation('motivation',{...job,jd:duties,recipe:'motivation', selectedQuestion:why},'zh')
  assert.deepEqual(Object.keys(writer.wireSchema.properties.script.properties), ['attraction','personalReason'])
  assert.equal(writer.modelInput.passages.filter(row => row.sourceId === 'jd').length, 1)
  const parts = {
    attraction:'我喜欢和门店的人一起工作。一线同事说起顾客最近常问什么，比我自己对着一张报表想象要鲜活得多。',
    personalReason:'吸引我的是能在一个区域长期跟同一批商家打交道，慢慢听懂每家店遇到的难处。看到熟悉的店主把顾客需要的东西摆上货架，我会很有成就感。',
  }
  const invented = {question:'你能分享一次解决业务问题的经历吗？',answer:'在我之前的一次实习中，我负责分析某地区商家的销售数据，建议调整产品组合。实施后，该商家销量有明显提升。'}
  const valid = {question:'为什么想长期和同一批商家接触？',answer:'我喜欢有来有回的沟通。熟悉以后，店主愿意把真实困难告诉我，我也能看到自己的帮助是不是真的有用。'}
  const card = writer.adapt({...row(why,parts),sourceRefs:[0],followUps:[invented,valid]})
  assert.deepEqual(card.followUps,[valid])
  assert.equal(card.script,Object.values(parts).join('\n\n'))
  assert.equal(writer.check(card),true)
  assert.equal(writer.project(card).items[0].script,card.script)
  const live = '我喜欢运用数据分析和市场调研来解决商家经营问题。这个岗位可以让我参与市场调研和商家分析，输出有价值的业务建议。我享受通过分析区域目标和日常经营数据，发现运营中的优化空间。比如怎样匹配合适的运营模式让我很感兴趣。我希望帮助商家和平台共同成长，实现双赢。'
  assert.match(writer.correction({...card,script:live}), /personal reason for applying/)
  assert.equal(writer.adapt({...row(why,answer),sourceRefs:[0]}).script,answer)
})

const regionalRole = '区域业务运营管培生'
const regionalWhy = '你为什么想做区域业务运营管培生这类工作？'
const regionalJob = {...job, role:regionalRole, jd:'接触区域商家，参与供应商开发与过程管理。'}
const supplierPlan = '我更愿意先判断哪些供应商值得持续合作，而不是一开始只追求扩大供应商数量；当然，先扩充选择面也可能更快覆盖到新的机会。如果我拿着一张供应商跟进表，我会比较两种做法：先扩充候选名单，还是先评估现有候选与市场需求的匹配度和供货稳定性。若出现明确的需求信号，而且新候选的供货条件能得到验证，我会倾向先扩充；否则先深挖更稳定的候选。我曾系统分析TikTok Shop、亚马逊等竞品平台的内容形式、更新频率及渠道数据；我喜欢把不同信号整理成判断依据，也享受看清取舍后再决定资源投向的过程。我希望逐步负责供应商开发优先级和过程管理中的取舍，并用后续供货稳定性及商品与需求的匹配情况检验判断是否有用。'
const regionalReason = '我想做区域业务运营，是因为我喜欢跟不同地方的人打交道。同样一件商品，有的街区顾客买来送人，有的买来自己用。我对这些差异很好奇，也希望能长期和商家接触，看懂不同地方的生意为什么做得起来。'

test('the reported supplier tracker answer is repaired on the live preparation route', async t => {
  const seen = []
  t.mock.method(globalThis, 'fetch', async (_, options) => {
    const {messages} = JSON.parse(options.body)
    seen.push(messages)
    return Response.json({choices:[{message:{content:JSON.stringify(row(regionalWhy, seen.length === 1 ? supplierPlan : regionalReason))}}]})
  })
  const handle = createAiHandler({INTERVIEWLOOP_AI_PROVIDER:'openai', INTERVIEWLOOP_AI_MODEL:'test', INTERVIEWLOOP_AI_KEY:'test-only'})
  const result = await handle(new Request('http://localhost/api/ai/prepare/motivation', {method:'POST',
    headers:{'content-type':'application/json'}, body:JSON.stringify({reportLanguage:'zh', input:{...regionalJob, recipe:'motivation', selectedQuestion:regionalWhy}})}))
  assert.equal(result.status, 200)
  assert.equal((await result.json()).output.items[0].script, regionalReason)
  assert.equal(seen.length, 2)
  assert.equal(JSON.parse(seen[1][1].content).previousDraft.script, supplierPlan)
  assert.match(seen[1][0].content, /personal reason for applying/)
  const rewrite = optimizeAnswer({...regionalJob, question:regionalWhy, answer:supplierPlan, format:'spoken-review-v2'})
  assert.match(rewrite.correction({optimized:supplierPlan}), /mainly explains how to do the work/)
  assert.equal(rewrite.check({optimized:regionalReason, basis:'inferred'}), true)
  assert.doesNotMatch(rewrite.instructions, /which original observation, comparison|Repair the weakest causal link/)
  const score = coachedScore({...regionalJob, question:regionalWhy, answer:regionalReason})
  assert.match(score.correction({intent:'了解候选人的求职动机。',scores:{relevance:3},sourceRefs:[0],optimized:supplierPlan}), /mainly explains how to do the work/)
})

test('interest, satisfaction, company-specific appeal and growth work without an operating case in either language', () => {
  const company = '桥里'
  for (const [question, script] of [
    [regionalWhy, regionalReason],
    [regionalWhy, '我喜欢跟人建立信任。和同一批商家打交道久了，能听到平时没人提的小难处。有人觉得我的工作真能帮上忙，这一点让我愿意长期做区域运营。'],
    [regionalWhy, '我希望学会从一条街、一个片区去看生意。现在我了解的是顾客自己怎样选商品，接下来我想从商家的角度弄懂他们怎样经营一家店。这个视角是我申请区域运营的原因。'],
    ['为什么选择桥里？', '我看重你们把服务做到了社区的小商家身边。我喜欢能反复见到同一批客户、听他们慢慢说清需求的工作环境，这样的合作关系是我选择桥里的原因。'],
    ['Why do you want this role?', 'I enjoy hearing directly from the people who run the stores. Seeing how the same product means different things to different customers makes me curious enough to stay with this kind of work.'],
    ['Why here?', 'I value long-term relationships with small retailers. Your work with independent shops would give me a chance to learn about their businesses from the owners themselves.'],
    [regionalWhy, '我享受分析不同地区需求的过程。每个数字后面都有人在作选择，能和当地商家一起弄明白他们的顾客重视什么，这正是我愿意把时间用在这份工作上的原因。'],
  ]) {
    const prep = coachedPreparation('motivation', {...regionalJob, company, recipe:'motivation', selectedQuestion:question})
    assert.ok(prep.wireSchema?.properties.script.properties.attraction, question)
    assert.equal(prep.correction(row(question,script)), '', question)
  }
  const englishPlan = 'I would first check our supplier tracker. If stock is stable I would compare the new suppliers, otherwise I would prioritise the current vendors. I enjoy weighing up these choices.'
  assert.match(questionFocusIssue('Why do you want this role?', englishPlan), /mainly explains how/)
  for (const q of ['你为什么觉得自己适合做这个岗位？', '为什么想加入这个岗位，你会怎么开发供应商？', '你们团队为什么选择原供应商？',
    '如果给你供应商跟进表，你会怎么排优先级？', 'Why did you choose a supplier for your team?', 'Why should we hire you for this role?']) {
    assert.equal(questionFocusIssue(q, supplierPlan, regionalJob), '', q)
    assert.equal(coachedPreparation('motivation', {...regionalJob, recipe:'motivation', selectedQuestion:q}).wireSchema, undefined, q)
  }
})

test('company questions retain an employer fact and an explicitly supplied candidate preference', () => {
  const jobContext = {...regionalJob, company:'桥里',
    jd:'负责商家活动排期与上线沟通。平台服务的是社区里独立经营的小商家。',
    resume:{id:'r', text:'求职动机：我喜欢长期和商家打交道，听他们讲店里真实遇到的难题。\n实习经历\n某出版社｜编辑实习生\n• 校对图书版权页和目录。'}}
  const prep = coachedPreparation('motivation',{...jobContext,recipe:'motivation',selectedQuestion:'为什么选择桥里？'})
  assert.ok(prep.modelInput.passages.some(p => p.sourceId === 'jd' && p.text.includes('社区里独立经营的小商家')))
  assert.ok(prep.modelInput.passages.some(p => p.sourceId === 'r' && p.text.includes('我喜欢长期和商家打交道')))
  assert.ok(!JSON.stringify(prep.modelInput).includes('版权页'))
  const grade = coachedScore({...jobContext,question:'为什么选择桥里？',answer:regionalReason})
  assert.match(grade.correction({intent:'了解选择原因。',scores:{relevance:3},sourceRefs:[0],optimized:supplierPlan}), /reason for applying/)
  assert.match(questionFocusIssue(regionalWhy, '这个岗位主要负责区域经营分析和供应商开发，还需要跟进业务指标。'), /reason for applying/)
})

test('full cases use five speakable parts while a case probe and a career or fit question retain their own form', () => {
  const selected = {id:'r1',kind:'internship',title:'门店备货', detail:'我对比各店的缺货记录和调拨单。', quote:'对比缺货记录和调拨单。'}
  const input = {...job,recipe:'star',caseId:selected.id,experiences:[selected]}
  const writer = coachedPreparation('cases',input,'zh')
  const parts = {opening:'我对比了各店的缺货记录和调拨单。',diagnose:'先把同一规格的库存记录放在一起比。',choose:'有货却调不动就复核调拨单，仓库也没货再查采购。',verify:'我会请店员按同一规格复核次日的到货记录。',result:'我交付了一份差异清单，以后先查有货能否调拨。'}
  const source = writer.adapt({...row('你怎么确认缺货原因？',parts),sourceRefs:[0]})
  assert.deepEqual(Object.keys(writer.wireSchema.properties.script.properties), Object.keys(parts))
  assert.match(source.script,/第一步，先把同一规格/)
  assert.match(source.script,/第三步，我会请店员/)
  const legacy = writer.adapt({...row('你怎么确认缺货原因？','此前保存的一段普通文本'),sourceRefs:[0]})
  assert.equal(legacy.script,'此前保存的一段普通文本')
  assert.equal(coachedPreparation('cases',{...input,expand:true}).wireSchema,undefined)
  assert.equal(coachedPreparation('motivation',{...job,recipe:'motivation',selectedQuestion:'你未来三年想承担怎样的工作？'}).wireSchema,undefined)
  assert.equal(coachedPreparation('motivation',{...job,recipe:'fit'}).wireSchema,undefined)
  assert.ok(coachedPreparation('motivation',{...job,recipe:'motivation'}).wireSchema.properties.script.properties.attraction)
})
