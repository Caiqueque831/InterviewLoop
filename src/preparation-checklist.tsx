import { useRef, useState, type FormEvent } from 'react'
import { Check, ListChecks, Plus, Trash2 } from 'lucide-react'
import { confirmAction } from './confirmation'
import { useTranslation } from './locale'
import { rehearsalTask } from './preparation-deck'
import { id, type ChecklistTask, type Interview, type Language, type PrepItem } from './model'
import './preparation-checklist.css'

type UpdateInterview = (transform: (current: Interview) => Interview) => Promise<boolean>
type Props = { interview: Interview; language: Language; update: UpdateInterview }
const priorityLabels = { high: '高 / High', medium: '中 / Medium', low: '低 / Low' }
const priorityOrder = { high: 0, medium: 1, low: 2 }

function toggleTask(update: UpdateInterview, id: string, done: boolean) {
  return update(current => ({ ...current,
    checklist: current.checklist.map(task => task.id === id ? { ...task, done } : task),
  }))
}

export function QuestionTasks({ item, interview, language, update }: Props & { item: PrepItem }) {
  const t = useTranslation()
  const tasks = interview.checklist.filter(task => task.prepItemId === item.id)
  if (!tasks.length) return <div className="question-checklist">
    <button type="button" onClick={() => {
      const task = rehearsalTask(item, language)
      void update(current => !current.prep.some(row => row.id === item.id) || current.checklist.some(row => row.prepItemId === item.id)
        ? current : { ...current, checklist: [...current.checklist, task] })
    }}><ListChecks size={16} />{t('添加到准备清单 / Add to checklist')}</button>
  </div>
  return <div className="question-checklist">
    <a href="#preparation-checklist"><ListChecks size={16}/>{t('准备清单 / Preparation checklist')} ↓</a>
    {tasks.map(task => <label className="task-toggle" key={task.id}><input type="checkbox" checked={task.done}
      onChange={event => void toggleTask(update, task.id, event.target.checked)} />
      <span>{task.translations?.[language] ?? task.text}</span></label>)}
  </div>
}

export function PreparationChecklist({ interview, language, update }: Props) {
  const t = useTranslation()
  const [editor, setEditor] = useState<{ id?: string; text: string; priority: ChecklistTask['priority'] }>()
  const [selection, setSelection] = useState<Set<string> | null>(null)
  const [deleting, setDeleting] = useState(false)
  const [deleteFailed, setDeleteFailed] = useState(false)
  const saving = useRef(false)
  const tasks = [...interview.checklist].sort((first, second) => priorityOrder[first.priority] - priorityOrder[second.priority])
  const done = tasks.filter(task => task.done).length
  const selectedTasks = tasks.filter(task => selection?.has(task.id))
  const allSelected = tasks.length > 0 && selectedTasks.length === tasks.length

  async function submit(event: FormEvent) {
    event.preventDefault()
    if (!editor?.text.trim() || saving.current) return
    saving.current = true
    const text = editor.text.trim()
    const { priority } = editor
    const newId = editor.id ?? id()
    try {
      const saved = await update(current => ({ ...current,
        checklist: editor.id ? current.checklist.map(task => {
          if (task.id !== editor.id) return task
          if (text === (task.translations?.[language] ?? task.text)) return { ...task, priority }
          return { ...task, text, priority, translations: undefined, generatedLanguage: undefined }
        }) : [...current.checklist, { id: newId, text, priority, done: false }],
      }))
      if (saved) setEditor(undefined)
    } finally { saving.current = false }
  }

  async function remove(rows: ChecklistTask[]) {
    if (!rows.length || deleting) return
    setDeleteFailed(false)
    setDeleting(true)
    const count = rows.length
    const title = selection
      ? t([`删除选中的 ${count} 项准备任务？`, `Delete ${count} selected preparation ${count === 1 ? 'task' : 'tasks'}?`])
      : t('删除这项准备任务？ / Delete this preparation task?')
    const names = rows.slice(0, 3).map(task => task.translations?.[language] ?? task.text)
    if (count > names.length) names.push(t([`另有 ${count - names.length} 项`, `and ${count - names.length} more`]))
    try {
      if (!await confirmAction(title, t('删除 / Delete'), { destructive: true, description: names.join('\n') })) return
      const ids = new Set(rows.map(task => task.id))
      const saved = await update(current => ({ ...current, checklist: current.checklist.filter(task => !ids.has(task.id)) }))
      if (!saved) { setDeleteFailed(true); return }
      setSelection(null)
      setEditor(current => current?.id && ids.has(current.id) ? undefined : current)
    } catch { setDeleteFailed(true) } finally { setDeleting(false) }
  }

  function selectTask(taskId: string, checked: boolean) {
    setSelection(current => {
      if (!current) return current
      const next = new Set(current)
      if (checked) next.add(taskId)
      else next.delete(taskId)
      return next
    })
  }

  return <section className="card preparation-checklist" id="preparation-checklist" aria-labelledby="preparation-checklist-title">
    <header><div className="checklist-heading"><span className="checklist-icon"><ListChecks size={22}/></span>
      <h2 id="preparation-checklist-title">{t('准备清单 / Preparation checklist')}</h2></div>
      <div className="actions checklist-actions">{selection ? <>
        <label className="checklist-select-all"><input type="checkbox" disabled={deleting || !tasks.length} checked={allSelected}
          ref={input => { if (input) input.indeterminate = selectedTasks.length > 0 && !allSelected }}
          onChange={event => setSelection(new Set(event.target.checked ? tasks.map(task => task.id) : []))}/>
          {t('全选 / Select all')}</label>
        <span role="status" className="meta">{t([`已选 ${selectedTasks.length} 项`, `${selectedTasks.length} selected`])}</span>
        <button type="button" disabled={deleting} onClick={() => { setSelection(null); setDeleteFailed(false) }}>{t('取消 / Cancel')}</button>
        <button type="button" className="danger" disabled={deleting || !selectedTasks.length} onClick={() => remove(selectedTasks)}>
          <Trash2 size={15} aria-hidden="true"/>{t('删除所选任务 / Delete selected tasks')}</button>
      </> : <>
        {tasks.length > 0 && <button type="button" disabled={Boolean(editor) || deleting} onClick={() => { setDeleteFailed(false); setSelection(new Set()) }}>
          <Trash2 size={15} aria-hidden="true"/>{t('批量删除 / Bulk delete')}</button>}
        <button type="button" disabled={Boolean(editor) || deleting} onClick={() => setEditor({ text: '', priority: 'medium' })}>
          <Plus size={16}/>{t('添加任务 / Add task')}</button>
      </>}</div></header>
    {deleteFailed && <p role="alert" className="notice error">{t('删除未能保存，请重试。 / Deletion could not be saved. Please try again.')}</p>}
    {tasks.length > 0 ? <div className="checklist-progress">
      <span aria-live="polite">{done} / {tasks.length} {t('已完成 / complete')}</span>
      <progress aria-label={t('清单进度 / Checklist progress')} value={done} max={tasks.length}/>
    </div> : <p className="meta">{t('把想再练一次的题目或面试前要做的事加入清单。 / Add a question to rehearse or a task to finish before your interview.')}</p>}
    {editor && <form className="checklist-editor form" onSubmit={submit}>
      <label>{t('任务 / Task')}<textarea autoFocus required maxLength={4000} rows={2} value={editor.text}
        onChange={event => setEditor({ ...editor, text: event.target.value })}/></label>
      <label>{t('优先级 / Priority')}<select value={editor.priority}
        onChange={event => setEditor({ ...editor, priority: event.target.value as ChecklistTask['priority'] })}>
        {(Object.keys(priorityLabels) as ChecklistTask['priority'][]).map(priority =>
          <option key={priority} value={priority}>{t(priorityLabels[priority])}</option>)}</select></label>
      <div className="actions"><button type="submit" className="primary" disabled={!editor.text.trim()}>{t('保存任务 / Save task')}</button>
        <button type="button" onClick={() => setEditor(undefined)}>{t('取消 / Cancel')}</button></div>
    </form>}
    {tasks.length > 0 && <ul className="checklist-rows">{tasks.map(task => {
      const text = task.translations?.[language] ?? task.text
      return <li key={task.id} className={selection ? 'is-selecting' + (selection.has(task.id) ? ' is-selected' : '') : task.done ? 'is-done' : ''}>
        {selection ? <label className="checklist-select-task">
          <input type="checkbox" disabled={deleting} checked={selection.has(task.id)} aria-label={t([`选择任务：${text}`, `Select task: ${text}`])}
            onChange={event => selectTask(task.id, event.target.checked)}/><span>{text}</span></label> :
        <label className="checklist-task-label"><input type="checkbox" checked={task.done}
          onChange={event => void toggleTask(update, task.id, event.target.checked)}/>
          <span className="checklist-box" aria-hidden="true">{task.done && <Check size={13}/>}</span><span>{text}</span></label>}
        <span className={'checklist-priority ' + task.priority}>{t(priorityLabels[task.priority])}</span>
        {!selection && <div className="actions"><button type="button" disabled={Boolean(editor) || deleting} onClick={() =>
          setEditor({ id: task.id, text, priority: task.priority })}>{t('编辑 / Edit')}</button>
          <button type="button" disabled={deleting} onClick={() => remove([task])}>{t('删除 / Delete')}</button></div>}
      </li>
    })}</ul>}
  </section>
}
