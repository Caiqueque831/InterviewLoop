import { integratedStoryIndex, integratedBehaviorCase } from './integrated-marketing'
import { behavioralQuestions } from './behavioral-materials'
import { sampleStoryIndex, translatedBehavioralCase } from './demo-ai'
import type { BehavioralAnswer, BehavioralMaterial, Experience, Language } from './model'

export function displayBehavioralQuestion(answer: BehavioralAnswer, language: Language, translated = (text: string) => text) {
  if (!answer.sample) return translated(answer.question)
  return behavioralQuestions([], language).find(row => row.id === answer.id)?.question ?? answer.question
}

export function displayBehavioralScript(answer: BehavioralAnswer, material: BehavioralMaterial, stories: Experience[],
  language: Language, translated = (text: string) => text) {
  if (answer.materials?.some(row => row.id === material.id)) return material.script
  if (!answer.sample) return translated(material.script)
  const story = stories.find(row => row.id === material.experienceId)
  const index = integratedStoryIndex(story)
  if (index >= 0) {
    const other: Language = language === 'zh' ? 'en' : 'zh'
    const known = ([other, language] as const).some(lang =>
      [false, true].some(previous => material.script === integratedBehaviorCase(answer.id, index, lang, previous)?.script))
    return known ? integratedBehaviorCase(answer.id,index,language)!.script : material.script
  }
  return translatedBehavioralCase(answer.id, sampleStoryIndex(story), material.script, language)?.script ?? material.script
}
