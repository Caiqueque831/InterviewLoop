import { answerSkill } from './answer-skill.mjs'

export const deepDiveWorkflow = answerSkill('story')

export const progressiveProbes = 'Ask short, natural questions a hiring manager could ask aloud. Anchor each in one claim from the preceding answer. Drill into a comparison, an alternative explanation, a personal contribution or how the result was checked. Give each follow-up its own specific first-person answer, adding the next layer of reasoning instead of repeating the story.'

// These phrases describe the drafting process and cannot be rehearsed as a candidate’s own answer.
export const draftCommentary = /(?:现有|已有|所给|提供的|当前|目前|原始)(?:的)?(?:简历|材料|资料|记录|信息|证据).{0,12}(?:未|尚未|不足|缺少|缺乏|无法|不能|没有)|(?:简历|材料|资料)(?:中|里)?(?:没有|并未|未)(?:具体)?(?:记录|提供|说明|提及|披露)|(?:无法|不能)(?:据此|从(?:中|.{0,6}材料))?(?:推断|推知).{0,10}(?:具体|细节|结果)|目前没有具体记录|(?:资料|材料|信息|记录|原文|简历).{0,8}(?:暂未|并未|未能|未予|不足以|不够|不详).{0,10}(?:描述|交代|记载|具体|明确|判断|还原)|(?:需要|有待|待)(?:候选人|本人)(?:进一步)?(?:确认|核实|补充)|可复用的判断原则是|(?:the (?:available|provided) (?:information|materials?|records?|evidence)|the (?:r[ée]sum[ée]|source(?: material)?)) (?:does not|doesn’t|cannot|lacks?|is insufficient)|(?:not (?:specified|documented) in the (?:source|r[ée]sum[ée]))/iu

export const liveDeepDive = 'On a project follow-up turn, ask exactly one question and wait. Pick an object or claim the candidate just mentioned. If ownership is vague, ask what they personally changed; if the action is clear, ask what evidence or constraint made them choose it; if the decision is clear, ask what changed, for whom, and how they know, choosing just ONE of those gaps. For generic or inconsistent replies ask for one concrete instance before changing subjects. Once the account is actionable and verifiable, move to the next relevant topic. Give no model answer or score in the question.'

const speechUnits = (value, chinese) => chinese
  ? [...value.replace(/[\p{Script=Latin}\p{N}]+/gu, 'x').replace(/\s/gu, '')].length
  : (value.match(/[\p{L}\p{N}]+(?:[’'-][\p{L}\p{N}]+)*/gu) ?? []).length

const actionMarkers = [
  /^(?:首先(?=[、，,：:\s])|第[一1](?:步|点|项|(?=[、，,：:\s]))|一是|一[、，.]|first(?:ly)?\b|step one\b|1[.)、](?!\d))/iu,
  /^(?:其次(?=[、，,：:\s])|然后(?=[、，,：:\s])|第[二2](?:步|点|项|(?=[、，,：:\s]))|二是|二[、，.]|second(?:ly)?\b|next\b|step two\b|2[.)、](?!\d))/iu,
  /^(?:第[三3](?:步|点|项|(?=[、，,：:\s]))|三是|三[、，.]|third(?:ly)?\b|step three\b|3[.)、](?!\d))/iu,
]
const finalAction = /^(?:最后(?=[、，,：:\s])|finally\b)/iu
const fourthAction = /^(?:第[四4](?:步|点|项|(?=[、，,：:\s]))|四是|四[、，.]|fourth(?:ly)?\b|step four\b|4[.)、](?!\d))/iu

// An isolated drafting aside is safely removable. Keep falsifiability and real
// measurement limits: “不同批次无法直接比较” is something a candidate might say.
const editorialAside=/(?:现有|所给|目前|已有)(?:的)?(?:材料|信息|资料|证据)(?:仅|只)?支持(?:的|我|这|该|说)|(?:不足以|不能据此|无法据此)(?:声称|宣称|编出|补出)|(?:自行|凭空)(?:补出|编出|杜撰)|(?:仅凭|单凭)(?:这条|这份)(?:经历|简历)(?:去)?(?:补出|推断|编出)|(?:当时.{0,24})?需要(?:按|以)(?:我的|本人|当时|实际).{0,20}(?:真实工作记录补充|实际使用的.{0,10}为准)|(?:这(?:种|个)做法是)?我对该项工作的可复述判断逻辑|(?:the available (?:evidence|information)|the source) (?:only supports|supports only|does not establish)|I (?:cannot|can’t) (?:invent|make up) (?:a|an|the)\b/iu

export function stripDraftNotes(value) {
  if (typeof value!=='string' || !editorialAside.test(value)) return value
  return value.split('\n').map(paragraph=>paragraph.split(/(?<=[。！？；;!?])|(?<=[A-Za-z]\.)\s+(?=[A-Z])/u)
    .filter(sentence=>!editorialAside.test(sentence)).join(/\p{Script=Han}/u.test(paragraph)?'':' ').trim().replace(/；$/u,'。')).join('\n').trim()
}

const staffing=/(?:安排|指派|调拨|调配)(?:了)?(?:专人|专员|人手|下属|人员)|\b(?:assigned|appointed|allocated) (?:dedicated |specific )?(?:staff|personnel|employees)\b/iu
const staffingEvidence=/(?:安排|调配|指派|管理|带领)(?:了)?(?:人手|专人|员工|团队|人员)|负责人|带队|staff allocation|assigned staff|managed a team|team lead/iu
const training=/(?:主导|组织|举办|主持|召集|安排)(?:了|召开)?(?:一场|一次|专项|商家|内部|专门的)?(?:培训会|培训活动|培训班|工作坊)|\b(?:led|organized|hosted|ran) (?:a |the )?(?:workshop|training session)\b/iu
const trainingEvidence=/培训|讲师|授课|工作坊|workshop|training session|trainer/iu
const conditional=/(?:我会|我们会|我可以|我建议|我提议|假如|假设|如果|若|可能|是否|能否|要验证|要判断|需要(?:检验|确认)|\b(?:would|could|should|if|whether|might|hypothetically|to (?:assess|test|measure|verify|check))\b)/iu

export function personalRemitIssue(spoken,evidence) {
  for (const sentence of spoken.split(/[。！？!?；;\n]|(?<=\p{L})\.(?=\s)/u)) {
    const cause=sentence.match(/(?:确认|确定|证实|查明|发现)(?:了)?([^。，！？,]{3,48}?)(?:才?是|为)(?:最?主要|关键|根本|核心)原因/u)
    const verifiedCause=/原因|导致|归因|根因|原因在于|root cause|because of/iu.test(evidence)
    if (cause && !conditional.test(sentence) && !/(?:如何|怎么|才能|需要|还要|再去|进一步|用来)(?:.{0,4})(?:确认|确定|查明|证实)/u.test(sentence)
        && !(verifiedCause && sharesSourceTerms(cause[1],evidence)))
      return 'A possible explanation is stated as a confirmed finding. Work through a specific record or observation: if signal A is present, take one action; if signal B is present, change the response. Do not announce which cause actually won unless the source tells you.'
    for (const clause of sentence.split(/[，,]/u)) {
      if (/(?:建议|提议|请主管|需由|建议由|ask (?:a|the) manager|recommend)/iu.test(clause)) continue
      if (staffing.test(clause) && !staffingEvidence.test(evidence) || training.test(clause) && !trainingEvidence.test(evidence))
        return 'The draft assigns staff or creates a training event beyond the applicant’s stated remit. Keep the action at the source level: what I personally examined, what I sent to whom, and how I checked the next handoff. This also applies to follow-up answers.'
    }
  }
  return ''
}

// Providers often return the same spoken list inline, in Markdown, or as ordinary transitions.
export function spokenParagraphs(value) {
  return value.replace(/\*\*([^*\n]{1,24})\*\*/gu,'$1')
    .replace(/^[ \t]*[-*•][ \t]+/gmu,'')
    .replace(/([。！？.!?；;])\s*(?=(?:第[一二三四1234](?:步|点|项|(?=[、，,:：]))|[一二三四]是|首先[、，,：:]|其次[、，,：:]|最后[、，,：:]|(?:First|Second|Third|Fourth|Finally)[,:]))/giu,'$1\n\n')
    .replace(/^\s*[（(]([一二三四1234])[）)]\s*/gmu,'$1、')
    .replace(/^\s*([1234])[）)]\s*/gmu,'$1、').trim()
}

function sharesSourceTerms(answer, source) {
  const body=compact(answer)
  if (!body || !compact(source)) return false
  // Translated prose cannot be verified by literal word overlap; the writer already receives
  // only one resolved source, and the same substantive and quantitative checks still apply.
  if (/\p{Script=Han}/u.test(source)!==/\p{Script=Han}/u.test(answer)) return true
  const words=source.toLowerCase().match(/[a-z]{4,}/gu) ?? []
  const filler=/^(?:with|that|this|from|were|have|been|which|then|also|using|used|work|team|some|when|than)$/u
  if (words.some(word=>!filler.test(word) && body.includes(word))) return true
  const han=source.match(/\p{Script=Han}+/gu) ?? []
  const common=new Set(['通过','进行','负责','协助','相关','工作','然后','根据','我们','我的','项目','这次','方面','需求','情况','需要','之后','最后','可以'])
  for (const run of han) {
    for (let index=0;index+3<=run.length;index++) if (body.includes(run.slice(index,index+3))) return true
  }
  const shared=new Set()
  for (const run of han) for (let index=0;index+2<=run.length;index++) {
    const term=run.slice(index,index+2)
    if (!common.has(term) && body.includes(term)) shared.add(term)
  }
  return shared.size>=2
}

function chinesePercent(amount) {
  const digits = '零一二三四五六七八九'
  const [whole, fraction] = amount.replaceAll('两','二').replaceAll('〇','零').split('点')
  let total=0, digit=0
  for (const char of whole) {
    const place = {十:10,百:100,千:1000}[char]
    if (place) { total+=(digit || 1)*place; digit=0 }
    else digit=digits.indexOf(char)
  }
  return String(total+digit)+(fraction ? '.'+[...fraction].map(char=>digits.indexOf(char)).join('') : '')
}

export function claimedNumbers(value) {
  const numbered = value.normalize('NFKC').replace(/(?<=\d),(?=\d{3}(?:\D|$))/gu, '')
    .replace(/百分之([零〇一二两三四五六七八九十百千]+(?:点[零〇一二三四五六七八九]+)?)/gu, (_,amount)=>chinesePercent(amount)+'%')
    .replace(/([零〇一二两三四五六七八九十百千]+(?:点[零〇一二三四五六七八九]+)?)个百分点/gu, (_,amount)=>chinesePercent(amount)+'个百分点')
    // Classification/period names and list structure are not business results.
    .replace(/(?<![A-Za-z0-9])(?:[BCDG]2[BCG]|5W1H|4P[s]?|P[0-3]|Q[1-4]|5G|4G|3C)(?![A-Za-z0-9])/giu,'')
    .replace(/(?:分(?:为|成)|拆(?:成|为)|从|以下|按)\s*[1-5]\s*(?:(?:个|种|个不同的)?(?:步骤|维度|环节|层级|部分|角度|阶段|条件|指标)|步)/gu,'')
    .replace(/(?:in|into) (?:the following )?[1-5] (?:steps|stages|parts|groups|buckets|dimensions)/giu,'')
    .replace(/^[ \t]*(?:第[1-4](?:步|点|项|(?=[、，,：:\s]))|[1-4][.)、](?!\d))/gmu, '')
  return [...numbered.matchAll(/(\d+(?:\.\d+)?)[ \t]*(%|个百分点|percentage points?\b|percent(?:age)?\b|per cent\b)?/giu)]
    .map(([, amount, unit]) => String(Number(amount)) + (!unit ? '' : /点|points/iu.test(unit) ? 'pp' : '%'))
}

// A proposed exercise can describe what to test. A retrospective result may
// claim only what the cited project establishes. A conversion rate, coverage
// rate, and value sold are different outcomes even when the number is the same.
export function unsupportedOutcomeClaim(spoken, evidence) {
  const doc=evidence.toLowerCase()
  const sentences=spoken.split(/[。！？!?；;\n]|(?<=\p{L})\.(?=\s)/u)
  const projected=/(?:我会|我们会|我可以|我计划|我希望|我想先|假如|假设|如果|若|是否|能否|要验证|要判断|需要(?:检验|确认)|\b(?:would|could|should|if|whether|hypothetically|to (?:assess|test|measure|verify|check))\b)/iu
  const adoption=/(?:推动|推进|确保|实现|完成|成功|最终|已(?:经)?).{0,12}(?:方案|建议|策略|技术成果).{0,9}(?:落地|实施|采纳|转化|上线)|(?:方案|建议|策略).{0,7}(?:得到采纳|已实施|顺利落地)|\b(?:implemented (?:my|the|our|these) (?:recommendations?|proposal)|(?:recommendations?|proposal) (?:was|were) (?:implemented|adopted))\b/iu
  const delivered=/(?:实施|采用|采纳|落地|上线|部署|投产|转化落地|deployed|implemented|adopted|launched)/iu
  const gain=/(?:显著|大幅|明显|成功)(?:提高|提升|降低|缩短|增加|减少|加快|改善)|(?:提高|提升|降低|缩短|增加|减少|加快|改善)(?:了|其)|(?:明显|显著)(?:上升|增长|下降)|(?:实现|带来)(?:了)?.{0,12}(?:增长|提升|改善)|\b(?:significantly (?:improved|increased|reduced)|(?:increased|raised|lifted|improved|reduced) (?:our |the )?)/iu
  const outcomes=[
    [/成交额|销售额|交易额|(?<![A-Za-z])GMV(?![A-Za-z]|\s*覆盖)/iu,/成交额|销售额|交易额|GMV(?!\s*覆盖)|sales revenue|gross merchandise value/iu],
    [/成功率|success rate/iu,/成功率|success rate/iu],[/参与度|engagement/iu,/参与度|engagement/iu],
    [/认知度|awareness/iu,/认知度|awareness/iu],[/违规发生率|违规率|violation rate/iu,/违规(?:发生)?率|violation rate/iu],
    [/转化率|conversion rate/iu,/转化率|conversion rate/iu],[/效率|efficiency/iu,/效率|efficiency|提效/iu],
    [/准确(?:性|率|度)|accuracy/iu,/准确(?:性|率|度)|accuracy/iu],[/执行率|execution rate/iu,/执行率|execution rate/iu],
    [/交付(?:延误|延期)|供应链延误|delivery delays?/iu,/交付(?:延误|延期)|供应链延误|delivery delays?/iu],
  ]
  for (const sentence of sentences) {
    if (projected.test(sentence)) continue
    if (adoption.test(sentence) && !delivered.test(doc))
      return 'The source supports a diagnosis or recommendation; the draft presents implementation as something that already happened. State the actual handoff and show how implementation could be verified.'
    if (gain.test(sentence) && outcomes.some(([term,support])=>term.test(sentence) && !support.test(doc)))
      return 'The draft credits work with an unverified business outcome. Retain only the original metric and its scope; show how you would test the wider effect instead of claiming it happened.'
    const tools = sentence.match(/(?<![A-Za-z])(?:CRM|Salesforce|HubSpot|Excel|Tableau|Python|SQL|SPSS|SAP)(?![A-Za-z])/giu) ?? []
    if (/(?:我|我们).{0,18}(?:使用|运用|借助|通过|搭建)|\b(?:i|we) (?:used|built|created)\b/iu.test(sentence) && tools.some(tool=>!doc.includes(tool.toLowerCase())))
      return 'The account names an unverified tool as something the candidate actually used. Describe the fields, comparison and decision, or present the tool as a possible approach.'
  }
  return ''
}

const compact = value => value.toLowerCase().normalize('NFKC').replace(/[^\p{L}\p{N}]/gu, '')

// A copied clause often appears inside a sentence prefixed with “我先”, so
// comparing complete sentences alone misses numbered rewrites of the same bullet.
function copiedFraction(body, reference, size) {
  if (body.length < size || reference.length < size) return 0
  let end = 0, covered = 0
  for (let at = 0; at <= body.length-size; at++) {
    if (!reference.includes(body.slice(at,at+size))) continue
    covered += at+size - Math.max(at,end)
    end = at+size
  }
  return covered / body.length
}

// Require observable discrimination, not a particular field, tool or framework.
// Used only to detect boilerplate; a decision can be described in many other ways.
const stockActions = /(?:收集(?:相关|所需)?(?:资料|信息|数据)|(?:分析|整理)(?:相关|已有|现有|收集的)(?:资料|信息|数据)|(?:深入|全面|系统)(?:开展|进行)?分析|持续(?:推进|优化|跟进)|(?:保证|确保)(?:项目|工作|任务)(?:顺利|有序)|(?:及时|积极)(?:沟通|协调|跟进)|复盘总结|总结经验|提出(?:改进|优化)(?:方案|建议)|\b(?:collect(?:ed)? (?:the |relevant )?(?:data|information)|conduct(?:ed)? (?:a |an )?(?:thorough |comprehensive )?analysis|communicat(?:e|ed) with stakeholders|ensur(?:e|ed) (?:timely|smooth) (?:delivery|progress)|continuously improv(?:e|ed))\b)/iu
const distinction = /(?:只有|除非|一旦|反过来|反之|否则|如果|同一(?:批|笔|项|组|口径|条件|时)|分别(?:比较|核对|核算)|区分|排除|逐(?:条|项|笔|段)|哪一(?:步|份|项|类|环)|能否|对不上|相反|分母|交叉(?:验证|核对)|核验|而非|而不是|保留.{1,14}(?:剔除|去掉|排除)|\b(?:if|unless|otherwise|rather than|rule out|distinguish|whereas|same (?:batch|period|sample|unit)|one by one|line by line|against (?:the |a )?(?:source|original)|denominator)\b)/iu

function actionDepthIssue(paragraphs, source, chinese) {
  const originals = compact(source)
  const steps = paragraphs.map(p=>compact(p.replace(/^(?:(?:第[一二三四1234](?:步|点|项)?|首先|其次|最后|最终|一是|二是|三是|四是|first(?:ly)?|second(?:ly)?|third(?:ly)?|fourth(?:ly)?|finally|next)[、，,:.\s]*|[1234][.)、]\s*)/iu,'')))
  const size = chinese ? 7 : 18
  const copied = steps.filter(p=>copiedFraction(p,originals,size) > 0.71).length
  const repeated = steps.some((p,i)=>steps.slice(i+1).some(other=>copiedFraction(p,other,size)>0.82 && copiedFraction(other,p,size)>0.82))
  const distinguishingSteps = paragraphs.map(p=>p.replace(/(?:如果|一旦)(?:出现|发现|遇到|有)(?:了)?(?:任何|一些|相关)?(?:问题|困难|异常|偏差)|if (?:there (?:is|are)|we (?:find|see|encounter)) (?:any |an? )?(?:issues?|problems?|difficulties)/giu,''))
  const emptySteps = distinguishingSteps.filter(p=>stockActions.test(p) && !distinction.test(p))
  if (repeated || (copied >= 2 && copied*2 >= steps.length))
    return 'These action paragraphs restate the bullet or repeat the same operation. Rewrite them around one decision: work through a particular input, compare two plausible explanations, then show how that finding changes the action or deliverable.'
  if (emptySteps.length >= 2 && !distinguishingSteps.some(p=>distinction.test(p)))
    return 'The actions are generic activities. Add a worked comparison or concrete example, the criterion that changes the next move, and the usable output. Keep the original result and the candidate’s level of ownership.'
  return ''
}

export function deepDiveIssue(script, source, language, action = script, format = 'full') {
  if (draftCommentary.test(script)) return 'Remove commentary about missing information. Replace it with a concrete, plausible decision method in the candidate’s voice; put any detail to confirm outside the script.'
  const compactDraft = format !== 'full'
  const chinese = language ? language === 'zh' : /\p{Script=Han}/u.test(script)
  const length = speechUnits(script, chinese)
  if (chinese ? !/\p{Script=Han}/u.test(script) : !/\b(?:I|my|we|our)\b/iu.test(script)) return 'Write a first-person answer in the requested interview language.'
  // Allow ordinary variation in punctuation, proper nouns and contractions.
  if (length < (chinese ? (compactDraft ? 100 : 235) : (compactDraft ? 45 : 100)) || length > (chinese ? 900 : 400))
    return 'Develop one directly speakable story of about 400–500 Chinese characters or 190–250 English words, excluding probes. Explain the reasoning in three actions, the documented deliverable and a reusable decision rule.'
  if (!/(?:我|\b(?:i|my|we|our)\b)/iu.test(script) || !sharesSourceTerms(compactDraft ? action : script,source))
    return 'Use at least one concrete object from this source point and describe the candidate’s own handling of it.'
  const paragraphs = spokenParagraphs(action).split(/\n+/u).map(p => p.trim()).filter(Boolean)
  // “Finally” can introduce either the third action or a fourth after an explicit third.
  const explicitThird = paragraphs.some(p => actionMarkers[2].test(p))
  const finalIsFourth = explicitThird && paragraphs.some(p=>finalAction.test(p))
  const markers = [...actionMarkers]
  if (!explicitThird) markers[2] = finalAction
  if (finalIsFourth || paragraphs.some(p=>fourthAction.test(p))) markers.push(finalIsFourth ? finalAction : fourthAction)
  let last = -1
  if (!/(?:因为|为了|这样|区分|判断|否则|以便|如果|依据|核实|确认|才能|区别|决定|一旦|是否|优先|前提|假设|比对|检验|筛选|对比|差异|核对|排除|先看|先查|优劣|只有|即使|取决于|值得|根据|选择|比较|\b(?:because|before|if|otherwise|when|unless|prioriti[sz]e|decide|choose|compare|instead|whether|so that|to check|to distinguish|to confirm)\b)/iu.test(action))
    return 'Explain one judgment, its reason, and how it informed the next step.'
  const actionSteps = []
  for (const marker of format === 'spoken' ? [] : markers) {
    const i = paragraphs.findIndex(p => marker.test(p))
    if (i <= last || paragraphs.slice(i + 1).some(p => marker.test(p)) || speechUnits(paragraphs[i], chinese) < (chinese ? (compactDraft ? 10 : 22) : (compactDraft ? 5 : 12)))
      return 'Start three separate, developed action paragraphs with 第一步、第二步、第三步 or First, Second, Third. Give each a concrete object, a judgment or reason, and what followed.'
    actionSteps.push(paragraphs[i])
    last = i
  }
  // A shorter but substantive alternative can pass without padding. A short
  // sequence of summary statements still needs development in a full story.
  if (!compactDraft && length < (chinese ? 375 : 170)
      && actionSteps.filter(step=>distinction.test(step)).length < 2)
    return 'Develop the working method, not the word count. Explain how the candidate would distinguish two explanations and use the finding to change a decision, then show the useful output.'
  if (!compactDraft && actionSteps.length && !actionSteps.some(step=>distinction.test(step)))
    return 'Show one decision fork in the actions: what observation would make you choose one action, which different observation changes that action? Work it through on a specific item.'
  if (!compactDraft && !/(?:核对|复核|核算|核验|验证|检查|复查|回查|对照|对齐|确认|回看|验收|复听|复测|抽查|复盘|留存|回访|比对|检验|能否|有没有|是否|判断.{1,9}(?:成效|效果)|\b(?:check|verify|verified|verification|confirm|review|compare|test|reconcile|trace|match|whether|signed|checklist)\b)/iu.test(script))
    return 'Give a verification the candidate could repeat: which record, sample or comparable subject would you check, and what would count as success?'
  const shallow = actionDepthIssue(actionSteps.length ? actionSteps : paragraphs, source, chinese)
  if (shallow) return shallow
  const original = compact(source)
  const sentences = script.split(/[。！？!?;；\n]|(?<=\p{L})\.(?=\s)/u)
    .map(s => compact(s.replace(/^(?:第[一二三四]步|first|second|third|fourth)[、，,.\s]*/iu, ''))).filter(s => s.length >= 12)
  const copied = sentences.filter(s => original.includes(s)).reduce((length,s) => length+s.length, 0)
  if (copied > compact(script).length / 2)
    return 'Most of this answer repeats the source. Explain the actual judgment, why the approach fit the obstacle, what it produced and when the method would change.'
  return ''
}
