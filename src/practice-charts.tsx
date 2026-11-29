import { BookOpen, BriefcaseBusiness, Layers, MessageCircle, Mic, Route, ListTree } from 'lucide-react'
import { sectionLabels } from './labels'
import { useTranslation } from './locale'
import { sections, type PrepItem, type ReviewItem, type Section } from './model'
import './practice-charts.css'

export function prepBySection(items: PrepItem[]) {
  const rows = sections.map(section => ({ section, total: 0, answered: 0 }))
  const index = new Map(rows.map(row => [row.section, row]))
  for (const item of items) {
    const row = index.get(item.section)
    if (!row) continue
    row.total++
    const original = item.versions.findLast(version => version.origin !== 'translated')
    if (original?.content?.script?.trim() || original?.text?.trim()) row.answered++
  }
  return rows
}

const categoryIcons = { jd: BriefcaseBusiness, intro: Mic, cases: Layers, motivation: Route, scenarios: BookOpen, questions: MessageCircle }

export function PreparationChart({ items, active, select }: {
  items: PrepItem[]; active: Section; select: (section: Section) => void
}) {
  const t = useTranslation()
  const rows = prepBySection(items)
  const largest = Math.max(1, ...rows.map(row => row.total))
  return <div className="practice-index">
    <h2><ListTree size={18} aria-hidden="true"/>{t('备题目录 / Preparation outline')}</h2>
    {items.length > 0 && <p className="practice-legend">
      <span><i className="written" />{t('已写答案 / Answer saved')}</span>
      <span><i className="unwritten" />{t('待补答案 / Answer needed')}</span>
    </p>}
    <div className={'practice-sections' + (items.length ? '' : ' practice-sections-empty')} role="group" aria-label={t('按题型查看 / Browse by section')}>
      {rows.map(({ section, total, answered }) => {
        const Icon = categoryIcons[section]
        return <button type="button" className="practice-category" key={section}
        aria-pressed={active === section} aria-controls="practice-section-content" onClick={() => select(section)}
        aria-label={t(sectionLabels[section]) + (items.length ? ' · ' + (section === 'questions' ? t('已存问题 / Saved questions') + ' ' + total : t('已写答案 / Answers saved') + ' ' + answered + ' / ' + total) : '')}>
        <span className="practice-name"><Icon size={17} aria-hidden="true"/>{t(sectionLabels[section])}</span>
        {items.length > 0 && <>
          <span className="practice-count">{section === 'questions' ? total : <><strong>{answered}</strong> / {total}</>}</span>
          <span className="practice-scale" aria-hidden="true"><span className="practice-total" style={{width: total / largest * 100 + '%'}}>
            <span className="practice-answered" style={{width: section === 'questions' ? '100%' : total ? answered / total * 100 + '%' : 0}} />
          </span></span>
        </>}
      </button>})}
    </div>
  </div>
}

const coverageGroups = ['prepared', 'partial', 'unprepared', 'unknown', 'pending'] as const
type CoverageGroup = typeof coverageGroups[number]
export type CoverageFilter = CoverageGroup | 'all'
export const chartCoverageLabels = {
  prepared: '完整覆盖 / Fully covered', partial: '部分覆盖 / Partly covered',
  unprepared: '未覆盖 / Not covered', unknown: '无法判断 / Indeterminate', pending: '待判定 / Pending',
  all: '全部问题 / All questions',
}

export function reviewCoverageGroup(item: ReviewItem): CoverageGroup {
  return item.confirmed && item.coverage ? item.coverage : 'pending'
}

export function CoverageChart({ items, filter, select }: {
  items: ReviewItem[]; filter: CoverageFilter; select: (group: CoverageFilter) => void
}) {
  const t = useTranslation()
  const totals = { prepared: 0, partial: 0, unprepared: 0, unknown: 0, pending: 0 }
  for (const item of items) totals[reviewCoverageGroup(item)]++
  const assessed = totals.prepared + totals.partial + totals.unprepared
  return <div className="coverage-distribution">
    <div className="coverage-heading">
      <h2>{t('现场问题覆盖情况 / Coverage of interview questions')}</h2>
      <button type="button" className="coverage-reset" aria-pressed={filter === 'all'} aria-controls="review-question-list"
        onClick={() => select('all')}>{t(chartCoverageLabels.all)} · {items.length}</button>
    </div>
    <div className="coverage-options" role="group" aria-label={t('按准备情况筛选 / Filter by coverage')}>
      {coverageGroups.map(group => <button type="button" className={'coverage-option coverage-' + group} key={group}
        aria-pressed={filter === group} aria-controls="review-question-list" onClick={() => select(group)}
        disabled={totals[group] === 0 && filter !== group}>
        <span>{t(chartCoverageLabels[group])}</span>
        <span className="coverage-rail" aria-hidden="true"><i style={{width: totals[group] / Math.max(1, items.length) * 100 + '%'}} /></span>
        <strong>{totals[group]}</strong>
      </button>)}
    </div>
    {assessed > 0 && <p className="coverage-note">
      {t('完整覆盖占已判定问题 / Fully covered among assessed questions')}
      {' · '}{Math.round(totals.prepared / assessed * 100)}% ({totals.prepared}/{assessed})
    </p>}
  </div>
}
