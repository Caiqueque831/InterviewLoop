import { useEffect, useRef, useState } from 'react'
import { aiError, aiRequest, type GeneratedPreparation } from './ai'
import { useTranslation } from './locale'
import { scoreDimensions, type Language, type ScoreDimension } from './model'
import { scoreLabels } from './review-data'

type CheckRow = { status: 'pending' | 'running' | 'done' | 'failed'; output?: string; error?: string }

export function ModelCheck({ language }: { language: Language }) {
  const t = useTranslation()
  const [rows, setRows] = useState<CheckRow[]>([])
  const request = useRef<AbortController | null>(null)
  useEffect(() => () => { request.current?.abort() }, [])
  const labels = [t('岗位备题 / Preparation'), t('逐题评分 / Answer review')]
  const states = { pending: t('待运行 / Queued'), running: t('运行中 / Running'), done: t('已通过 / Passed'), failed: t('未通过 / Failed') }

  async function run() {
    if (request.current) return
    const controller = new AbortController()
    request.current = controller
    const jd = t('策划校园活动，比较报名与到场数据，找出下一次可改进的环节。 / Plan campus events, compare registration and attendance, and identify what to improve next time.')
    const checks = [
      async () => {
        const result = await aiRequest<{ items: GeneratedPreparation[] }>('prepare/jd', language, {
          format: 'spoken-v2', recipe: 'role', role: t('活动运营 / Event operations'),
          company: t('校园活动团队 / Campus events team'), jd, round: '', interviewerRole: '',
          experiences: [], existingQuestions: [], history: [], jdAnalysis: [], expand: false,
        }, true, controller.signal)
        return [result.items[0].question, result.items[0].script].join('\n\n')
      },
      async () => {
        const question = t('你怎样判断活动的报名流程是否有效？ / How would you assess the event registration process?')
        const answer = t('我会按周比较报名人数和到场人数，再按报名渠道拆开看。 / I would compare weekly registrations and attendance, then break them down by acquisition channel.')
        const result = await aiRequest<{ scores: Record<ScoreDimension, number | null>; optimized: string; suggestions: string[] }>('review/score', language, {
          format: 'coached-v2', jd, question, answer,
        }, true, controller.signal)
        const marks = scoreDimensions.map(dim => t(scoreLabels[dim]) + ' ' + (result.scores[dim] ?? '—')).join(' · ')
        return [question, t('原回答 / Original answer') + '　' + answer, marks,
          t('改写 / Rewrite') + '　' + result.optimized, ...result.suggestions.slice(0, 1)].join('\n\n')
      },
    ]
    setRows(checks.map(() => ({ status: 'pending' })))
    function update(index: number, row: CheckRow) {
      if (!controller.signal.aborted) setRows(current => current.map((item, i) => i === index ? row : item))
    }
    try {
      for (const [index, check] of checks.entries()) {
        if (controller.signal.aborted) break
        update(index, { status: 'running' })
        try {
          const output = await check()
          update(index, { status: 'done', output })
        } catch (err) {
          if (controller.signal.aborted) break
          if (err instanceof Error && err.message === 'consent_cancelled') { setRows([]); break }
          update(index, { status: 'failed', error: aiError(err) })
        }
      }
    } finally { if (request.current === controller) request.current = null }
  }
  return <details className="model-check">
    <summary>{t('验证备题与评分 / Verify preparation and scoring')}</summary>
    <p className="meta">{t('让当前模型为活动运营岗位拟一道题，再点评一段回答。结果只在这里显示。 / Ask your model to draft one event operations question and review a short answer. Results appear here.')}</p>
    <button type="button" disabled={rows.some(row => row.status === 'running' || row.status === 'pending')} onClick={() => void run()}>{t('运行两项验证 / Run both checks')}</button>
    <div aria-live="polite">{rows.map((row, index) => <div key={index} className="check-result">
      <strong>{labels[index]}</strong> · {states[row.status]}
      {row.error && <p className="error">{t(row.error)}</p>}
      {row.output && <details><summary>{t('查看模型回答 / View model response')}</summary><p className="preserve">{row.output}</p></details>}
    </div>)}</div>
  </details>
}
