import { routeHref } from './site'
import { useLayoutEffect, useRef, useState, type ReactNode } from 'react'
import { useTranslation } from './locale'
import { displayVersion } from './localize-reports'
import { confirmAction } from './confirmation'
import { favoritesLink, prepAnchor } from './preparation-favorites'
import { id, type Language, type PrepItem } from './model'
import type { PreparedContent } from './ai'
import { ReportText } from './report-text'
import './answer-card.css'

interface CardProps {
  item: PrepItem
  language: Language
  update: (transform: (item: PrepItem) => PrepItem) => Promise<boolean>
  remove?: () => Promise<boolean>
  historyLinks: Map<string, string>
  resumeIds: string[]
  originals?: Map<string, string>
  questionTasks: ReactNode
  preview?: boolean
  linkedTaskCount?: number
  onOpenJobDescription?: () => void
  onEditingChange?: (editing: boolean) => void
}

// Keep a verbatim passage intact when the model cites consecutive slices of one source.
function excerpts(quotes: string[], original?: string): string[] {
  const distinct = [...new Set(quotes.map(q => q.trim()).filter(Boolean))]
    .filter(quote => !quotes.some(longer => longer.trim() !== quote && longer.includes(quote)))
  if (!original) return distinct
  const spans = distinct.map(quote => ({ quote, start: original.indexOf(quote) }))
    .filter(entry => entry.start >= 0).sort((a, b) => a.start - b.start)
  const merged: { start: number; end: number }[] = []
  for (const { start, quote } of spans) {
    const last = merged.at(-1)
    if (last && (start <= last.end || !original.slice(last.end, start).trim())) {
      last.end = Math.max(last.end, start + quote.length)
    } else merged.push({ start, end: start + quote.length })
  }
  return merged.map(span => original.slice(span.start, span.end))
}

function CardEvidence({ item, historyLinks, resumeIds, originals, onOpenJobDescription }: Pick<CardProps, 'item' | 'historyLinks' | 'resumeIds' | 'originals' | 'onOpenJobDescription'>) {
  const t = useTranslation()
  const bySource = new Map<string, string[]>()
  for (const { sourceId, quote } of item.evidence ?? []) {
    const quotes = bySource.get(sourceId) ?? []
    quotes.push(quote)
    bySource.set(sourceId, quotes)
  }
  const groups = [...bySource].map(([sourceId, quotes]) => {
    const original = originals?.get(sourceId)
    // A JD can change after the user saved their card. Its stored quotations still describe that version.
    const basis = sourceId === 'jd' && quotes.some(quote => !original?.includes(quote.trim())) ? undefined : original
    return { sourceId, excerpts: excerpts(quotes, basis) }
  }).filter(source => source.excerpts.length)
  const historyIds = item.sourceIds.filter(key => historyLinks.has(key))
  if (!groups.length && !historyIds.length) return null
  return <details className="card-evidence"><summary>{t('原文证据 / Source evidence')}</summary>
    {[true, false].map(isJD => {
      const sources = groups.filter(group => (group.sourceId === 'jd') === isJD)
      if (!sources.length && (isJD || !historyIds.length)) return null
      const quotes = [...new Set(sources.flatMap(source => source.excerpts))]
      const historyRefs = [...new Set([...historyIds, ...sources.map(s => s.sourceId).filter(key => historyLinks.has(key))])]
      const personalSource = sources.find(source => !historyLinks.has(source.sourceId))?.sourceId
      return <section key={String(isJD)} className="card-evidence-group">
        <h4>{isJD ? t('职位描述 / Job description') : t('个人经历 / Personal experience')}</h4>
        {quotes.length > 0 && <blockquote>{quotes.join('\n\n')}</blockquote>}
        {isJD ? <a href="#job-description" onClick={event => {
          if (!event.metaKey && !event.ctrlKey && !event.shiftKey && !event.altKey) onOpenJobDescription?.()
        }}>{t('查看职位描述 / View job description')}</a> : <div className="evidence-links">
          {personalSource && <a href={routeHref(resumeIds.includes(personalSource) ? '/profile' : '/profile#experience-' + personalSource)}>
            {t('查看个人档案 / Open profile')}</a>}
          {historyRefs.map((key, index) => <a key={key} href={routeHref(historyLinks.get(key))}>{t('查看历史来源 / View historical source')}{historyRefs.length > 1 && ' ' + (index + 1)}</a>)}
        </div>}
      </section>
    })}
  </details>
}

function EditableText({ label, value, onChange, maxLength = 3000, script = false }: {
  label: string; value: string; onChange: (text: string) => void; maxLength?: number; script?: boolean
}) {
  const ref = useRef<HTMLTextAreaElement>(null)
  useLayoutEffect(() => {
    const field = ref.current
    if (!field) return
    field.style.height = '0px'
    field.style.height = field.scrollHeight + 2 + 'px'
  }, [value])
  return <textarea className={'card-inline-input' + (script ? ' card-inline-script' : '')} aria-label={label}
    ref={ref} rows={script ? 3 : 1} maxLength={maxLength} value={value} onChange={e => onChange(e.target.value)}/>
}

export function AnswerCard({ item, language, update, questionTasks, remove, historyLinks, resumeIds, originals, preview = false, linkedTaskCount = 0, onEditingChange, onOpenJobDescription }: CardProps) {
  const t = useTranslation()
  const version = displayVersion(item, language)
  const content = version?.content
  const questionOnly = item.section === 'questions'
  const sourceAnswer = content?.script?.trim() ? content.script : version?.text ?? ''
  const savedAnswer = sourceAnswer.trim() ? sourceAnswer : ''
  const [editing, setEditing] = useState<{ language: Language; content: PreparedContent; sourceId?: string }>()
  const [saving, setSaving] = useState(false)
  const [feedback, setFeedback] = useState('')
  const [history, setHistory] = useState(false)
  const article = useRef<HTMLElement>(null)
  const draft = editing?.content

  function begin() {
    setEditing({ language: version?.language ?? language, sourceId: version?.id, content: content ??
      { question: item.question, script: savedAnswer, focus: '', outline: [], followUps: [], missing: [] } })
    setFeedback('')
    onEditingChange?.(true)
  }
  function finishEdit() {
    setEditing(undefined)
    onEditingChange?.(false)
  }
  async function commit() {
    if (!editing || saving || !editing.content.question.trim() || (!questionOnly && !editing.content.script.trim())) return
    const next = { ...editing.content, question: editing.content.question.trim(), outline: editing.content.outline.filter(line => line.trim()), missing: editing.content.missing.filter(line => line.trim()) }
    setSaving(true)
    try {
      if (await update(current => ({
        ...current, question: next.question,
        versions: [...current.versions, { id: id(), origin: 'edited', language: editing.language, content: next,
          sampleReference: current.versions.find(row => row.id === editing.sourceId)?.sampleReference,
          text: questionOnly ? '' : next.script, updatedAt: new Date().toISOString(), sourceVersionId: editing.sourceId }],
      }))) finishEdit()
    } finally { setSaving(false) }
  }
  function edit<K extends keyof PreparedContent>(field: K, value: PreparedContent[K]) {
    setEditing(current => current && ({ ...current, content: { ...current.content, [field]: value } }))
  }
  const inEdit = Boolean(editing)
  useLayoutEffect(() => {
    if (inEdit) {
      const field = article.current?.querySelector<HTMLTextAreaElement>(questionOnly ? 'textarea' : '.card-inline-script')
      field?.focus()
    }
  }, [inEdit, questionOnly])
  const current = draft ?? content
  const question = content?.question || item.question
  const scriptLabel = t('口语逐字稿 / Spoken script')
  const canSave = Boolean(draft?.question.trim() && (questionOnly || draft.script.trim()))
  const editActions = <div className="actions card-edit-actions">
    <button type="button" className="primary" disabled={saving || !canSave} onClick={commit}>{t('保存 / Save')}</button>
    <button type="button" disabled={saving} onClick={finishEdit}>{t('取消 / Cancel')}</button></div>
  return <article ref={article} className={'experience answer-card' + (editing ? ' is-editing' : '')} id={prepAnchor(item.id)}>
    {version?.sampleReference && <p className="meta">{t('示例参考 / Sample reference')}</p>}
    <div className="card-question">
      {draft ? <EditableText label={t('题目 / Question')} value={draft.question} onChange={text => edit('question', text)}/>
        : <h3>{question}</h3>}
    </div>
    {!questionOnly && <>
      {(current?.focus || editing) && <div className="card-focus"><h4>{t('考察点 / Focus')}</h4>
        {draft ? <EditableText label={t('考察点 / Focus')} value={draft.focus} onChange={text => edit('focus', text)}/>
          : <p>{current?.focus}</p>}
      </div>}
      {(savedAnswer || editing) && <div className="card-script"><h4>{scriptLabel}</h4>
        {draft ? <EditableText script label={scriptLabel} value={draft.script} onChange={text => edit('script', text)}/>
          : <ReportText text={savedAnswer} language={version?.language ?? language}/>}
      </div>}
      {draft && editActions}
      {current && <>
        {(current.outline.length > 0 || editing) && <details className="answer-outline"><summary>{t('回答思路 / Answer outline')}</summary>
          {draft ? <EditableText label={t('回答思路（每行一点） / Outline (one point per line)')} value={draft.outline.join('\n')}
            onChange={text => edit('outline', text.split('\n').slice(0, 10).map(line => line.slice(0, 400)))}/>
            : <ul>{current.outline.map((line, i) => <li key={i}>{line}</li>)}</ul>}
        </details>}
        {current.followUps.length > 0 && <details className="answer-followups"><summary>{t('追问与参考回答 / Follow-ups and reference answers')}</summary>
          {current.followUps.map((follow, index) => <div key={index}>
            {draft ? <><EditableText label={t('追问 / Follow-up')} maxLength={400} value={follow.question}
              onChange={question => edit('followUps', draft.followUps.map((row, i) => i === index ? { ...row, question } : row))}/>
              <EditableText label={t('参考回答 / Reference answer')} value={follow.answer}
                onChange={answer => edit('followUps', draft.followUps.map((row, i) => i === index ? { ...row, answer } : row))}/></>
              : <><h4>{follow.question}</h4><ReportText text={follow.answer} language={version?.language ?? language}/></>}
          </div>)}
        </details>}
        {(current.missing.length > 0 || editing) && <details><summary>{t('待补充事实 / Facts to add')}</summary>
          {draft ? <EditableText label={t('待补充事实（每行一点） / Facts to add (one per line)')} value={draft.missing.join('\n')}
            onChange={text => edit('missing', text.split('\n').slice(0, 8).map(line => line.slice(0, 400)))}/>
            : <ul>{current.missing.map((line, i) => <li key={i}>{line}</li>)}</ul>}
        </details>}
      </>}
      <CardEvidence item={item} historyLinks={historyLinks} resumeIds={resumeIds} originals={originals} onOpenJobDescription={onOpenJobDescription}/>
      {questionTasks}
    </>}
    {questionOnly && draft && editActions}
    {!editing && <div className="actions answer-card-actions">
      <button type="button" onClick={begin}>{savedAnswer || questionOnly ? t('编辑 / Edit') : t('补写回答 / Write an answer')}</button>
      {(questionOnly || savedAnswer) && <button type="button" onClick={async () => {
        try { await navigator.clipboard.writeText(questionOnly ? question : savedAnswer); setFeedback('已复制 / Copied') }
        catch { setFeedback('复制失败 / Copy failed') }
      }}>{questionOnly ? t('复制问题 / Copy question') : t('复制逐字稿 / Copy script')}</button>}
      {!preview && <>
        <button type="button" aria-pressed={item.favorite} onClick={() => void update(row => ({ ...row, favorite: !row.favorite }))}>
          {item.favorite ? t('取消收藏 / Remove favorite') : t('收藏 / Favorite')}</button>
        {item.favorite && <a href={routeHref(favoritesLink)} className="favorite-jump">{t('查看收藏列表 / View favorites')}</a>}
        {item.versions.length > 1 && <button type="button" aria-expanded={history} onClick={() => setHistory(!history)}>{t('版本记录 / Version history')}</button>}
        {remove && <button type="button" className="danger" onClick={async () => {
          const confirmed = await confirmAction(t('删除这道准备题？ / Delete this preparation question?'), t('删除准备题 / Delete question'),
            { destructive: true, description: linkedTaskCount ? question + '\n\n' + t([
              '也会删除关联的 ' + linkedTaskCount + ' 项准备任务。',
              'Linked preparation tasks will also be removed (' + linkedTaskCount + ').',
            ]) : question })
          if (confirmed) await remove()
        }}>{t('删除准备题 / Delete question')}</button>}
      </>}
    </div>}
    {feedback && <p role="status">{t(feedback)}</p>}
    {history && !preview && <div className="list">{[...item.versions].reverse().map(entry => <details key={entry.id}>
      <summary>{new Date(entry.updatedAt).toLocaleString(language === 'zh' ? 'zh-CN' : 'en')} · {entry.language === 'zh' ? t('中文 / Chinese') : t('英文 / English')}{entry.sampleReference && ' · ' + t('示例参考 / Sample reference')}</summary>
      {questionOnly ? <p className="preserve">{entry.content?.question || item.question}</p>
        : <ReportText text={entry.text} language={entry.language}/>}
    </details>)}</div>}
  </article>

}
