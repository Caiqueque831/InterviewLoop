import type { AnswerVersion, Language, ReviewItem } from './model'

export function preferredReviewVersion(item: ReviewItem) {
  return item.versions.find(version => version.origin !== 'translated' && version.id === item.preferredVersionId)
    ?? item.versions.findLast(version => version.origin !== 'translated')
}

export function localizedReviewVersion(item: ReviewItem, source: AnswerVersion | undefined, language: Language) {
  if (!source || source.language === language) return source
  return item.versions.findLast(version =>
    version.origin === 'translated' && version.language === language && version.sourceVersionId === source.id)
}
