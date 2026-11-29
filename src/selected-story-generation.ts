import type { ExtractedExperience } from './ai'
import { resumePointQuote, type ResumePoint } from './resume-points.mjs'

export { answerSkillVersion as projectWriterVersion } from './answer-skill-version.mjs'

// Show the model's ranked recommendations in order, each anchored to a different selected bullet.
export function verifiedRecommendations(entries: ExtractedExperience[], points: ResumePoint[]) {
  const stories: ExtractedExperience[] = []
  const used = new Set<number>()
  for (const entry of entries) {
    const matches = points.flatMap(point => {
      const { sourceStart: start, sourceEnd: end } = entry
      if (start !== undefined || end !== undefined) {
        if (start === undefined || end === undefined || start < point.start || end > point.end || end <= start) return []
        const original = point.text.slice(start - point.start, end - point.start)
        const span = resumePointQuote({ text:original, start }, entry.quote)
        return span?.start === start && span.end === end ? [{ point, span }] : []
      }
      const span = resumePointQuote(point, entry.quote)
      return span ? [{ point, span }] : []
    })
    if (matches.length !== 1) continue
    const { point, span } = matches[0]
    if (used.has(point.start)) continue
    stories.push({ ...entry, quote:span.quote, sourceStart:span.start, sourceEnd:span.end })
    used.add(point.start)
    if (stories.length === 3) break
  }
  return stories
}
