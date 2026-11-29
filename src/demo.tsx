import { useContext, useRef, useState } from 'react'
import { BookOpen, ChevronLeft, ChevronRight, Clipboard, Download, FileText } from 'lucide-react'
import { integratedNames, sampleNames } from './sample-identity'
import { integratedTarget, sampleTarget } from './sample-roles'
import { resumeCatalog } from './resume-catalog'
import { integratedCompetencies, integratedStories, integratedOptions } from './integrated-marketing'
import { fullIntroduction as sampleIntroZh } from './sample-preparation'
import { fullIntro as sampleIntroEn } from './sample-preparation-en'
import { demoMaterials, demoStories, sampleEnglishStories } from './demo-data'
import { sampleRecordingForTarget, type SampleRecording } from './sample-recordings'
import { isReverseReviewQuestion } from './review-direction'
import { LanguageContext, useTranslation } from './locale'
import { PreparationWordButton } from './preparation-word-button'
import type { PreparationBank } from './preparation-word'
import { generalCompetency } from './competencies.mjs'
import type { Language } from './model'
import { ReportText } from './report-text'
import { ResumeDocument, ResumeJump } from './resume-document'
import './demo.css'

const steps = ['原始材料 / Materials', '岗位与经历 / Role and stories', '面试准备 / Preparation', '逐题复盘 / Interview review']
const filename = (key: string) => 'InterviewLoop-demo-' + key
const demoRoles = [
  {target:sampleTarget, names:sampleNames, file:'job-description.txt',
    interview:'林禾的消费品牌业务一面 / Lin He’s consumer brand interview'},
  {target:integratedTarget, names:integratedNames, file:'job-description-integrated.txt',
    interview:'许澄的海外整合营销业务一面 / Xu Cheng’s international integrated marketing interview'},
]

const materialPickerLabels = {
  resume:'选择示例简历 / Select a sample résumé',
  job:'选择示例岗位 / Select a sample role',
  transcript:'选择面试记录 / Select an interview transcript',
}

function MaterialViewer({resumeIndex, selectResume, recording}:{resumeIndex:number; selectResume:(index:number)=>void; recording:SampleRecording}) {
  const t = useTranslation()
  const language = useContext(LanguageContext)
  const [index, select] = useState(0)
  const [feedback, setFeedback] = useState('')
  const [showOriginal, setShowOriginal] = useState(false)
  const passage = useRef<HTMLDivElement>(null)
  const resumePane = useRef<HTMLDivElement>(null)
  const material = demoMaterials[index]
  const resume = resumeCatalog[resumeIndex]
  const role = demoRoles[resumeIndex]
  const sources = {resume:{text:resume.text, file:resumeIndex === 0 ? 'resume.txt' : 'resume-integrated.txt'},
    job:{text:role.target.jd, file:role.file}, transcript:language === 'en' && !showOriginal ? recording.english : recording}
  const source = sources[material.key]
  async function copy() {
    try {
      await navigator.clipboard.writeText(source.text)
      setFeedback('已复制全文。 / Full text copied.')
    } catch {
      if (!passage.current) return
      const range = document.createRange()
      range.selectNodeContents(passage.current)
      const selection = window.getSelection()
      selection?.removeAllRanges()
      selection?.addRange(range)
      setFeedback('全文已选中，可用系统复制命令。 / Text selected. Use your system copy command.')
    }
  }
  function download() {
    const url = URL.createObjectURL(new Blob(['\uFEFF', source.text], { type: 'text/plain;charset=utf-8' }))
    const link = document.createElement('a')
    link.href = url
    link.download = filename(source.file)
    document.body.appendChild(link)
    link.click()
    link.remove()
    window.setTimeout(() => URL.revokeObjectURL(url), 1000)
  }
  return <section className="card demo-card">
    <h2>{t('练习材料 / Practice materials')}</h2>
    <p className="meta">{t('复制或下载材料全文，可用于测试简历导入、岗位准备和面试复盘。 / Copy or download the materials to practise résumé import, preparation and review.')}</p>
    <div className="demo-options">{demoMaterials.map((row, i) => <button key={row.key} aria-pressed={index === i} onClick={() => { select(i); setFeedback('') }}>
      <FileText size={15} aria-hidden="true"/>{t(row.label)}</button>)}</div>
    <header className="demo-material-header">
      <select aria-label={t(materialPickerLabels[material.key])} value={resumeIndex}
          onChange={event => { selectResume(Number(event.target.value)); setFeedback('') }}>
          {resumeCatalog.map((entry, option) => {
            const otherRole = demoRoles[option]
            const labels = {resume:t(entry.name), job:t(otherRole.names.company) + ' · ' + t(otherRole.names.role), transcript:t(otherRole.interview)}
            return <option key={entry.id} value={option}>{labels[material.key]}</option>
          })}
      </select>
      <div className="actions">{material.key === 'resume' && <ResumeJump text={source.text} pane={resumePane}/>}
        {material.key === 'transcript' && language === 'en' &&
        <button type="button" onClick={() => {setShowOriginal(value => !value); setFeedback('')}}>
          {showOriginal ? 'Show English translation' : 'Show Chinese original'}</button>}
        <button onClick={() => void copy()}><Clipboard size={15}/>{t('复制全文 / Copy text')}</button>
        <button onClick={download}><Download size={15}/>{t('下载 TXT / Download TXT')}</button></div></header>
    {feedback && <p role="status">{t(feedback)}</p>}
    <div ref={passage} lang={source === recording.english ? 'en' : 'zh'}>
      {material.key === 'resume' ? <div key={resumeIndex} ref={resumePane} className="demo-resume-pane" tabIndex={0} role="region" aria-label={t('简历预览 / Résumé preview')}>
        <ResumeDocument text={source.text}/></div> : <pre className="demo-material">{source.text.trim()}</pre>}
    </div>
  </section>
}

export function DemoPage() {
  const t = useTranslation()
  const [step, setStep] = useState(0)
  const [storyIndex, chooseStory] = useState(0)
  const [resumeIndex, selectResume] = useState(0)
  const [reviewPages, setReviewPages] = useState<Record<number,number>>({})
  const reviewIndex = reviewPages[resumeIndex] ?? 0
  const chooseReview = (index:number) => setReviewPages(previous => ({...previous, [resumeIndex]:index}))
  const integrated = resumeIndex === 1
  const language = useContext(LanguageContext)
  const [scripts, setScripts] = useState<Record<string, {text:string; language:Language}>>({})
  const competencies = integratedCompetencies(language)
  const stories = integrated ? integratedStories.map((row, index) => {
    const view = language === 'en' ? row.translations?.en ?? row : row
    const match = competencies[index]
    return {title:view.title, question:view.question!, script:view.detail, followUps:view.followUps ?? [],
      focus:integratedOptions('cases','star',index,language)[0].focus, skill:match.name, source:row.quote, requirement:match.quoteTranslation ?? match.quote,
      actionQuote:match.resumeQuoteTranslation ?? match.resumeQuote}
  }) : demoStories.map((original, index) => {
    if (language === 'zh') return original
    const english = sampleEnglishStories[index]
    return {...original, ...english, skill:generalCompetency(original.skill, 'en'), requirement:english.responsibility,
      actionQuote:english.evidence, script:english.detail, focus:english.focus}
  })
  const [edit, setEdit] = useState<string>()
  const [banks, setBanks] = useState<Record<number,number[]>>({})
  const bank = banks[resumeIndex] ?? []
  const setBank = (update:(old:number[]) => number[]) => setBanks(old => ({...old, [resumeIndex]:update(old[resumeIndex] ?? [])}))
  const [tasks, setTasks] = useState<Record<string,boolean>>({})
  const scriptKey = (index:number) => resumeCatalog[resumeIndex].id + '-' + index
  const role = demoRoles[resumeIndex]
  const recording = sampleRecordingForTarget(role.target)!
  const exampleBank: PreparationBank = { ...role.target,
    company:t(role.names.company), role:t(role.names.role), date: '', round: t('1 面 / Round 1'), checklist: [],
    prep: bank.map(index => {
      const story = stories[index]
      const id = scriptKey(index)
      const script = scripts[id]?.text ?? story.script
      return { id, section: 'cases', question: story.question, favorite: false, sourceIds: [],
        versions: [{ id, language: scripts[id]?.language ?? language, origin: 'edited', updatedAt: '', text: script, sampleReference: true,
          content: { question: story.question, focus: story.focus, outline: [], script, missing: [],
            followUps: story.followUps } }] }
    }),
  }
  const story = stories[storyIndex]
  const edited = scripts[scriptKey(storyIndex)]
  const script = edited?.text ?? story.script
  const recorded = recording.turns[reviewIndex]
  const dialogue = language === 'en' ? recording.english.turns[reviewIndex] : recorded
  const reviewKey = recording.id + '-' + reviewIndex
  const note = recording.guides[reviewIndex]?.en
  const review = language === 'en' && note ? {...recorded, reference:note.full, assessment:note.strength + ' ' + note.gap,
    quality:note.quality, action:note.action} : recorded
  const recordOnly = review.recordOnly || isReverseReviewQuestion(review)
  function go(next: number) { setStep(next); setEdit(undefined) }
  const picker = <div className="demo-options" aria-label={t('岗位能力 / Role skills')}>{stories.map((row, index) =>
    <button key={row.title} aria-pressed={index === storyIndex} onClick={() => { chooseStory(index); setEdit(undefined) }}>{row.skill}</button>)}</div>
  return <div className="demo-workspace">
    <header className="demo-heading"><BookOpen size={27} aria-hidden="true"/><div><h1>{t('示例面试 / Interview walkthrough')}</h1>
      <p>{t('选一份简历，查看对应岗位的准备材料和业务一面问答。 / Choose a résumé to explore the matching role, preparation and first-round interview.')}</p></div></header>
    <nav className="demo-steps" aria-label={t('示例流程 / Walkthrough steps')}>{steps.map((name, index) =>
      <button key={name} aria-current={step === index ? 'step' : undefined} onClick={() => go(index)}>{t(name)}</button>)}</nav>
    {step === 0 && <MaterialViewer resumeIndex={resumeIndex} recording={recording} selectResume={index => {selectResume(index); chooseStory(0); setEdit(undefined)}}/>}
    {step === 1 && <section className="card demo-card">
      <h2>{t('从岗位能力找到可讲的经历 / Match job requirements to stories')}</h2>
      <div style={{overflowX:'auto'}}>
        <table aria-label={t('岗位与简历匹配 / Role and résumé matches')} style={{width:'100%',borderSpacing:'0 .55rem',lineHeight:1.5}}>
          <thead><tr>{['JD 职责 / JD responsibility','核心能力 / Core skill','简历证据 / Résumé evidence'].map(label =>
            <th key={label} scope="col" style={{textAlign:'start',paddingInlineEnd:12}}>{t(label)}</th>)}</tr></thead>
          <tbody>{stories.map(row => <tr key={row.title}>
            <td style={{verticalAlign:'top',paddingInlineEnd:14}}>{row.requirement}</td>
            <td style={{verticalAlign:'top',whiteSpace:'nowrap',paddingInlineEnd:14}}>{row.skill}</td>
            <td style={{verticalAlign:'top'}}>{row.actionQuote}</td>
          </tr>)}</tbody>
        </table></div>
      {picker}
      <h3>{story.title}</h3><ReportText text={story.script} language={language}/>
      <details><summary>{t('查看简历依据 / View résumé evidence')}</summary><blockquote>{story.source}</blockquote></details>
      <div><button className="primary" onClick={() => go(2)}>{t('用这段经历练习 / Practise with this story')}</button></div>
    </section>}
    {step === 2 && <section className="card demo-card">
      <h2>{t('用岗位经历准备回答 / Prepare an interview answer')}</h2>
      <details className="demo-answer"><summary>{t('两分钟自我介绍 / Two-minute introduction')}</summary>
        <ReportText text={integrated ? integratedOptions('intro','long',0,language)[0].script
          : (language === 'en' ? sampleIntroEn : sampleIntroZh).script} language={language}/>
      </details>
      {picker}
      <article className="demo-answer"><h3>{story.question}</h3>
        <h4>{t('考察点 / Focus')}</h4><p>{story.focus}</p>
        <h4>{t('示例逐字稿 / Reference script')}</h4>
        {edit === undefined ? <ReportText text={script} language={edited?.language ?? language}/> :
          <textarea className="demo-editor" aria-label={t('编辑示例逐字稿 / Edit reference script')} rows={10} autoFocus value={edit} onChange={e => setEdit(e.target.value)}/>}
        <div className="actions">{edit === undefined ? <>
          <button onClick={() => setEdit(script)}>{t('编辑 / Edit')}</button>
          <button className="primary" disabled={bank.includes(storyIndex)} onClick={() => setBank(previous => previous.includes(storyIndex) ? previous : [...previous, storyIndex])}>
            {bank.includes(storyIndex) ? t('已加入示例题库 / In the example bank') : t('加入示例题库 / Add to example bank')}</button>
        </> : <>
          <button className="primary" disabled={!edit.trim()} onClick={() => { setScripts(previous => ({...previous, [scriptKey(storyIndex)]:{text:edit,language}})); setEdit(undefined) }}>{t('保存 / Save')}</button>
          <button onClick={() => setEdit(undefined)}>{t('取消 / Cancel')}</button>
        </>}</div>
        <details><summary>{t('追问与参考回答 / Follow-up and reference answer')}</summary>
          <ol>{story.followUps.map(probe => <li key={probe.question}><strong>{probe.question}</strong><ReportText text={probe.answer} language={language}/></li>)}</ol></details>
        <details><summary>{t('原文证据 / Source evidence')}</summary><h4>{t('职位描述 / Job description')}</h4>
          <blockquote>{integrated ? competencies[storyIndex].quote : demoStories[storyIndex].requirement}</blockquote><h4>{t('个人经历 / Personal experience')}</h4><blockquote>{story.source}</blockquote></details>
      </article>
      {bank.length > 0 && <section className="demo-bank"><div className="demo-material-header"><h3>{t('示例题库 / Example question bank')}</h3>
        <PreparationWordButton bank={exampleBank}/></div>
        <ul>{bank.map(i => <li key={i}><button onClick={() => { chooseStory(i); setEdit(undefined) }}>{stories[i].question}</button>
          <button aria-label={t('移除 / Remove') + ' ' + stories[i].title} onClick={() => setBank(previous => previous.filter(key => key !== i))}>{t('移除 / Remove')}</button></li>)}</ul></section>}
    </section>}
    {step === 3 && <section className="card demo-card">
      <h2>{t(role.interview)}</h2>
      <section className="demo-answer" aria-labelledby="demo-overall-title"><h2 id="demo-overall-title">{t('整场判断 / Overall interview assessment')}</h2>
        {recording.summary.map(row => <div key={row.title}>
        <h3>{t(row.title)}</h3><p>{t([row.text, row.englishText])}</p></div>)}</section>
      <div className="demo-material-header"><h2>{t('面试记录逐题复盘 / Review the interview')}</h2>
        <nav className="deck-pagination" aria-label={t('示例复盘翻页 / Browse review questions')}>
          <button aria-label={t('上一题 / Previous question')} disabled={reviewIndex === 0} onClick={() => chooseReview(reviewIndex - 1)}><ChevronLeft size={18}/></button>
          <span aria-live="polite">{reviewIndex + 1} / {recording.turns.length}</span>
          <button aria-label={t('下一题 / Next question')} disabled={reviewIndex === recording.turns.length - 1} onClick={() => chooseReview(reviewIndex + 1)}><ChevronRight size={18}/></button>
        </nav></div>
      <article className="demo-answer"><h3>{dialogue.question}</h3>
        <h4>{recordOnly ? t('候选人反问 / Candidate question') : t('当时的回答 / Original reply')}</h4><blockquote>{dialogue.answer}</blockquote>
        {language === 'en' && <details><summary>View original Chinese wording</summary>
          <strong lang="zh">{recorded.question}</strong><blockquote lang="zh">{recorded.answer}</blockquote></details>}
        {!recordOnly && <><h4>{t('示例点评 / Reference assessment')} · {review.quality}</h4><p>{review.assessment}</p>
        <details className="review-manuscript" data-script-language={language}><summary>{t('查看改进后的说法 / Read the revised answer')}</summary><ReportText text={review.reference} language={language}/></details>
        <h4>{t('改进建议 / Suggestions')}</h4><label className="task-toggle">
          <input type="checkbox" checked={tasks[reviewKey] ?? false} onChange={e => {
            const done = e.target.checked
            setTasks(previous => ({...previous, [reviewKey]:done}))
          }}/>{review.action}</label></>}
      </article>
    </section>}
    {step === 0 && <div><button className="primary" onClick={() => go(1)}>{t('查看岗位与经历 / Explore the role and stories')}<ChevronRight size={16}/></button></div>}
    {step === 2 && <div><button className="primary" onClick={() => go(3)}>{t('查看示例复盘 / Explore the review')}<ChevronRight size={16}/></button></div>}
  </div>
}
