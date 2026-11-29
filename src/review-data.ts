import { id, type Action, type Interview, type Language, type LocalData, type PrepItem, type ReviewItem, type Section } from './model'
import { isReverseReviewQuestion } from './review-direction'
import { sampleRoleIdForTarget } from './sample-roles'
import { preparationView } from './workspace-navigation'

// Speaker labels alone do not tell us that a later exchange corrects an earlier
// one. Keep confirmed Q&A in order so the model can resolve those references.
export function rewriteConversation(interview: Interview, item: ReviewItem) {
  const selected = interview.review.findIndex(row => row.id === item.id)
  return interview.review.flatMap((row, index) => {
    if (row.id === item.id || !row.confirmed || !row.question.trim() || !row.answer.trim() || isReverseReviewQuestion(row)) return []
    const linked = (row.parentId ?? row.id) === (item.parentId ?? item.id)
    if (!linked && row.notesSourceId && item.notesSourceId && row.notesSourceId !== item.notesSourceId) return []
    return [{ question: row.question, answer: row.answer, when: index < selected ? 'before' : 'after', linked,
      ...(row.direction === 'interviewer' ? { direction: row.direction } : {}) }]
  })
}
export { isReverseReviewQuestion }

export const coverageLabels = {
  prepared: '已准备 / Prepared', partial: '部分准备 / Partially prepared',
  unprepared: '未准备 / Unprepared', unknown: '无法判断 / Cannot determine',
}
export const tagLabels: Record<string, string> = {
  motivation: '动机 / Motivation', experience: '经历 / Experience', business: '业务 / Business',
  data: '数据 / Data', communication: '沟通 / Communication',
}
export const scoreLabels = {
  relevance: '切题程度 / Relevance', structure: '逻辑结构 / Structure', evidence: '证据支撑 / Evidence',
  roleFit: '岗位相关性 / Role fit', clarity: '表达清晰度 / Clarity',
}
export const rubricVersion = 'text-v1'

export interface PracticeDraft {
  recipeId?: string
  section: Section
  question: string
  answer: string
  language: Language
  sourceId?: string
}

export function addPracticeQuestion(interview: Interview, draft: PracticeDraft): Interview {
  const question = draft.question.trim()
  const script = draft.answer.trim()
  if (!question) return interview
  const sourceIds = draft.sourceId ? [draft.sourceId] : []
  const item: PrepItem = {
    id: id(), section: draft.section, recipeId: draft.recipeId, question, sourceIds, favorite: false,
    versions: [{ id: id(), language: draft.language, origin: 'edited', text: script, updatedAt: new Date().toISOString(),
      content: { question, script, focus: '', outline: [], followUps: [], missing: [] } }],
  }
  return { ...interview, status: interview.status === 'pending' ? 'preparing' : interview.status,
    prep: [...interview.prep, item], sourceIds: [...new Set([...interview.sourceIds, ...sourceIds])] }
}

export function removePracticeQuestion(interview: Interview, itemId: string): Interview {
  const item = interview.prep.find(row => row.id === itemId)
  if (!item) return interview
  const prep = interview.prep.filter(row => row.id !== itemId)
  const retainedSources = new Set([...prep, ...(interview.snapshot?.items ?? [])].flatMap(row => row.sourceIds))
  return {
    ...interview, prep,
    sourceIds: interview.sourceIds.filter(key => !item.sourceIds.includes(key) || retainedSources.has(key)),
    checklist: interview.checklist.filter(task => task.prepItemId !== itemId),
  }
}

export function appendReviewActions(data: LocalData, interviewId: string,
  item: Pick<ReviewItem, 'id' | 'question' | 'answer'>, candidates: Action[]): LocalData {
  const source = data.interviews.find(entry => entry.id === interviewId)?.review.find(row => row.id === item.id)
  if (!source?.confirmed || isReverseReviewQuestion(source) || source.question !== item.question || source.answer !== item.answer) return data
  const seen = new Set(data.actions.filter(task => task.reviewItemId === item.id).map(task => task.text))
  const additions = candidates.filter(task => {
    if (task.reviewItemId !== item.id || !task.text.trim() || seen.has(task.text)) return false
    seen.add(task.text)
    return true
  })
  return additions.length ? { ...data, actions: [...data.actions, ...additions] } : data
}

export function coverage(interview: Interview) {
  const items = interview.review.filter(item => item.confirmed && item.coverage && item.coverage !== 'unknown')
  const prepared = items.filter(item => item.coverage === 'prepared').length
  const partial = items.filter(item => item.coverage === 'partial').length
  return { prepared, partial, total: items.length }
}

export function validScores(item: ReviewItem) {
  return item.confirmed && !isReverseReviewQuestion(item) && item.answer.trim() && item.scores
    ? Object.values(item.scores).filter((value): value is number => value !== null) : []
}

export function reviewLink(interviewId: string, itemId: string) {
  return '/interviews/' + interviewId + '/review#review-' + itemId
}

export function withoutReviewItems(data: LocalData, removed: Set<string>): LocalData {
  const cleanReferences = (item: PrepItem): PrepItem => ({
    ...item, sourceIds: item.sourceIds.filter(sourceId => !removed.has(sourceId)),
    evidence: item.evidence?.filter(entry => !removed.has(entry.sourceId)),
  })
  return {
    ...data,
    actions: data.actions.filter(task => !removed.has(task.reviewItemId)),
    interviews: data.interviews.map(interview => ({
      ...interview, sourceIds: interview.sourceIds.filter(sourceId => !removed.has(sourceId)),
      ...(interview.earlierSampleAssessments && {earlierSampleAssessments:interview.earlierSampleAssessments.filter(report =>
        ![...report.strengths,...report.losses,...report.signals].some(row => removed.has(row.reviewId)))}),
      ...(interview.archivedSampleAssessment && [ ...interview.archivedSampleAssessment.strengths,
        ...interview.archivedSampleAssessment.losses, ...interview.archivedSampleAssessment.signals ].some(row => removed.has(row.reviewId))
        ? { archivedSampleAssessment:undefined } : {}),
      ...(interview.sessionAssessment && interview.review.some(row => removed.has(row.id) && row.confirmed && !isReverseReviewQuestion(row))
        ? { sessionAssessment: undefined } : {}),
      prep: interview.prep.map(cleanReferences),
      snapshot: interview.snapshot && { ...interview.snapshot, items: interview.snapshot.items.map(cleanReferences) },
    })),
    questionGroups: data.questionGroups?.map(group => ({
      ...group, reviewItemIds: group.reviewItemIds.filter(itemId => !removed.has(itemId)),
    })).filter(group => group.reviewItemIds.length > 1),
  }
}

// The IDs come from the confirmation dialog. A question imported or added while
// the dialog is open must survive even a “clear all” request.
export function removeRecordedQuestions(data: LocalData, interviewId: string, ids: ReadonlySet<string>): LocalData {
  const room = data.interviews.find(entry => entry.id === interviewId)
  const removed = new Set(room?.review.filter(item => ids.has(item.id)).map(item => item.id))
  if (!room || !removed.size) return data
  const review = room.review.filter(item => !removed.has(item.id)).map(item =>
    item.parentId && removed.has(item.parentId) ? { ...item, parentId: undefined } : item)
  const deletedTurns = room.review.filter(item => removed.has(item.id) && !isReverseReviewQuestion(item))
  const linkedNotes = room.review.flatMap(item => ids.has(item.id) && item.notesSourceId
    && data.sources.some(source => source.id === item.notesSourceId) ? [item.notesSourceId] : [])
  const next: Interview = { ...room, review,
    ...(linkedNotes.length ? { reviewSourceIds: [...new Set([...(room.reviewSourceIds ?? []), ...linkedNotes])] } : {}),
    sessionAssessment: deletedTurns.some(item => item.confirmed) ? undefined : room.sessionAssessment,
    simulation: room.simulation && deletedTurns.length ? { ...room.simulation, summary: undefined, summaryLanguage: undefined,
      summaryTranslations: undefined, focusId: undefined } : room.simulation,
  }
  const remaining = { ...data, interviews: data.interviews.map(entry => entry.id === interviewId ? next : entry) }
  // Imported interviews can share question IDs. References still resolvable
  // through a different interview must remain intact.
  for (const other of remaining.interviews) for (const item of other.review) removed.delete(item.id)
  return removed.size ? withoutReviewItems(remaining, removed) : remaining
}

export function withoutInterviews(data: LocalData, ids: ReadonlySet<string>): LocalData {
  return withoutInterviewRecords(data, data.interviews.filter(row => ids.has(row.id)))
}

export function withoutInterviewRecords(data: LocalData, deleting: Interview[]): LocalData {
  if (!deleting.length) return data
  const removed = new Set(deleting)
  const remaining = data.interviews.filter(row => !removed.has(row))
  const removedIds = new Set(deleting.map(row => row.id))
  for (const room of remaining) removedIds.delete(room.id)
  const removedQuestions = new Set(deleting.flatMap(row => row.review.map(item => item.id)))
  const orphanNotes = new Set(deleting.flatMap(row => [
    ...(row.reviewSourceIds ?? []), ...row.review.flatMap(item => item.notesSourceId ? [item.notesSourceId] : []),
  ]))

  // Imported records can share a transcript, or cite it from a different question or résumé.
  if (data.profile.sourceId) orphanNotes.delete(data.profile.sourceId)
  if (data.mockDraft?.plan?.resumeSourceId) orphanNotes.delete(data.mockDraft.plan.resumeSourceId)
  for (const turn of data.mockDraft?.answers ?? []) if (turn.notesSourceId) orphanNotes.delete(turn.notesSourceId)
  for (const study of data.profile.studies ?? []) {
    if (study.portraitSourceId) orphanNotes.delete(study.portraitSourceId)
    for (const entry of study.behavioralSources ?? []) orphanNotes.delete(entry.sourceId)
  }
  for (const experience of data.profile.experiences) {
    if (experience.evidence) orphanNotes.delete(experience.evidence.sourceId)
  }
  for (const row of remaining) {
    for (const sourceId of [...row.sourceIds, ...(row.reviewSourceIds ?? [])]) orphanNotes.delete(sourceId)
    for (const item of row.review) {
      removedQuestions.delete(item.id)
      if (item.notesSourceId) orphanNotes.delete(item.notesSourceId)
    }
    const cards = [...row.prep, ...(row.snapshot?.items ?? [])]
    for (const mode of [false,true]) {
      const view = preparationView(mode,row.id)
      for (const draft of view.pending ?? []) {
        if (draft.item) cards.push(draft.item)
        if (draft.story?.evidence) orphanNotes.delete(draft.story.evidence.sourceId)
      }
      for (const draft of Object.values(view.practiceByView ?? {})) if (draft?.sourceId) orphanNotes.delete(draft.sourceId)
    }
    for (const item of cards) {
      for (const sourceId of item.sourceIds) orphanNotes.delete(sourceId)
      for (const ref of item.evidence ?? []) orphanNotes.delete(ref.sourceId)
    }
  }

  const retained = { ...data, interviews: remaining }
  const cleaned = removedQuestions.size ? withoutReviewItems(retained, removedQuestions) : retained
  return {
    ...cleaned,
    sources: cleaned.sources.filter(source => !orphanNotes.has(source.id)),
    profile: data.profile.targetInterviewId && removedIds.has(data.profile.targetInterviewId)
      ? { ...data.profile, targetInterviewId: undefined } : data.profile,
  }
}

const commonWords = new Set(['about', 'and', 'are', 'can', 'could', 'did', 'does', 'for', 'from', 'had',
  'have', 'how', 'into', 'tell', 'that', 'the', 'this', 'was', 'were', 'what', 'when', 'which', 'will',
  'with', 'would', 'you', 'your'])

function tokens(text: string) {
  const words = text.toLowerCase().match(/[a-z][a-z0-9]{2,}|[\p{Script=Han}]+/gu) ?? []
  return new Set(words.flatMap(word => {
    if (!/\p{Script=Han}/u.test(word)) return commonWords.has(word) ? [] : [word]
    return Array.from({ length: Math.max(1, word.length - 1) }, (_, index) => word.slice(index, index + 2))
  }))
}

export function similarity(left: string, right: string) {
  const a = tokens(left), b = tokens(right)
  const common = [...a].filter(word => b.has(word)).length
  return common / Math.max(1, Math.min(a.size, b.size))
}

export function relatedHistory(data: LocalData, interview: Interview, sampleRoleId?: string) {
  const jd = interview.prep.filter(item => item.section === 'jd').flatMap(item => item.versions
    .filter(version => version.origin !== 'translated').slice(-1)
    .flatMap(version => [...(version.content?.outline ?? []), version.content?.focus ?? '']))
  const requirements = [interview.role, interview.jd, ...jd].join(' ')
  return data.interviews.filter(entry => entry.id !== interview.id
    && (!sampleRoleId || sampleRoleIdForTarget(entry) === sampleRoleId)).flatMap(entry =>
    entry.review.filter(item => item.confirmed && !item.archivedSampleReview && (sampleRoleId || !item.sampleTranscript)).map(item => {
      const actions = data.actions.filter(task => task.reviewItemId === item.id && !task.done)
      const tags = (item.tags ?? []).map(tag => tagLabels[tag] ?? tag)
      const score = Math.max(similarity(requirements, item.question),
        ...actions.map(task => similarity(requirements, task.text)),
        ...tags.map(tag => similarity(requirements, tag) * .75))
      return { interviewId: entry.id, item, actions, score }
    })).filter(entry => entry.score >= .3)
    .sort((a, b) => b.score - a.score || b.actions.length - a.actions.length).slice(0, 6)
}
