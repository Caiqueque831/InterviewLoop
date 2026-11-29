import { useMemo, useState } from 'react'
import { useTranslation } from './locale'
import { resumePointQuote, resumePoints } from './resume-points.mjs'

export function useResumeSelection(text: string, savedStarts?: number[]) {
  const points = useMemo(() => resumePoints(text), [text])
  const [excluded, setExcluded] = useState<Set<number>>(() => {
    if (!savedStarts?.length) return new Set()
    const included = new Set(savedStarts)
    if (points.filter(point => included.has(point.start)).length !== included.size) return new Set()
    return new Set(points.filter(point => !included.has(point.start)).map(point => point.start))
  })
  const selected = points.filter(point => !excluded.has(point.start))
  const narrowed = selected.length < points.length
  return {
    points, selected, narrowed,
    hasSelection: selected.length > 0,
    request: { text, ...(narrowed && { selectedPoints: selected.map(({start, end}) => ({start, end})) }) },
    resolve(quote: string, start?: number, end?: number, title?: string) {
      if (!quote?.trim()) return
      if (start !== undefined || end !== undefined) {
        if (start === undefined || end === undefined || !Number.isSafeInteger(start) || !Number.isSafeInteger(end)
          || start < 0 || end <= start || end > text.length) return
        const original = text.slice(start, end)
        if (original !== quote) {
          const span = resumePointQuote({text:original,start},quote)
          if (!span || span.start !== start || span.end !== end) return
        }
      } else {
        start = text.indexOf(quote)
        if (start < 0 || text.indexOf(quote, start + 1) !== -1) {
          const matches = selected.flatMap(point => {
            const span = resumePointQuote(point, quote)
            return span ? [{ ...span, organization:point.organization }] : []
          })
          const resolved = matches.length === 1 ? matches : matches.filter(match => match.organization && title?.startsWith(match.organization + ' · '))
          if (resolved.length !== 1) return
          const {start, end, quote:original} = resolved[0]
          return {start,end,quote:original}
        }
        end = start + quote.length
      }
      const span = {start, end, quote:text.slice(start,end)}
      if (!narrowed || selected.some(point => point.start <= span.start && span.end <= point.end)) return span
    },
    toggle(start: number) {
      setExcluded(previous => {
        const next = new Set(previous)
        if (next.has(start)) next.delete(start)
        else next.add(start)
        return next
      })
    },
    selectAll(all: boolean) { setExcluded(new Set(all ? [] : points.map(point => point.start))) },
  }
}

export function ResumePointPicker({ selection, disabled }: { selection: ReturnType<typeof useResumeSelection>; disabled: boolean }) {
  const t = useTranslation()
  const { points, selected } = selection
  if (!points.length) return <p className="meta">{t('请在简历中添加一条描述实际行动的经历。 / Add a résumé point describing an action you took.')}</p>
  const checked = new Set(selected.map(point => point.start))
  const groups: {name:string;points:typeof points}[] = []
  for (const point of points) {
    const name = [...new Set([point.organization,point.role,point.project].filter(Boolean))].join(' · ')
    if (!groups.length || groups[groups.length-1].name !== name) groups.push({name,points:[]})
    groups[groups.length-1].points.push(point)
  }
  return <details className="resume-point-picker">
    <summary>{t('选择用于生成的简历要点 / Choose résumé points')} · {selected.length}/{points.length}</summary>
    <div className="actions">
      <button type="button" disabled={disabled || selected.length === points.length} onClick={() => selection.selectAll(true)}>{t('全选 / Select all')}</button>
      <button type="button" disabled={disabled || !selected.length} onClick={() => selection.selectAll(false)}>{t('清空选择 / Clear selection')}</button>
    </div>
    <div className="resume-point-list">{groups.map(group => <div key={group.points[0].start} role="group" aria-label={group.name || undefined}>
      {group.name && <strong className="resume-point-heading">{group.name}</strong>}
      {group.points.map(point => <label key={point.start} className="task-toggle">
        <input type="checkbox" checked={checked.has(point.start)} disabled={disabled} onChange={() => selection.toggle(point.start)}/>
        <span>{point.text}</span>
      </label>)}
    </div>)}</div>
  </details>
}
