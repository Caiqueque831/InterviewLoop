import { randomUUID } from 'node:crypto'
import { readFile, rename, rm, writeFile } from 'node:fs/promises'
import { stdin, stdout } from 'node:process'
import { createInterface } from 'node:readline/promises'
import { Writable } from 'node:stream'
import { parseEnv } from 'node:util'

const envFile = new URL('../.env.local', import.meta.url)
const providers = ['openai', 'groq', 'openai-compatible', 'llamacpp']
const managedBlock = /^# >>> InterviewLoop AI >>>\r?\n[\s\S]*?^# <<< InterviewLoop AI <<<\r?(?:\n|$)/gm
const terminalRequired = '请在电脑终端中运行 npm run setup:ai。 / Run npm run setup:ai in your terminal.'

class SetupError extends Error {}

async function readConfig() {
  try {
    return await readFile(envFile, 'utf8')
  } catch (error) {
    if (error.code === 'ENOENT') return ''
    throw error
  }
}

function quoteEnv(value) {
  if (/^[A-Za-z0-9_.:/-]*$/.test(value)) return value
  const quote = ["'", '"', '`'].find(mark => !value.includes(mark))
  if (!quote || /[\r\n\u0000]/.test(value)) {
    throw new SetupError('输入包含配置文件无法表示的字符。 / A value contains unsupported characters.')
  }
  return quote + value.replaceAll('$', '\\$') + quote
}

function baseAddress(value, localModel) {
  try {
    const url = new URL(value)
    const loopback = ['localhost', '127.0.0.1'].includes(url.hostname)
    const validProtocol = localModel ? loopback && url.protocol === 'http:' : url.protocol === 'https:'
    if (validProtocol && !url.username && !url.password && !url.search && !url.hash) {
      return url.href.replace(/\/chat\/completions\/?$/, '').replace(/\/$/, '')
    }
  } catch {
    // Invalid or missing URL.
  }
  throw new SetupError(localModel
    ? '请输入本机 HTTP 地址（localhost 或 127.0.0.1）。 / Enter a local HTTP URL.'
    : '请输入不带登录信息、参数或片段的 HTTPS 地址。 / Enter an HTTPS URL without credentials, query parameters, or a fragment.')
}

async function saveConfig(original, values) {
  const preserved = original.replace(managedBlock, '')
  const separator = preserved && !preserved.endsWith('\n') ? '\n' : ''
  const assignments = Object.entries(values).map(([name, value]) => name + '=' + quoteEnv(value))
  const updated = [
    preserved + separator + '# >>> InterviewLoop AI >>>',
    ...assignments,
    '# <<< InterviewLoop AI <<<',
    '',
  ].join('\n')
  if (await readConfig() !== original) {
    throw new SetupError('配置已被另一进程修改，请重新运行。 / The configuration changed. Run setup again.')
  }
  const temporary = new URL('../.env.setup-' + randomUUID(), import.meta.url)
  try {
    await writeFile(temporary, updated, { mode: 0o600, flag: 'wx' })
    await rename(temporary, envFile)
  } finally {
    await rm(temporary, { force: true })
  }
}

async function setup() {
  if (!stdin.isTTY || !stdout.isTTY) throw new SetupError(terminalRequired)

  const original = await readConfig()
  const existing = Object.fromEntries(Object.entries(parseEnv(original))
    .map(([name, value]) => [name, value.replaceAll('\\$', '$')]))
  const previousProvider = existing.INTERVIEWLOOP_AI_PROVIDER
  const defaultChoice = Math.max(0, providers.indexOf(previousProvider)) + 1
  const abort = new AbortController()
  let muted = false
  const output = new Writable({
    write(chunk, encoding, done) {
      if (muted) done()
      else stdout.write(chunk, encoding, done)
    },
  })
  const prompt = createInterface({ input: stdin, output, terminal: true, historySize: 0 })
  prompt.on('SIGINT', () => abort.abort())
  const ask = async (question, defaultValue = '') =>
    (await prompt.question(question + (defaultValue ? ' [' + defaultValue + ']' : '') + ': ',
      { signal: abort.signal })).trim() || defaultValue

  try {
    stdout.write('InterviewLoop AI\n1. OpenAI\n2. Groq\n3. OpenAI-compatible\n4. llama.cpp\n')
    const choice = await ask('选择服务商 / Provider', String(defaultChoice))
    const provider = /^[1-4]$/.test(choice) ? providers[Number(choice) - 1] : undefined
    if (!provider) throw new SetupError('请选择 1 至 4。 / Choose a number from 1 to 4.')

    const sameProvider = provider === previousProvider
    const currentModel = sameProvider ? existing.INTERVIEWLOOP_AI_MODEL : ''
    const defaultModel = currentModel || (provider === 'openai' ? 'gpt-6-luna'
      : provider === 'llamacpp' ? 'qwen3-4b-instruct.gguf' : '')
    const model = await ask('模型 ID / Model ID', defaultModel)
    if (!model || !/^[\x21-\x7e]+$/.test(model)) {
      throw new SetupError('请输入有效的模型 ID。 / Enter a valid model ID.')
    }

    const localModel = provider === 'llamacpp'
    const currentBase = sameProvider ? existing.INTERVIEWLOOP_AI_BASE_URL || '' : ''
    const base = localModel || provider === 'openai-compatible'
      ? baseAddress(await ask('API Base URL', currentBase || (localModel ? 'http://127.0.0.1:11435/v1' : '')), localModel)
      : ''

    let key = ''
    if (!localModel) {
      const previousKey = sameProvider && (provider !== 'openai-compatible' || currentBase === base)
        ? existing.INTERVIEWLOOP_AI_KEY || '' : ''
      const keyPrompt = previousKey
        ? 'API Key（隐藏输入，回车保留现有密钥） / Hidden input, Enter keeps the saved key: '
        : 'API Key（隐藏输入） / Hidden input: '
      stdout.write(keyPrompt)
      muted = true
      try {
        key = (await prompt.question('', { signal: abort.signal })).trim() || previousKey
      } finally {
        muted = false
        stdout.write('\n')
      }
      if (!key || !/^[\x21-\x7e]+$/.test(key)) {
        throw new SetupError('请输入有效的 API Key。 / Enter a valid API key.')
      }
    }

    await saveConfig(original, {
      INTERVIEWLOOP_AI_PROVIDER: provider,
      INTERVIEWLOOP_AI_MODEL: model,
      INTERVIEWLOOP_AI_BASE_URL: base,
      INTERVIEWLOOP_AI_KEY: key,
    })
    stdout.write('已保存。重启应用，在「设置」中测试 AI 连接。 / Saved. Restart the app and test AI in Settings.\n')
  } finally {
    prompt.close()
  }
}

try {
  await setup()
} catch (error) {
  const message = error instanceof SetupError ? error.message
    : error.name === 'AbortError' ? '已取消。 / Canceled.'
      : '无法读取或保存本地配置。 / Could not read or save the local configuration.'
  process.stderr.write(message + '\n')
  process.exitCode = 1
}
