import { dutyPassages } from '../src/competencies.mjs'
import { outsideRecordedResult, qualifiedCaseResult, casePartInstructions, whyPartInstructions, preparationWire, renderPreparationScript, inventedWhyFollowUp } from './preparation-script.mjs'
import { twoMinuteLabel } from '../src/introduction-timing.ts'
import { marketTopic, marketAnswer } from './public-market.mjs'
import { hasResumeAction, resumePoints } from '../src/resume-points.mjs'
import { expansionBriefs, introductionWorkflow, recipes, sectionApproaches } from '../src/coaching-recipes.ts'
import { claimedNumbers, deepDiveIssue, personalRemitIssue, progressiveProbes, unsupportedOutcomeClaim } from './experience-deep-dive.mjs'
import { assessmentRubric, managerQuestionStyle, candidateReply, interviewResumeEvidence, stagedRolePlay, preparationSkill, roleReasonBrief, exactQuestionBrief, questionFocusIssue, reasonForApplyingIssue, isSingleHorizon, isRoleReason, asksHiringTeam } from './interview-writing.mjs'
import { isReverseReviewQuestion, isSelfIntroduction } from '../src/review-direction.ts'
import { answerFidelityIssue, careerDecision, containsEditorial, reviewMeasurementEvidence, reviewRewriteWorkflow } from './review-writing.mjs'
import { array, choice, object, short, text } from './ai-schema.mjs'

const caseKinds = new Set(['internship', 'project', 'achievement'])
const str = value => typeof value === 'string' && Boolean(value.trim())
const markers = /【[^】]*(?:请补充|待补|填写|补充你的|占位)[^】]*】|\[[^\]]*(?:insert|fill in|your example|placeholder|请补充|待补|填写)[^\]]*\]|(?:^|\s)(?:TBD|TODO)(?:\s|$)|(?:请补充(?:你|具体|真实)|请自行补充|此处填写)/iu
const speakable = value => str(value) && !markers.test(value)
const strings = value => Array.isArray(value) ? value.filter(str) : str(value) ? [value] : []
const normalizeRefs = value => [...new Set((Array.isArray(value) ? value : value == null ? [] : [value]).map(ref =>
  typeof ref === 'string' && /^\d+$/.test(ref.trim()) ? Number(ref) : ref))]
const rubricTags = ['motivation', 'experience', 'business', 'data', 'communication']
// Check stated measurements in a spoken claim. A proposed experiment can specify a new target or sample size.
const normalizeNumbers = value => value.normalize('NFKC').replace(/(?<=\d),(?=\d{3}(?:\D|$))/gu, '')
function unsupportedMeasurement(script, source) {
  const original = normalizeNumbers(source)
  const allowed = new Set(claimedNumbers(original))
  const units = /(?:[%$£€¥]|(?:SGD|USD|RMB)\s*\d|\d\s*(?:个|次|场|条|家|位|人|单|万|元|倍|份|天|周|月|年|hours?|days?|weeks?|months?|years?|customers?|clients?|orders?|merchants?|stores?|percent|points?|records?|samples?|people))/iu
  return normalizeNumbers(script).split(/[。；;！？!?\n]|(?<=[a-z])\.\s+|[，,]\s*(?=(?:但|不过|而|实际上|上次|去年|此前|当时|结果是|but |in fact|last year|in the previous))/iu).some(part => {
    // A future proposal at the end of the sentence must not hide an unsupported past achievement at its start.
    const [retrospective] = part.split(/(?:如果|假如|假设|我会|我将|计划|建议|目标是|\b(?:if|would|could|plan to|would aim)\b)/iu)
    return (units.test(retrospective) || /百分之|个百分点/u.test(retrospective)) && claimedNumbers(retrospective).some(value => !allowed.has(value))
  })
}
const passageIndex = max => ({ type: 'integer', minimum: 0, maximum: Math.max(0, max - 1) })

// Every selectable citation maps to an unmodified slice of its source. Keep decimals, dates and abbreviations intact.
function excerpts(value, max = 20) {
  if (!str(value)) return []
  const rows = value.match(/[^。！？!?；;\r\n]+[。！？!?；;]*|[！？!?]+/gu) ?? []
  return rows.flatMap(row => row.trim().match(/[\s\S]{1,450}/gu) ?? []).map(row => row.trim()).filter(Boolean).slice(0, max)
}

const questionKey = value => value.normalize('NFKC').toLowerCase().replace(/[^\p{L}\p{N}]/gu, '')

const applicantPrompts = [
  /(?:如果你(?:加入|入职|接手)|假设你负责|你(?:为什么|为何)(?:选择|申请)(?:这个岗位|我们公司)|你如何证明|你认为自己|结合你的经历|请介绍你自己)/u,
  /\b(?:tell me about a time|if you (?:joined|were hired)|why are you applying|why do you want this role|walk me through your (?:résumé|resume))\b/iu,
]

export function interviewerQuestions(input, recipe) {
  const one = Boolean(recipe)
  const previous = new Set(strings(input.existingQuestions).map(questionKey))
  const min = input.expand ? 6 : 3
  const max = input.expand ? 8 : 5
  function objection(output) {
    const seen = new Set(previous)
    for (const question of (one ? [output.question] : output.questions)) {
      if (!speakable(question) || !/^[^？?]*[？?]$/u.test(question.trim()) || /(?:^|\n)\s*(?:答：|回答[：:]|answer:)/iu.test(question))
        return 'Write a short, complete question with a question mark.'
      if (applicantPrompts.some(pattern => pattern.test(question)))
        return 'Reverse the speaker direction. The applicant asks the hiring team about its actual priorities, current challenges or growth opportunities. Never quiz the applicant.'
      const key = questionKey(question)
      if (seen.has(key)) return 'Ask a distinct question that is absent from existingQuestions and this response.'
      seen.add(key)
    }
    return ''
  }
  return {
    schema: one ? object({ question: short }) : object({ questions: array(short, max, min) }),
    modelInput: { company: input.company, role: input.role, jd: input.jd, round: input.round,
      interviewerRole: input.interviewerRole, recipe: recipe?.id, existingQuestions: strings(input.existingQuestions).slice(-35) },
    instructions: (recipe?.brief ?? 'Cover role goals, business challenges and team development.') +
      ' ' + preparationSkill('questions') + ' ' + sectionApproaches.questions + ' Speak as the candidate addressing this interviewer. Return only distinct open-ended questions about something the JD leaves unanswered, suited to the interview round.' + (input.expand ? ' ' + expansionBriefs.questions : ''),
    adapt: value => {
      if (one) return { question: value?.question ?? value?.items?.[0]?.question }
      return { questions: value?.questions ?? (Array.isArray(value?.items) ? value.items.map(item => item?.question) : undefined) }
    },
    check: output => !objection(output), correction: objection, failureCode: () => 'output_format',
    project: output => ({ items: (one ? [output.question] : output.questions).map(question => ({
      question: question.trim(), script: '', focus: '', followUps: [], checklist: [], outline: [], missing: [], sourceIds: [], evidence: [],
    })) }),
  }
}

// Keep original lines so citations remain exact excerpts of the uploaded résumé.
function introductionSource(value) {
  if (!str(value)) return ''
  let campus = false
  return value.split(/\r?\n/u).filter(line => {
    const heading = line.trim().replace(/^[#•·\s]+/u, '')
    if (/^(?:教育(?:经历|背景|情况)?|实习(?:经历|经验)?|工作(?:经历|经验)?|职业经历|education|work experience|professional experience|internships?)\s*(?:$|[：:|｜/])/iu.test(heading)
      || heading.length < 100 && /(?:实习生|intern(?:ship)?\b|全职岗位)/iu.test(heading)) campus = false
    if (/^(?:校园(?:活动|项目|实践|经历|任职|工作)|社团|志愿(?:服务|活动)|课外活动|campus|student (?:club|society|project)|extracurricular|volunteer)/iu.test(heading)
      || heading.length < 100 && /(?:校园[^。！？]{0,24}[|｜]|[|｜]校园项目)/u.test(heading)) campus = true
    return !campus
  }).join('\n')
}
const shallow = value => Array.from(value.matchAll(/[\p{L}\p{N}]/gu)).length < 85
  || value.split(/[。！？!?；;\n]|(?<=[a-z])\.\s+/iu).filter(part => part.trim().length > 5).length < 3

// A role-analysis card describes an existing job. Catch hypothetical cases in both languages
// before they can enter the bank or seed another expansion.
function roleUnderstandingQuestion(value) {
  if (!str(value)) return false
  const question = value.trim()
  const hypothetical = /(?:如果|假如|假设|设想|设定.{0,3}场景|面对.{0,18}(?:突然|下滑|冲突|异常)|\b(?:imagine|suppose|assuming|what if|if (?:a|an|the|you|your|our|sales|demand|two)\b))/iu
  const assignment = /(?:(?:你会|你将|你打算|你准备|该|应该|请你|请)(?:先|优先|如何|怎样|怎么)?(?:诊断|应对|处理|排查|制定|设计|调整|改进|解决|推进|选择|取舍|介入|行动|做|分配|拆解)|(?:如何|怎么|怎样)(?:诊断|应对|排查|解决|挽回|扭转)(?:这个|当前|上述|出现的)?(?:问题|情况|局面|下滑|损失|异常|分歧)|你(?:会|将)(?:先|怎么|如何|怎样)做|\b(?:what would you do|how would you (?:handle|solve|respond|fix|address|diagnose|prioriti[sz]e|implement|decide|allocate|tackle)|walk (?:me|us) through (?:your|a) plan|design (?:a|an) (?:plan|experiment|pilot))\b)/iu
  const otherModule = /为什么.{0,12}(?:申请|应聘|选择我们|想加入)|职业规划|自我介绍|讲(?:一次|一段|一个).{0,15}(?:经历|案例)|\b(?:why (?:are you applying|do you want)|your career (?:goals|plans)|introduce yourself|tell me about a time)\b/iu
  return !hypothetical.test(question) && !assignment.test(question) && !otherModule.test(question)
}

// Distinguish an answer about responsibilities from a sequence of personal hypothetical interventions.
function roleUnderstandingScript(script) {
  const sentences = script.split(/[。！？!?;；\n]|(?<=[a-z])\.\s+/iu).filter(sentence => sentence.trim())
  const hypothetical = /(?:我(?:首先|接着|然后|最后|首先会|还|也)?会(?:先|把|去|对|从|通过|看|分析|确认|核对|检查|优先|选择|采取|尝试|跟|向|与|找|请|和|调整|设计)|\bI (?:would|'d) (?:first |then |also |start |check |look |test |compare |choose |ask |work |review |run |prioriti[sz]e ))/iu
  return sentences.filter(sentence => hypothetical.test(sentence)).length < Math.max(2, Math.ceil(sentences.length / 2))
}

export function roleUnderstandingCard(row, role) {
  if (![row.question, ...row.followUps.map(followUp => followUp.question)].every(roleUnderstandingQuestion)) return false
  const concept = /理解|岗位|职位|职责|价值|分工|协作|定位|业务目标|负责|交付|产出|指标|业务链|能力|角色|\b(?:role|job|position|responsibilit(?:y|ies)|duties|purpose|business objective|stakeholders?|accountab(?:le|ility)|deliverables?|success measures?|competenc(?:y|ies))\b/iu
  const describesJob = concept.test(row.question) || (str(role) && row.question.toLowerCase().includes(role.toLowerCase()))
  return describesJob && roleUnderstandingScript(row.script)
}

// Reject a clearly different main exercise during expansion. Mixed prompts may use a past
// experience as evidence of motivation, or revisit a past decision using a counterfactual.
export function offTopicExpansion(section, question) {
  if (!['motivation', 'scenarios', 'cases'].includes(section)) return false
  if (/自我介绍|介绍(?:一下)?你自己|\b(?:introduce yourself|tell (?:me|us) about yourself|walk (?:me|us) through your r[eé]sum[eé])\b/iu.test(question)) return true
  const personalChoice = /求职动机|职业(?:规划|方向|目标)|应聘|吸引你|想(?:加入|从事|申请)|选择.{0,8}(?:这个岗位|这份工作|这一行|我们公司)|为什么.{0,6}申请|优势.{0,6}匹配|\b(?:why (?:are you applying|do you want (?:to join|this (?:job|role))|did you (?:apply|choose this career))|motivated you to (?:apply|pursue)|career (?:goals|plan|direction)|attracts you to|your interest in (?:this|the) (?:role|job|field))\b/iu.test(question)
  const pastExample = /(?:讲(?:述|讲)?|说说|举|回顾|描述|分享).{0,6}(?:一次|一段|一个).{0,20}(?:经历|项目|案例)|(?:讲讲|描述|分享).{0,8}(?:过去|曾经|以往).{0,12}(?:项目|经历)|\b(?:tell (?:me|us) about (?:a time|an occasion|a past project)|describe (?:a time|an occasion|a past project)|give (?:me|us) an example of (?:a time|when you))\b/iu.test(question)
  const hypothetical = /如果|假设|设想|假如|\b(?:suppose|imagine|what if|if (?:your|you|the|a|an|sales|orders)\b)/iu.test(question)
  const incident = hypothetical && /(?:下滑|下降|断货|缺货|延迟|流失|投诉|中断|异常|故障|延误|预算削减|stockouts?|drops?|declin(?:es?|ed)|shortage|delays?|outage|complaints?|fall(?:s)?|slump)/iu.test(question)
  const roleDefinition = !hypothetical && /(?:怎么|如何|怎样)(?:理解|看待).{0,20}(?:岗位|职位)|(?:岗位|职位)(?:的)?(?:主要|核心|日常)?职责(?:有|是)哪些|\b(?:how do you (?:understand|define|describe) (?:this|the) (?:role|job|position)|what (?:are|is) (?:the |this role.s )?(?:main |core |key )?(?:duties|responsibilit(?:ies|y)) (?:of|in|for) (?:this|the) (?:role|job|position))\b/iu.test(question)
  if (section === 'motivation') return !personalChoice && (pastExample || incident || roleDefinition)
  if (section === 'scenarios') return !hypothetical && (roleDefinition || personalChoice || pastExample)
  const returnToCase = /这个项目|这次经历|重新做|重做|重来|当时|当初|\b(?:that project|this project|that decision|do it (?:over|again)|looking back|at the time|your (?:original|earlier) (?:decision|project))\b/iu.test(question)
  return !pastExample && !returnToCase && (personalChoice || roleDefinition || incident)
}

function twoMinuteIntroduction(script, sparse = false) {
  const han = (script.match(/\p{Script=Han}/gu) ?? []).length
  if (han >= 8) {
    const characters = [...script.replace(/\s+/gu, '')].length
    return characters >= (sparse ? 25 : 360) && characters <= 550
  }
  const words = (script.match(/[\p{L}\p{N}]+(?:[’'-][\p{L}\p{N}]+)*/gu) ?? []).length
  return words >= (sparse ? 12 : 205) && words <= 300
}

const twoMinuteTitle = /(?:两|二|2)\s*分钟|(?:一百二十|120)\s*秒|\b(?:two|2)[ -]minutes?\b|\b120[ -]seconds?\b/iu
const careerPlanQuestion = /职业(?:生涯)?(?:规划|发展(?:目标|方向|路径|计划)?|目标)|(?:未来|今后).{0,15}(?:规划|计划|发展目标|想成为|想做什么|希望承担)|(?:三|五|3|5)年(?:内|后).{0,10}(?:目标|职业|想做什么)|(?:five|three|5|3)[- ]year (?:career )?plans?|career (?:plan|goals?|path)|career.{0,40}develop|where do you see yourself|where (?:do|would) you (?:want|like) to be.{0,35}years?/iu
function careerStages(script) {
  const markers = [/短期|近期|short[- ]term|near[- ]term/iu, /中期|mid[- ]term|medium[- ]term/iu, /长期|长远|long(?:er)?[- ]term/iu]
  const positions = markers.map(marker => script.search(marker))
  return positions[0] >= 0 && positions[1] > positions[0] && positions[2] > positions[1]
}

function anchoredPlanFollowUp(question, script) {
  const anchor = question.match(/[“「‘"]([^”」’"]{3,100})[”」’"]/u)?.[1]
  if (anchor && !script.toLowerCase().includes(anchor.toLowerCase())) return false
  if (!/(?:怎么|怎样|如何|哪(?:个|一|项|些)|什么|何时|什么时候|为什么先|如果|若|标准|判断|达成|证明|how|what|when|which|if|why first)/iu.test(question)) return false
  if (/(?:为何|为什么|为啥)(?:你)?(?:想|要|希望)(?:做|从事|应聘|申请|加入)|why (?:do|would) you (?:want|like) to (?:work|join|apply)/iu.test(question)) return false
  const stages = /(?:short|medium|mid|long)(?:er)?[- ]term|(?:career|your|the) (?:goals?|plan)|in the|you (?:said|mentioned|want)|短期|近期|中期|长期|职业规划|阶段目标|你提到|你的目标|你希望|如何|怎么/giu
  if (anchor) return anchor.replace(stages, '').trim().length >= 3
  const common = stages
  const parts = question.replace(common, ' ').match(/\p{Script=Han}{4,}/gu) ?? []
  if (parts.some(part => [...part].some((_, i) => i + 4 <= part.length && script.includes(part.slice(i, i + 4))))) return true
  const words = question.toLowerCase().replace(common, ' ').match(/[a-z]+/gu) ?? []
  return words.some((_, i) => i + 2 < words.length && script.toLowerCase().includes(words.slice(i, i + 3).join(' ')))
}

// For an explicitly motivational question, one relevant observation is enough.
// Select a compact original clause without names, chronology, performance numbers or generated stories.
function motivationObservation(resume, jd) {
  if (!str(resume)) return ''
  const statedMotive = resume.match(/^(?:[•·#*\s]*)(?:求职动机|申请动机|职业兴趣|career interests?|reason for applying|career motivation)[：:]\s*([^\n。!?！？]{5,210})/imu)?.[1]?.trim()
  if (statedMotive) return statedMotive
  if (!str(jd)) return ''
  const terms = new Set(jd.toLowerCase().match(/[a-z]{4,}/gu) ?? [])
  for (const hit of jd.matchAll(/(?=(\p{Script=Han}{2}))/gu)) terms.add(hit[1])
  for (const word of ['负责','业务','工作','参与','协助','进行','相关','推动','完成','提升','要求','能力','通过','以及','支持','管理','with','this','that','work','team','with','from']) terms.delete(word)
  let best = '', strength = 1
  for (const point of resumePoints(introductionSource(resume)).filter(p => p.setting === 'work')) {
    for (const fragment of point.text.split(/[。；;.!?！？，,]/u)) {
      const clause = fragment.split(/[：:]/u).at(-1).trim()
      if (clause.length < 12 || clause.length > 165 || /[0-9%@]/u.test(clause) || !hasResumeAction(clause)) continue
      const normalized = clause.toLowerCase()
      const overlap = [...terms].filter(term => normalized.includes(term)).length
      if (overlap > strength) { best = clause; strength = overlap }
    }
  }
  return best
}

function unsupportedPersonalOutcome(speech, evidence) {
  const resultClaim = /(?:实现了|达到了|带来(?:了)?|提高了|提升了|增加了|降低了|增长了|(?:实施|上线|修改|优化)后|最终.{0,18}(?:提升|达到)|\b(?:achieved|increased|decreased|reduced|grew|raised|resulted in))|(?:率|销售额|成本|时长).{0,7}(?:为|是|从|达到|升至|降至).{0,7}\d/iu
  return speech.split(/[。！？!?；;\n]|(?<=[a-z])\.\s+/iu).some(part =>
    resultClaim.test(part) && unsupportedMeasurement(part, evidence))
}

export function coachedPreparation(section, input, language) {
  // Earlier clients selected these case subtypes before capabilities became the selector.
  let recipeId = input.recipe
  if (section === 'intro' && ['short', 'standard'].includes(recipeId)) recipeId = 'long'
  if (section === 'motivation' && ['why', 'career', 'fit'].includes(recipeId)) recipeId = 'motivation'
  if (section === 'cases' && ['decision', 'impact'].includes(recipeId)) recipeId = 'star'
  const recipe = Object.hasOwn(recipes, section) && recipes[section].find(row => row.id === recipeId)
  if (!recipe || !str(input.role) || !Array.isArray(input.experiences)
    || !input.experiences.every(row => str(row?.id) && str(row.kind) && typeof row.detail === 'string')) return
  if (section === 'questions') return interviewerQuestions(input, recipe)
  const current = input.format === 'spoken-v4'
  const selectedQuestion = !input.expand && str(input.selectedQuestion) ? input.selectedQuestion.trim().slice(0, 1200) : undefined
  const translateQuestion = selectedQuestion && input.selectedQuestionLanguage && language && input.selectedQuestionLanguage !== language
  // Older clients may supply the entire profile instead of a résumé document.
  // For personal questions, a quoted source is evidence; a generated story is not.
  const firstWhy = !selectedQuestion && !input.expand && !input.existingQuestions?.length && !['fit','career'].includes(input.recipe)
  const roleChoice = current && section === 'motivation' && (isRoleReason(selectedQuestion, input) || firstWhy)
  const personal = section === 'intro' || section === 'motivation' && !roleChoice
  const experienceRows = section === 'cases' ? input.experiences
    : !current && personal && !str(input.resume?.text) ? input.experiences.filter(row => str(row.quote)) : []
  const cases = experienceRows.filter(row => caseKinds.has(row.kind))
  const selected = section === 'cases' ? cases.find(row => row.id === input.caseId) : null
  if (section === 'cases' && !selected) return
  const passages = []
  function include(sourceId, value, max, employer) {
    return excerpts(value, max).map(passage => {
      let row = passages.find(row => row.sourceId === sourceId && row.text === passage
        && (!employer || !row.employer || row.employer === employer))
      if (!row) {
        row = { ref: passages.length, sourceId, text: passage }
        passages.push(row)
      }
      if (employer) row.employer = employer
      return row.ref
    })
  }
  const whyObservation = roleChoice && str(input.resume?.id)
    ? motivationObservation(input.resume.text, input.jd) : ''
  if (roleChoice) {
    // One duty is enough to answer why this work appeals. Pick a responsibility rather than a posting header.
    const duties = dutyPassages(input.jd ?? '')
    const substantive = duties.find(line => /负责|分析|调研|诊断|评估|建立|研究|设计|开发|跟进|梳理|协调|改进|制定|优化|\b(?:analy[sz]e|conduct|design|develop|assess|investigate|maintain|plan|coordinate|deliver|evaluate|build|manage|research)\b/iu.test(line))
    include('jd', substantive || duties.find(line => line.length >= 16) || input.jd, 1)
    if (selectedQuestion && (/公司|平台|加入我们|选择我们|为什么是我们|\b(?:company|platform|here|why us|join us)\b/iu.test(selectedQuestion)
      || str(input.company) && selectedQuestion.toLowerCase().includes(input.company.trim().toLowerCase()))) {
      const employerContext = duties.find(line => /公司|平台|团队|服务于|服务的|面向|客户群|旗下产品|\b(?:our (?:team|platform|customers|product)|we (?:serve|build|work)|our company)\b/iu.test(line) && line.length >= 12)
      if (employerContext) include('jd', employerContext, 1)
    }
  } else include('jd', input.jd, 20)
  if (whyObservation) include(input.resume.id, whyObservation, 1)
  for (const row of (selected ? [selected] : experienceRows).slice(0, 12)) {
    if (str(row.quote)) {
      include(row.id, row.quote, selected ? 32 : 12)
      for (const ability of (Array.isArray(row.tagEvidence) ? row.tagEvidence : []).slice(0, 5)) {
        if (str(ability?.quote) && row.quote.includes(ability.quote)) include(row.id, ability.quote, 1)
      }
    } else if (!row.generatedLanguage) {
      // A manually written experience can itself serve as the original source.
      include(row.id, row.detail, selected ? 32 : 12)
      include(row.id, row.title, 1)
    }
  }
  const internships = []
  const matchedCapabilities = []
  const employers = new Map()
  if (personal && str(input.resume?.id)) {
    const original = current ? introductionSource(input.resume.text) : input.resume.text
    if (current && section === 'motivation') {
      // When the bank is choosing a new fit question, offer a few original work facts as optional context.
      // A known why-role prompt can receive one work observation through whyObservation above.
      const seenEmployers = new Set()
      const work = resumePoints(original).filter(point => point.setting === 'work' && point.organization)
      for (const point of work) {
        if (seenEmployers.has(point.organization)) continue
        seenEmployers.add(point.organization)
        include(input.resume.id, point.text, 1)
        if (seenEmployers.size === 3) break
      }
      if (!seenEmployers.size) include(input.resume.id, original, 3)
    } else include(input.resume.id, original, 50)
    if (section === 'intro' && str(original)) {
      for (const hint of (Array.isArray(input.introCompetencies) ? input.introCompetencies : []).slice(0, 8)) {
        if (!str(hint?.name) || !str(hint.jdQuote) || !str(hint.resumeQuote)
          || !str(input.jd) || !input.jd.includes(hint.jdQuote) || !original.includes(hint.resumeQuote)) continue
        const [jdRef] = include('jd', hint.jdQuote, 1)
        const [resumeRef] = include(input.resume.id, hint.resumeQuote, 1)
        matchedCapabilities.push({ capability: hint.name.trim().slice(0, 100), jdRef, resumeRef })
      }
      // A long first internship must not displace later employers from the context window.
      for (const point of resumePoints(original)) {
        if (point.setting !== 'work' || !point.organization) continue
        const points = employers.get(point.organization) ?? []
        points.push(point)
        employers.set(point.organization, points)
      }
      for (const [employer, points] of employers) {
        const refs = new Set()
        for (const point of new Set([...points.slice(0, 2), points.at(-1)])) {
          for (const ref of include(input.resume.id, point.text, 4, employer)) refs.add(ref)
        }
        if (refs.size) internships.push({ employer, refs: [...refs] })
      }
    }
  }
  const introEvidence = section === 'intro' ? passages.filter(p => p.sourceId !== 'jd' && hasResumeAction(p.text)) : []
  const sourceWords = [...new Set(introEvidence.map(p => p.text))].join(' ').match(/\p{Script=Han}|[a-z0-9]+/giu)?.length ?? 0
  const sparseIntro = section === 'intro' && current && sourceWords < 85
  const matchRole = current && section === 'intro' && str(input.jd) && introEvidence.length > 0
  const citationLimit = 8
  const history = (Array.isArray(input.history) ? input.history : []).filter(row => str(row?.id)).slice(0, 6)
  for (const row of history) {
    if (!str(row?.id) || row.id === 'jd') continue
    if (selected) {
      include(row.id, row.answer, 4)
      include(row.id, row.question, 1)
    }
  }
  const followUp = object({ question: short, answer: text })
  const checklistTask = object({ text: short, priority: choice('high', 'medium', 'low') })
  const ref = passageIndex(passages.length)
  const schema = object({ question: short, focus: text, script: text, followUps: array(followUp, 3, current && selected && !input.expand ? 2 : 0),
    ...(matchRole ? { roleMatches: array(object({ capability: short, application: short, jdRef: ref, resumeRef: ref }), 2, 1) } : {}),
    checklist: array(checklistTask, 2), sourceRefs: array(passageIndex(passages.length), citationLimit) })
  const scriptKind = roleChoice ? 'why' : current && selected && !input.expand ? 'case' : undefined
  const whyEvidence = passages.filter(p => p.sourceId !== 'jd').map(p => p.text).join(' ')
  function tooBrief(row) {
    if (!current || selected && input.expand || sparseIntro) return false
    if (section === 'motivation') return (row.script.match(/[\p{L}\p{N}]/gu) ?? []).length < 32
    return shallow(row.script)
  }
  function stagesNewRolePlay(row) {
    return ['cases','motivation','scenarios'].includes(section) &&
      ((!selectedQuestion && stagedRolePlay(row.question)) || row.followUps.some(turn => stagedRolePlay(turn.question)))
  }
  function objection(row) {
    if (![row.question, row.script, row.focus, ...row.followUps.flatMap(q => [q.question, q.answer])].every(speakable)) {
      return 'Replace all blanks, TODOs and requests for the candidate to fill in information with a finished spoken answer grounded in the supplied facts. Use a future or conditional approach where facts are missing.'
    }
    const asksWhy = section === 'motivation' && (roleChoice || isRoleReason(selectedQuestion || row.question, input))
    const spokenAnswers = [row.script, ...row.followUps.map(turn => turn.answer)]
    const evidence = passages.filter(p => p.sourceId !== 'jd').map(p => p.text).join(' ')
    const answerIssues = [
      spokenAnswers.some(asksHiringTeam) && 'Remove the reverse question directed back at the hiring team. Keep each script and follow-up answer in the candidate’s voice, and end with my own answer.',
      asksWhy && reasonForApplyingIssue(row.script, input),
      asksWhy && row.followUps.some(turn => inventedWhyFollowUp(turn, whyEvidence)) &&
        'Replace the invented past episode with a probe of the stated preference, answered in conditional voice; remove any unsupported personal achievement or qualitative sales gain.',
      current && section !== 'cases' && section !== 'intro' && spokenAnswers.some(speech => unsupportedPersonalOutcome(speech, evidence)) &&
        'Remove the unsupported personal achievement, including the number in any follow-up. Use only supplied candidate facts for observed results. When a probe would require a made-up success, probe the decision or preference already explained.',
    ].filter(Boolean)
    if (answerIssues.length) return answerIssues.join(' ')
    if (stagesNewRolePlay(row)) return 'Ask directly about one documented piece of work or one realistic decision in this job. Keep acting instructions, invented dialogue and plot twists out of newly drafted questions.'
    if (tooBrief(row) && section === 'motivation') return 'Explain the preference, direction or concern in practical terms. Answer it directly and add the reason or next step it calls for.'
    if (tooBrief(row)) return 'Expand the answer into a complete, directly speakable explanation. Include concrete reasoning, choices, and what happens next, in at least three substantial sentences.'
    if (current && section === 'intro' && /(?:校园项目|校园书市|社团活动|学生会|campus project|student club|student society)/iu.test(row.script)) return 'Use only documented education and internships or employment in the introduction. Omit campus projects and clubs.'
    if (section === 'intro' && (!twoMinuteTitle.test(row.question) || !twoMinuteIntroduction(row.script, sparseIntro))) {
      return 'Return one approximately 120-second introduction. Mention two minutes in the question and develop the script to about 400–500 Chinese characters or 230–280 English words. Link supported contributions and deliverables to the target responsibilities. When candidate facts are sparse, a shorter truthful script is appropriate.'
    }
    if (section === 'jd' && !roleUnderstandingCard(row, input.role)) {
      return 'This is a role understanding card. Replace the scenario with a conceptual question and answer about the real responsibilities, beneficiaries, partners or success measures in the JD. Keep follow-ups conceptual as well.'
    }
    if (input.expand && offTopicExpansion(section, row.question)) return 'Replace the off-topic main question and its answer. ' + expansionBriefs[section]
    if (selectedQuestion && !translateQuestion && questionKey(row.question) !== questionKey(selectedQuestion)) {
      return 'Regenerate the answer to selectedQuestion. Keep that original interview question verbatim.'
    }
    const asked = selectedQuestion || row.question
    if (section === 'motivation' && careerPlanQuestion.test(asked) && !isSingleHorizon(asked)) {
      if (!careerStages(row.script)) return 'Write the career plan in order, marking each stage as short term, medium term, then long term. Name a deliverable or responsibility at each stage.'
      if (!row.followUps.length || !row.followUps.every(item => anchoredPlanFollowUp(item.question, row.script))) {
        return 'Each follow-up must quote a specific action or deliverable from the main career plan and probe how, when, or by what standard it will be achieved. Give its complete spoken answer. A new general motivation question is off-topic.'
      }
    }
    const cited = row.sourceRefs.map(ref => passages[ref])
    if (section === 'jd' && str(input.jd) && !cited.some(p => p?.sourceId === 'jd')) return 'Include a sourceRefs number for the JD responsibility you discuss.'
    const citesPersonalFacts = section === 'intro' || section === 'motivation' &&
      (!current || /(?:我.{0,10}(?:负责过|参与过|当时|参加过|实习时|过往|做过|曾经)|我在.{1,20}(?:实习|负责|整理|参与)|\b(?:I (?:worked|led|managed|interned|was responsible)|in my (?:previous|last|internship))\b)/iu.test(row.script))
    if (citesPersonalFacts && passages.some(p => p.sourceId !== 'jd') && !cited.some(p => p?.sourceId !== 'jd')) {
      return 'Ground this answer in a real candidate or selected interview passage and cite its numeric ref in sourceRefs.'
    }
    if (matchRole) {
      const spoken = questionKey(row.script)
      if (!Array.isArray(row.roleMatches) || !row.roleMatches.length || row.roleMatches.some(match =>
        !str(match?.capability) || !str(match.application) || !spoken.includes(questionKey(match.capability))
        || !spoken.includes(questionKey(match.application)) || passages[match.jdRef]?.sourceId !== 'jd'
        || !introEvidence.some(p => p.ref === match.resumeRef))) {
        return 'Connect a demonstrated ability to a concrete task from this JD in the speech. In roleMatches quote the exact capability phrase and application clause from the script, and give the respective jdRef for the duty and resumeRef for the supporting personal action.'
      }
    }
    if (current && section === 'intro') {
      const citations = cited.filter(p => p && p.sourceId !== 'jd')
      const evidence = citations.map(p => p.text).join(' ')
      const paragraphs = row.script.split(/\n+/u)
      for (const paragraph of paragraphs) {
        const named = [...employers.keys()].filter(employer => paragraph.includes(employer))
        const scoped = named.length === 1
          ? citations.filter(p => p.employer === named[0] || employers.get(named[0]).some(point => point.text.includes(p.text))).map(p => p.text).join(' ')
          : evidence
        // A graduation year or an enumeration of strengths is not a work metric.
        const statements = paragraph
          .replace(/(?:19|20)\d{2}\s*(?:年(?:\d{1,2}月)?|届)|\b(?:class of|graduated in) (?:19|20)\d{2}\b/giu, '')
          .replace(/\d+\s*(?:个方面|项能力|个例子|个优势|点优势|个理由|段经历|段实习|个问题|分钟的自我介绍)/gu, '')
        if (unsupportedMeasurement(statements, scoped))
          return 'Remove unsupported metrics or cite the original résumé passage that reports the result for this employer. Keep a documented count distinct from a rate or percentage-point change. JD targets cannot establish past outcomes.'
      }
    }
    if (selected) {
      if (!cited.some(p => p?.sourceId === selected.id)) return 'Cite at least one passage number belonging to the selected real experience.'
      if (!row.followUps.length) return 'Include a specific follow-up question and its complete spoken answer.'
      if (current && !input.expand && row.followUps.length < 2) return 'Give two distinct follow-ups and their spoken answers: probe one specific decision and then the evidence for the result or a lesson.'
      const caseSource = passages.filter(p => p.sourceId === selected.id).map(p => p.text).join(' ')
      if (current) {
        const questions = [row.question, ...row.followUps.map(item => item.question)]
        if (questions.some(q => (q.match(/[?？]/gu)?.length ?? 0) > 1) || new Set(questions.map(questionKey)).size !== questions.length)
          return 'Ask one question about the project, then use distinct follow-ups about the preceding answer, each with a single focus.'
        const caseSpeech = [row.script, ...row.followUps.map(turn => turn.answer)].join('。')
        const repairs = [
          !input.expand && deepDiveIssue(row.script, caseSource, language),
          unsupportedOutcomeClaim(caseSpeech, caseSource),
          unsupportedMeasurement(caseSpeech, caseSource) && 'Remove unsupported metrics. Keep each measured result attached to the source, or describe what would be tested without claiming the result.',
        ].filter(Boolean)
        if (repairs.length) return repairs.join(' ')
      }
      if (unsupportedMeasurement([row.script, ...row.followUps.map(q => q.answer)].join('。'), caseSource)) {
        return 'Remove unsupported metrics. Use only original quantities from the selected case when describing past work.'
      }
    }
    if (strings(input.existingQuestions).some(q => typeof q === 'string' && questionKey(q) === questionKey(row.question))) {
      return 'Ask a distinct question addressing another aspect of this exercise. Avoid every question listed in existingQuestions.'
    }
    return ''
  }
  function project(row) {
    const evidence = row.sourceRefs.map(ref => ({sourceId: passages[ref].sourceId, quote: passages[ref].text}))
    return {items:[{question:row.question, focus:row.focus, script:row.script, followUps:row.followUps,
      sourceIds:[...new Set(evidence.map(piece=>piece.sourceId))], evidence,
      outline:(row.roleMatches ?? []).map(match=>match.application), checklist:row.checklist, missing:[]}]}
  }
  const handoff = input.linkedProfileCase
  const sameSource = scriptKind === 'case' && handoff && !selectedQuestion && !input.behavioralId && !input.behavioralExamples?.length &&
    !selected.sample && !selected.sourceDraft && selected.generatedLanguage === language && handoff?.language === language &&
    handoff.experienceId === selected.id && str(handoff.sourceId) && !handoff.sourceId.startsWith('interviewloop-example-') &&
    str(selected.quote) && Number.isSafeInteger(handoff.start) && handoff.start >= 0 &&
    handoff.end === handoff.start + selected.quote.length && str(handoff.question) && handoff.question.length <= short.maxLength
  const savedTurns = sameSource && Array.isArray(handoff.followUps) ? handoff.followUps.slice(0,4).filter(turn =>
    speakable(turn?.question) && turn.question.length <= short.maxLength && speakable(turn?.answer) && turn.answer.length <= text.maxLength) : []
  function savedCase() {
    if (savedTurns.length < 2 || selected.detail.length > text.maxLength) return
    const quote = selected.quote
    const script = qualifiedCaseResult(selected.detail, quote, language)
    const focus = language === 'en'
      ? 'Revisit the decision and supporting evidence from this saved profile case.'
      : '沿用个人档案中这段经历的逐字稿，练习说明当时的判断及其依据。'
    const sourceRefs = passages.filter(p => p.sourceId === selected.id).slice(0,citationLimit).map(p=>p.ref)
    const followUps = savedTurns.filter(turn => !unsupportedOutcomeClaim(turn.answer,quote) &&
      !unsupportedMeasurement(turn.answer,quote) && !personalRemitIssue(turn.answer,quote) &&
      !outsideRecordedResult(turn.answer,quote)).slice(0,3)
    if (followUps.length < 2 || personalRemitIssue(script,quote) || outsideRecordedResult(script,quote)) return
    const row = {question:handoff.question, focus, script, sourceRefs, followUps, checklist:[]}
    // The persisted material must still pass the checks used for newly written prep.
    if (!objection(row)) return project(row)
  }
  return { schema, wireSchema: preparationWire(schema, scriptKind), ...(savedTurns.length >= 2 && {savedCase}),
    modelInput: { company: input.company, role: input.role, round: input.round, interviewerRole: input.interviewerRole,
      recipe: recipe.id, selectedQuestion, selectedCase: selected?.id,
      ...(selected && input.expand && input.previousCaseAnswer?.experienceId === selected.id && str(input.previousCaseAnswer.answer)
        && {previousCaseAnswer:{question:String(input.previousCaseAnswer.question ?? '').slice(0,300),answer:input.previousCaseAnswer.answer.slice(0,3200)}}),
      internships: internships.length ? internships : undefined,
      ...(matchedCapabilities.length ? { matchedCapabilities } : {}),
      targetCapability: selected && str(input.capability) ? input.capability.trim().slice(0, 150) : undefined,
      behavioralExamples: selected && Array.isArray(input.behavioralExamples) ? input.behavioralExamples
        .filter(row => row?.experienceId === selected.id && str(row.question) && str(row.script))
        .slice(0, 8).map(row => ({ question: row.question.slice(0, 300), rehearsal: row.script.slice(0, 1400) })) : undefined,
      caseNotes: selected ? { title:selected.title, narrative:selected.detail.slice(0,3200),
        ...(savedTurns.length >= 2 && {question:handoff.question, followUps:savedTurns.slice(0,3)}) } : undefined,
      caseSkills: (Array.isArray(selected?.tagEvidence) ? selected.tagEvidence : []).flatMap(ability => {
        const evidence = passages.find(p => p.sourceId === selected.id && str(ability?.quote) && ability.quote.includes(p.text))
        return evidence && str(ability?.tag) ? [{ skill: ability.tag, ref: evidence.ref }] : []
      }), passages,
      preparationFocus: selected ? strings(input.jdAnalysis).slice(0, 3) : undefined,
      priorCoaching: !selected ? history.map(row => ({ previousQuestion: String(row.question ?? '').slice(0, 280) })) : history.map(row => ({ id: row.id, optimized: typeof row.optimized === 'string' ? row.optimized.slice(0, 1300) : '',
        actions: strings(row.actions).slice(0, 3), tags: strings(row.tags).slice(0, 5) })),
      existingQuestions: strings(input.existingQuestions).slice(-35) },
    instructions: [
      preparationSkill(section, {followUp: !!selected && !!input.expand}), selected && input.expand ? expansionBriefs.cases : recipe.brief, sectionApproaches[section],
      roleChoice ? roleReasonBrief : selectedQuestion && exactQuestionBrief(selectedQuestion, input),
      ['cases', 'motivation', 'scenarios'].includes(section) && managerQuestionStyle,
      selected && progressiveProbes,
      roleChoice && whyPartInstructions,
      scriptKind === 'case' && casePartInstructions,
      firstWhy && roleChoice && 'Ask one short question about why the applicant wants this work. Write one possible first-person rehearsal answer.',
      selected && 'Use caseNotes as the starting rehearsal for this case. Keep the decision the point was about. Develop the interviewer’s narrower angle with a practical comparison or counterexample. Cite selectedCase in sourceRefs. Use paragraph breaks before the three main actions; each follow-up question gets its own answer at the level asked.',
      whyObservation && 'One original candidate passage is provided. If it states an interest or motive, preserve its meaning. An observation about prior work can support a reason in one sentence. Do not extrapolate an achievement or a former employer from it.',
      selected && input.expand && 'For this expansion, answer one narrower follow-up about the selected event. Anchor it in the previousCaseAnswer when supplied, otherwise in caseNotes. Explain one decision, observation and consequence directly; the full STAR narrative is already available. Use original passages as the authority for measurements.',
      selectedQuestion && (translateQuestion ? 'Translate selectedQuestion into the output language and preserve its exact intent. Answer that question.' : 'Retain selectedQuestion verbatim and regenerate its answer and follow-ups.'),
      'Write one card. Put the question in the interviewer’s voice, explain what it tests in focus, and give the directly speakable first-person answer in script. Cover precisely the requested module. Other material, including existingQuestions and priorCoaching, never changes the question type.',
      internships.length > 0 && 'The internship list is an evidence pool. Select the strongest match for this role and keep each result attached to its own employer.',
      matchRole && 'In roleMatches provide one or two supported matches. For each, copy a short capability phrase and a concrete application clause verbatim from your spoken script. Use jdRef for the original target duty and resumeRef for a personal action or deliverable supporting the capability. If the industry is new, identify the narrow transferable action you can substantiate. Verified matchedCapabilities, when present, are optional starting points.',
      sparseIntro && 'The personal evidence is limited. Keep this introduction short enough to avoid padding, even when rehearsing for a two-minute slot.',
      'Cite original passages by zero-based sourceRefs. Keep personal responsibility, baseline, units and results exact; omit unsupported claims and phrase proposals as future actions.',
      selected
        ? 'Ground the story in the selected project and cite its selectedCase passages. Use caseSkills, caseNotes and priorCoaching to shape follow-ups; rehearsals only suggest angles.'
        : 'Cite the JD for role analysis. Cite original résumé facts when the script makes a personal factual claim. A present preference or goal needs no achievement as proof.',
      ['jd','scenarios'].includes(section) && 'Develop the reasoning enough for the question. Put multi-step recommendations in clearly signposted spoken paragraphs, such as 第一、第二、第三 or First, next, finally. A short follow-up can be answered directly.',
      'Give up to two specific, prioritized rehearsal tasks in checklist. Include complete answers to any followUps. Use empty arrays when none apply.',
      input.expand && !selected && expansionBriefs[section],
    ].filter(Boolean).join(' '),
    repairInput: row => ({question: row.question, script: row.script.slice(0, 3200), followUps: row.followUps.map(turn => ({question: turn.question, answer: turn.answer.slice(0, 650)}))}),
    adapt: value => {
      const row = value?.items?.length === 1 ? value.items[0] : value
      if (!row || typeof row !== 'object') return row
      const checklist = []
      for (const entry of Array.isArray(row.checklist) ? row.checklist : []) {
        const action = typeof entry === 'string' ? entry : entry?.text
        if (!str(action) || action.trim().length > short.maxLength || checklist.some(task => task.text === action.trim())) continue
        const priority = ['high', 'low'].includes(entry?.priority) ? entry.priority : 'medium'
        checklist.push({ text: section === 'intro' ? twoMinuteLabel(action.trim()) : action.trim(), priority })
        if (checklist.length === 2) break
      }
      const roleMatches = matchRole && Array.isArray(row.roleMatches) ? row.roleMatches : []
      const matchRefs = roleMatches.flatMap(match => [match?.jdRef, match?.resumeRef])
      const script = renderPreparationScript(row.script, scriptKind, language)
      const turns = Array.isArray(row.followUps) ? row.followUps : []
      // A fabricated optional follow-up is never stored. A valid main answer can stand alone.
      const why = section === 'motivation' && (roleChoice || isRoleReason(selectedQuestion || row.question, input))
      const followUps = why ? turns.filter(turn => !inventedWhyFollowUp(turn, whyEvidence) && !(str(turn?.answer) && asksHiringTeam(turn.answer))) : turns
      return { checklist, question: row.question, focus: row.focus, script,
        ...(matchRole ? { roleMatches } : {}),
        followUps,
        sourceRefs: normalizeRefs([...matchRefs, ...normalizeRefs(row.sourceRefs)]).filter(ref => Number.isInteger(ref) && passages[ref]).slice(0, citationLimit) }
    },
    check: row => !objection(row), correction: objection,
    failureCode: row => section === 'intro' && !twoMinuteIntroduction(row.script, sparseIntro) || tooBrief(row) ? 'incomplete_script'
      : stagesNewRolePlay(row) || (section === 'jd' && !roleUnderstandingCard(row, input.role)) || (section === 'motivation' && (selectedQuestion || careerPlanQuestion.test(row.question))) || (input.expand && offTopicExpansion(section, row.question)) ? 'output_format' : [row.script, ...row.followUps.map(q => q.answer)].some(value => !speakable(value)) ? 'incomplete_script'
      : selected && !row.followUps.length ? 'output_format' : 'source_mismatch',
    project,
  }
}

export function scoredRewriteIssue(script, answer, question, evidence = answer, target) {
  if (!speakable(script) || containsEditorial(script)) return 'Return a finished spoken rewrite with no coaching, blanks or editorial notes.'
  if (asksHiringTeam(script)) return 'End the candidate answer on the reason or decision. Remove the reverse question directed back at the interviewer.'
  const drift = questionFocusIssue(question, script, target)
  if (drift) return drift
  if (unsupportedMeasurement(script, evidence)) return 'Remove invented results and counts. A retrospective rewrite may only claim measurements documented in candidate evidence.'
  return answerFidelityIssue(script, answer, question)
}

export function coachedScore(input) {
  if (!str(input.question) || !str(input.answer) || typeof input.jd !== 'string') return
  // Long multi-sentence replies are numbered in order so the coach can reference them without copying PDF punctuation.
  const passages = excerpts(input.answer, 260).map((text, ref) => ({ ref, sourceId: 'answer', text }))
  if (!passages.length) passages.push({ ref: 0, sourceId: 'answer', text: input.answer.trim().slice(0, 450) })
  const score = { anyOf: [{ type: 'integer', minimum: 1, maximum: 5 }, { type: 'null' }] }
  const dimensions = ['relevance', 'structure', 'evidence', 'roleFit', 'clarity']
  const assessmentOnly = input.format === 'assessment-v3'
  const mockReference = !assessmentOnly && Array.isArray(input.resumeEvidence)
  const roleReason = isRoleReason(input.question, input)
  const resumeEvidence = mockReference && !roleReason ? interviewResumeEvidence(input) : []
  const priorTurns = mockReference && Array.isArray(input.priorTurns) ? input.priorTurns.slice(-2)
    .filter(turn => str(turn?.question) && str(turn.answer))
    .map(turn => ({question:turn.question.slice(0, 1000), answer:turn.answer.slice(0, 3000)})) : []
  const rewriteEvidence = reviewMeasurementEvidence(input.question, input.answer, isSelfIntroduction(input.question) ? resumeEvidence : [],
    [...resumeEvidence, ...priorTurns.map(turn => turn.answer)])
  const schema = object({ scores: object(Object.fromEntries(dimensions.map(name => [name, score]))),
    sourceRefs: array(passageIndex(passages.length), 5), intent: short, strength: short,
    weaknesses: array(short, 4), suggestions: array(short, 4),
    ...(assessmentOnly ? { missing: array(short, 3) } : { optimized: text }), tags: array(choice(...rubricTags), 5) })
  function objection(row) {
    if (!speakable(row.intent)) return 'Explain what the interviewer wants to learn from this answer.'
    if (Object.values(row.scores).some(score => score !== null) && !row.sourceRefs.length) return 'Scores must reference a supplied answer passage by ref number, e.g. 0. Return null when a dimension cannot be assessed.'
    if (!assessmentOnly) {
      const issue = scoredRewriteIssue(row.optimized, input.answer, input.question, rewriteEvidence, input)
      if (issue) return issue
      if (row.weaknesses.length && questionKey(row.optimized) === questionKey(input.answer))
        return 'Address the assessment’s main weakness in the actual spoken reply. Keep its supported detail and give the missing explanation.'
    }
    if (!row.suggestions.length) return 'Include one specific rehearsal suggestion grounded in this question and answer.'
    return ''
  }
  return {
    schema, modelInput: { question: input.question, role: input.role, jd: input.jd, passages,
      ...(mockReference ? { resumeEvidence, priorTurns } : {}) },
    instructions: assessmentRubric + ' ' + exactQuestionBrief(input.question, input) + ' Explain what this question tests and why it matters to the role. Cite answer passages by zero-based sourceRefs. Use enum IDs for tags. ' + (assessmentOnly
      ? 'List only factual gaps that affect this assessment in missing, or return []. Never write a replacement answer during assessment.'
      : mockReference ? candidateReply + ' Score and cite only the current spoken answer in passages. priorTurns may clarify what the interviewer is following up on. resumeEvidence and earlier candidate replies may enrich optimized only. A hypothetical premise or a previous interviewer question is never a historical outcome.'
      : candidateReply) + (assessmentOnly ? '' : ' ' + reviewRewriteWorkflow(roleReason)),
    adapt: row => {
      if (!row?.scores || typeof row.scores !== 'object') return row
      const scores = Object.fromEntries(dimensions.map(dim => {
        const value = row.scores[dim]
        return [dim, typeof value === 'string' && /^[1-5]$/.test(value.trim()) ? Number(value) : value]
      }))
      return { scores, sourceRefs: normalizeRefs(row.sourceRefs).filter(ref => Number.isInteger(ref) && passages[ref]).slice(0, 5),
        intent: row.intent, strength: row.strength ?? '', weaknesses: strings(row.weaknesses), suggestions: strings(row.suggestions),
        ...(assessmentOnly ? { missing: strings(row.missing).slice(0, 3) } : { optimized: row.optimized }), tags: [...new Set(strings(row.tags).filter(tag => rubricTags.includes(tag)))] }
    },
    check: row => !objection(row), correction: objection,
    failureCode: row => !assessmentOnly && !speakable(row.optimized) ? 'incomplete_script' : !row.intent.trim() || !row.suggestions.length ? 'output_format' : 'source_mismatch',
    project: ({ sourceRefs, ...feedback }) => ({ missing: [], ...feedback, evidence: sourceRefs.map(ref => passages[ref].text) }),
  }
}

export function optimizeAnswer(input, retrieved) {
  if (!str(input.question) || !str(input.answer) || typeof input.jd !== 'string') return
  const topic = marketTopic(input.question)
  if (topic) return marketAnswer(input, topic, retrieved)
  const roleReason = isRoleReason(input.question, input)
  const experiences = roleReason ? [] : [...new Set(strings(input.experiences).map(row => row.trim()))].slice(0, 3).map(row => row.slice(0, 2000))
  const originalExcerpts = strings(input.evidence).filter(row => input.answer.includes(row)).slice(0, 5)
  const critique = input.feedback ?? {}
  const feedback = { intent: str(critique.intent) ? critique.intent.slice(0, 400) : '',
    strength: str(critique.strength) ? critique.strength.slice(0, 400) : '',
    weaknesses: strings(critique.weaknesses).slice(0, 4), suggestions: strings(critique.suggestions).slice(0, 4),
    missing: strings(critique.missing).slice(0, 3) }
  const currentFormat = input.format === 'spoken-review-v2'
  const conversation = (Array.isArray(input.conversation) ? input.conversation : [])
    .filter(turn => str(turn?.question) && str(turn.answer) && ['before', 'after'].includes(turn.when) && !isReverseReviewQuestion(turn))
    .map(({ question, answer, when, linked }) => ({ question, answer, when, linked: linked === true }))
  const intro = isSelfIntroduction(input.question)
  const resume = intro ? introductionSource(input.introductionResume) : ''
  const candidateSources = [...experiences, ...(resume ? [resume] : [])]
  const questionBrief = exactQuestionBrief(input.question, input)
  const decision = careerDecision(input, conversation, candidateSources, currentFormat)
  const facts = reviewMeasurementEvidence(input.question, input.answer,
    [...(intro ? candidateSources : []), ...conversation.filter(turn => turn.linked).map(turn => turn.answer)],
    [...candidateSources, ...conversation.filter(turn => !turn.linked).map(turn => turn.answer)])
  const rateChanges = [...facts.normalize('NFKC').matchAll(/(\d+(?:\.\d+)?)\s*%\s*(?:提高到|提升至|降低到|下降至|增至|涨到|升至|降到|降至|到|至|to)\s*(\d+(?:\.\d+)?)\s*%/giu)]
  const measurementEvidence = [facts, ...rateChanges.map(([, start, end]) =>
    Number(Math.abs(Number(end) - Number(start)).toFixed(8)) + ' percentage points')].join('\n')
  const current = questionKey(input.answer)
  function objection(row) {
    if (!speakable(row.optimized) || containsEditorial(row.optimized))
      return 'Write only the finished first-person answer the candidate can say aloud. Remove coaching, menus of possible biographies, evidence disclaimers, labels, blanks and promises to explain later. Answer the question immediately and give a concrete reason.'
    if (asksHiringTeam(row.optimized)) return 'Remove the question addressed to the hiring team. Conclude the answer to this interviewer’s question in the candidate’s voice.'
    const conflict = decision.objection(row) || questionFocusIssue(input.question, row.optimized, input)
    if (conflict) return conflict
    if (currentFormat && intro && [input.answer, ...candidateSources].join('').length >= 240
      && !/(?:半|一|1)分钟|(?:30|三十|60|六十|90|九十)\s*秒|(?:one|half|1)[ -]minute|(?:30|60|90)[ -]second|简短|简要|brief/iu.test(input.question)) {
      const ideographs = row.optimized.match(/\p{Script=Han}/gu)?.length ?? 0
      const words = row.optimized.match(/[\p{L}\p{N}]+/gu)?.length ?? 0
      if (ideographs >= 8 ? ideographs < 250 : words < 160)
        return 'Develop this into a two-minute spoken introduction: select evidence for one or two target duties, explain your own actions and their supported outcomes, and say how those strengths apply in this position. Use available details without inventing experience.'
    }
    if (questionKey(row.optimized) === current)
      return 'Revise the actual answer. Address its most important gap through clearer reasoning, a documented detail, or a conditional next step that answers the original question.'
    if (unsupportedMeasurement(row.optimized, measurementEvidence))
      return 'Remove invented results and counts. Only candidate answers or supplied résumé excerpts can support a personal achievement. Neither the job description nor coaching suggestions are candidate evidence.'
    return answerFidelityIssue(row.optimized, input.answer, input.question, conversation.filter(turn => turn.linked).map(turn => turn.answer).join('\n'))
  }
  return {
    schema: object({ optimized: text, ...(currentFormat ? { basis: choice('documented', 'inferred'),
      ...(decision.binary ? { decisionQuote: short } : {}) } : {}) }),
    modelInput: { question: input.question, answer: input.answer, role: input.role, jd: input.jd, originalExcerpts, experiences, feedback,
      ...(conversation.length ? { conversation } : {}), ...(resume ? { introductionResume: resume } : {}) },
    instructions: (intro ? introductionWorkflow : candidateReply) + ' ' + reviewRewriteWorkflow(roleReason) + ' ' + questionBrief + ' Give ONE complete answer to the selected question, not an evaluation or instructions on what to say. Fix the main gap in the original answer. ' +
      'Read the full candidate answer and the chronological conversation, including later or untagged clarifications on the same subject. A candidate’s later correction takes precedence. Only candidate replies and résumé excerpts establish personal facts. Interviewer alternatives, JD requirements and feedback are not evidence of something that happened. Keep different employers, decisions and results distinct. ' +
      'For a retrospective question about a career move, name the side the candidate took, then explain that choice using the actual sequence of work, what changed between stages, and why that matters. Do not leave the choice implicit, give both possible scripts, defer the question, or discuss missing evidence inside the speech. Never invent an exit event, offer, contract or historical motive. ' +
      (currentFormat ? 'If a personal rationale is unrecorded, provide ONE plausible rehearsal interpretation and set basis to inferred. State a clear interpretation of the documented career direction or a present preference, not an undocumented historical event presented as fact. The application labels it separately. Use documented for a supported answer or an explicitly requested hypothetical plan. ' : '') +
      (decision.binary && currentFormat ? 'In decisionQuote copy the exact words of the candidate that establish the choice. If no such words exist, use an empty string and basis inferred. Use the separate field even if the supporting statement appears in a later turn. ' : '') +
      (intro ? 'For a self-introduction, follow the duration in the actual question. Otherwise aim for two minutes (normally 400–500 Chinese characters or 230–280 English words). Use the actual answer and documented work to support the strongest matches. Shorten when evidence is thin. ' :
        'For an experience, speak in first-person STAR. For a public knowledge question, lead with the actual examples or facts requested and explain why. For a hypothetical decision, choose one action and explain its rationale. For motivation, connect the work to a concrete preference and a realistic contribution. ') +
      'Use natural spoken paragraphs. Keep editorial notes, alternatives, source commentary and disclaimers out of optimized.',
    repairInput: row => ({optimized: row.optimized.slice(0, 4200)}),
    project: row => currentFormat ? { optimized: row.optimized.trim(), basis: row.basis } : { optimized: row.optimized },
    check: row => !objection(row), correction: objection,
    failureCode: row => unsupportedMeasurement(row.optimized, measurementEvidence) ? 'source_mismatch' : 'incomplete_script',
  }
}
