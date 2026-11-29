import { answerSkill } from './answer-skill.mjs'

// The request handler supplies language and JSON format for every provider.
export const spokenWriting = [
  'Write a finished first-person answer. Answer the question in the opening sentence; use short spoken paragraphs.',
  'For a real experience use first-person STAR: obstacle, personal objective, actions and observed result. Order distinct actions as 第一步、第二步、第三步 or First, next, finally. Explain what I decided and why. For scenarios give a proposed decision and how I would test it.',
  'Ground personal claims in candidate material. Keep metric units, period, baseline and denominator. Distinguish a proposal from an outcome. Omit missing facts; leave no blanks or coaching notes in the script.',
].join(' ')

export const assessmentRubric = [
  'Score the original spoken answer, citing its exact wording. Use 1–5 per dimension, 2/4 between anchors and null if unjudgeable.',
  'Anchors (1/3/5): relevance = off-topic / main ask / all key asks; structure = disjointed / understandable / reasoning and actions connect; evidence = assertion / example or method / verifiable evidence or testable plan; role fit = misunderstands duty / links to duty / applies it to a decision; clarity = unclear / understandable / precise and easy to restate.',
  'Assess the question the interviewer actually asked. For a why-role or why-company question, judge relevance and evidence by the specificity and credibility of the personal reason. A well-explained interest can stand alone. For a project or operating question, when the candidate already described a process or funnel, probe the unresolved causal link: which observation distinguishes two causes, which intervention follows, or how to distinguish a team result from the change being discussed. A missing software name, more metrics or a generic collaboration technique is a gap only if it matters to this question.',
  'Name a supported strength, the most consequential gap and one or two specific rehearsal actions. Do not infer vocal delivery, confidence or hiring outcomes from text.',
].join(' ')

export const managerQuestionStyle = 'Sound like someone sitting across the table. Ask one thing you actually want to know, using a short spoken question or invitation. A brief observation before or after it is fine. Two sides of the same comparison can belong together. Save separate requests about tools, metrics, obstacles or lessons for subsequent turns. Avoid giving the candidate suggested answers in the question.'

export const businessInterview = [
  'For a business round, speak as the hiring manager responsible for the outcome in this JD. Calibrate the decision to the role and seniority. An entry-level applicant can own a deliverable, make a recommendation and explain how a lead would use it. Adapt to a specified interviewer role, especially an HR round.',
  managerQuestionStyle,
  'Read the actual résumé for opportunities: when placements span disciplines, ask what draws the candidate to this job; when they say they identified a group, ask how they recognized someone in it; when they say “we”, ask which part of the work was theirs. Use the employer, assignment or term supplied for this candidate only where it makes the question clearer. Choose the most interesting gap rather than applying all these probes.',
  'An interviewer can ask whether they have done a kind of work and invite them to pick the example they know best. For company fit, start from what the candidate knows about this employer and which part of their background would help; only attribute company facts supplied in the input. A business case can open simply by handing over a relevant brief and hearing where they start. Let the candidate explain their judgment before asking what led to it. Keep the situation stable across follow-ups.',
  'For a consumer-brand job, ask how they studied competitors or shoppers, where a shopper decides, or which evidence would change a product or channel decision. Pick one. For motivation, their longer-term direction or a specific skill they still want to develop can be more revealing than another overview of strengths. Choose one that fits the JD. For other industries, use a decision from their own work. Leave generic framework recitations and the scoring criteria out of the interviewer’s voice.',
  'For a project question, identify one action or work product in this résumé and ask how the applicant produced it, used it, or decided it was good enough. For a business question, start from one responsibility of this job and ask for one everyday decision. Use the same competency lens as preparation and fresh words for simulated turns. Draw detail from the applicant’s own replies. Keep people, setting and conditions simple: skip staged dialogue, acting out a customer encounter, abrupt reversals and surprise budget or deadline changes.',
  'Make new case conditions explicitly hypothetical. Keep identities, historical events, budgets and outcomes grounded in the current input.',
].join(' ')

// Match only a clearly stated, narrow ask. Mixed questions keep the wider instructions.
const whyRole = /(?:为什么|为何|为啥).{0,15}(?:应聘|申请|投(?:递)?|加入|想(?:要)?(?:做|来|进|去)|愿意做|从事)|什么(?:让你想|吸引你)|(?:工作|岗位|职业|公司|平台).{0,12}(?:动力|驱动力)|(?:岗位|职位|工作|业务|项目|团队|行业|公司|平台).{0,16}(?:吸引你|有吸引力|感兴趣)|(?:申请|应聘|加入).{0,25}(?:原因|理由|动机)|\b(?:why (?:do|did|would) you (?:want|apply|pursue)|why (?:join|work (?:here|at)|are you (?:applying|interested))|what (?:draws|drew|attracts|attracted|interests|interested|motivates|motivated) you|what appeals to you|what (?:about|part of) .{1,38}(?:appeals|attracts|interesting|interests|enjoy))\b/iu
const asksForFitOrMethod = /(?:为什么|为何|为啥|凭什么).{0,12}(?:胜任|适合|录用你|选你|能做好)|(?:你的|哪些|什么).{0,6}(?:能力|优势|经历).{0,12}(?:适合|证明|匹配|胜任)|(?:你会|你打算|你准备|你是)(?:先)?(?:如何|怎么|怎样)|\b(?:why (?:should we hire|are you (?:a |the )?(?:good |right )?fit)|what (?:makes you|qualifies you)|how (?:would|did|will) you)\b/iu
const asksForCase = /(?:举|分享|讲讲|说说|结合|详细介绍).{0,8}(?:例子|案例|项目|各段|每段|经历)|(?:每段|各段).{0,12}(?:产出|贡献)|\b(?:give (?:me|us) an example|tell (?:me|us) about (?:a time|your (?:experience|projects?))|walk (?:me|us) through|with (?:a concrete|an?) example|using (?:an example|your experience))\b/iu
const roleReason = /(?:我.{0,12}(?:想|喜欢|愿意|选择|看重|感兴趣|希望|看中|更在意)|吸引我|让我.{0,10}(?:喜欢|感兴趣|想)|我的兴趣|我申请|我应聘|我投递)|\b(?:I(?:’d| would|’m| am)? (?:want|enjoy|like|value|prefer|care|applied|chose|drawn|interested)|draws me|appeals to me|interests me|attracts me|I’m interested|the appeal for me)\b/iu
const recountsWork = /(?:之前|曾经|此前|实习(?:期间|时)|我在.{0,16}(?:实习|负责|整理|调研|参加|参与|做过)|第一步|我叫)|\b(?:my name is|I (?:worked|managed|led|studied|interned|interviewed)|in my (?:previous|last|internship))\b/iu
const weakness = /不足|短板|弱点|缺点|欠缺|最缺|最需要提升|weakness|development area|need to improve/iu
const risk = /风险|隐患|可能.{0,8}(?:失败|出问题)|\b(?:risks?|could go wrong|failure modes?)\b/iu
const singleHorizon = /长期|长远|短期|中期|入职.{0,3}(?:前三个月|第一个月)|long[- ]term|short[- ]term|medium[- ]term|first (?:month|quarter)/iu
const multiHorizon = /短.{0,5}中.{0,5}长|长.{0,5}中.{0,5}短|短期.{0,12}长期|short.{0,20}long.term/iu
export function isSingleHorizon(question) { return singleHorizon.test(question) && !multiHorizon.test(question) }
export function isRoleReason(question, target = {}) {
  if (!question || asksForCase.test(question) || asksForFitOrMethod.test(question)) return false
  const names = [target.company, target.role].filter(name => typeof name === 'string' && name.trim()).map(name => name.trim().toLowerCase())
  const targetNamed = names.some(name => question.toLowerCase().includes(name))
  const namedAlone = question.toLowerCase().match(/^(?:那|所以)?(?:为什么(?:是)?|为何(?:是)?|why)\s*([^？?。！!.]+?)(?:呢|啊)?[？?。.]*$/iu)?.[1]?.trim()
  const mentionsWork = /应聘|申请|投递|加入|想来|从事|管培|培训生|岗位|职位|这份工作|这个工作|这类工作|这行|行业|职业|团队|公司|平台|选择我们|选择这里|为什么.{0,5}想做.{0,14}[？?]|\b(?:role|job|position|career|company|team|platform|organi[sz]ation|apply|applying|join|this work|work (?:here|in|at))\b/iu.test(question)
  if (/^(?:那|所以)?(?:为什么|为何|为啥)(?:是|选|选择)?(?:我们|这里)(?:呢|啊)?[？?。.]?$|^why (?:us|here)[?？.]?$/iu.test(question.trim())) return true
  const choice = question.match(/(?:为什么|为何|为啥).{0,8}(?:选择|看好|考虑)|\bwhy (?:do|did|would) you (?:choose|pick)\s+/iu)
  if (choice) {
    const object = question.slice(choice.index + choice[0].length).replace(/^(?:了|加入|申请|应聘|来|做|从事|to (?:join|apply to|work at) )/iu, '').trim().toLowerCase()
    if (names.some(name => object.startsWith(name)) || /^(?:(?:我们|咱们|贵司|贵公司|这里|这一行|这行)|(?:这|这个|这份|这家|这种|这类|这个方向的|区域)(?:业务)?(?:运营|岗位|职位|行业|工作|公司|平台|团队|职业)|(?:this|our|the) (?:role|job|position|career|company|team|platform|line of work)|us\b)/iu.test(object)) return true
  }
  return (targetNamed || mentionsWork) && (whyRole.test(question)
    || /(?:为什么是|为何是)(?:我们|这家|这个)|^why (?:this|our) (?:company|team|role|job|platform)[?？]/iu.test(question)
    || names.includes(namedAlone))
}

export const roleReasonBrief = 'This is a question about my personal reason for applying. Name the part of this role or employer that genuinely draws me, then explain what makes it satisfying, important or worth learning for me. For a company question, tie a supplied detail about its work, customers or platform to something I value. If company details are sparse, stay with the advertised opportunity. A brief documented observation can explain where an interest came from. An inferred rehearsal preference must stay in the present. Spell out what I would look forward to, whose feedback I would care about, or what I would genuinely want to understand, and why. Choose what fits this person. Express it in everyday words and use at most one detail from the posting. Leave out the catalogue of duties. Save operational trade-offs, comparisons, action plans and performance checks for questions that actually ask how to do the job. End in my own voice.'

export function exactQuestionBrief(question, target) {
  if (isRoleReason(question, target)) return roleReasonBrief
  if (weakness.test(question)) return 'Answer the specific development gap first. Say when it matters and what I do to improve or mitigate it. Use an observable check; avoid a disguised list of strengths.'
  if (risk.test(question)) return 'Name the risk, the mechanism that makes it plausible, the earliest observable signal and how the action would change. Focus on the risk actually asked about; use a personal story only if explicitly requested.'
  if (isSingleHorizon(question)) return 'Answer the requested time horizon directly. Describe a responsibility or outcome at that horizon and explain its significance. Mention an earlier step only if it clarifies how to get there.'
  return 'Read the precise question and any observations attached to it. Answer each requested part; leave adjacent topics for the next turn.'
}

// Exclude quoted research questions and the candidate's own rhetorical questions.
// A request addressed to the hiring team belongs only in the reverse-question exercise.
export function asksHiringTeam(answer) {
  const unquoted = answer.replace(/[“「‘"]([^”」’"\n]*)[”」’"]/gu, '')
  return unquoted.split(/(?<=[。！？.!?])|\n/u).some(sentence =>
    /(?:[?？]|吗[。.]?$|么[。.]?$)/u.test(sentence.trim()) &&
    /(?:请问|请教一下|想向(?:您|你们)了解|您(?:能否|是否|方便|可以|能不能|能|会|如何看待|怎么看)|(?:贵公司|贵司|贵团队|咱们团队|你们团队).{0,24}(?:最看重|如何评估|有(?:什么|哪些)|会怎么|是否|希望)|\b(?:could|can|would|will) you (?:please )?(?:tell|share|explain|describe|clarify)|\b(?:what|how|which) (?:are|is|does|would|do) (?:your (?:team|company)|you expect|you evaluate))/iu.test(sentence) &&
    !/(?:我会|我曾|当时|我通常|例如我会).{0,10}(?:问|请教)(?:过)?(?:客户|顾客|商家|同事|用户)|I (?:ask|asked|would ask) (?:the |a )?(?:customer|client|user|merchant|colleague)/iu.test(sentence))
}

// A candidate can enjoy an analytical decision. Flag an answer where executing a case
// takes over, even if a sentence near the end says the candidate enjoys the work.
const planStep = /我(?:更愿意|宁愿|倾向于?|会|将|打算)(?:先|优先)|我会(?:把|拿|比较|区分|对比|检查|核对|分析|评估|跟踪|验证|建立)|(?:第一|第二|第三)(?:步|，)|^(?:如果|假如|假设|若是?|否则).{0,100}(?:我会|我更倾向|优先|先|就|验证)|\b(?:I(?: would|[’']d| will) (?:first|start (?:by|with)|(?:then )?(?:check|compare|test|track|prioriti[sz]e|verify|segment))|(?:first|second|third)(?:ly)?[,，] (?:I|we)|if .{3,110}(?:then |I would |I[’']d ))/iu
const personalAppeal = /(?:我(?:自己|最|更|很|真正|特别|一直|尤其|也|比较|会觉得|觉得|都)*)(?:喜欢|享受|好奇|看重|在意|向往|感兴趣|有成就感|很有意思)|吸引我|让我.{0,12}(?:兴奋|开心|踏实|自豪|有劲|感兴趣|有成就感)|对我(?:来说|而言).{0,30}(?:有意思|有意义|重要|值得|满足|有成就感)|(?:成就感|满足感|动力|乐趣).{0,10}(?:来自|在于)|\b(?:I (?:really |particularly )?(?:enjoy|love|like|value|care about|find it rewarding)|draws me|matters to me|I find .{0,35} (?:rewarding|satisfying)|what I find (?:satisfying|rewarding)|gives me .{0,12}(?:satisfaction|purpose))\b/iu
function dominatedByPlan(answer) {
  const sentences = answer.trim().split(/[。！？!?；;\n]+|(?<=[a-z])\.\s+/iu).map(sentence => sentence.trim()).filter(Boolean)
  const steps = sentences.filter(sentence => planStep.test(sentence))
  if (!steps.length) return false
  const reasons = sentences.filter(sentence => personalAppeal.test(sentence) && !planStep.test(sentence))
  if (steps.length >= 2 && steps.length > reasons.length) return true
  return !reasons.length && planStep.test(sentences[0]) && !roleReason.test(sentences[0])
}
const vagueMotive = /岗位要求|这个岗位(?:可以)?让|共同成长|实现双赢|输出有价值.{0,4}建议|运营中的优化空间|这份工作让我|兴趣和.{0,5}优势|喜欢且擅长|提升.{0,6}运营效率|高度匹配|不断学习|发挥.{0,15}兴趣|推动问题解决|提出可行.{0,6}方案|业务判断力|提升自身|不断成长|成长空间|drive business impact|continuous growth|develop my skills|a great opportunity|the role (?:requires|allows)|continuous improvement/giu
function repeatsDuties(answer, jd = '') {
  const phrases = answer.match(vagueMotive)?.length ?? 0
  const terms = value => value.toLowerCase().match(/[a-z]{3,}|\p{Script=Han}{4,}/gu) ?? []
  const quotedDuties = jd.split(/[；;。.!?！？\n]/u).filter(duty => terms(duty).some(term =>
    /\p{Script=Han}/u.test(term) ? [...term].some((_, i) => i+4 <= term.length && answer.includes(term.slice(i,i+4))) :
    term.length > 6 && answer.toLowerCase().includes(term)))
  if (quotedDuties.length >= 3 && phrases >= 2) return true
  if (phrases < 3 && personalAppeal.test(answer)) return false
  return phrases >= 3 || phrases >= 2 && quotedDuties.length >= 2
}

// A clear résumé recital is repairable. Accept different valid ways of wording a reason.
export function questionFocusIssue(question, answer, target) {
  return isRoleReason(question, target) ? reasonForApplyingIssue(answer, target) : ''
}

export function reasonForApplyingIssue(answer, target) {
  if (dominatedByPlan(answer))
    return 'Answer the personal reason for applying. The draft mainly explains how to do the work. Replace the operating scenario with what attracts me to this work and why its day-to-day experience or direction matters to me.'
  if (repeatsDuties(answer, target?.jd))
    return 'This lists duties and generic benefits. Explain a personal reason for applying: what about the actual work interests me and why I find that part meaningful. A preference or a specific learning interest can stand on its own.'
  const firstSentence = answer.trim().split(/[。！？!?；;\n]|(?<=[a-z])\.\s+/iu)[0]
  const definesRole = /(?:岗位|职位|工作|角色)(?:的)?(?:主要|核心|日常)?(?:职责|任务|工作内容|负责)|\b(?:this (?:role|position|job) (?:is responsible for|involves)|the responsibilities include)\b/iu
  if (definesRole.test(firstSentence) && !roleReason.test(answer) && !personalAppeal.test(answer))
    return 'The draft describes the job. Give the personal reason for applying: what draws me to that work and why.'
  const fitSlogan = /(?:背景|经验|经历|能力|方向|所学|专业).{0,15}(?:高度|非常|十分|很)?(?:契合|吻合|匹配)|(?:契合|匹配).{0,15}(?:背景|经验|经历|所学)|(?:my|the) (?:background|experience|profile).{0,18}(?:aligns|match|fits)|(?:an? )?(?:perfect|strong|good) fit/iu
  const genericFit = fitSlogan.test(firstSentence) && !/(?:吸引我|我喜欢|我最想|我看重|我更在意|I (?:enjoy|value|care about)|appeals to me)/iu.test(firstSentence)
  if (genericFit || (recountsWork.test(firstSentence) && !roleReason.test(firstSentence) && !personalAppeal.test(answer)) ||
      (/(?:第一步|第二步|step one|step two)/iu.test(answer) && !roleReason.test(firstSentence)))
    return 'Lead with the role-specific reason for applying. Keep at most one brief supporting observation from the résumé and remove the chronology of placements or project steps.'
  return ''
}

// These are explicit acting instructions. An ordinary hypothetical assignment,
// a constrained choice or a job which involves customers is still an interview question.
export function stagedRolePlay(question) {
  const actItOut = /(?:现场|当场|现在)(?:给我)?(?:演一遍|演示一段对话|演一下这段|演一场)|(?:我(?:来扮演|扮演|来当|当)|(?:假设|就当|现在)我(?:现在)?是)(?:一(?:位|个)|你的?)?(?:顾客|客户|店员|经销商|购买者)|(?:let[’']s (?:do a )?role[ -]?play|(?:pretend|imagine) (?:that )?I(?: am|[’']m) (?:a |an |your |the )|I(?:[’']ll| will) play (?:a |an |your |the )(?:customer|buyer|shopper|retailer))/iu
  return actItOut.test(question)
}

// Preparation keys are shared with the browser; the canonical writing rules live on the server.
export const preparationSkill = (section, options) => answerSkill(({jd:'role', scenarios:'scenario'})[section] ?? section, options)

// The same rule applies to generated questions in a live turn and a reference dialogue.
// A question may end with a short observation, or ask for both sides of a single comparison.
export function isSingleManagerQuestion(value) {
  const question = value.trim()
  const numberedPrompt = /(?:^|\n)\s*(?:[1-9]\d*[.)、]|[（(][1-9]\d*[)）])\s*/u
  return /[\p{L}\p{N}]/u.test(question) && (question.match(/[?？]/gu)?.length ?? 0) <= 1 && !numberedPrompt.test(question) && !stagedRolePlay(question)
}

export const candidateReply = [
  'Write a directly speakable first-person reference answer at the candidate’s level. Lead with what the interviewer asked for: a preference and reason, a decision, an explanation, or the specific part I owned. For a narrow follow-up, stay with that single detail. For a broader story, explain why I chose the action, who used my work and the supported outcome. Use the candidate’s own wording when it carries the point.',
  'For a reason-for-applying question, explain what attracts me and why it matters to me. A short personal observation can support the reason. For a business case, choose an initial course, give the most important reason and say what observation would make me change it. State proposals conditionally. Distinguish evidence of attention from a business outcome and team results from individual contribution. Do not invent prior research findings, experiments, personal motives or customer quotes. Only add a supported résumé detail when it answers this particular question.',
].join(' ')

// Limit optional evidence from newer clients. An older client or missing résumé
// still gets a role- and answer-grounded interview.
export function interviewResumeEvidence(input) {
  return Array.isArray(input.resumeEvidence)
    ? input.resumeEvidence.filter(value => typeof value === 'string' && value.trim()).slice(0, 16).map(value => value.trim().slice(0, 700))
    : []
}

// Existing preparation is context for choosing a skill, never a source of candidate facts.
export function preparedQuestions(input) {
  return Array.isArray(input.preparedQuestions)
    ? input.preparedQuestions.filter(q => typeof q === 'string' && q.trim() && q.length <= 3000).slice(0,35)
    : []
}

export const questionKey = value => value.normalize('NFKC').toLowerCase().replace(/[^\p{L}\p{N}]/gu, '')
