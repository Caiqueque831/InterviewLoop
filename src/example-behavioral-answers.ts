import { behavioralQuestions } from './behavioral-materials'
import type { Language } from './model'
import { kugou } from './sample-behavioral/kugou'
import { ogilvy } from './sample-behavioral/ogilvy'
import { nio } from './sample-behavioral/nio'
import { tcl } from './sample-behavioral/tcl'
import type { BehavioralId, InternshipAnswers } from './sample-behavioral/types'

const internships: InternshipAnswers[] = [kugou, ogilvy, nio, tcl]
const preferredStories: Record<BehavioralId, number[]> = {
  goal: [0, 3, 2, 1],
  leadership: [3, 0, 2, 1],
  analysis: [1, 0, 2, 3],
  influence: [1, 2, 0, 3],
  teamwork: [3, 1, 2, 0],
  innovation: [0, 3, 2, 1],
  priorities: [0, 2, 3, 1],
  learning: [2, 1, 0, 3],
}

export function behavioralSteps(id: string, index: number): readonly string[] {
  if (!Object.hasOwn(preferredStories, id)) return []
  return internships[index]?.answers[id as BehavioralId].steps ?? []
}

export function behavioralScript(id: string, index: number, language: Language) {
  const internship = internships[index]
  if (!internship || !Object.hasOwn(preferredStories, id)) return
  const answer = internship.answers[id as BehavioralId]
  const locale = language === 'zh' ? 0 : 1
  const ordinals = language === 'zh' ? ['第一，', '第二，', '第三，'] : ['First, ', 'Second, ', 'Third, ']
  const steps = answer.steps.map((step, position) => ordinals[position] + internship.actions[step][locale])
  return [answer.opening[locale], ...steps, answer.closing[locale]].join('\n\n')
}

export function exampleBehavioralAnswers(storyIds: Map<number, string>, questionIds?: string[]) {
  return behavioralQuestions([], 'zh').filter(row => !questionIds || questionIds.includes(row.id)).flatMap(row => {
    const materials = preferredStories[row.id as BehavioralId].filter(index => storyIds.has(index)).slice(0, 2).map(index => ({
      experienceId: storyIds.get(index)!, script: behavioralScript(row.id, index, 'zh')!,
    }))
    return materials.length ? [{ id: row.id, question: row.question, ...materials[0], alternatives: materials.slice(1) }] : []
  })
}
