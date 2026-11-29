import { Readable } from 'node:stream'
import { createAiHandler, jsonResponse } from './ai.mjs'

export function aiMiddleware(env) {
  const handle = createAiHandler(env)
  return async (incoming, outgoing, next) => {
    if (!incoming.url?.startsWith('/api/ai/')) return next()
    const controller = new AbortController()
    outgoing.once('close', () => {
      if (!outgoing.writableFinished) controller.abort()
    })
    let response
    try {
      const protocol = incoming.socket.encrypted ? 'https' : 'http'
      const url = new URL(incoming.url, protocol + '://' + incoming.headers.host)
      const withBody = incoming.method !== 'GET' && incoming.method !== 'HEAD'
      const request = new Request(url, {
        method: incoming.method, headers: incoming.headers, signal: controller.signal,
        ...(withBody ? { body: Readable.toWeb(incoming), duplex: 'half' } : {}),
      })
      response = await handle(request)
    } catch {
      response = jsonResponse(400, { error: 'invalid_request' })
    }
    if (outgoing.destroyed) return
    outgoing.writeHead(response.status, Object.fromEntries(response.headers))
    outgoing.end(await response.text())
  }
}
