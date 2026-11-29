import { routeHref } from './site'
import { interviewName } from './sample-identity'
import { useMemo, useState } from 'react'
import './insight-charts.css'
import { growthPractice, growthScope, lowScoreLimit, practicePageSize, setPracticeDone, strongAnswers } from './growth-practice'
import { useSampleMode } from './material-settings'
import { resumeDestination } from './workspace-navigation'
import { removeRetiredSampleInterviews } from './retired-interviews'
import { AbilityProfile } from './ability-profile'
import { useTranslation } from './locale'
import type { LocalData } from './model'
import type { Save } from './prepare'
import { reviewLink, tagLabels } from './review-data'

export function Insights({ data, save }: { data: LocalData; save: Save }) {
  const t = useTranslation()
  const language = data.settings.reportLanguage
  const [status, setStatus] = useState<'open' | 'done' | 'all'>('open')
  const [tag, setTag] = useState('')
  const [page, setPage] = useState(1)
  const [evidenceEditor, setEvidenceEditor] = useState<string>()
  const example = useSampleMode()
  const scopedData = useMemo(() => {
    const current = removeRetiredSampleInterviews(data)
    return example ? current : growthScope(current, false)
  }, [data, example])
  const rows = useMemo(() => growthPractice(scopedData), [scopedData])
  const strengths = useMemo(() => strongAnswers(scopedData), [scopedData])
  const reviewed = scopedData.interviews.filter(item => item.status === 'reviewed')
  const confirmedCount = scopedData.interviews.reduce((n, interview) => n + interview.review.filter(item => item.confirmed && !item.archivedSampleReview).length, 0)
  const counts = new Map<string, { open: number; done: number }>()
  for (const row of rows) {
    for (const key of row.tags) {
      const count = counts.get(key) ?? { open: 0, done: 0 }
      if (row.done) count.done++
      else count.open++
      counts.set(key, count)
    }
  }
  const topics = Array.from(counts, ([key, count]) => ({ key, ...count }))
    .sort((a, b) => b.open - a.open || b.done - a.done || a.key.localeCompare(b.key))
  const scale = topics.reduce((max, topic) => Math.max(max, topic.open + topic.done), 1)
  const labelForTag = (key: string) => t(key === 'untagged' ? '未分类 / Unclassified' : tagLabels[key] ?? key)
  const filtered = rows.filter(row => (status === 'all' || row.done === (status === 'done')) && (!tag || row.tags.includes(tag)))
  const pageCount = Math.max(1, Math.ceil(filtered.length / practicePageSize))
  const currentPage = Math.min(page, pageCount)
  const shown = filtered.slice((currentPage - 1) * practicePageSize, currentPage * practicePageSize)

  return <>
    <header className="heading"><h1>{t('成长档案 / Insights')}</h1></header>
    <dl className="insight-totals">
      {[[t('已复盘场次 / Reviewed interviews'), reviewed.length], [t('实际问题 / Confirmed questions'), confirmedCount],
        [t('待完成练习 / Open actions'), rows.filter(row => !row.done).length]].map(([label, count]) =>
        <div key={label}><dt>{label}</dt><dd>{count}</dd></div>)}
    </dl>
    <AbilityProfile key={String(example)} data={scopedData} example={example} />
    <div className="insight-practice-board">
      <section id="practice-chart" className="insight-practice-chart" aria-labelledby="practice-directions">
        <div className="insight-pane-title"><h2 id="practice-directions">{t('下次练什么 / What to practise next')}</h2></div>
        {topics.length > 0 ? <>
          <p className="insight-note">{t('选择一个方向，查看对应的练习题。 / Choose a focus to filter the practice questions.')}</p>
          <div className="insight-chart-legend">
            <span><i aria-hidden="true" />{t('待练 / Open')}</span>
            <span><i aria-hidden="true" />{t('已完成 / Done')}</span>
          </div>
          <div className="insight-bars">
            <div className="insight-bar-head" aria-hidden="true">
              <span>{t('方向 / Focus')}</span><span>{t('练习数 / Actions')}</span><span>{t('待练 · 完成 / Open · Done')}</span>
            </div>
            {topics.map(topic => <button type="button" key={topic.key} data-topic={topic.key}
              className="insight-chart-row" aria-pressed={tag === topic.key} aria-controls="practice-actions"
              aria-label={labelForTag(topic.key) + ' · ' + t('待练 / Open') + ' ' + topic.open + ' · ' + t('已完成 / Done') + ' ' + topic.done}
              onClick={() => {
                setPage(1)
                setTag(tag === topic.key ? '' : topic.key)
                setStatus(tag === topic.key ? 'open' : 'all')
              }}>
              <span>{labelForTag(topic.key)}</span>
              <span className="insight-rail" aria-hidden="true">
                <i style={{ width: (topic.open / scale * 100) + '%' }} />
                <i style={{ width: (topic.done / scale * 100) + '%' }} />
              </span>
              <span className="insight-count-pair">{topic.open} <span>·</span> {topic.done}</span>
            </button>)}
          </div>
        </> : <div className="insight-no-chart">
          <p>{t('为一道回答获取 AI 评分，或在复盘中记录下次练习。 / Score an answer with AI or record a next practice in a review.')}</p>
          <a href={routeHref(example ? resumeDestination(true, 'review', data.interviews, data.profile.targetInterviewId) : '/review')}>{t('打开面试复盘 / Open interview review')}</a>
        </div>}
        {strengths.length > 0 && <section className="insight-strengths" aria-labelledby="strong-answers">
          <h2 id="strong-answers">{t('值得复用的回答 / Answers worth reusing')}</h2>
          <p className="insight-note">{t('至少三个维度有评分、均分达到 4 分的现场回答。 / Answers that averaged at least 4 across three or more rated dimensions.')}</p>
          {strengths.map(({interview, item, mean}) => {
            const feedback = item.localizedFeedback?.[language] ?? item.feedback
            return <article key={item.id}>
              <div className="insight-task-meta"><strong>{mean.toFixed(1)} / 5</strong><span>{interviewName(interview, 'company', t)}</span></div>
              <h3>{item.questionTranslations?.[language] ?? item.question}</h3>
              {feedback?.strength && <p>{feedback.strength}</p>}
              <details><summary>{t('回看当时怎么答 / Read the original answer')}</summary>
                <blockquote>{item.answer}</blockquote>
                <a href={routeHref(reviewLink(interview.id,item.id))}>{t('查看这道题的复盘 / Open question review')}</a>
              </details>
            </article>
          })}
        </section>}
      </section>
      <section id="practice-actions" className="insight-practice-actions form" aria-labelledby="actions-title">
        <header className="insight-pane-title"><h2 id="actions-title">{t('练习清单 / Practice list')}</h2>
          <span aria-live="polite">{filtered.length} {t('题 / questions')}</span></header>
        <p className="insight-note">{t([
          (example ? '示例面试中，已评分维度的均分 ≤ ' : '真实面试和模拟面试中，AI 已评分维度的均分 ≤ ') + lowScoreLimit.toFixed(1) + '/5 时自动加入。手动记录的练习也会出现在这里。',
          (example ? 'Sample questions' : 'Real and mock interview questions') + ' with a mean of ' + lowScoreLimit.toFixed(1) + '/5 or below across rated dimensions appear here, along with practice you record.',
        ])}</p>
        <div className="grid">
          <label>{t('状态 / Status')}<select value={status} onChange={event => { setPage(1); setStatus(event.target.value as typeof status) }}>
            <option value="open">{t('待完成 / Open')}</option><option value="done">{t('已完成 / Completed')}</option>
            <option value="all">{t('全部 / All')}</option>
          </select></label>
          <label>{t('标签 / Tag')}<select value={tag} onChange={event => { setPage(1); setTag(event.target.value) }}>
            <option value="">{t('全部 / All')}</option>
            {topics.map(topic => <option value={topic.key} key={topic.key}>{labelForTag(topic.key)}</option>)}
          </select></label>
        </div>
        {!shown.length && <p>{t('当前没有符合条件的练习题。 / No practice questions match these filters.')}</p>}
        <div className="insight-task-list">{shown.map(row => {
          const { item, interview, mean, tasks } = row
          const title = item?.questionTranslations?.[language] ?? item?.question ?? tasks[0]?.translations?.[language] ?? tasks[0]?.text
          const feedback = item?.localizedFeedback?.[language] ?? item?.feedback
          const suggestion = feedback?.suggestions?.[0]
          return <article className="insight-task" key={row.key} data-practice-question={row.key}>
            <div className="insight-task-meta">
              {mean !== null && <strong>{t(item?.sampleAssessment ? '示例均分 / Sample mean' : 'AI 均分 / AI mean')} {mean.toFixed(1)} / 5</strong>}
              <span className="practice-tags">{row.tags.map(key => <span key={key}>{labelForTag(key)}</span>)}</span>
              {interview && <span>{[interviewName(interview, 'company', t), interviewName(interview, 'role', t), interview.date].filter(Boolean).join(' · ')}</span>}
            </div>
            <h3>{title}</h3>
            {suggestion && !tasks.some(task => (task.translations?.[language] ?? task.text) === suggestion) &&
              <p className="insight-practice-tip">{suggestion}</p>}
            {tasks.map(task => <div key={task.id} className="practice-note">
              {(item || tasks.length > 1) && <label><input type="checkbox" checked={Boolean(task.done)} onChange={event => {
                const done = event.target.checked
                void save(current => ({ ...current, actions: current.actions.map(a => a.id === task.id ? { ...a, done } : a) }))
              }}/>{task.translations?.[language] ?? task.text}</label>}
              {!!task.evidence?.length && <details><summary>{t('补充证据 / Supporting evidence')}</summary>
                {task.evidence.map((quote, index) => <blockquote key={index}>{quote}</blockquote>)}</details>}
              {evidenceEditor === task.id ? <form className="form practice-evidence-form" onSubmit={async event => {
                event.preventDefault()
                const value = String(new FormData(event.currentTarget).get('evidence') ?? '').trim()
                if (value && await save(current => ({ ...current, actions: current.actions.map(a => a.id === task.id
                  ? { ...a, evidence: [...new Set([...(a.evidence ?? []), value])] } : a) }))) setEvidenceEditor(undefined)
              }}>
                <label>{t('补充证据 / Supporting evidence')}<textarea name="evidence" required rows={4} placeholder={t('写下能支持这次回答的事实、数字或原话。 / Add a fact, figure or quote that supports this answer.')} maxLength={3000} /></label>
                <div className="actions"><button>{t('保存证据 / Save evidence')}</button>
                  <button type="button" onClick={() => setEvidenceEditor(undefined)}>{t('取消 / Cancel')}</button></div>
              </form> : <button type="button" onClick={() => setEvidenceEditor(task.id)}>{t('添加证据 / Add evidence')}</button>}
            </div>)}
            <div className="insight-task-controls">
              {item && interview && <a className="button" href={routeHref(reviewLink(interview.id, item.id))}>{t('查看原题 / Open question')}</a>}
              <button onClick={() => void save(current => setPracticeDone(current, row.key, !row.done))}>
                {row.done ? t('撤销完成 / Reopen') : t('标记完成 / Mark complete')}</button>
            </div>
          </article>
        })}</div>
        {pageCount > 1 && <nav className="insight-pages" aria-label={t('练习清单分页 / Practice list pages')}>
          <button type="button" disabled={currentPage === 1} onClick={() => setPage(currentPage - 1)}>{t('上一页 / Previous page')}</button>
          <span aria-live="polite">{currentPage} / {pageCount}</span>
          <button type="button" disabled={currentPage === pageCount} onClick={() => setPage(currentPage + 1)}>{t('下一页 / Next page')}</button>
        </nav>}
      </section>
    </div>
  </>
}
