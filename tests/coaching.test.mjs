import assert from 'node:assert/strict'
import test from 'node:test'
import { createAiHandler } from '../server/ai.mjs'
import { inventoryAnswer } from './deep-dive-fixtures.mjs'
import { recipes } from '../src/coaching-recipes.ts'
import { runnerImport } from 'vite'
import { viteOptions } from './load-ui.mjs'
import { transcriptPages, joinTranscriptTurns } from '../src/transcript.ts'

const { module: { samplePreparationContent } } = await runnerImport('./src/sample-preparation.ts', viteOptions)
const introduction = samplePreparationContent('intro', 'long', 0)

const experience = { id: 'handover', kind: 'internship', title: '收货交接', quote: '按班组和收货批次核查交接凭据。交接单归档率从 76% 提高到 88%。',
  detail: '我先逐条核对仓库的收货记录，找值班同事复核没有对应签收单的记录。交接单归档率从 76% 提高到 88%。' }
const job = { format: 'spoken-v2', role: '仓库运营', company: '物资仓库', jd: '核查到货凭据，和各班组协调收货登记。', experiences: [experience] }
const spoken = { question: '你怎样找出没有归档的交接单？', focus: '判断候选人怎样定位差异并协调复核。',
  script: '我把收货记录按交接班次和到货批次放在一起看，先确认哪些货物有交接记录，再分别找值班同事核对缺少的签收单。整理后交接单归档率从 76% 提高到 88%。',
  followUps: [{ question: '为什么要分班次核查？', answer: '确认了交接发生的班次，我才知道应该找哪一位值班同事回看现场记录。' }], sourceRefs: [1] }
const original = '我整理了收货交接单。'
const score = { scores: { relevance: 3, structure: 2, evidence: 2, roleFit: 3, clarity: 3 }, sourceRefs: [0], intent: '评估如何定位收货登记的差异。',
  strength: '交代了实际动作。', weaknesses: ['没有交代清单怎么使用。'], suggestions: ['练习说清楚清单支持的下一项决策。'],
  optimized: '我先整理了收货交接单。如果继续优化，我会把可以对到收货记录的和暂时找不到凭据的条目分开，再核对缺少凭据的原因。', tags: ['business'] }

function upstream(t, generate) {
  const seen = []
  t.mock.method(globalThis, 'fetch', async (_url, opts) => {
    const body = JSON.parse(opts.body), context = JSON.parse(body.messages[1].content)
    const out = generate(context, seen.length, body.messages[0].content)
    seen.push(context)
    return Response.json({ choices: [{ message: { content: JSON.stringify(out) } }] })
  })
  const handle = createAiHandler({ INTERVIEWLOOP_AI_PROVIDER: 'openai', INTERVIEWLOOP_AI_KEY: 'test-only', INTERVIEWLOOP_AI_MODEL: 'test' })
  return { seen, post: (route, input, reportLanguage = 'zh') => handle(new Request('http://localhost/api/ai/' + route, {
    method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ input, reportLanguage }),
  })) }
}

test('each fixed recipe returns one speakable card through the handler with citations resolved to the source', async t => {
  const { post } = upstream(t, context => ({ ...spoken, ...(context.recipe === 'role' && {question:'你怎么理解这个岗位的职责？'}), ...(context.recipe === 'long' && { script: introduction.script, question: introduction.question }), sourceRefs: context.selectedCase ? ['1','1'] : [0,1] }))
  for (const [section, presets] of Object.entries(recipes).filter(([key]) => key !== 'questions')) {
    for (const recipe of presets) {
      // Separate handlers per set of requests are not needed in real use, which rate-limits concurrent traffic.
      const response = await post('prepare/' + section, { ...job, recipe: recipe.id, caseId: experience.id })
      assert.equal(response.status, 200, section + '/' + recipe.id)
      const { output: { items: [card] } } = await response.json()
      assert.equal(card.script, section === 'intro' ? introduction.script : spoken.script)
      if (['jd','scenarios'].includes(section)) assert.ok(card.evidence.every(entry => entry.sourceId === 'jd'))
      else assert.ok(card.evidence.some(entry => entry.sourceId === experience.id && experience.quote.includes(entry.quote)))
      assert.deepEqual(card.checklist, [])
    }
  }
})

test('preparation carries actionable tasks through the compact response without rejecting a usable script', async t => {
  const task = { text: '解释交接单归档率的分母。', priority: 'high' }
  const { post, seen } = upstream(t, () => ({ ...spoken,
    checklist: [null, task, task, { text: '对照调整前后的归档率。', priority: 'normal' }],
  }))
  const response = await post('prepare/cases', { ...job, recipe: 'star', caseId: experience.id })
  assert.equal(response.status, 200)
  const { output: { items: [card] } } = await response.json()
  assert.equal(card.script, spoken.script)
  assert.deepEqual(card.checklist, [task, { text: '对照调整前后的归档率。', priority: 'medium' }])
  assert.equal(seen.length, 1)
})

test('a fill-in template, invented case metric and ungrounded intro all trigger targeted repair', async t => {
  const { post, seen } = upstream(t, (_context, attempt, prompt) => {
    if (attempt === 0) return { ...spoken, script: '我选择该岗位是因为【请补充真实原因】。' }
    if (attempt === 1) assert.match(prompt, /finished spoken answer/)
    if (attempt === 2) return { ...spoken, script: '我推动 18 家商户参与活动，GMV 提升了 47%。' }
    if (attempt === 3) assert.match(prompt, /unsupported metrics/)
    if (attempt >= 4) {
      if (attempt === 5) assert.match(prompt, /real candidate/)
      return { ...spoken, script: introduction.script, question: introduction.question, sourceRefs: attempt === 4 ? [] : [1] }
    }
    return spoken
  })
  for (const [section, recipe] of [['motivation','why'], ['cases','star'], ['intro','standard']]) {
    const response = await post('prepare/' + section, { ...job, recipe, caseId: experience.id })
    assert.equal(response.status, 200)
    assert.equal((await response.json()).output.items[0].script, section === 'intro' ? introduction.script : spoken.script)
  }
  assert.equal(seen.length, 6)
})

test('reverse questions originate with the applicant, return no spoken answer, and skip candidate data', async t => {
  const ask = '您希望这个岗位在入职三个月内优先解决哪项问题？'
  const { seen, post } = upstream(t, (context, attempt, instructions) => {
    assert.equal(context.experiences, undefined)
    if (!attempt) return { question: '如果你加入这个区域业务团队，你会怎么设定目标？' }
    if (attempt === 1) assert.match(instructions, /Reverse the speaker direction/)
    return { question: ask, script: 'unrequested answer' }
  })
  for (const recipe of recipes.questions) {
    const response = await post('prepare/questions', { ...job, format: 'spoken-v3', recipe: recipe.id })
    assert.equal(response.status, 200)
    const { output: { items: [card] } } = await response.json()
    assert.equal(card.question, ask)
    assert.equal(card.script, '')
    assert.equal(card.focus, '')
    assert.deepEqual(card.checklist, [])
  }
  assert.equal(seen.length, 4)
})

test('legacy requests for interviewer questions retain the multiple-card shape without candidate answers', async t => {
  const questions = ['贵团队如何衡量入职三个月的表现？', '业务推进中最需要这位同事解决哪类协作问题？', '团队通常怎样帮助新人了解供应商？']
  const { post } = upstream(t, () => ({ questions }))
  const response = await post('prepare/questions', { ...job, format: undefined })
  assert.equal(response.status, 200)
  const { output: { items } } = await response.json()
  assert.deepEqual(items.map(item => item.question), questions)
  assert.ok(items.every(item => item.script === '' && !item.followUps.length))
})

test('role capability probes cite only original evidence and cannot use numbers from a generated narrative', async t => {
  const original = { ...experience, detail: experience.detail + ' 总共创造 900 万元。', generatedLanguage: 'zh' }
  const { seen, post } = upstream(t, (context, attempt, instructions) => {
    assert.equal(context.targetCapability, '数据分析')
    assert.equal(context.selectedCase, experience.id)
    assert.ok(context.passages.every(row => row.sourceId === 'jd' || experience.quote.includes(row.text)))
    if (attempt === 0) return { ...spoken, script: '我创造了 900 万元。' }
    assert.match(instructions, /unsupported metrics/)
    return spoken
  })
  const response = await post('prepare/cases', { ...job, format: 'spoken-v3', recipe: 'star', capability: '数据分析',
    caseId: original.id, experiences: [original] })
  assert.equal(response.status, 200)
  assert.equal(seen.length, 2)
})

test('scoring links quotes by answer index, normalizes harmless provider variations, preserves original metrics', async t => {
  const { post, seen } = upstream(t, (_context, attempt, system) => {
    if (!attempt) return { ...score, optimized: '我创造了 47% 增长，统筹 18 家商户。' }
    assert.match(system, /invented results/)
    return { ...score, sourceRefs: ['0', '0'], scores: { ...score.scores, clarity: '3' }, suggestions: score.suggestions[0] }
  })
  const response = await post('review/score', { format: 'coached-v2', question: spoken.question, answer: original, jd: job.jd })
  assert.equal(response.status, 200)
  const {output} = await response.json()
  assert.deepEqual(output.evidence, [original])
  assert.equal(output.intent, score.intent)
  assert.equal(output.strength, score.strength)
  assert.equal(output.scores.clarity, 3)
  assert.deepEqual(output.suggestions, score.suggestions)
  assert.equal(seen.length, 2)
})

test('unlabelled transcripts retain an answer crossing multiple windows and omit debrief notes', async t => {
  const lines = ['你如何核对商家报名？', ...Array.from({length: 120}, (_, i) => '我按商品核对第' + i + '条记录。'), '你会怎样改进？', '我会优先核对核心商品。', '复盘备忘。']
  const source = lines.join('\n')
  const { segments, pages } = transcriptPages(source)
  assert.ok(pages.length > 1)
  const { post } = upstream(t, ({transcript}) => {
    const turns = []
    for (const [position, text] of transcript) {
      if (text.startsWith('复盘')) continue
      const kind = text.startsWith('你') ? 'question' : 'answer'
      if (turns.at(-1)?.kind === kind) turns.at(-1).end = position
      else turns.push({start: position, end: position, kind})
    }
    return {turns}
  })
  const windows = []
  for (const { offset, ...payload } of pages) {
    const response = await post('review/parse', { format: 'segments-v2', ...payload })
    assert.equal(response.status, 200)
    windows.push({offset, turns: (await response.json()).output.turns})
  }
  const result = joinTranscriptTurns(source, segments, windows)
  assert.equal(result.length, 2)
  assert.equal(result[0].answer, lines.slice(1, 121).join('\n'))
  assert.equal(result[1].answer, '我会优先核对核心商品。')
})

test('a repeated fill-in answer surfaces a script-specific failure', async t => {
  const { post } = upstream(t, () => ({ ...spoken, script: '我希望【请补充具体业务方向】。' }))
  const response = await post('prepare/motivation', { ...job, recipe: 'why' })
  assert.equal(response.status, 502)
  assert.deepEqual(await response.json(), {error:'incomplete_script', writingCheck:'structure'})
})

test('assessment alone evaluates a count against the actual conversion question, preserves unknowns, and never generates an answer', async t => {
  const original = '我统计了现场扫码的人数。'
  const { post, seen } = upstream(t, (context, _attempt, system) => {
    assert.match(system, /2(?: and |\/)4[^.]*between (?:the )?anchors/i)
    assert.match(system, /Never write a replacement answer during assessment/)
    assert.equal(context.experiences, undefined)
    assert.deepEqual(context.passages.map(row => row.text), [original])
    return { scores: { relevance: 3, structure: null, evidence: 1, roleFit: null, clarity: 3 }, sourceRefs: [0],
      intent: '考察候选人能否定义从到场到扫码的转化口径。', strength: '给出了一个可以采集的事件。',
      weaknesses: ['单个计数无法比较不同规模的活动。'], missing: ['同一场活动实际到场的人数。'],
      suggestions: ['练习用一句话说出分子、分母和去重口径。'], tags: ['data'], optimized: '不应出现' }
  })
  const result = await post('review/score', { format: 'assessment-v3', role: '活动运营', jd: '负责活动效果分析。',
    question: '怎么比较两场活动的扫码转化率？', answer: original, experiences: ['不该用于评分'] })
  assert.equal(result.status, 200)
  const { output } = await result.json()
  assert.equal(output.optimized, undefined)
  assert.deepEqual(output.evidence, [original])
  assert.equal(output.scores.roleFit, null)
  assert.equal(output.missing[0], '同一场活动实际到场的人数。')
  assert.equal(seen.length, 1)
})

test('explicit optimization uses the selected résumé, repairs invented JD results, and distinguishes a suggestion from a measured outcome', async t => {
  const original = '我核对了返修单的来源，建议先查复检记录。'
  const resume = '返修单中有34%来自包装工序，抽查记录中有8%缺少签字。我建议先查复检记录。'
  const revised = '我先看返修单来自哪个环节，其中有34%来自包装工序。接着看能不能从复检记录找到原因，抽查到的记录里有8%缺少签字。两组记录的范围不同，而且缺少签字也不能直接说明包装有质量问题。\n\n所以我提出的动作是先查复检记录。如果能按批次对应到同一批物料，再比较每一批的复检记录与返修原因，就知道应该找谁进一步确认。'
  const { post, seen } = upstream(t, (context, attempt, system) => {
    assert.deepEqual(context.experiences, [resume])
    assert.deepEqual(context.originalExcerpts, ['建议先查复检记录'])
    assert.match(system, /Only|only/)
    if (!attempt) return { optimized: '我组织包装复检，最终实现了97%的合格率。' }
    assert.match(system, /Neither the job description nor coaching suggestions/)
    return { optimized: revised }
  })
  const result = await post('review/optimize', { role: '品质运营', jd: '合格率要求97%。', question: '你怎么选择先查哪个环节？',
    answer: original, feedback: { suggestions: ['解释当时的观察和验证设想。'] }, experiences: [resume, resume],
    evidence: ['建议先查复检记录', '实际提高了六成'] })
  assert.equal(result.status, 200)
  assert.deepEqual((await result.json()).output, { optimized: revised })
  assert.equal(seen.length, 2)
})

test('sparse review answers can improve without résumé evidence or new personal achievements', async t => {
  const original = '我统计了扫码人数。'
  const revised = '我当时记录的是扫码人数。要衡量一场活动把到场者转化为扫码用户的效果，我会用同场去重扫码人数除以去重到场人数，两场活动采用同一个统计窗口，再比较比例。只有扫码人数，还不能判断哪场表现更好。'
  const { post, seen } = upstream(t, (context, attempt) => {
    assert.deepEqual(context.experiences, [])
    return { optimized: attempt ? revised : original }
  })
  const result = await post('review/optimize', { jd: '', question: '怎么比较两场活动的转化？', answer: original })
  assert.equal(result.status, 200)
  assert.equal((await result.json()).output.optimized, revised)
  assert.equal(seen.length, 2)
})

test('a recorded count cannot become a percentage even when the same sentence ends with a proposed next step', async t => {
  const source = '我逐个核对了30家商家的报名清单。'
  const faithful = '我按商家逐个核对了报名清单，涉及30家商家。如果要看覆盖率，我会先核实名单中哪些商家符合本次活动资格，再用实际报名数对照这部分商家总数。'
  const { post, seen } = upstream(t, (_context, n) => ({ optimized: n ? faithful : '我把覆盖率提高了30%，如果继续做我会复核分母。' }))
  const result = await post('review/optimize', { jd: '负责提升覆盖率。', question: '你是怎么确定覆盖率的？', answer: source })
  assert.equal(result.status, 200)
  assert.equal((await result.json()).output.optimized, faithful)
  assert.equal(seen.length, 2)
})

test('current preparation only makes the relevant originals and manuscripts available to each section', async () => {
  const { coachedPreparation } = await import('../server/coaching.mjs')
  const resume = { id: 'source', text: '教育背景：本科统计学。\n实习经历：在零售部门整理供货记录。\n校园项目\n举办书展和晚会。\n工作经历：维护周报。' }
  const input = { ...job, format: 'spoken-v4', caseId: experience.id, resume,
    behavioralExamples: [{ experienceId: experience.id, question: '你怎样进行取舍？', script: '一段练习稿' }, { experienceId:'another', question:'无关稿',script:'保密内容' }],
    history: [{ id: 'rev', question: '为什么选择零售？',answer:'旧复盘回答', optimized:'旧优化稿' }] }
  for (const section of ['jd', 'intro', 'cases', 'motivation', 'scenarios', 'questions']) {
    const request = coachedPreparation(section, { ...input, recipe: recipes[section][0].id })
    const context = request.modelInput
    if (section === 'cases') {
      assert.deepEqual(context.behavioralExamples, [{question:'你怎样进行取舍？', rehearsal:'一段练习稿'}])
      assert.ok(context.passages.some(row => row.sourceId === experience.id))
      assert.ok(context.passages.every(row => !row.text.includes('练习稿')))
    } else {
      assert.equal(context.caseNotes, undefined)
      assert.equal(context.behavioralExamples, undefined)
      assert.doesNotMatch(JSON.stringify(context), /举办书展|校园项目|旧优化稿|旧复盘回答|保密内容/)
      assert.ok((context.passages ?? []).every(row => row.sourceId !== experience.id))
      if (section === 'intro') {
        assert.ok(context.passages.some(row => row.text.includes('零售部门')))
        assert.ok(context.passages.some(row => row.text.includes('本科统计学')))
        assert.ok(context.passages.some(row => row.text.includes('维护周报')))
      } else if (section === 'motivation') {
        assert.equal(context.passages.filter(row => row.sourceId === 'jd').length, 1)
        assert.ok(context.passages.filter(row => row.sourceId !== 'jd').length <= 1)
        assert.doesNotMatch(JSON.stringify(context), /本科统计学/)
      } else assert.ok((context.passages ?? []).every(row => row.sourceId === 'jd'))
    }
  }
})

test('current expansion refuses punctuation-only duplicates and truncated instructions', async () => {
  const { coachedPreparation } = await import('../server/coaching.mjs')
  const request = coachedPreparation('scenarios', {...job, format:'spoken-v4',recipe:'deliver',expand:true,existingQuestions:['如何推进？']})
  const card = { ...spoken, focus:'评估协调能力。', script:'第一步，我会先把不同门店遇到的交接问题放在同一张流程图上，确认大家说的是哪一个环节。第二步，我会请仓配和一线同事分别演示操作，让双方明确哪些信息必须保留，哪些可以后补。第三步，我会选择一个班次做试点，比较调整前后的返工，并记录店员的填写负担，再决定是否扩大。', followUps:[],sourceRefs:[] }
  assert.equal(request.check({...card, question:'如何推进?'}),false)
  assert.equal(request.check({...card, question:'分歧怎样处理？',script:'第一步是沟通。'}),false)
  assert.equal(request.check({...card, question:'分歧怎样处理？'}),true)
  assert.equal(request.check({...card, question:'现在我是你的客户，你现场演一遍。'}),false)
  assert.equal(request.check({...card, question:'收货交接时，你怎样和对方核对数量？'}),true)
})

test('candidate-to-panel turns never reach the scoring or rewriting provider', async t=>{
  const {post,seen}=upstream(t,()=>{ throw Error('unexpected model call') })
  for(const route of ['review/score','review/optimize']) {
    for(const q of [{question:'你还有什么想问我的吗？'}, {question:'反问——您近期最有压力、最具挑战的业务问题是什么？'}, {question:'What happens in the first week?', direction:'candidate'}]) {
      const response=await post(route,{...q,format:'assessment-v3',role:'运营',jd:'协同区域门店',answer:'有机会参加门店轮岗吗？'})
      assert.equal(response.status,400)
      assert.deepEqual(await response.json(),{error:'candidate_question'})
    }
  }
  assert.equal(seen.length,0)
})

test('career rewrites replace deferrals and invented departure events with supported first-person reasoning',async t=>{
  const {optimizeAnswer}=await import('../server/coaching.mjs')
  const task=optimizeAnswer({question:'你换过几个实习岗位，当时为什么离开？',answer:'我先后做过样品登记和进货检验。',jd:'负责来料检验',experiences:['做进货检验时，我把来料逐批对应到留存样品，和收货同事一起回查不一致的记录。']})
  for(const optimized of ['如果是学业原因，我就说要返校。如果是合同到期，我就说明项目自然结束。','我会按实际情况分别说明每段实习离开的原因。','我离开上家是因为没有转正机会。']) assert.equal(task.check({optimized}),false,optimized)
  assert.equal(task.check({optimized:'先做样品登记时，我想弄懂送进来的样品怎么被使用。后来有机会跟进货检验，我负责把批次对应到留存的样品，再和收货同事一起核对差异。我想继续做这类判断，因为可以跟着一件实物查到它在哪一个环节需要复核。'}),true)
  const interviewQuestion='前两次换实习是主动申请，还是在实习到期之后才开始找机会？'
  const facts={question:interviewQuestion,answer:'我先做样品登记，后来做进货检验。',jd:'检验岗位',experiences:[]}
  const draft={optimized:'前两次是实习到期后调整。我逐渐把注意力放到现场检验上。'}
  assert.equal(optimizeAnswer(facts).check(draft),false,'A possibility mentioned by the interviewer is not a candidate fact')
  assert.equal(optimizeAnswer(facts).check({optimized:'两次都是我自己的主动选择，我离开上家公司是为了尽快进入检验岗位。'}),false)
  assert.equal(optimizeAnswer({...facts,answer:'前两次都是实习到期结束，后来做进货检验。'}).check(draft),true)
})

test('rewriting resolves an unlinked later clarification and retries a script which evades the choice', async t => {
  const choice = '主要是我主动调整的。'
  const explanation = '我先在书店做订货，再去跟物流，后来申请库存分析，是想把一本书从采购到补货的流程看完整。'
  const conversation = [{ when: 'after', linked: false, question: '关于前面提到的岗位变动，还有什么要补充？', answer: choice + explanation }]
  const improved = '这几次是我主动调整的。我先做订货，想弄清书到得及时不及时，于是去跟物流。后来接触库存分析，我又有机会弄清哪些书值得补。现在我想继续做补货判断，把前两段看到的问题和库存变化放在一起看。'
  const { post, seen } = upstream(t, (context, attempt, instructions) => {
    assert.deepEqual(context.conversation, conversation)
    if (attempt === 0) return { optimized: '根据现有材料，无法确定是主动还是被动。我会按实际情况说明。', basis: 'inferred', decisionQuote: '' }
    assert.match(instructions, /Remove coaching, menus of possible biographies, evidence disclaimers/u)
    return { optimized: improved, basis: 'documented', decisionQuote: choice }
  })
  const result = await post('review/optimize', { format: 'spoken-review-v2', question: '你的实习变动是主动调整还是被动调整？',
    answer: '我先后做了订货、物流跟单和库存分析。', jd: '', conversation })
  assert.equal(result.status, 200)
  assert.deepEqual((await result.json()).output, { optimized: improved, basis: 'documented' })
  assert.equal(seen.length, 2)
})

test('a career interpretation stays separate from spoken copy and cannot fabricate a past event or borrow a question as evidence', async () => {
  const { optimizeAnswer } = await import('../server/coaching.mjs')
  const input = { format:'spoken-review-v2', question:'两份实习是主动选择还是被动调整？', answer:'前一份看图书订单，后一份负责库存核对。', jd:'' }
  const task = optimizeAnswer(input)
  const inferred = '我更倾向于把这两段经历看成主动探索。先接触订单，再核对库存，我关心的问题从顾客想买什么变成门店能不能及时补到货。接下来我更想沿着补货和库存管理这个方向做深。'
  const output = {optimized:inferred, basis:'inferred', decisionQuote:''}
  assert.equal(task.check(output), true)
  assert.deepEqual(task.project(output), {optimized:inferred,basis:'inferred'})
  assert.equal(task.check({...output, basis:'documented'}), false)
  assert.equal(task.check({...output, decisionQuote:'主动选择还是被动调整'}), false)
  assert.equal(task.check({...output, optimized:'这是主动选择。我主动辞职，是因为当时的岗位没有晋升机会。'}), false)
  const correction = '我补充一下，换方向是我自己的选择。'
  const later = optimizeAnswer({...input, conversation:[{when:'after',linked:false,question:'还有想说明的吗？',answer:correction}]})
  assert.equal(later.check({...output, optimized:'这两次是被动调整。前后都在跟进图书从下单到入库的流程。', decisionQuote:correction, basis:'documented'}),false)
  assert.equal(later.check({...output, decisionQuote:'',basis:'inferred'}),false)
})

test('the review introduction uses documented education and selects work by relevance to a concrete role task', async () => {
  const { optimizeAnswer } = await import('../server/coaching.mjs')
  const resume = '教育背景：图书情报专业。\n实习经历：在书店跟进订货。\n实习经历：在出版社整理选题反馈。\n校园项目\n主持读书会。'
  const task = optimizeAnswer({format:'spoken-review-v2', question:'请用两分钟做个自我介绍。',answer:'我先后做过书店和出版实习。',jd:'出版助理',introductionResume:resume})
  assert.match(task.instructions,/two minutes/iu)
  assert.match(task.instructions,/strongest evidence/iu)
  assert.match(task.instructions,/result or usable deliverable/iu)
  assert.match(task.instructions,/apply them to a specific task/iu)
  assert.match(task.modelInput.introductionResume,/图书情报专业/)
  assert.match(task.modelInput.introductionResume,/整理选题反馈/)
  assert.doesNotMatch(task.modelInput.introductionResume,/读书会/)
  const other = optimizeAnswer({question:'你的优先级是什么？',answer:'我会先看库存。',jd:'',introductionResume:resume})
  assert.equal(other.modelInput.introductionResume,undefined)
})

test('a saved scenario cannot turn a role expansion into another scenario or a procedural answer', async t => {
  const saved = '如果到货时间突然延迟，你会怎样重新安排补货？'
  const good = {question:'如何理解这个岗位与门店、仓配的分工？', focus:'岗位职责和协调边界。',
    script:'我理解区域运营负责把分散在门店的现场信息整理成可以共用的判断。门店了解顾客当时没有买到什么，仓储同事能够核实供货和配送节奏，区域团队将这些信息与经营记录对应起来，说明哪些问题值得优先投入。团队可以同时观察缺货和损耗，再结合一线的执行负担来衡量这项职责是否真正改善了经营。',
    checklist:[],sourceRefs:[0],followUps:[]}
  const {post,seen} = upstream(t, (data, attempt, instructions) => {
    assert.match(instructions, /Expand only role understanding/)
    assert.deepEqual(data.existingQuestions,[saved])
    if (!attempt) return {...good,question:'假设门店晚高峰突然缺货，应该先排查哪个环节？'}
    assert.match(instructions,/Replace the scenario/)
    return good
  })
  const result = await post('prepare/jd', { ...job, format:'spoken-v4', recipe:'role', expand:true, existingQuestions:[saved] })
  assert.equal(result.status,200)
  assert.equal((await result.json()).output.items[0].question,good.question)
  assert.equal(seen.length,2)
  const {roleUnderstandingCard}=await import('../server/coaching.mjs')
  assert.equal(roleUnderstandingCard({...good, followUps:[{question:'How would you fix a stockout at the store?'}]}, 'Store operations'), false)
  assert.equal(roleUnderstandingCard({...good, question:'你为什么想加入这个岗位？'}, '门店运营'), false)
  assert.equal(roleUnderstandingCard({...good, script:'我会先核对库存。然后我会检查到货记录。最后我会调整订单。'},'门店运营'),false)
})

test('career-planning questions receive all three horizons, and retired introduction durations generate only a two-minute script', async () => {
  const { coachedPreparation } = await import('../server/coaching.mjs')
  const motivation = coachedPreparation('motivation', {...job, format:'spoken-v4', recipe:'motivation', expand:true})
  const plan = samplePreparationContent('motivation','career',0)
  const card = { ...spoken, question: plan.question, script: plan.script, followUps:plan.followUps, sourceRefs:[0] }
  assert.ok(motivation.check(card))
  assert.equal(motivation.check({...card, followUps:[{question:'为什么想做区域业务运营？',answer:plan.script}]}), false)
  assert.equal(motivation.check({...card, script:plan.script.split('\n\n').reverse().join('\n\n')}), false)
  const regeneration = coachedPreparation('motivation', {...job, format:'spoken-v4', recipe:'motivation', selectedQuestion:plan.question})
  assert.equal(regeneration.modelInput.selectedQuestion, plan.question)
  assert.equal(regeneration.check({...card,question:'为什么申请区域运营？'}),false)
  assert.equal(motivation.check({...card, script:plan.script.split('长期来看')[0]}), false)
  for (const recipe of ['short','standard','long']) {
    const input = {...job, recipe, format:'spoken-v4', resume:{id:'r',text:'教育：本科学习统计学。实习期间曾核对零售门店的库存记录。'}}
    const alternate = coachedPreparation('intro',{...input,expand:true,existingQuestions:[introduction.question]})
    assert.match(alternate.instructions,/different focus from existingQuestions/)
    assert.deepEqual(alternate.modelInput.existingQuestions,[introduction.question])
    const intro = coachedPreparation('intro',input)
    assert.match(intro.instructions,/120-second/)
    const actionRef = intro.modelInput.passages.find(p=>p.text.includes('库存记录')).ref
    const shortIntro = {...spoken,question:introduction.question,script:'您好，我学的是统计学，想应聘仓库运营。我在实习时核对过零售门店的库存记录，练习了库存核查。在这个岗位上，我希望把这个做法用在核查到货凭据上。',sourceRefs:[actionRef],
      roleMatches:[{capability:'库存核查',application:'核查到货凭据',jdRef:0,resumeRef:actionRef}]}
    assert.ok(intro.check(shortIntro))
    assert.equal(intro.check({...shortIntro,script:'您好。'}),false)
    assert.equal(intro.check({...shortIntro,question:'请做个九十秒自我介绍。'}),false)
  }
})

test('a long early internship cannot crowd a later employer out of the introduction evidence', async () => {
  const {coachedPreparation} = await import('../server/coaching.mjs')
  const resumeText = ['教育：统计学本科。','实习经历','晴谷物流｜流程实习生｜2024.03—2024.06',
    ...Array.from({length:55}, (_,i) => '• 我核对了第' + i + '条签收记录。'),
    '泉湾零售｜库存实习生｜2024.07—2024.09','• 我核对库存差异并整理交接事项。'].join('\n')
  const task = coachedPreparation('intro',{...job,format:'spoken-v4',recipe:'long',resume:{id:'cv',text:resumeText},
    introCompetencies:[{name:'库存核查',jdQuote:'核查到货凭据',resumeQuote:'我核对库存差异并整理交接事项。'},
      {name:'未经证实',jdQuote:job.jd,resumeQuote:'我主导了该项目。'}]})
  const {internships, passages} = task.modelInput
  assert.deepEqual(internships.map(job=>job.employer),['晴谷物流','泉湾零售'])
  assert.match(passages[internships[1].refs[0]].text,/库存差异/)
  assert.deepEqual(task.modelInput.matchedCapabilities.map(p => [p.capability,passages[p.jdRef].text,passages[p.resumeRef].text]),
    [['库存核查','核查到货凭据','我核对库存差异并整理交接事项。']])
  const resumeRef = internships[1].refs[0]
  const proof = { capability:'库存核查', application:'和各班组核实收货登记', jdRef:0, resumeRef }
  const script = [
    '您好，我是统计学本科生，想应聘仓库运营。我对这份工作感兴趣，是因为一笔资产在记录上对不上时，最终需要有人拿着凭据去和经手的同事说清楚。核对账上的东西和跟人交接，在我看来是同一件工作里的两步。',
    '在泉湾零售实习时，我负责核对库存差异并整理交接事项。这段经历里，我想重点介绍库存核查。对我来说，核对的价值有两个落点，一个是知道账目哪里有出入，另一个是交接的人能找到这条差异、接着核实。把差异整理成交接事项，是我在这段实习里实际承担的工作，也是我能举出来说明自己如何做交接的例子。',
    '这和我理解的仓库运营工作很接近。如果入职后让我和各班组核实收货登记，我会先把到货凭据和登记记录放到一起，把对不上的内容单独列出来。如果要请同事复核，我会把自己已经看到的差异和还需要对方确认的事情分开说明。这样下一班接手时，就知道需要找哪一项凭据，也知道问什么。这正是我想在岗位上继续做扎实的事。谢谢。',
  ].join('\n\n')
  const draft = task.adapt({...spoken,question:introduction.question,script,roleMatches:[proof],sourceRefs:[]})
  assert.ok(task.check(draft),task.correction(draft))
  assert.deepEqual(draft.sourceRefs,[0,resumeRef])
  assert.deepEqual(task.project(draft).items[0].outline,[proof.application])
  assert.equal(task.check({...draft,script:script + '我的方案让销量提升了75%。'}),false)
  assert.equal(task.check({...draft,roleMatches:[]}),false)
  assert.equal(task.check({...draft,roleMatches:[{...proof,jdRef:resumeRef,resumeRef:0}]}),false)
  assert.equal(task.check({...draft,roleMatches:[{...proof,application:'未出现在口语稿里的职责'}]}),false)
})

test('an introduction keeps a work metric with its original duty, employer and unit', async () => {
  const {coachedPreparation} = await import('../server/coaching.mjs')
  const jd = '维护交接记录，跟踪漏填情况，希望漏填率下降25%。'
  const cv = '教育背景\n2026年毕业。\n实习经历\n暮原物流｜运营实习生\n• 我核对运单，漏填率下降12%。\n晴海仓储｜运营实习生\n• 我整理和交接库存记录。'
  const task = coachedPreparation('intro',{...job,format:'spoken-v4',recipe:'long',jd,resume:{id:'cv',text:cv}})
  const [logistics,warehouse] = task.modelInput.internships
  const application = '维护收货交接记录'
  const roleMatches = [{capability:'记录核查',application,jdRef:0,resumeRef:logistics.refs[0]}]
  const speech = '您好，我在2026年毕业，想应聘仓库运营。\n我在暮原物流核对运单，漏填率下降12%。这段经历让我熟悉记录核查。\n我希望把这个做法用于维护收货交接记录。'
  const draft = task.adapt({...spoken,question:'请用两分钟介绍自己。',script:speech,roleMatches,sourceRefs:warehouse.refs})
  assert.ok(task.check(draft),task.correction(draft))
  for (const unsupported of [speech.replace('12%', '25%'),speech.replace('12%', '12个百分点'),speech.replace('暮原物流', '晴海仓储')]) {
    assert.equal(task.check({...draft,script:unsupported}),false)
  }
})

for (const language of ['zh','en']) {
  test(language + ' repairs an obvious cross-module expansion before returning a motivation, scenario or case question', async t => {
    const zh = language === 'zh'
    const source = zh ? '我向门店和仓配核实交接清单，记录退回原因。' : 'I checked the handover list with stores and the warehouse and logged the reasons for rejected returns.'
    const story = {id:'handover', kind:'internship', title:'Handover', detail:source, quote:source}
    const context = {format:'spoken-v4', role:zh?'区域运营':'Regional operations', jd:zh?'协调门店与仓配交接。':'Coordinate handovers between stores and receiving.', experiences:[], expand:true}
    const modules = [
      ['motivation','motivation',zh?'请介绍一下你自己。':'Tell me about a time you reduced warehouse returns.',
        zh?'你对这个岗位最感兴趣的地方是什么？':'What part of this work do you find most interesting?',
        zh?'吸引我的是这份工作把岗位分析和现场协作联系在一起。我曾经向门店和仓配分别核对过一份交接清单，才弄明白同一个字段对两个团队为什么重要。我想继续做需要和一线同事一起核实判断的工作，把经营数据背后的实际情况讲清楚。':'I like how this work connects analysis with people on the shop floor. When I checked a handover list with both teams, I learned how differently they used the same information. I want to keep testing operating judgements with the colleagues who actually make the handover.'],
      ['scenarios','deliver',zh?'你如何理解这个岗位的主要职责？':'What are the main responsibilities of this role?',
        zh?'一张交接表在两个班次里的填法不同，怎样让两班的结果可比较？':'Two shifts use the same returns form differently. How could their results be compared?',
        zh?'我会先和两班同事核对一张真实的交接单，看看大家对哪些字段有不同理解。然后请收货同事说明哪些内容对复核必不可少，把容易混淆之处写进同一份样例。试用期间我会记录每个班次退回的原因和填写负担，再用相同时间范围比较变化。':'I would ask each shift to complete the same sample return so we could find out where interpretations differ. I would ask receiving staff to identify the fields they actually check, then issue a worked example for the ambiguous entries. During the trial we could compare rejection reasons over the same periods and ask about the effort required.'],
      ['cases','star',zh?'假设门店出现大面积缺货，你会怎么办？':'Why are you applying for this role?',
        zh?'当时你凭什么判断表单里的哪些字段应该保留？':'What led you to keep those particular fields?',
        inventoryAnswer(zh?'我在门店和值班同事核对交接单时，发现双方关心的字段不同。我得判断哪些字段会影响仓库对同一批记录的复核，再决定先看哪一行。':'I needed to decide which fields identified a single delivery and which described what happened to it after receiving.',language)],
    ]
    let active
    const { post, seen } = upstream(t, (_data, attempt, prompt) => {
      const [section,, wrong, right, script] = active
      if (attempt % 2) assert.match(prompt, /Replace the off-topic main question/)
      return {question:attempt % 2 ? right : wrong, script, focus:zh?'说明判断依据。':'Explain the reasoning.',
        sourceRefs:section === 'cases' ? [1] : [0], checklist:[],
        followUps:section === 'cases' ? [{question:'Which records?',answer:source},{question:'What was your contribution?',answer:source}] : [] }
    })
    for (const row of modules) {
      active = row
      const [section,recipe,,,script] = row
      const result = await post('prepare/'+section,{...context,recipe,...(section === 'cases' && {caseId:story.id,experiences:[story]})},language)
      assert.equal(result.status,200,section)
      assert.equal((await result.json()).output.items[0].script,script)
    }
    assert.equal(seen.length,6)
    const {offTopicExpansion} = await import('../server/coaching.mjs')
    assert.equal(offTopicExpansion('cases', zh?'如果重新做这个项目，你会怎样避免库存下滑？':'If sales dropped again on that project, what would you change?'),false)
    assert.equal(offTopicExpansion('motivation', zh?'讲一次让你想从事这份工作的经历。':'Tell me about a time that shaped your interest in this field.'),false)
  })
}

test('a mock reference can use a résumé result but its score cites only what was said in the current turn', async () => {
  const {coachedScore}=await import('../server/coaching.mjs')
  const input={format:'coached-v2',role:'Receiving associate',jd:'Inspect returned shipments.',question:'Which register helped here?',
    answer:'I kept the return log.',resumeEvidence:['I checked 12 records in the special handling register.'],
    priorTurns:[{question:'Suppose you had 950 records. How would you prioritize?',answer:'I would prioritize urgent returns.'}]}
  const task=coachedScore(input)
  const valid={scores:{relevance:3,structure:2,evidence:2,roleFit:3,clarity:3},sourceRefs:[0],
    intent:'Check which register the candidate used.',strength:'Named the return log.',weaknesses:[],
    suggestions:['Identify the field you checked.'],optimized:'I kept the return log. I checked 12 records in the special handling register.',tags:['experience']}
  assert.ok(task.check(valid))
  assert.deepEqual(task.project(valid).evidence,[input.answer])
  assert.equal(task.check({...valid,optimized:'I recorded 950 records in the register.'}),false)
})

test('review optimization and scored rewrites repair the concrete answer without swapping measures, owners, or projects', async t => {
  const question = '你在续费提醒项目做了什么，怎么判断最后的效果？'
  const answer = '我把即将到期的用户按使用频率分组，再分别写提醒文案。团队决定最终投放人群，我只负责分组和文案。提醒点击率提升了24%，续费转化率提升了11%。两项都按同一周统计，但没有单独测试文案的影响。'
  const good = '我负责把即将到期的用户按使用频率分组，并给两组分别写提醒文案。最终投放给谁，由团队决定。判断结果时我看两步：提醒点击率提升了24%，说明更多人愿意点进去；续费转化率提升了11%，才是后续购买的变化。两个数比较的是同一周，当时没有单独测试文案，所以我能说明这次项目的表现，不能把提升都算在文案上。'
  const bad = [
    ['我把用户按使用频率分组。提醒点击率提升了11%，续费转化率提升了24%。','named measure'],
    ['我独立负责整个续费项目。提醒点击率提升了24%，续费转化率提升了11%。','responsibility'],
    ['我通过数据驱动实现精准触达，形成闭环，持续优化。','measured results'],
    ['我按使用频率分组，为这场续费活动申请了57万元预算。','invented results'],
  ]
  for (const [wrong,reason] of bad) {
    for (const [route,format] of [['review/optimize','spoken-review-v2'], ['review/score','coached-v2'], ['review/score','legacy']]) {
      await t.test(format+' repairs '+reason, async context => {
        const {post,seen} = upstream(context, (_input,attempt,system) => {
          if (attempt) assert.ok(system.includes(reason),system.slice(-1000))
          const optimized = attempt ? good : wrong
          if (route==='review/optimize') return {optimized,basis:'documented'}
          if (format==='legacy') return {optimized,scores:score.scores,evidence:[answer],weaknesses:[],suggestions:[],missing:[],tags:['experience']}
          return {...score,optimized}
        })
        const unrelated = '我上一段在仓储公司负责库房盘点，项目预算57万元。'
        const response = await post(route,{format,question,answer,jd:'',experiences:[unrelated],resumeEvidence:[unrelated],
          priorTurns:[{question:'还有其他实习吗？',answer:unrelated}],conversation:[{when:'before',linked:false,question:'还有其他实习吗？',answer:unrelated}]})
        assert.equal(response.status,200)
        assert.equal((await response.json()).output.optimized,good)
        assert.equal(seen.length,2)
      })
    }
  }
})

test('a narrow follow-up may have a short substantive answer while pure jargon cannot replace a concrete case', async () => {
  const {optimizeAnswer} = await import('../server/coaching.mjs')
  const input={format:'spoken-review-v2',question:'具体核对哪一项？',jd:'',answer:'我把收货单的到仓日期和司机签收记录逐项对照，先查了日期错位的那批货。'}
  const task=optimizeAnswer(input)
  assert.ok(task.check({optimized:'我核对的是到仓日期。收货单和司机签收记录对不上时，我先查那批货。', basis:'documented'}))
  assert.match(task.correction({optimized:'我通过数据驱动持续优化，形成闭环。',basis:'documented'}),/concrete case/u)
  assert.match(task.instructions,/assessment’s strength as material to keep/u)
})

test('role-specific preparation waits for a real JD before calling the model', async t => {
  const {post,seen} = upstream(t, () => assert.fail('unexpected model call'))
  const response = await post('prepare/cases',{format:'spoken-v4',recipe:'star',role:'运营',jd:'  \n',caseId:experience.id,experiences:[experience]})
  assert.equal(response.status,400)
  assert.deepEqual(seen,[])
})

test('a project expansion drills the selected prior answer without requiring a fresh full STAR story', async () => {
  const { coachedPreparation } = await import('../server/coaching.mjs')
  const previousCaseAnswer = {experienceId:experience.id,question:'你怎样检查归档遗漏？',answer:'我先按同一收货批次对齐班次交接记录。'}
  const input = {...job, format:'spoken-v4', recipe:'star', caseId:experience.id, expand:true, previousCaseAnswer}
  const task = coachedPreparation('cases', input, 'zh')
  assert.equal(task.modelInput.previousCaseAnswer.answer, previousCaseAnswer.answer)
  assert.match(task.instructions,/one narrower follow-up/)
  const row = {...spoken, question:'为什么先看同一收货批次？',focus:'比较对象是否一致。',
    script:'同一批到货可能跨两个班次签收。按收货批次对齐，才能看出凭据确实漏了，还是被下一个班次收走。',
    followUps:[{question:'你怎么区分这两种情况？',answer:'我会再找接班同事核对实际签收单。'}]}
  assert.equal(task.check(row),true)
  const unrelated = {...input,previousCaseAnswer:{...previousCaseAnswer,experienceId:'elsewhere'}}
  assert.equal(coachedPreparation('cases',unrelated,'zh').modelInput.previousCaseAnswer,undefined)
  assert.equal(coachedPreparation('motivation',{...input,recipe:'motivation'},'zh').modelInput.previousCaseAnswer,undefined)
})

test('batch-format scenario preparation omits stories and uses only question titles from selected reviews', async t => {
  const {post,seen}=upstream(t, () => ({items:Array.from({length:3},(_,i)=>({question:'业务应对 '+i+'？',focus:'核实记录',outline:['核实批次'],script:'我会先核实批次。',followUps:[],missing:[],sourceIds:[],evidence:[],checklist:[]}))}))
  const answer=await post('prepare/scenarios',{...job,format:undefined,behavioralExamples:['old behavioral script'],
    experienceDetail:'old manuscript',history:[{id:'old',question:'如何核对？',answer:'old answer'}]})
  assert.equal(answer.status,200)
  assert.deepEqual(seen[0].experiences,[])
  assert.deepEqual(seen[0].history,[{question:'如何核对？'}])
  assert.doesNotMatch(JSON.stringify(seen[0]),/old behavioral script|old manuscript|old answer|按班组和收货批次核查交接凭据/)
})
