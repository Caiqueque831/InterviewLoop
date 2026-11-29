import { answerSkill } from './answer-skill.mjs'

const career = /离(?:职|开)|跳槽|变动|稳定性|[几多两一二三四五六七八九十\d]+段(?:实习|工作|经历)|(?:切换|更换|频繁换|换过|转向).{0,8}(?:实习|公司|工作|方向)|(?:主动|被动)(?:调整|离开)|实习到期|留任|转正|why.{0,24}(?:leave|left|switch)|job.hopp|short (?:tenure|stint)|career (?:move|change)|switch.{0,16}(?:role|internship)/iu
const agencyQuestion = /(?:主动|你自己.{0,4}(?:决定|选)).{0,120}(?:被动|(?:实习|合同|项目)到期|外部(?:因素|安排))|被动.{0,120}主动|(?:your (?:decision|choice)|deliberate|voluntary|by choice).{0,100}(?:circumstances|forced|contract|ended|assigned)|(?:forced|circumstances).{0,100}(?:choice|deliberate)/iu

// Limit deterministic grounding checks to clear career statements. A proposed
// next step, an interviewer's suggestion, or taking initiative on a project
// does not establish why a placement ended.
function agency(value) {
  const negativePassive = /(?:并?不是|并非|而非|而不是)(?:(?!主动|被动)[\p{L}\p{N} ]){0,25}被动|\bnot (?:being )?forced\b/iu
  const negativeActive = /(?:并?不是|并非|而非|而不是)(?:我(?:自己)?的?)?主动|not (?:a )?(?:voluntary|deliberate|my choice)/iu
  const text = value.replace(negativePassive, '主动调整').replace(negativeActive, '被动调整')
  const active = /(?:主动(?:的|调整|探索|转|选|申请|换|离开|寻求|争取|规划|决定|做的选择)|出于(?:我)?自己(?:的)?意愿|(?:我(?:自己)?)?自愿(?:的|选择|申请|离开))|(?:我|我自己|自己)(?:的(?:决定|选择)|决定(?:去|转|换|申请|离开)|选(?:的|择了(?:转|去|换|申请|离开)))|(?:^|是|算|更偏)主动(?:[。！?，,\s]|$)|(?:by choice|my (?:own )?(?:decision|choice)|I (?:deliberately|actively) (?:chose|sought|applied|moved|switched)|I (?:chose|decided) to (?:leave|move|switch|pursue)|(?:deliberate|intentional|voluntary) (?:moves?|changes?|choices?|decisions?|shifts?)|(?:was|were) (?:deliberate|intentional|voluntary)|I initiated (?:the|these|both) (?:moves?|changes?))/iu.test(text)
  const passive = /被动(?:的|调整|选择|离开|变动|转|换|接受)|(?:^|是|算|更偏)被动(?:[。！?，,\s]|$)|被(?:安排|迫)(?:离开|转|换|调整)|(?:I was (?:forced|assigned) to|driven by (?:circumstances|the (?:contract|placement))|outside my control)/iu.test(text)
  return active && passive ? 'mixed' : active ? 'active' : passive ? 'passive' : ''
}

const departureEvents = [
  /(?:实习|合同|合约|项目)(?:期|是|已经|都是|都)?(?:期满|到期|自然结束|结束了)|(?:contract|internship|placement) (?:ended|expired)/iu,
  /返校|回校|学业安排|毕业答辩|returned to (?:school|university)/iu,
  /(?:没有|没能|未获|未能|无法)(?:得到|得|拿到|收到|获得)?(?:转正|留用|留任)|(?:no|without a) (?:return|full.time) offer/iu,
  /家庭原因|个人健康|薪资待遇|被裁|裁员|家庭变故|laid off|family reasons/iu,
]

export function careerDecision(input, conversation, facts, current) {
  const binary = agencyQuestion.test(input.question) && (career.test(input.question) || /实习|换岗|转行|求职|调岗|轮岗|几次(?:选择|调整)|(?:internships?|placements?|roles?|moves?|jobs?|stints?)\b/iu.test(input.question + ' ' + input.answer))
  const applies = binary || career.test(input.question)
  const relevant = conversation.filter(turn => turn.linked || career.test(turn.question) || agencyQuestion.test(turn.question)
    || career.test(turn.answer) || /^(?:其实|主要|这几次|这些|总体|整体|当时|确实|是的|都是|是|我|自己|，|,|\s){0,6}(?:主动选择|主动选的|自己决定|更偏主动|主动探索|被动调整)/u.test(turn.answer)
    || /(?:我(?:再)?(?:纠正|澄清|补充)一下|to clarify|to correct|what I meant)/iu.test(turn.answer))
  const replies = [...relevant.filter(row => row.when === 'before').map(row => row.answer), input.answer,
    ...relevant.filter(row => row.when === 'after').map(row => row.answer)]
  const documented = replies.map(agency).findLast(Boolean)
  const candidateSources = [input.answer, ...conversation.map(row => row.answer), ...facts]
  const reasons = [...replies, ...facts].join('\n')
  return { binary, objection(row) {
    if (!applies) return ''
    const opening = row.optimized.trim().split(/[。！？!?\n]|\.\s/u, 1)[0]
    const position = agency(opening)
    if (current && binary) {
      if ((documented === 'active' || documented === 'passive') && position !== documented)
        return 'Answer the forced choice in the first sentence. Use the candidate’s latest explicit clarification, including a correction in a later turn. State the documented position and explain the actual sequence of roles and why that direction makes sense.'
      if (documented && row.basis === 'inferred' && !row.decisionQuote?.trim())
        return 'A candidate reply supplies the decision. Quote that reply in decisionQuote and use its position; distinguish any inferred rationale separately through basis.'
      if (!position && !departureEvents[0].test(opening))
        return 'Choose one position in the opening sentence and explain it. For a documented mixed answer, distinguish the moves. If the actual reason is unstated, use one inferred reference interpretation of the direction and mark basis as inferred.'
      const quote = row.decisionQuote?.trim()
      if (quote && !candidateSources.some(reply => reply.includes(quote)))
        return 'decisionQuote must be an exact quotation from a candidate answer or résumé. Never use an interviewer question, scoring feedback, or a fabricated quote.'
      if (!quote && row.basis !== 'inferred')
        return 'Set basis to inferred when no exact candidate statement supports this historical choice. Give a single plausible interpretation of the career direction without inventing a past event.'
      if (quote && position && agency(quote) && agency(quote) !== 'mixed' && position !== agency(quote))
        return 'The opening position conflicts with its cited candidate statement. Use the position in the candidate’s latest clarification.'
      if (!documented && !quote && /我(?:当时|每次|当初)?(?:主动(?:辞职|辞掉|离职|离开)|是因为.{0,26}才(?:换|离开))|(?:I resigned|I quit|I left because)/iu.test(row.optimized))
        return 'A reference interpretation can choose a direction, but cannot assert an unrecorded resignation or historical motive. State how I see the sequence of roles and give a reason grounded in the work.'
      if (row.optimized.trim().length - opening.length < 8 && !/因为|所以|为了|\bbecause\b/iu.test(opening))
        return 'Explain why the selected position fits. Connect the decision to an actual change of responsibilities as well as naming the choice.'
    }
    // Even an explicitly labelled practice interpretation cannot invent a
    // contract, layoff, family event or offer. Negated alternatives are fine.
    const asserted = row.optimized.replace(/(?:并?不是|并非|而不是|而非)(?:因为)?[^。！？；，,\n]{1,35}/gu, '')
    if (departureEvents.some(reason => reason.test(asserted) && !reason.test(reasons)))
      return 'A personal departure circumstance was invented. Remove the undocumented external event. Use a specific responsibility and a reasoned interpretation of what connects the moves.'
    if (row.basis !== 'inferred' && agency(asserted) && !agency(reasons) && !documented
      && !(current && row.decisionQuote && agency(row.decisionQuote) && candidateSources.some(reply => reply.includes(row.decisionQuote))))
      return 'A personal departure decision was asserted without candidate evidence. Where it is unknown, mark one practice interpretation as inferred and reason from the actual work.'
    return ''
  } }
}

const editorial = [
  /^(?:优化(?:后的)?(?:回答|稿)|参考(?:答案|回答|稿)|示范(?:作答|答案|回答)|答题思路|我的建议|你可以这样(?:说|讲)|here(?:’|')s (?:a|one) (?:sample|way)|(?:sample|suggested|optimized|reference) answer)\s*[：:\n]/iu,
  /(?:你|您)(?:应该|可以这样回答|可以这样说)|(?:建议你|建议您|面试时可以这样|可以回答为)|(?:the candidate should|you should (?:say|answer)|you can (?:say|answer))/iu,
  /(?:我会|我可以|我将)(?:按(?:照)?|根据|结合)(?:每段|各段|具体|实际|真实|当时)(?:情况|经历|原因|事实)?.{0,15}(?:说明|解释|回答|补充)|(?:如果|若)(?:是|因为)(?:实习|学业|个人|项目|合同|到期|返校)[^。！？]{0,48}(?:就|则)(?:说|讲|解释|说明)|depending on (?:the|my) actual reason|I (?:would|will) (?:explain|answer|describe) (?:each|the reasons?) (?:one by one|separately|according to|based on the actual)/iu,
  /(?:原文|原回答|原始材料|提供的材料|给出的信息|现有(?:记录|材料|信息)|已有材料|给定材料|所给材料|现有证据|面试记录|面试纪要|纪要|逐字稿|对话记录)(?:中|里|来看|显示|没有|没|并未|并没有|不足|只能|未提|无法|仅|能证明|支持)|(?:根据|基于|从)(?:目前|这份|所给|现有|已有|提供的)(?:简历和)?(?:材料|信息|证据|记录)|(?:我没有依据|无法从.{0,9}(?:确定|确认|推断)|无法(?:核实|确认)(?:是主动|每段|离职原因))|(?:the (?:available|provided|supplied|original) (?:materials?|evidence|record|transcript|information)|(?:the|my) transcript (?:does not|doesn.t|only|doesn’t)|there is (?:not enough|insufficient) information to (?:tell|determine))/iu,
  /(?:如果|若)(?:是|属于|当时是)?主动[^。！？]{0,60}(?:如果|若|如果是|或是)被动|(?:主动|被动)(?:的话|就说).{0,100}(?:被动|主动)(?:的话|就说)|(?:option|版本|选项|方案)\s*[AB一二][：:]/iu,
]
export const containsEditorial = value => editorial.some(rule => rule.test(value))

// A review edits a particular answer. Its useful detail belongs to the speaker, even when the structure changes.
const projectReview = [
  answerSkill('review'),
  'Edit the actual answer, not an ideal biography. Before drafting, identify the point of this question and the useful evidence already in the candidate’s words: the case, what I decided, the actions or comparison I used, who owned the other decisions, what changed and what the evidence can establish. Carry that reasoning into the spoken version.',
  'Use the assessment’s strength as material to keep. Repair the most consequential weakness or suggestion by actually giving the missing explanation: connect the observation to a decision, make an action tangible, distinguish individual work from the team outcome, or qualify a measurement. A smoother opening, a shorter summary or a string of business terms alone is not an improvement. If the original is strong, retain its useful sequence and examples and polish the part that is hard to follow.',
  'If the candidate already explains two approaches, audiences, stages or metrics that matter to the question, retain the distinction and the evidence for each. Attach every number to its original measure, scope, unit, comparison and project. Use résumé excerpts or other candidate replies only for the same case and claim, or clearly introduce a separate example when asked. Never transfer results, responsibilities or actions from another job. An interviewer’s premise, feedback or JD is not a personal achievement.',
  'Before writing, select which original observation, comparison or piece of dialogue makes the answer credible. Keep that detail and show the decision it supports. For a retention question, for example, the useful comparison may be the first product demonstration rather than the opening seconds. Explain how to align the comparison, what difference would matter and what inference the data can support. Use the mechanism relevant to this candidate; never import the illustration as their experience.',
  'Use ordinary first-person speech and natural paragraph breaks. Explain a term by saying what I looked at or changed and how that affected the next decision. Keep a focused follow-up focused. For a broad project answer keep enough of the original story to support an exchange. Expand a thin answer with a reason or a conditional next step where helpful. Never invent an observed result to fill a gap.',
].join(' ')

// If the original answer wandered into solving a case, keeping that detail would preserve
// the mistake. For a reason-for-applying question, keep the speaker’s stated reasons instead.
export function reviewRewriteWorkflow(roleReason) {
  if (!roleReason) return projectReview
  return answerSkill('review', {roleReason:true}) + ' Keep the candidate’s own values, interests and career direction where stated. If the original answer mainly describes a method, retain only an observation that explains what drew the speaker to the work. Turn the rest into a direct personal reason for making this choice. Ground employer details in the supplied material. Keep factual evidence and a proposed rehearsal preference distinct.'
}

// Only bind rates to explicitly named measures. An unlabeled number or a proposed target is not
// proof of a contradiction. English and Chinese labels share keys so translated answers work too.
const measures = [
  ['clickRate', '点击率|click[- ]through rate|click rate|CTR'],
  ['enrolments', '开通量|开通人数|开通数|sign[- ]ups|membership activations'],
  ['conversion', '转化率|conversion rate'],
  ['visits', '访问量|到访量|visits'],
  ['engagement', '互动率|engagement rate'],
  ['completion', '完成率|completion rate'],
  ['dropoff', '流失率|drop[- ]off rate|abandonment rate'],
  ['retention', '留存率|retention rate'],
  ['stockout', '缺货率|stockout rate'],
  ['coverage', '覆盖率|coverage rate'],
  ['response', '回复率|响应率|response rate'],
]
const rateBindings = measures.map(([id, name]) => [id, new RegExp('(?:' + name + ')\\s*(?:(?:相对|同比|环比|较之前|较上期|rose|grew|increased|decreased|fell|dropped|was|is|by|to|上涨|提高|提升|增长|下降|降低|减少|增加|达到|达|为|是|了|至|到)\\s*)*(\\d+(?:\\.\\d+)?)\\s*(%|个百分点|percentage points?\\b|percent\\b)', 'giu')])
function measuredRates(value) {
  const result = new Map()
  for (const [id, pattern] of rateBindings) {
    const matches = [...value.normalize('NFKC').matchAll(pattern)]
    if (matches.length) result.set(id, matches.map(([,number,unit]) => Number(number) + (/点|points/iu.test(unit) ? 'pp' : '%')))
  }
  return result
}

const soleOwner = /我(?:个人|自己)?(?:独自|独立|全权)(?:主导|负责|完成|决定)(?:了)?(?:整个|全程|全部|所有)|我(?:一人|一个人)(?:主导|负责|完成)(?:了)?(?:整个|全部)|\bI (?:single[- ]handedly (?:led|delivered|ran)|was solely responsible for|owned the entire)\b/iu
const slogans = /(?:数据驱动|赋能|精准触达|精细化运营|持续优化|形成闭环|提升(?:整体)?(?:效果|效率)|优化策略|创造价值|drive (?:results|impact)|data[- ]driven|optimi[sz]e (?:the )?(?:strategy|performance)|deliver value|close the loop|stakeholder alignment)/giu
function sharesSpecificWording(source, speech) {
  // Detect clear losses only. A legitimate paraphrase can use different words for the same action.
  const clean = value => value.toLowerCase().replace(slogans, ' ').replace(/[^\p{L}\p{N}]+/gu, ' ')
  const original = clean(source)
  return (clean(speech).match(/[a-z]{4,}|\d+(?:\.\d+)?|\p{Script=Han}{3,}/gu) ?? []).some(word => {
    if (!/\p{Script=Han}/u.test(word)) return original.includes(word) && !/^(?:with|that|this|from|would|through|work|used|team|have|will|make|were|there|here|helped|which|what|your|about|they|more|some|first|project|worked|their|then|after|before|looked)$/u.test(word)
    for (let i = 0; i <= word.length - 3; i++) if (original.includes(word.slice(i, i+3))) return true
    return false
  })
}

// Optional excerpts can clarify this turn, but a percentage from an unrelated project is not its evidence.
export function reviewMeasurementEvidence(question, answer, related, supplemental) {
  const topic = question + '\n' + answer
  const passages = [answer, ...related, ...supplemental.filter(value => sharesSpecificWording(topic, value))]
  return passages.flatMap(passage => passage.split(/[。；;！？!?\n]|(?<=[a-z])\.\s+/iu)
    .map(sentence => sentence.split(/(?:假设|如果(?=[^。！？]{0,50}(?:我会|我们会|我将|可以尝试))|我会|我将|\bif\b(?=.{0,80}\b(?:would|could)\b)|\b(?:would|could|plan to)\b)/iu)[0])).join('\n')
}

// Guard the direction of an edit. Owning an action and leading the whole initiative
// are different facts; an improvement in a funnel metric does not establish long-term quality.
function inflatedClaims(speech, source) {
  const repairs = new Set()
  const leadership = /我(?:在[^。！？,，]{0,35})?(?:(?:个人|曾经?|具体|主要|还|也|则)\s*)*(?:主导|牵头|全权负责)|\bI (?:personally |also )?(?:led|spearheaded|headed up)\b/iu
  if (leadership.test(speech) && !leadership.test(source) && /我.{0,40}(?:参与|配合|协助)|\bI (?:helped|supported|assisted|participated|contributed)/iu.test(source))
    repairs.add('Restore the documented scope of responsibility. The candidate participated and took particular actions; the original does not say they led the analysis or initiative. Name the personal action without upgrading the title or ownership.')
  const impacts = [
    /(?:招商|商家|线索|入驻|获客)(?:的)?质量|quality of (?:the )?(?:merchants|leads|recruitment)|(?:merchant|lead) quality/iu,
    /(?:客户|用户|商家)(?:的)?(?:满意度|忠诚度)|(?:customer|user|merchant) (?:satisfaction|loyalty)/iu,
    /审核(?:所需)?(?:时长|时间|周期)|(?:review|approval) (?:time|cycle|turnaround)/iu,
  ]
  for (const segment of speech.split(/[。；;！？!?\n]|(?<=[a-z])\.\s+/iu)) {
    if (/(?:如果|会先|我会|下一步|希望|目的是|可(?:以|能)|有助于|以便|要看|待验证|\b(?:if|would|could|hope|aim|might|can|may)\b)/iu.test(segment)) continue
    const change = '(?:提高|提升|改善|缩短|增强|降低|上升|下降|improved|increased|reduced|shortened|strengthened|rose|fell)'
    for (const outcome of impacts) {
      const term = '(?:' + outcome.source + ')'
      const assertion = new RegExp(change + '[^，,。；;!?！？]{0,22}' + term + '|' + term + '(?:明显|显著|也|得到|有所|大幅| was | has | had been | )*' + change, 'iu')
      if (!assertion.test(segment)) continue
      const known = source.split(/[。；;！？!?\n]|(?<=[a-z])\.\s+/iu).some(fact =>
        assertion.test(fact) && !/(?:希望|旨在|目的是|为了|可(?:以|能)|未来|\b(?:would|aim|hope|could|might)\b)/iu.test(fact))
      if (!known) repairs.add('Remove the unsupported qualitative outcome. Keep the measured change or delivered work. Describe merchant quality, satisfaction or elapsed review time as a possible future check only when pertinent.')
    }
  }
  return [...repairs].join(' ')
}

export function answerFidelityIssue(speech, original, question, clarifications = '') {
  const facts = [original, clarifications].join('\n')
  const inflation = inflatedClaims(speech, facts)
  if (inflation) return inflation
  const candidateRates = measuredRates(facts)
  const proposed = /(?:如果|假如|假设|计划|目标是|我会|我将|\bif\b|\bwould\b|\baim to\b|\btarget\b)/iu
  for (const sentence of speech.split(/[。！？!?；;\n]|(?<=[a-z])\.\s+/iu)) {
    const [claim] = sentence.split(proposed)
    for (const [id, rates] of measuredRates(claim)) {
      const known = candidateRates.get(id)
      if (known && rates.some(rate => !known.includes(rate) && [...candidateRates.values()].some(other => other.includes(rate))))
        return 'Restore the original number, unit and named measure together. Do not transfer a percentage between metrics or projects; preserve what each result actually measured.'
    }
  }
  if (soleOwner.test(speech) && !soleOwner.test(facts) && !/(?:没有|并非|不是|并未|没)(?:由)?我(?:个人|自己)?(?:独自|独立|全权)|I (?:did not|didn.t) (?:own|lead)/iu.test(speech))
    return 'Keep the candidate’s actual scope of responsibility. Describe their personal action and the team’s result separately. Sole ownership of the entire project is unsupported.'
  const asksOwnership = /(?:哪些|哪部分|哪些环节|哪一块|谁).{0,16}(?:负责|团队|贡献|决定|拍板)|个人.{0,12}团队|团队.{0,12}个人|who (?:owned|decided|approved)|yours.{0,15}team|your contribution.{0,25}team/iu.test(question)
  const otherOwner = /团队|同事|主管|经理|负责人|客户|品牌方|业务方|对方|\b(?:team|manager|colleague|lead|client|partner)s?\b/iu
  if (asksOwnership && /我|\bI\b/iu.test(original) && otherOwner.test(original) && !otherOwner.test(speech)
      && !/(?:我(?:只|仅|没有|不负责)|由.{1,16}(?:决定|执行|负责)|\bI (?:only|didn.t|wasn.t|did not|was not)\b)/iu.test(speech))
    return 'The question asks who owned the work. Retain the personal contribution and the handoff or decision another person owned, using the original division of work.'
  const asksResults = /效果|结果|成效|指标|数据说明|数据表现|outcomes?|impact|results?|metrics?|how (?:well|effective)/iu.test(question)
  if (asksResults && measuredRates(original).size >= 2 && !/[\d％%]|[一二两三四五六七八九十]成|百分之|百分点|percent|percentage points?|one (?:fifth|quarter|third|half)|double|一半/iu.test(speech))
    return 'The candidate gave measured results relevant to this question. Keep the useful figures and distinguish what each measured instead of replacing their results with a general success claim.'
  // When the original explicitly separates a team metric from the effect of one change, the rewrite must
  // carry that limit along with the figure. It may still add a better way to measure the individual change.
  const separatesImpact = /(?:团队|整段|整个|整体|期间).{0,35}(?:结果|业绩|成绩|表现|变化)|(?:结果|业绩|成绩).{0,25}(?:整段|整体|团队)|\b(?:team[- ]wide|campaign[- ]wide|whole campaign|team(?:’s|'s)? (?:results?|outcomes?))\b/iu
  const attributesToEdit = /(?:这次|这版|单次|这项).{0,12}(?:改稿|调整|改动|修改|修改开场)|\b(?:this|single|individual) (?:edit|change|revision)\b/iu
  const limitsAttribution = /团队|期间|整体|整段|归因|不能.{0,14}(?:证明|算|归)|单独.{0,12}(?:比较|评估|验证)|\b(?:team|overall|period|attribute|attribute[d]?|isolate|separately|cannot conclude)\b/iu
  if (asksResults && separatesImpact.test(facts) && attributesToEdit.test(facts) && candidateRates.size
    && measuredRates(speech).size && !limitsAttribution.test(speech))
    return 'Retain the original attribution boundary: the observed rate belongs to the whole team or period. Explain how the individual change could be tested before claiming its effect.'
  const sameScript = /\p{Script=Han}/u.test(original) === /\p{Script=Han}/u.test(speech)
  if (sameScript && (speech.match(slogans)?.length ?? 0) >= 2 && /[。！？.!?；;，,]\s*\S/u.test(original) && !sharesSpecificWording(original, speech))
    return 'Restore the concrete case, decision and actions already in the answer. Explain what was compared or changed and what it showed. General business slogans cannot replace the candidate’s evidence.'
  return ''
}
