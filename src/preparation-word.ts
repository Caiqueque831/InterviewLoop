import { line, paragraph, run, wordDocument, wordFilename, type WordSection } from './word-document'
import { sectionLabels } from './labels'
import { translate } from './locale'
import { displayVersion } from './preparation-version'
import { sections, type Interview, type Language, type PrepItem } from './model'

export type PreparationBank = Pick<Interview, 'company' | 'role' | 'date' | 'round' | 'prep' | 'checklist'>
function answerBody(item: PrepItem, language: Language) {
  const t = (message: string) => translate(language, message)
  const version = displayVersion(item, language)
  const content = version?.content
  const body: string[] = []
  const addText = (label: string, value?: string) => {
    if (!value?.trim()) return
    body.push(line('Label', t(label)))
    for (const para of value.trim().split(/\r?\n\s*\r?\n/)) body.push(line('Normal', para))
  }
  const addPoints = (label: string, points: string[] = []) => {
    if (!points.length) return
    body.push(line('Label', t(label)), ...points.map(point => line('Point', '•  ' + point)))
  }
  if (version?.sampleReference) body.push(line('Meta', t('示例参考 / Sample reference')))
  addText('考察点 / Focus', content?.focus)
  addPoints('回答思路 / Answer outline', content?.outline)
  const script = content?.script?.trim() || version?.text
  if (script?.trim()) addText('口语逐字稿 / Spoken script', script)
  else if (item.section !== 'questions') body.push(line('Normal', t('尚未保存回答。 / No answer saved yet.')))
  if (content?.followUps.length) {
    body.push(line('Label', t('追问与参考回答 / Follow-ups and reference answers')))
    for (const follow of content.followUps) {
      body.push(line('Label', follow.question))
      if (follow.answer) body.push(line('Normal', follow.answer))
    }
  }
  addPoints('待补充事实 / Facts to add', content?.missing)
  return { title: content?.question || item.question, body: body.join('') }
}

export async function preparationWord(bank: PreparationBank, language: Language) {
  const t = (message: string) => translate(language, message)
  const outline: WordSection[] = []
  for (const section of sections) {
    const items = bank.prep.filter(item => item.section === section)
    if (!items.length) continue
    outline.push({ title: t(sectionLabels[section]), level: 1, body: '' })
    for (const item of items) outline.push({ ...answerBody(item, language), level: 2 })
  }
  if (bank.checklist.length) {
    const priorities = { high: t('高优先级 / High priority'), medium: t('中优先级 / Medium priority'), low: t('低优先级 / Low priority') }
    const rows = bank.checklist.map(task => {
      const state = task.done ? t('已完成 / Done') : t('待完成 / To do')
      return paragraph('Normal', run(state + ' · ' + priorities[task.priority] + '    ', '<w:rPr><w:b/></w:rPr>') +
        run(task.translations?.[language] ?? task.text))
    })
    outline.push({ title: t('准备清单 / Preparation checklist'), level: 1, body: rows.join('') })
  }

  const details = [bank.company, bank.role, bank.round, bank.date].filter(Boolean).join('  ·  ')
  return wordDocument(t('面试准备题库 / Interview preparation bank'), details, outline, language)
}

export function bankFilename(bank: PreparationBank, language: Language) {
  const name = [bank.company, bank.role, bank.date, translate(language, '准备题库 / Preparation bank')].filter(Boolean).join(' - ')
  return wordFilename(name)
}
