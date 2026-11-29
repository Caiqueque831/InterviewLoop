import { id, type ReviewItem, type SourceDocument } from './model'
import { isReverseReviewQuestion } from './review-direction'
import { sampleRecordingForTranscript, sampleTurnPrefix } from './sample-recordings'
import type { ParsedQuestion } from './transcript'

const compact = (text: string) => text.replace(/\s+/gu, '')

/** A confirmed import and a bundled transcript share the same evidence and local parent links. */
export function recordedTranscript(source: SourceDocument, parsed: ParsedQuestion[], sample: boolean, interviewId: string): ReviewItem[] {
  const recording = sample ? sampleRecordingForTranscript(source.text) : undefined
  const items: ReviewItem[] = []
  let parentId: string | undefined
  for (const entry of parsed) {
    const index = recording?.turns.findIndex(turn => compact(turn.question) === compact(entry.question) && compact(turn.answer) === compact(entry.answer)) ?? -1
    const followUp = entry.followUp || Boolean(recording?.guides[index]?.followUp)
    const parent = recording?.guides[index]?.followUp ? recording.turns[index - 1] : undefined
    const linkedParent = parent ? items.find(item => compact(item.question) === compact(parent.question))?.id : parentId
    const stableId = index >= 0 && recording?.id === interviewId ? sampleTurnPrefix(interviewId) + (index + 1) : undefined
    const itemId = stableId && !items.some(item => item.id === stableId) ? stableId : id()
    items.push({ id:itemId, ...(index >= 0 ? { sampleTranscript:true } : {}), question:entry.question.trim(), answer:entry.answer.trim(),
      speaker:entry.speaker, direction:recording?.turns[index]?.recordOnly ? 'candidate' : entry.direction, parentId:followUp ? linkedParent : undefined, evidence:[],
      notesSourceId:source.id, notesEvidence:entry.evidence, versions:[], confirmed:!!entry.answer.trim() || isReverseReviewQuestion(entry) })
    if (!followUp) parentId = itemId
  }
  return items
}
