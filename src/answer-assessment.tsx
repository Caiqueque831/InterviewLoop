import { routeHref } from './site'
import { useId, useState, type FormEvent } from 'react'
import { selfRubricVersion } from './ability-data'
import { useTranslation } from './locale'
import { scoreDimensions, type ReviewItem, type ScoreDimension } from './model'
import { isReverseReviewQuestion, scoreLabels } from './review-data'
import './answer-assessment.css'

const levels = [1, 2, 3, 4, 5]
const anchors: Record<ScoreDimension, readonly [string, string, string]> = {
  relevance: ['偏离了提问 / Goes off topic', '回答了主要问题 / Answers the main question', '直接回应每个要点 / Addresses every part directly'],
  structure: ['要点顺序难辨 / Points are hard to follow', '能看出主要步骤 / Main steps are clear', '结论、行动和结果衔接清楚 / Conclusion, actions and result connect'],
  evidence: ['只有笼统判断 / Makes a general claim', '给出一个具体事例 / Gives a concrete example', '用具体行动和结果支撑判断 / Backs the claim with actions and results'],
  roleFit: ['未提及岗位要求 / Leaves the role unmentioned', '联系到一项岗位要求 / Connects to one role requirement', '说明经验如何用于岗位任务 / Shows how experience applies to the work'],
  clarity: ['关键意思难辨 / The main message is unclear', '能听懂主要意思 / The main point comes through', '措辞具体，重点容易复述 / Precise wording makes the point easy to retell'],
}

type SelfAssessment = NonNullable<ReviewItem['selfAssessment']>
type Scores = SelfAssessment['scores']

export function AnswerAssessment({ item, interviewId, saveAssessment }: {
  item: ReviewItem; interviewId: string; saveAssessment: (assessment?: SelfAssessment) => Promise<boolean>
}) {
  const t = useTranslation()
  const groupId = useId()
  const [editing, setEditing] = useState(false)
  const [draft, setDraft] = useState<Scores>()
  const [saving, setSaving] = useState(false)
  const [failed, setFailed] = useState(false)
  const [savedNotice, setSavedNotice] = useState(false)
  if (!item.confirmed || !item.answer.trim() || isReverseReviewQuestion(item)) return null

  const saved: Scores = {}
  if (item.selfAssessment?.rubricVersion === selfRubricVersion) {
    for (const dimension of scoreDimensions) {
      const score = item.selfAssessment.scores?.[dimension]
      if (typeof score === 'number' && levels.includes(score)) saved[dimension] = score
    }
  }
  const savedDimensions = scoreDimensions.filter(dimension => saved[dimension] !== undefined)
  const scores = draft ?? saved
  const hasDraft = scoreDimensions.some(dimension => scores[dimension] !== undefined)
  const analysis = new URLSearchParams({source: 'self', interview: interviewId, item: item.id})

  function choose(dimension: ScoreDimension, value?: number) {
    const next = { ...scores }
    if (value === undefined) delete next[dimension]
    else next[dimension] = value
    setDraft(next)
    setFailed(false)
  }

  async function submit(event: FormEvent) {
    event.preventDefault()
    if (saving || (!hasDraft && !savedDimensions.length)) return
    setSaving(true)
    setFailed(false)
    try {
      const stored = await saveAssessment(hasDraft ? { scores: { ...scores }, rubricVersion: selfRubricVersion } : undefined)
      if (stored) {
        setDraft(undefined)
        setEditing(false)
        setSavedNotice(true)
      } else setFailed(true)
    } catch {
      setFailed(true)
    } finally {
      setSaving(false)
    }
  }

  return <section className="answer-assessment" aria-label={t('我的自评 / My self-assessment')}>
    {savedDimensions.length > 0 && !editing && <>
      <h4>{t('我的自评 / My self-assessment')}</h4>
      <dl className="assessment-saved">{savedDimensions.map(dimension => <div key={dimension}>
        <dt>{t(scoreLabels[dimension])}</dt><dd>{saved[dimension]}<small> / 5</small></dd>
      </div>)}</dl>
    </>}
    {!editing ? <div className="actions">
      <button type="button" aria-expanded={false} onClick={() => { setEditing(true); setFailed(false); setSavedNotice(false) }}>
        {savedDimensions.length ? t('修改自评 / Edit self-assessment') : t('给这次回答做自评 / Rate my answer')}</button>
      {savedDimensions.length > 0 && <a href={routeHref('/insights?' + analysis + '#ability-profile')}>{t('查看本场能力分析 / View skills for this interview')}</a>}
      {savedNotice && <span role="status" className="meta">{savedDimensions.length ? t('自评已保存 / Self-assessment saved') : t('自评已清空 / Self-assessment cleared')}</span>}
    </div> : <form className="assessment-editor" onSubmit={submit}>
      <h4>{t('给这次回答做自评 / Rate my answer')}</h4>
      <p className="meta">{t('对照现场回答，选择想评价的维度。 / Choose the dimensions you want to rate using your recorded answer.')}</p>
      <blockquote className="assessment-source">{item.answer.length > 140 ? item.answer.slice(0, 140) + '…' : item.answer}
        {item.answer.length > 140 && <> <a href={'#original-answer-' + item.id}>{t('查看完整回答 / Read full answer')}</a></>}</blockquote>
      {scoreDimensions.map(dimension => <fieldset key={dimension} className="assessment-dimension" disabled={saving}>
        <legend>{t(scoreLabels[dimension])}</legend>
        <div className="assessment-controls">
          <div className="assessment-levels">{levels.map(level => <label key={level}>
            <input type="radio" name={groupId + dimension} checked={scores[dimension] === level} value={level}
              aria-describedby={groupId + dimension + '-anchors'} onChange={() => choose(dimension, level)} />
            <span>{level}</span>
          </label>)}</div>
          <button type="button" className="assessment-clear" disabled={scores[dimension] === undefined}
            aria-label={t('清空 / Clear') + ' · ' + t(scoreLabels[dimension])} onClick={() => choose(dimension)}>{t('清空 / Clear')}</button>
        </div>
        <div className="assessment-anchors" id={groupId + dimension + '-anchors'}>{anchors[dimension].map((anchor, index) =>
          <span key={index}><b>{index * 2 + 1}</b> {t(anchor)}</span>)}</div>
      </fieldset>)}
      {failed && <p className="error" role="alert">{t('自评保存失败，当前选择已保留。请重试。 / Could not save. Your selections are still here. Try again.')}</p>}
      <div className="actions"><button className="primary" disabled={saving || (!hasDraft && !savedDimensions.length)}>{t('保存自评 / Save self-assessment')}</button>
        <button type="button" disabled={saving} onClick={() => { setDraft(undefined); setEditing(false); setFailed(false) }}>{t('取消 / Cancel')}</button></div>
    </form>}
  </section>
}
