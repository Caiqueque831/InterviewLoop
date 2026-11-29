import { interviewName } from './sample-identity'
import { useMemo, useState } from 'react'
import { previousSession, scoreSessions, type ScoreSession } from './ability-data'
import { useTranslation, type Message } from './locale'
import { isBundledSampleInterviewId } from './profile-role'
import { scoreDimensions, type Interview, type LocalData, type ScoreDimension } from './model'
import { scoreLabels } from './review-data'
import { EmptyRadar, RadarPlot, scoreChange } from './skill-radar'
import './ability-profile.css'

function labelInterview(interview: Interview, t: (message: Message) => string) {
  return [interview.date, interviewName(interview, 'company', t), interviewName(interview, 'role', t), interview.round].filter(Boolean).join(' · ')
}

function ComparisonBar({ mean, previous = false }: { mean: number | null; previous?: boolean }) {
  const t = useTranslation()
  return <span className={'ability-bar-line' + (previous ? ' previous' : '')}>
    <span className="ability-bar-rail">
      {mean !== null && <i className="ability-bar-fill" style={{ width: (mean / 5 * 100) + '%' }} />}
    </span>
    <span className="ability-bar-value">{mean?.toFixed(1) ?? t('未评分 / Unrated')}</span>
  </span>
}

export function AbilityProfile({ data, example = false }: { data: LocalData; example?: boolean }) {
  const t = useTranslation()
  const [link] = useState(() => new URLSearchParams(typeof window === 'undefined' ? '' : window.location?.search))
  const interviews = data.interviews
  const sessions = useMemo(() => scoreSessions(interviews, 'ai', example), [interviews, example])
  const [interviewId, setInterview] = useState(link.get('interview') ?? '')
  const [view, setView] = useState<'radar' | 'comparison'>('radar')
  const scored = sessions.map(session => session.interview)
  const available = example ? [...interviews.filter(room => isBundledSampleInterviewId(room.id)),
    ...scored.filter(room => !isBundledSampleInterviewId(room.id))] : scored
  const selected = available.find(room => room.id === interviewId)
    ?? (example ? available.find(room => room.id === data.profile.targetInterviewId) : undefined)
    ?? available[0]
  const current = sessions.find(session => session.interview.id === selected?.id)
  const previous = current && previousSession(sessions, current)
  const linkedDimension = current?.interview.id === link.get('interview') ? scoreDimensions.find(key => key === link.get('dimension')) : undefined
  return <section className="ability-profile" id="ability-profile" aria-labelledby="ability-title">
    <header className="ability-intro"><h2 id="ability-title">{t('回答能力剖面 / Answer profile')}</h2>
      <span className="meta">{t(example ? '示例回答评分 / Sample answer ratings' : 'AI 评分 / AI rating')}</span></header>
    <div className="ability-body">
      {selected && <div className="ability-field">
        <label htmlFor="ability-interview">{t('本场面试 / Interview')}</label>
        <select id="ability-interview" value={selected.id} onChange={event => setInterview(event.target.value)}>
          {available.map(room => <option key={room.id} value={room.id}>{labelInterview(room, t)}</option>)}
        </select>
      </div>}
      {current ? <AbilityChart key={current.interview.id} current={current} previous={previous}
        view={view} setView={setView} linkedDimension={linkedDimension} />
        : <div className="ability-empty-profile"><EmptyRadar data={{...data, interviews:selected ? [selected] : interviews}} source="ai" /></div>}
    </div>
  </section>
}

function AbilityChart({ current, previous, view, setView, linkedDimension }: {
  current: ScoreSession; previous?: ScoreSession;
  view: 'radar' | 'comparison'; setView: (value: 'radar' | 'comparison') => void
  linkedDimension?: ScoreDimension
}) {
  const t = useTranslation()
  const [choice, setChoice] = useState<ScoreDimension>()
  const [includePrevious, setIncludePrevious] = useState(true)
  const weakestInSession = [...scoreDimensions].sort((a, b) =>
    (current.dimensions[a].mean ?? Infinity) - (current.dimensions[b].mean ?? Infinity))[0]
  const selected = choice ?? linkedDimension ?? weakestInSession
  const priorLabel = previous && labelInterview(previous.interview, t)
  return <>
    <div className="ability-chart">
      <div className="ability-view" role="group" aria-label={t('图表视图 / Chart view')}>
        <button type="button" data-ability-view="radar" aria-pressed={view === 'radar'} onClick={() => setView('radar')}>{t('能力雷达 / Radar')}</button>
        <button type="button" data-ability-view="comparison" aria-pressed={view === 'comparison'} onClick={() => setView('comparison')}>{t('逐维对照 / Compare dimensions')}</button>
      </div>
      {view === 'radar' ? <>
        <RadarPlot current={current} previous={includePrevious ? previous : undefined} selected={selected} onSelect={setChoice} controls="ability-axis-summary" />
        <div className="radar-legend">
          <span><i className="radar-key-current" />{t('本场均分 / Current mean')}</span>
          {previous ? <label><input type="checkbox" checked={includePrevious} onChange={event => setIncludePrevious(event.target.checked)} />
            <i className="radar-key-previous" />{t('上场 / Previous')} · {priorLabel}</label>
            : <span>{t('暂无更早的同标准评分 / No earlier comparable rating')}</span>}
        </div>
      </> : <>
      <div className="ability-legend">
        <span><i className="ability-key current" aria-hidden="true" />{t('本场均分（满分 5） / Current mean (out of 5)')}</span>
        {previous ? <span><i className="ability-key previous" aria-hidden="true" />{t('上场 / Previous')} · {priorLabel}</span>
          : <span>{t('暂无更早的同标准评分 / No earlier comparable rating')}</span>}
      </div>
      <div className={previous ? 'ability-bars with-previous' : 'ability-bars'} role="group" aria-label={t('按维度查看评分 / Explore scores by dimension')}>
        {scoreDimensions.map(key => {
          const series = current.dimensions[key]
          const mean = series.mean
          const previousMean = previous?.dimensions[key].mean ?? null
          const delta = scoreChange(mean, previousMean)
          const label = t(scoreLabels[key])
          const scoreText = mean?.toFixed(1) ?? '—'
          return <button type="button" key={key} data-dimension={key} className="ability-dimension"
            aria-pressed={selected === key} aria-controls="ability-axis-summary"
            aria-label={[label, t('均分 / Mean') + ' ' + scoreText, t('上场 / Previous') + ' ' + (previousMean?.toFixed(1) ?? '—'),
              t('变化 / Change') + ' ' + delta, t('题数 / Questions') + ' ' + series.entries.length].join(' · ')}
            onClick={() => setChoice(key)}>
            <span className="ability-dimension-label">
              <strong>{label}</strong>
              <small>{series.entries.length} {t('题 / rated')}</small>
            </span>
            <span className="ability-bar-pair" aria-hidden="true">
              <ComparisonBar mean={mean} />
              {previous && <ComparisonBar mean={previousMean} previous />}
            </span>
            {previous && delta !== '—' && <span className="ability-change" aria-hidden="true"><small>{t('变化 / Change')}</small>{delta}</span>}
          </button>
        })}
      </div></>}
    </div>
    <p id="ability-axis-summary" className="ability-axis-summary" aria-live="polite">
      <strong>{t(scoreLabels[selected])}</strong> · {current.dimensions[selected].mean?.toFixed(1) ?? '—'} / 5
      {' · '}{current.dimensions[selected].entries.length} {t('道已评分回答 / rated answers')}
    </p>
  </>
}
