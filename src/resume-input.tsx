import { FileText, Trash2 } from 'lucide-react'
import { useId, useRef, useState } from 'react'
import { sampleResumeText } from './demo-data'
import { importResume, ImportError, maxText, validateText } from './import'
import { useTranslation } from './locale'
import { useSampleMode } from './material-settings'
import { id, type LocalData, type SourceDocument } from './model'
import { recoverMissingPdfPages } from './resume-pages'
import { reflowPdfResume } from './resume-points.mjs'
import { ResumeReader } from './resume-reader'
import type { Save } from './prepare'
import { catalogResume, savedResumeSources, sampleRoleIdForSource, selectSampleResume } from './resume-catalog'

const importErrors = {
  type: '请选择 PDF、DOCX 或 TXT。 / Choose a PDF, DOCX or TXT file.',
  size: '文件不能超过 10 MB，请粘贴文本。 / The file exceeds 10 MB. Paste the text instead.',
  empty: '未识别到文本。扫描件可改用粘贴输入。 / No text found. Paste the text for scanned files.',
  'pdf-text': 'PDF 各页均未识别到文字。请先进行文字识别（OCR），再导入或粘贴文字。 / No selectable text was found on any PDF page. Run OCR, then import the file or paste its text.',
  long: '文本超过 100,000 字符，请分段或缩短。 / Text exceeds 100,000 characters. Shorten it.',
}

export function selectResume(current: LocalData, document: SourceDocument, example: boolean) {
  const resumes = savedResumeSources(current, example)
  const template = example && catalogResume(document.text)
  const candidates = resumes.filter(row => row.kind === document.kind && (document.kind === 'paste' || row.name === document.name))
  const originals = document.kind === 'pdf' && document.originalBase64
    ? candidates.filter(row => row.originalBase64 === document.originalBase64) : []
  const exactOriginal = originals.find(row => row.text === document.text) ?? originals[0]
  const existing = template ? resumes.find(row => row.id === template.id && catalogResume(row.text) === template)
    ?? resumes.find(row => catalogResume(row.text) === template)
    : exactOriginal ?? candidates.find(row => {
      if (document.originalBase64 && row.originalBase64) return false
      return row.text === document.text || (document.kind === 'pdf' && !row.originalBase64
        && reflowPdfResume(row.text).replace(/\f/gu,'\n\n') === document.text.replace(/\f/gu,'\n\n'))
    })
  const next = template && !current.sources.some(row => row.id === template.id)
    ? { ...document, id: template.id, name: template.name[0], text: template.text } : document
  if (existing) {
    const recovered = exactOriginal && document.text.includes('\f') ? recoverMissingPdfPages(existing.text,document.text.split('\f')) : existing.text
    if (exactOriginal && recovered.replace(/\s/gu,'') !== document.text.replace(/\s/gu,'')) {
      // Keep the ambiguous earlier record and its quotations; select the freshly read original.
      return activateResume({...current, sources:[...current.sources, document]},document,example)
    }
    if (document.originalBase64 && (!existing.originalBase64 || recovered !== existing.text || document.pdfPageCount && existing.pdfPageCount !== document.pdfPageCount)) {
      const restored = {...existing, text:recovered, originalBase64:document.originalBase64, ...(document.pdfPageCount && {pdfPageCount:document.pdfPageCount})}
      return activateResume({...current, sources:current.sources.map(row => row.id === restored.id ? restored : row)}, restored, example)
    }
    return activateResume(current, existing, example)
  }
  return activateResume({...current, sources:[...current.sources, next]}, next, example)
}

function activateResume(data: LocalData, source: SourceDocument, example: boolean) {
  const interviewId = example && sampleRoleIdForSource(source)
  if (interviewId) {
    const paired = selectSampleResume(data, interviewId, source.id)
    if (paired.profile.sourceId === source.id) return paired
  }
  return data.profile.sourceId === source.id ? data : { ...data, profile: { ...data.profile, sourceId: source.id } }
}

type Props = {
  source?: SourceDocument
  sources: SourceDocument[]
  onDelete: (document: SourceDocument) => void
  save: Save
}

export function ResumeInput({ source, sources, onDelete, save }: Props) {
  const t = useTranslation()
  const inputId = useId()
  const fileInput = useRef<HTMLInputElement>(null)
  const busy = useRef(false)
  const [loading, setLoading] = useState(false)
  const sample = useSampleMode()
  const builtIn = sample && source?.kind === 'paste' ? catalogResume(source.text) : undefined
  const initialText = sample ? source?.text ?? sampleResumeText : ''
  // Keep in-progress edits when the reader moves between saved résumés on this page.
  const draftKey = sample ? source?.id ?? 'default' : 'import'
  const [drafts, setDrafts] = useState<Map<string, string>>(() => new Map())
  const text = drafts.get(draftKey) ?? initialText
  const [error, setError] = useState('')
  const [saved, setSaved] = useState(false)
  const [textOnly, setTextOnly] = useState<SourceDocument>()

  async function activate(sourceId: string) {
    setTextOnly(undefined)
    setSaved(false)
    setError('')
    await save(current => {
      const selected = savedResumeSources(current, sample).find(row => row.id === sourceId)
      return selected ? activateResume(current, selected, sample) : current
    }, 'wait')
  }

  function resumeName(row: SourceDocument) {
    const template = sample && row.kind === 'paste' && catalogResume(row.text)
    if (template) return t(template.name)
    return row.name || row.text.trim().split(/\r?\n/u, 1)[0].slice(0, 48) || t('粘贴的简历 / Pasted résumé')
  }

  async function persist(file?: File, extracted?:SourceDocument) {
    if (busy.current) return
    busy.current = true
    setTextOnly(undefined)
    setLoading(true)
    setError('')
    setSaved(false)
    try {
      let name = ''
      if (sample && source) {
        const base = resumeName(source).replace(/ · (编辑稿|Edited copy)( \d+)?$/u, '')
        const suffix = t('编辑稿 / Edited copy')
        name = `${base} · ${suffix}`
        for (let index = 2; sources.some(row => row.name === name); index++) name = `${base} · ${suffix} ${index}`
      }
      const document: SourceDocument = extracted ?? (file ? await importResume(file) : {
        id: id(), kind: 'paste', name,
        text: validateText(text),
      })
      if (await save(current => selectResume(current, document, !file && sample))) {
        setDrafts(current => { const next = new Map(current); next.delete(draftKey); return next })
        setSaved(true)
      } else if (document.originalBase64) {
        setTextOnly({...document, originalBase64:undefined})
        setError('未能保存 PDF 原件。可重试导入，或只保存已提取的文字。 / The original PDF could not be saved. Retry the import or keep its extracted text.')
      } else {
        setError('简历未保存，请重试。 / The résumé could not be saved. Please retry.')
        if (extracted) setTextOnly(extracted)
      }
    } catch (reason) {
      setError(reason instanceof ImportError ? importErrors[reason.reason] :
        '无法解析文件。请检查文件是否加密或损坏，也可粘贴文本。 / Could not read the file. Check for encryption or damage, or paste its text.')
    } finally { busy.current = false; setLoading(false) }
  }
  const editor = <>
    <label>{t(sample ? '简历原文 / Résumé text' : '粘贴简历文本 / Paste résumé text')}<textarea value={text} rows={sample ? 8 : 5} maxLength={maxText}
      onChange={event => {
        const value = event.currentTarget.value
        setSaved(false)
        setDrafts(current => new Map(current).set(draftKey, value))
      }}/></label>
    <button type="button" disabled={loading || !text.trim() || Boolean(source && sample && text === source.text)} onClick={() => void persist()}>
      {t(sample && source ? '另存为我的版本 / Save as my copy' : '保存简历文本 / Save résumé text')}</button>
  </>
  return <>
    {sources.length > 0 && <div className="resume-switcher">
      <label htmlFor={inputId}><FileText size={18} aria-hidden="true"/>{t('当前简历 / Current résumé')}</label>
      <select id={inputId} value={source?.id ?? ''} disabled={loading} onChange={event => void activate(event.currentTarget.value)}>
        {!source && <option value="" disabled>{t('请选择简历 / Choose a résumé')}</option>}
        {sources.map(row => {
          const name = resumeName(row)
          const sameName = sources.filter(other => other.name === row.name && other.kind === row.kind)
          const version = sameName.findIndex(other => other.id === row.id) + 1
          return <option key={row.id} value={row.id}>{name}{row.kind === 'pdf' && sameName.length > 1 ? t([` · 版本 ${version}`, ` · Version ${version}`]) : ''}</option>
        })}
      </select>
      {source && !builtIn && <button type="button" className="resume-delete danger" disabled={loading} onClick={() => onDelete(source)}>
        <Trash2 size={16} aria-hidden="true"/>{t('删除原文 / Delete résumé')}</button>}
    </div>}
    {!sample && <div className="actions">
      <button type="button" disabled={loading} onClick={() => fileInput.current?.click()}>{t('选择文件 / Choose file')}</button>
      <span className="meta">{t('PDF、DOCX 或 TXT，最多 10 MB / PDF, DOCX or TXT, up to 10 MB')}</span>
      <input ref={fileInput} hidden type="file" accept=".pdf,.docx,.txt" aria-label={t('上传简历 / Upload résumé')} onChange={event => {
        const file = event.currentTarget.files?.[0]
        event.currentTarget.value = ''
        if (file) void persist(file)
      }}/>
    </div>}
    {source && <ResumeReader source={source} onRestore={(snapshot,text,pdfPageCount) => save(current => {
      const saved = current.sources.find(row => row.id === snapshot.id)
      if (!saved || saved.text !== snapshot.text || saved.originalBase64 !== snapshot.originalBase64) return current
      return { ...current, sources:current.sources.map(row => row.id === saved.id ? {...row,text,pdfPageCount} : row) }
    },'wait')}/>}
    {source ? <details className="resume-edit-fold"><summary>{t(sample ? '编辑简历副本 / Edit a résumé copy' : '粘贴另一份简历 / Paste another résumé')}</summary>{editor}</details> : editor}
    {loading && <p role="status">{t('正在导入简历 / Importing résumé')}</p>}
    {saved && <p role="status">{t('已设为当前简历。 / Saved as the current résumé.')}</p>}
    {error && <p className="error" role="alert">{t(error)}</p>}
    {textOnly && <button type="button" disabled={loading} onClick={() => void persist(undefined,textOnly)}>{t('仅保存简历文字 / Save résumé text only')}</button>}
  </>
}
