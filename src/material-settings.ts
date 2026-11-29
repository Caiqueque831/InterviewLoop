import { useSyncExternalStore } from 'react'

const preferenceKey = 'interviewloop.material-mode'
const changedEvent = 'interviewloop:material-mode'

export function readSampleMode(): boolean {
  if (typeof window === 'undefined') return false
  try { return globalThis.localStorage.getItem(preferenceKey) === 'example' }
  catch { return false }
}

export function setSampleMode(enabled: boolean) {
  if (typeof window === 'undefined' || readSampleMode() === enabled) return
  globalThis.localStorage.setItem(preferenceKey, enabled ? 'example' : 'personal')
  window.dispatchEvent?.(new Event(changedEvent))
}

function subscribe(listener: () => void) {
  if (typeof window === 'undefined' || !window.addEventListener) return () => {}
  const tab = window
  function onStorage(event: StorageEvent) {
    if (event.key === preferenceKey || event.key === null) listener()
  }
  tab.addEventListener(changedEvent, listener)
  tab.addEventListener('storage', onStorage)
  return () => {
    tab.removeEventListener(changedEvent, listener)
    tab.removeEventListener('storage', onStorage)
  }
}

export function useSampleMode() {
  return useSyncExternalStore(subscribe, readSampleMode, () => false)
}
