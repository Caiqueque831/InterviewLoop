import { generalCompetency } from './competencies.mjs'
import type { GeneratedPreparation } from './ai'
import { id, type ChecklistTask, type Experience, type Interview, type Language, type LocalData, type PrepItem, type Section } from './model'
import { samplePrepCounterpart } from './demo-ai'
import { displayVersion, sourceVersion } from './preparation-version'

export interface DraftCard {
  item: PrepItem
  replacesId?: string
  tasks: ChecklistTask[]
  story?: Experience
}

const cleanQuestion = (text: string) => text.normalize('NFKC').trim().replace(/[?？。.!！]+$/u, '').replace(/\s+/gu, ' ').toLowerCase()

export function inSubtype(item: PrepItem, subtype: string, stories: Experience[]) {
  if (subtype === 'all') return true
  if (item.recipeId?.startsWith('skill:') && subtype.startsWith('skill:')) {
    const skill = generalCompetency(subtype.slice('skill:'.length))
    return Boolean(skill && skill === generalCompetency(item.recipeId.slice('skill:'.length)))
  }
  if (item.recipeId && item.recipeId !== 'star') return item.recipeId === subtype
  if (item.section === 'jd') return subtype === 'role'
  if (item.section === 'cases' && subtype.startsWith('skill:')) {
    return stories.some(story => item.sourceIds.includes(story.id) && story.tags.some(tag => generalCompetency(tag) === generalCompetency(subtype.slice('skill:'.length))))
  }
  return false
}

export function rehearsalTask(item: PrepItem, language: Language): ChecklistTask {
  const version = displayVersion(item, language)
  const followUp = version?.content?.followUps[0]?.question
  const question = followUp || version?.content?.question || item.question
  const prefix = language === 'zh'
    ? (followUp ? '脱稿练习追问：' : '脱稿回答：')
    : (followUp ? 'Rehearse the follow-up aloud: ' : 'Answer aloud without notes: ')
  return { id: id(), prepItemId: item.id, text: prefix + question, priority: 'medium', done: false, generatedLanguage: language }
}

export function newDraft(generated: GeneratedPreparation, section: Section, recipeId: string, language: Language, story?: Experience, sample = false): DraftCard {
  const { sourceIds, evidence, checklist, ...content } = generated
  const item: PrepItem = {
    id: id(), section, recipeId, question: content.question, sourceIds, evidence, favorite: false,
    versions: [{ id: id(), language, origin: 'generated', ...(sample && { sampleReference: true }), content, text: content.script, updatedAt: new Date().toISOString() }],
  }
  const tasks = section === 'questions' ? [] : checklist.length ? checklist.map(task => ({
    ...task, id: id(), prepItemId: item.id, done: false, generatedLanguage: language,
  })) : [rehearsalTask(item, language)]
  const otherLanguage = language === 'zh' ? 'en' : 'zh'
  const counterpart = samplePrepCounterpart(item, item.versions[0], otherLanguage)
  if (counterpart && tasks.length) {
    const otherTask = counterpart.task ?? rehearsalTask(item, otherLanguage).text
    return {item, story, tasks:tasks.map(task => ({...task, translations:{[otherLanguage]:otherTask}}))}
  }
  return { item, tasks, story }
}

export function matchingCard(interview: Interview, item: PrepItem, replacesId?: string) {
  const previous = replacesId && interview.prep.find(row => row.id === replacesId && row.section === item.section)
  if (previous) return previous
  return interview.prep.find(row => row.id === item.id || row.section === item.section
    && (item.section === 'motivation' || !row.recipeId || row.recipeId === item.recipeId) && cleanQuestion(row.question) === cleanQuestion(item.question))
}

export function addDraftToBank(data: LocalData, interviewId: string, draft: DraftCard): LocalData {
  const interview = data.interviews.find(row => row.id === interviewId)
  if (!interview) throw new Error('missing_interview')
  const { item, story } = draft
  const match = matchingCard(interview, item, draft.replacesId)
  if (match?.id === item.id) return data
  const experiences = [...data.profile.experiences]
  let storyId = story?.id
  if (story?.evidence) {
    if (!data.sources.some(source => source.id === story.evidence!.sourceId)) throw new Error('missing_source')
    const found = experiences.find(row => row.id === story.id || row.kind === story.kind
      && row.roleStudyId === story.roleStudyId && row.evidence?.sourceId === story.evidence?.sourceId && row.evidence?.quote === story.evidence?.quote)
    if (found) storyId = found.id
    else experiences.push(story)
  }
  const resolved = (key: string) => key === story?.id && storyId ? storyId : key
  const reviewIds = new Set(data.interviews.flatMap(row => row.review.map(q => q.id)))
  const valid = new Set(['jd', ...experiences.map(row => row.id), ...data.sources.map(row => row.id), ...reviewIds])
  const previousVersion = match && sourceVersion(match)
  const nextVersion = sourceVersion(item)
  const sameVersion = previousVersion && nextVersion && previousVersion.language === nextVersion.language
    && Boolean(previousVersion.sampleReference) === Boolean(nextVersion.sampleReference)
    && previousVersion.text === nextVersion.text && JSON.stringify(previousVersion.content) === JSON.stringify(nextVersion.content)
  const anchored: PrepItem = { ...item, id: match?.id ?? item.id, favorite: match?.favorite ?? false,
    versions: sameVersion ? match!.versions : [...(match?.versions ?? []), ...item.versions],
    sourceIds: [...new Set(item.sourceIds.map(resolved))].filter(key => valid.has(key)),
    evidence: item.evidence?.map(row => ({ ...row, sourceId: resolved(row.sourceId) })).filter(row => valid.has(row.sourceId)) }
  const previous = interview.checklist.filter(row => row.prepItemId === anchored.id)
  const tasks = draft.tasks.filter((task, index, rows) => rows.findIndex(row => row.text === task.text) === index).map(task => {
    const same = previous.find(row => row.text === task.text)
    return same ?? { ...task, prepItemId: anchored.id }
  })
  const retainedTasks = previous.filter(task => (!task.generatedLanguage || task.done) && !tasks.some(row => row.id === task.id))
  const updated: Interview = { ...interview, status: interview.status === 'pending' ? 'preparing' : interview.status,
    prep: match ? interview.prep.map(q => q.id === match.id ? anchored : q) : [...interview.prep, anchored],
    sourceIds: [...new Set([...interview.sourceIds, ...anchored.sourceIds.filter(key => reviewIds.has(key))])],
    checklist: [...interview.checklist.filter(task => task.prepItemId !== anchored.id), ...retainedTasks, ...tasks] }
  return { ...data, profile: { ...data.profile, experiences }, interviews: data.interviews.map(row => row.id === interviewId ? updated : row) }
}
