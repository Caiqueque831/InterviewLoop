import { sampleTranscriptContains } from './demo-data'
import { sampleRecordingForTarget } from './sample-recordings'
import { isReverseReviewQuestion } from './review-data'
import type { Interview, Language, SessionAssessment, SourceDocument } from './model'

export const findingGroups = ['strengths', 'losses', 'signals'] as const
export type SessionFindings = Pick<SessionAssessment, typeof findingGroups[number]>

export function assessmentInput(interview: Interview) {
  const turns = interview.review.filter(row => !row.archivedSampleReview && row.confirmed && row.question.trim() && row.answer.trim() && !isReverseReviewQuestion(row))
    .map(({id, question, answer, direction}) => ({id, question, answer, direction}))
  return {role: interview.role, jd: interview.jd, turns}
}

type AssessmentInput = ReturnType<typeof assessmentInput>

export function fingerprint(input: AssessmentInput) {
  // The raw question/answer text stays in the original records. Detect changes across reloads.
  const text = JSON.stringify(input)
  let a = 2166136261, b = 5381
  for (let i = 0; i < text.length; i++) {
    const code = text.charCodeAt(i)
    a = Math.imul(a ^ code, 16777619)
    b = Math.imul(b, 33) ^ code
  }
  return [text.length, a >>> 0, b >>> 0].join('-')
}

export function findingsMatch(result: SessionFindings, input: AssessmentInput) {
  const byId = new Map(input.turns.map(turn => [turn.id, turn]))
  return findingGroups.every(group => Array.isArray(result?.[group]) && result[group].every(row =>
    typeof row?.quote === 'string' && row.quote.trim() && typeof row.interpretation === 'string' && row.interpretation.trim() &&
    byId.get(row.reviewId)?.[group === 'signals' ? 'question' : 'answer'].includes(row.quote)))
}

const normalize = (s: string) => s.replace(/\s+/gu, '')

export function sampleSessionAnalysis(interview: Interview, input: AssessmentInput, language: Language, sources: SourceDocument[] = []): SessionFindings | undefined {
  const recording = sampleRecordingForTarget(interview)
  if (!recording || !input.turns.length) return
  const originals = new Map(interview.review.map(row => [row.id, row]))
  const sourceTexts = new Map(sources.map(row => [row.id, row.text]))
  const scored = []
  for (const turn of input.turns) {
    const original = originals.get(turn.id)
    const source = sourceTexts.get(original?.notesSourceId ?? '')
    if (!(source !== undefined ? sampleTranscriptContains(source, turn) : original?.sampleTranscript)) return
    const index = recording.turns.findIndex(ref => normalize(ref.question) === normalize(turn.question) && normalize(ref.answer) === normalize(turn.answer))
    const guide = recording.guides[index]
    if (!guide || !turn.answer.includes(guide.evidence)) return
    scored.push({ turn, guide, total:guide.ratings.reduce((sum, value) => sum + value, 0) })
  }

  const result: SessionFindings = {strengths: [], losses: [], signals: []}
  const strongest = [...scored].sort((a,b) => b.total - a.total)
  const developing = [...scored].sort((a,b) => a.total - b.total)
  for (const { turn, guide } of strongest.slice(0, 3)) {
    result.strengths.push({ reviewId:turn.id, quote:guide.evidence, interpretation:guide[language].strength })
  }
  for (const { turn, guide } of developing.slice(0, 3)) {
    result.losses.push({ reviewId:turn.id, quote:guide.evidence, interpretation:guide[language].gap })
  }
  for (const { turn, guide } of scored.filter(row => row.guide.followUp).slice(0, 3)) {
    result.signals.push({ reviewId:turn.id, quote:turn.question, interpretation:guide[language].intent })
  }
  return result
}
