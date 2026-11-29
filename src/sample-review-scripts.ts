import { laterSampleRewrites, previousRewriteKinds, previousSampleRewrites, priorWhyRoleRewrites } from './legacy-samples/review-scripts-v1'
import type { LocalData, ReviewItem } from './model'
import { id } from './model'
import { resumeRevision, sameRole } from './profile-role'
import { preferredReviewVersion } from './review-version'
import { sampleRecordings, type SampleRecording } from './sample-recordings'

function refreshScript(row: ReviewItem, recording: SampleRecording, data: LocalData): ReviewItem {
  const previous = preferredReviewVersion(row)
  if (row.archivedSampleReview || !row.confirmed || previous?.origin !== 'generated' || !previous.sampleReference) return row
  const source = data.sources.find(note => note.id === row.notesSourceId)
  if (source ? source.text.trim() !== recording.text.trim() : !row.sampleTranscript || row.notesSourceId) return row

  const index = recording.turns.findIndex(turn => turn.question === row.question && turn.answer === row.answer)
  const guide = recording.guides[index]
  if (!guide) return row
  const turnRevision = resumeRevision(row.question + '\n' + row.answer)!
  const draftRevision = resumeRevision(previous.text)!
  const slot = [previousSampleRewrites,laterSampleRewrites,priorWhyRoleRewrites]
    .map(edition => edition[turnRevision]?.[previous.language].indexOf(draftRevision) ?? -1)
    .find(index => index >= 0)
  if (slot === undefined) return row

  const text = guide[previous.language][previousRewriteKinds[slot]]
  if (!text || text === previous.text || row.versions.some(version =>
    version.origin === 'generated' && version.sampleReference && version.language === previous.language && version.text === text)) return row

  // Preserve the old text, its translations and any learner edits that refer to its ID.
  // Selecting that history entry again must not trigger another replacement.
  const revisionId = previous.id + '-rewrite-' + resumeRevision(text)
  const updated = { id:row.versions.some(version => version.id === revisionId) ? id() : revisionId,
    origin:'generated' as const, sampleReference:true, language:previous.language,
    text, sourceVersionId:previous.id, updatedAt:new Date().toISOString() }
  return { ...row, preferredVersionId:updated.id, versions:[...row.versions, updated] }
}

export function refreshSampleReviewScripts(data: LocalData): LocalData {
  const interviews = data.interviews.map(room => {
    const recording = sampleRecordings.find(entry => entry.id === room.id && sameRole(room,entry.target))
    if (!recording || room.simulation) return room
    const review = room.review.map(row => refreshScript(row,recording,data))
    return review.some((row,i) => row !== room.review[i]) ? {...room,review} : room
  })
  return interviews.some((room,i) => room !== data.interviews[i]) ? {...data,interviews} : data
}
