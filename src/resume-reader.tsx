import { Copy, Expand, Minimize2 } from 'lucide-react'
import { useEffect, useId, useMemo, useRef, useState } from 'react'
import { useTranslation } from './locale'
import { originalFile } from './original-file'
import { maxText, readPdfPages } from './import'
import { recoverMissingPdfPages } from './resume-pages'
import { reflowPdfResume } from './resume-points.mjs'
import type { SourceDocument } from './model'
import { ResumeDocument, ResumeJump } from './resume-document'

type ReaderProps = { source:SourceDocument; onRestore?:(snapshot:SourceDocument, text:string, pdfPageCount:number)=>Promise<boolean> }

export function ResumeReader({source,onRestore}:ReaderProps) {
  return <Reader key={source.id} source={source} onRestore={onRestore}/>
}

function Reader({source,onRestore}:ReaderProps) {
  const t = useTranslation()
  const region = useId()
  const pane = useRef<HTMLDivElement>(null)
  const [expanded,setExpanded] = useState(false)
  const [copyStatus,setCopyStatus] = useState('')
  const [restoreIssue,setRestoreIssue] = useState('')
  const restore = useRef(onRestore)
  restore.current = onRestore

  // V33 and earlier could keep just the first page. Append proven missing pages
  // to the existing text so that saved quotations continue to address the same offsets.
  useEffect(() => {
    if (source.kind !== 'pdf' || source.pdfPageCount || !source.originalBase64 || !restore.current) return
    let active = true
    async function repair() {
      const pages = await readPdfPages(await originalFile(source).arrayBuffer())
      if (!active) return
      const complete = reflowPdfResume(pages.join('\f'))
      const recovered = recoverMissingPdfPages(source.text,complete.split('\f'))
      if (recovered.replace(/\s/gu,'') !== complete.replace(/\s/gu,'')) {
        setRestoreIssue('已保存的文字与原件有差异。可重新导入原 PDF，另存完整文本。 / Saved text differs from the original. Import the PDF again to keep a complete copy.')
        return
      }
      if (recovered.length > maxText || !await restore.current?.(source,recovered,pages.length)) {
        if (active) setRestoreIssue('请重新导入原 PDF，以保存完整文字。 / Import the original PDF again to save all its text.')
      }
    }
    void repair().catch(() => { if (active) setRestoreIssue('未能核对旧 PDF 的页数。可重新导入或粘贴全文。 / Could not verify the page count of this older PDF. Import it again or paste the full text.') })
    return () => { active = false }
  }, [source.kind,source.originalBase64,source.text,source.pdfPageCount])

  const text = useMemo(() => source.kind === 'pdf'
    ? reflowPdfResume(source.text,false).replace(/[^\S\f]*\f[^\S\f]*/gu,'\n').replace(/^[\t ]*[\uF09F\uF0D8\uF06C\uF06E]/gmu,'•').trim()
    : source.text, [source.kind,source.text])
  const blankPages = useMemo(() => source.kind === 'pdf' && source.text.includes('\f')
    ? source.text.split('\f').flatMap((page,index) => page.trim() ? [] : [index+1]) : [], [source.kind,source.text])
  async function copyText() {
    try {
      await navigator.clipboard.writeText(text)
      setCopyStatus('已复制简历全文。 / Résumé text copied.')
    } catch {
      const selection = window.getSelection()
      if (selection && pane.current) {
        const range = document.createRange()
        range.selectNodeContents(pane.current)
        selection.removeAllRanges()
        selection.addRange(range)
      }
      setCopyStatus('请使用系统复制命令复制全文。 / Use your system copy command to copy the text.')
    }
  }

  return <section className="resume-reader" aria-label={t('简历文本 / Résumé text')}>
    <header className="resume-reader-tools">
      <strong>{t('简历文本 / Résumé text')}{source.pdfPageCount && <small>{t([`共 ${source.pdfPageCount} 页`, `${source.pdfPageCount} ${source.pdfPageCount === 1 ? 'page' : 'pages'}`])}</small>}</strong>
      <div>
        <ResumeJump text={text} pane={pane} beforeJump={() => setExpanded(false)}/>
        <button type="button" onClick={() => void copyText()}><Copy size={15} aria-hidden="true"/>{t('复制全文 / Copy text')}</button>
        <button type="button" aria-expanded={expanded} aria-controls={region} onClick={() => setExpanded(!expanded)}>
          {expanded ? <Minimize2 size={15} aria-hidden="true"/> : <Expand size={15} aria-hidden="true"/>}
          {t(expanded ? '收起全文 / Collapse text' : '展开全文 / Expand text')}</button>
      </div>
    </header>
    {restoreIssue && <p className="meta" role="status">{t(restoreIssue)}</p>}
    {blankPages.length > 0 && <p className="meta" role="status">{t([`第 ${blankPages.join('、')} 页没有可提取的文字。如有图片内容，可识别后粘贴完整简历。`,
      `No selectable text on pages ${blankPages.join(', ')}. If they contain images, run OCR and paste the complete résumé.`])}</p>}
    <div id={region} ref={pane} className={'resume-reader-pane' + (expanded ? ' is-expanded' : '')} tabIndex={0}
      role="region" aria-label={t('当前简历内容 / Current résumé content')}><ResumeDocument text={text}/></div>
    {copyStatus && <p role="status" className="meta">{t(copyStatus)}</p>}
  </section>
}
