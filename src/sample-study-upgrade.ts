import type { ExtractedExperience, GeneratedPreparation } from './ai'
import { behavioralIds } from './behavioral-materials'
import { recipes } from './coaching-recipes'
import { sampleAiResponse } from './demo-ai'
import { previousSamplePassages, previousStoryQuotes, sampleTarget,
  v2SamplePassages, v2StoryQuotes, v3SamplePassages, v3StoryQuotes } from './demo-data'
import { id, type BehavioralAnswer, type Experience, type Interview, type LocalData, type RoleStudy, type SourceDocument } from './model'
import { newDraft } from './preparation-deck'
import { portraitVersion, resumeRevision, sameRole } from './profile-role'

const historicalQuotes = () => [previousSamplePassages, previousStoryQuotes, v2SamplePassages, v2StoryQuotes, v3SamplePassages, v3StoryQuotes]

/** Rebuild only previously generated sample stages. Historical text and personal annotations keep their original references. */
export function transferSamplePractice(oldData: LocalData, newData: LocalData, prior: Interview, current: Interview,
  resume: SourceDocument, oldSourceIds: Set<string>) {
  const profile = { ...newData.profile, studies: [...newData.profile.studies ?? []], experiences: [...newData.profile.experiences] }
  const oldStudies = oldData.profile.studies?.filter(study => study.sample && sameRole(study, prior)
    && (!study.portraitSourceId || oldSourceIds.has(study.portraitSourceId))) ?? []
  const latestByLanguage = new Map(oldStudies.map(study => [study.language, study]))
  // Prefer the study used with the active historical résumé.
  for (const study of oldStudies) if (study.portraitSourceId === oldData.profile.sourceId) latestByLanguage.set(study.language, study)

  const replacements = new Map<string, Experience>()
  const originalStories = new Map(oldData.profile.experiences.map(story => [story.id, story]))
  const { experiences: samples } = sampleAiResponse('profile/extract', { ...sampleTarget, format: 'star', text: resume.text }) as { experiences: ExtractedExperience[] }
  for (const study of latestByLanguage.values()) {
    const studyId = id()
    const { competencies } = sampleAiResponse('profile/portrait', { ...sampleTarget, resumeText: resume.text }, study.language) as Pick<RoleStudy, 'competencies'>
    const stories: Experience[] = []
    for (const storyId of study.storyIds) {
      const original = originalStories.get(storyId)
      if (!original?.sample || original.edited || !original.evidence || !oldSourceIds.has(original.evidence.sourceId)) continue
      const index = historicalQuotes().map(passages => passages.indexOf(original.evidence!.quote)).find(i => i >= 0)
      if (index === undefined || !samples[index]) continue
      const { quote, ...content } = samples[index]
      const start = resume.text.indexOf(quote)
      if (start < 0) continue
      const story: Experience = { ...content, sample:true, generatedLanguage:'zh', id:id(), roleStudyId:studyId,
        evidence:{ sourceId:resume.id, quote, start, end:start + quote.length } }
      stories.push(story)
      replacements.set(original.id, story)
    }
    const ids = study.behavioral.filter(answer => answer.sample && !answer.materials?.length && behavioralIds.some(key => key === answer.id)).map(a => a.id)
    const behavioral = ids.length && stories.length ? (sampleAiResponse('profile/behavioral',
      { ...sampleTarget, experiences:stories, questionIds:ids }, study.language) as {answers:BehavioralAnswer[]}).answers : []
    profile.studies.push({ ...sampleTarget, id:studyId, language:study.language, sample:true, portraitSourceId:resume.id,
      portraitSourceRevision:resumeRevision(resume.text), portraitVersion, competencies,
      storyIds:stories.map(story => story.id), behavioral:behavioral.map(answer => ({ ...answer, sample:true })) })
    profile.experiences.push(...stories)
  }

  const prep: Interview['prep'] = []
  const checklist: Interview['checklist'] = []
  for (const old of prior.prep) {
    if (!old.versions.length || !old.versions.every(v => v.sampleReference && v.origin !== 'edited')) continue
    const language = old.versions[0].language
    const recipe = recipes[old.section].find(row => row.id === old.recipeId) ?? recipes[old.section][0]
    const story = old.sourceIds.map(key => replacements.get(key)).find(Boolean)
    if (old.section === 'cases' && !story) continue
    const existingQuestions = prep.filter(row => row.section === old.section).map(row => row.question)
    try {
      const { items } = sampleAiResponse('prepare/' + old.section, { ...sampleTarget, format:'spoken-v4', recipe:recipe.id,
        experiences:story ? [story] : [], caseId:story?.id, resume:{ id:resume.id, text:resume.text }, existingQuestions }, language) as {items:GeneratedPreparation[]}
      const first = items[0]
      if (!first || existingQuestions.includes(first.question)) continue
      const draft = newDraft(first, old.section, recipe.id, language, undefined, true)
      prep.push(draft.item)
      checklist.push(...draft.tasks)
    } catch (e) {
      // Curricula and available question variants differ between the two cases.
      if (!(e instanceof Error && ['sample_exhausted', 'sample_mismatch'].includes(e.message))) throw e
    }
  }
  return { ...newData, profile, interviews:newData.interviews.map(row => row.id === current.id
    ? { ...row, prep, checklist, status:prior.review.length ? 'reviewPending' as const : prep.length ? 'preparing' as const : row.status } : row) }
}
