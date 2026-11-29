export const connectionStorage = 'interviewloop.ai.connections.v1'
export const connectionChanged = 'interviewloop:ai-connection'
export const providers = { openai: 'OpenAI', groq: 'Groq' } as const
export type Provider = keyof typeof providers
export type ConnectionCheck = {
  state: 'verified' | 'failed'
  at: string
  code?: string
  httpStatus?: number
  upstreamStatus?: number
  requestId?: string
}
export type Connection = { model: string; key: string; check?: ConnectionCheck }
const permissionPrefix = 'interviewloop.ai.permission.v1.'
const sessionPermissions = new Set<string>()
const pendingPermissions = new Map<string, Promise<boolean>>()

type Connections = { active?: Provider; profiles: Partial<Record<Provider, Connection>> }

export function defaultModel(provider: Provider) {
  return provider === 'openai' ? 'gpt-6-luna' : ''
}

export function safeHttpStatus(value: unknown): number | undefined {
  return typeof value === 'number' && Number.isInteger(value) && value >= 100 && value <= 599 ? value : undefined
}

export function safeProviderRequestId(value: unknown, secret?: string): string | undefined {
  if (typeof value !== 'string' || value.length > 68 || (secret && value.includes(secret))) return
  return /^req_(?:[\da-fA-F]{16,64}|[\da-fA-F]{8}-(?:[\da-fA-F]{4}-){3}[\da-fA-F]{12})$/.test(value) ? value : undefined
}

function readCheck(check: ConnectionCheck | undefined, secret: string): ConnectionCheck | undefined {
  if (!check || (check.state !== 'verified' && check.state !== 'failed') ||
    typeof check.at !== 'string' || !Number.isFinite(Date.parse(check.at))) return
  if (check.state === 'verified') return { state: check.state, at: check.at }
  return {
    state: check.state, at: check.at,
    code: typeof check.code === 'string' ? check.code : undefined,
    httpStatus: safeHttpStatus(check.httpStatus), upstreamStatus: safeHttpStatus(check.upstreamStatus),
    requestId: safeProviderRequestId(check.requestId, secret),
  }
}

export function readConnections(): Connections {
  try {
    const value = localStorage.getItem(connectionStorage)
    if (value) {
      const state = JSON.parse(value) as Connections
      const profiles: Connections['profiles'] = {}
      for (const provider of Object.keys(providers) as Provider[]) {
        const profile = state.profiles?.[provider]
        if (profile && typeof profile.key === 'string' && typeof profile.model === 'string') {
          const check = readCheck(profile.check, profile.key)
          profiles[provider] = { key: profile.key, model: profile.model, ...(check ? { check } : {}) }
        }
      }
      return { active: state.active && profiles[state.active] ? state.active : undefined, profiles }
    }
  } catch { /* Browsers with storage disabled can still use the server connection. */ }
  return { profiles: {} }
}

export function activeConnection() {
  const { active, profiles } = readConnections()
  const profile = active && profiles[active]
  return active && profile ? { provider: active, model: profile.model, key: profile.key } : undefined
}

export function remembersAiUse(recipient: string) {
  const key = permissionPrefix + recipient
  try {
    if (localStorage.getItem(key) === 'allowed') return true
  } catch { /* Keep the choice for this tab when browser storage is unavailable. */ }
  return sessionPermissions.has(key)
}

export async function allowAiUse(recipient: string, ask: () => Promise<boolean>): Promise<boolean> {
  if (remembersAiUse(recipient)) return true
  const pending = pendingPermissions.get(recipient)
  if (pending) return pending
  const decision: Promise<boolean> = ask().then(allowed => {
    if (!allowed || pendingPermissions.get(recipient) !== decision) return false
    const key = permissionPrefix + recipient
    try { localStorage.setItem(key, 'allowed') }
    catch { sessionPermissions.add(key) }
    return true
  }).finally(() => {
    if (pendingPermissions.get(recipient) === decision) pendingPermissions.delete(recipient)
  })
  pendingPermissions.set(recipient, decision)
  return decision
}

function forgetPermission(provider: string) {
  pendingPermissions.delete(provider)
  const key = permissionPrefix + provider
  sessionPermissions.delete(key)
  try { localStorage.removeItem(key) } catch { /* Storage may be unavailable. */ }
}

export function writeConnection(provider: Provider, connection?: Connection) {
  const state = readConnections()
  if (connection) {
    const previous = state.profiles[provider]
    state.profiles[provider] = previous?.key === connection.key && previous.model === connection.model ? previous : { key: connection.key, model: connection.model }
    state.active = provider
  } else {
    forgetPermission(provider)
    delete state.profiles[provider]
    if (state.active === provider) delete state.active
  }
  localStorage.setItem(connectionStorage, JSON.stringify(state))
  window.dispatchEvent(new Event(connectionChanged))
}

export function recordConnectionCheck(provider: Provider, tested: Connection, check: ConnectionCheck) {
  const state = readConnections()
  const current = state.profiles[provider]
  if (state.active !== provider || current?.model !== tested.model || current.key !== tested.key) return false
  state.profiles[provider] = { ...current, check }
  localStorage.setItem(connectionStorage, JSON.stringify(state))
  return true
}

export function clearConnections() {
  pendingPermissions.clear()
  sessionPermissions.clear()
  const remembered = Object.keys(localStorage).filter(key => key.startsWith(permissionPrefix))
  for (const key of remembered) localStorage.removeItem(key)
  for (const provider of [...Object.keys(providers), 'server']) forgetPermission(provider)
  localStorage.removeItem(connectionStorage)
  window.dispatchEvent(new Event(connectionChanged))
}
