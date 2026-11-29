import { scoreDimensions, sections, statuses, type AnswerVersion, type Interview, type LocalData, type PrepItem, type ReviewItem } from './model'

import { preferredReviewVersion } from './review-version'
import { removeRetiredSampleInterviews } from './retired-interviews'
import { isRetiredSampleInterview } from './workspace-navigation'
import { validOriginal } from './original-file'
import { otherRoleTargets } from './profile-role'

export type Archive = Pick<LocalData, 'sources' | 'interviews' | 'actions' | 'profile' | 'questionGroups' | 'sampleMaterialsVersion'>
type Reader = (value: unknown) => unknown
type Fields = Record<string, Reader>
const format = 'InterviewLoop.records.v1'

function invalid(): never { throw new Error('invalid_records') }
const text: Reader = value => typeof value === 'string' ? value : invalid()
const id: Reader = value => typeof value === 'string' && value.trim() ? value : invalid()
const bool: Reader = value => typeof value === 'boolean' ? value : invalid()
const optional = (read: Reader, fallback?: unknown): Reader => value => value == null ? fallback : read(value)
const list = (read: Reader): Reader => value => Array.isArray(value) ? value.map(read) : invalid()
const oneOf = (...values: string[]): Reader => value => typeof value === 'string' && values.includes(value) ? value : invalid()

// Read only the fields the record format owns, including nested translations and reports.
function fields(shape: Fields): Reader {
  return value => {
    if (!value || typeof value !== 'object' || Array.isArray(value)) return invalid()
    const input = value as Record<string, unknown>
    const output: Record<string, unknown> = {}
    for (const [key, read] of Object.entries(shape)) {
      const entry = read(Object.hasOwn(input, key) ? input[key] : undefined)
      if (entry !== undefined) output[key] = entry
    }
    return output
  }
}

const texts = list(text)
const language = oneOf('zh', 'en')
const localized = (read: Reader) => fields({ zh: optional(read), en: optional(read) })
const offset: Reader = value => typeof value === 'number' && Number.isSafeInteger(value) && value >= 0 ? value : invalid()
const reference = fields({ sourceId: id, quote: text })
const content = fields({ question: text, focus: text, script: text, outline: texts, missing: texts,
  followUps: list(fields({ question: text, answer: text })) })
const publicSourceUrl: Reader = value => {
  if (typeof value !== 'string') return invalid()
  try {
    const url = new URL(value)
    if (url.protocol === 'https:' && !url.username && !url.password) return url.href
  } catch { /* Reject malformed links in imported records. */ }
  return invalid()
}
const version = fields({ publicSources: optional(list(fields({ title: id, url: publicSourceUrl }))), sampleReference:optional(bool), inferredReference:optional(bool), id, language, origin: oneOf('generated','edited','translated'), updatedAt: optional(text), text,
  sourceVersionId: optional(id), content: optional(content) })
const prep = fields({ id, section: oneOf(...sections), question: text, sourceIds: texts, versions: list(version),
  favorite: optional(bool, false), recipeId: optional(text), evidence: optional(list(reference)) })
const task = fields({ id, text, priority: optional(oneOf('high','medium','low'), 'medium'), done: optional(bool, false),
  prepItemId: optional(id), generatedLanguage: optional(language), translations: optional(localized(text)) })
const rating: Reader = value => value === null || typeof value === 'number' && Number.isInteger(value) && value >= 1 && value <= 5 ? value : invalid()
const scores = fields(Object.fromEntries(scoreDimensions.map(key => [key, value => value === undefined ? undefined : rating(value)])))
const details = { intent: optional(text), strength: optional(text), weaknesses: optional(texts, []), suggestions: optional(texts, []), missing: optional(texts, []) }
const review = fields({ archivedSampleReview:optional(bool), sampleTranscript:optional(bool), sampleAssessment:optional(bool), id, question: text, answer: text, evidence: texts, versions: list(version), preferredVersionId: optional(id), tags: optional(texts),
  confirmed: optional(bool), practiceDone: optional(bool), practiceSource: optional(oneOf('model','bank')),
  questionLanguage: optional(oneOf('zh','en','original')), questionTranslations: optional(localized(text)), parentId: optional(id),
  rubricVersion: optional(text), scores: optional(scores), selfAssessment: optional(fields({ rubricVersion: text, scores })),
  coverage: optional(oneOf('prepared','partial','unprepared','unknown')), matchedPrepItemId: optional(id),
  speaker: optional(text), direction: optional(oneOf('candidate','interviewer')), notesSourceId: optional(id), notesEvidence: optional(texts),
  feedback: optional(fields({ ...details, language })), localizedFeedback: optional(localized(fields(details))) })
const summary = fields({ overview:text, strength:text, practice:text,
  focusIndex: value => typeof value === 'number' && Number.isSafeInteger(value) && value >= 0 ? value : invalid() })
const finding = fields({ reviewId: id, quote: text, interpretation: text })
const sessionAssessment = fields({fingerprint: id, language, sample: optional(bool), strengths: list(finding), losses: list(finding), signals: list(finding)})
const interview = fields({ earlierSampleAssessments:optional(list(sessionAssessment)), archivedSampleAssessment:optional(sessionAssessment), sessionAssessment: optional(sessionAssessment), id, company:text, role:text, jd:text, round:text, interviewerRole:optional(text), date:text,
  status:oneOf(...statuses), sourceIds:texts, prep:list(prep), review:list(review), checklist:list(task), reviewSourceIds:optional(texts),
  snapshot: optional(fields({ createdAt: optional(text), items: list(prep) })),
  simulation: optional(fields({ mode:oneOf('quick','full'), completedAt:text, preset:optional(bool), language:optional(language), summary:optional(summary),
    summaryLanguage:optional(language), summaryTranslations:optional(localized(summary)), focusId:optional(id) })) })
const target = { company:optional(text), role:text, jd:text }
const behavioral = list(fields({sample:optional(bool), id, question:text, script:text, experienceId:text,
  alternatives:optional(list(fields({experienceId:id,script:text}))),
  materials:optional(list(fields({id,title:text,script:text,experienceId:optional(id)})))}))
const study = fields({ ...target, sample:optional(bool), id, language,
  practiceProgress:optional(fields({scope:id,selectedStarts:list(offset),storyCount:offset,remainingStories:offset,sourceIds:optional(texts),answered:texts})),
  behavioralSources:optional(list(fields({id,title:text,quote:text,sourceId:id,sourceStart:optional(offset),sourceEnd:optional(offset),kind:oneOf('internship','project','achievement')}))), portraitSourceId:optional(id),portraitSourceRevision:optional(id), portraitVersion:optional(text), recommendationsRanked:optional(bool), competencies:list(fields({name:text,quote:text,resumeQuote:optional(text),resumeStart:optional(offset),resumeEnd:optional(offset),resumeOrganization:optional(text),resumeOrganizationTranslation:optional(text),quoteTranslation:optional(text),resumeQuoteTranslation:optional(text)})), storyIds:texts,
  behavioral, archivedBehavioral:optional(behavioral) })
const storyContent = {title:text, detail:text, tags:texts, question:optional(text), followUps:optional(list(fields({question:text,answer:text}))), missing:optional(texts)}
const experience = fields({ writerVersion:optional(id), rewrittenFromId:optional(id), candidateFacts:optional(text), sourceDraft:optional(bool), edited:optional(bool), sample:optional(bool), id, kind:oneOf('education','internship','project','skill','achievement'), ...storyContent,
  evidence:optional(fields({sourceId:id,quote:text,start:optional(offset),end:optional(offset)}), null), tagEvidence:optional(list(fields({ tag:text, quote:text }))), roleStudyId:optional(id),
  generatedLanguage:optional(language), translations:optional(localized(fields(storyContent))) })
const source = fields({ id, pdfPageCount: optional(value => typeof value === 'number' && Number.isSafeInteger(value) && value > 0 ? value : invalid()), kind:oneOf('paste','pdf','docx','txt'), name:text, text, originalBase64: optional(value => validOriginal(value) ? value : invalid()) })
const action = fields({ id, reviewItemId:id, text, tag:optional(text,''), done:optional(bool,false), evidence:optional(texts,[]),
  generatedLanguage:optional(language), translations:optional(localized(text)) })
const archiveFields = fields({ sampleMaterialsVersion:optional(offset), sources:list(source), interviews:list(interview), actions:list(action),
  questionGroups:optional(list(fields({id,reviewItemIds:texts}))),
  profile:fields({ experiences:list(experience), studies:optional(list(study)), sourceId:optional(id),
    target:optional(fields(target)), savedTargets:optional(list(fields(target))), targetInterviewId:optional(id) }) })

export function exportRecords(data: LocalData) {
  return JSON.stringify({ format, records: archiveFields(data) })
}

export function parseRecords(raw: string): Archive {
  const file = JSON.parse(raw)
  if (file?.format !== format) return invalid()
  return archiveFields(file.records) as Archive
}

function mergeById<T extends { id: string }>(current: T[], incoming: T[], merge?: (existing: T, imported: T) => T): T[] {
  const records = new Map(current.map(item => [item.id, item]))
  for (const item of incoming) {
    const existing = records.get(item.id)
    if (!existing) records.set(item.id, item)
    else if (merge) records.set(existing.id, merge(existing, item))
  }
  return Array.from(records.values())
}

function mergeVersions(current: AnswerVersion[], incoming: AnswerVersion[]) {
  // An imported older answer must not supersede the destination's displayed/latest edit.
  const known = new Set(current.map(row => row.id))
  return [...mergeById([], incoming).filter(row => !known.has(row.id)), ...current]
}

function mergePrep(current: PrepItem, incoming: PrepItem): PrepItem {
  return current.question === incoming.question ? { ...current, versions: mergeVersions(current.versions, incoming.versions) } : current
}

function mergeReview(local: ReviewItem, imported: ReviewItem): ReviewItem {
  if (local.question !== imported.question || local.answer !== imported.answer) return local
  const versions = mergeById(imported.versions, local.versions, (_imported, saved) => saved)
  if (versions.every(v => Number.isFinite(Date.parse(v.updatedAt)))) {
    versions.sort((left, right) => Date.parse(left.updatedAt) - Date.parse(right.updatedAt))
  }
  const merged = { ...imported, ...local, versions }
  const preferred = preferredReviewVersion(local) ?? preferredReviewVersion(imported)
  if (preferred && preferredReviewVersion(merged)?.id !== preferred.id) merged.preferredVersionId = preferred.id
  return merged
}

function earlierReports(current: Interview, incoming: Interview) {
  const latest = current.archivedSampleAssessment ?? incoming.archivedSampleAssessment
  const previous = [...incoming.earlierSampleAssessments ?? [], ...current.earlierSampleAssessments ?? [], incoming.archivedSampleAssessment]
  const saved = new Map(previous.filter(report => report && report.fingerprint !== latest?.fingerprint).map(report => [report!.fingerprint,report!]))
  return saved.size ? {earlierSampleAssessments:Array.from(saved.values())} : {}
}

function mergeInterview(current: Interview, incoming: Interview): Interview {
  return { ...current,
    sourceIds: [...new Set([...current.sourceIds, ...incoming.sourceIds])],
    reviewSourceIds: [...new Set([...(current.reviewSourceIds ?? []), ...(incoming.reviewSourceIds ?? [])])],
    prep: mergeById(current.prep, incoming.prep, mergePrep),
    review: mergeById(current.review, incoming.review, mergeReview),
    checklist: mergeById(current.checklist, incoming.checklist),
    snapshot: current.snapshot ?? incoming.snapshot,
    sessionAssessment: current.sessionAssessment ?? incoming.sessionAssessment,
    ...(incoming.archivedSampleAssessment && { archivedSampleAssessment:current.archivedSampleAssessment ?? incoming.archivedSampleAssessment }),
    ...earlierReports(current,incoming),
  }
}

export function importRecords(current: LocalData, archive: Archive): LocalData {
  const obsolete = [...current.interviews, ...archive.interviews].filter(isRetiredSampleInterview)
  const obsoleteSet = new Set(obsolete)
  // Older archives can reuse a personal room's ID. Merge active rooms separately so none
  // of the retired room's questions or files become part of the personal interview.
  const interviews = mergeById(current.interviews.filter(row => !obsoleteSet.has(row)),
    archive.interviews.filter(row => !obsoleteSet.has(row)), mergeInterview)
  return removeRetiredSampleInterviews({ ...current,
    interviews:[...interviews,...obsolete],
    sources: mergeById(current.sources, archive.sources, (local, imported) =>
      !local.originalBase64 && imported.originalBase64 && local.kind === imported.kind && local.name === imported.name && local.text === imported.text
        ? { ...local, originalBase64: imported.originalBase64 } : local), actions: mergeById(current.actions, archive.actions),
    questionGroups: mergeById(current.questionGroups ?? [], archive.questionGroups ?? []),
    profile: { ...archive.profile, ...current.profile,
      savedTargets: otherRoleTargets(current.profile.target ?? archive.profile.target, [
        ...(current.profile.savedTargets ?? []), archive.profile.target, ...(archive.profile.savedTargets ?? []),
      ]),
      experiences: mergeById(current.profile.experiences, archive.profile.experiences),
      studies: mergeById(current.profile.studies ?? [], archive.profile.studies ?? [], (local, incoming) => ({
        ...local, storyIds: local.recommendationsRanked || local.storyIds.length ? local.storyIds : incoming.storyIds,
        ...(!local.storyIds.length && !local.recommendationsRanked && incoming.recommendationsRanked && {recommendationsRanked:true,practiceProgress:incoming.practiceProgress}),
        ...(incoming.archivedBehavioral && !local.archivedBehavioral && {archivedBehavioral:incoming.archivedBehavioral}),
        ...(local.behavioralSources || incoming.behavioralSources ? {behavioralSources:mergeById(local.behavioralSources ?? [],incoming.behavioralSources ?? [])} : {}),
        behavioral: mergeById(local.behavioral, incoming.behavioral, (saved, imported) => ({
          ...saved, materials: mergeById(saved.materials ?? [], imported.materials ?? []),
        })),
      })) } })
}
