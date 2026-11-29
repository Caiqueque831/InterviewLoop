import { useCallback, useEffect, useId, useRef, useState } from 'react'
import { Leaf, Pause, Play, X } from 'lucide-react'
import { useTranslation } from './locale'
import { assetHref } from './site'
import './pause-button.css'

const duration = 24
const historyKey = 'interviewLoopBreak'

export function PauseButton() {
  const t = useTranslation()
  const [open, setOpen] = useState(false)
  const trigger = useRef<HTMLButtonElement>(null)
  const wasOpen = useRef(false)

  useEffect(() => {
    const restore = () => setOpen(history.state?.[historyKey] === true)
    restore()
    window.addEventListener('popstate', restore)
    return () => window.removeEventListener('popstate', restore)
  }, [])

  useEffect(() => {
    if (wasOpen.current && !open) trigger.current?.focus({ preventScroll: true })
    wasOpen.current = open
  }, [open])

  function start() {
    try {
      history.pushState({ ...history.state, [historyKey]: true }, '')
    } catch { /* Restricted embeds can still open and close the dialog with its controls. */ }
    setOpen(true)
  }

  function end() {
    setOpen(false)
    if (history.state?.[historyKey] === true) history.back()
  }

  return <>
    <button className="pause-trigger" ref={trigger} type="button" aria-haspopup="dialog" aria-expanded={open} onClick={start}>
      <Leaf aria-hidden="true" />{t('歇一会儿 / Take a breather')}
    </button>
    {open && <BreakDialog finish={end} />}
  </>
}

function BreakDialog({ finish }: { finish: () => void }) {
  const t = useTranslation()
  const title = useId()
  const dialog = useRef<HTMLDialogElement>(null)
  const heading = useRef<HTMLHeadingElement>(null)
  const [phase, setPhase] = useState<'running' | 'paused' | 'finished'>('running')
  const [seconds, setSeconds] = useState(duration)
  const remaining = useRef(duration * 1000)
  const deadline = useRef(0)

  useEffect(() => {
    const element = dialog.current
    if (!element) return
    element.showModal()
    heading.current?.focus({ preventScroll: true })
    return () => element.close()
  }, [])

  const tick = useCallback(() => {
    remaining.current = Math.max(0, deadline.current - performance.now())
    setSeconds(Math.ceil(remaining.current / 1000))
    if (remaining.current === 0) setPhase('finished')
  }, [])

  const pause = useCallback(() => {
    tick()
    if (remaining.current > 0) setPhase('paused')
  }, [tick])

  useEffect(() => {
    if (phase !== 'running') return
    deadline.current = performance.now() + remaining.current
    if (document.hidden) { pause(); return }
    const interval = window.setInterval(tick, 150)
    const visibility = () => { if (document.hidden) pause() }
    document.addEventListener('visibilitychange', visibility)
    window.addEventListener('blur', pause)
    return () => {
      window.clearInterval(interval)
      document.removeEventListener('visibilitychange', visibility)
      window.removeEventListener('blur', pause)
    }
  }, [phase, tick, pause])

  return <dialog ref={dialog} className="pause-dialog" aria-labelledby={title}
    onCancel={event => { event.preventDefault(); finish() }}
    onKeyDown={event => { if (event.key === 'Escape') { event.preventDefault(); finish() } }}>
    <div className="pause-content" data-phase={phase}>
      <header className="pause-head">
        <h2 id={title} ref={heading} tabIndex={-1}>{t('歇一会儿 / Take a breather')}</h2>
        <button type="button" className="pause-close" aria-label={t('关闭 / Close')} onClick={finish}><X aria-hidden="true" /></button>
      </header>
      <div className="pause-scene">
        <img className="pause-art" src={assetHref('art/studio-pause.webp')} alt={t('正在打盹的小猫 / A cat taking a nap')} />
        <div className="pause-clock">
          <div aria-hidden="true" className="pause-orbit"><i /><b /></div>
          <div aria-hidden="true" className="pause-pulse" />
          <div className="pause-time" role="timer" aria-live="off" aria-label={t('剩余时间 / Time remaining')}>
            <strong>{seconds}</strong><span>{t('秒 / seconds')}</span>
          </div>
        </div>
      </div>
      <p className="pause-prompt" role="status">{phase === 'finished' ? t('休息结束。 / Your break is complete.')
        : phase === 'paused' ? t('已暂停，准备好时再继续。 / Paused. Resume when you’re ready.')
        : t('可以松松肩膀，让目光停在圆圈上。 / If you like, loosen your shoulders and rest your eyes on the circle.')}</p>
      <progress aria-label={t('休息进度 / Break progress')} value={duration - seconds} max={duration} />
      <div className="pause-actions">
        {phase === 'finished' ? <button className="pause-main" type="button" autoFocus onClick={finish}>{t('返回首页 / Back to home')}</button> : <>
          <button className="pause-main" type="button" onClick={() => phase === 'running' ? pause() : setPhase('running')}>
            {phase === 'running' ? <Pause aria-hidden="true" /> : <Play aria-hidden="true" />}
            {phase === 'running' ? t('暂停 / Pause') : t('继续 / Resume')}</button>
          <button className="pause-end" type="button" onClick={finish}>{t('结束休息 / End break')}</button>
        </>}
      </div>
    </div>
  </dialog>
}
