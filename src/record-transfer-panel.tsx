import { useRef, useState } from 'react'
import { useTranslation, type Message } from './locale'
import type { LocalData } from './model'
import type { Save } from './prepare'
import { exportRecords, importRecords, parseRecords } from './record-transfer'
import { useSampleMode } from './material-settings'
import { readData } from './storage'
import { importSampleRecords } from './sample-record-import'

export function RecordTransferPanel({ data, save }: { data: LocalData; save: Save }) {
  const t = useTranslation()
  const sample = useSampleMode()
  const picker = useRef<HTMLInputElement>(null)
  const [status, setStatus] = useState<Message>('')
  const [reading, setReading] = useState(false)
  async function download() {
    try {
      // Fetch the committed workspace. The UI may be displaying translated interview metadata.
      const url = URL.createObjectURL(new Blob([exportRecords(await readData(sample))], { type: 'application/json' }))
      const link = document.createElement('a')
      link.href = url
      link.download = (sample ? 'InterviewLoop-example-' : 'InterviewLoop-records-') + new Date().toISOString().slice(0,10) + '.json'
      link.click()
      window.setTimeout(() => URL.revokeObjectURL(url), 1000)
      setStatus('已生成记录文件。 / Records file created.')
    } catch { setStatus('导出失败，请重试。 / Could not export the records. Try again.') }
  }
  async function restore(file?: File) {
    if (!file || reading) return
    setReading(true)
    setStatus('')
    try {
      const archive = parseRecords(await file.text())
      let added = 0
      let questions = 0
      const saved = await save(current => {
        const next = sample ? importSampleRecords(current, archive) : importRecords(current, archive)
        const questionCount = (data: LocalData) => data.interviews.reduce((count, entry) => count + entry.prep.length + entry.review.length, 0)
        added = next.interviews.length - current.interviews.length
        questions = questionCount(next) - questionCount(current)
        return next
      })
      setStatus(saved ? ['导入完成，新增 ' + added + ' 场面试、' + questions + ' 道准备或复盘题。',
        'Import complete. Added ' + added + ' interviews and ' + questions + ' preparation or review questions.'] :
        '保存失败，请重试。 / Could not save. Try again.')
    } catch { setStatus('请选择从 InterviewLoop 导出的完整记录文件。 / Choose a complete records file exported from InterviewLoop.') }
    finally { setReading(false) }
  }
  return <div className="form">
    <p className="meta">{t([(sample ? '示例材料中保存了 ' : '个人材料中保存了 ') + data.interviews.length + ' 场面试。换浏览器、网址或本机端口时，在原地址导出，再到新地址导入。文件包含简历和面试原文。',
      (sample ? 'Your example materials have ' : 'Your personal materials have ') + data.interviews.length + ' saved interviews. When changing browsers, addresses or ports, export at the old address and import here. The file includes your résumé and interview text.'])}</p>
    <div className="actions"><button type="button" disabled={reading} onClick={() => void download()}>{t('导出记录 / Export records')}</button>
      <button type="button" disabled={reading} onClick={() => picker.current?.click()}>{t(reading ? '正在导入… / Importing…' : '导入记录 / Import records')}</button>
      <input type="file" ref={picker} hidden accept=".json,application/json" onChange={event => {
        const file = event.currentTarget.files?.[0]
        event.currentTarget.value = ''
        void restore(file)
      }}/></div>
    {status && <p role="status">{t(status)}</p>}
  </div>
}
