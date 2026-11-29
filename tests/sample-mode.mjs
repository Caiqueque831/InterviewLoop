// Mirror the browser-wide setting for client-side component tests.
export function sampleModeForTest(enabled = true) {
  const values = new Map([['interviewloop.material-mode', enabled ? 'example' : 'personal']])
  const window = new EventTarget()
  const localStorage = { getItem: key => values.get(key) ?? null, setItem: (key, value) => values.set(key, value) }
  const restore = []
  for (const [key, value] of Object.entries({ window, localStorage })) {
    const descriptor = Object.getOwnPropertyDescriptor(globalThis, key)
    Object.defineProperty(globalThis, key, { configurable: true, value })
    restore.push(() => descriptor ? Object.defineProperty(globalThis, key, descriptor) : delete globalThis[key])
  }
  return () => restore.forEach(reset => reset())
}
