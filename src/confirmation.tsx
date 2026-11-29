import { useEffect, useId, useRef, useState } from 'react'
import { useTranslation } from './locale'
import './confirmation.css'

const requestEvent = 'interviewloop:confirm'
type Options = { description?: string; destructive?: boolean }
type Request = Options & { title: string; action: string; resolve: (value: boolean) => void }

export function confirmAction(title: string, action: string, options: Options = {}): Promise<boolean> {
  return new Promise(resolve => {
    const event = new CustomEvent<Request>(requestEvent, { cancelable: true, detail: { title, action, resolve, ...options } })
    if (window.dispatchEvent(event)) resolve(false)
  })
}

export function ConfirmationHost() {
  const t = useTranslation()
  const labelId = useId()
  const descriptionId = useId()
  const element = useRef<HTMLDialogElement>(null)
  const cancel = useRef<HTMLButtonElement>(null)
  const pending = useRef<Request[]>([])
  const lastControl = useRef<HTMLElement | null>(null)
  const [current, setCurrent] = useState<Request>()

  useEffect(() => {
    function rememberControl(event: Event) {
      if (!(event.target instanceof Element) || event.target.closest('dialog')) return
      const control = event.target.closest<HTMLElement>('button, a[href], input, select, textarea')
      if (control) lastControl.current = control
    }
    function receive(event: Event) {
      event.preventDefault()
      pending.current.push((event as CustomEvent<Request>).detail)
      setCurrent(pending.current[0])
    }
    function dismiss() {
      for (const item of pending.current.splice(0)) item.resolve(false)
      setCurrent(undefined)
    }
    window.addEventListener('click', rememberControl, true)
    window.addEventListener('focusin', rememberControl, true)
    window.addEventListener(requestEvent, receive)
    window.addEventListener('popstate', dismiss)
    window.addEventListener('pagehide', dismiss)
    return () => {
      window.removeEventListener('click', rememberControl, true)
      window.removeEventListener('focusin', rememberControl, true)
      window.removeEventListener(requestEvent, receive)
      window.removeEventListener('popstate', dismiss)
      window.removeEventListener('pagehide', dismiss)
      dismiss()
    }
  }, [])

  useEffect(() => {
    const dialog = element.current
    if (!current || !dialog) return
    // Generating can disable the clicked button before asynchronous consent opens.
    const opener = document.activeElement === document.body ? lastControl.current : document.activeElement
    dialog.showModal()
    cancel.current?.focus({ preventScroll: true })
    return () => {
      dialog.close()
      if (opener instanceof HTMLElement && opener.isConnected) {
        opener.focus({ preventScroll: true })
        if (document.activeElement === document.body) window.requestAnimationFrame(() => {
          if (opener.isConnected && document.activeElement === document.body) opener.focus({ preventScroll: true })
        })
      }
    }
  }, [current])

  function finish(value: boolean) {
    if (!current || pending.current[0] !== current) return
    pending.current.shift()
    current.resolve(value)
    setCurrent(pending.current[0])
  }

  if (!current) return null
  return <dialog ref={element} className="confirmation-dialog" aria-labelledby={labelId}
    aria-describedby={current.description ? descriptionId : undefined}
    onCancel={event => { event.preventDefault(); finish(false) }}>
    <h2 id={labelId}>{current.title}</h2>
    {current.description && <p id={descriptionId}>{current.description}</p>}
    <div className="actions">
      <button ref={cancel} type="button" onClick={() => finish(false)}>{t('取消 / Cancel')}</button>
      <button type="button" className={current.destructive ? 'confirmation-delete' : 'primary'} onClick={() => finish(true)}>{current.action}</button>
    </div>
  </dialog>
}
