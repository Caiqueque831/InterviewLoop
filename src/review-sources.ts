import type { Interview, LocalData, ReviewItem } from './model'
import { catalogResume, retiredSampleResume, savedResumeSources } from './resume-catalog'
import { sameRole, storiesForRole } from './profile-role'

// A review belongs to the material used for that interview, including after the profile switches.
export function personalReviewSources(data:LocalData, interview:Interview, item:ReviewItem) {
  const resumes = savedResumeSources(data, false)
  const personal = resumes.filter(row => !catalogResume(row.text) && !retiredSampleResume(row))
  const cards = interview.snapshot?.items ?? interview.prep
  const matched = cards.find(card => card.id === item.matchedPrepItemId)
  const studies = (data.profile.studies ?? []).filter(study => !study.sample && sameRole(study, interview))
  const sourceIds = (keys:string[]) => new Set(keys.flatMap(key => {
    const story = data.profile.experiences.find(row => row.id === key)
    const id = story?.evidence?.sourceId ?? key
    return resumes.some(source => source.id === id) ? [id] : []
  }))
  const cardKeys = (card:typeof cards[number]) => [...card.sourceIds, ...(card.evidence ?? []).map(ref => ref.sourceId)]
  const groups = [
    matched ? cardKeys(matched) : [],
    [...cards.flatMap(cardKeys), ...interview.sourceIds],
    studies.flatMap(study => study.portraitSourceId ? [study.portraitSourceId] : []),
  ]
  const binding = groups.map(sourceIds).find(ids => ids.size)
  const resume = binding ? personal.find(source => binding.size === 1 && binding.has(source.id))
    : personal.length === 1 && personal[0].id === data.profile.sourceId ? personal[0] : undefined
  if (!resume && (binding || resumes.length)) return {resume:undefined, experiences:[]}
  const contextualData = {...data, profile:{...data.profile, sourceId:resume?.id}}
  const stories = storiesForRole(contextualData, interview).filter(row => ['project','internship','achievement'].includes(row.kind))
  const experiences = stories.flatMap(row => {
    const ref = row.evidence
    if (ref) return resume && ref.sourceId === resume.id && ref.quote.trim() && resume.text.includes(ref.quote) ? [ref.quote] : []
    const attached = cards.some(card => card.sourceIds.includes(row.id)) || studies.some(study => study.portraitSourceId === resume?.id && study.storyIds.includes(row.id))
    return !row.generatedLanguage && !row.roleStudyId && (personal.length <= 1 || attached) ? [row.detail] : []
  }).filter(text => text.trim()).slice(0, 3).map(text => text.slice(0, 2000))
  return {resume, experiences}
}
