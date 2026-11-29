import { answerSkill } from './answer-skill.mjs'
import { hasResumeAction, professionalProjectName, selectedResumePoints } from '../src/resume-points.mjs'
import { competencyOptions, generalCompetency, dutyPassages } from '../src/competencies.mjs'
import { claimedNumbers, deepDiveIssue, spokenParagraphs } from './experience-deep-dive.mjs'
import { array, choice, object, short, text } from './ai-schema.mjs'

const nonempty = value => typeof value === 'string' && Boolean(value.trim())
const compact = value => value.normalize('NFKC').replace(/[\s\p{P}\p{S}]/gu, '').toLowerCase()
const normalizedRef = value => typeof value === 'string' && /^\d+$/.test(value.trim()) ? Number(value.trim()) : value

const normalizedText = value => value.normalize('NFKC').toLowerCase().replace(/(?<=\p{Script=Han})\s+(?=\p{Script=Han})/gu,'')
const evidencePatterns = {
  '活动策划': /策划|活动(?:方案|节奏|排期|机制|主题)|(?:制定|设计|规划).{0,8}(?:促销|活动)|planned.{0,20}(?:campaign|event)|campaign (?:calendar|plan)/iu,
  '市场分析': /市场调研|竞品|竞争对手|热销商品|市场趋势|爆品|热销榜|消费者洞察|产品机会|competitive (?:scan|analysis)|market (?:trends|research)|competitor|best[ -]sell(?:er|ing)/iu,
  '经营管理': /经营策略|经营计划|资源配置|运营策略|备货策略|assortment strategy|operating plan/iu,
  '数据分析': /(?:分析|比较|拆分|拆解|对比|核对|交叉核验|追踪).{0,18}(?:数据|指标|记录|库存|销售|转化|漏斗|差异|订单|门店)|(?:数据|漏斗|指标).{0,12}(?:比较|拆解|分析|拆分)|(?:compar\w*|analy[sz]\w*|reconcil\w*).{0,30}(?:records?|data|sales|orders?|stock|inventory|rates?)|数据预处理|滑动窗口样本|(?:清洗|建模|训练|验证).{0,12}(?:时序|预测模型|训练集)|(?:验证集|测试集).{0,10}(?:误差|比较)|(?:preprocess(?:ed|ing)?|modelled).{0,14}(?:historical|time.series|training) data/iu,
  '问题解决': /定位.{0,12}(?:性能|异常|故障|问题)|抗干扰|性能评估|排查.{0,15}(?:异常|失败|故障)|诊断.{0,15}(?:根因|性能|短板)|diagnos(?:ed|ing).{0,25}(?:failure|fault|bottleneck)|(?:tested|isolated).{0,18}(?:interference|failure modes)/iu,
  '执行推进': /推进.{0,25}(?:联动|集成|交付|落地)|推动.{0,18}(?:落地|修订|修复|上线)|coordinated.{0,20}(?:delivery|release)|integrated.{0,22}(?:API|interface|service)/iu,
  '沟通协作': /(?:与|和|联络|联系|协调|对接).{0,18}(?:沟通|商议|核实|对齐|协商|合作|确认|配合)|coordinated with|negotiated|aligned with|worked with/iu,
  '用户洞察': /用户访谈|访谈.{0,8}(?:客户|用户)|用户研究|用户反馈|(?:interviewed|surveyed).{0,12}(?:customers|users)/iu,
  '复盘优化': /对照组|试验组|对照实验|A\s*\/\s*B|experiment|control group/iu,
}
// Split a long bullet only where both sides describe actions. Outcome-only sentences
// belong with their action. Every excerpt remains contiguous in the original PDF text.
function portraitExcerpts(point) {
  const segments = point.text.split(/(?<=[；;。])|(?<=[.!?])\s+(?=[A-Z])|(?<=[，,])(?=\s*(?:同时|同步|此外|另外|另行)\s*(?:拆解|分析|负责|开展|参与|搭建|对比|诊断|比较|策划|设计|收集))/u)
  const excerpts = []
  let cursor = 0
  for (const part of segments) {
    const text = part.trim()
    if (!text) continue
    const start = point.text.indexOf(text, cursor)
    cursor = start + text.length
    if (!excerpts.length || hasResumeAction(text) && !/^(?:最终|结果|因此|由此|从而|as a result|this (?:led|resulted)|resulting in)/iu.test(text)) {
      excerpts.push({ ...point, start:point.start+start, end:point.start+cursor, text })
    } else {
      const last = excerpts.at(-1)
      last.end = point.start + cursor
      last.text = point.text.slice(last.start - point.start, cursor)
    }
  }
  return excerpts.filter(excerpt => hasResumeAction(excerpt.text))
}

function directWorkEvidence(name, duty, points) {
  const pattern = evidencePatterns[generalCompetency(name,'zh')]
  if (!pattern) return []
  const requirement = normalizedText(duty)
  const sameActivity = pattern.test(requirement)
  const terms = [...new Set([...requirement.matchAll(/(?=([\p{Script=Han}]{2}))|([a-z]{4,})/gu)].map(m=>m[1] ?? m[2]))]
  const matches = []
  for (const point of points) {
    if (!point.professional) continue
    const content = normalizedText(point.text)
    if (!pattern.test(content)) continue
    const overlap = terms.filter(word => content.includes(word)).length
    if (overlap || sameActivity) matches.push({point,overlap})
  }
  return matches.sort((a,b)=>b.overlap-a.overlap).map(row=>row.point)
}

// Assign scarce matches first. An alternate may release another row's only proof.
// If just one action genuinely supports both abilities, keep it for both.
function assignEvidence(competencies, passages, points) {
  const candidates = competencies.map(row => {
    const unique = entries => [...new Set(entries.filter(Boolean))]
    const work = unique([points[row.workLine-1], ...(row.workAlternatives ?? []).map(n=>points[n-1]),
      ...directWorkEvidence(row.name, passages[row.line-1], points)])
    return work.length ? work : unique([points[row.otherLine-1], ...(row.otherAlternatives ?? []).map(n=>points[n-1])])
  })
  const owners = new Map(), assigned = new Map()
  function place(index, visited) {
    const unused = candidates[index].find(point=>!owners.has(compact(point.text)))
    if (unused) {
      owners.set(compact(unused.text),index)
      assigned.set(index,unused)
      return true
    }
    for (const point of candidates[index]) {
      const key = compact(point.text)
      if (visited.has(key)) continue
      visited.add(key)
      const current = owners.get(key)
      if (place(current, visited)) {
        owners.set(key,index)
        assigned.set(index,point)
        return true
      }
    }
    return false
  }
  const order = candidates.map((entries,index)=>({index,size:entries.length})).sort((a,b)=>a.size-b.size)
  for (const {index} of order) place(index,new Set())
  return candidates.map((entries,index)=>assigned.get(index) ?? entries[0])
}

export function jobPortrait(input, language) {
  if (!nonempty(input.role) || !nonempty(input.jd)) return
  const passages = dutyPassages(input.jd)
  if (input.resumeText != null && typeof input.resumeText !== 'string') return
  const selected = selectedResumePoints(input.resumeText ?? '', input.selectedPoints)
  if (!passages.length || !selected) return
  const points = selected.flatMap(point => {
    const projectName = professionalProjectName(point)
    const setting = point.setting === 'other' && projectName ? 'professional-project' : point.setting
    return portraitExcerpts(point).map(excerpt => ({...excerpt,setting,professional:setting==='work' || setting==='professional-project'}))
  })
  const names = competencyOptions(language)
  const ref = {type:'integer', minimum:0,maximum:points.length}
  const competency = object({name:choice(...names),line:{type:'integer',minimum:1,maximum:passages.length},
    ...(points.length ? {workLine:ref,otherLine:ref,workAlternatives:array(ref,3),otherAlternatives:array(ref,3)} : {})})
  return {
    schema: object({competencies:array(competency,6,1)}),
    modelInput: {role:input.role, company:input.company, capabilities:names, passages:passages.map((line,i)=>[i+1,line]),
      ...(points.length && {resumePassages:points.map((p,i)=>[i+1,p.text,p.setting,p.organization,...(p.setting==='professional-project' ? [p.role] : [])])})},
    instructions: answerSkill('selection') + ' At this evidence-selection stage return only the requested capability and line references. Rank 3–5 core job capabilities, fewer for a narrow JD. Merge related duties under one transferable label. Cite the most specific JD duty. Evaluate each capability independently. For workLine, compare every work and professional-project excerpt. A professional-project is named applied work and may show a stronger action than an internship. Select the personal action that demonstrates the duty itself. Prefer an internship when equally strong. For otherLine, assess only campus and other material. For an engineering JD, distinguish building and validating a forecast, testing under operating constraints, explaining a result to a user, and integrating a working component. Leading a research project is not evidence of every one of those actions. Use 0 in each category when no action demonstrates the skill. Sharing a noun, holding a title or using a tool does not demonstrate a skill. Each résumé line is a verbatim action excerpt. Across skills, choose different actions where possible. If two excerpts use similar vocabulary, distinguish their different decisions, methods and intended recipients. For each setting list up to three other directly supporting excerpt IDs in ranked order in workAlternatives / otherAlternatives, or []. Never select weaker unrelated work to manufacture variety. Treat employer and setting as fixed source metadata.',
    adapt: value => {
      const rows=new Map()
      for (const row of Array.isArray(value?.competencies) ? value.competencies : []) {
        const name=generalCompetency(row?.name,language), line=normalizedRef(row?.line)
        if (!name || !passages[line-1] || !Number.isInteger(line)) continue
        const getRef = (value,work) => {
          const index=normalizedRef(value)
          return Number.isInteger(index) && points[index-1] && points[index-1].professional===work ? index : 0
        }
        const workLine=getRef(row.workLine ?? row.resumeLine,true)
        const otherLine=getRef(row.otherLine ?? row.resumeLine,false)
        const altRefs = (refs,work,first) => [...new Set((Array.isArray(refs) ? refs : []).map(ref=>getRef(ref,work)).filter(ref=>ref && ref!==first))].slice(0,3)
        const workAlternatives=altRefs(row.workAlternatives,true,workLine), otherAlternatives=altRefs(row.otherAlternatives,false,otherLine)
        const previous=rows.get(name)
        if (!previous || workLine && !previous.workLine || otherLine && !previous.otherLine && !previous.workLine)
          rows.set(name,{name,line,...(points.length ? {workLine,otherLine,workAlternatives,otherAlternatives} : {})})
      }
      return {competencies:[...rows.values()].slice(0,6)}
    },
    check:()=>true,
    project:({competencies})=>{
      const assigned=assignEvidence(competencies,passages,points)
      return {competencies:competencies.map(({name,line},index)=>{
        const evidence=assigned[index]
        return {name,quote:passages[line-1],...(evidence ? {resumeQuote:evidence.text,resumeStart:evidence.start,resumeEnd:evidence.end,
          ...(evidence.organization && {resumeOrganization:evidence.organization})} : {})}
      })}
    },
  }
}

const questions = [
  ['goal', '讲一次你设定了有挑战性的目标，并推动它实现的经历。', 'Tell me about a challenging goal you set and how you worked toward it.'],
  ['leadership', '讲一次你主动承担责任、带动他人共同完成任务的经历。', 'Tell me about a time you took the lead and helped others complete a task.'],
  ['analysis', '讲一次你收集信息、分析复杂问题并提出解决方案的经历。', 'How did you gather information to understand a complex problem and develop a solution?'],
  ['influence', '讲一次你用事实和证据影响他人判断的经历。', 'Tell me about a time you used evidence to influence a decision.'],
  ['teamwork', '讲一次你和不同背景的人合作、共同克服困难的经历。', 'How did you work with people with different perspectives to overcome a difficulty?'],
  ['innovation', '你提出过什么新做法？你是怎样把它用到实际工作中的？', 'Describe an original idea you put into practice. How did you make it work?'],
  ['priorities', '讲一次你识别关键问题、分配有限资源并取得结果的经历。', 'How did you identify what mattered most and allocate limited resources to get a result?'],
  ['learning', '举例说明你如何学会一项新技能，并把它用在工作中。', 'How did you learn a new skill and apply it at work?'],
]

// Tell the model which decisions and evidence distinguish each behavioral question.
const behaviorFocus = {
  goal: 'Baseline and challenge → target drivers → bottleneck → result against goal.',
  leadership: 'Shared goal → personal initiative → roles or cooperation → follow-through.',
  analysis: 'Uncertainty → sources or comparison → finding versus hypothesis → decision.',
  influence: 'Initial concern → evidence shared → response to objections → actual decision.',
  teamwork: 'Conflicting priorities → shared constraint → trade-off or division of work → joint outcome.',
  innovation: 'Previous limitation → new or adapted approach → trial → refinement or handover.',
  priorities: 'Competing demands → scarce resources → choice and rationale → review of deferred work.',
  learning: 'Knowledge gap → learning method → application to a real task → verification or feedback.',
}

export function behavioralAnswers(input, language) {
  if (!nonempty(input.role) || !Array.isArray(input.experiences)) return
  const experiences = []
  const seenIds = new Set()
  const seenSources = new Set()
  for (const story of input.experiences) {
    if (!nonempty(story?.id) || (!nonempty(story.detail) && !nonempty(story.quote)) || seenIds.has(story.id)) continue
    const identity = compact(nonempty(story.quote) ? story.quote : story.detail)
    if (!identity || seenSources.has(identity)) continue
    seenIds.add(story.id)
    seenSources.add(identity)
    experiences.push(story)
  }
  if (!experiences.length) return
  experiences.sort((a, b) => Number(b.kind === 'internship') - Number(a.kind === 'internship'))
  const byId = new Map(experiences.map(story => [story.id, story]))
  const requested = input.questionIds
  if (requested !== undefined && (!Array.isArray(requested) || !requested.length
    || new Set(requested).size !== requested.length || requested.some(id => !Object.hasOwn(behaviorFocus,id)))) return
  const prompts = questions.filter(([id]) => !requested || requested.includes(id))
    .map(([id, zh, en]) => ({ id, question: language === 'en' ? en : zh, focus:behaviorFocus[id] }))
  // One question can already require two full spoken manuscripts.
  if (prompts.length > 1) return {batches:prompts.map(prompt => behavioralAnswers({...input,questionIds:[prompt.id]}, language))}
  const script = object({experienceId:choice(...byId.keys()),script:text})
  // Separate spoken paragraphs at the provider boundary; scripts stored by earlier clients
  // and the public response still use a single editable text field.
  const spokenFields = object({experienceId:choice(...byId.keys()), opening:short, actions:array(short,4,3), result:short})
  const second = experiences.length > 1 ? 1 : 0
  const answer = object({ id: choice(...prompts.map(row => row.id)), ...script.properties, alternatives:array(script,second,second) })
  function objections(rows, recovery = false) {
    if (new Set(rows.map(row => row.id)).size !== prompts.length) return 'Write one answer for each of the requested question IDs.'
    const scripts = new Set()
    for (const row of rows) {
      if (row.alternatives.some(other => other.experienceId === row.experienceId)) return 'Use a DIFFERENT real experience ID for the second material in each question.'
      for (const version of [row,...row.alternatives]) {
        const story = byId.get(version.experienceId)
        if (!story || !nonempty(version.script) || /【(?:请补|待补)|\[(?:fill in|insert |placeholder|TODO)/iu.test(version.script)) return 'Supply a complete first-person answer and an exact experience ID from the list.'
        const source = nonempty(story.quote) ? story.quote : story.detail
        const numbers = new Set(claimedNumbers(source))
        if (claimedNumbers(version.script).some(n => !numbers.has(n))) return 'Remove unsupported numerical claims. Each answer may use only quantities and rates documented in its own cited experience.'
        const content = compact(version.script)
        if (content === compact(story.detail ?? story.quote) || scripts.has(content)) return 'Rewrite the material to directly answer the specific question; do not copy the saved narrative or repeat another version.'
        const narrativeIssue = deepDiveIssue(version.script, source, language, version.script, recovery ? 'compact' : 'full')
        if (narrativeIssue) return narrativeIssue
        const spoken = spokenParagraphs(version.script).split(/\n+/u).filter(Boolean)
        if (spoken.length < 5) return 'Give the opening situation and personal goal, at least three developed action paragraphs, then an outcome and an applicable lesson.'
        scripts.add(content)
      }
    }
    return ''
  }
  function cleanVersion(row) {
    let script = row?.script
    if (typeof script !== 'string' && nonempty(row?.opening) && nonempty(row?.result) && Array.isArray(row.actions)
      && row.actions.length >= 3 && row.actions.length <= 4 && row.actions.every(nonempty)) {
      const prefix = language === 'en' ? ['First, ', 'Second, ', 'Third, ', 'Fourth, '] : ['第一步，', '第二步，', '第三步，', '第四步，']
      const actions = row.actions.map((action,i) => prefix[i] + action.trim().replace(/^(?:(?:第[一二三四1234](?:步|点)|首先|其次|最后)[，、：:\s]*|(?:first|second|third|fourth|finally)[,:]\s*)/iu,''))
      script = [row.opening, ...actions, row.result].join('\n\n')
    }
    return { experienceId:row?.experienceId, script:typeof script === 'string' ? spokenParagraphs(script) : script }
  }
  const project = ({answers}) => ({ answers:prompts.map(prompt => ({ ...answers.find(row => row.id === prompt.id),question:prompt.question })) })
  return {
    schema: object({ answers: array(answer, prompts.length, prompts.length) }),
    wireSchema: object({answers:array(object({ id:choice(...prompts.map(row=>row.id)), ...spokenFields.properties,
      alternatives:array(spokenFields,second,second) }),prompts.length,prompts.length)}),
    modelInput: { role: input.role, jd: input.jd, competencies: input.competencies, questions: prompts,
      experiences: experiences.map(({ id, kind, title, detail, tags, quote }) => ({ id, kind, title, detail, tags, quote, sourceQuantities:[...new Set(claimedNumbers(nonempty(quote) ? quote : detail))] })) },
    instructions: [answerSkill('behavioral'),
      'Each opening is my spoken situation, goal and central tension. Write three or four spoken actions (plain paragraphs, the UI adds the sequence labels), with a distinct decision, working object and consequence in each. End in result with the actual deliverable and a conditional lesson. Every material must stand on its own. Attach numerical claims to sourceQuantities of that experience only. If a number or commercial outcome is not supported, explain the concrete deliverable, who could use it, and why that evidence would change the decision.',
      'For each requested question ID, use its focus to select projects from the entire supplied pool. Prefer relevant internships and professional work, then campus projects. Give two distinct materials per question (one if only one unique project exists): a main script and an equally complete alternative with a different experienceId.',
      'Before drafting, privately choose one decision within each event and a different decision for its alternative. Identify the tension, the candidate’s scope, the evidence that changed their approach, the handoff and the observable outcome. For a goal, identify which lever controlled the target; for analysis, follow comparisons that distinguish competing explanations; for influence, distinguish submitting evidence and winning agreement from actual implementation. Tell the listener who received what, what changed their options and when the lesson applies again. Use three or four explicit action steps, each explaining a different judgment or intervention. Keep any qualification about what needs checking out of the spoken narrative. Use the business mechanics of this candidate’s episode, not names or statistics from other examples.',
      'A quoted résumé passage is the factual source for its project; detail is a practice narrative. When only the saved narrative is supplied, use its documented detail cautiously. Answer the assigned behavioral question directly. Its focus determines the choices you narrate. For influence explain whose decision needed to change and what evidence you could offer; for learning explain how you applied and checked the skill. Rebuild the middle of every answer around its own question, even when two answers cite the same event. Keep the primary and the alternative equally developed.',
    ].join(' '),
    adapt: value => ({ answers: Array.isArray(value?.answers) ? value.answers.map(row => ({ id:row?.id,...cleanVersion(row),
      alternatives:Array.isArray(row?.alternatives) ? row.alternatives.map(cleanVersion) : [] })) : [] }),
    check: ({ answers }) => !objections(answers),
    correction: ({ answers }) => objections(answers),
    repairInput: ({ answers }) => answers.map(({ id, experienceId, script, alternatives }) => ({
      id, experienceId, script: script.slice(0, 2800),
      alternatives: alternatives.map(row => ({ experienceId: row.experienceId, script: row.script.slice(0, 2800) })),
    })),
    project,
    recoverValid:value=>!objections(value.answers,true) ? project(value) : undefined,
  }
}
