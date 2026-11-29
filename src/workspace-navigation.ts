import type { Interview, Section } from './model'
import type { DraftCard } from './preparation-deck'
import type { PracticeDraft } from './review-data'
import { isBundledSampleInterviewId, isRetiredSampleRole, sampleInterviewId } from './profile-role'

export const projectCasesAnchor = 'project-cases'

type Mode = 'prepare' | 'review'
type PreparationView = {
  active?: Section
  recipes?: Partial<Record<Section, string>>
  cards?: Record<string, string>
  behaviorId?: string
  caseIds?: string[]
  pending?: DraftCard[]
  practiceByView?: Record<string, PracticeDraft | undefined>
}
const prefix = (sample: boolean) => 'interviewloop.view.' + (sample ? 'example.' : 'personal.')

function read<T>(sample: boolean, key: string): T | undefined {
  try { return JSON.parse(sessionStorage.getItem(prefix(sample) + key) ?? 'null') ?? undefined }
  catch { return undefined }
}

function write(sample: boolean, key: string, value: unknown) {
  try { sessionStorage.setItem(prefix(sample) + key, JSON.stringify(value)) } catch { /* Storage is optional. */ }
}

export function rememberInterview(sample: boolean, mode: Mode, id: string | null) {
  write(sample, mode, id)
}

export function jobInterviews(interviews: Interview[]) {
  return interviews.filter(record => !record.simulation && !isRetiredSampleRole(record))
}

export function isRetiredSampleInterview(record: Interview) {
  return !record.simulation && isRetiredSampleRole(record)
}

export function resumeDestination(sample: boolean, mode: Mode, interviews: Interview[], targetInterviewId?: string) {
  const id = sample ? (isBundledSampleInterviewId(targetInterviewId) ? targetInterviewId : sampleInterviewId) : read<string>(false, mode)
  return id && (sample || jobInterviews(interviews).some(record => record.id === id)) ? '/interviews/' + encodeURIComponent(id) + '/' + mode : '/' + mode
}

export function preparationView(sample: boolean, id: string) { return read<PreparationView>(sample, 'prep.' + id) ?? {} }
export function savePreparationView(sample: boolean, id: string, view: PreparationView) { write(sample, 'prep.' + id, view) }
export function scrollPosition(sample: boolean, route: string) { return read<number>(sample, 'scroll.' + route) ?? 0 }
export function saveScrollPosition(sample: boolean, route: string, top: number) { write(sample, 'scroll.' + route, top) }
