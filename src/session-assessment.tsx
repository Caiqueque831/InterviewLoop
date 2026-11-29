import { routeHref } from './site'
import { useEffect, useMemo, useRef, useState } from 'react'
import { Check, ChevronDown, MessageCircleQuestion, Search } from 'lucide-react'
import { aiError, aiRequest } from './ai'
import { useTranslation } from './locale'
import { useSampleMode } from './material-settings'
import type { Interview, LocalData, SessionAssessment } from './model'
import type { Save } from './prepare'
import { assessmentInput, fingerprint, findingGroups, findingsMatch, sampleSessionAnalysis, type SessionFindings } from './session-assessment-data'
import { displayTranscript } from './transcript'

const headings = {
  strengths: '表现好的地方 / What went well',
  losses: '明显失分点 / Where answers fell short',
  signals: '值得注意的信号 / Signals to notice',
}
const groupIcons = { strengths: Check, losses: Search, signals: MessageCircleQuestion }

export function EarlierSampleAssessment({ assessment }: { assessment: SessionAssessment }) {
  const t = useTranslation()
  return <section className="form"><h3>{t('已保存的整场判断 / Saved overall assessment')}</h3>
    {findingGroups.filter(group => assessment[group].length).map(group => <div key={group}><h4>{t(headings[group])}</h4>
      <ul>{assessment[group].map((finding, index) => <li key={index}>{finding.interpretation}{' '}
        <a href={'#record-' + finding.reviewId}>{t('查看依据 / View evidence')}</a></li>)}</ul></div>)}
  </section>
}

export function InterviewAssessment({ interview, data, save, aiAvailable }: {interview: Interview; data: LocalData; save: Save; aiAvailable: boolean}) {
  const t = useTranslation()
  const language = data.settings.reportLanguage
  const sampleMode = useSampleMode()
  const input = useMemo(() => assessmentInput(interview), [interview])
  const questions = useMemo(() => new Map(interview.review.filter(row => !row.archivedSampleReview).map((row, i) => [row.id, { question: row.question, number: i + 1 }])), [interview.review])
  const signature = useMemo(() => fingerprint(input), [input])
  const sample = useMemo(() => sampleMode ? sampleSessionAnalysis(interview, input, language, data.sources) : undefined, [sampleMode, interview, input, language, data.sources])
  const stored = interview.sessionAssessment
  const current = stored?.fingerprint === signature && findingsMatch(stored, input) ? stored : undefined
  // The local teaching result is deterministic, including when opening an older example.
  const shown = sample ?? current
  const request = useRef<AbortController | null>(null)
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')
  useEffect(() => {
    setBusy(false)
    setError('')
    return () => { request.current?.abort(); request.current = null }
  }, [interview.id, signature, language])

  function saveResult(result: SessionAssessment) {
    return save(latest => latest.settings.reportLanguage !== language ? latest : ({...latest, interviews: latest.interviews.map(row =>
      row.id === interview.id && fingerprint(assessmentInput(row)) === signature ? {...row, sessionAssessment: result} : row)}))
  }

  async function generate() {
    if (!input.turns.length || request.current || (!sample && !aiAvailable)) return
    const controller = new AbortController()
    request.current = controller
    setBusy(true)
    setError('')
    try {
      const result = sample ?? await aiRequest<SessionFindings>('review/overall', language, input, true, controller.signal)
      if (controller.signal.aborted) return
      if (!findingsMatch(result, input)) throw new Error('source_mismatch')
      const saved = await saveResult({...result, fingerprint: signature, language, ...(sample ? {sample: true} : {})})
      if (!saved && !controller.signal.aborted) setError('保存失败，请重试。 / Could not save. Please try again.')
    } catch (failure) {
      if (!controller.signal.aborted) setError(failure instanceof Error && failure.message === 'source_mismatch'
        ? '本次判断未能对应到已确认的问答。请重试，系统会重新核对引用。 / The findings could not be linked to the confirmed exchanges. Try again to check the evidence.'
        : aiError(failure))
    } finally {
      if (request.current === controller) { request.current = null; setBusy(false) }
    }
  }

  function openRecord(id: string) {
    let node: HTMLElement | null = document.getElementById('record-' + id)
    while (node) {
      if (node instanceof HTMLDetailsElement) node.open = true
      node = node.parentElement
    }
  }

  return <section className="card form interview-assessment" id="session-assessment" aria-labelledby="overall-assessment-title">
    <div className="assessment-heading">
      <div><h2 id="overall-assessment-title">{t('整场判断 / Overall interview assessment')}</h2>
        {input.turns.length > 0 && <p className="meta">{t(['依据 ' + input.turns.length + ' 组已确认的现场问答',
          'Based on ' + input.turns.length + (input.turns.length === 1 ? ' confirmed exchange' : ' confirmed exchanges')])}</p>}</div>
      <div className="actions assessment-controls">
        {(sample || current?.sample) && <small className="sample-status">{t('示例参考 / Sample assessment')}</small>}
        {input.turns.length > 0 && (!sample || !current?.sample || current.language !== language) && (sample || aiAvailable
          ? <button type="button" disabled={busy} className={shown ? undefined : 'primary'} onClick={generate}>
            {t(busy ? '正在整理整场判断… / Reviewing the interview…' : sample ? '保存示例判断 / Save sample assessment'
              : stored ? '更新整场判断 / Update assessment' : '生成整场判断 / Generate assessment')}</button>
          : <a href={routeHref('/settings')}>{t('连接 AI 生成整场判断 / Connect AI to generate an assessment')}</a>)}
      </div>
    </div>
    {error && <p role="alert" className="notice error">{t(error)}</p>}
    {input.turns.length ? <>
      {stored && !current && !sample && <p role="status">{t('问答或岗位信息已变更，请更新整场判断。 / The answers or role have changed. Update the assessment.')}</p>}
      {!sample && current?.language !== language && current && <p className="meta">{t('已保存的是另一语言的判断，可按当前语言更新。 / The saved assessment is in another language. Update it in the current language.')}</p>}
      {shown && <div className="session-findings">{findingGroups.map(group => {
        const Icon = groupIcons[group]
        return <section className={'finding-group ' + group} key={group} aria-labelledby={'finding-heading-' + group}>
          <h3 id={'finding-heading-' + group}><span className="finding-group-icon"><Icon aria-hidden="true" size={18}/></span>{t(headings[group])}</h3>
          {shown[group].length ? <ul className="finding-list">{shown[group].map((finding, index) => {
            const turn = questions.get(finding.reviewId)!
            const number = t(['第 ' + turn.number + ' 题', 'Question ' + turn.number])
            return <li className="session-finding" key={finding.reviewId + index}>
              <p>{finding.interpretation}</p>
              <details className="finding-evidence">
                <summary><ChevronDown size={15} aria-hidden="true"/>{number} · {t('查看依据 / View evidence')}</summary>
                <div className="finding-evidence-body">
                  <p><strong>{number}</strong> {displayTranscript(turn.question)}</p>
                  <figure><figcaption>{group === 'signals' ? t('面试官提问记录 / Recorded interviewer prompt') : t('候选人现场回答记录 / Recorded candidate answer')}</figcaption>
                    <blockquote>{finding.quote}</blockquote></figure>
                  <div className="finding-links">
                    <a href={'#record-' + finding.reviewId} onClick={() => openRecord(finding.reviewId)}>{t('查看完整问答 / Read full exchange')}</a>
                    <a href={'#review-' + finding.reviewId}>{t('前往逐题复盘 / Review this question')}</a>
                  </div>
                </div>
              </details>
            </li>
          })}</ul> : <p className="finding-empty">{t('现有问答不足以支持这项判断。 / The recorded exchanges do not support a finding here.')}</p>}
        </section>
      })}</div>}
    </> : <p className="meta">{t('确认至少一组包含现场回答的问答后，可查看整场表现与追问信号。 / Confirm an exchange with a candidate answer to review performance and follow-up signals.')}</p>}
  </section>
}
