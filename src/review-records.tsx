import { useState } from 'react'
import { ChevronDown, ListChecks, MessagesSquare, Trash2 } from 'lucide-react'
import { confirmAction } from './confirmation'
import { clearAiCache } from './ai'
import { useTranslation } from './locale'
import type { Interview } from './model'
import type { Save } from './prepare'
import { removeRecordedQuestions } from './review-data'
import type { ReviewDirection } from './review-direction'
import { displayTranscript } from './transcript'
import './review-records.css'

export function DirectionField({ direction, onChange }: { direction?: ReviewDirection; onChange?: (value?: ReviewDirection) => void }) {
  const t = useTranslation()
  return <label>{t('问答方向 / Who is asking?')}<select name="direction" {...(onChange
    ? { value: direction ?? '', onChange: (event: React.ChangeEvent<HTMLSelectElement>) => onChange(event.target.value as ReviewDirection || undefined) }
    : { defaultValue: direction ?? '' })}>
    <option value="">{t('自动识别 / Detect automatically')}</option>
    <option value="interviewer">{t('面试官提问 / Interviewer asks')}</option>
    <option value="candidate">{t('候选人反问 / Candidate asks')}</option>
  </select></label>
}

export function RecordedQuestions({ interview, questions = interview.review, archived = false, save, update }: {
  questions?: Interview['review']; archived?: boolean
  interview: Interview; save: Save; update: (change: (current: Interview) => Interview) => Promise<boolean>
}) {
  const t = useTranslation()
  const [selected, setSelected] = useState<Set<string> | null>(null)
  const [busy, setBusy] = useState(false)
  const [failed, setFailed] = useState(false)
  const scoped = questions.length !== interview.review.length
  const chosen = questions.filter(row => selected?.has(row.id))

  async function remove(ids: string[], kind: 'single' | 'selection' | 'all') {
    if (busy || !ids.length) return
    setFailed(false)
    setBusy(true)
    const count = ids.length
    const title = kind === 'single' ? t('删除这组问答？ / Delete this exchange?')
      : kind === 'all' ? (scoped ? t([`清空这组记录中的 ${count} 条问答？`, `Clear all ${count} exchanges in this set?`]) : t([`清空本场已记录的 ${count} 组问答？`, `Clear all ${count} recorded exchanges in this interview?`]))
      : t([`删除选中的 ${count} 组问答？`, `Delete the ${count} selected exchanges?`])
    try {
      if (!await confirmAction(title, t('确认删除 / Confirm deletion'), { destructive: true,
        description: t('对应的评分、优化稿和练习任务会一并删除。已保存的面试纪要仍可重新整理。 / Their scores, rewritten answers and linked practice tasks will also be deleted. Saved transcripts can be processed again.') })) return
      const removed = new Set(ids)
      if (!await save(current => removeRecordedQuestions(current, interview.id, removed))) {
        setFailed(true)
        return
      }
      clearAiCache()
      setSelected(null)
    } catch { setFailed(true) } finally { setBusy(false) }
  }

  return <details className="review-records"><summary>
    <MessagesSquare aria-hidden="true" size={18}/>{t(archived ? '上一版已记录问答 / Earlier recorded Q&A' : '已记录问答 / Recorded Q&A')} <span className="record-count">{questions.length}</span>
    <ChevronDown aria-hidden="true" size={18} className="record-caret"/></summary>
    <div className="recorded-qa-toolbar">
      {selected ? <>
        <label className="recorded-qa-all"><input type="checkbox" disabled={busy} checked={chosen.length === questions.length}
          ref={node => { if (node) node.indeterminate = chosen.length > 0 && chosen.length < questions.length }}
          onChange={event => setSelected(new Set(event.target.checked ? questions.map(row => row.id) : []))}/>
          {t('全选 / Select all')}</label>
        <span role="status">{t([`已选 ${chosen.length} 组`, `${chosen.length} selected`])}</span>
        <button type="button" className="danger" disabled={busy || !chosen.length} onClick={() => remove(chosen.map(row => row.id), 'selection')}>
          {t('删除所选问答 / Delete selected exchanges')}</button>
        <button type="button" disabled={busy} onClick={() => setSelected(null)}>{t('取消多选 / Cancel selection')}</button>
      </> : <>
        <button type="button" disabled={busy} onClick={() => { setFailed(false); setSelected(new Set()) }}><ListChecks aria-hidden="true" size={15}/>{t('批量选择 / Select multiple')}</button>
        <button type="button" className="danger" disabled={busy} onClick={() => remove(questions.map(row => row.id), 'all')}>
          <Trash2 aria-hidden="true" size={15}/>{t(scoped ? '清空本组问答 / Clear this set' : '清空本场问答 / Clear all exchanges')}</button>
      </>}
    </div>
    {failed && <p className="notice error" role="alert">{t('删除未能保存，请重试。 / Deletion could not be saved. Please try again.')}</p>}
    {questions.map((row, index) => <div key={row.id} className="recorded-qa-row">
      {selected && <input type="checkbox" disabled={busy} checked={selected.has(row.id)} aria-label={t([`选择第 ${index + 1} 题：${displayTranscript(row.question)}`, `Select question ${index + 1}: ${displayTranscript(row.question)}`])}
        onChange={event => { const checked = event.target.checked
          setSelected(previous => { const next = new Set(previous); if (checked) next.add(row.id); else next.delete(row.id); return next })
        }}/>}
      <details className="review-check" id={'record-' + row.id}>
        <summary><span className="record-index" aria-hidden="true">Q{index + 1}</span><span>{displayTranscript(row.question)}</span>
          <ChevronDown aria-hidden="true" size={15} className="record-caret"/></summary><div className="record-answer"><p className="preserve">{displayTranscript(row.answer) || t('未记录回答 / No answer recorded')}</p>
        <DirectionField direction={row.direction} onChange={direction => void update(entry => ({ ...entry,
          review: entry.review.map(item => item.id === row.id ? { ...item, direction } : item) }))}/>
        {!selected && <button type="button" className="danger" disabled={busy} onClick={() => remove([row.id], 'single')}>{t('删除问题 / Delete question')}</button>}
      </div></details>
    </div>)}
  </details>
}
