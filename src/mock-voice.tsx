import { useEffect, useRef, useState } from 'react'
import { Keyboard, Mic, Pause, Square } from 'lucide-react'
import { useTranslation } from './locale'
import { QuestionReader } from './question-reader'
import type { Language, CompanionGender } from './model'

type SpeechResult = { isFinal: boolean; 0: { transcript: string } }
interface Recognition {
  lang: string; continuous: boolean; interimResults: boolean
  onresult: ((e: { results: ArrayLike<SpeechResult> }) => void) | null
  onend: (() => void) | null
  onerror: ((e: { error: string }) => void) | null
  start(): void; stop(): void; abort(): void
}
type SpeechWindow = Window & { SpeechRecognition?: new () => Recognition; webkitSpeechRecognition?: new () => Recognition }

function captureAdvice(reason: string) {
  switch (reason) {
    case 'not-allowed': case 'NotAllowedError': case 'SecurityError':
      return '请在浏览器地址栏的网站权限中允许麦克风。在 Windows 上，也请在系统设置中允许桌面应用访问麦克风。 / Allow microphone access in this site’s browser permissions. On Windows, also allow desktop apps to access your microphone in Settings.'
    case 'audio-capture': case 'NotFoundError': case 'NotReadableError':
      return '浏览器无法读取麦克风。请在系统声音设置中选择输入设备并测试音量，再检查浏览器使用的麦克风。 / The browser could not open your microphone. Select and test the input device in your sound settings, then check the microphone selected in your browser.'
    case 'no-speech':
      return '没有识别到语音。请检查静音开关，靠近麦克风后重试。 / No speech was detected. Check the mute switch, move closer to your microphone and retry.'
    case 'network': case 'service-not-allowed': case 'language-not-supported':
      return '浏览器的语音识别服务当前不可用。可检查网络后重试，或在回答框内使用系统听写。 / The browser speech service is unavailable. Check your connection and retry, or use system dictation in the answer box.'
    default:
      return '这次语音转写已中断。可以重试或在回答框接着打字。 / Dictation was interrupted. Retry or continue typing in the answer box.'
  }
}

export function VoiceAnswer({ question, language, value, change, submit, busy, available, gender = 'female', voiceURI, cloud, compareOnly, recordOnly }: {
  gender?: CompanionGender; voiceURI?: string; cloud?: boolean; compareOnly?: boolean
  recordOnly?: boolean
  question: string; language: Language; value: string; change: (s: string) => void; submit: () => void; busy: boolean; available: boolean
}) {
  const t = useTranslation()
  const [paused, setPaused] = useState(false)
  const [reading, setReading] = useState(false)
  const [listening, setListening] = useState(false)
  const [interim, setInterim] = useState('')
  const [notice, setNotice] = useState('')
  const [checking, setChecking] = useState(false)
  const [micResult, setMicResult] = useState('')
  const field = useRef<HTMLTextAreaElement>(null)
  const session = useRef<{ close: () => void; stop: () => void } | null>(null)
  const speaker = typeof window !== 'undefined' ? window.speechSynthesis : undefined
  const Speech = (window as SpeechWindow).SpeechRecognition ?? (window as SpeechWindow).webkitSpeechRecognition
  const locale = language === 'zh' ? 'zh-CN' : 'en-US'
  const policy = typeof document === 'undefined' ? undefined : (document as Document & { featurePolicy?: { allowsFeature: (name: string) => boolean } }).featurePolicy
  const secure = window.isSecureContext !== false
  const allowed = policy?.allowsFeature('microphone') !== false
  const canDictate = secure && allowed && Boolean(Speech)
  const media = typeof navigator !== 'undefined' ? navigator.mediaDevices : undefined

  useEffect(() => {
    const close = () => session.current?.close()
    window.addEventListener('pagehide', close)
    return () => {
      window.removeEventListener('pagehide', close)
      close()
      speaker?.cancel()
    }
  }, [speaker, locale])

  async function testMicrophone() {
    if (!media?.getUserMedia || checking) return
    setChecking(true)
    setMicResult('')
    try {
      const stream = await media.getUserMedia({ audio: true })
      const track = stream.getAudioTracks()[0]
      const name = track?.label
      stream.getTracks().forEach(t => t.stop())
      setMicResult(track ? t('浏览器可以访问麦克风 / Browser microphone access confirmed') + (name ? ' · ' + name : '') : t(captureAdvice('audio-capture')))
    } catch (error) {
      setMicResult(t(captureAdvice(error instanceof Error ? error.name : 'audio-capture')))
    } finally { setChecking(false) }
  }

  function start() {
    if (!Speech || !canDictate || session.current || reading) return
    setPaused(false)
    setNotice('')
    setInterim('')
    speaker?.cancel()
    let r: Recognition
    try { r = new Speech() }
    catch { setNotice(captureAdvice('service-not-allowed')); return }
    r.lang = locale
    r.interimResults = true
    r.continuous = true
    const base = value.trim()
    const separator = language === 'zh' ? '' : ' '
    let confirmed = base
    let pending = ''
    let stopTimer: ReturnType<typeof setTimeout> | undefined

    function finish(abort = false) {
      if (session.current !== current) return
      session.current = null
      clearTimeout(stopTimer)
      r.onresult = r.onend = r.onerror = null
      if (abort) {
        try { r.abort() } catch { /* Some engines already released the device. */ }
      }
      if (pending) change([confirmed, pending].filter(Boolean).join(separator).slice(0, 3000))
      setListening(false)
      setInterim('')
    }
    const current = {
      close: () => finish(true),
      stop: () => {
        if (stopTimer) return
        // A browser can disconnect without delivering the final result or the end event.
        stopTimer = setTimeout(() => finish(true), 1200)
        try { r.stop() } catch { finish(true) }
      },
    }
    session.current = current
    r.onresult = event => {
      if (session.current !== current) return
      const parts = Array.from(event.results)
      const joined = (final: boolean) => parts.filter(part => part.isFinal === final).map(part => part[0].transcript.trim()).join(separator)
      confirmed = [base, joined(true)].filter(Boolean).join(separator)
      pending = joined(false)
      change(confirmed.slice(0, 3000))
      setInterim(pending)
      if (confirmed.length >= 3000) current.stop()
    }
    r.onerror = event => {
      setNotice(captureAdvice(event.error))
      finish(true)
    }
    r.onend = () => {
      if (!stopTimer) setNotice('本次语音转写已结束，可继续收音或打字。 / Dictation ended. Start again or continue typing.')
      finish()
    }
    setListening(true)
    try { r.start() } catch (error) {
      setNotice(captureAdvice(error instanceof Error ? error.name : ''))
      finish(true)
    }
  }
  function endCapture(pause: boolean) {
    setPaused(pause)
    session.current?.stop()
  }
  function typeInstead() {
    session.current?.close()
    setPaused(false)
    field.current?.focus()
  }
  return <div className="form">
    <div className="actions mock-voice-controls">
      <QuestionReader text={question} language={language} gender={gender} voiceURI={voiceURI} cloud={cloud} disabled={busy || listening} onActive={setReading}/>
      {canDictate && !listening && <button type="button" disabled={busy || reading || checking} onClick={start}><Mic size={16}/>
        {t(paused ? '继续收音 / Resume dictation' : '开始语音回答 / Speak your answer')}</button>}
      {listening && <button type="button" onClick={() => endCapture(true)}><Pause size={16}/>
        {t('暂停收音 / Pause dictation')}</button>}
      {(listening || paused) && <button type="button" onClick={() => endCapture(false)}><Square size={16}/>
        {t('结束收音 / Stop listening')}</button>}
      {listening && <button type="button" onClick={typeInstead}><Keyboard size={16}/>{t('改用键盘 / Switch to typing')}</button>}
    </div>
    <p className="meta">{t(!secure ? '请用 HTTPS 网页或本机 localhost 打开语音功能。也可以直接在下方输入回答。 / Open the HTTPS site or localhost to use your microphone, or type below.'
      : !allowed ? '当前页面的麦克风权限受限。请在独立浏览器标签页打开网页，或在下方输入回答。 / This page’s microphone access is restricted. Open the site in its own browser tab or type below.'
      : canDictate ? '可以直接打字，也可以开启浏览器语音转写。提交前可修改回答。 / Type or use browser dictation. You can edit the answer before submitting.'
      : '此浏览器没有提供网页语音转写。可直接打字，或点击回答框后按 Windows + H 使用系统听写。 / This browser does not offer web dictation. Type your answer, or focus the box and press Windows + H on Windows.')}</p>
    {listening && <p className="mock-listening" role="status">{interim || t('等待语音输入… / Waiting for speech…')}</p>}
    <label>{t('我的回答 / My answer')}<textarea ref={field} value={value} readOnly={listening || busy} maxLength={3000} rows={5} onChange={e=>change(e.target.value)} /></label>
    {notice && <p className="notice" role="status">{t(notice)}</p>}
    <details className="mock-mic-help"><summary>{t('麦克风与系统听写 / Microphone and dictation help')}</summary>
      <p>{t('在 Edge 或 Chrome 中，打开地址栏的网站权限，允许使用麦克风。Windows 用户也可以点击回答框，按 Windows + H 开始系统听写。 / In Edge or Chrome, open the site permissions in the address bar and allow the microphone. On Windows, you can also click the answer box and press Windows + H to dictate.')}</p>
      {secure && allowed && media?.getUserMedia && <button type="button" disabled={checking || listening || busy} onClick={testMicrophone}>
        {t(checking ? '正在检查… / Checking…' : '检查麦克风连接 / Check microphone access')}</button>}
      {micResult && <p role="status">{micResult}</p>}
    </details>
    <div className="actions"><button className="primary" disabled={!available || busy || reading || listening || !value.trim()} onClick={submit}>{t(recordOnly ? '保存反问 / Save candidate question' : compareOnly ? '对照示例回答 / Compare with sample answer' : busy ? '正在评分… / Scoring…' : '提交回答并评分 / Submit for feedback')}</button></div>
  </div>
}
