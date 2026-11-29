import type { BehavioralAnswer, BehavioralMaterial, Experience, Language, RoleStudy, SourceDocument } from './model'

const questions = [
  ['goal', '讲一次你设定挑战性目标并推动它实现的经历。', 'Describe a challenging goal you set and how you worked toward it.'],
  ['leadership', '讲一次你主动承担责任、带动他人完成任务的经历。', 'How did you take the lead and help other people complete a task?'],
  ['analysis', '你怎样收集信息、分析复杂问题并找到解决方向？', 'How did you use information to understand a complex problem and find a solution?'],
  ['influence', '举例说明你如何用事实影响他人的判断。', 'How did you use evidence to influence a decision?'],
  ['teamwork', '讲一次你和不同背景的人合作、共同克服困难的经历。', 'How did you work with people with different perspectives to overcome a difficulty?'],
  ['innovation', '你提出过什么新做法，又怎样检验它？', 'Describe an original idea you put into practice. How did you test it?'],
  ['priorities', '资源有限时，你怎样决定先解决哪个问题？', 'How did you decide what mattered most when resources were limited?'],
  ['learning', '你怎样把学到的新技能应用到实际工作中？', 'How did you learn a new skill and apply it at work?'],
] as const

export const behavioralIds = questions.map(row => row[0])

export function behavioralQuestions(saved: BehavioralAnswer[], language: Language): BehavioralAnswer[] {
  const byId = new Map(saved.map(answer => [answer.id, answer]))
  return [...questions.map(([id, zh, en]) => byId.get(id) ?? {
    id, question: language === 'zh' ? zh : en, experienceId: '', script: '',
  }), ...saved.filter(answer => !questions.some(([id]) => id === answer.id))]
}

export function materialsForAnswer(answer: BehavioralAnswer, stories: Experience[], language: Language): BehavioralMaterial[] {
  const materials = new Map<string, BehavioralMaterial>()
  for (const recommendation of [answer, ...answer.alternatives ?? []]) {
    const story = stories.find(row => row.id === recommendation.experienceId)
    if (!story || !recommendation.script) continue
    const id = 'story-' + story.id
    materials.set(id, { id, experienceId: story.id, title: story.translations?.[language]?.title ?? story.title, script: recommendation.script })
  }
  for (const entry of answer.materials ?? []) materials.set(entry.id, entry)
  return [...materials.values()]
}

/** Imported or older profiles can reference the same résumé action using more than one story ID. */
export function distinctBehavioralSources<T extends {id: string; quote: string}>(sources: T[]) {
  const seen = new Set<string>()
  return sources.filter(source => {
    const key = source.quote.normalize('NFKC').replace(/[\s\p{P}\p{S}]/gu, '').toLowerCase()
    if (!key || seen.has(key)) return false
    seen.add(key)
    return true
  })
}

/** Generated coverage is scoped to the selected, distinct source events. Personal additions never mask a missing alternative. */
export function hasBehavioralPair(answer: BehavioralAnswer | undefined, sourceIds: ReadonlySet<string>) {
  if (!answer?.script.trim() || !sourceIds.has(answer.experienceId)) return false
  return sourceIds.size === 1 || Boolean(answer.alternatives?.some(other =>
    other.experienceId !== answer.experienceId && sourceIds.has(other.experienceId) && other.script.trim()))
}

/** Previously featured projects may still be cited by a saved behavioral answer after the top three change. */
export function retainedBehavioralStories(study: RoleStudy | undefined, allStories: Experience[], sourceId: string | undefined, featured: Experience[]) {
  if (!study || !sourceId) return []
  const cited = new Set([...study.behavioral, ...(study.archivedBehavioral ?? [])].flatMap(row => [row, ...(row.alternatives ?? []), ...(row.materials ?? [])].map(item => item.experienceId)))
  const shown = new Set([...featured.map(row => row.id), ...(study.behavioralSources ?? []).map(row => row.id)])
  return allStories.filter(row => cited.has(row.id) && !shown.has(row.id) && row.evidence?.sourceId === sourceId)
}

export function withPersonalMaterial(answers: BehavioralAnswer[], question: BehavioralAnswer, material: BehavioralMaterial) {
  const saved = answers.find(row => row.id === question.id) ?? question
  const rows = saved.materials ?? []
  const next = { ...saved, materials: rows.some(row => row.id === material.id)
    ? rows.map(row => row.id === material.id ? material : row) : [...rows, material] }
  return answers.some(row => row.id === saved.id) ? answers.map(row => row.id === saved.id ? next : row) : [...answers, next]
}

export function withGeneratedAnswers(saved: BehavioralAnswer[], incoming: BehavioralAnswer[]) {
  // Keep the interview order when answers arrive in batches or a missing question is retried.
  const byId = new Map<string, BehavioralAnswer | undefined>(behavioralIds.map(id => [id, undefined]))
  for (const answer of saved) byId.set(answer.id, answer)
  for (const answer of incoming) {
    const custom = byId.get(answer.id)?.materials
    byId.set(answer.id, custom?.length ? { ...answer, materials: custom } : answer)
  }
  return Array.from(byId.values()).filter((answer): answer is BehavioralAnswer => answer !== undefined)
}
// A referenced résumé passage can support a behavioral answer even when it was not one of the three featured projects.
const questionSkills: Record<string,string> = {
  goal:'目标管理', leadership:'执行推进', analysis:'逻辑分析', influence:'沟通协作',
  teamwork:'沟通协作', innovation:'创新能力', priorities:'目标管理', learning:'学习能力',
}
export function behavioralSourceStories(study: RoleStudy | undefined, sources: SourceDocument[], currentSourceId?: string): Experience[] {
  const resume = sources.find(source => source.id === currentSourceId)
  if (!study || !resume) return []
  const scripts = [...study.behavioral, ...(study.archivedBehavioral ?? [])].flatMap(answer => [answer, ...answer.alternatives ?? [], ...answer.materials ?? []])
  return (study.behavioralSources ?? []).flatMap(row => {
    if (row.sourceId !== resume.id || !row.quote || !resume.text.includes(row.quote)) return []
    const manuscript = scripts.find(answer => answer.experienceId === row.id && answer.script.trim())
    if (!manuscript) return []
    const evidence = {sourceId:row.sourceId,quote:row.quote,...(row.sourceStart !== undefined && {start:row.sourceStart,end:row.sourceEnd})}
    const skills = study.competencies.filter(skill => skill.resumeQuote && row.quote.includes(skill.resumeQuote)).map(skill => skill.name)
    if (!skills.length) for (const answer of study.behavioral) {
      if (questionSkills[answer.id] && (answer.experienceId === row.id || answer.alternatives?.some(item => item.experienceId === row.id) || answer.materials?.some(item => item.experienceId === row.id))) skills.push(questionSkills[answer.id])
    }
    return [{ id:row.id, title:row.title, kind:row.kind, roleStudyId:study.id, detail:manuscript.script, tags:[...new Set(skills)],
      evidence }]
  })
}
