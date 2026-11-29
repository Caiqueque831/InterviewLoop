import { sampleAiResponse } from './demo-ai'
import { isPagesBuild } from './site'
import { confirmAction } from './confirmation'
import { activeConnection, allowAiUse, providers, connectionChanged, connectionStorage, safeHttpStatus, safeProviderRequestId, type Provider } from './ai-connection'
import type { Experience, Language } from './model'

export const pagesAiNotice = '课堂版支持预置示例和手动练习，实时 AI 生成、评分和翻译需要带后端的版本。 / The classroom edition supports preset examples and manual practice. Live AI generation, scoring, and translation require the server-enabled edition.'

export interface PreparedContent {
  question: string
  focus: string
  outline: string[]
  script: string
  followUps: { question: string; answer: string }[]
  missing: string[]
}

export type GeneratedPreparation = PreparedContent & {
  sourceIds: string[]
  evidence: { sourceId: string; quote: string }[]
  checklist: { text: string; priority: 'high' | 'medium' | 'low' }[]
}

export type ExtractedExperience = Omit<Experience, 'id' | 'evidence'> & { quote: string; sourceStart?: number; sourceEnd?: number }

const cache = new Map<string, unknown>()
let cacheRevision = 0
let serverRecipient = 'server'
export const aiRecipient = () => activeConnection()?.provider ?? serverRecipient

export function clearAiCache() {
  cacheRevision++
  cache.clear()
}

if (typeof window !== 'undefined') {
  window.addEventListener(connectionChanged, clearAiCache)
  window.addEventListener('storage', event => {
    if (!event.key || event.key === connectionStorage) clearAiCache()
  })
}

export async function aiRequest<T>(route: string, reportLanguage: Language, input: unknown, refresh = false, signal?: AbortSignal, sample = false): Promise<T> {
  if (sample) {
    signal?.throwIfAborted()
    return structuredClone(sampleAiResponse(route, input, reportLanguage)) as T
  }
  if (isPagesBuild) throw new AiResponseError('pages_ai_unavailable')
  const personal = activeConnection()
  const revision = cacheRevision
  const body = JSON.stringify({ reportLanguage, input })
  let key: string | undefined
  if (route !== 'test' && route !== 'speech' && globalThis.crypto?.subtle) {
    const digest = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(JSON.stringify([personal?.provider, personal?.model, route, body])))
    key = Array.from(new Uint8Array(digest)).join(',')
  }
  signal?.throwIfAborted()
  if (key && revision === cacheRevision && !refresh && cache.has(key)) return structuredClone(cache.get(key)) as T
  if (route !== 'test') {
    const scope = personal?.provider ?? serverRecipient
    const recipient = scope === 'openai' || scope === 'groq' ? providers[scope] : reportLanguage === 'zh' ? '当前配置的 AI 服务' : 'the configured AI service'
    const zh = reportLanguage === 'zh'
    const allowed = await allowAiUse(scope, () => confirmAction(
      zh ? `允许使用 ${recipient}？` : `Use ${recipient}?`,
      zh ? '允许并继续' : 'Allow and continue',
      { description: zh
        ? '生成时会将此次操作选用的简历、岗位或面试材料发给该服务。此浏览器会记住你的选择。'
        : 'Each time you generate, this service receives the résumé, role or interview material used for that task. This browser will remember your choice.' },
    ))
    if (!allowed) throw new Error('consent_cancelled')
    signal?.throwIfAborted()
  }
  const output = await fetchAiOutput<T>(route, body, personal, signal)
  const partial = typeof output === 'object' && output !== null && 'omitted' in output && typeof output.omitted === 'number' && output.omitted > 0
  if (key && revision === cacheRevision && !partial) {
    if (cache.size >= 30) cache.delete(cache.keys().next().value!)
    cache.set(key, output)
  }
  return structuredClone(output)
}

type RequestConnection = { provider: Provider; model: string; key: string }

export async function testAiConnection(reportLanguage: Language, credentials: RequestConnection | undefined, signal: AbortSignal) {
  const result = await fetchAiOutput<{ connected?: boolean }>('test', JSON.stringify({ reportLanguage, input: {} }), credentials, signal)
  if (result?.connected !== true) throw new AiResponseError('app_proxy_response')
}

async function fetchAiOutput<T>(route: string, body: string, personal?: RequestConnection, signal?: AbortSignal): Promise<T> {
  if (isPagesBuild) throw new AiResponseError('pages_ai_unavailable')
  let response: Response
  try {
    response = await fetch('/api/ai/' + route, {
      method: 'POST', headers: { 'Content-Type': 'application/json', ...(personal ? {
        Authorization: 'Bearer ' + personal.key, 'X-InterviewLoop-Provider': personal.provider,
        'X-InterviewLoop-Model': personal.model,
      } : {}) }, body, signal, redirect: 'error',
    })
  } catch {
    signal?.throwIfAborted()
    throw new AiResponseError('app_proxy_network')
  }
  let payload
  try { payload = await response.json() } catch { signal?.throwIfAborted() }
  if (!response.ok || !payload || !Object.hasOwn(payload, 'output') || payload.output == null) {
    if (typeof payload?.error === 'string' && Object.hasOwn(aiErrorMessages, payload.error)) {
      throw new AiResponseError(payload.error, response.status, safeHttpStatus(payload.upstreamStatus), safeProviderRequestId(payload.requestId, personal?.key),
        typeof payload.writingCheck === 'string' && Object.hasOwn(writingFeedback, payload.writingCheck) ? payload.writingCheck : undefined)
    }
    throw new AiResponseError(proxyFailure(response), response.status)
  }
  return payload.output as T
}

export async function aiStatus(): Promise<{ configured: boolean; local?: boolean; ready?: boolean; speech?: boolean }> {
  if (isPagesBuild) return { configured: false }
  const connection = activeConnection()
  if (connection) return { configured: true, ready: true, speech: connection.provider === 'openai' }
  const response = await fetch('/api/ai/status', { cache: 'no-store' })
  if (!response.ok) return { configured: false }
  const status = await response.json()
  if (typeof status.recipient === 'string') serverRecipient = status.recipient
  return status
}

export class AiResponseError extends Error {
  constructor(code: string, public readonly httpStatus?: number, public readonly upstreamStatus?: number, public readonly requestId?: string, public readonly writingCheck?: string) { super(code) }
}

function proxyFailure(response: Response) {
  const { status } = response
  if (status === 401 || status === 403) return 'app_proxy_access'
  if (status === 404 || status === 405 || status === 410) return 'app_proxy_missing'
  if (status === 429) return 'app_proxy_rate'
  if (status >= 500) return 'app_proxy_unavailable'
  if (response.headers.get('content-type')?.includes('text/html')) return 'app_proxy_html'
  return 'app_proxy_response'
}

export const aiErrorMessages: Record<string, string> = {
  pages_ai_unavailable: pagesAiNotice,
  consent_cancelled: '',
  candidate_question: '这是一段候选人反问，已作为面试对话保留。 / This candidate question is kept as part of the interview conversation.',
  sample_mismatch: '此预置回答仅适用于对应的教学材料。请恢复示例材料，或连接模型为当前内容生成回答。 / This example requires the matching teaching material. Restore the sample or connect a model for your content.',
  unconfigured: 'AI 服务尚未配置。 / The AI service is not configured.',
  model_unavailable: '本地模型正在加载或未启动，请稍后重试。 / The local model is loading or stopped. Try again shortly.',
  quota: 'AI 请求达到额度限制，请稍后重试。 / The AI request limit was reached. Try again later.',
  provider_billing: '服务商账户的 API 额度已用完。请检查账户余额和项目预算。 / The provider account has no API credit available. Check the balance and project budget.',
  upstream: '本站 AI 代理未取得可用的模型响应。请稍后重试；若持续出现，可将错误码交给网站维护者排查代理日志。 / The app proxy could not obtain a usable model response. Retry shortly. If it persists, share the error code with the site operator to check the proxy logs.',
  provider_network: '本站 AI 代理与模型服务商之间的网络连接失败。网站维护者可检查代理的出站网络。 / The app proxy could not reach the model provider. The site operator can check outbound connectivity.',
  provider_unavailable: '模型服务商或其网关暂时不可用。请稍后重试。 / The model provider or its gateway is temporarily unavailable. Try again shortly.',
  provider_request: '模型服务商未接受当前接口格式，或未返回可读的 API 响应。请核对模型是否支持该接口。 / The provider rejected the request format or returned an unreadable API response. Check the model’s API compatibility.',
  provider_permission: '服务商拒绝了这次访问。请在服务商控制台核对项目权限、模型访问和 IP 或地区限制。 / The provider denied access. Check project permissions, model access, and IP or region restrictions in the provider console.',
  app_proxy_access: '网站网关拒绝了 AI 接口请求。请检查站点登录或访问权限。 / The site gateway denied access to the AI endpoint. Check site sign-in or access permissions.',
  app_proxy_missing: '当前站点没有提供该 AI 接口。请检查部署是否包含 /api/ai/ 路由。 / The AI endpoint is missing on this site. Check that the deployment includes the /api/ai/ route.',
  app_proxy_html: 'AI 接口返回了网页。请检查站点是否将 /api/ai/ 转发到了 AI 后端。 / The AI endpoint returned a webpage. Check that this site routes /api/ai/ to the AI backend.',
  app_proxy_response: '网站 AI 接口返回了无法识别的响应。网站维护者可检查 /api/ai/ 的响应格式。 / The site AI endpoint returned an unrecognized response. The site operator can inspect the /api/ai/ response format.',
  app_proxy_network: '浏览器未收到网站 AI 接口的响应。请检查网络及当前站点是否可访问。 / The browser received no response from the site AI endpoint. Check your network and access to this site.',
  app_proxy_unavailable: '网站 AI 接口或部署网关暂时无法处理请求。请稍后重试，或联系网站维护者。 / The site AI endpoint or its deployment gateway is unavailable. Retry shortly or contact the site operator.',
  app_proxy_rate: '网站网关限制了这次请求。请稍后重试。 / The site gateway rate-limited this request. Try again shortly.',
  invalid_request: '网站 AI 接口拒绝了请求格式或来源。请从当前站点重新打开页面，或联系网站维护者。 / The app rejected the request format or origin. Reopen the current site or contact its operator.',
  provider_auth: '服务商明确返回了 invalid_api_key。请在所选服务商的项目中复制完整密钥，粘贴到此页的 API Key 栏后重新测试。 / The provider explicitly returned invalid_api_key. Copy the full secret key from your project with the selected provider, paste it in the API Key field here, and test again.',
  provider_auth_missing: '服务商报告未收到 API 密钥。请在此页填入完整密钥后重测。若仍提示缺少密钥，请让网站维护者检查代理是否转发了认证请求头。 / The provider reported that the API key was missing. Enter the full key here and test again. If the error persists, ask the site operator to check that the proxy forwards the authorization header.',
  provider_auth_unconfirmed: '这次认证未通过，服务商没有给出具体原因。请重测，若仍失败，可提供测试时间和下方诊断信息给网站维护者排查。 / Authentication failed without a specific reason from the provider. Test again. If it persists, give the site operator the test time and diagnostics shown below.',
  provider_gateway_auth: '上游网关返回了认证错误。请让网站维护者核对代理的上游地址、网关认证与访问策略。 / An upstream gateway returned an authentication error. Ask the site operator to check the proxy destination, gateway authentication and access policy.',
  model_busy: '本地模型正在处理另一项任务。等它完成后再生成。 / The local model is processing another task. Wait for it to finish before generating again.',
  timeout: '生成超时，请重试。 / Generation timed out. Try again.',
  too_large: '提交内容过长，请缩短后重试。 / The submitted material is too long. Shorten it and try again.',
  wrong_language: '模型没有按所选语言出题。可重新生成此题。 / The model used the wrong language. Generate the question again.',
  output_format: '模型没有按要求生成完整内容。可重新生成，或在设置中更换模型。 / The model left part of the result incomplete. Generate again or choose another model in Settings.',
  speech_unavailable: '当前 API 无法播放此音色。可在搭子设置中选择系统声音，或检查账号的音频模型权限。 / This audio voice is unavailable. Choose a device voice in buddy settings or check audio model access.',
  incomplete_script: '模型返回了填空提纲。可重新生成完整逐字稿，或在设置中切换模型。 / The model returned a fill-in outline. Generate a complete answer again or switch models in Settings.',
  source_mismatch: '模型未能用原文支撑这次结果。请选一段相关原文再生成。 / The result could not be matched to the source. Select a relevant passage and generate again.',
  output_incomplete: '模型输出中途结束。缩短本次材料后再生成。 / The response was cut short. Try again with a shorter excerpt.',
  translation_mismatch: '译文没有保留原文中的数字或条目。可重新翻译。 / The translation changed a number or entry. Translate again.',
  model_not_found: '服务商未找到此模型。请在设置中核对模型名称及访问权限。 / The provider could not find this model. Check the model name and access in Settings.',
  model_refused: '模型未回答本次请求。可以调整所选内容后再试。 / The model declined this request. Adjust the selected material and try again.',
}

export function aiFailureMessage(code?: string, upstreamStatus?: number) {
  if (code === 'provider_auth' && upstreamStatus !== 401) {
    return '上次认证未通过。请重新测试连接，以确认服务商返回的具体原因。 / The previous authentication check failed. Test the connection again to get a more specific diagnosis.'
  }
  return code && Object.hasOwn(aiErrorMessages, code) ? aiErrorMessages[code] : undefined
}

const writingFeedback: Record<string, string> = {
  measurement: '稿件里的指标与原文不一致，已保留原稿。可重新生成，或补充准确的指标口径。 / The draft changed a measurement. Regenerate or add the correct metric to your source.',
  ownership: '稿件把岗位或团队成果归到了个人名下。可重新生成，或补充你负责的部分。 / The draft misattributed a role or an outcome. Regenerate or clarify your contribution.',
  evidence: '模型引用的内容与所选原文不一致。可以保留当前要点重新生成。 / The draft cited the wrong evidence. Try again with the current selection.',
  intent: '这份稿件偏离了原问题，可以重新生成。 / The draft drifted from the question. Generate another answer.',
  reasoning: '稿件还没讲清具体判断和做法，可以针对同一要点重新生成。 / The draft needs a clearer decision and method. Try again with this point.',
  structure: '模型未完成这份参考稿的结构。可以保留原材料重新生成。 / The model did not finish the requested structure. Try again with the current material.',
}

export function aiError(error: unknown) {
  if (error instanceof AiResponseError && error.writingCheck && Object.hasOwn(writingFeedback, error.writingCheck)) return writingFeedback[error.writingCheck]
  return (error instanceof Error ? aiFailureMessage(error.message, error instanceof AiResponseError ? error.upstreamStatus : undefined) : undefined)
    ?? 'AI 请求失败，请重试。 / The AI request failed. Try again.'
}

export function contentValues(content: PreparedContent) {
  return [content.question, content.focus, content.script, ...content.outline,
    ...content.followUps.flatMap(item => [item.question, item.answer]), ...content.missing]
}

export function withContentValues(content: PreparedContent, values: string[]): PreparedContent {
  const [question, focus, script, ...rest] = values
  const outline = rest.splice(0, content.outline.length)
  const followUps = content.followUps.map(() => ({ question: rest.shift()!, answer: rest.shift()! }))
  return { question, focus, script, outline, followUps, missing: rest }
}
