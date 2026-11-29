import { Check } from 'lucide-react'
import { assetHref, isPagesBuild } from './site'
import { activeConnection } from './ai-connection'
import { QuestionReader, languageVoices, selectDeviceVoice, useDeviceVoices } from './question-reader'
import { useTranslation } from './locale'
import type { CompanionGender, LocalData } from './model'
import type { Save } from './prepare'
import './companion.css'

const companions = {
  female: { label: '女生搭子 / Female companion', asset: assetHref('art/studio-female.webp') },
  male: { label: '男生搭子 / Male companion', asset: assetHref('art/studio-male.webp') },
} as const

export function CompanionPortrait({ gender, className = '' }: { gender?: CompanionGender; className?: string }) {
  const t = useTranslation()
  const companion = companions[gender === 'male' ? 'male' : 'female']
  return <img className={'companion-portrait ' + className} src={companion.asset} alt={t(companion.label)} draggable={false} />
}

export function CompanionSettings({ data, save, cloud = !isPagesBuild && activeConnection()?.provider === 'openai' }: { data: LocalData; save: Save; cloud?: boolean }) {
  const t = useTranslation()
  const selected = data.settings.companionGender === 'male' ? 'male' : 'female'
  const language = data.settings.reportLanguage
  const deviceVoices = useDeviceVoices()
  const voices = languageVoices(deviceVoices, language)
  const automaticVoice = selectDeviceVoice(deviceVoices, language, selected)
  const uri = data.settings.voices?.[language]?.[selected] ?? ''
  return <section className="card companion-settings" id="companion-settings" aria-labelledby="companion-title">
    <div className="companion-settings-intro">
      <h2 id="companion-title">{t('我的练习搭子 / My practice buddy')}</h2>
      <p>{t('搭子也会在模拟面试中为你朗读题目。 / Your buddy reads the questions during mock interviews.')}</p>
    </div>
    <fieldset className="companion-options" aria-label={t('选择搭子形象 / Choose a companion')}>
      {(Object.keys(companions) as CompanionGender[]).map(gender => {
        const active = selected === gender
        return <label key={gender} className={'companion-option companion-' + gender + (active ? ' is-selected' : '')}>
          <input name="companion-gender" type="radio" value={gender} checked={active} aria-label={t(companions[gender].label)}
            onChange={() => void save(current => ({ ...current, settings: { ...current.settings, companionGender: gender } }))} />
          <span className="companion-window" aria-hidden="true"><CompanionPortrait gender={gender} /></span>
          <span className="companion-name">{t(companions[gender].label)}
            <span className="choice-tick" aria-hidden="true">{active && <Check size={14} strokeWidth={3} />}</span>
          </span>
        </label>
      })}
    </fieldset>
    <div className="form buddy-voice">
      <label>{t('朗读音色 / Reading voice')}<select value={uri} onChange={event => {
        const value = event.currentTarget.value
        void save(current => ({ ...current, settings: { ...current.settings, voices: { ...current.settings.voices,
          [language]: { ...current.settings.voices?.[language], [selected]: value } } } }))
      }}><option value="">{t('自动选择 / Automatic')} · {automaticVoice?.name ?? t('浏览器默认音色 / Browser default voice')}</option>
        {voices.map(voice => <option key={voice.voiceURI} value={voice.voiceURI}>{voice.name}</option>)}
        {cloud && <option value="openai">{t('OpenAI 语音（按 API 用量计费） / OpenAI voice (metered)')}</option>}
        {uri && !voices.some(v => v.voiceURI === uri) && !(uri === 'openai' && cloud) && <option value={uri}>{t('原音色暂不可用 / Saved voice unavailable')}</option>}
      </select></label>
      <QuestionReader text={t('我们从第一题开始。请介绍一下你最近完成的一个项目。 / Let’s start with the first question. Tell me about a project you recently completed.')}
        language={language} gender={selected} voiceURI={uri} cloud={cloud} preview />
    </div>
  </section>
}
