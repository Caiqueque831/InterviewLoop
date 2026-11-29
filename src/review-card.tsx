import { routeHref } from './site'
import { useEffect, useRef, useState } from 'react'
import { Check, ChevronLeft, ChevronRight, Columns2, Copy, Pencil, RefreshCw } from 'lucide-react'
import { localizedReviewVersion, preferredReviewVersion } from './review-version'
import { aiError, aiRequest } from './ai'
import { confirmAction } from './confirmation'
import { useTranslation } from './locale'
import { id, type Action, type AnswerVersion, type Interview, type LocalData, type ReviewItem } from './model'
import type { Save } from './prepare'
import { personalReviewSources } from './review-sources'
import { sampleRoleIdForSource } from './resume-catalog'
import { appendReviewActions, isReverseReviewQuestion, rewriteConversation, rubricVersion, scoreLabels, tagLabels, withoutReviewItems } from './review-data'
import { isInterviewInvitation, isSelfIntroduction } from './review-direction'
import { displayTranscript } from './transcript'
import { ReportText } from './report-text'
import { sampleTranscriptContains } from './demo-data'
import { localizedSampleReview, sampleReviewExperiences } from './demo-ai'
import { sampleRecordingForTarget } from './sample-recordings'
import { useSampleMode } from './material-settings'

type Feedback = Omit<NonNullable<ReviewItem['feedback']>, 'language'>
type RewrittenAnswer = { optimized: string; basis?: 'documented' | 'inferred'; publicSources?: AnswerVersion['publicSources'] }
type Assessment = Feedback & { scores: NonNullable<ReviewItem['scores']>; evidence: string[]; tags: string[] }
type Props = {
  number?: number
  item: ReviewItem; interview: Interview; data: LocalData; save: Save; aiAvailable: boolean
  update: (change: (entry: Interview) => Interview) => Promise<boolean>
}

export function ReviewCard({ item, number, interview, data, save, update, aiAvailable }: Props) {
  const t = useTranslation()
  const language = data.settings.reportLanguage
  const examples = useSampleMode()
  const sameText = (left: string, right: string) => left.replace(/\s+/gu, '') === right.replace(/\s+/gu, '')
  const notes = data.sources.find(source => source.id === item.notesSourceId)
  const fromSampleTranscript = notes ? sampleTranscriptContains(notes.text, item) : item.sampleTranscript
  const recording = examples ? sampleRecordingForTarget(interview) : undefined
  const preset = Boolean(recording && fromSampleTranscript
    && recording.turns.some(row => sameText(item.question, row.question) && sameText(item.answer, row.answer)))
  const [busy, setBusy] = useState<'score' | 'optimize'>()
  const request = useRef<AbortController>(null)
  const scoreTitle = useRef<HTMLHeadingElement>(null)
  const scriptTitle = useRef<HTMLHeadingElement>(null)
  const focusResult = useRef<'score' | 'optimize' | null>(null)
  useEffect(() => () => request.current?.abort(), [])
  const [error, setError] = useState('')
  const [notice, setNotice] = useState('')
  const [editing, setEditing] = useState<string>()
  const editingSource = useRef<{ source: AnswerVersion; displayed: AnswerVersion }>(undefined)
  const [previewId, setPreviewId] = useState<string>()
  const [compareAnswer, setCompareAnswer] = useState(false)
  const comparing = compareAnswer && !!item.answer.trim()
  const [savingEdit, setSavingEdit] = useState(false)
  const editLock = useRef(false)
  const reverse = isReverseReviewQuestion(item)
  const originals = item.versions.filter(version => version.origin !== 'translated')
  const preferred = preferredReviewVersion(item)
  const originalVersion = originals.find(version => version.id === previewId) ?? preferred
  const page = originals.findIndex(version => version.id === originalVersion?.id)
  const referenceLocale = preset ? localizedSampleReview(item, language, originalVersion) : {}
  const feedback = item.localizedFeedback?.[language] ?? referenceLocale.feedback ?? item.feedback
  const optimized = localizedReviewVersion(item, originalVersion, language) ?? referenceLocale.version ?? originalVersion
  const ratings = Object.entries(scoreLabels).map(([key, label]) => {
    const value = item.scores?.[key as keyof typeof scoreLabels]
    return { key, label, value: typeof value === 'number' && Number.isInteger(value) && value >= 1 && value <= 5 ? value : null }
  })
  const rated = ratings.flatMap(row => row.value === null ? [] : [row.value])
  const mean = rated.length ? (rated.reduce((sum, value) => sum + value, 0) / rated.length).toFixed(1) : '—'

  useEffect(() => {
    const target = focusResult.current === 'score' ? scoreTitle.current
      : focusResult.current === 'optimize' ? scriptTitle.current : null
    if (!target) return
    target.focus({ preventScroll: true })
    target.scrollIntoView({ block: 'nearest' })
    focusResult.current = null
  }, [item.scores, optimized?.id])

  function saveItem(change: (current: ReviewItem, entry: Interview) => ReviewItem) {
    return update(entry => ({ ...entry, review: entry.review.map(row =>
      row.id === item.id && row.question === item.question && row.answer === item.answer ? change(row, entry) : row) }))
  }
  async function generate(mode: 'score' | 'optimize') {
    if (reverse || request.current) return
    const controller = new AbortController()
    request.current = controller
    setError('')
    setNotice('')
    const sample = preset
    const outputLanguage = language
    const input = { role: interview.role, jd: interview.jd, question: item.question, answer: item.answer,
      ...(item.direction || item.speaker ? { direction: 'interviewer' } : {}) }
    try {
      if (mode === 'optimize' && originalVersion) {
        const confirmed = await confirmAction(t('生成另一个版本？ / Generate another version?'), t('确认生成 / Generate version'),
          { description: t('生成后可以翻页对照，再选用想练习的一版。 / Use the arrows to compare drafts and choose one to practice.') })
        if (!confirmed || controller.signal.aborted) return
      }
      setBusy(mode)
      if (mode === 'score') {
        const { scores, evidence, tags, intent, strength, weaknesses, suggestions, missing } = await aiRequest<Assessment>(
          'review/score', outputLanguage, { ...input, format: 'assessment-v3' }, false, controller.signal, preset)
        controller.signal.throwIfAborted()
        focusResult.current = mode
        await saveItem(row => row.scores || !row.confirmed || isReverseReviewQuestion(row) ? row : { ...row, scores, evidence, tags, rubricVersion, sampleAssessment: preset || undefined,
          feedback: { language: outputLanguage, intent, strength, weaknesses, suggestions, missing }, localizedFeedback: undefined })
      } else {
        // An older sample turn may already have a live-model assessment. Keep its saved scores:
        // the prewritten improvement uses the matching local assessment, without uploading either version.
        const reference = sample ? await aiRequest<Assessment>('review/score', language, { ...input, format: 'assessment-v3' }, false, controller.signal, true) : undefined
        const coaching = reference ?? feedback
        const {resume, experiences} = sample && recording
          ? {resume:undefined, experiences:sampleReviewExperiences(recording, data.sources.find(source => sampleRoleIdForSource(source) === recording.id)?.text)}
          : personalReviewSources(data, interview, item)
        const conversation = rewriteConversation(interview, item)
        const rewriteInput = { ...input, format: 'spoken-review-v2', conversation: conversation.filter(turn =>
            !sample || recording?.turns.some(row => sameText(turn.question, row.question) && sameText(turn.answer, row.answer))),
          ...(!sample && isSelfIntroduction(item.question) && resume ? { introductionResume: resume.text } : {}),
          evidence: reference?.evidence ?? item.evidence.filter(quote => item.answer.includes(quote)), experiences,
          feedback: { intent: coaching?.intent ?? '', strength: coaching?.strength ?? '', weaknesses: coaching?.weaknesses ?? [],
            suggestions: coaching?.suggestions ?? [], missing: coaching?.missing ?? [] },
        }
        let result = await aiRequest<RewrittenAnswer>('review/optimize', outputLanguage, rewriteInput, Boolean(originalVersion), controller.signal, sample)
        if (sample) {
          // A changed transcript or résumé may unlock more offline answers. Try all available texts once.
          const existing = new Map(originals.filter(version => version.origin === 'generated' && version.sampleReference
            && version.language === outputLanguage).map(version => [version.text, version.id]))
          const first = result.optimized
          for (let variation = 1; existing.has(result.optimized); variation++) {
            result = await aiRequest<RewrittenAnswer>('review/optimize', outputLanguage, { ...rewriteInput, variation }, true, controller.signal, true)
            if (result.optimized === first) {
              setPreviewId(existing.get(first))
              setNotice('这个示例的参考稿都已保存，可翻页选择想练习的一版。 / All drafts for this example are saved. Use the arrows to choose one to practice.')
              return
            }
          }
        }
        controller.signal.throwIfAborted()
        if (typeof result.optimized !== 'string' || !result.optimized.trim()) throw new Error('output_format')
        const version: AnswerVersion = { id: id(), language: outputLanguage, sampleReference: sample || undefined,
          inferredReference: result.basis === 'inferred' || undefined, publicSources: result.publicSources, origin: 'generated', text: result.optimized, updatedAt: new Date().toISOString() }
        focusResult.current = mode
        const saved = await appendScript(version, originalVersion, (entry, row) =>
          entry.role === interview.role && entry.jd === interview.jd && JSON.stringify(rewriteConversation(entry, row)) === JSON.stringify(conversation))
        if (saved) setPreviewId(saved)
        else focusResult.current = null
      }
    } catch (failure) {
      if (!controller.signal.aborted) setError(aiError(failure))
    } finally {
      request.current = null
      if (!controller.signal.aborted) setBusy(undefined)
    }
  }
  async function appendScript(version: AnswerVersion, base?: AnswerVersion, contextMatches?: (entry: Interview, row: ReviewItem) => boolean) {
    let storedId: string | undefined
    const saved = await saveItem((row, entry) => {
      if ((contextMatches && !contextMatches(entry, row)) || row.confirmed === false || isReverseReviewQuestion(row)
        || (base ? !row.versions.some(v => v.id === base.id && v.text === base.text) : !row.scores)) return row
      if (version.sampleReference && version.origin === 'generated') {
        const duplicate = row.versions.find(prior => prior.sampleReference && prior.origin === 'generated'
          && prior.text === version.text && prior.language === version.language)
        if (duplicate) { storedId = duplicate.id; return row }
      }
      const current = preferredReviewVersion(row)
      storedId = version.id
      const selectNew = !current || (version.origin === 'edited' && current.id === base?.id)
      return { ...row, versions: [...row.versions, version], preferredVersionId: selectNew ? version.id : current.id }
    })
    if (!saved) setError('未能保存逐字稿，请重试。 / Could not save the script. Please try again.')
    else if (!storedId) setError('这组问答已更新，请核对后再试。 / This exchange has changed. Check it and try again.')
    return saved ? storedId : undefined
  }
  function startEdit() {
    if (!originalVersion || !optimized) return
    setPreviewId(originalVersion.id)
    editingSource.current = { source: originalVersion, displayed: optimized }
    setEditing(optimized.text)
  }
  async function saveScript() {
    const base = editingSource.current?.source
    const edited = editingSource.current?.displayed
    if (!base || !edited || !editing?.trim() || editLock.current) return
    if (editing.trim() === edited.text.trim()) { setEditing(undefined); return }
    editLock.current = true
    setSavingEdit(true)
    setError('')
    const version: AnswerVersion = { id: id(), language: edited.language, sourceVersionId: base.id, sampleReference: base.sampleReference,
      inferredReference: base.inferredReference, publicSources: base.publicSources, origin: 'edited', text: editing.trim(),
      updatedAt: new Date().toISOString() }
    try {
      if (await appendScript(version, base)) { setPreviewId(version.id); setEditing(undefined) }
    } catch { setError('未能保存逐字稿，请重试。 / Could not save the script. Please try again.') }
    finally { editLock.current = false; setSavingEdit(false) }
  }
  async function chooseVersion() {
    if (!originalVersion) return
    let found = false
    setError('')
    try {
      const saved = await saveItem(row => {
        found = row.versions.some(v => v.id === originalVersion.id && v.origin !== 'translated')
        return found ? { ...row, preferredVersionId: originalVersion.id } : row
      })
      if (saved && found) { setPreviewId(undefined); return }
    } catch { /* Keep the viewed version available for another attempt. */ }
    setError('未能选用此版本，请重试。 / Could not select this version. Please try again.')
  }

  return <article id={'review-' + item.id} className="experience review-question" tabIndex={-1}>
    <div className="review-question-heading"><h3>{number && <span className="review-question-number">{t(['第 ' + number + ' 题', 'Question ' + number])}</span>}{displayTranscript(item.questionTranslations?.[language] ?? item.question)}</h3>
      {reverse && <span className="review-reference-label">{t('候选人反问 / Candidate question')}</span>}
    </div>
    {reverse && item.answer.trim() && <div className="review-exchange">
      <h4>{isInterviewInvitation(item.question) ? t('向面试官提出的问题 / Question asked by the candidate') : t('面试官的回应 / Interviewer’s reply')}</h4>
      <p className="preserve">{displayTranscript(item.answer)}</p></div>}
    {!reverse && (!item.confirmed || !item.answer.trim()) && <form className="form" onSubmit={async event => {
      event.preventDefault()
      const fields = new FormData(event.currentTarget)
      const question = String(fields.get('question') ?? '').trim(), answer = String(fields.get('answer') ?? '').trim()
      if (!question || !answer) return
      if (question === item.question && answer === item.answer) {
        await saveItem(row => ({ ...row, confirmed: true }))
        return
      }
      await save(current => {
        const original = current.interviews.find(entry => entry.id === interview.id)?.review.find(row => row.id === item.id)
        if (!original || original.question !== item.question || original.answer !== item.answer) return current
        const cleaned = withoutReviewItems(current, new Set([item.id]))
        return { ...cleaned, interviews: cleaned.interviews.map(entry => entry.id !== interview.id ? entry : { ...entry,
          review: entry.review.map(row => row.id !== item.id ? row : { ...row, question, answer, confirmed: true,
            questionTranslations: undefined, scores: undefined, rubricVersion: undefined, coverage: undefined,
            matchedPrepItemId: undefined, selfAssessment: undefined, feedback: undefined, localizedFeedback: undefined,
            practiceDone: undefined, sampleAssessment: undefined, evidence: [], tags: undefined, preferredVersionId: undefined, versions: [] }),
        }) }
      })
    }}>
      <label>{t('核对问题 / Verify question')}<textarea name="question" required rows={2} defaultValue={displayTranscript(item.question)}/></label>
      <label>{t('现场回答 / Interview answer')}<textarea name="answer" required rows={3} defaultValue={displayTranscript(item.answer)}/></label>
      <button className="primary">{t('确认问答 / Confirm Q&A')}</button>
    </form>}
    {!reverse && item.confirmed && item.answer.trim() && !item.scores && (aiAvailable || preset
      ? <button className="primary" disabled={!!busy} onClick={() => generate('score')}>
        {preset ? t('查看示例评分 / View sample scores') : t('获取 AI 评分 / Get AI scores')}</button>
      : <a href={routeHref('/settings')}>{examples ? t('连接模型，评估调整后的材料 / Connect a model to assess the revised materials')
        : t('连接模型，获取 AI 评分 / Connect a model to get AI scores')}</a>)}
    {!reverse && item.scores && <section className="review-score-panel" aria-labelledby={'score-title-' + item.id}>
      <header className="review-score-head">
        <div className="review-mean"><span>{t('维度均分 / Mean score')}</span><strong>{mean}<small> / 5</small></strong></div>
        <div><h4 id={'score-title-' + item.id} ref={scoreTitle} tabIndex={-1}>{item.sampleAssessment ? t('示例参考评分 / Sample assessment') : t('AI 参考评分 / AI reference scores')}</h4>
          <p>{t('1 明显不足 · 3 基本满足 · 5 充分满足 / 1 clearly insufficient · 3 adequate · 5 fully meets')}</p></div>
      </header>
      <dl className="review-ratings">{ratings.map(({ key, label, value }) => <div key={key} data-axis={key}>
        <dt>{t(label)}</dt>
        <dd><span className="review-score-track" aria-hidden="true"><i style={{ width: (value ?? 0) * 20 + '%' }} /></span>
          <span className="review-score-number">{value ?? <><span aria-hidden="true">—</span><span className="visually-hidden">{t('未评分 / Not scored')}</span></>}</span></dd>
      </div>)}</dl>
      {feedback?.intent && <div className="review-intent"><h4>{t('面试官为什么问这道题 / What the interviewer is testing')}</h4><p>{feedback.intent}</p></div>}
      {!!item.evidence.length && <div className="review-score-evidence"><h4>{t('原文证据 / Source evidence')}</h4>
        <blockquote>{displayTranscript(item.evidence[0])}</blockquote>
        {item.evidence.length > 1 && <details><summary>{t('更多原文摘录 / More excerpts')}</summary>
          {item.evidence.slice(1).map((quote, index) => <blockquote key={index}>{displayTranscript(quote)}</blockquote>)}</details>}
      </div>}
      {feedback && <div className="review-coaching">
        {feedback.strength && <div><h4>{t('回答中的亮点 / What worked')}</h4><p>{feedback.strength}</p></div>}
        {!!feedback.weaknesses?.length && <div><h4>{t('主要不足 / Main gaps')}</h4><ul>{feedback.weaknesses.map((text, index) => <li key={index}>{text}</li>)}</ul></div>}
        {!!feedback.suggestions?.length && <ReviewSuggestions item={item} interview={interview} data={data} save={save} suggestions={feedback.suggestions}/>}
      </div>}
    </section>}
    {!reverse && item.scores && !optimized && (aiAvailable || preset
      ? <button type="button" className="primary" disabled={!!busy} onClick={() => generate('optimize')}>{preset ? t('查看示例优化稿 / View sample improvement') : t('AI 优化回答 / Optimize answer with AI')}</button>
      : <a href={routeHref('/settings')}>{t('连接模型，优化回答 / Connect a model to optimize your answer')}</a>)}
    {!reverse && optimized && <section className="review-script" data-comparing={comparing}>
      <header className="review-script-heading">
        <h4 ref={scriptTitle} tabIndex={-1}>{t('优化回答逐字稿 / Optimized spoken answer')}</h4>
        <div className="review-script-controls">
          {!!item.answer.trim() && <button type="button" className="review-compare-toggle" aria-pressed={compareAnswer}
            aria-controls={'review-reading-' + item.id} onClick={() => setCompareAnswer(current => !current)}>
            <Columns2 aria-hidden="true" size={16}/>{t('对照现场回答 / Compare with original')}</button>}
          {originals.length > 1 && <nav className="script-pages" aria-label={t('逐字稿版本 / Script versions')}>
            <button type="button" aria-label={t('上一个版本 / Previous version')} disabled={page <= 0 || editing !== undefined || !!busy}
              onClick={() => { setPreviewId(originals[page - 1].id); setNotice('') }}><ChevronLeft aria-hidden="true" size={17}/></button>
            <span aria-live="polite">{page + 1} / {originals.length}</span>
            <button type="button" aria-label={t('下一个版本 / Next version')} disabled={page >= originals.length - 1 || editing !== undefined || !!busy}
              onClick={() => { setPreviewId(originals[page + 1].id); setNotice('') }}><ChevronRight aria-hidden="true" size={17}/></button>
          </nav>}
        </div>
      </header>
      <div className="review-manuscript" data-script-language={optimized.language}>
        {originals.length > 1 && <div className="review-version-choice">
          {preferred?.id === originalVersion?.id ? <span className="chosen-script"><Check aria-hidden="true" size={15}/>{t('已选用此版 / Selected for practice')}</span>
            : <button type="button" disabled={editing !== undefined || !!busy} onClick={chooseVersion}>{t('选用此版 / Use this version')}</button>}
          {originalVersion?.origin === 'edited' && <small>{t('手动编辑 / Edited draft')}</small>}
        </div>}
        {optimized.language !== language && <span className="review-reference-label">{optimized.language === 'zh'
          ? t('原稿语言 · 中文 / Original script in Chinese') : t('原稿语言 · 英文 / Original script in English')}</span>}
        {originalVersion?.inferredReference && <span className="review-reference-label">{t('推断性参考稿 · 请确认理由符合你的实际经历 / Inferred reference answer · Check that the rationale fits your experience')}</span>}
        {originalVersion?.sampleReference && <span className="review-reference-label">{originalVersion.origin === 'edited'
          ? t('基于示例编辑 / Edited from the sample') : t('示例参考 / Sample reference')}</span>}
        <div id={'review-reading-' + item.id} className="review-reading">
          {comparing && <div className="review-reading-original">
            <h5>{t('现场回答 / Interview answer')}</h5>
            <ReportText text={displayTranscript(item.answer)}/>
          </div>}
          <div className="review-reading-draft">
            {comparing && <h5>{t('当前优化稿 / Current draft')}</h5>}
            {editing !== undefined ? <textarea className="review-script-field" aria-label={t('优化回答逐字稿 / Optimized spoken answer')} autoFocus
              rows={Math.min(14, Math.max(5, Math.ceil(editing.length / 65)))} value={editing} onChange={event => setEditing(event.target.value)}/>
              : <ReportText text={optimized.text} language={optimized.language}/>}
          </div>
        </div>
      </div>
      {editing !== undefined ? <div className="actions"><button type="button" className="primary" disabled={savingEdit || !editing.trim()} onClick={saveScript}>{t('保存 / Save')}</button>
          <button type="button" disabled={savingEdit} onClick={() => setEditing(undefined)}>{t('取消 / Cancel')}</button></div>
        : <>
          {Boolean(originalVersion?.publicSources?.length) && <aside className="market-sources">
            <strong>{t('市场资料 / Market sources')}</strong>
            <ul>{originalVersion?.publicSources?.filter(source => /^https:\/\//i.test(source.url)).map(source =>
              <li key={source.url}><a href={source.url} target="_blank" rel="noopener noreferrer">{source.title}</a></li>)}</ul>
          </aside>}
          <div className="actions"><button type="button" disabled={!!busy} onClick={startEdit}><Pencil aria-hidden="true" size={15}/>{t('编辑逐字稿 / Edit script')}</button>
            <button type="button" onClick={async () => {
              try { await navigator.clipboard.writeText(optimized.text); setNotice('已复制 / Copied') } catch { setError('复制失败 / Copy failed') }
            }}><Copy aria-hidden="true" size={15}/>{t('复制 / Copy')}</button>
            {(preset || aiAvailable) && item.scores && <button type="button" disabled={!!busy} onClick={() => generate('optimize')}><RefreshCw aria-hidden="true" size={15}/>{t('重新生成逐字稿 / Regenerate script')}</button>}</div>
          </>}
    </section>}
    {busy && <p role="status">{busy === 'score' ? t('正在分析回答… / Assessing your answer…') : t('正在生成优化逐字稿… / Drafting the optimized answer…')}</p>}
    {error && <p className="notice error" role="alert">{t(error)}</p>}
    {notice && <p role="status">{t(notice)}</p>}
  </article>
}

function ReviewSuggestions({ item, interview, data, save, suggestions }: Pick<Props, 'item' | 'interview' | 'data' | 'save'> & { suggestions: string[] }) {
  const t = useTranslation()
  const language = data.settings.reportLanguage
  const [saving, setSaving] = useState(false)
  const [failed, setFailed] = useState(false)
  const tasks = data.actions.filter(task => task.reviewItemId === item.id)
  const entries = suggestions.flatMap((text, index) => {
    const original = item.feedback?.suggestions[index]?.trim() || text.trim()
    if (!original || suggestions.some((prior, i) => i < index && (item.feedback?.suggestions[i]?.trim() || prior.trim()) === original)) return []
    const translations = Object.values(item.localizedFeedback ?? {}).flatMap(value => value?.suggestions[index] ?? [])
    const names = new Set([original, text.trim(), ...translations])
    const matches = (task: Action) => task.reviewItemId === item.id && [task.text, ...Object.values(task.translations ?? {})].some(value => names.has(value.trim()))
    return [{ original, text: text.trim(), matches }]
  })
  async function toggle(entry: typeof entries[number], checked: boolean) {
    setFailed(false)
    setSaving(true)
    try {
      const saved = await save(current => {
        if (!checked) return { ...current, actions: current.actions.filter(task => !entry.matches(task)) }
        if (current.actions.some(entry.matches)) return current
        const task: Action = { id: id(), reviewItemId: item.id, text: entry.original,
          generatedLanguage: item.feedback?.language ?? language,
          translations: { [item.localizedFeedback?.[language] ? language : item.feedback?.language ?? language]: entry.text },
          tag: item.tags?.find(key => Object.hasOwn(tagLabels, key)) ?? '', evidence: item.evidence, done: false }
        return appendReviewActions(current, interview.id, item, [task])
      })
      setFailed(!saved)
    } catch { setFailed(true) } finally { setSaving(false) }
  }
  return <div className="review-suggestions"><h4>{t('改进建议 / Suggestions')}</h4>
    <p className="meta">{t('勾选要加入练习清单的建议。 / Select suggestions to add to your practice list.')}</p>
    {entries.map(entry => <label key={entry.original} className="review-suggestion">
      <input type="checkbox" disabled={saving} checked={tasks.some(entry.matches)} onChange={event => toggle(entry, event.target.checked)}/>
      <span>{entry.text}</span></label>)}
    {tasks.length > 0 && <a href={routeHref('/insights#practice-actions')}>{t('查看练习清单 / View practice list')}</a>}
    {failed && <p role="alert">{t('未能保存练习清单，请重试。 / Could not save your practice list. Please try again.')}</p>}
  </div>
}
