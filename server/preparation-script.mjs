import { object, short, text } from './ai-schema.mjs'

// These are the provider's writing fields. Saved versions and the browser use normal spoken prose.
const whyParts = object({attraction: short, personalReason: text})
const caseParts = object({opening: short, diagnose: text, choose: text, verify: text, result: short})

export function preparationWire(schema, kind) {
  if (!kind) return undefined
  return object({...schema.properties, script: kind === 'why' ? whyParts : caseParts})
}

export function renderPreparationScript(script, kind, language) {
  if (typeof script === 'string' || !kind || !script || typeof script !== 'object') return script
  const fields = kind === 'why' ? ['attraction','personalReason'] : ['opening','diagnose','choose','verify','result']
  if (!fields.every(key => typeof script[key] === 'string' && script[key].trim())) return undefined
  const prefixes = language === 'en' ? ['First, ', 'Second, ', 'Third, '] : ['第一步，','第二步，','第三步，']
  return fields.map((key, index) => {
    const prose = script[key].trim()
    if (kind !== 'case' || index === 0 || index === fields.length-1) return prose
    const body = prose.replace(/^(?:第[一二三123](?:步|点|项)|首先|其次|最后|first(?:ly)?|second(?:ly)?|third(?:ly)?|finally|next|[123][.)、])[、，,：:\s]*/iu, '')
    return prefixes[index-1] + body
  }).join('\n\n')
}

export const whyPartInstructions = [
  'In script.attraction, give the personal reason in the first sentence, as if explaining the choice to someone across the table. Use at most one detail from the posting to locate the interest. In script.personalReason, stay with that same interest. What would I look forward to finding out, or whose response would make the work feel worthwhile to me? Pick the thought that fits and explain why in ordinary words. Two to four sentences across both paragraphs usually suffice. Cut any second list of duties and any sentence that only calls the work meaningful, challenging or a chance to grow. A supplied personal observation is optional. Keep a proposed preference modest and present-tense, without inventing personality traits or past events.',
  'A useful optional follow-up explores the interest, value or direction just expressed. Choose one specific phrase to ask about and answer in the candidate’s voice. If none is needed, return [].',
].join(' ')

export const casePartInstructions = [
  'Write script.opening to name the project, goal, challenge and my remit. Write script.diagnose as one worked check on a particular unit, comparing it with a plausible alternative. In script.choose explain the actual decision fork: what I would do after finding A versus B and why. In script.verify say who would receive which artifact and how to check the effect on the same outcome.',
  'In script.result report only the documented deliverable or change with its scope, then give a reusable decision rule. The app adds First/Second/Third or 第一步/第二步/第三步 to the action paragraphs. Keep all five sections speakable; give enough substance for a 400–500 Chinese-character or 190–250 English-word main answer. Narrow followUps should extend this case, not restart it.',
].join(' ')

const pastEpisode = /我(?:曾经?|过去|之前|此前).{0,18}(?:项目|实习|负责|开展)|(?:在我|我在)(?:之前|上次|此前|过去).{0,14}(?:实习|项目|活动)|我主导.{0,22}(?:项目|活动|改造)|\b(?:in (?:one of |one |a |my )?(?:my )?(?:previous|past|earlier|last) (?:role|internship|project|campaign)|I (?:once |previously )?(?:led|launched) (?:a|the|an))\b/iu
const historicProbe = /(?:举|分享|说说|讲讲|描述).{0,10}(?:一次|一个|一段|某次).{0,30}(?:经历|项目|案例)|\b(?:tell me about a time|give me an example of (?:a time|when)|describe a (?:past|previous) project)\b/iu
const historicalGain = /(?:[\p{Script=Han}]{2,12})(?:有了?|得到|获得|实现|出现|呈现|明显|显著|大幅|有所){1,4}(?:改善|增长|上升|提升|提高|降低|下降)|(?:销量|销售额|收益|准确率|满意度|效率|注册量|留存率).{0,4}(?:上升|增加|增长|提高|提升)|\b(?:sales|conversion|signups|accuracy|satisfaction|retention) (?:then |noticeably |significantly )?(?:improved|grew|increased|rose)\b/iu
const proposed = /(?:如果|假如|假设|我会|我希望|目标是|为了|能否|是否|要检验)|\b(?:if|whether|would|could|hope|aim|target)\b/iu

export function inventedWhyFollowUp(turn, evidence) {
  // This card can illustrate a choice prospectively. It cannot turn one résumé observation
  // into an entirely new past campaign, implementation and qualitative sales result.
  if (!turn || typeof turn.question !== 'string' || typeof turn.answer !== 'string') return false
  const answer = turn.answer
  const newGain = answer.split(/[。；;！？!?\n]|(?<=[a-z])\.\s+/iu).some(sentence => {
    if (proposed.test(sentence)) return false
    const gain = sentence.match(historicalGain)?.[0]
    return gain && !evidence.includes(gain)
  })
  if (newGain) return true
  return historicProbe.test(turn.question) && pastEpisode.test(answer) && !evidence.includes(answer.trim())
}

// Previous profile writers sometimes turned a managed risk into a confirmed prevention.
const prevented = /(?:避免|杜绝|消除|解决)(?:了|掉了?).{0,10}(延误|延期|积压|流失|投诉|损失|冲突)|\b(?:prevented|eliminated) (?:all |any |further )?(delays|losses|complaints|conflicts)\b/iu
export function outsideRecordedResult(speech, source) {
  const recorded = source.match(prevented)
  return speech.split(/[。；;！？!?\n]|(?<=[a-z])\.\s+/iu).some(sentence => {
    if (/(?:如果|我会|可能|以免|假设|\bwould\b|\bcould\b|\bif\b)/iu.test(sentence)) return false
    const claimed = sentence.match(prevented)
    return claimed && (!recorded || (claimed[1] ?? claimed[2]).toLowerCase() !== (recorded[1] ?? recorded[2]).toLowerCase())
  })
}

export function qualifiedCaseResult(script, quote, language) {
  const paragraphs = script.trim().split(/\n\s*\n/u)
  const closing = paragraphs.at(-1)
  if (paragraphs.length < 4 || !outsideRecordedResult(closing,quote)) return script
  const lesson = closing.split(/(?<=[。.!?！？])\s*/u).find(piece => /^(?:下次|以后|这让我|我学到|我从中|Next time|I learned|My rule)/iu.test(piece)) ?? ''
  const fact = quote.replace(/^[^。，；;：:\n]{1,20}[：:]\s*/u,'').trim()
  if (language === 'en' && /\p{Script=Han}/u.test(fact) || language === 'zh' && !/\p{Script=Han}/u.test(fact)) return script
  const ending = language === 'en' ? 'My documented contribution was: ' + fact : '这项工作中，我的具体分工是' + fact.replace(/^我(?:的工作是|负责)?/u,'')
  paragraphs[paragraphs.length-1] = ending.replace(/[\s。；;.!?！？]+$/u,'') + (language === 'en' ? '. ' : '。') + lesson
  return paragraphs.join('\n\n')
}
