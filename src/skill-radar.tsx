import { routeHref } from './site'
import { interviewName } from './sample-identity'
import { useMemo, useState } from 'react'
import { previousSession, scoreSessions, type ScoreSession } from './ability-data'
import { useSampleMode } from './material-settings'
import { growthScope } from './growth-practice'
import { useTranslation } from './locale'
import { calendarDateKey, scoreDimensions, type LocalData, type ScoreDimension } from './model'
import { isReverseReviewQuestion, reviewLink, scoreLabels } from './review-data'
import './skill-radar.css'

const center = { x: 180, y: 119 }
const outerRadius = 85
const rings = [1, 2, 3, 4, 5]
const labelAnchors = [[180, 14], [309, 90], [253, 214], [107, 214], [51, 90]]
const prompts: Record<ScoreDimension, string> = {
  relevance: '你的第一句话是否直接回答了问题？ / Does your first sentence answer the question?',
  structure: '听众能跟上事情的起因、行动和结果吗？ / Can a listener follow what happened, what you did and the outcome?',
  evidence: '哪一个事实或例子最能支持你的判断？ / Which fact or example best supports your claim?',
  roleFit: '哪项岗位职责用得上这段经历？ / Which responsibility does this experience prepare you for?',
  clarity: '哪句话可以讲得更短、更清楚？ / Which sentence could be shorter and clearer?',
}

function dialPoint(index: number, score: number) {
  const angle = (index * 72 - 90) * Math.PI / 180
  return { x: center.x + Math.cos(angle) * outerRadius * score / 5,
    y: center.y + Math.sin(angle) * outerRadius * score / 5 }
}

function weakest(session?: ScoreSession) {
  return scoreDimensions.reduce((choice, key) =>
    (session?.dimensions[key].mean ?? Infinity) < (session?.dimensions[choice].mean ?? Infinity) ? key : choice,
    scoreDimensions[0] as ScoreDimension)
}

export function scoreChange(current: number | null, previous: number | null) {
  if (current === null || previous === null) return '—'
  const change = Number((current - previous).toFixed(1))
  return (change > 0 ? '+' : '') + change.toFixed(1)
}

function Series({ session, kind, selected }: { session: ScoreSession; kind: 'current' | 'previous'; selected: ScoreDimension }) {
  const points = scoreDimensions.map((key, index) => {
    const score = session.dimensions[key].mean
    return score === null ? null : dialPoint(index, score)
  })
  return <g data-radar-series={kind} className={'radar-series ' + kind}>
    {points.every(point => point !== null)
      ? <polygon points={points.map(p => p.x + ',' + p.y).join(' ')} />
      : points.map((point, index) => {
        const next = points[(index + 1) % points.length]
        return point && next && <line key={index} x1={point.x} y1={point.y} x2={next.x} y2={next.y} />
      })}
    {points.map((point, index) => point && <circle key={index} data-axis={scoreDimensions[index]}
      cx={point.x} cy={point.y} r={kind === 'previous' ? 5 : scoreDimensions[index] === selected ? 4.8 : 3.5} />)}
  </g>
}

export function RadarPlot({ current, previous, selected, onSelect, controls }: {
  current?: ScoreSession; previous?: ScoreSession; selected?: ScoreDimension;
  onSelect: (key: ScoreDimension) => void; controls: string
}) {
  const t = useTranslation()
  const active = selected ?? weakest(current)
  return <div className="skill-radar-plot" role="group" aria-label={t('选择雷达图上的一个维度 / Choose a dimension on the radar')}>
    <svg data-skill-radar="" viewBox="0 0 360 235" aria-hidden="true" focusable="false">
      <g className="radar-grid">
        {rings.map(level => <polygon key={level} points={scoreDimensions.map((_, index) => {
          const point = dialPoint(index, level)
          return point.x + ',' + point.y
        }).join(' ')} />)}
        {scoreDimensions.map((key, index) => {
          const point = dialPoint(index, 5)
          return <line key={key} x1={center.x} y1={center.y} x2={point.x} y2={point.y} />
        })}
      </g>
      {current && <Series session={current} kind="current" selected={active} />}
      {previous && <Series session={previous} kind="previous" selected={active} />}
      <g className="radar-scale" textAnchor="middle">
        {[1, 3, 5].map(score => <text key={score} x={center.x + 8} y={dialPoint(0, score).y + 3}>{score}</text>)}
      </g>
    </svg>
    {scoreDimensions.map((key, index) => {
      const axis = current?.dimensions[key]
      const now = axis?.mean ?? null
      const earlier = previous?.dimensions[key].mean ?? null
      const value = now?.toFixed(1) ?? '—'
      const label = t(scoreLabels[key])
      return <button type="button" data-dimension={key} key={key} className="radar-axis-label" aria-controls={controls}
        aria-pressed={active === key} style={{ left: labelAnchors[index][0] / 360 * 100 + '%', top: labelAnchors[index][1] / 235 * 100 + '%' }}
        aria-label={[label, t('均分 / Mean') + ' ' + value, t('上场 / Previous') + ' ' + (earlier?.toFixed(1) ?? '—'),
          t('变化 / Change') + ' ' + scoreChange(now, earlier), t('题数 / Questions') + ' ' + (axis?.entries.length ?? 0)].join(' · ')}
        onClick={() => onSelect(key)}><span>{label}</span><strong>{value}</strong></button>
    })}
  </div>
}

function scoreEntryLink(data: LocalData, preferredId?: string) {
  const interviews = [...data.interviews].reverse().sort((a, b) => calendarDateKey(b.date).localeCompare(calendarDateKey(a.date)))
  const preferred = interviews.find(interview => interview.id === preferredId)
  for (const interview of (preferred ? [preferred, ...interviews] : interviews)) {
    const item = interview.review.find(row => !row.archivedSampleReview && row.confirmed && row.answer.trim() && !isReverseReviewQuestion(row))
    if (item) return reviewLink(interview.id, item.id)
  }
  return interviews.length ? '/interviews/' + (preferred ?? interviews[0]).id + '/review' : '/#create-interview'
}

export function EmptyRadar({ data, source }: { data: LocalData; source?: 'ai' }) {
  const t = useTranslation()
  const [selected, setSelected] = useState<ScoreDimension>('relevance')
  const id = 'radar-empty-' + (source ?? 'dashboard')
  const target = scoreEntryLink(data)
  const hasAnswer = target.includes('#review-')
  const action = !data.interviews.length ? t('创建第一场面试 / Create an interview') : hasAnswer
    ? t('为一道回答评分 / Rate an answer') : t('记录面试问答 / Record a question and answer')
  return <>
    <RadarPlot selected={selected} onSelect={setSelected} controls={id} />
    <div className="radar-detail radar-empty-detail" id={id}>
      <p aria-live="polite">{t(prompts[selected])}</p>
      <span>{source === 'ai' ? t('在逐题复盘中获取 AI 评分，即可绘图。 / Score an answer with AI in review to plot it here.')
        : t('完成一次逐题评分，即可看到自己的五维图。 / Rate an answer to draw your own profile.')}</span>
      <a href={routeHref(target)}>{action}<i aria-hidden="true"> ↗</i></a>
    </div>
  </>
}

export function DashboardRadar({ data }: { data: LocalData }) {
  const t = useTranslation()
  const sample = useSampleMode()
  const scopedData = useMemo(() => sample ? data : growthScope(data, false), [data, sample])
  const sessions = useMemo(() => scoreSessions(scopedData.interviews, 'ai', sample), [scopedData, sample])
  const current = sessions[0]
  const previous = current && previousSession(sessions, current)
  const [choice, setChoice] = useState<ScoreDimension>()
  const [showPrevious, setShowPrevious] = useState(true)
  const selected = choice ?? weakest(current)
  const axis = current?.dimensions[selected]
  const item = axis?.entries[0]?.item
  const detailsLink = current && item ? reviewLink(current.interview.id, item.id) : scoreEntryLink(scopedData, current?.interview.id)
  return <section id="dashboard-radar" className="dashboard-radar" aria-labelledby="dashboard-radar-title">
    <header className="radar-heading">
      <h2 id="dashboard-radar-title">{t('我的能力雷达 / My skill radar')}</h2>
      <span>{current ? t(sample ? '示例评分 / Sample rating' : 'AI 评分 / AI rating') : t('1–5 分制 / 1–5 scale')}</span>
    </header>
    {current ? <>
      <p className="radar-subtitle">{[interviewName(current.interview, 'company', t), current.interview.round, current.interview.date || t('日期未填 / Undated')].filter(Boolean).join(' · ')}</p>
      <RadarPlot current={current} previous={showPrevious ? previous : undefined} selected={selected} onSelect={setChoice} controls="radar-focus" />
      <div className="radar-legend">
        <span><i className="radar-key-current" />{t('本场均分 / Current mean')}</span>
        {previous && <label title={[interviewName(previous.interview, 'company', t), previous.interview.date].join(' · ')}>
          <input type="checkbox" checked={showPrevious} onChange={event => setShowPrevious(event.target.checked)} />
          <i className="radar-key-previous" />{t('上场 / Previous')} · {previous.interview.date}</label>}
      </div>
      <div className="radar-detail" id="radar-focus">
        <div className="radar-detail-heading"><h3>{t(scoreLabels[selected])}</h3>
          <span>{axis?.mean?.toFixed(1) ?? '—'} / 5 · {axis?.entries.length ?? 0} {t('题 / questions')}
            {showPrevious && previous?.dimensions[selected].mean != null && <> · {t('上场 / Previous')} {previous.dimensions[selected].mean.toFixed(1)}</>}</span></div>
        <p>{t(prompts[selected])}</p>
        <a href={routeHref(detailsLink)}>{item ? t('查看原题与评分 / View question and scores') : t('打开逐题复盘 / Open question review')}<i aria-hidden="true"> ↗</i></a>
      </div>
    </> : <EmptyRadar data={scopedData} />}
  </section>
}
