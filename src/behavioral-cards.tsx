import { useId, useRef, useState, type FormEvent } from 'react'
import { ChevronDown, ChevronLeft, ChevronRight, Link2, Pencil, Plus } from 'lucide-react'
import { behavioralQuestions, materialsForAnswer, withPersonalMaterial } from './behavioral-materials'
import { useTranslation } from './locale'
import { displayBehavioralQuestion, displayBehavioralScript } from './behavioral-display'
import { useDraftLanguage } from './localize-reports'
import { useSampleMode } from './material-settings'
import { id, type BehavioralMaterial, type Experience, type Language, type RoleStudy, type RoleTarget } from './model'
import { findRoleStudy, replaceStudy } from './profile-role'
import { profileAddress, type FollowProfileLink } from './profile-shortcuts'
import { ReportText } from './report-text'
import type { Save } from './prepare'
import './behavioral-navigation.css'

type Props = { study?: RoleStudy; target: RoleTarget; stories: Experience[]; sources?: Experience[]; language: Language; available: boolean; save: Save; onFollowStory?: FollowProfileLink }
const topicNames: Record<string, string> = {
  goal: '挑战目标 / Challenging goals',
  leadership: '主动领导 / Leadership',
  analysis: '分析问题 / Problem solving',
  influence: '说服影响 / Influence',
  teamwork: '团队合作 / Teamwork',
  innovation: '创新实践 / Innovation',
  priorities: '任务取舍 / Prioritization',
  learning: '学习应用 / Learning',
}

function excerpt(text: string, language: Language) {
  const first = text.trim().split(/\r?\n/u)[0]
  const chars = Array.from(first)
  const limit = language === 'zh' ? 64 : 120
  return chars.length <= limit ? first : chars.slice(0, limit).join('').trimEnd() + '…'
}

export function BehavioralCards({ study, target, stories, sources = [], language, available, save, onFollowStory }: Props) {
  const t = useTranslation()
  const sampleMode = useSampleMode()
  const panelId = useId()
  const focusNewEditor = useRef(false)
  const [index, setIndex] = useState(0)
  const [drafts, setDrafts] = useState<Record<string, BehavioralMaterial>>({})
  const [disclosures, setDisclosures] = useState<Record<string, boolean>>({})
  const [saving, setSaving] = useState(false)
  const questions = behavioralQuestions(study?.behavioral ?? [], language)
  const position = Math.min(index, questions.length - 1)
  const current = questions[position]
  const dataLanguage = study?.language ?? language
  // The profile remounts on a different role or résumé. Fallback translations share the original study.
  const questionKey = (questionId: string) => JSON.stringify([sampleMode, dataLanguage, questionId])
  const draftKey = questionKey(current.id)
  const editor = drafts[draftKey]
  const materialKey = (materialId: string) => JSON.stringify([draftKey, materialId])
  const availableStories = [...stories, ...sources]
  const allRows = questions.map(answer => materialsForAnswer(answer, availableStories, language))
  const rows = allRows[position]
  const scriptKey = (row: {experienceId?: string; script: string}) => JSON.stringify([row.experienceId,row.script])
  const shownScripts = new Set(rows.map(scriptKey))
  const earlierScripts = (study?.archivedBehavioral ?? []).filter(answer => answer.id === current.id)
    .flatMap(answer => [answer, ...(answer.alternatives ?? []), ...(answer.materials ?? [])]).filter(row => {
      const key = scriptKey(row)
      if (!row.script.trim() || shownScripts.has(key)) return false
      shownScripts.add(key)
      return true
    })
  const own = new Set(current.materials?.map(material => material.id))
  const translated = useDraftLanguage(available && !sampleMode && !current.sample ? study?.language : undefined, language,
    [current.question, ...rows.filter(row => !own.has(row.id)).map(row => row.script)])
  const question = displayBehavioralQuestion(current, language, translated.text)
  const scriptFor = (row: BehavioralMaterial) => displayBehavioralScript(current, row, availableStories, language, translated.text)
  const directory = questions.map((answer, i) => {
    const count = allRows[i].length
    return { id: answer.id, title: topicNames[answer.id] ? t(topicNames[answer.id]) : answer.question,
      count: t([count + ' 则素材', count + (count === 1 ? ' story' : ' stories')]), draft: !!drafts[questionKey(answer.id)] }
  })

  function setEditor(material: BehavioralMaterial) {
    setDrafts(previous => ({ ...previous, [draftKey]: material }))
  }
  function closeEditor() {
    setDrafts(previous => {
      const next = { ...previous }
      delete next[draftKey]
      return next
    })
  }
  function showMaterial(materialId: string, open: boolean) {
    setDisclosures(previous => ({ ...previous, [materialKey(materialId)]: open }))
  }
  function startEditor(material: BehavioralMaterial) {
    focusNewEditor.current = true
    setEditor({ ...material })
  }
  function editMaterial(row: BehavioralMaterial) {
    // A generated translation is a reading view. Keep an edit attached to its original-language record.
    const sourceRow = dataLanguage === language || own.has(row.id) ? row
      : materialsForAnswer(current, availableStories, dataLanguage).find(material => material.id === row.id) ?? row
    const script = dataLanguage === language ? scriptFor(row)
      : displayBehavioralScript(current, sourceRow, availableStories, dataLanguage)
    startEditor({ ...sourceRow, script })
  }
  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    if (!editor || !editor.title.trim() || !editor.script.trim() || saving) return
    const material = { ...editor, title: editor.title.trim(), script: editor.script.trim() }
    setSaving(true)
    try {
      const stored = await save(data => {
        const existing = findRoleStudy(data, target, dataLanguage) ?? {
          role: target.role, jd: target.jd, company: target.company, id: id(), language: dataLanguage,
          ...(data.profile.sourceId ? { portraitSourceId: data.profile.sourceId } : {}), competencies: [], storyIds: [], behavioral: [],
        }
        const originalQuestion = dataLanguage === language ? current
          : behavioralQuestions(existing.behavioral, dataLanguage).find(answer => answer.id === current.id) ?? current
        return replaceStudy(data, { ...existing, behavioral: withPersonalMaterial(existing.behavioral, originalQuestion, material) })
      })
      if (stored) {
        showMaterial(material.id, true)
        closeEditor()
      }
    } finally { setSaving(false) }
  }

  function sourceLink(experienceId?: string) {
    if (!experienceId || !availableStories.some(story => story.id === experienceId)) return null
    const fragment = '#experience-' + experienceId
    return <a className="behavioral-source" href={profileAddress(fragment)} onClick={event => onFollowStory?.(event, fragment)}><Link2 size={16} aria-hidden="true"/>{t('查看关联经历 / View source story')}</a>
  }

  const form = editor && <form className="form editor" onSubmit={submit}>
    <label>{t('素材标题 / Story title')}<input required disabled={saving} maxLength={200} value={editor.title} onChange={e => setEditor({ ...editor, title: e.target.value })}/></label>
    {!!availableStories.length && <label>{t('关联经历（可选） / Linked story (optional)')}<select disabled={saving} value={editor.experienceId ?? ''} onChange={e => setEditor({ ...editor, experienceId: e.target.value || undefined })}>
      <option value="">{t('自行补充的经历 / My own story')}</option>{availableStories.map(story => <option key={story.id} value={story.id}>{story.translations?.[language]?.title ?? story.title}</option>)}
    </select></label>}
    <label>{t('回答逐字稿 / Spoken answer')}<textarea required disabled={saving} rows={8} maxLength={60000} value={editor.script}
      ref={field => {
        if (field && focusNewEditor.current) {
          focusNewEditor.current = false
          field.focus()
        }
      }} onChange={e => setEditor({ ...editor, script: e.target.value })}/></label>
    <div className="actions"><button className="primary" disabled={saving || !editor.title.trim() || !editor.script.trim()}>{t('保存素材 / Save material')}</button>
      <button type="button" disabled={saving} onClick={closeEditor}>{t('取消 / Cancel')}</button>
      {sourceLink(editor.experienceId)}</div>
  </form>

  return <section className="card behavioral-cards" id="behavioral-questions" tabIndex={-1} aria-label={t('宝洁八大问 / P&G eight behavioral questions')}>
    <div className="behavioral-heading"><h2>{t('宝洁八大问 / P&G eight behavioral questions')}</h2>
      <div className="actions"><button type="button" disabled={position === 0 || saving} aria-label={t('上一问 / Previous question')} onClick={() => setIndex(position - 1)}><ChevronLeft size={18}/></button>
        <span aria-live="polite">{position+1} / {questions.length}</span><button type="button" disabled={position === questions.length-1 || saving} aria-label={t('下一问 / Next question')} onClick={() => setIndex(position + 1)}><ChevronRight size={18}/></button></div></div>
    <div className="behavioral-workspace">
      <nav className="behavioral-directory" aria-label={t('题目目录 / Question directory')}>
        <h3>{t('题目目录 / Question directory')}</h3>
        <ol>{directory.map((entry, i) => <li key={entry.id}><button type="button" disabled={saving}
          aria-current={i === position ? 'true' : undefined} aria-controls={panelId} onClick={() => setIndex(i)}>
          <span className="behavioral-number">{String(i + 1).padStart(2, '0')}</span>
          <span className="behavioral-topic">{entry.title}</span>
          <small>{entry.count}{entry.draft && <span>{t('草稿 / Draft')}</span>}</small>
        </button></li>)}</ol>
      </nav>
      <label className="behavioral-picker">{t('选择题目 / Choose a question')}
        <select disabled={saving} value={position} aria-controls={panelId} onChange={e => setIndex(Number(e.target.value))}>
          {directory.map((entry, i) => <option key={entry.id} value={i}>{i+1}. {entry.title} · {entry.count}{entry.draft ? t(' · 草稿 /  · Draft') : ''}</option>)}
        </select>
      </label>
      <article key={current.id} id={panelId} className="behavioral-question">
        <h3>{question}</h3>
        {current.sample && <p className="meta">{t('示例参考 / Sample reference')}</p>}
        {!rows.length && !editor && <p className="meta">{t('可以先写一则自己的经历，也可以用上方匹配的案例生成推荐素材。 / Add a story of your own or generate recommendations from the matched projects above.')}</p>}
        {rows.map((row, i) => {
          const editing = row.id === editor?.id
          const open = editing || (disclosures[materialKey(row.id)] ?? i === 0)
          const bodyId = panelId + '-material-' + i
          const script = scriptFor(row)
          const source = availableStories.find(story => story.id === row.experienceId)
          return <section className="behavioral-story" key={row.id}>
            <h4><button className="behavioral-story-toggle" type="button" aria-expanded={open} aria-controls={bodyId}
              disabled={editing} onClick={() => showMaterial(row.id, !open)}>
              <span className="behavioral-story-label">{t('素材 / Story')} {i+1}</span><span>{row.title}</span><ChevronDown size={18} aria-hidden="true"/>
            </button></h4>
            {!open && <p className="behavioral-preview">{excerpt(script, language)}</p>}
            <div id={bodyId} hidden={!open} className="behavioral-story-body">
              {open && (editing ? form : <>
                <ReportText text={script} language={language}/>
                {source?.evidence?.quote && <details><summary>{t('简历原文 / Résumé passage')}</summary><blockquote>{source.evidence.quote}</blockquote></details>}
                <div className="actions behavioral-material-actions">
                  <button type="button" disabled={Boolean(editor)} onClick={() => editMaterial(row)}><Pencil size={15} aria-hidden="true"/>{t('编辑素材 / Edit material')}</button>
                  {sourceLink(row.experienceId)}
                </div>
              </>)}
            </div>
          </section>
        })}
        {earlierScripts.length > 0 && <details className="profile-story-archive">
          <summary>{t('查看此前保存的回答 / View earlier saved answers')}</summary>
          {earlierScripts.map((row,index) => <div key={index}><ReportText text={row.script} language={dataLanguage}/>
            {sourceLink(row.experienceId)}</div>)}
        </details>}
        {editor && !rows.some(row => row.id === editor.id) && form}
        {!editor && <button type="button" className="profile-action" onClick={() => startEditor({ id:id(), title:'', script:'' })}><Plus size={16} aria-hidden="true"/>{t('新增素材 / Add material')}</button>}
        {translated.failed && <button onClick={translated.retry}>{t('翻译本题 / Translate question')}</button>}
      </article>
    </div>
  </section>
}
