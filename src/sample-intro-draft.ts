import type { GeneratedPreparation } from './ai'
import { sampleAiResponse, sampleStoryIndex } from './demo-ai'
import type { Interview, LocalData } from './model'
import { newDraft, type DraftCard } from './preparation-deck'
import { sourceVersion } from './preparation-version'
import { previousIntroIndex, previousSampleIntros } from './previous-sample-intros'
import { isSampleResume, isSampleTarget, sampleInterviewId } from './sample-workspace'

export function refreshPendingSampleIntro(draft: DraftCard, interview: Interview, data: LocalData): DraftCard {
  const { item } = draft
  if (item.section !== 'intro' || interview.id !== sampleInterviewId || !isSampleTarget(interview)) return draft
  const source = sourceVersion(item)
  if (!source?.content || item.versions.some(row => row.origin === 'edited')) return draft
  const edition = previousIntroIndex(source)
  const old = previousSampleIntros[source.language][edition]
  const content = source.content
  if (!old || item.question !== old.question || content.script !== old.script || content.focus !== old.focus
    || content.outline.length || content.followUps.length || content.missing.length) return draft

  // Recreate the preview from its own cited material, even if another résumé is active.
  const resume = data.sources.find(row => item.sourceIds.includes(row.id) && isSampleResume(row))
  const experiences = data.profile.experiences.filter(row => item.sourceIds.includes(row.id))
  const availableIds = new Set(['jd', ...(resume ? [resume.id] : []), ...experiences.map(row => row.id)])
  if (item.sourceIds.some(id => !availableIds.has(id)) || experiences.some(row => sampleStoryIndex(row) < 0)) return draft
  let generated: GeneratedPreparation
  try {
    const response = sampleAiResponse('prepare/intro', {
      format: 'spoken-v4', recipe: 'long', role: interview.role, jd: interview.jd, company: interview.company,
      round: interview.round, interviewerRole: interview.interviewerRole, experiences,
      resume: resume && { id: resume.id, text: resume.text },
    }, source.language) as { items: GeneratedPreparation[] }
    generated = response.items[0]
  } catch (error) {
    if (error instanceof Error && error.message === 'sample_mismatch') return draft
    throw error
  }
  if (generated.script === source.text) return draft
  const fresh = newDraft(generated, 'intro', 'long', source.language, undefined, true)
  const counterpart = source.language === 'zh' ? 'en' : 'zh'
  const oldTaskTranslation = previousSampleIntros[counterpart][edition].task
  const tasks = draft.tasks.map(task => {
    if (task.generatedLanguage !== source.language || task.text !== old.task) return task
    const replacement = fresh.tasks[0]
    return { ...task, text: replacement.text, translations: task.translations?.[counterpart] === oldTaskTranslation
      ? { ...task.translations, [counterpart]: replacement.translations?.[counterpart] } : task.translations }
  })
  return { ...draft, tasks, item: { ...item, sourceIds: fresh.item.sourceIds, evidence: fresh.item.evidence,
    versions: [...item.versions, ...fresh.item.versions] } }
}
