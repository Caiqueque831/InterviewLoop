import { routeHref } from './site'
import { Pause, Play, Square, Volume2 } from 'lucide-react'
import { useEffect, useRef, useState } from 'react'
import { aiError, aiRequest } from './ai'
import { useTranslation } from './locale'
import type { CompanionGender, Language } from './model'

const voiceNames = {
  male: /(?:\bmale\b|男声|男聲|yun(?:xi|yang|jian|feng|hao|ze)|云[希扬健枫皓泽]|雲[希揚健楓皓澤]|zhiwei|zhi-?yu|yunzhe|li-?mu|kangkang|康康|rocko|reed|eddy|grandpa|daniel|david|alex\b|mark\b|aaron|james|george|ryan|guy\b|andrew)/i,
  female: /(?:\bfemale\b|女声|女聲|xiao(?:xiao|yi|chen|han|meng|mo|rui|xuan|yu|zhen)|晓|曉|huihui|hui-?hui|ting[ -]?ting|婷婷|慧慧|meijia|mei[ -]?jia|samantha|susan|serena|victoria|zira|aria|jenny|jane|sonia|joanna|karen|grandma|flo\b|sandy|shelley)/i,
}
export function languageVoices(voices: SpeechSynthesisVoice[], language: Language) {
  const tag = (voice: SpeechSynthesisVoice) => voice.lang.toLowerCase().replaceAll('_','-')
  const preferred = language === 'zh' ? /^(zh-(cn|hans)|cmn)/ : /^en-us/
  return voices.filter(v => language === 'en' ? /^en(?:-|$)/.test(tag(v)) : /^(zh|cmn)(?:-|$)/.test(tag(v)) && !/yue|zh-hk/.test(tag(v)))
    .sort((a,b) => Number(preferred.test(tag(b))) - Number(preferred.test(tag(a))))
}

export function selectDeviceVoice(voices: SpeechSynthesisVoice[], language: Language, gender: CompanionGender, uri?: string) {
  const matches = languageVoices(voices, language)
  const saved = matches.find(voice => voice.voiceURI === uri)
  if (saved) return saved
  if (language === 'zh') {
    const xiaoxiao = matches.find(voice => /^Microsoft Xiaoxiao Online \(Natural\) - Chinese \(Mainland\)$/i.test(voice.name))
      ?? matches.find(voice => {
        const name = voice.name + ' ' + voice.voiceURI
        return /microsoft|微软|微軟/i.test(name) && /xiaoxiao|晓晓|曉曉/i.test(name) && /online|natural|neural|在线|線上|自然/i.test(name)
      })
    if (xiaoxiao) return xiaoxiao
  }
  return matches.find(voice => voiceNames[gender].test(voice.name)) ?? matches.find(voice => voice.default) ?? matches[0]
}
export function useDeviceVoices() {
  const synth = typeof window === 'undefined' ? undefined : window.speechSynthesis
  const [voices, setVoices] = useState<SpeechSynthesisVoice[]>([])
  useEffect(() => {
    if (!synth?.getVoices) return
    const refresh = () => setVoices(synth.getVoices())
    refresh()
    synth.addEventListener?.('voiceschanged', refresh)
    return () => synth.removeEventListener?.('voiceschanged', refresh)
  }, [synth])
  return voices
}

type PlayState = 'idle' | 'loading' | 'playing' | 'paused'
export function QuestionReader({ text, language, gender, voiceURI, cloud, disabled, preview, onActive }: {
  text: string; language: Language; gender: CompanionGender; voiceURI?: string; cloud?: boolean
  disabled?: boolean; preview?: boolean; onActive?: (active: boolean) => void
}) {
  const t = useTranslation()
  const synth = typeof window === 'undefined' ? undefined : window.speechSynthesis
  const useCloud = cloud && voiceURI === 'openai'
  const [state,setState] = useState<PlayState>('idle')
  const [notice,setNotice] = useState('')
  type Playback = { controller: AbortController; line?: SpeechSynthesisUtterance; audio?: HTMLAudioElement }
  const session = useRef<Playback | null>(null)
  const cachedAudio = useRef<{ key: string; audio: string } | undefined>(undefined)
  const active = useRef(onActive)
  active.current = onActive
  function release() {
    const previous = session.current
    if (!previous) return
    session.current = null
    previous.controller.abort()
    if (previous.line) { previous.line.onend = previous.line.onerror = null; synth?.cancel() }
    if (previous.audio) { previous.audio.onended = previous.audio.onerror = null; previous.audio.pause(); previous.audio.removeAttribute('src'); previous.audio.load() }
    active.current?.(false)
  }
  function stop() { release(); setState('idle') }
  useEffect(() => {
    setState('idle'); setNotice('')
    return release
  }, [text,language,gender,voiceURI,cloud])
  useEffect(() => { if (disabled) stop() }, [disabled])
  async function play() {
    if (!text || disabled || session.current) return
    const voice = selectDeviceVoice(synth?.getVoices?.() ?? [], language, gender, voiceURI)
    if (!useCloud && (!synth || typeof SpeechSynthesisUtterance === 'undefined')) {
      setNotice('当前浏览器无法朗读。可换用支持系统朗读的浏览器并试听。 / Speech playback is unavailable in this browser. Try a browser that supports device voices.')
      return
    }
    const controller = new AbortController()
    const entry: Playback = { controller }
    session.current = entry
    active.current?.(true); setNotice('')
    const finish = () => { if (session.current === entry) stop() }
    const fail = () => { if (session.current === entry) { setNotice('无法播放，点击可重试或在搭子设置里切换音色。 / Playback failed. Retry or choose a different voice in buddy settings.'); finish() } }
    if (!useCloud && synth) {
      const line = new SpeechSynthesisUtterance(text)
      if (voice) line.voice = voice
      line.lang = voice?.lang ?? (language === 'zh' ? 'zh-CN' : 'en-US')
      entry.line = line; line.onend = finish; line.onerror = fail
      setState('playing')
      try { synth.speak(line) } catch { fail() }
      return
    }
    setState('loading')
    try {
      const key = JSON.stringify([text, language, gender])
      const cached = cachedAudio.current
      const audio = cached?.key === key ? cached.audio : (await aiRequest<{ audio: string }>('speech', language, { text, gender }, true, controller.signal)).audio
      if (session.current !== entry) return
      cachedAudio.current = { key, audio }
      const sound = new Audio('data:audio/mpeg;base64,' + audio)
      entry.audio = sound; sound.onended = finish; sound.onerror = fail
      await sound.play()
      if (session.current === entry) setState('playing')
    } catch (e) {
      if (controller.signal.aborted) return
      if (e instanceof Error && e.name === 'NotAllowedError' && entry.audio) {
        setState('paused')
        setNotice('声音已就绪，点继续朗读即可播放。 / Your audio is ready. Select Resume playback to listen.')
      } else { setNotice(aiError(e)); finish() }
    }
  }
  function pause() {
    const entry = session.current
    if (!entry) return
    if (state === 'playing') {
      if (entry.audio) entry.audio.pause(); else synth?.pause()
      setState('paused')
    } else {
      setNotice('')
      if (entry.audio) void entry.audio.play().catch(() => { if (session.current === entry) { stop(); setNotice('无法继续播放，请重新朗读。 / Could not resume. Start playback again.') } })
      else synth?.resume()
      setState('playing')
    }
  }
  if (!synth && !cloud) return null
  return <div className="reader-controls">
    <div className="actions">
      {state === 'idle' ? <button type="button" disabled={!text || disabled} onClick={play}><Volume2 size={16}/>
        {preview ? t('试听搭子声音 / Preview voice') : t('朗读题目 / Read aloud')}
        {useCloud && <small> · {t('OpenAI 计费 / OpenAI · metered')}</small>}</button>
        : <>{state === 'loading' ? <span role="status">{t('正在生成语音… / Preparing audio…')}</span> :
          <button type="button" onClick={pause}>{state === 'playing' ? <Pause size={16}/> : <Play size={16}/>}
            {t(state === 'playing' ? '暂停朗读 / Pause playback' : '继续朗读 / Resume playback')}</button>}
          <button type="button" onClick={stop}><Square size={16}/>{t('停止朗读 / Stop playback')}</button></>}
    </div>
    {notice && <p className="meta" role="status">{t(notice)} <a href={routeHref('/settings#companion-settings')}>{t('搭子设置 / Buddy settings')}</a></p>}
  </div>
}
