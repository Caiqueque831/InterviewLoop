import { refreshSavedSamplePractice } from './sample-saved-practice'
import { isKnownSampleTranscript, sampleDocumentText } from './demo-data'
import type { LocalData, PrepItem, SourceDocument } from './model'
import { resumeRevision, sampleInterviewId } from './profile-role'
import { importRecords, type Archive } from './record-transfer'
import { catalogResume, retireOldResumes, usedSourceIds } from './resume-catalog'
import { recordedTranscript } from './recorded-transcript'
import { splitLabelledTranscript } from './transcript'
import { oldRecordingTexts, sampleRecordingEdition, sampleRecordings, sampleRecordingForTranscript, sampleTurnPrefix } from './sample-recordings'
import { upgradeSampleReviews } from './sample-review-upgrade'
import { refreshSampleReviewScripts } from './sample-review-scripts'
import { relocateIntegratedPreparation } from './sample-preparation-migration'
import { ensureSampleInterview, upgradeSampleRoles } from './sample-workspace'

/** Factory IDs can name different text in two editions. Rewrite the incoming references before merging. */
function reconcileSources(local:LocalData, incoming:LocalData): LocalData {
  const knownRooms = new Set<string>(sampleRecordings.map(row => row.id))
  const localNotes = new Set(local.interviews.filter(room => knownRooms.has(room.id)).flatMap(room => room.reviewSourceIds ?? []))
  const incomingNotes = new Set(incoming.interviews.filter(room => knownRooms.has(room.id)).flatMap(room => room.reviewSourceIds ?? []))
  const keys = new Map<string,string>()
  const occupied = new Map([...incoming.sources, ...local.sources].map(row => [row.id,row]))
  for (const source of incoming.sources) {
    const existing = local.sources.find(row => row.id === source.id)
    const note = incomingNotes.has(source.id)
    if (!note && !(existing && (catalogResume(existing.text) || catalogResume(source.text)))) continue
    const matching = note && !source.originalBase64 && isKnownSampleTranscript(source.text)
      && local.sources.find(row => !row.originalBase64 && localNotes.has(row.id) && row.kind === source.kind && sampleDocumentText(row.text) === sampleDocumentText(source.text))
    if (matching) {
      if (matching.id !== source.id) keys.set(source.id,matching.id)
    } else if (existing && (existing.text !== source.text || existing.kind !== source.kind)) {
      const base = source.id + '-restored-' + resumeRevision(source.text)
      let key = base
      let n = 1
      while (occupied.has(key) && (occupied.get(key)!.text !== source.text || occupied.get(key)!.kind !== source.kind)) key = base + '-' + ++n
      keys.set(source.id,key)
      occupied.set(key, source)
    }
  }
  if (!keys.size) return incoming
  const key = (id:string) => keys.get(id) ?? id
  const optional = (id?:string) => id && key(id)
  const prep = (item:PrepItem):PrepItem => ({ ...item, sourceIds:item.sourceIds.map(key),
    evidence:item.evidence?.map(entry => ({ ...entry, sourceId:key(entry.sourceId) })) })
  return { ...incoming, sources:incoming.sources.map(row => ({ ...row, id:key(row.id) })),
    profile:{ ...incoming.profile, sourceId:optional(incoming.profile.sourceId),
      experiences:incoming.profile.experiences.map(row => row.evidence ? { ...row, evidence:{ ...row.evidence, sourceId:key(row.evidence.sourceId) } } : row),
      studies:incoming.profile.studies?.map(row => ({ ...row, portraitSourceId:optional(row.portraitSourceId),
        behavioralSources:row.behavioralSources?.map(entry => ({ ...entry, sourceId:key(entry.sourceId) })) })) },
    interviews:incoming.interviews.map(room => ({ ...room, sourceIds:room.sourceIds.map(key), reviewSourceIds:room.reviewSourceIds?.map(key),
      prep:room.prep.map(prep), snapshot:room.snapshot && { ...room.snapshot, items:room.snapshot.items.map(prep) },
      review:room.review.map(turn => ({ ...turn, notesSourceId:optional(turn.notesSourceId) })) })) }
}

// Older archives contain the former questions. Their migration may generate replacements the
// learner has already deleted locally. Only carry explicit archived content into an existing current room.
function omitSyntheticRestores(current:LocalData, original:LocalData, migrated:LocalData):LocalData {
  if ((current.sampleMaterialsVersion ?? 0) < sampleRecordingEdition) return migrated
  const removedSources = new Set<string>()
  const interviews = migrated.interviews.map(room => {
    const existing = current.interviews.find(row => row.id === room.id)
    const recording = sampleRecordings.find(row => row.id === room.id)
    if (!existing || !recording) return room
    const originalRoom = original.interviews.find(row => row.id === room.id)
    const originalIds = new Set(originalRoom?.review.map(turn => turn.id))
    const review = room.review.filter(turn => originalIds.has(turn.id) || !turn.id.startsWith(sampleTurnPrefix(room.id)))
    const isCurrent = (source:SourceDocument) => sampleDocumentText(source.text) === sampleDocumentText(recording.text)
    const hasNote = (workspace:LocalData,links?:string[]) => workspace.sources.some(source => links?.includes(source.id) && isCurrent(source))
    let reviewSourceIds = room.reviewSourceIds
    if (reviewSourceIds && !hasNote(current,existing.reviewSourceIds) && !hasNote(original,originalRoom?.reviewSourceIds)) {
      reviewSourceIds = reviewSourceIds.filter(key => {
        if (!migrated.sources.some(source => source.id === key && isCurrent(source)) || review.some(turn => turn.notesSourceId === key)) return true
        removedSources.add(key)
        return false
      })
    }
    return {...room,review,reviewSourceIds}
  })
  const next = {...migrated,interviews}
  if (!removedSources.size) return next
  const used = usedSourceIds(next)
  used.add(next.profile.sourceId)
  used.add(next.mockDraft?.plan?.resumeSourceId)
  return {...next,sources:next.sources.filter(source => !removedSources.has(source.id) || used.has(source.id))}
}

export function importSampleRecords(current:LocalData, archive:Archive): LocalData {
  const incoming = { ...archive, settings:current.settings }
  const upgraded = archive.sampleMaterialsVersion && archive.sampleMaterialsVersion >= sampleRecordingEdition ? incoming : upgradeSampleReviews(incoming,undefined,current)
  let restored = reconcileSources(current,upgraded)
  // Merge older backup versions into the same room as their previously relocated cards.
  if (restored.interviews.some(row => row.id === sampleInterviewId && row.prep.length)) {
    const withRooms = ensureSampleInterview(restored)
    const relocated = relocateIntegratedPreparation(withRooms)
    if (relocated !== withRooms) restored = relocated
  }
  if (upgraded !== incoming || restored.interviews.some(row => !incoming.interviews.some(original => original.id === row.id))) {
    restored = omitSyntheticRestores(current,incoming,restored)
  }
  // A newly seeded local question is only a reference. Prefer an explicitly restored, edited live answer.
  const local = { ...current, interviews:current.interviews.map(room => {
    const backup = restored.interviews.find(row => row.id === room.id)
    if (!backup) return room
    const note = current.sources.find(source => room.reviewSourceIds?.includes(source.id) && sampleRecordingForTranscript(source.text)?.id === room.id)
    if (!note) return room
    const pristine = recordedTranscript(note,splitLabelledTranscript(note.text) ?? [],true,room.id)
    const review = room.review.map(row => {
      const expected = pristine.find(turn => turn.id === row.id)
      const saved = backup.review.find(turn => turn.id === row.id)
      if (!expected || !saved) return row
      const fields = new Set([...Object.keys(row),...Object.keys(expected)] as (keyof typeof row)[])
      return [...fields].every(key => JSON.stringify(row[key]) === JSON.stringify(expected[key])) ? saved : row
    })
    return review.some((row,i) => row !== room.review[i]) ? { ...room,review } : room
  }) }
  const next = refreshSavedSamplePractice(refreshSampleReviewScripts(upgradeSampleRoles(retireOldResumes(importRecords(local,restored)))))
  return { ...next,interviews:next.interviews.map(room => {
    const recording = sampleRecordings.find(entry => entry.id === room.id)
    const ids = room.reviewSourceIds ?? []
    if (!recording || ids.length < 2) return room
    const notes = next.sources.filter(row => ids.includes(row.id))
    const fresh = notes.find(row => sampleDocumentText(row.text) === sampleDocumentText(recording.text))
    const historical = oldRecordingTexts(recording.id)
    const outdated = new Set(notes.filter(row => historical.includes(sampleDocumentText(row.text))).map(row => row.id))
    if (!fresh || !ids.slice(ids.indexOf(fresh.id)+1).some(key => outdated.has(key))) return room
    const ordered = ids.filter(key => !outdated.has(key)).flatMap(key => key === fresh.id ? [...outdated,key] : [key])
    return { ...room,reviewSourceIds:ordered }
  }) }
}
