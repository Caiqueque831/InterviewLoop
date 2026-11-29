import type { PreparedContent } from './ai'

export type Language = 'zh' | 'en'
export type CompanionGender = 'female' | 'male'
export const statuses = ['pending', 'preparing', 'reviewPending', 'reviewed'] as const
export type Status = typeof statuses[number]
export const sections = ['jd', 'intro', 'cases', 'motivation', 'scenarios', 'questions'] as const
export type Section = typeof sections[number]
export const scoreDimensions = ['relevance', 'structure', 'evidence', 'roleFit', 'clarity'] as const
export type ScoreDimension = typeof scoreDimensions[number]

export function calendarDateKey(value: string) {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(value)) return ''
  const epoch = Date.parse(value)
  return Number.isFinite(epoch) && new Date(epoch).toISOString().slice(0, 10) === value ? value : ''
}

export interface SourceDocument {
  id: string
  pdfPageCount?: number
  originalBase64?: string
  kind: 'pdf' | 'docx' | 'txt' | 'paste'
  name: string
  text: string
}

export interface RoleTarget { role: string; jd: string; company?: string }
export interface RoleCompetency { name: string; quote: string; resumeQuote?: string; resumeStart?: number; resumeEnd?: number; resumeOrganization?: string; resumeOrganizationTranslation?: string; quoteTranslation?: string; resumeQuoteTranslation?: string }
export interface BehavioralMaterial { id: string; title: string; script: string; experienceId?: string }
export interface BehavioralAnswer {
  sample?: true
  id: string
  question: string
  script: string
  experienceId: string
  alternatives?: { experienceId: string; script: string }[]
  materials?: BehavioralMaterial[]
}
export interface BehavioralSource {
  id: string
  title: string
  quote: string
  sourceId: string
  sourceStart?: number
  sourceEnd?: number
  kind: 'internship' | 'project' | 'achievement'
}
export interface PracticeProgress {
  scope: string
  selectedStarts: number[]
  storyCount: number
  remainingStories: number
  sourceIds?: string[]
  answered: string[]
}
export interface RoleStudy extends RoleTarget {
  archivedBehavioral?: BehavioralAnswer[]
  practiceProgress?: PracticeProgress
  recommendationsRanked?: boolean
  behavioralSources?: BehavioralSource[]
  sample?: true
  id: string
  language: Language
  portraitSourceId?: string
  portraitSourceRevision?: string
  portraitVersion?: string
  competencies: RoleCompetency[]
  storyIds: string[]
  behavioral: BehavioralAnswer[]
}

export interface ExperienceContent {
  title: string
  detail: string
  tags: string[]
  question?: string
  followUps?: { question: string; answer: string }[]
  missing?: string[]
}

export interface Experience extends ExperienceContent {
  writerVersion?: string
  rewrittenFromId?: string
  candidateFacts?: string
  sourceDraft?: true
  edited?: boolean
  sample?: true
  roleStudyId?: string
  id: string
  kind: 'education' | 'internship' | 'project' | 'skill' | 'achievement'
  evidence: { sourceId: string; quote: string; start?: number; end?: number } | null
  tagEvidence?: { tag: string; quote: string }[]
  generatedLanguage?: Language
  translations?: Partial<Record<Language, ExperienceContent>>
}

export interface AnswerVersion {
  sampleReference?: boolean
  inferredReference?: boolean
  publicSources?: { title: string; url: string }[]
  id: string
  language: Language
  sourceVersionId?: string
  origin: 'generated' | 'edited' | 'translated'
  text: string
  updatedAt: string
  content?: PreparedContent
}

export interface PrepItem {
  recipeId?: string
  id: string
  section: Section
  question: string
  sourceIds: string[]
  versions: AnswerVersion[]
  favorite: boolean
  evidence?: { sourceId: string; quote: string }[]
}

export interface ChecklistTask {
  id: string
  prepItemId?: string
  text: string
  priority: 'high' | 'medium' | 'low'
  done: boolean
  generatedLanguage?: Language
  translations?: Partial<Record<Language, string>>
}

export interface ReviewItem {
  archivedSampleReview?: boolean
  preferredVersionId?: string
  direction?: 'candidate' | 'interviewer'
  sampleTranscript?: boolean
  sampleAssessment?: boolean
  practiceDone?: boolean
  practiceSource?: 'bank' | 'model'
  questionLanguage?: Language | 'original'
  questionTranslations?: Partial<Record<Language, string>>
  id: string
  question: string
  answer: string
  parentId?: string
  evidence: string[]
  scores?: Record<ScoreDimension, number | null>
  rubricVersion?: string
  selfAssessment?: { scores: Partial<Record<ScoreDimension, number>>; rubricVersion: string }
  coverage?: 'prepared' | 'partial' | 'unprepared' | 'unknown'
  matchedPrepItemId?: string
  versions: AnswerVersion[]
  speaker?: string
  notesSourceId?: string
  notesEvidence?: string[]
  confirmed?: boolean
  tags?: string[]
  feedback?: { language: Language; intent?: string; strength?: string; weaknesses: string[]; suggestions: string[]; missing: string[] }
  localizedFeedback?: Partial<Record<Language, { intent?: string; strength?: string; weaknesses: string[]; suggestions: string[]; missing: string[] }>>
}

export interface Action {
  id: string
  reviewItemId: string
  tag: string
  text: string
  done: boolean
  evidence: string[]
  generatedLanguage?: Language
  translations?: Partial<Record<Language, string>>
}

export type MockMode = 'quick' | 'full'
export interface MockBankQuestion {
  prepItemId: string
  text: string
  language: Language
  translations: Partial<Record<Language, string>>
  turn: number
}

export interface MockDraft {
  plan?: {
    count: number
    bank: MockBankQuestion[]
    resumeSourceId?: string
    interview?: Pick<Interview, 'id' | 'company' | 'round' | 'interviewerRole'>
  }
  practiceSource?: 'bank' | 'model'
  id: string
  role: string
  jd: string
  mode: MockMode
  language: Language
  startedAt: string
  question: string | null
  questionTranslations?: Partial<Record<Language, string>>
  answers: ReviewItem[]
}

export interface MockSummary { overview: string; strength: string; practice: string; focusIndex: number }

export interface SessionFinding {
  reviewId: string
  quote: string
  interpretation: string
}

export interface SessionAssessment {
  fingerprint: string
  language: Language
  sample?: boolean
  strengths: SessionFinding[]
  losses: SessionFinding[]
  signals: SessionFinding[]
}

export interface Interview {
  earlierSampleAssessments?: SessionAssessment[]
  archivedSampleAssessment?: SessionAssessment
  sessionAssessment?: SessionAssessment
  simulation?: { mode: MockMode; completedAt: string; preset?: boolean; language?: Language; summary?: MockSummary; summaryLanguage?: Language
    summaryTranslations?: Partial<Record<Language, MockSummary>>; focusId?: string }
  id: string
  company: string
  role: string
  jd: string
  round: string
  interviewerRole?: string
  date: string
  status: Status
  sourceIds: string[]
  prep: PrepItem[]
  checklist: ChecklistTask[]
  snapshot?: { createdAt: string; items: PrepItem[] }
  review: ReviewItem[]
  reviewSourceIds?: string[]
}

export interface QuestionGroup {
  id: string
  reviewItemIds: string[]
}

export interface LocalData {
  sampleMaterialsVersion?: number
  mockDraft?: MockDraft
  settings: { reportLanguage: Language; companionGender?: CompanionGender; voices?: Partial<Record<Language, Partial<Record<CompanionGender, string>>>>; guideDismissed?: boolean }
  profile: { sourceId?: string; target?: RoleTarget; savedTargets?: RoleTarget[]; targetInterviewId?: string; studies?: RoleStudy[]; experiences: Experience[] }
  sources: SourceDocument[]
  interviews: Interview[]
  actions: Action[]
  questionGroups?: QuestionGroup[]
}

export const emptyData = (): LocalData => ({
  settings: { reportLanguage: 'zh' },
  profile: { experiences: [] },
  sources: [],
  interviews: [],
  actions: [],
})

export function withStatus(interview: Interview, status: Status): Interview {
  const snapshot = status === 'reviewPending' && !interview.snapshot
    ? { createdAt: new Date().toISOString(), items: structuredClone(interview.prep) }
    : interview.snapshot
  return { ...interview, status, snapshot }
}

export const id = () => crypto.randomUUID()
