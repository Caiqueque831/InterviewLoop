import { routeHref } from './site'
import { BriefcaseBusiness, FileUp } from 'lucide-react'
import { setSampleMode } from './material-settings'
import { ModelCheck } from './model-check'
import { confirmAction } from './confirmation'
import { useEffect, useRef, useState } from 'react'
import { AiResponseError, aiErrorMessages, aiFailureMessage, testAiConnection } from './ai'
import { connectionChanged, connectionStorage, defaultModel, providers, readConnections, recordConnectionCheck, writeConnection, type ConnectionCheck, type Provider } from './ai-connection'
import { useTranslation } from './locale'
import type { Language } from './model'
import type { useServiceStatus } from './navigation'

export function ConnectionSettings({ language, status, onboarding = false }: { language: Language; onboarding?: boolean; status: ReturnType<typeof useServiceStatus> }) {
  const t = useTranslation()
  const [saved, setSaved] = useState(readConnections)
  const [provider, setProvider] = useState<Provider>(saved.active ?? 'openai')
  const [model, setModel] = useState(saved.profiles[provider]?.model ?? defaultModel(provider))
  const [key, setKey] = useState('')
  const [note, setNote] = useState('')
  const [error, setError] = useState(false)
  const [testing, setTesting] = useState(false)
  const [recent, setRecent] = useState<ConnectionCheck>()
  const running = useRef<AbortController>(null)
  const profile = saved.profiles[provider]
  const modelId = model.trim()
  const token = key.trim() || profile?.key || ''
  const valid = /^[!-~]{1,200}$/.test(modelId) && /^[!-~]{1,1024}$/.test(token)
  const matches = Boolean(profile && modelId === profile.model && token === profile.key)
  const changed = saved.active !== provider || !matches
  const serverOnly = provider === 'openai' && !saved.active && !profile && !key && modelId === defaultModel(provider) && Boolean(status?.configured)
  const result = recent ?? (matches ? profile?.check : undefined)
  const diagnosticCode = result?.code && Object.hasOwn(aiErrorMessages, result.code) ? result.code : undefined
  const scopeLabel = serverOnly ? t('服务端 / Server') : matches ? t('已保存 / Saved') : t('尚未保存 / Unsaved')
  const lastTest = result?.state === 'verified' ? t('上次测试通过 / Last test passed') : t('上次测试失败 / Last test failed')
  const statusLabel = testing ? t('正在验证 / Testing') : result ? scopeLabel + ' · ' + lastTest
    : serverOnly || matches ? scopeLabel + ' · ' + t('待验证 / Untested')
    : valid || key || profile ? t('有更改待保存 / Unsaved changes') : t('等待填写配置 / No browser connection')

  const showMaterialActions = Boolean((!changed && profile) || serverOnly)

  function usePersonalMaterials(event: React.MouseEvent<HTMLAnchorElement>) {
    try { setSampleMode(false) }
    catch {
      event.preventDefault()
      feedback('未能打开个人档案。请检查浏览器是否允许本站存储数据。 / Could not open your profile. Check browser storage permissions.', true)
    }
  }

  function clearFeedback() {
    running.current?.abort()
    running.current = null
    setTesting(false)
    setRecent(undefined)
    setNote('')
    setError(false)
  }
  function reset(next: Provider, state = readConnections()) {
    clearFeedback()
    setProvider(next)
    setModel(state.profiles[next]?.model ?? defaultModel(next))
    setKey('')
  }
  useEffect(() => {
    function update() {
      const state = readConnections()
      setSaved(state)
      reset(state.active ?? 'openai', state)
    }
    function sync(event: StorageEvent) { if (!event.key || event.key === connectionStorage) update() }
    window.addEventListener(connectionChanged, update)
    window.addEventListener('storage', sync)
    return () => {
      window.removeEventListener(connectionChanged, update)
      window.removeEventListener('storage', sync)
      running.current?.abort()
    }
  }, [])
  function feedback(message: string, failed = false) { setError(failed); setNote(message) }
  async function test() {
    if (running.current || (!valid && !serverOnly)) return
    const controller = new AbortController()
    running.current = controller
    setTesting(true)
    setNote('')
    const credentials = serverOnly ? undefined : { provider, model: modelId, key: token }
    let check: ConnectionCheck
    try {
      await testAiConnection(language, credentials, controller.signal)
      check = { state: 'verified', at: new Date().toISOString() }
    } catch (err) {
      const code = err instanceof Error && Object.hasOwn(aiErrorMessages, err.message) ? err.message : 'app_proxy_response'
      check = { state: 'failed', at: new Date().toISOString(), code,
        ...(err instanceof AiResponseError ? { httpStatus: err.httpStatus, upstreamStatus: err.upstreamStatus, requestId: err.requestId } : {}) }
    }
    if (controller.signal.aborted || running.current !== controller) return
    setRecent(check)
    // A draft test never activates a provider, saves a key, or changes its prior verification.
    if (credentials && matches && saved.active === provider) {
      try {
        if (recordConnectionCheck(provider, credentials, check)) setSaved(readConnections())
      } catch { feedback('本次结果仅显示在此页面，浏览器未能保存测试状态。 / The result is shown for this visit. The browser could not save its test status.') }
    }
    running.current = null
    setTesting(false)
  }
  return <section className="card form settings-ai" id="ai-connection">
    <header className="settings-heading"><h2>{t('AI 连接 / AI connection')}</h2><span className="meta connection-state" role="status" data-state={testing ? 'testing' : result?.state ?? 'untested'}>{statusLabel}</span></header>
    <p>{t('测试时，本站代理会使用当前填写的模型和密钥向所选服务商发起请求。点「保存配置」后，这组配置会保存在当前浏览器，供备题与复盘使用。 / Testing sends a request through the app proxy to the selected provider with the model and key entered below. Save the connection in this browser to use it for preparation and review.')}</p>
    {provider === 'openai' && <p className="meta">{t('复盘市场题时，OpenAI 可能使用公开的地区和品类关键词联网检索，按服务商规则计费。 / OpenAI may search public market and product terms when reviewing market questions. Provider search charges may apply.')}</p>}
    <form className="form" onSubmit={event => {
      event.preventDefault()
      if (!valid) {
        feedback('请检查模型 ID 和 API Key，两个字段均需填写且不能包含空格。 / Enter a model ID and API key without spaces.', true)
        return
      }
      try {
        writeConnection(provider, { model: modelId, key: token })
        if (recent && recordConnectionCheck(provider, { model: modelId, key: token }, recent)) setSaved(readConnections())
        feedback('此配置已保存在当前浏览器。 / Connection saved in this browser.')
      } catch { feedback('保存失败，请检查浏览器存储权限。 / Could not save. Check browser storage permissions.', true) }
    }}>
      <div className="connection-fields">
        <label>{t('服务商 / Provider')}<select value={provider} onChange={e => reset(e.target.value as Provider)}>
          {Object.entries(providers).map(([id, name]) => <option key={id} value={id}>{name}</option>)}
        </select></label>
        <label>{t('模型 ID / Model ID')}<input value={model} required maxLength={200} spellCheck={false}
          onChange={e => { clearFeedback(); setModel(e.target.value) }} /></label>
      </div>
      <label>API Key<input type="password" autoComplete="new-password" spellCheck={false} value={key} required={!profile}
        placeholder={profile ? t('已保存 · 输入新 Key 可替换 / Saved · Enter a new key to replace it') : t('粘贴服务商的 API Key / Paste your provider API key')}
        onChange={e => { clearFeedback(); setKey(e.target.value) }} /></label>
      <div className="actions">
        <button className="primary" type="button" disabled={testing || !(serverOnly || valid)} onClick={test}>
          {testing ? t('正在测试连接 / Testing connection') : serverOnly ? t('测试原有服务端连接 / Test server connection') : t('测试连接 / Test connection')}</button>
        <button type="submit" disabled={!changed || !valid || testing}>{t('保存配置 / Save connection')}</button>
        {profile && <button className="danger" type="button" disabled={testing} onClick={async () => {
          if (!await confirmAction(t('清除此服务商在当前浏览器保存的配置？ / Remove this provider’s saved connection from this browser?'), t('清除此配置 / Remove connection'), { destructive: true })) return
          try { writeConnection(provider); feedback('已清除此服务商的本地配置。 / This provider’s local connection was removed.') }
          catch { feedback('清除失败，请检查浏览器存储权限。 / Could not clear settings. Check browser storage permissions.', true) }
        }}>{t('清除此配置 / Remove connection')}</button>}
      </div>
    </form>
    {note && <p role={error ? 'alert' : 'status'} className={error ? 'notice error' : 'notice'}>{t(note)}</p>}
    {result && !testing && <div role={result.state === 'failed' ? 'alert' : 'status'} className={result.state === 'failed' ? 'notice error' : 'notice'}>
      <strong>{serverOnly ? t('服务端连接 / Server connection') : providers[provider] + ' · ' + modelId}</strong>
      <p>{result.state === 'verified' ? t('模型已返回有效响应。 / The model returned a valid response.')
        : t(aiFailureMessage(diagnosticCode, result.upstreamStatus) ?? aiErrorMessages.app_proxy_response)}</p>
      <small><time dateTime={result.at}>{new Date(result.at).toLocaleString(language === 'zh' ? 'zh-CN' : 'en-US')}</time>
        {diagnosticCode && <> · <code>{diagnosticCode}</code></>}
        {result.httpStatus && <> · {t('本站 HTTP / Site HTTP')} {result.httpStatus}</>}
        {result.upstreamStatus && <> · {diagnosticCode === 'provider_gateway_auth' ? t('上游网关 HTTP / Upstream gateway HTTP') : t('服务商 HTTP / Provider HTTP')} {result.upstreamStatus}</>}
        {result.requestId && <> · {t('请求编号 / Request ID')} <code>{result.requestId}</code></>}</small>
    </div>}
    {showMaterialActions && <nav className="actions connection-materials" aria-label={t('准备个人面试材料 / Prepare your interview materials')}>
      <a className="next-step-action" href={routeHref('/profile#resume')} onClick={usePersonalMaterials}><FileUp size={18} aria-hidden="true"/>{t('导入简历 / Import résumé')}</a>
      <a className="next-step-action secondary-action" href={routeHref('/profile#edit-target-role')} onClick={usePersonalMaterials}><BriefcaseBusiness size={18} aria-hidden="true"/>{t('粘贴职位描述（JD） / Paste job description (JD)')}</a>
    </nav>}
    {showMaterialActions && <ModelCheck key={[provider, model, language, status?.configured].join('-')} language={language} />}
    {onboarding && !showMaterialActions && <div className="actions"><a className="next-step-action secondary-action" href={routeHref('/')}>{t('回到首次设置 / Back to first steps')}</a></div>}
  </section>
}
