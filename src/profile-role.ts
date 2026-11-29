import type { Experience, Language, LocalData, RoleStudy, RoleTarget } from './model'

export const portraitVersion = 'resume-action-matching-v3'

export function sourceNeedsTranslation(quote: string, language: Language) {
  if (language === 'en') return /\p{Script=Han}/u.test(quote)
  return !/\p{Script=Han}/u.test(quote) && /[A-Za-z]{2,}\s+[A-Za-z]{2,}/u.test(quote)
}

export const sampleInterviewId = 'interviewloop-example-marketing-operations'
export const integratedInterviewId = 'interviewloop-example-overseas-integrated-marketing'
export const previousSampleInterviewId = 'interviewloop-example-regional-operations'

export function isBundledSampleInterviewId(id?: string): id is typeof sampleInterviewId | typeof integratedInterviewId {
  return id === sampleInterviewId || id === integratedInterviewId
}

export function isRetiredSampleRole(record?: {id?: string; role?: unknown; company?: unknown; jd?: unknown}) {
  if (!record || isBundledSampleInterviewId(record.id)) return false
  const company = typeof record.company === 'string' ? record.company.trim() : ''
  const role = typeof record.role === 'string' ? record.role.trim() : ''
  const originalPosition = role === '区域运营培训生' && (!company || company === '雾桥邻里商业')
  const reservedId = record.id === previousSampleInterviewId
  if (!reservedId && !originalPosition) return false
  const jd = typeof record.jd === 'string' ? record.jd.replace(/\r\n?/gu, '\n').trim() : ''
  const regionalJd = Boolean(jd && resumeRevision(jd) === '8b-1332ez6')
  // A learner can repurpose the original room for their own job while keeping its links.
  if (reservedId && (originalPosition || !jd || (!role && !company))) return true
  return regionalJd
}

export function targetRole(data: LocalData): RoleTarget | undefined {
  const saved = data.profile.targetInterviewId
  const custom = isRetiredSampleRole(data.profile.target) ? undefined : data.profile.target
  if (saved === 'custom' && custom) return custom
  const interviews = data.interviews.filter(item => !item.simulation && item.role.trim() && !isRetiredSampleRole(item))
  return interviews.find(item => item.id === saved)
    ?? interviews.findLast(item => !isBundledSampleInterviewId(item.id)) ?? custom
}

export function sameRole(left: RoleTarget, right: RoleTarget) {
  return left.role === right.role && left.jd === right.jd && (left.company ?? '') === (right.company ?? '')
}

export function otherRoleTargets(active: RoleTarget | undefined, candidates: (RoleTarget | undefined)[]) {
  const others: RoleTarget[] = []
  for (const role of candidates) {
    if (role?.role.trim() && !isRetiredSampleRole(role) && !(active && sameRole(role, active))
      && !others.some(saved => sameRole(role, saved))) others.push(role)
  }
  return others
}

// A role can be prepared before the candidate chooses a company for their first interview.
export function carryPreparedStudies(data: LocalData, interview: RoleTarget & { id: string }): LocalData {
  const target = targetRole(data)
  if (!target || target.company || !interview.company || target.role !== interview.role || target.jd !== interview.jd) return data
  const studies = data.profile.studies ?? []
  const copies = studies.filter(study => sameRole(study, target) && study.portraitSourceId === data.profile.sourceId
    && !studies.some(existing => sameRole(existing, interview) && existing.language === study.language
      && existing.portraitSourceId === study.portraitSourceId))
    .map(study => ({ ...study, company: interview.company, id: interview.id + '-' + study.id }))
  return copies.length ? { ...data, profile: { ...data.profile, studies: [...studies, ...copies] } } : data
}

export function findRoleStudy(data: LocalData, target: RoleTarget, language?: Language) {
  const studies = data.profile.studies?.filter(study => sameRole(study, target) && (!language || study.language === language))
  return studies?.find(study => study.portraitSourceId === data.profile.sourceId) ?? studies?.find(study => !study.portraitSourceId)
}

export function replaceStudy(data: LocalData, study: RoleStudy): LocalData {
  const studies = (data.profile.studies ?? []).filter(row => row.id !== study.id &&
    (!sameRole(study, row) || row.language !== study.language || row.portraitSourceId !== study.portraitSourceId))
  return { ...data, profile: { ...data.profile, studies: [...studies, study] } }
}

export function recommendedStudyStories(study: RoleStudy | undefined, all: Experience[]) {
  const rows = (study?.storyIds ?? []).flatMap(id => all.find(story => story.id === id) ?? [])
    .filter(story => !story.sourceDraft || story.edited)
  // Earlier versions attached every checked point to the role without ranking.
  // Those scripts remain in history; a new run will choose the actual recommendations.
  const bulk = rows.filter(story => !story.sample && story.generatedLanguage).length > 3
  return bulk ? rows.filter(story => story.edited || !story.generatedLanguage) : rows
}

export function storiesForRole(data: LocalData, target: RoleTarget, includeSamples = false): Experience[] {
  const { experiences, sourceId } = data.profile
  const eligible = (item: Experience) => (includeSamples || !item.sample) && (!item.sourceDraft || item.edited)
  const studies = (data.profile.studies ?? []).filter(study => sameRole(study, target) && (!study.portraitSourceId || study.portraitSourceId === sourceId))
    .sort((a, b) => Number(b.language === data.settings.reportLanguage) - Number(a.language === data.settings.reportLanguage))
  for (const study of studies) {
    const stories = recommendedStudyStories(study, experiences)
      .filter(item => eligible(item) && (!sourceId || item.evidence?.sourceId === sourceId))
    if (stories.length || study.recommendationsRanked) return stories
  }
  return experiences.filter(item => eligible(item) && !item.roleStudyId && (!sourceId || !item.evidence || item.evidence.sourceId === sourceId))
}

export function resumeRevision(text?: string) {
  if (text === undefined) return undefined
  let hash = 2166136261
  for (let i = 0; i < text.length; i++) hash = Math.imul(hash ^ text.charCodeAt(i), 16777619)
  return text.length.toString(36) + '-' + (hash >>> 0).toString(36)
}
