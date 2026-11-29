import type { Experience, SourceDocument } from './model'
import { sourcePointForStory } from './profile-stories'
import type { ResumePoint } from './resume-points.mjs'

export function indexStoryPoints(stories: Experience[], source: SourceDocument | undefined, points: ResumePoint[]) {
  const index = new Map<string, ResumePoint>()
  if (!source) return index
  for (const story of stories) {
    const point = sourcePointForStory(story, source, points)
    if (point) index.set(story.id, point)
  }
  return index
}

export function orderedStories(stories: Experience[], index: Map<string, ResumePoint>) {
  const position = (story: Experience) => index.get(story.id)?.start ?? Infinity
  return [...stories].sort((left, right) => position(left) - position(right))
}

export function isUsableStory(story: Experience, index: Map<string, ResumePoint>) {
  if (story.edited || story.sample || story.kind === 'education' || story.kind === 'skill') return true
  return !(story.sourceDraft || story.generatedLanguage) || index.has(story.id)
}
