import { calendarDateKey, scoreDimensions, type Action, type Interview, type LocalData, type ReviewItem } from './model'
import { isReverseReviewQuestion, rubricVersion } from './review-data'
import { isBundledSampleInterviewId } from './profile-role'

export const lowScoreLimit = 3
export const practicePageSize = 20

export interface PracticeRow {
  key: string
  interview?: Interview
  item?: ReviewItem
  tasks: Action[]
  mean: number | null
  done: boolean
  tags: string[]
}

function answerMean(item: ReviewItem) {
  if (!item.confirmed || !item.answer.trim() || (item.rubricVersion && item.rubricVersion !== rubricVersion)) return null
  const values = scoreDimensions.map(key => item.scores?.[key])
    .filter((n): n is number => typeof n === 'number' && Number.isInteger(n) && n >= 1 && n <= 5)
  return values.length ? values.reduce((sum, n) => sum + n, 0) / values.length : null
}

/** Only confirmed candidate answers with a substantive assessment are eligible for reuse. */
export function strongAnswers(data: LocalData) {
  return data.interviews.flatMap(interview => interview.review.flatMap(item => {
    if (item.archivedSampleReview || isReverseReviewQuestion(item)) return []
    const mean = answerMean(item)
    const rated = scoreDimensions.filter(key => {
      const score = item.scores?.[key]
      return Number.isInteger(score) && Number(score) >= 1 && Number(score) <= 5
    })
    return mean !== null && mean >= 4 && rated.length >= 3 ? [{ interview, item, mean }] : []
  })).sort((a,b) => b.mean - a.mean ||
    calendarDateKey(b.interview.date).localeCompare(calendarDateKey(a.interview.date))).slice(0, 3)
}

export function growthScope(data: LocalData, example: boolean): LocalData {
  const exampleIds = new Set<string>()
  const interviews = data.interviews.flatMap(interview => {
    const review = interview.review.filter(item => {
      const sample = Boolean(item.sampleTranscript || item.sampleAssessment)
      if (sample) exampleIds.add(item.id)
      return sample === example
    })
    if (review.length) return [{ ...interview, review }]
    return !interview.review.length && isBundledSampleInterviewId(interview.id) === example ? [interview] : []
  })
  return { ...data, interviews, actions: data.actions.filter(action => exampleIds.has(action.reviewItemId) === example) }
}

export function growthPractice(data: LocalData): PracticeRow[] {
  const byQuestion = new Map<string, Action[]>()
  for (const task of data.actions) {
    const tasks = byQuestion.get(task.reviewItemId) ?? []
    tasks.push(task)
    byQuestion.set(task.reviewItemId, tasks)
  }
  const rows: PracticeRow[] = []
  for (const interview of data.interviews) {
    for (const item of interview.review) {
      if (isReverseReviewQuestion(item)) {
        byQuestion.delete(item.id)
        continue
      }
      const tasks = byQuestion.get(item.id) ?? []
      const mean = item.archivedSampleReview ? null : answerMean(item)
      const savedArchivePractice = item.archivedSampleReview && item.practiceDone !== undefined
      if (!tasks.length && !savedArchivePractice && (mean === null || mean > lowScoreLimit)) continue
      const tags = Array.from(new Set([...(item.tags ?? []), ...tasks.map(task => task.tag)].filter(Boolean)))
      rows.push({ key: item.id, interview, item, mean, tasks, tags: tags.length ? tags : ['untagged'],
        done: tasks.length ? tasks.every(task => task.done) : Boolean(item.practiceDone) })
      byQuestion.delete(item.id)
    }
  }
  // Older backups can contain exercises whose source record is no longer present.
  for (const [key, tasks] of byQuestion) {
    const tags = [...new Set(tasks.map(task => task.tag || 'untagged'))]
    rows.push({ key, mean: null, tasks, done: tasks.every(task => task.done), tags })
  }
  return rows.sort((a, b) => (a.mean ?? 6) - (b.mean ?? 6) ||
    calendarDateKey(b.interview?.date ?? '').localeCompare(calendarDateKey(a.interview?.date ?? '')))
}

export function setPracticeDone(data: LocalData, questionId: string, done: boolean): LocalData {
  return { ...data,
    actions: data.actions.map(task => task.reviewItemId === questionId ? { ...task, done } : task),
    interviews: data.interviews.map(interview => interview.review.some(item => item.id === questionId)
      ? { ...interview, review: interview.review.map(item => item.id === questionId ? { ...item, practiceDone: done } : item) }
      : interview),
  }
}
