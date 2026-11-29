import { behavioralQuestions } from './behavioral-materials'
import { behavioralScript } from './example-behavioral-answers'

export function englishBehavioralCase(id: string, storyIndex: number) {
  const script = behavioralScript(id, storyIndex, 'en')
  const question = behavioralQuestions([], 'en').find(row => row.id === id)?.question
  if (script && question) return {question, script}
}
