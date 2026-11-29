import { refreshSavedSamplePractice } from './sample-saved-practice'
import { previousSampleResume, sampleDocumentText, sampleResumeText, sampleTarget,
  v2SampleResume, v3SampleResume } from './demo-data'
import { upgradeMarketingDeepDives } from './sample-deep-dive-upgrade'
import { transferSamplePractice } from './sample-study-upgrade'
import { emptyData, type Interview, type LocalData, type RoleTarget, type SourceDocument } from './model'
import { ensureResumeCatalog, retiredSampleResume, retireOldResumes, sampleResumeId, sampleRoleIdForSource, selectSampleRole } from './resume-catalog'
import { integratedTarget, isRetiredSampleRole } from './sample-roles'
import { integratedCompetencies } from './integrated-marketing'
import { sampleRecordingEdition } from './sample-recordings'
import { upgradeSampleReviews } from './sample-review-upgrade'
import { integratedInterviewId, isBundledSampleInterviewId, previousSampleInterviewId, sampleInterviewId, sameRole } from './profile-role'
import { relocateIntegratedPreparation } from './sample-preparation-migration'
import { removeRetiredSampleInterviews } from './retired-interviews'
import { refreshSampleReviewScripts } from './sample-review-scripts'

export { sampleInterviewId }
export { sampleResumeId }
const materialVersion = sampleRecordingEdition

export function isSampleTarget(target?: RoleTarget) {
  return Boolean(target && target.role.trim() === sampleTarget.role && sampleDocumentText(target.jd) === sampleTarget.jd
    && (!target.company?.trim() || target.company.trim() === sampleTarget.company))
}

export function isSampleResume(source?: Pick<SourceDocument, 'text'>) {
  return !!source && sampleDocumentText(source.text) === sampleResumeText
}

export function ensureSampleInterview(data: LocalData): LocalData {
  const rooms = [[sampleInterviewId, sampleTarget], [integratedInterviewId, integratedTarget]] as const
  const missing = rooms.filter(([key]) => !data.interviews.some(room => room.id === key))
  if (!missing.length) return data
  const added = missing.map(([key,target]):Interview => ({ id:key,...target,round:'1面',interviewerRole:'业务面',
    date:'',status:'pending',sourceIds:[],prep:[],checklist:[],review:[] }))
  return upgradeSampleReviews({ ...data,interviews:[...data.interviews,...added] },added.map(room => room.id))
}

export function ensureSampleResume(data: LocalData, edition: 'saved' | 'latest' = 'saved'): LocalData {
  const next = ensureSampleInterview(ensureResumeCatalog(data))
  const active = next.profile.targetInterviewId
  const role = isBundledSampleInterviewId(active) ? active : sampleInterviewId
  const selected = next.sources.find(source => source.id === next.profile.sourceId)
  if (edition === 'saved' && selected && !retiredSampleResume(selected) && active === role) return next
  return selectSampleRole(next, role)
}

export function ensureSampleWorkspace(data: LocalData, requested?:string): LocalData {
  const next = ensureSampleInterview(ensureResumeCatalog(data))
  const source = next.sources.find(row => row.id === next.profile.sourceId)
  const active = next.profile.targetInterviewId
  const fromResume = source && sampleRoleIdForSource(source)
  const selectedRole = isBundledSampleInterviewId(requested) ? requested
    : fromResume ?? (isBundledSampleInterviewId(active) ? active : sampleInterviewId)
  // Keep a learner's edited résumé when revisiting the room in which they selected it.
  if (active === selectedRole && source && !retiredSampleResume(source) && (!fromResume || fromResume === active)) return next
  return selectSampleRole(next, selectedRole)
}

/** Only called inside the example store's read/write transaction. Older personal interviews keep their IDs and source text. */
export function upgradeSampleMaterials(data: LocalData): LocalData {
  if ((data.sampleMaterialsVersion ?? 0) >= materialVersion) {
    const cleaned = refreshSavedSamplePractice(refreshSampleReviewScripts(removeRetiredSampleInterviews(data)))
    return data.profile.targetInterviewId && !cleaned.profile.targetInterviewId ? ensureSampleWorkspace(cleaned) : cleaned
  }
  const version = data.sampleMaterialsVersion ?? 0
  let next = version < 4 ? upgradeRegionalCase(data)
    : version === 4 ? upgradeMarketingDeepDives(data) : data
  next = retireOldResumes(ensureResumeCatalog(next))
  return refreshSavedSamplePractice(refreshSampleReviewScripts({ ...upgradeSampleReviews(upgradeSampleRoles(next)), sampleMaterialsVersion:materialVersion }))
}

function upgradeRegionalCase(data: LocalData): LocalData {
  const previous = data.interviews.find(row => row.id === previousSampleInterviewId)
  let next = ensureSampleWorkspace(data)
  const source = next.sources.find(row => row.id === next.profile.sourceId)!
  const current = next.interviews.find(row => row.id === sampleInterviewId)!
  const selectedOther = data.profile.targetInterviewId && (data.profile.targetInterviewId !== previousSampleInterviewId || !isRetiredSampleRole(previous))
  const oldTexts = [v3SampleResume, v2SampleResume, previousSampleResume]
  const oldResumes = new Set(data.sources.filter(row => oldTexts.includes(sampleDocumentText(row.text))).map(row => row.id))
  const originalRole = previous && isRetiredSampleRole({company:previous.company, role:previous.role, jd:previous.jd})
  const selectedHistoricalEdit = data.profile.targetInterviewId === previousSampleInterviewId && data.profile.sourceId
    && !oldResumes.has(data.profile.sourceId) && data.sources.some(row => row.id === data.profile.sourceId)
  if (previous && originalRole && !data.interviews.some(room => room.id === current.id) && isSampleResume(source)) {
    next = transferSamplePractice(data, next, previous, current, source, oldResumes)
  }
  // Only switch an active historical default. An unrelated résumé/role chosen by the learner stays selected on reload.
  if (selectedOther || selectedHistoricalEdit) next = { ...next, profile:{ ...next.profile, targetInterviewId:data.profile.targetInterviewId,
    sourceId:oldResumes.has(data.profile.sourceId ?? '') ? source.id : data.profile.sourceId ?? source.id } }
  return next
}

/** The second résumé used to share the first job's JD. Keep saved manuscripts and their links when relocating a factory portrait. */
function migrateIntegratedStudies(data:LocalData):LocalData {
  const studies = data.profile.studies
  if (!studies?.length) return data
  const migrated = studies.map(study => {
    if (!study.sample || !sameRole(study,sampleTarget)
      || sampleRoleIdForSource(data.sources.find(row => row.id === study.portraitSourceId)) !== integratedInterviewId
      || studies.some(row => row.language === study.language && row.portraitSourceId === study.portraitSourceId && sameRole(row,integratedTarget))) return study
    const competencies = integratedCompetencies(study.language)
    const matched = study.competencies.map(old => sampleTarget.jd.includes(old.quote)
      ? competencies.find(row => row.name === old.name && row.resumeQuote === old.resumeQuote && row.resumeOrganization === old.resumeOrganization) : undefined)
    if (matched.some(row => !row)) return study
    return { ...study, ...integratedTarget, competencies:study.competencies.map((old,index) => ({...old,...matched[index]})) }
  })
  return migrated.some((row,index) => row !== studies[index]) ? { ...data,profile:{...data.profile,studies:migrated} } : data
}

export function upgradeSampleRoles(data:LocalData):LocalData {
  const selected = data.interviews.find(room => room.id === data.profile.targetInterviewId) ?? data.profile.target
  const cleaned = removeRetiredSampleInterviews(data)
  const next = relocateIntegratedPreparation(migrateIntegratedStudies(ensureSampleInterview(cleaned)))
  const active = next.profile.targetInterviewId
  if (!active || isRetiredSampleRole(selected) || isBundledSampleInterviewId(active)) return ensureSampleWorkspace(next)
  return next
}

export function createSampleWorkspace(): LocalData {
  return ensureSampleWorkspace({ ...emptyData(), sampleMaterialsVersion:materialVersion })
}
