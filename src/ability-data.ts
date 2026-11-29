import { calendarDateKey, scoreDimensions, type Interview, type ReviewItem, type ScoreDimension } from './model'
import { isReverseReviewQuestion, rubricVersion } from './review-data'
import { isBundledSampleInterviewId } from './profile-role'

export const selfRubricVersion = 'self-text-v1'
export type AssessmentSource = 'self' | 'ai'
type ScoreEntry = { item: ReviewItem; score: number }
type DimensionSummary = { mean: number | null; entries: ScoreEntry[] }

export interface ScoreSession {
  interview: Interview
  source: AssessmentSource
  standard: string
  questionCount: number
  dimensions: Record<ScoreDimension, DimensionSummary>
}

export function scoreSessions(interviews: Interview[], source: AssessmentSource, includeExamples = false): ScoreSession[] {
  const standard = source === 'self' ? selfRubricVersion : rubricVersion
  const sessions: ScoreSession[] = []
  for (const interview of interviews) {
    const dimensions = Object.fromEntries<DimensionSummary>(
      scoreDimensions.map(key => [key, { mean: null, entries: [] }]),
    ) as ScoreSession['dimensions']
    let questionCount = 0
    for (const item of interview.review) {
      if (!includeExamples && (item.sampleAssessment || item.sampleTranscript)) continue
      if (item.archivedSampleReview || !item.confirmed || !item.answer.trim() || isReverseReviewQuestion(item)) continue
      const assessment = source === 'self' ? item.selfAssessment : item
      if (assessment?.rubricVersion !== standard || !assessment.scores) continue
      let hasScore = false
      for (const key of scoreDimensions) {
        const score = assessment.scores[key]
        if (typeof score !== 'number' || !Number.isInteger(score) || score < 1 || score > 5) continue
        dimensions[key].entries.push({ item, score })
        hasScore = true
      }
      if (hasScore) questionCount++
    }
    if (!questionCount) continue
    for (const summary of Object.values(dimensions)) {
      if (summary.entries.length) {
        summary.entries.sort((a, b) => a.score - b.score)
        summary.mean = summary.entries.reduce((sum, row) => sum + row.score, 0) / summary.entries.length
      }
    }
    sessions.push({ interview, source, standard, questionCount, dimensions })
  }
  return sessions.reverse().sort((a, b) => calendarDateKey(b.interview.date).localeCompare(calendarDateKey(a.interview.date)))
}

export function previousSession(sessions: ScoreSession[], current: ScoreSession) {
  const currentDate = calendarDateKey(current.interview.date)
  return sessions.find(candidate => {
    // Each bundled interview belongs to a different example candidate.
    if (isBundledSampleInterviewId(current.interview.id) && isBundledSampleInterviewId(candidate.interview.id)) return false
    const candidateDate = calendarDateKey(candidate.interview.date)
    if (candidate.source !== current.source || candidate.standard !== current.standard || !candidateDate) return false
    const now = current.interview.simulation
    const prior = candidate.interview.simulation
    if (now && prior) return prior.mode === now.mode && candidate.interview.role.trim().toLowerCase() === current.interview.role.trim().toLowerCase()
      && prior.completedAt < now.completedAt
    return !now && !prior && candidateDate < currentDate
  })
}
