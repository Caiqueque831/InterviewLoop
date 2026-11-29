import type { Experience, ExperienceContent, SourceDocument } from './model'
import { resumePointQuote, type ResumePoint } from './resume-points.mjs'

// Preserve links from preparation cards when a candidate regenerates an older excerpt.
export function mergeProfileStories(saved: Experience[], incoming: Experience[], sourceText?: string, source?: SourceDocument, points?: ResumePoint[], preserve?: ReadonlySet<string>) {
  const result = [...saved]
  const used = new Set<string>()
  const rewriteHistory = new Set(saved.flatMap(row => row.rewrittenFromId ? [row.rewrittenFromId] : []))
  for (const story of incoming) {
    const evidence = story.evidence
    if (!evidence) continue
    const candidates = saved.filter(item => !preserve?.has(item.id) && !item.edited && !item.rewrittenFromId && !rewriteHistory.has(item.id)
      && (!story.writerVersion || item.writerVersion === story.writerVersion) && Boolean(item.sourceDraft) === Boolean(story.sourceDraft) && item.kind === story.kind && item.roleStudyId === story.roleStudyId && item.evidence?.sourceId === evidence.sourceId && !used.has(item.id))
    const samePosition = candidates.find(item => evidence.start !== undefined && evidence.end !== undefined
      && item.evidence?.start === evidence.start && item.evidence?.end === evidence.end && item.evidence.quote === evidence.quote)
    const point = source && points ? sourcePointForStory(story,source,points) : undefined
    const samePoint = point && source && points ? candidates.filter(item => sourcePointForStory(item,source,points) === point) : []
    const incomingAtPoint = point && source && points ? incoming.filter(item=>sourcePointForStory(item,source,points) === point) : []
    const compatible = candidates.filter(item => evidence.start === undefined || item.evidence?.start === undefined)
    const sameSource = compatible.filter(item => item.evidence?.quote === evidence.quote)
    const contained = compatible.filter(item => !item.tagEvidence && evidence.quote !== item.evidence?.quote && item.evidence?.quote && evidence.quote.includes(item.evidence.quote))
    const matchingTitles = sameSource.filter(item => item.title === story.title)
    const first = sourceText?.indexOf(evidence.quote) ?? -1
    const ambiguous = Boolean(sourceText && first >= 0 && sourceText.indexOf(evidence.quote, first + 1) >= 0)
    const found = samePosition ?? (samePoint.length === 1 && incomingAtPoint.length === 1 ? samePoint[0] : undefined)
      ?? (matchingTitles.length === 1 && (!ambiguous || story.title.includes(' · ')) ? matchingTitles[0] : undefined)
      ?? (!ambiguous && sameSource.length === 1 && incoming.filter(row => row.evidence?.quote === evidence.quote).length === 1 ? sameSource[0] : undefined)
      ?? (contained.length === 1 && (!sourceText || sourceText.indexOf(contained[0].evidence!.quote) === sourceText.lastIndexOf(contained[0].evidence!.quote))
        ? contained[0] : undefined)
    if (found) {
      result[result.indexOf(found)] = { ...story, id: found.id }
      used.add(found.id)
    } else result.push(story)
  }
  return result
}

// A valid stored span resolves immediately, even if another employer used identical wording.
// After re-import/refolding, accept a passage only if it still identifies exactly one point.
export function sourcePointForStory(story: Pick<Experience,'evidence'>, source: SourceDocument, points: ResumePoint[]) {
  const proof = story.evidence
  if (!proof?.quote.trim() || proof.sourceId !== source.id) return
  if (proof.start !== undefined && proof.end !== undefined && source.text.slice(proof.start,proof.end) === proof.quote) {
    return points.find(point => proof.start! >= point.start && proof.end! <= point.end)
  }
  const matches = points.filter(point => resumePointQuote(point,proof.quote))
  if (matches.length !== 1) return
  // A second occurrence in non-experience text cannot be assigned to a job on wording alone.
  if (!resumePointQuote({text:source.text,start:0},proof.quote)) return
  return matches[0]
}

export function experienceTextValues(story: ExperienceContent) {
  return [story.title, story.detail, ...story.tags, ...(story.question ? [story.question] : []),
    ...(story.followUps ?? []).flatMap(probe => [probe.question, probe.answer]), ...(story.missing ?? [])]
}

export function translatedExperience(story: ExperienceContent, values: string[]): ExperienceContent {
  let cursor = 0
  const take = () => values[cursor++]
  return {
    title: take(), detail: take(), tags: story.tags.map(take),
    ...(story.question && {question: take()}),
    ...(story.followUps && {followUps: story.followUps.map(() => ({question: take(), answer: take()}))}),
    ...(story.missing && {missing: story.missing.map(take)}),
  }
}
