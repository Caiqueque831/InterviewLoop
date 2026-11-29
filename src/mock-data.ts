import { scoreDimensions, type Interview, type Language, type LocalData, type MockBankQuestion, type MockDraft, type MockMode, type ReviewItem } from './model'
import { scoreSessions } from './ability-data'
import { resumePoints } from './resume-points.mjs'
import { isReverseReviewQuestion, rubricVersion } from './review-data'
import { interviewName } from './sample-identity'
import { sampleRoleIdForTarget } from './sample-roles'
import { translate } from './locale'

export const questionCount = (mode: MockMode) => mode === 'quick' ? 5 : 10
// Drafts already in progress keep the length offered when they were started.
export const draftQuestionCount = (draft: MockDraft) => draft.plan?.count ?? (draft.mode === 'quick' ? 2 : 5)

export const questionKey = (value: string) => value.normalize('NFKC').toLowerCase().replace(/[^\p{L}\p{N}]/gu, '')

export function interviewForPractice(data: LocalData, role: string, jd: string, selectedId: string) {
  const roles = data.interviews.filter(item => !item.simulation && item.role.trim().toLowerCase() === role.trim().toLowerCase())
  const explicit = roles.find(item => item.id === selectedId)
  if (explicit) return explicit
  const matches = jd.trim() ? roles.filter(item => item.jd?.trim() === jd.trim()) : roles
  // Two employers can advertise the same job title. Let the candidate choose the relevant bank.
  return matches.length === 1 ? matches[0] : undefined
}

export function bankQuestions(interview?: Interview): Omit<MockBankQuestion, 'turn'>[] {
  const result: Omit<MockBankQuestion, 'turn'>[] = []
  const seen = new Set<string>()
  for (const item of interview?.prep ?? []) {
    if (item.section === 'questions') continue // These are questions the candidate asks the interviewer.
    const version = item.versions.findLast(v => v.origin !== 'translated')
    const text = (version?.content?.question || item.question).trim()
    const key = questionKey(text)
    if (!key || seen.has(key) || text.length > 3000 || isReverseReviewQuestion({question:text})) continue
    seen.add(key)
    const language = version?.language ?? (/\p{Script=Han}/u.test(text) ? 'zh' : 'en')
    const translations: Partial<Record<Language, string>> = {}
    if (version) for (const v of item.versions) {
      if (v.origin === 'translated' && v.sourceVersionId === version.id && v.content?.question) {
        translations[v.language] = v.content.question
      }
    }
    result.push({ text, prepItemId: item.id, language, translations })
  }
  return result
}

export function preparedQuestionStems(interview:Interview | undefined, language:Language) {
  return bankQuestions(interview).slice(-35).map(row => row.translations[language] ?? row.text)
}

// Distribute the evidence budget across employers so a long first placement does not
// displace later ones. Keep original actions and their employers together.
export function resumeEvidenceForSource(source?: {text:string}): string[] {
  if (!source) return []
  const groups = new Map<string, string[]>()
  for (const point of resumePoints(source.text)) {
    const entries = groups.get(point.organization) ?? []
    entries.push([point.organization, point.text].filter(Boolean).join(' · ').slice(0, 700))
    groups.set(point.organization, entries)
  }
  const facts: string[] = []
  for (let index = 0; facts.length < 16; index++) {
    const next = [...groups.values()].flatMap(points => points[index] ? [points[index]] : [])
    if (!next.length) break
    facts.push(...next.slice(0, 16 - facts.length))
  }
  // A student CV can contain only coursework or tersely named projects.
  if (!facts.length) {
    const background = /本科|硕士|博士|课程|项目|实习|技能|研究方向|专业[：:]|\b(?:bachelor|master|phd|coursework|internship|project|skills|degree|major)\b/iu
    return source.text.split(/[\r\n]+/u).map(line=>line.trim()).filter(line =>
      line.length >= 8 && background.test(line) && !/\S+@\S+|https?:|电话[：:]|手机[：:]|mobile:|phone:/iu.test(line)
    ).slice(0, 12).map(line=>line.slice(0, 700))
  }
  return facts
}

export function mockResumeEvidence(data: LocalData, draft: MockDraft): string[] {
  return resumeEvidenceForSource(data.sources.find(row => row.id === draft.plan?.resumeSourceId))
}

export function newMockPlan(mode: MockMode, interview?: Interview, resumeSourceId?: string): NonNullable<MockDraft['plan']> {
  const bank = mode === 'full' ? bankQuestions(interview) : []
  const slots = [1, 3, 5, 7, 8]
  // Sample without replacement. Keep the opening and closing turns adaptive.
  const sample = slots.slice(0, bank.length).map((turn, i) => {
    const j = i + Math.floor(Math.random() * (bank.length - i))
    ;[bank[i], bank[j]] = [bank[j], bank[i]]
    return { ...bank[i], turn }
  })
  return { count: questionCount(mode), bank: sample, resumeSourceId, interview: interview && {
    id: interview.id, company: interview.company, round: interview.round, interviewerRole: interview.interviewerRole,
  } }
}
export type MockScore = {
  scores: NonNullable<ReviewItem['scores']>; evidence: string[]; weaknesses: string[]; suggestions: string[]
  missing: string[]; optimized: string; tags: string[]; intent?: string; strength?: string
}

export function scoredAnswer(question: string, answer: string, result: MockScore, language: Language): ReviewItem {
  return { id: crypto.randomUUID(), question, questionLanguage: language, answer, confirmed: true, scores: result.scores, rubricVersion, evidence: result.evidence,
    tags: result.tags, feedback: { language, intent: result.intent, strength: result.strength, weaknesses: result.weaknesses, suggestions: result.suggestions, missing: result.missing },
    versions: [{ id: crypto.randomUUID(), language, origin: 'generated', text: result.optimized, updatedAt: new Date().toISOString() }] }
}

export function completedMock(draft: Pick<MockDraft, 'id' | 'role' | 'jd' | 'mode' | 'language' | 'answers' | 'plan'>, date = new Date()): Interview {
  const day = [date.getFullYear(), String(date.getMonth() + 1).padStart(2, '0'), String(date.getDate()).padStart(2, '0')].join('-')
  const zh = draft.language === 'zh'
  return { id: draft.id, role: draft.role, jd: draft.jd, company: zh ? '模拟面试' : 'Mock interview',
    round: draft.mode === 'quick' ? (zh ? '极速小测' : 'Quick drill') : (zh ? '完整面试' : 'Full interview'),
    date: day, status: 'reviewed', sourceIds: draft.plan?.resumeSourceId ? [draft.plan.resumeSourceId] : [], prep: [], checklist: [], review: draft.answers,
    simulation: { mode: draft.mode, language: draft.language, completedAt: date.toISOString() } }
}

export function finishMock(data: LocalData, expectedId: string, date = new Date()): LocalData {
  const draft = data.mockDraft
  if (!draft || draft.id !== expectedId || !draft.answers.length) return data
  return { ...data, mockDraft: undefined, interviews: [...data.interviews, completedMock(draft, date)] }
}

export function mockComparison(data: LocalData, interview: Interview) {
  const sims = data.interviews.filter(item => item.simulation).sort((a,b) => a.simulation!.completedAt.localeCompare(b.simulation!.completedAt))
  const index = sims.findIndex(item => item.id === interview.id)
  const current = scoreSessions([interview], 'ai')[0]
  const previous = scoreSessions(sims.slice(0, index).filter(item => item.simulation?.mode === interview.simulation?.mode
    && item.role.trim().toLowerCase() === interview.role.trim().toLowerCase()), 'ai')[0]
  return scoreDimensions.map(key => {
    const value = current?.dimensions[key].mean ?? null
    const prior = previous?.dimensions[key].mean ?? null
    return { key, value, delta: value !== null && prior !== null ? value - prior : null }
  })
}

export function reviseMock(data: LocalData, expected: MockDraft, patch: Partial<MockDraft>) {
  const current = data.mockDraft
  if (!current || current.id !== expected.id || current.answers.length !== expected.answers.length || current.question !== expected.question)
    throw new Error('stale_session')
  return { ...data, mockDraft: { ...current, ...patch } }
}

export function mockLanguage(interview: Interview): Language {
  return interview.simulation?.language ?? (['极速小测', '完整面试'].includes(interview.round) ? 'zh'
    : ['Quick drill', 'Full interview'].includes(interview.round) ? 'en' : interview.review[0]?.feedback?.language ?? 'zh')
}

export function localizeMockLabels(interview: Interview, language: Language): Interview {
  if (!interview.simulation) return interview
  const zh = language === 'zh'
  const roleId = interview.simulation.preset && sampleRoleIdForTarget(interview)
  const company = roleId ? interviewName({id:roleId,company:interview.company}, 'company', message => translate(language,message))
    : zh ? '模拟面试' : 'Mock interview'
  return { ...interview, company,
    round: interview.simulation.mode === 'quick' ? (zh ? '极速小测' : 'Quick drill') : (zh ? '完整面试' : 'Full interview'),
    simulation: { ...interview.simulation, language: mockLanguage(interview) } }
}
