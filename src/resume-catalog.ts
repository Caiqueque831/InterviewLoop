import integratedResume from '../public/demo-materials/resume-integrated.txt?raw'
import { isKnownSampleTranscript, previousSampleResume, sampleDocumentText, sampleResumeText, v2SampleResume, v3SampleResume } from './demo-data'
import { id, type LocalData, type PrepItem, type SourceDocument } from './model'
import { integratedInterviewId, isBundledSampleInterviewId, sampleInterviewId } from './profile-role'
import { sampleRoleIdForTarget } from './sample-roles'
import { preparationView } from './workspace-navigation'

export const sampleResumeId = 'interviewloop-example-marketing-resume'
export const integratedResumeId = 'interviewloop-example-integrated-marketing-resume'
export const integratedResumeText = integratedResume.trim()
export const resumeCatalog = [
  { id:sampleResumeId, interviewId:sampleInterviewId, name:['示例简历1（市场营销）', 'Sample résumé 1 (Marketing)'], text:sampleResumeText },
  { id:integratedResumeId, interviewId:integratedInterviewId, name:['示例简历2（整合营销）', 'Sample résumé 2 (Integrated marketing)'], text:integratedResumeText },
] as const

export function catalogResume(text: string) {
  const normalized = sampleDocumentText(text)
  return resumeCatalog.find(item => item.text === normalized)
}

export function sampleRoleIdForSource(source?: Pick<SourceDocument, 'kind' | 'text'>) {
  return source?.kind === 'paste' ? catalogResume(source.text)?.interviewId : undefined
}

/** Select an official role and the matching saved original in a single workspace update. */
export function selectSampleRole(data: LocalData, interviewId: string, preferredSourceId?: string): LocalData {
  const room = data.interviews.find(row => row.id === interviewId && !row.simulation)
  if (!room || sampleRoleIdForTarget(room) !== interviewId) return data
  const next = ensureResumeCatalog(data)
  const saved = savedResumeSources(next, true)
  const source = saved.find(row => row.id === preferredSourceId && sampleRoleIdForSource(row) === interviewId)
    ?? saved.find(row => sampleRoleIdForSource(row) === interviewId)
  if (!source || (next.profile.sourceId === source.id && next.profile.targetInterviewId === interviewId)) return next
  return { ...next, profile: { ...next.profile, sourceId: source.id, targetInterviewId: interviewId } }
}

/** In a newly created interview the résumé is replaceable while the destination stays the same. */
export function selectSampleResume(data: LocalData, sampleRoleId: string, preferredSourceId?: string): LocalData {
  const selected = selectSampleRole(data, sampleRoleId, preferredSourceId)
  const currentRoom = data.interviews.find(room => room.id === data.profile.targetInterviewId && !room.simulation)
  if (selected === data || !currentRoom || isBundledSampleInterviewId(currentRoom.id)) return selected
  return { ...selected, profile: { ...selected.profile, targetInterviewId: currentRoom.id } }
}

const retiredTexts = new Set([previousSampleResume, v2SampleResume, v3SampleResume])

export function retiredSampleResume(source: SourceDocument) {
  return source.kind === 'paste' && retiredTexts.has(sampleDocumentText(source.text))
}

export function savedResumeSources(data:LocalData, sample:boolean): SourceDocument[] {
  const notes = new Set(data.interviews.flatMap(room => [
    ...(room.reviewSourceIds ?? []), ...(room.review ?? []).map(turn => turn.notesSourceId),
  ]))
  // A retired room's transcript can survive as evidence even when its original owner is gone.
  const resumes = data.sources.filter(source => !isKnownSampleTranscript(source.text)
    && (source.id === data.profile.sourceId || !notes.has(source.id)))
  if (!sample) return resumes
  const bundled = resumeCatalog.flatMap(item => {
    const matching = resumes.filter(source => source.kind === 'paste' && catalogResume(source.text)?.id === item.id)
    const preferred = matching.find(source => source.id === data.profile.sourceId)
      ?? matching.find(source => source.id === item.id) ?? matching[0]
    return preferred ? [preferred] : []
  })
  return [...bundled, ...resumes.filter(source => !retiredSampleResume(source)
    && !(source.kind === 'paste' && catalogResume(source.text)))]
}

/** Choose an existing copy when possible so saved evidence continues to resolve to the same ID. */
export function ensureResumeCatalog(data:LocalData): LocalData {
  let sources = data.sources
  for (const item of resumeCatalog) {
    const candidates = sources.filter(row => row.kind === 'paste' && catalogResume(row.text)?.id === item.id)
    const existing = candidates.find(row => row.id === data.profile.sourceId)
      ?? candidates.find(row => row.id === item.id) ?? candidates[0]
    if (existing) {
      if (existing.name !== item.name[0]) sources = sources.map(row => row === existing ? { ...row, name:item.name[0] } : row)
      continue
    }
    const occupied = sources.find(row => row.id === item.id)
    if (occupied?.name === item.name[0]) {
      sources = sources.map(row => row === occupied ? { ...row, name:'示例简历（编辑稿）' } : row)
    }
    sources = [...sources, { id:occupied ? id() : item.id, kind:'paste', name:item.name[0], text:item.text }]
  }
  return sources === data.sources ? data : { ...data, sources }
}

export function usedSourceIds(data:LocalData) {
  const used = new Set<string | undefined>()
  for (const experience of data.profile.experiences) used.add(experience.evidence?.sourceId)
  for (const study of data.profile.studies ?? []) {
    used.add(study.portraitSourceId)
    for (const entry of study.behavioralSources ?? []) used.add(entry.sourceId)
  }
  const remember = (item:PrepItem) => {
    for (const key of item.sourceIds) used.add(key)
    for (const proof of item.evidence ?? []) used.add(proof.sourceId)
  }
  for (const room of data.interviews) {
    for (const key of [...room.sourceIds, ...room.reviewSourceIds ?? []]) used.add(key)
    for (const turn of room.review) used.add(turn.notesSourceId)
    for (const item of [...room.prep, ...room.snapshot?.items ?? []]) remember(item)
    for (const draft of preparationView(true, room.id).pending ?? []) {
      if (draft.item) remember(draft.item)
      used.add(draft.story?.evidence?.sourceId)
    }
  }
  return used
}

/** Only identical factory text is eligible for removal. Historical evidence retains its private source. */
export function retireOldResumes(data:LocalData): LocalData {
  const visible = new Set(savedResumeSources(data,true).map(source => source.id))
  const retired = data.sources.filter(row => retiredSampleResume(row)
    || row.kind === 'paste' && catalogResume(row.text) && !visible.has(row.id))
  if (!retired.length) return data
  const activeRetired = retired.some(row => row.id === data.profile.sourceId)
  const primary = data.sources.find(row => row.kind === 'paste' && catalogResume(row.text)?.id === sampleResumeId)
  const used = usedSourceIds(data)
  const remove = new Set(retired.filter(row => !used.has(row.id)).map(row => row.id))
  return { ...data, sources:data.sources.filter(row => !remove.has(row.id)),
    profile:activeRetired ? { ...data.profile, sourceId:primary?.id } : data.profile }
}
