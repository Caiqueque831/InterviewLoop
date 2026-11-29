import assert from 'node:assert/strict'
import test from 'node:test'
import JSZip from 'jszip'
import mammoth from 'mammoth'
import { runnerImport } from 'vite'
import { viteOptions } from './load-ui.mjs'

const { module: { preparationWord, bankFilename } } = await runnerImport('./src/preparation-word.ts', viteOptions)
const sectionNames = ['jd', 'intro', 'cases', 'motivation', 'scenarios', 'questions']
const bank = {
  company: 'A&B <研究>', role: '销售/Operations', round: '第二轮', date: '2026-02-26',
  prep: sectionNames.map((section, index) => ({
    id: 'item-' + index, section, question: 'Question ' + index, sourceIds: [], favorite: false,
    versions: index === 5 ? [] : [{ id: 'answer-' + index, origin: 'edited', language: 'zh', text: '仅保存的回答 ' + index }],
  })),
  checklist: [{ id: 'task', text: '练习', priority: 'high', done: true, translations: { en: 'Rehearse it' } }],
  snapshot: { items: [{ question: 'Old snapshot' }] }, pending: [{ question: 'Unsaved draft' }],
}
const caseCard = bank.prep[2]
caseCard.versions.push(
  { id: 'stale', sourceVersionId: 'superseded', origin: 'translated', language: 'en', text: 'Outdated translation' },
  { id: 'translation', sourceVersionId: 'answer-2', origin: 'translated', language: 'en', text: 'Current translated script',
    content: { question: 'How did you verify <A&B>?', script: 'Current translated script\n\nAccuracy: 96%.', focus: 'Decision',
      outline: ['Define a denominator'], followUps: [{ question: 'Which source?', answer: 'The ledger.' }], missing: ['Pilot period'] } },
)
test('Word bank includes saved sections, latest script, question-only cards and correctly targeted cached TOC links', async () => {
  const blob = await preparationWord(bank, 'en')
  assert.equal(blob.type, 'application/vnd.openxmlformats-officedocument.wordprocessingml.document')
  const buffer = Buffer.from(await blob.arrayBuffer())
  const zip = await JSZip.loadAsync(buffer, { checkCRC32: true })
  const xml = await zip.file('word/document.xml').async('string')
  const styles = await zip.file('word/styles.xml').async('string')
  assert.match(xml, / TOC \\o "1-2" \\h \\n /)
  const anchors = [...xml.matchAll(/w:hyperlink w:anchor="([^"]+)"/g)].map(match => match[1])
  const targets = [...xml.matchAll(/w:bookmarkStart w:id="\d+" w:name="([^"]+)"/g)].map(match => match[1])
  assert.equal(anchors.length, sectionNames.length * 2 + 1)
  assert.deepEqual(anchors, targets)
  assert.equal(new Set(anchors).size, anchors.length)
  assert.equal((xml.match(/pStyle w:val="Heading2"/g) ?? []).length, 6)
  assert.match(styles, /w:outlineLvl w:val="0"/)
  assert.match(styles, /w:outlineLvl w:val="1"/)
  const result = await mammoth.extractRawText({ buffer })
  for (const expected of ['A&B <研究>', 'How did you verify <A&B>?', 'Current translated script', 'Accuracy: 96%.',
    'Define a denominator', 'Which source?', 'The ledger.', 'Pilot period', 'Question 5', 'Done', 'High priority', 'Rehearse it', '仅保存的回答 0']) {
    assert.ok(result.value.includes(expected), expected)
  }
  for (const ignored of ['Outdated translation', 'Old snapshot', 'Unsaved draft']) assert.ok(!result.value.includes(ignored))
  assert.ok(!/[<>:"/\\|?*]/.test(bankFilename(bank, 'zh')))
  assert.ok(bankFilename(bank, 'en').endsWith('.docx'))
})
