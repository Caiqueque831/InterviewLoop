import { array, object, short } from './ai-schema.mjs'
import { isReverseReviewQuestion } from '../src/review-direction.ts'

const groups = ['strengths', 'losses', 'signals']
const nonblank = value => typeof value === 'string' && Boolean(value.trim())
// In some confirmed notes the writer appended a labeled debrief after the answer.
const debriefHeading = /(?:^|[\r\n])[^\S\r\n]*(?:面试官(?:备注|评价|点评|笔记|反馈)|复盘(?:备注|备忘|笔记)|interviewer(?:['’]s)? (?:notes?|feedback)|debrief notes)[^\S\r\n]*[:：]/iu
const verdict = /(?:录取|通过|淘汰|晋级|过面|offer)(?:的)?(?:率|概率)|(?:大概率|肯定|一定|基本稳了|很可能)(?:会|能|被|拿到|得到)?(?:被)?(?:录取|通过|淘汰|晋级|拿到offer|offer)|(?:hiring|offer|rejection|passing) (?:odds|probability)|(?:likely|sure) to (?:pass|receive an offer|be (?:hired|rejected))|will (?:get an offer|be hired|be rejected)/iu

// A reference always resolves to one contiguous slice of one confirmed speaker's text.
// Keep the original wording, PDF line wraps, and punctuation in the saved evidence.
function excerpts(text) {
  return text.split(/(?<=[。！？!?])\s*|(?<=\.)\s+|\r?\n\s*\r?\n/u).map(part => part.trim()).filter(Boolean)
    .flatMap(part => {
      const pieces = []
      while (part.length > 320) {
        const naturalEnd = /[，,；;\s][^，,；;\s]*$/u.exec(part.slice(0, 320))
        let end = naturalEnd && naturalEnd.index >= 160 ? naturalEnd.index + 1 : 320
        if (/[\uD800-\uDBFF]/u.test(part[end - 1])) end--
        pieces.push(part.slice(0, end).trimEnd())
        part = part.slice(end).trimStart()
      }
      if (part) pieces.push(part)
      return pieces
    })
}

export function sessionAssessment(input) {
  if (!Array.isArray(input.turns) || !input.turns.length || !input.turns.every(turn =>
    nonblank(turn?.id) && nonblank(turn.question) && nonblank(turn.answer) && !isReverseReviewQuestion(turn)) ||
    new Set(input.turns.map(turn => turn.id)).size !== input.turns.length) return

  const evidence = new Map()
  function labelPassages(text, speaker, number, id) {
    return excerpts(text).map((quote, index) => {
      const ref = `${speaker}${number}.${index + 1}`
      evidence.set(ref, {reviewId:id, speaker, quote})
      return {ref, text:quote}
    })
  }
  const turns = input.turns.map(({id, question, answer}, index) => {
    const note = debriefHeading.exec(answer)
    const number = index + 1
    return {turn:number, question:labelPassages(question, 'Q', number, id),
      answer:labelPassages(note ? answer.slice(0, note.index) : answer, 'A', number, id),
      ...(note && {debriefNote:answer.slice(note.index).trim()})}
  })
  const finding = object({ evidenceRef:short, interpretation:short })
  function supported(group, entry) {
    const passage = evidence.get(entry?.evidenceRef)
    return passage?.speaker === (group === 'signals' ? 'Q' : 'A') && nonblank(entry?.interpretation) &&
      entry.interpretation.length <= short.maxLength && !verdict.test(entry.interpretation)
  }
  function project(result) {
    return Object.fromEntries(groups.map(group => [group, (Array.isArray(result?.[group]) ? result[group] : [])
      .filter(entry => supported(group, entry)).slice(0, 3).map(({evidenceRef, interpretation}) => {
        const {reviewId, quote} = evidence.get(evidenceRef)
        return {reviewId, quote, interpretation:interpretation.trim()}
      })]))
  }
  return {
    schema: object(Object.fromEntries(groups.map(group => [group, array(finding, 3)]))),
    instructions: 'Read all confirmed exchanges in order as an interview coach. No per-question scores are needed. Identify up to three distinct findings per group, prioritizing patterns and concrete decisions. Use [] where the record gives no evidence for a group. ' +
      'For strengths, explain what worked. For losses, name a specific missing detail or unfinished line of reasoning. Ground each in a candidate answer passage (A). For signals, select an interviewer question, follow-up or recorded change of focus (Q) and cautiously explain what to clarify. ' +
      'Each finding takes evidenceRef from the single labeled passage that directly supports it, e.g. A2.1 or Q3.2. The app retrieves the exact original quote. Keep the interpretation in the requested language. Treat brief notes as notes, distinguish what is recorded from what is unknown, and do not treat editorial commentary as spoken words. A debriefNote supplies context only and has no citable reference. Exclude reverse questions. Never predict hiring decisions, assign scores or speculate about private opinions or emotions.',
    modelInput: {role:input.role, jd:input.jd, turns},
    check: result => groups.every(group => Array.isArray(result?.[group]) && result[group].every(entry => supported(group, entry))),
    correction: result => {
      const errors = groups.flatMap(group => (Array.isArray(result?.[group]) ? result[group] : []).flatMap((entry, index) =>
        supported(group, entry) ? [] : [`${group}[${index}]`]))
      return 'Repair ' + errors.join(', ') + '. Select an existing A reference for strengths/losses and a Q reference for signals. Write a grounded observation, remove hiring predictions, or omit the finding.'
    },
    repairInput: result => result,
    outputSize: result => groups.reduce((sum, group) => sum + (result?.[group]?.length ?? 0), 0),
    recover: result => {
      const valid = project(result)
      if (groups.some(group => valid[group].length)) return valid
    },
    project,
  }
}
