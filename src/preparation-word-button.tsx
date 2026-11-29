import { FileDown } from 'lucide-react'
import { useContext, useState, type ReactNode } from 'react'
import { LanguageContext, useTranslation } from './locale'
import { bankFilename, preparationWord, type PreparationBank } from './preparation-word'

export function WordDownloadButton({ build, filename, children, disabled = false }: {
  build: () => Promise<Blob>; filename: string; children: ReactNode; disabled?: boolean
}) {
  const t = useTranslation()
  const [busy, setBusy] = useState(false)
  const [failed, setFailed] = useState(false)
  async function download() {
    setBusy(true)
    setFailed(false)
    try {
      const blob = await build()
      const url = URL.createObjectURL(blob)
      const anchor = document.createElement('a')
      anchor.href = url
      anchor.download = filename
      document.body.appendChild(anchor)
      try { anchor.click() } finally {
        anchor.remove()
        window.setTimeout(() => URL.revokeObjectURL(url), 10000)
      }
    } catch { setFailed(true) }
    finally { setBusy(false) }
  }
  return <>
    <button type="button" className="word-export" disabled={busy || disabled} onClick={() => void download()}>
      <FileDown size={16} aria-hidden="true"/>{children}</button>
    {failed && <span role="alert">{t('导出失败，请重试。 / Could not export the file. Try again.')}</span>}
  </>
}

export function PreparationWordButton({ bank }: { bank: PreparationBank }) {
  const language = useContext(LanguageContext)
  const t = useTranslation()
  return <WordDownloadButton build={() => preparationWord(bank, language)} filename={bankFilename(bank, language)} disabled={!bank.prep.length}>
    {t('导出 Word 题库 / Export bank to Word')}
  </WordDownloadButton>
}
