import { interviewName } from './sample-identity'
import { jobInterviews } from './workspace-navigation'
import { useState } from 'react'
import { clearAiCache } from './ai'
import { confirmAction } from './confirmation'
import { statusLabels } from './labels'
import { useTranslation, type Message } from './locale'
import type { Interview } from './model'
import type { Save } from './prepare'
import { withoutInterviews } from './review-data'
import './interview-list.css'

const recordLabel = (row: Interview, t: (message: Message) => string) => [interviewName(row, 'company', t), interviewName(row, 'role', t), row.round, row.date].filter(Boolean).join(' · ')

export async function deleteInterviewRecords(records: Interview[], save: Save, t: (message: Message) => string) {
  const count = records.length
  if (!count) return false
  const mock = count === 1 && Boolean(records[0].simulation)
  const title = mock ? t('删除这条模拟面试记录？ / Delete this mock interview record?') : count === 1 ? t('删除这场面试？ / Delete this interview?')
    : t([`删除选中的 ${count} 场面试？`, `Delete the ${count} selected interviews?`])
  const names = records.slice(0, 3).map(row => recordLabel(row, t)).join(t(['、', ', ']))
  const summary = count > 3 ? t([`${names} 等 ${count} 场。`, `${names} and ${count - 3} more.`]) : names
  const description = summary + '\n\n' + t(mock
    ? '这场模拟的问答、参考稿、评分和关联的练习任务将一并删除，无法恢复。 / This permanently deletes this session’s answers, reference scripts, scores and linked practice tasks.'
    : '将一并删除这些面试的准备题、准备清单、复盘问答、评分、关联练习任务和专属纪要文件。删除后无法恢复。 / This also deletes their preparation questions, checklists, review Q&A, scores, linked practice tasks and transcript files used only by these interviews. This cannot be undone.')
  const action = mock ? t('删除模拟记录 / Delete mock record') : count === 1 ? t('删除面试 / Delete interview') : t([`删除 ${count} 场面试`, `Delete ${count} interviews`])
  if (!await confirmAction(title, action, { destructive: true, description })) return false

  const ids = new Set(records.map(record => record.id))
  const saved = await save(current => withoutInterviews(current, ids))
  if (saved) clearAiCache()
  return saved
}

type ListProps = {
  interviews: Interview[]; mode: string; navigate: (path: string) => void; save: Save
}

export function InterviewList({ interviews: records, mode, navigate, save }: ListProps) {
  const t = useTranslation()
  const interviews = jobInterviews(records)
  const [selecting, setSelecting] = useState(false)
  const [selected, setSelected] = useState<Set<string>>(() => new Set())
  const chosen = interviews.filter(item => selected.has(item.id))
  const allSelected = interviews.length > 0 && chosen.length === interviews.length

  function leaveSelection() {
    setSelecting(false)
    setSelected(new Set())
  }

  function toggle(id: string, checked: boolean) {
    setSelected(previous => {
      const next = new Set(previous)
      if (checked) next.add(id)
      else next.delete(id)
      return next
    })
  }

  if (!interviews.length) return <div className="card empty"><p>{t('还没有面试 / No interviews yet')}</p>
    <button onClick={() => navigate('/')}>{t('前往首页创建 / Create on Home')}</button></div>

  return <section className="list interview-list" aria-label={t('面试列表 / Interview list')}>
    <div className="interview-list-toolbar">
      {selecting ? <>
        <label className="interview-select-all"><input type="checkbox" checked={allSelected}
          ref={input => { if (input) input.indeterminate = chosen.length > 0 && !allSelected }}
          onChange={() => setSelected(allSelected ? new Set() : new Set(interviews.map(row => row.id)))}/>
          {t('全选 / Select all')}</label>
        <span role="status" className="meta">{t([`已选 ${chosen.length} 场`, `${chosen.length} selected`])}</span>
        <div className="actions">
          <button type="button" onClick={leaveSelection}>{t('取消多选 / Cancel selection')}</button>
          <button type="button" className="danger" disabled={!chosen.length} onClick={async () => {
            if (await deleteInterviewRecords(chosen, save, t)) leaveSelection()
          }}>{t('删除所选面试 / Delete selected interviews')}</button>
        </div>
      </> : <button type="button" onClick={() => setSelecting(true)}>{t('多选 / Select multiple')}</button>}
    </div>
    {[...interviews].reverse().map(item => <article className="card record" key={item.id}>
      <div className="interview-list-title">
        {selecting && <input type="checkbox" checked={selected.has(item.id)} aria-label={t(['选择 ' + recordLabel(item, t), 'Select ' + recordLabel(item, t)])}
          onChange={event => toggle(item.id, event.currentTarget.checked)} />}
        <div><h3>{interviewName(item, 'role', t)}</h3><p>{[interviewName(item, 'company', t), item.round, item.date].filter(Boolean).join(' · ')}</p></div>
      </div>
      <div className="record-actions"><span className="status">{t(statusLabels[item.status])}</span>
        <button type="button" onClick={() => navigate('/interviews/' + item.id + '/' + mode)}>{t(mode === 'review' ? '复盘 / Review' : '准备 / Prepare')}</button>
        <button type="button" className="danger" aria-label={t(['删除 ' + recordLabel(item, t), 'Delete ' + recordLabel(item, t)])}
          onClick={async () => {
            if (await deleteInterviewRecords([item], save, t)) toggle(item.id, false)
          }}>{t('删除 / Delete')}</button>
      </div>
    </article>)}
  </section>
}
