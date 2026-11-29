import { array, object, short } from './ai-schema.mjs'
import { reflowResumePoint } from '../src/resume-points.mjs'
import { claimedNumbers } from './experience-deep-dive.mjs'

const plain=value=>value.trim().replace(/[\s。；;，,.!?！？]+$/u,'')
const norm=value=>value.normalize('NFKC').toLowerCase().replace(/[^\p{L}\p{N}]/gu,'')
const isChinese=value=>/\p{Script=Han}/u.test(value)

// IDs refer only to the selected source or candidate-entered facts. Keeping
// them out of the instruction/schema also keeps the personal data in user input.
export function sourceFactList(focus, notes) {
  const pieces=[focus,notes].filter(Boolean).flatMap(value=>reflowResumePoint(value)
    .split(/[；;。\n]+|(?<=[a-z])\.\s+(?=[A-Z])|[，,]\s*(?=(?:针对|通过|推动|实现|完成|交付|产出|提供|从而|最终|负责|并将|为.{1,15}提供|resulting in|achieving|yielding|delivering))/iu))
  return [...new Set(pieces.map(piece=>plain(piece.replace(/^(?:[^，,。；;：:\n]{2,16})[：:]\s*/u,''))).filter(Boolean))]
    .map((quote,index)=>({id:index+1,quote}))
}

const fragment=description=>({...short,description})
export function narrationWire(properties,facts) {
  const ref={type:'integer',minimum:1,maximum:facts.length}
  const history=object({id:ref,translation:fragment('Leave empty unless the source fact needs translation into the interview language. A translation preserves the original actor, scope, measure and qualification exactly.')})
  return object({...properties,
    situation:object({fact:history,decision:fragment('The concrete decision needed in this task as an indirect question. Example: which records refer to the same shipment. No claims about a past discovery.')}), 
    action:object({
      diagnosis:object({operation:fragment('One detailed verb phrase: compare a specified item, fields and reference. Describe how to do it.'),signal:fragment('One full conditional explanation of what the comparison distinguishes. Use a possible signal, not an actual finding.')}),
      intervention:object({condition:fragment('One observable condition, without an introductory if/如果.'),onMatch:fragment('What I would personally do with this item under that condition; name the practical handoff, within my remit.'),otherwise:fragment('A different concrete action I would take for the other cause, and who should receive what.')}),
      verification:object({operation:fragment('One repeatable check: name the record, comparable unit and criterion.'),next:fragment('What I would do differently depending on that check. A future decision rather than a claimed result.')}),
    }),
    result:object({facts:array(history,3,1),reuse:fragment('One transferable procedure I would use the next time a specific condition occurs. Do not append a claimed achievement.')}),
    followUps:array(object({question:short,operation:fragment('One detailed verb phrase that answers this specific probe. It will follow I would / 我会.'),reason:fragment('Give the reason this method distinguishes two possibilities, as a general principle or example with 如果/if, never a historical outcome.')}),4,1),
  })
}

const procedureDescription='Draft the worked middle as procedures a candidate could apply, using short natural complementary phrases in the interview language. Each action and follow-up field is a single move or justification, not a retrospective paragraph. The app adds the first-person conditional, numbered transitions and if/otherwise framing. For situation.fact and result.facts select IDs from sourceFacts. Pick a concrete responsibility to open and the observed result or deliverable to close. The app speaks the original selected facts, with a translation only if necessary. Do not restate these facts inside proposed methods. Work through an example unit and its alternatives in enough detail (typically 25–55 Chinese characters per procedural field); avoid inventing a new project, team, approved deliverable or observed change. For diagnosis.signal and followUps.reason state a general implication or hypothetical, e.g. if a signature already exists, that points to a registration lag; do not claim which explanation was found. No source notes in the oral answer.'
export { procedureDescription }

const historic=/曾经|当时(?:我|我们|发现)|(?:我|我们)(?:最终|成功|实际|已经|曾)|(?:分析|排查|确认|证明|验证|核实|对比|发现|搭建|建立|制定|组织|优化|形成|总结|降低|提升|提高|实现|减少|增加|收集|负责|完成|主持|召开|合作|推动|取得|交付|发布|改进|编写|组建|协调|推出|联系)(?:过|了)(?!解)|(?:报备率|覆盖率|转化率|准确率|效率|指标|收益|销量|表现|进度).{0,8}(?:明显|显著|大幅)(?:提高|提升|下降|改善|好转|提前|增长)|\b(?:i|we) (?:found|saw|identified|confirmed|observed|led|formed|established|delivered|produced|improved|achieved|organized|launched|implemented|created|assigned|had|was|were)\b/iu
const completedReason=/(?:确认|证实|发现|查明)(?:了)?(?:问题|原因|瓶颈)(?:主要|实际|确实)?(?:出在|是|在于|来自)|\b(?:found|confirmed|established) (?:that|the (?:cause|reason))\b/iu
const hypothetical=/^(?:若|假如|如果|一旦|只有|例如.{0,3}如果|例如.{0,3}若|if |unless |when |for example,? if )/iu

export function retrospectiveIssue(text,evidence) {
  for (const sentence of text.split(/[。！？!?；;\n]|(?<=[a-z])\.(?=\s)/iu)) {
    const clauses=sentence.split(/[，,]/u)
    for (const [i,clause] of clauses.entries()) {
      if (!historic.test(clause) && !completedReason.test(clause)) continue
      if (hypothetical.test(clause.trim()) || (i && hypothetical.test(clauses[i-1].trim()) && /^(?:就|则|才|会|我会|then|I would)/iu.test(clause.trim()))) continue
      const fact=norm(clause.replace(/^(?:第[一二三四]步|首先|其次|最后|最终|我|我们|\s)+/u,''))
      if (fact.length>2 && norm(evidence).includes(fact)) continue
      return 'A proposed method is written as an event or result that already happened. Use original source fact IDs for history. In the method fields give a prospective check, its signal and next action; keep the worked example concrete.'
    }
  }
  return ''
}

function workFragment(value,evidence,voice='') {
  if (typeof value!=='string' || !value.trim()) return
  let text=plain(value).replace(/^(?:第一步|第二步|第三步|首先|其次|最后)[，,、：:]\s*/iu,'')
  if (voice==='action') text=text.replace(/^(?:我(?:会|将|可以|打算)|(?:I|we) (?:would|will|could|can) )\s*/iu,'')
  if (voice==='condition') text=text.replace(/^(?:如果|假如|若|if\s+)/iu,'')
  text=text.split(/[。！？!?\n]|(?<=[a-z])\.\s+(?=[A-Z])/u,1)[0].trim()
  if (!text) return
  if (retrospectiveIssue(text,evidence)) return
  return text
}

// A writer can return a complete conditional in a field that usually contains a verb phrase.
function englishMove(lead, phrase) {
  if (/^(?:if|unless|when|whenever|otherwise)\b/iu.test(phrase)) {
    return phrase[0].toUpperCase()+phrase.slice(1)
  }
  const verb=phrase.replace(/^[A-Z](?=[a-z])/u,letter=>letter.toLowerCase())
  return lead+verb
}

// Preserve names, acronyms and the pronoun I inside a clause.
function englishClause(phrase) {
  return phrase.replace(/^(?:A|An|The|This|That|These|Those|Each|Either|Both|One|Two|No|Any|Every|Some|Several|My|We|Which|What|Whether|How|Why|If|Unless|When|Whenever|Otherwise)\b/u,word=>word.toLowerCase())
}

export function renderNarration(value,facts,language) {
  const zh=language==='zh'
  const evidence=facts.map(f=>f.quote).join('\n')
  const history=ref=>{
    const source=facts.find(f=>f.id===ref?.id)?.quote
    if (!source) return
    if (isChinese(source)===zh) return source
    if (typeof ref.translation!=='string' || isChinese(ref.translation)!==zh || !ref.translation.trim()) return
    const translated=plain(ref.translation)
    if (claimedNumbers(translated).join('|')!==claimedNumbers(source).join('|')) return
    return translated
  }
  const f=(value,voice)=>workFragment(value,evidence,voice)
  const opening=history(value.situation?.fact), decision=f(value.situation?.decision)
  const a=value.action ?? {}
  const compare=f(a.diagnosis?.operation,'action'),signal=f(a.diagnosis?.signal)
  const condition=f(a.intervention?.condition,'condition'),onMatch=f(a.intervention?.onMatch,'action'),otherwise=f(a.intervention?.otherwise,'action')
  const check=f(a.verification?.operation,'action'),next=f(a.verification?.next,'action')
  const results=Array.isArray(value.result?.facts) ? value.result.facts.map(history) : [],rule=f(value.result?.reuse,'action')
  const mandatory=[opening,decision,compare,signal,condition,onMatch,otherwise,check,next,...results,rule]
  if (!results.length || mandatory.some(fragment=>!fragment)) return
  const firstPerson=zh && /^(?:参与|负责|协助|针对|对比|通过|整理|核对|协调|带领|从|拆解|分析|梳理|研究|搭建|推进|将|把|应用|完成|沉淀|开展|优化)/u.test(opening) ? '我'+opening
    : !zh && /^(?:compared|supported|analyzed|analysed|conducted|developed|built|helped|worked|reviewed|organized|coordinated|participated|led|created)\b/iu.test(opening) ? 'I '+opening[0].toLowerCase()+opening.slice(1) : opening
  const punct=zh?'。':'.'
  const say=(lead,body)=>(!zh && lead.endsWith('would ') ? englishMove(lead,body) : lead+body)+punct
  const uniqueResults=[...new Set(results)].filter(item=>item!==opening)
  const sameOnly=uniqueResults.length===0
  const close=uniqueResults.map(item=>zh ? say(/^(?:推动|实现|产出|助力|提升|形成|降低)/u.test(item)?'这项工作':'',item) : say('',item)).join(zh?'':' ')
  const decisionText=zh ? decision.replace(/^(?:我(?:需要|得|要|先得)(?:先)?(?:判断|弄清楚?|搞清楚?|明确)|需要(?:先)?(?:判断|弄清楚?|明确))\s*/u,'') : englishClause(decision)
  const firstMove=compare.replace(/^(?:首先|先)(?=[把将看查用按拿从对分核])/u,'')
  const finalCheck=check.replace(/^(?:再|重新)(?=[把将查用按拿看对分核])/u,'')
  const alternate=zh && /^(?:若|当|如果|一旦|反之|否则)/u.test(otherwise) ? say('',otherwise) : say(zh?'另一种情况，我就':'Otherwise I would ',otherwise)
  const nextMove=zh && /^(?:若|当|如果|一旦|看|依|按|再|用|对)/u.test(next) ? say('',next) : say(zh?'我会据此':'Based on that check, I would ',next)
  const startsWithCondition = zh ? /^(?:在)?(?:下[一]?[次回]|今后|以后|今后再|面对|遇到|再(?:次)?遇到|如果|当|每当)/u.test(rule)
    : /^(?:next time|the next time|in future|in the future|when|whenever|if)\b/iu.test(rule)
  const lesson = say(startsWithCondition ? '' : zh ? '下次做这类工作，我会' : 'Next time I would ',rule)
  const followUps=[]
  for (const q of Array.isArray(value.followUps)?value.followUps:[]) {
    const operation=f(q?.operation,'action'),reason=f(q?.reason)
    if (typeof q?.question!=='string' || !q.question.trim() || !operation || !reason) continue
    followUps.push({question:q.question,answer:say(zh?'我会':'I would ',operation)+(zh?'':' ')+say('',reason)})
  }
  if (!followUps.length) return
  return {...value, 
    situation:(sameOnly ? '' : say('',firstPerson)+(zh?'':' '))+say(zh?'我得先弄清':'My first question is ',decisionText),
    action:zh ? [say('先',firstMove)+say('',signal),'如果'+condition+'，我就'+onMatch+'。'+alternate,say('再',finalCheck)+nextMove]
      : [say('I would ',compare)+' '+say('',signal),'If '+englishClause(condition)+', '+englishMove('I would ',onMatch)+'. '+alternate,say('I would ',check)+' '+nextMove],
    result:(close || say('',firstPerson))+(zh?'':' ')+lesson, followUps}
}
