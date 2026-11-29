import { sampleDocumentText } from './demo-data'
import type { LocalData, PrepItem, ReviewItem, Interview, SourceDocument } from './model'
import { sameRole } from './profile-role'
import { oldRecordingTexts, sampleRecordingEdition, sampleRecordings, type SampleRecording } from './sample-recordings'
import { v8Recordings } from './legacy-samples/recordings-v8'
import { preparationView } from './workspace-navigation'
import { recordedTranscript } from './recorded-transcript'
import { splitLabelledTranscript } from './transcript'

// These are the fields written by the old example import before any work was saved against an exchange.
const importedFields = new Set(['id', 'question', 'answer', 'notesSourceId', 'notesEvidence', 'sampleTranscript',
  'parentId', 'speaker', 'confirmed', 'evidence', 'versions'])
const compact = (text: string) => text.replace(/\s+/gu, '')

function referenceIds(data: LocalData, currentRoomId: string): Set<string | undefined> {
  const ids = new Set<string | undefined>([data.profile.sourceId])
  const rememberCard = (card:PrepItem) => {
    for (const key of card.sourceIds) ids.add(key)
    for (const proof of card.evidence ?? []) ids.add(proof.sourceId)
  }
  ids.add(data.mockDraft?.plan?.resumeSourceId)
  for (const turn of data.mockDraft?.answers ?? []) {
    ids.add(turn.parentId)
    ids.add(turn.notesSourceId)
    ids.add(turn.matchedPrepItemId)
  }
  for (const task of data.actions) ids.add(task.reviewItemId)
  for (const group of data.questionGroups ?? []) for (const key of group.reviewItemIds) ids.add(key)
  for (const story of data.profile.experiences) ids.add(story.evidence?.sourceId)
  for (const study of data.profile.studies ?? []) {
    ids.add(study.portraitSourceId)
    for (const material of study.behavioralSources ?? []) ids.add(material.sourceId)
  }
  for (const room of data.interviews) {
    for (const key of room.sourceIds) ids.add(key)
    for (const card of [...room.prep,...room.snapshot?.items ?? []]) rememberCard(card)
    const view = preparationView(true,room.id)
    for (const draft of view.pending ?? []) {
      if (draft.item) rememberCard(draft.item)
      ids.add(draft.story?.evidence?.sourceId)
    }
    for (const draft of Object.values(view.practiceByView ?? {})) ids.add(draft?.sourceId)
    for (const report of [room.sessionAssessment, room.archivedSampleAssessment, ...room.earlierSampleAssessments ?? []]) {
      if (!report) continue
      const { strengths, losses, signals } = report
      for (const finding of [...strengths, ...losses, ...signals]) ids.add(finding.reviewId)
    }
    if (room.id !== currentRoomId) {
      for (const key of room.reviewSourceIds ?? []) ids.add(key)
      for (const row of room.review) { ids.add(row.notesSourceId); ids.add(row.parentId) }
    }
  }
  return ids
}

function matchingOldNote(recording: SampleRecording, source: SourceDocument) {
  return !source.originalBase64 && source.kind === 'txt' && oldRecordingTexts(recording.id).includes(sampleDocumentText(source.text))
}

function factoryNote(data: LocalData, recording: SampleRecording, old?: SourceDocument): SourceDocument {
  const base = recording.id + '-notes'
  let key = old?.id ?? base
  let n = 0
  while (data.sources.some(row => row.id === key && row !== old)) key = base + '-v' + sampleRecordingEdition + (n++ ? '-' + n : '')
  return {id:key,kind:'txt',name:recording.name,text:recording.text}
}

function swapRecording(data: LocalData, room: Interview, recording: SampleRecording, seed: boolean, local?: LocalData) {
  const linked = room.reviewSourceIds ?? []
  const notes = data.sources.filter(note => linked.includes(note.id))
  const current = notes.find(note => !note.originalBase64 && sampleDocumentText(note.text) === sampleDocumentText(recording.text))
  const old = notes.filter(note => note !== current && matchingOldNote(recording,note))
  const v8 = v8Recordings[recording.id]
  const previousTurns = old.flatMap(note => {
    const isV8 = sampleDocumentText(note.text) === v8.text
    return (splitLabelledTranscript(note.text) ?? []).map((pair,index) => ({note,pair,
      direction:isV8 && index === v8.turns.zh.length - 1 ? 'candidate' as const : pair.direction}))
  })
  const previousPrefix = room.id + '-v8-q'
  const oldStable = (row:ReviewItem) => row.id.startsWith(previousPrefix) || row.id.startsWith(room.id + '-v6-q')
  const originalLinks = new Set(room.review.filter(oldStable).map(row => row.notesSourceId))
  const editedOriginals = notes.filter(note => note !== current && !old.includes(note) && (originalLinks.has(note.id)
    || !note.originalBase64 && note.kind === 'txt' && (note.name === recording.name || [room.id+'-notes',room.id+'-notes-v6',room.id+'-notes-v8'].includes(note.id))))
  const v8Note = old.find(note => sampleDocumentText(note.text) === v8.text)
  const replacingV8 = !seed && !current && (data.sampleMaterialsVersion === 8 || !!v8Note && room.review.some(row => row.id.startsWith(previousPrefix)))
  // Both v25 rooms shipped pre-populated. An absent original and no factory turns means the learner cleared this case.
  if (replacingV8 && !v8Note && !editedOriginals.length && !old.length && !room.review.some(row => row.id.startsWith(previousPrefix))) return data
  const keptSlots = new Set<number>()
  if (replacingV8) for (const row of room.review) {
    if (row.archivedSampleReview) continue
    if (row.id.startsWith(previousPrefix)) keptSlots.add(Number(row.id.slice(previousPrefix.length)) - 1)
    else if (row.sampleTranscript || v8Note && row.notesSourceId === v8Note.id) {
      const slot = v8.turns.zh.findIndex(previous => compact(previous.question) === compact(row.question))
      if (slot >= 0) keptSlots.add(slot)
    }
  }
  const bySource = (row:ReviewItem) => old.find(note => note.id === row.notesSourceId)
    ?? ((row.sampleTranscript || oldStable(row)) && editedOriginals.find(note => note.id === row.notesSourceId) || undefined)
  const pairFor = (row: ReviewItem) => previousTurns.find(({pair,note}) =>
    (!row.notesSourceId || row.notesSourceId === note.id) && compact(row.question) === compact(pair.question) && compact(row.answer) === compact(pair.answer))
  const origin = (row: ReviewItem) => bySource(row) ?? (!row.notesSourceId && row.id.startsWith(previousPrefix) && v8Note ? v8Note
    : row.sampleTranscript && !row.notesSourceId ? pairFor(row)?.note : undefined)
  const referenced = referenceIds(data,room.id)
  if (local) for (const key of referenceIds(local,room.id)) {
    const incomingSource = data.sources.find(source => source.id === key)
    const savedSource = local.sources.find(source => source.id === key)
    // The same factory note ID could mean different editions in the two stores.
    if (!incomingSource || !savedSource || sampleDocumentText(incomingSource.text) === sampleDocumentText(savedSource.text)) referenced.add(key)
  }
  const removable = new Set<string>()
  for (const row of room.review) {
    if (row.archivedSampleReview || !origin(row) || referenced.has(row.id) || !row.confirmed || row.versions.length || row.evidence.length) continue
    const history = pairFor(row)
    if (!history || row.direction !== undefined && row.direction !== history.direction) continue
    const {pair} = history
    if (Object.entries(row).some(([key,value]) => value !== undefined && key !== 'direction' && !importedFields.has(key))) continue
    if (row.notesEvidence?.some(quote => !pair.evidence.includes(quote)) || row.speaker && row.speaker !== pair.speaker) continue
    removable.add(row.id)
  }
  const parents = new Map(room.review.map(row => [row.id,row.parentId]))
  for (const row of room.review) {
    if (removable.has(row.id)) continue
    let parent = row.parentId
    while (parent && removable.delete(parent)) parent = parents.get(parent)
  }
  const survivors = room.review.filter(row => !removable.has(row.id))
  const disposable = old.filter(note => !referenced.has(note.id) && !survivors.some(row => origin(row)?.id === note.id))
  const keep = survivors.map(row => {
    const prior = origin(row)
    return prior && !row.archivedSampleReview ? {...row,archivedSampleReview:true,notesSourceId:prior.id} : row
  })
  const source = current ?? factoryNote(data,recording,disposable[0])
  const examples = recordedTranscript(source,splitLabelledTranscript(source.text) ?? [],true,room.id)
    .filter((_,index) => !replacingV8 || index >= v8.turns.zh.length || keptSlots.has(index))
  const matched = new Map(examples.flatMap(row => {
    const existing = keep.find(saved => saved.id === row.id || saved.notesSourceId === source.id
      && !saved.archivedSampleReview && compact(saved.question) === compact(row.question))
    return existing ? [[row.id,existing] as const] : []
  }))
  const added = examples.length - matched.size
  const changed = !current || disposable.length || added || keep.length !== room.review.length || keep.some((row,i) => row !== room.review[i])
  if (!changed) return data
  const sources = data.sources.filter(note => !disposable.includes(note))
  if (!current) sources.push(source)
  const priorIds = new Set([...old,...editedOriginals].map(note => note.id))
  const removedIds = new Set(disposable.map(note => note.id))
  const ordered = linked.filter(key => key !== source.id && !removedIds.has(key))
  const customAt = ordered.findIndex(key => !priorIds.has(key))
  ordered.splice(customAt < 0 ? ordered.length : customAt,0,source.id)
  const replaced = room.review.some(row => !row.archivedSampleReview && origin(row))
  const report = replaced && room.sessionAssessment
  const earlier = room.archivedSampleAssessment && room.archivedSampleAssessment.fingerprint !== room.sessionAssessment?.fingerprint
    ? [...room.earlierSampleAssessments ?? [],room.archivedSampleAssessment] : room.earlierSampleAssessments
  const selectedRows = new Set(matched.values())
  const activeIds = new Set(examples.map(row => row.id))
  const review = examples.map(row => {
    const saved = matched.get(row.id)
    if (saved) return saved
    if (!row.parentId) return row
    const parentId = matched.get(row.parentId)?.id ?? (activeIds.has(row.parentId) ? row.parentId : undefined)
    return row.parentId === parentId ? row : {...row,parentId}
  })
  const next = { ...room,reviewSourceIds:ordered,review:[...review,...keep.filter(row => !selectedRows.has(row))],
    ...(report && { archivedSampleAssessment:report,sessionAssessment:undefined,...(earlier?.length && {earlierSampleAssessments:earlier}) }) }
  return { ...data,sources,interviews:data.interviews.map(row => row === room ? next : row) }
}

/** Fill a new or earlier edition once. A current workspace can freely delete or edit its sample questions. */
export function upgradeSampleReviews(data: LocalData, ids?:readonly string[], local?:LocalData): LocalData {
  return sampleRecordings.reduce((next,recording) => {
    if (ids && !ids.includes(recording.id)) return next
    const room = next.interviews.find(row => row.id === recording.id && !row.simulation && sameRole(row,recording.target))
    return room ? swapRecording(next,room,recording,!!ids,local) : next
  },data)
}
