import { displayBehavioralQuestion, displayBehavioralScript } from './behavioral-display'
import { behavioralQuestions, materialsForAnswer } from './behavioral-materials'
import { generalCompetency } from './competencies.mjs'
import { translate, type Message } from './locale'
import type { Experience, Language, RoleStudy, RoleTarget } from './model'
import { interviewName } from './sample-identity'
import { line, wordDocument, wordFilename, type WordSection } from './word-document'

function roleNames(target: RoleTarget, language: Language) {
  const t = (message: Message) => translate(language, message)
  return [interviewName(target, 'company', t), interviewName(target, 'role', t)].filter(Boolean)
}

export function profileFilename(target: RoleTarget, language: Language) {
  return wordFilename([...roleNames(target, language), translate(language, '个人档案 / Interview profile')].join(' - '))
}

const paragraphs = (value: string) => value.trim().split(/\r?\n\s*\r?\n/u).filter(Boolean).map(text => line('Normal', text)).join('')

export function profileWord(target: RoleTarget, stories: Experience[], study: RoleStudy | undefined, sources: Experience[], language: Language) {
  const t = (message: string) => translate(language, message)
  const outline: WordSection[] = []
  if (stories.length) outline.push({ level: 1, title: t('岗位匹配经历 / Role-matched stories'), body: '' })
  for (const story of stories) {
    const content = story.translations?.[language] ?? story
    const body: string[] = []
    if (content.question) body.push(line('Label', content.question))
    body.push(paragraphs(content.detail))
    if (content.followUps?.length) {
      body.push(line('Label', t('面试官可能追问 / Possible follow-up questions')))
      for (const followUp of content.followUps) body.push(line('Label', followUp.question), paragraphs(followUp.answer))
    }
    if (content.missing?.length) {
      body.push(line('Label', t('练习前待补充的事实 / Facts to confirm before practice')))
      for (const fact of content.missing) body.push(line('Point', '•  ' + fact))
    }
    if (content.tags.length) {
      const tags = [...new Set(content.tags.map(tag => generalCompetency(tag, language) || tag))]
      body.push(line('Label', t('能力标签 / Competencies')), line('Normal', tags.join(' · ')))
    }
    if (story.evidence) body.push(line('Label', t('简历依据 / Résumé evidence')), paragraphs(story.evidence.quote))
    outline.push({ level: 2, title: content.title, body: body.join('') })
  }

  const pool = [...stories, ...sources]
  const answers: WordSection[] = []
  for (const answer of behavioralQuestions(study?.behavioral ?? [], language)) {
    const materials = materialsForAnswer(answer, pool, language)
    if (!materials.length) continue
    const body = materials.map((row, index) => {
      const source = pool.find(story => story.id === row.experienceId)
      const passage = source?.evidence?.quote
      return line('Label', t('素材 / Story') + ' ' + (index + 1) + ' · ' + row.title) +
        paragraphs(displayBehavioralScript(answer, row, pool, language)) +
        (passage ? line('Label', t('简历依据 / Résumé evidence')) + paragraphs(passage) : '')
    }).join('')
    answers.push({ level: 2, title: displayBehavioralQuestion(answer, language), body })
  }
  if (answers.length) outline.push({ level: 1, title: t('宝洁八大问 / P&G eight behavioral questions'), body: '' }, ...answers)
  return wordDocument(t('个人档案 · 面试素材 / Interview profile and stories'), roleNames(target, language).join('  ·  '), outline, language)
}
