import { useEffect, useState } from 'react'
import { useTranslation } from './locale'
import { completedMock } from './mock-data'
import type { Save } from './prepare'
import type { CompanionGender, MockMode, Language, ReviewItem } from './model'
import { VoiceAnswer } from './mock-voice'
import { samplePreparationOptionsEn } from './sample-preparation-en'
import { samplePreparationContent } from './sample-preparation'
import { integratedOptions } from './integrated-marketing'
import { legacyMockQuestion } from './legacy-samples/mock-questions'
import { marketingV4MockQuestions } from './legacy-samples/marketing-v4'
import { integratedMockV1Questions } from './legacy-samples/integrated-mock-v1'
import { integratedTarget, sampleTarget } from './sample-roles'
import { integratedInterviewId, sampleInterviewId } from './profile-role'
import { v8Recordings } from './legacy-samples/recordings-v8'
import { sampleRehearsalDeck } from './sample-rehearsal'

const questions = [
  ['intro','short',0], ['cases','star',0], ['scenarios','tradeoff',0], ['cases','star',2], ['motivation','why',0],
  ['jd','role',0], ['cases','star',1], ['cases','star',3], ['motivation','career',2], ['scenarios','diagnose',0],
] as const
const previousKey = 'interviewloop.mock.example'
type RehearsalTurn = { question: string; script: string }
type RehearsalDeck = Record<Language, RehearsalTurn[]>
type Session = { id: string; deck?: RehearsalDeck; deckVersion?: number; mode: MockMode; answers: string[]; draft: string; comparing: boolean }

function originalDeck(integrated:boolean, mode:MockMode, lang:Language): RehearsalTurn[] {
  const slots = questions.slice(0, mode === 'full' ? 10 : 5)
  return slots.map(([section, recipe, story]) => {
    if (integrated) {
      const options = integratedOptions(section, recipe, story, lang)
      return options[recipe === 'career' ? 1 : 0]
    }
    return lang === 'en' ? samplePreparationOptionsEn(section,recipe,story)[0] : samplePreparationContent(section,recipe,story)!
  }).map(({question,script}) => ({question,script}))
}

// A small number of older sessions identify their edition but have no saved cards.
function version3Deck(integrated:boolean, mode:MockMode, lang:Language): RehearsalTurn[] {
  const recording = v8Recordings[integrated ? integratedInterviewId : sampleInterviewId].turns[lang]
  const slots = integrated ? [[1,0],[2,3],[4,6],[7,10]] : [[1,0],[2,1],[3,5],[4,11],[6,3]]
  const deck = originalDeck(integrated,mode,lang)
  for (const [slot,index] of slots) {
    if (slot < deck.length) deck[slot] = {question:recording[index].question, script:recording[index].answer}
  }
  return deck
}

function validDeck(deck:RehearsalDeck | undefined, mode:MockMode) {
  if (!deck) return false
  const count = mode === 'full' ? 10 : 5
  return (['zh','en'] as const).every(lang => {
    const cards = deck[lang]
    return Array.isArray(cards) && cards.length === count && cards.every(card =>
      typeof card?.question === 'string' && typeof card.script === 'string')
  })
}

function savedSession(key: string, mode: MockMode): Session | undefined {
  try {
    const row = JSON.parse(sessionStorage.getItem(key) ?? 'null')
    if (row?.mode === mode && Array.isArray(row.answers) && row.answers.every((a: unknown) => typeof a === 'string')
      && typeof row.draft === 'string' && typeof row.comparing === 'boolean' && row.answers.length <= (mode === 'full' ? 10 : 5)) {
      return { ...row, deck:validDeck(row.deck, mode) ? row.deck : undefined, id: typeof row.id === 'string' && row.id ? row.id : crypto.randomUUID() }
    }
  } catch { /* The current tab can practise without session storage. */ }
}

export function SampleMock({mode, close, gender, voiceURI, language = 'zh', role = '', jd = '', save, resumeSourceId, integrated = false}: {integrated?:boolean; role?:string; jd?:string; save?:Save; resumeSourceId?:string; language?:Language; mode: MockMode; close: () => void; gender?:CompanionGender; voiceURI?:string}) {
  const t = useTranslation()
  const storageKey = previousKey + (integrated ? '.integrated-v2.' : '.enterprise-v2.') + mode
  const [session, setSession] = useState<Session>(() => savedSession(storageKey, mode) ?? {
    id:crypto.randomUUID(), mode, deckVersion:4, answers:[], draft:'', comparing:false,
    deck:{zh:sampleRehearsalDeck(integrated,mode,'zh'),en:sampleRehearsalDeck(integrated,mode,'en')},
  })
  const [previousAnswers] = useState(() => {
    const old = savedSession(previousKey, mode)
    const editions = integrated ? [
      {session:savedSession(previousKey + '.integrated-v1.' + mode, mode), question:(index:number) => integratedMockV1Questions[index]},
    ] : [
      {session:savedSession(previousKey + '.enterprise-v1.' + mode, mode), question:(index:number) => marketingV4MockQuestions[index]},
      {session:old, question:(index:number) => legacyMockQuestion(old?.deckVersion, index)},
    ]
    return editions.flatMap(({session, question}) => session ? [...session.answers, session.draft]
      .slice(0, mode === 'full' ? 10 : 5).flatMap((answer, index) => answer.trim() ? [{
        answer, question:question(index),
      }] : []) : [])
  })
  const [saving, setSaving] = useState(false)
  const [failed, setFailed] = useState(false)
  // Older tabs continue against the preparation deck they actually saw.
  function deckFor(lang:Language): RehearsalTurn[] {
    if (session.deck) return session.deck[lang]
    if (session.deckVersion === 4) return sampleRehearsalDeck(integrated,mode,lang)
    if (session.deckVersion === 3) return version3Deck(integrated,mode,lang)
    return originalDeck(integrated,mode,lang)
  }
  const deck = deckFor(language)
  const index = session.answers.length
  const item = deck[index]
  useEffect(() => { try { sessionStorage.setItem(storageKey,JSON.stringify(session)) } catch { /* Storage is optional for this practice. */ } },[session])
  async function advance() {
    const answers = [...session.answers, session.draft]
    if (answers.length === deck.length && save) {
      const other = language === 'zh' ? 'en' : 'zh'
      const translations = deckFor(other)
      const updatedAt = new Date().toISOString()
      const turns: ReviewItem[] = answers.map((answer, i) => {
        const id = session.id + '-q' + i
        return { id, question: deck[i].question, questionLanguage: language,
          questionTranslations: { [other]: translations[i].question }, answer, confirmed: true, evidence: [],
          versions: [{ id: id + '-sample', origin:'generated', updatedAt, language, text:deck[i].script, sampleReference:true },
            { id:id + '-translation', origin:'translated', updatedAt, language:other, text:translations[i].script, sourceVersionId:id + '-sample', sampleReference:true }] }
      })
      const entry = completedMock({ id:session.id, role, jd, mode, language, answers:turns })
      entry.simulation!.preset = true
      entry.company = integrated ? integratedTarget.company : sampleTarget.company
      entry.sourceIds = resumeSourceId ? [resumeSourceId] : []
      setSaving(true)
      setFailed(false)
      let ok = false
      try {
        ok = await save(current => current.interviews.some(row => row.id === entry.id) ? current
          : { ...current, interviews: [...current.interviews, entry] })
      } catch { ok = false } finally { setSaving(false) }
      if (!ok) { setFailed(true); return }
    }
    setSession({...session,answers,draft:'',comparing:false})
  }

  function returnToSetup() {
    if (!item) sessionStorage.removeItem(storageKey)
    close()
  }
  return <section className="card form mock-active">
    <p className="meta">{t('示例排练 · 预置题目与参考回答 / Sample rehearsal · Preset questions and answers')}</p>
    {!item ? <><h2>{t('排练完成 / Rehearsal complete')}</h2>
      {session.answers.map((answer, i) => <details key={i}><summary>{i + 1}. {deck[i].question}</summary>
        <h3>{t('我的回答 / My answer')}</h3><p className="preserve">{answer}</p>
        <h3>{t('示例参考回答 / Sample reference answer')}</h3><p className="preserve">{deck[i].script}</p></details>)}</>
      : <><p className="meta">{t('第 / Question')} {index + 1} / {deck.length}</p><h2>{item.question}</h2>
        {session.comparing ? <>
          <h3>{t('我的回答 / My answer')}</h3><p className="preserve">{session.draft}</p>
          <h3>{t('示例参考回答 / Sample reference answer')}</h3><p className="preserve">{item.script}</p>
          <div className="actions"><button onClick={()=>setSession({...session,comparing:false})}>{t('修改我的回答 / Edit my answer')}</button>
            <button className="primary" disabled={saving} onClick={advance}>
              {t(index + 1 === deck.length ? '完成排练 / Finish rehearsal' : '继续下一题 / Next question')}</button></div>
        </> : <VoiceAnswer key={index} question={item.question} value={session.draft} language={language} gender={gender} voiceURI={voiceURI}
          change={draft => setSession(current => ({...current, draft}))} compareOnly available busy={false}
          submit={()=>setSession(current => ({...current,comparing:true}))}/>}
      </>}
    {previousAnswers.length > 0 && <details><summary>{t('上个版本中保存的回答 / Your answers from the previous edition')}</summary>
      {previousAnswers.map(({question, answer}, i) => <div key={i}>
        <h3>{t(question)}</h3><p className="preserve">{answer}</p>
      </div>)}
    </details>}
    {failed && <p role="alert" className="notice">{t('保存未完成，请重试。你的回答仍在这里。 / Your answers are still here. Try finishing again to save the session.')}</p>}
    <div className="actions"><button type="button" disabled={saving} onClick={returnToSetup}>{t('返回练习设置 / Back to practice setup')}</button></div>
  </section>
}
