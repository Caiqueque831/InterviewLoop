import { useEffect, useRef, useState, type FormEvent } from 'react'
import { ArrowDown, Check, FileText, FileUp, MessagesSquare, PencilLine } from 'lucide-react'
import { aiError, aiRequest } from './ai'
import { importDocument, maxText, validateText } from './import'
import { useTranslation } from './locale'
import { id, type Interview, type LocalData, type ReviewItem, type SourceDocument } from './model'
import type { Save } from './prepare'
import { isReverseReviewQuestion } from './review-data'
import { DirectionField, RecordedQuestions } from './review-records'
import { ReviewCard } from './review-card'
import { sampleTranscriptContains } from './demo-data'
import { sampleRecordingForTarget } from './sample-recordings'
import { recordedTranscript } from './recorded-transcript'
import { useSampleMode } from './material-settings'
import { joinTranscriptTurns, splitLabelledTranscript, transcriptPages, type ParsedQuestion, type TurnSlice } from './transcript'
import { EarlierSampleAssessment, InterviewAssessment } from './session-assessment'
import './review-score.css'

export function ReviewWorkspace({ interview, data, save, aiAvailable = true }: {
  interview: Interview; data: LocalData; save: Save; aiAvailable?: boolean
}) {
  const t = useTranslation()
  const language = data.settings.reportLanguage
  const sample = useSampleMode()
  const example = sample ? sampleRecordingForTarget(interview) : undefined
  const sampleTranscript = example?.text ?? ''
  const sampleSourceId = interview.id + '-notes'
  const storedIds = interview.reviewSourceIds ?? []
  const sourceDocuments = storedIds.map(sourceId => data.sources.find(source => source.id === sourceId))
    .filter((source): source is SourceDocument => Boolean(source))
  const lastNotes = sourceDocuments.at(-1)
  const activeQuestions = interview.review.filter(row => !row.archivedSampleReview)
  const earlierQuestions = interview.review.filter(row => row.archivedSampleReview)
  useEffect(() => {
    if (typeof window === 'undefined') return
    function revealLinkedReview() {
      const key = window.location?.hash?.slice(1) ?? ''
      if (!/^(?:review-|record-)/u.test(key)) return
      const target = document.getElementById(key)
      if (!target) return
      let disclosure = target.closest('details')
      let revealed = false
      while (disclosure) {
        if (!disclosure.open) { disclosure.open = true; revealed = true }
        disclosure = disclosure.parentElement?.closest('details') ?? null
      }
      if (revealed) target.scrollIntoView({ block:'start' })
    }
    revealLinkedReview()
    window.addEventListener('hashchange', revealLinkedReview)
    return () => window.removeEventListener('hashchange', revealLinkedReview)
  }, [interview.id, interview.review.length])
  const [paste, setPaste] = useState(() => sample ? lastNotes?.text ?? (interview.review.length ? '' : sampleTranscript) : '')
  const [draft, setDraft] = useState<SourceDocument>()
  const [parsed, setParsed] = useState<ParsedQuestion[]>()
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')
  const [pagesDone, setPagesDone] = useState('')
  const [fileSaveFailed, setFileSaveFailed] = useState(false)
  const [adding, setAdding] = useState(false)
  const [manualOpened, setManualOpened] = useState(false)
  const manualForm = useRef<HTMLFormElement>(null)
  const parsing = useRef(false)
  const alreadyExtracted = sample && !draft && sourceDocuments.some(source =>
    source.text === paste && interview.review.some(row => row.notesSourceId === source.id))

  function update(transform: (current: Interview) => Interview) {
    return save(current => ({ ...current, interviews: current.interviews.map(entry =>
      entry.id === interview.id ? transform(entry) : entry) }))
  }

  async function fileInput(file: File) {
    if (parsing.current) return
    parsing.current = true
    setBusy(true)
    setError('')
    setFileSaveFailed(false)
    try {
      const source = await importDocument(file, true)
      setDraft(source)
      setPaste('')
      setParsed(undefined)
      await extract(source)
    } catch {
      setError('无法读取纪要。请使用 10 MB 以内的 PDF、DOCX、TXT，或粘贴可选择的文字。 / Could not read the notes. Use a PDF, DOCX or TXT file up to 10 MB, or paste text.')
    } finally {
      setBusy(false)
      parsing.current = false
    }
  }

  function currentSource() {
    if (draft || !paste.trim()) return draft
    const text = validateText(paste)
    const original = sample && text.trim() === sampleTranscript.trim()
    const saved = sourceDocuments.find(source => source.text === text || original && source.text.trim() === text.trim())
    if (saved) return saved
    const seedIdAvailable = original && !data.sources.some(source => source.id === sampleSourceId)
    return { id: seedIdAvailable ? sampleSourceId : id(), kind: 'paste' as const,
      name: original ? example?.name ?? '' : '', text }
  }

  async function extract(source: SourceDocument) {
    try {
      const labelled = splitLabelledTranscript(source.text)
      if (labelled) { setParsed(labelled); return }
      if (sample && !aiAvailable) {
        setError('请在示例对话中以「面试官：」和「候选人：」标记问答，再整理纪要。 / Label the turns Q: and A: to extract your edited example locally.')
        return
      }
      if (!aiAvailable) {
        setError('这份逐字稿需要 AI 识别。可连接模型，或在问答前标注 Q: 和 A: 后再次整理。 / Connect a model for this transcript, or mark the turns with Q: and A: and try again.')
        return
      }
      const { segments, pages } = transcriptPages(source.text)
      const windows: { offset: number; turns: TurnSlice[] }[] = []
      for (const [index, page] of pages.entries()) {
        setPagesDone(pages.length > 1 ? ' · ' + (index + 1) + ' / ' + pages.length : '')
        const { offset, ...window } = page
        const output = await aiRequest<{ turns: TurnSlice[] }>('review/parse', language, { format: 'segments-v2', ...window })
        windows.push({ offset, turns: output.turns })
      }
      setParsed(joinTranscriptTurns(source.text, segments, windows))
    } catch (failure) {
      setError(aiError(failure))
    } finally { setPagesDone('') }
  }

  async function parse(source = currentSource()) {
    if (!source || parsing.current) return
    parsing.current = true
    setDraft(source)
    if (source.kind === 'paste') setPaste(source.text)
    setParsed(undefined)
    setBusy(true)
    setError('')
    try { await extract(source) } finally { setBusy(false); parsing.current = false }
  }

  async function confirmNotes(textOnly = false) {
    const input = currentSource()
    const source = textOnly && input ? { ...input, originalBase64: undefined } : input
    if (!source || !parsed?.length || parsing.current) return
    const items = recordedTranscript(source, parsed, sample, interview.id)
    parsing.current = true
    setBusy(true)
    try {
      const saved = await save(current => {
        const target = current.interviews.find(entry => entry.id === interview.id)
        if (!target || target.review.some(row => row.notesSourceId === source.id || (sample && source.text.trim() === sampleTranscript.trim() && row.sampleTranscript && !row.archivedSampleReview && sampleTranscriptContains(source.text, row)))) return current
        const sources = current.sources.some(entry => entry.id === source.id) ? current.sources : [...current.sources, source]
        return { ...current, sources, interviews: current.interviews.map(entry => entry.id !== interview.id ? entry : { ...entry,
          review: [...entry.review, ...items], reviewSourceIds: [...new Set([...(entry.reviewSourceIds ?? []), source.id])],
        }) }
      })
      if (!saved) {
        setFileSaveFailed(Boolean(input?.originalBase64))
        return
      }
      setFileSaveFailed(false)
      setDraft(undefined)
      setParsed(undefined)
      setPaste(sample ? source.text : '')
      if (typeof window !== 'undefined') window.requestAnimationFrame?.(() =>
        document.getElementById('session-assessment')?.scrollIntoView({ block: 'start' }))
    } finally { setBusy(false); parsing.current = false }
  }

  async function addManual(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    const fields = new FormData(event.currentTarget)
    const field = (name: string) => String(fields.get(name) ?? '').trim()
    if (!field('question')) return
    const direction = field('direction')
    const item: ReviewItem = {
      id: id(), question: field('question'), answer: field('answer'), evidence: [], versions: [],
      direction: direction === 'candidate' || direction === 'interviewer' ? direction : undefined,
    }
    item.confirmed = Boolean(item.answer) || isReverseReviewQuestion(item)
    if (await update(current => ({ ...current, review: [...current.review, item] }))) {
      manualForm.current?.reset()
      setAdding(false)
    }
  }

  function reviewCards(rows: ReviewItem[]) {
    return rows.map((item, index) => <ReviewCard key={item.id + language} number={index + 1} item={item} interview={interview} data={data}
      save={save} aiAvailable={aiAvailable} update={update}/>)
  }
  const recording = <section key="recording" className="card form review-recording">
      <header className="record-intro">
        <div className="record-heading"><span className="record-heading-icon"><MessagesSquare aria-hidden="true" size={23}/></span><h2>{t('记录面试问答 / Record the interview')}</h2></div>
        {interview.review.length > 0 && <a href="#review-question-list">{t('逐题复盘 / Review by question')}<ArrowDown aria-hidden="true" size={16}/></a>}
      </header>
      <div className="record-methods" role="group" aria-label={t('记录方式 / Recording method')}>
        <button type="button" aria-pressed={!adding} onClick={() => setAdding(false)}><FileText aria-hidden="true" size={16}/>{t('从逐字稿整理 / From transcript')}</button>
        <button type="button" disabled={busy} aria-pressed={adding} onClick={() => { setManualOpened(true); setAdding(true) }}><PencilLine aria-hidden="true" size={16}/>{t('手动添加问答 / Add Q&A manually')}</button>
      </div>
      <div className="record-compose" hidden={adding}>
        {sample && !lastNotes && !interview.review.length && <p className="meta">{t('示例纪要已填入下方，可编辑后按问答拆分。 / The example transcript is ready to edit and split into questions and answers.')}</p>}
        {draft && draft.kind !== 'paste' ? <p className="transcript-file"><strong>{draft.name}</strong> · {draft.text.length.toLocaleString(language === 'zh' ? 'zh-CN' : 'en-US')} {t('字符 / characters')}
          <button type="button" disabled={busy} onClick={() => { setDraft(undefined); setParsed(undefined); setFileSaveFailed(false); setError('') }}>{t('移除文件 / Remove file')}</button></p>
          : <label>{t('粘贴逐字稿 / Paste transcript')}<textarea value={paste} maxLength={maxText} rows={6} disabled={busy}
            placeholder={t('把面试对话粘贴到这里，可保留 Q 和 A 标记。 / Paste the interview conversation here. You can keep Q and A labels.')}
            onChange={event => { setPaste(event.target.value); setDraft(undefined); setParsed(undefined); setFileSaveFailed(false); setError('') }} /></label>}
        <div className="actions transcript-actions">
          {!parsed?.length && !alreadyExtracted && <button type="button" className="primary" disabled={busy || !(draft || paste.trim())} onClick={() => parse()}>
            {t('整理为问答 / Extract Q&A')}</button>}
          <label className="upload-transcript"><FileUp aria-hidden="true" size={16}/>{t('上传文件 / Upload file')}
            <input type="file" accept=".pdf,.docx,.txt" disabled={busy} onChange={event => {
              const file = event.currentTarget.files?.[0]; event.currentTarget.value = ''
              if (file) void fileInput(file)
            }} /></label>
          <small className="meta">PDF · DOCX · TXT</small>
        </div>
        {alreadyExtracted && <div className="transcript-imported"><Check aria-hidden="true" size={15}/>{t('这份逐字稿已整理为问答 / This transcript has been recorded')}</div>}
        {error && <p role="alert" className="notice error">{t(error)}</p>}
        {busy && <p role="status">{t('正在处理逐字稿… / Processing transcript…')}{pagesDone}</p>}
        {parsed && <div className="editor form">
          {parsed.length ? <><h3>{t('核对问答 / Check the extracted Q&A')} · {parsed.length}</h3>
            {parsed.map((entry, index) => <details className="review-check" key={index}><summary>{entry.question || t('问题 / Question')}</summary>
              <div className="form"><label>{t('问题 / Question')}<textarea value={entry.question} rows={2}
                onChange={event => setParsed(parsed.map((row, i) => i === index ? { ...row, question: event.target.value } : row))}/></label>
              <label>{t('现场回答 / Interview answer')}<textarea value={entry.answer} rows={4}
                onChange={event => setParsed(parsed.map((row, i) => i === index ? { ...row, answer: event.target.value } : row))}/></label>
              <DirectionField direction={entry.direction} onChange={direction => setParsed(parsed.map((row,i) => i === index ? { ...row, direction } : row))}/>
              <button type="button" onClick={() => setParsed(parsed.filter((_, i) => i !== index))}>{t('移除这组问答 / Remove this pair')}</button></div></details>)}
            <div><button className="primary" disabled={busy || parsed.some(row => !row.question.trim())} onClick={() => confirmNotes()}>{t('确认问答，进入逐题复盘 / Confirm Q&A and review answers')}</button></div>
            {fileSaveFailed && <div role="alert" className="notice">{t('包含原文件的纪要未能保存。可以重试，或只保存文字与问答。 / The notes and original file could not be saved. Retry, or keep just the text and Q&A.')} <button type="button" disabled={busy} onClick={() => confirmNotes(true)}>{t('仅保存文字与问答 / Save text and Q&A only')}</button></div>}</>
            : <p>{t('未找到成对的问答，可补充回答或手动添加。 / No Q&A pairs found. Add an answer or enter a question manually.')}</p>}
        </div>}
      </div>
      {manualOpened && <div className="record-compose" hidden={!adding}>
        <form ref={manualForm} onSubmit={addManual} className="form"><label>{t('问题 / Question')}<textarea name="question" required maxLength={3000} rows={2}/></label>
          <label>{t('现场回答 / Interview answer')}<textarea name="answer" maxLength={12000} rows={4}/></label>
          <DirectionField/>
          <div className="actions"><button className="primary">{t('保存问答 / Save Q&A')}</button>
            <button type="button" onClick={() => { manualForm.current?.reset(); setAdding(false) }}>{t('取消 / Cancel')}</button></div>
        </form>
      </div>}
      {activeQuestions.length > 0 && <RecordedQuestions key={interview.id} interview={interview} questions={activeQuestions} save={save} update={update}/>}
      {earlierQuestions.length > 0 && <RecordedQuestions key={interview.id + '-earlier'} interview={interview} questions={earlierQuestions} archived save={save} update={update}/>}
      {sourceDocuments.filter(source => paste !== source.text && draft?.id !== source.id && !interview.review.some(row => row.notesSourceId === source.id)).map(source =>
        <div className="transcript-source" key={source.id} id={'notes-' + source.id}>
          <strong>{source.name || t('已保存纪要 / Saved notes')}</strong>
          <button type="button" disabled={busy} onClick={() => void parse(source)}>{t('整理为问答 / Extract Q&A')}</button>
        </div>)}
    </section>
  const assessment = <InterviewAssessment key="assessment" interview={interview} data={data} save={save} aiAvailable={aiAvailable}/>
  return <>
    {assessment}
    {recording}
    {interview.review.length > 0 && <section className="card form review-details" id="review-question-list">
      <h2>{t('逐题复盘 / Review by question')}</h2>
      {reviewCards(activeQuestions)}
      {(earlierQuestions.length > 0 || interview.archivedSampleAssessment || !!interview.earlierSampleAssessments?.length) && <details className="review-earlier"><summary>{t('上一版已保存的复盘 / Saved reviews from the previous edition')} · {earlierQuestions.length}</summary>
        {interview.earlierSampleAssessments?.map((assessment, index) => <EarlierSampleAssessment key={index} assessment={assessment}/>)}
        {interview.archivedSampleAssessment && <EarlierSampleAssessment assessment={interview.archivedSampleAssessment}/>}
        {reviewCards(earlierQuestions)}</details>}
    </section>}
  </>
}
