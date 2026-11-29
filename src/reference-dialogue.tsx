import { useEffect, useRef, useState } from 'react'
import { Download, MessagesSquare } from 'lucide-react'
import { aiError, aiRequest } from './ai'
import { translate, type Message } from './locale'
import { resumeEvidenceForSource } from './mock-data'
import type { Language, SourceDocument } from './model'

type ReferenceTurn = { question: string; answer: string; resumeQuote: string }
type Props = {
  resume: SourceDocument
  role: string
  jd: string
  company: string
  preparedQuestions: string[]
  language: Language
  available: boolean
}

export function ReferenceDialogue({ resume, role, jd, company, preparedQuestions, language, available }: Props) {
  const t = (message: Message) => translate(language, message)
  const [turns, setTurns] = useState<ReferenceTurn[]>([])
  const [error, setError] = useState('')
  const [loading, setLoading] = useState(false)
  const request = useRef<AbortController | null>(null)
  const canGenerate = available && Boolean(role.trim() && jd.trim())
  useEffect(() => () => request.current?.abort(), [])

  async function generate() {
    if (request.current || !canGenerate) return
    const resumeEvidence = resumeEvidenceForSource(resume)
    if (!resumeEvidence.length) {
      setError(t('请先在个人档案的简历里补充一段具体经历。 / Add an experience to your saved résumé first.'))
      return
    }
    const controller = new AbortController()
    request.current = controller
    setLoading(true)
    setError('')
    try {
      const output = await aiRequest<{ turns: ReferenceTurn[] }>('mock/reference', language,
        { role: role.trim(), jd:jd.trim(), company, resumeEvidence, ...(preparedQuestions.length ? {preparedQuestions} : {}) }, turns.length > 0, controller.signal)
      if (!controller.signal.aborted) setTurns(output.turns)
    } catch (cause) {
      if (!controller.signal.aborted) setError(t(aiError(cause)))
    } finally {
      if (!controller.signal.aborted) setLoading(false)
      if (request.current === controller) request.current = null
    }
  }

  const title = t('模拟业务一面问答 / Mock first-round interview')
  const text = turns.length ? [[company, role.trim(), title].filter(Boolean).join(' · '),
    ...turns.map(({ question, answer }, i) => `Q${i + 1}. ${question}\n${t('候选人 / Candidate')} · ${answer}`)].join('\n\n') : ''

  return <section className="mock-reference" aria-label={title}>
    <button type="button" disabled={loading || !canGenerate} onClick={generate}>
      <MessagesSquare size={16} aria-hidden="true"/>
      {t(loading ? '正在生成模拟问答… / Generating mock Q&A…' : turns.length ? '重新生成模拟问答 / Regenerate mock Q&A' : '用我的简历生成模拟问答 / Generate a mock Q&A from my résumé')}
    </button>
    {error && <p role="alert">{error}</p>}
    {turns.length > 0 && <div className="mock-reference-output">
      <header><h3>{title}</h3>
        <a href={'data:text/plain;charset=utf-8,' + encodeURIComponent('\uFEFF' + text)}
          download={t('模拟业务一面问答.txt / Mock-interview-QA.txt')}><Download size={15} aria-hidden="true"/>{t('下载 TXT / Download TXT')}</a>
      </header>
      {turns.map((turn, index) => <details key={turn.question} open={index === 0}>
        <summary><span>Q{index + 1}</span> {turn.question}</summary>
        <p className="preserve">{turn.answer}</p>
        {turn.resumeQuote && <blockquote><strong>{t('简历依据 / Résumé evidence')}</strong> {turn.resumeQuote}</blockquote>}
      </details>)}
    </div>}
  </section>
}
