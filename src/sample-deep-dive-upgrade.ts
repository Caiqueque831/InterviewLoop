import type { ExtractedExperience } from './ai'
import { caseBehaviorOptions, sampleAiResponse } from './demo-ai'
import { sampleDocumentText, sampleResumeText, sampleTarget } from './demo-data'
import { behavioralScript } from './example-behavioral-answers'
import { marketingV4Behavioral, marketingV4Cases, marketingV4Stories, marketingV4Tasks, marketingV4Portrait } from './legacy-samples/marketing-v4'
import { id, type BehavioralAnswer, type Experience, type Language, type LocalData, type PrepItem, type RoleCompetency } from './model'
import { sourceVersion } from './preparation-version'
import { resumeRevision, sameRole, sampleInterviewId } from './profile-role'
import { samplePreparationOptions, type SamplePreparation } from './sample-preparation'
import { samplePreparationOptionsEn } from './sample-preparation-en'

function updateBehavioral(answer: BehavioralAnswer, language: Language, storyIndices: Map<string, number>): BehavioralAnswer {
  if (!answer.sample) return answer
  function updateScript<T extends { experienceId: string; script: string }>(entry: T): T {
    const index = storyIndices.get(entry.experienceId)
    if (index === undefined || resumeRevision(entry.script) !== marketingV4Behavioral[language][answer.id]?.[index]) return entry
    const script = behavioralScript(answer.id, index, language)
    return script ? { ...entry, script } : entry
  }
  return { ...updateScript(answer), alternatives:answer.alternatives?.map(updateScript) }
}

function currentCaseOptions(key: string, index: number, language: Language): SamplePreparation[] {
  if (key !== 'star') return caseBehaviorOptions(key, index, language)
  const options = language === 'zh' ? samplePreparationOptions : samplePreparationOptionsEn
  return options('cases', 'star', index)
}

function updateCase(item: PrepItem, storyIndices: Map<string, number>) {
  if (item.section !== 'cases') return
  const version = sourceVersion(item)
  if (!version?.sampleReference || version.origin !== 'generated' || !version.content || version.content.question !== item.question) return
  const index = item.sourceIds.map(key => storyIndices.get(key)).find(value => value !== undefined)
  if (index === undefined) return
  const signature = resumeRevision(JSON.stringify([item.question, version.text]))!
  for (const [key, projects] of Object.entries(marketingV4Cases[version.language])) {
    const variant = projects[index].indexOf(signature)
    if (variant < 0) continue
    const other = version.language === 'zh' ? 'en' : 'zh'
    const card = currentCaseOptions(key, index, version.language)[variant]
    if (!card) return
    const counterpart = currentCaseOptions(key, index, other)[variant]
    const content = { ...version.content, question:card.question, script:card.script, focus:card.focus, followUps:card.followUps ?? [] }
    const updated = { ...version, id:id(), updatedAt:new Date().toISOString(), text:card.script, content }
    return {
      item:{ ...item, question:card.question, versions:[...item.versions, updated] },
      tasks:version.language === 'zh' ? { zh:card.task, en:counterpart?.task } : { en:card.task, zh:counterpart?.task }, storyIndex:index,
    }
  }
}

/** Refresh shipped marketing manuscripts in place so evidence, bookmarks, hand edits, and review snapshots keep their IDs. */
export function upgradeMarketingDeepDives(data: LocalData): LocalData {
  const sourceIds = new Set(data.sources.filter(source => sampleDocumentText(source.text) === sampleResumeText).map(source => source.id))
  if (!sourceIds.size) return data
  const { experiences: samples } = sampleAiResponse('profile/extract', { ...sampleTarget, text:sampleResumeText, format:'star' }) as { experiences: ExtractedExperience[] }
  const storyIndices = new Map<string, number>()
  const experiences = data.profile.experiences.map((story): Experience => {
    if (!story.sample || story.edited || !story.evidence || !sourceIds.has(story.evidence.sourceId)) return story
    const index = samples.findIndex(row => row.quote === story.evidence!.quote && row.title === story.title)
    if (index < 0 || resumeRevision(story.detail) !== marketingV4Stories[index]) return story
    storyIndices.set(story.id, index)
    const { quote, ...manuscript } = samples[index]
    return { ...story, ...manuscript }
  })
  const studies = data.profile.studies?.map(study => {
    if (!study.sample || !sameRole(study, sampleTarget) || study.portraitSourceId && !sourceIds.has(study.portraitSourceId)) return study
    const { competencies } = sampleAiResponse('profile/portrait', { ...sampleTarget, resumeText:sampleResumeText }, study.language) as { competencies:RoleCompetency[] }
    return { ...study, behavioral:study.behavioral.map(answer => updateBehavioral(answer, study.language, storyIndices)),
      competencies:study.competencies.map(row => {
        const index = marketingV4Portrait.indexOf(resumeRevision(row.resumeQuote) ?? '')
        const replacement = competencies[index]
        return replacement && row.quote === replacement.quote && row.resumeQuote !== replacement.resumeQuote ? replacement : row
      }) }
  })
  const interviews = data.interviews.map(room => {
    if (room.id !== sampleInterviewId || !sameRole(room, sampleTarget)) return room
    const updatedTasks = new Map<string, { index:number; tasks:Partial<Record<Language,string>> }>()
    const prep = room.prep.map(item => {
      const replacement = updateCase(item, storyIndices)
      if (!replacement) return item
      updatedTasks.set(item.id, { index:replacement.storyIndex, tasks:replacement.tasks })
      return replacement.item
    })
    return { ...room, prep, checklist:room.checklist.map(task => {
      const replacement = task.prepItemId && updatedTasks.get(task.prepItemId)
      if (!task.generatedLanguage || !replacement || resumeRevision(task.text) !== marketingV4Tasks[task.generatedLanguage][replacement.index]) return task
      const text = replacement.tasks[task.generatedLanguage]
      const other = task.generatedLanguage === 'zh' ? 'en' : 'zh'
      const translation = replacement.tasks[other]
      return text ? { ...task, text, translations:translation ? { [other]:translation } : undefined } : task
    }) }
  })
  return { ...data, profile:{ ...data.profile, experiences, studies }, interviews }
}
