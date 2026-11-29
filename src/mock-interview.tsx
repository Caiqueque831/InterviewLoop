import { routeHref } from './site'
import { preferredReviewVersion, localizedReviewVersion } from './review-version'
import { interviewName } from './sample-identity'
import { confirmAction } from './confirmation'
import { targetRole } from './first-steps'
import { isRetiredSampleInterview, jobInterviews } from './workspace-navigation'
import { CompanionPortrait } from './companion'
import { useEffect, useMemo, useRef, useState } from 'react'
import { ReferenceDialogue } from './reference-dialogue'
import { integratedInterviewId, isBundledSampleInterviewId, resumeRevision, sampleInterviewId } from './profile-role'
import { ArrowLeft, ChevronRight, Flag, History, Trash2, Zap } from 'lucide-react'
import { deleteInterviewRecords } from './interview-list'
import { aiError, aiRequest } from './ai'
import { useTranslation, type Message } from './locale'
import { scoreDimensions, type Language, type Interview, type LocalData, type MockDraft, type MockMode, type MockSummary, type ReviewItem } from './model'
import { isReverseReviewQuestion, scoreLabels } from './review-data'
import type { Save } from './prepare'
import { finishMock, mockLanguage, mockComparison, draftQuestionCount, bankQuestions, preparedQuestionStems, interviewForPractice, newMockPlan, mockResumeEvidence, questionKey, reviseMock, scoredAnswer, type MockScore } from './mock-data'
import { VoiceAnswer } from './mock-voice'
import { useSampleMode } from './material-settings'
import { integratedTarget, isRetiredSampleRole, sampleRoleIdForTarget, sampleTarget } from './sample-roles'
import { sampleRoleIdForSource, selectSampleRole } from './resume-catalog'
import { integratedMockV1Questions } from './legacy-samples/integrated-mock-v1'
import { SampleMock } from './sample-mock'
import './mock.css'

function Feedback({ item, language }: { item: ReviewItem; language: Language }) {
  const t = useTranslation()
  if (isReverseReviewQuestion(item)) return <p className="meta">{t('候选人反问 / Candidate question')}</p>
  const feedback = item.localizedFeedback?.[language] ?? item.feedback
  const source = preferredReviewVersion(item)
  const spoken = localizedReviewVersion(item, source, language) ?? source
  return <div className="mock-feedback">
    <div className="mock-marks">{scoreDimensions.map(k => <span key={k}>{t(scoreLabels[k])} <b>{item.scores?.[k] ?? '—'}</b></span>)}</div>
    {feedback?.intent && <p><strong>{t('面试官在听什么 / What the interviewer is listening for')} · </strong>{feedback.intent}</p>}
    {feedback?.strength && <p><strong>{t('值得保留的表达 / What worked')} · </strong>{feedback.strength}</p>}
    {item.evidence[0] && <blockquote>{item.evidence[0]}</blockquote>}
    {feedback?.weaknesses[0] && <p>{feedback.weaknesses[0]}</p>}
    {feedback?.suggestions[0] && <p><strong>{t('下次试试 / Next time')} · </strong>{feedback.suggestions[0]}</p>}
    {spoken?.text && <details><summary>{t('参考回答逐字稿 / Suggested spoken answer')}</summary><p className="preserve">{spoken.text}</p></details>}
  </div>
}

function rehearsalRoleId(item: Interview) {
  if (!item.simulation?.preset) return undefined
  const roleId = sampleRoleIdForTarget({role:item.role,jd:item.jd})
  // Previous overseas rehearsals used the first JD. Identify those sessions by their recorded opening.
  return roleId === sampleInterviewId && integratedMockV1Questions[0].some(q => q === item.review[0]?.question)
    ? integratedInterviewId : roleId
}

function mockRoleName(item:Interview, t:(message:Message)=>string) {
  const id = rehearsalRoleId(item)
  return interviewName({id, role:id === integratedInterviewId ? integratedTarget.role : item.role}, 'role', t)
}

function Report({ data, item, save }: { data: LocalData; item: Interview; save: Save }) {
  const t = useTranslation()
  const dims = mockComparison(data,item)
  const [target,setTarget] = useState<string>()
  const preset = item.simulation?.preset
  const role = mockRoleName(item, t)
  const language = data.settings.reportLanguage
  const original = item.simulation?.summary
  const summary = item.simulation?.summaryTranslations?.[language] ?? original
  const focus = item.review.find(q=>q.id===item.simulation?.focusId)
  const action = focus && !isReverseReviewQuestion(focus) && original?.practice
  const exists = action && data.actions.some(a => a.reviewItemId === focus.id && a.text === action)
  return <section className="card mock-report">
    <header><Flag size={20}/><h2>{t('本场复盘 / Session review')}</h2></header>
    <p className="meta">{role} · {item.round} · {item.review.length} {t('题已完成 / answers completed')}</p>
    {summary && <><h3>{summary.overview}</h3><p>{summary.strength}</p></>}
    {preset ? <p className="meta">{t('示例排练 · 展开每道题，对照你的回答和示例逐字稿。 / Sample rehearsal · Open a question to compare your answer with the example.')}</p> : <><h3>{t('五维表现 / Five skill dimensions')}</h3>
    <p className="meta">{t('每项满分 5 分。变化值与上一次同岗位、同模式的 AI 评分比较。 / Out of 5. Changes compare with your last AI-rated session for this role and mode.')}</p>
    <div className="mock-bars">{dims.map(d => <div key={d.key}><span>{t(scoreLabels[d.key])}</span><meter min="0" max="5" value={d.value ?? 0}/><b>{d.value?.toFixed(1) ?? '—'}</b><small>{d.delta == null ? '—' : (d.delta > 0 ? '+' : '') + d.delta.toFixed(1)}</small></div>)}</div></>}
    {action && <div className="mock-plan"><strong>{t('下一次专练 / Next practice')}</strong><p>{summary?.practice}</p><button disabled={Boolean(exists)} onClick={()=>void save(current => {
      if (current.actions.some(a => a.reviewItemId === focus.id && a.text === action) || !current.interviews.some(i=>i.review.some(q=>q.id===focus.id))) return current
      return {...current,actions:[...current.actions,{id:crypto.randomUUID(),reviewItemId:focus.id,tag:focus.tags?.[0] ?? 'communication',text:action,done:false,evidence:focus.evidence,generatedLanguage:item.simulation?.summaryLanguage ?? mockLanguage(item),translations:summary && {[language]:summary.practice}}]}
    })}>{t(exists ? '已加入练习 / Added to practice' : '加入练习清单 / Add to practice list')}</button></div>}
    {item.review.map((q,i)=><details key={q.id} open={target===q.id} onToggle={e=>{
      if(e.currentTarget.open) setTarget(q.id)
      else setTarget(current=>current===q.id ? undefined : current)
    }}><summary>{i+1}. {q.questionTranslations?.[language] ?? q.question}</summary><p className="preserve">{q.answer}</p>{preset
      ? <><h3>{t('示例参考回答 / Sample reference answer')}</h3><p className="preserve">{localizedReviewVersion(q, preferredReviewVersion(q), language)?.text ?? preferredReviewVersion(q)?.text}</p></>
      : <Feedback item={q} language={language}/>}</details>)}
    {!preset && <div className="actions"><a href={routeHref('/interviews/' + encodeURIComponent(item.id) + '/review')}>{t('打开逐题复盘 / Open detailed review')} ↗</a>
    <a href={routeHref('/insights?source=ai&interview='+encodeURIComponent(item.id)+'#ability-profile')}>{t('在成长档案查看雷达 / Open growth radar')} ↗</a></div>}
  </section>
}

export function MockInterview({data,save,available,navigate,reportId,onReportChange,cloud}:{cloud?:boolean;data:LocalData;save:Save;available:boolean;
  navigate:(path:string)=>void;reportId?:string;onReportChange?:(id:string|undefined)=>void}) {
  const t=useTranslation()
  const language=data.settings.reportLanguage
  const sampleMode = useSampleMode()
  const setupKey = sampleMode ? 'interviewloop.mock.setup.sample' : 'interviewloop.mock.setup'
  const [storedSetup] = useState(() => {
    try { return JSON.parse(sessionStorage.getItem(setupKey) ?? '{}') ?? {} } catch { return {} }
  })
  const query = new URLSearchParams(typeof window === 'undefined' ? '' : window.location?.search)
  const fromGuide = query.get('from') === 'guide'
  const requestedId = query.get('interview') ?? undefined
  const guidedExample = sampleMode && (fromGuide || isBundledSampleInterviewId(requestedId))
  const interviews = jobInterviews(data.interviews).filter(item => sampleMode
    ? isBundledSampleInterviewId(item.id) || item.id === requestedId
    : !isBundledSampleInterviewId(item.id) || sampleRoleIdForTarget(item) !== item.id)
  const activeTarget = targetRole({...data, interviews})
  const specific = interviews.find(item => item.id === requestedId)
  const activeResume = data.sources.find(row => row.id === data.profile.sourceId)
  const resumeRoleId = sampleRoleIdForSource(activeResume)
  const preferredId = isBundledSampleInterviewId(data.profile.targetInterviewId) ? data.profile.targetInterviewId : resumeRoleId
  const example = interviews.find(item => item.id === preferredId) ?? interviews.find(item => item.id === sampleInterviewId) ?? sampleTarget
  const target = specific ?? (guidedExample ? example : activeTarget ?? (sampleMode ? example : undefined))
  const previousSetup = data.interviews.find(row => row.id === storedSetup.sourceId)
  const oldSetup = (previousSetup && isRetiredSampleInterview(previousSetup))
    || isRetiredSampleRole({...storedSetup,id:storedSetup.sourceId})
  const setup = oldSetup ? {} : storedSetup
  const savedExample = sampleMode && isBundledSampleInterviewId(setup.sourceId)
  const useTarget = target && (Boolean(specific) || fromGuide || !setup.role || savedExample)
  const [mode,setMode]=useState<MockMode>(!fromGuide && setup.mode === 'full' ? 'full' : 'quick')
  const [sampleRun, setSampleRun] = useState<MockMode>()
  const [changingInterview, setChangingInterview] = useState(false)
  const [fields, setFields] = useState(() => ({
    role: useTarget ? target.role : typeof setup.role === 'string' ? setup.role : '',
    jd: useTarget ? target.jd?.slice(0,8000) ?? '' : typeof setup.jd === 'string' ? setup.jd : '',
    sourceId: useTarget ? interviews.find(item => item === target)?.id ?? (guidedExample ? sampleInterviewId : '') : typeof setup.sourceId === 'string' ? setup.sourceId : '',
  }))
  const {role,jd,sourceId} = fields
  const hasRequiredRole = Boolean(role.trim() && jd.trim())
  const [descriptionOpen, setDescriptionOpen] = useState(!jd.trim())
  function changeFields(patch: Partial<typeof fields>) { setFields(current => ({...current,...patch})) }
  const source = interviewForPractice({...data, interviews},role,jd,sourceId)
  const bankCount = mode === 'full' ? Math.min(5,bankQuestions(source).length) : 0
  const referenceQuestions = useMemo(() => preparedQuestionStems(source, language), [source,language])
  const referenceRevision = useMemo(() => resumeRevision(activeResume?.text), [activeResume?.text])
  const caseId = sampleRoleIdForTarget({role,jd,company:source?.company})
  const draft = data.mockDraft
  const pinnedSourceId = draft?.plan?.resumeSourceId
  const belongsToCase = Boolean(draft && sampleRoleIdForTarget(draft) === caseId && (!pinnedSourceId
    || sampleRoleIdForSource(data.sources.find(row => row.id === pinnedSourceId)) === caseId))
  const d = guidedExample && (!caseId || !belongsToCase) ? undefined : draft
  const sampleAvailable = Boolean(sampleMode && caseId && (!source || source.id === caseId) && (!activeResume || resumeRoleId))
  const pairedResume = caseId === resumeRoleId ? activeResume : data.sources.find(row => sampleRoleIdForSource(row) === caseId)
  async function chooseInterview(chosen?: Interview) {
    if (chosen && sampleMode && isBundledSampleInterviewId(chosen.id)) {
      setChangingInterview(true)
      try {
        if (!await save(current => selectSampleRole(current, chosen.id), 'wait')) return false
      } finally { setChangingInterview(false) }
    }
    if (chosen) setDescriptionOpen(!chosen.jd?.trim())
    changeFields(chosen ? {sourceId:chosen.id,role:chosen.role,jd:chosen.jd?.slice(0,8000) ?? ''} : {sourceId:''})
    return true
  }
  useEffect(() => {
    try { sessionStorage.setItem(setupKey, JSON.stringify({...fields,mode})) } catch { /* Tab storage is optional. */ }
  },[setupKey,fields,mode])
  const [answer,setAnswer]=useState('')
  const [localReport,setLocalReport]=useState<string>()
  const report=onReportChange ? reportId : localReport
  const setReport=onReportChange ?? setLocalReport
  const [busy,setBusy]=useState('')
  const [error,setError]=useState('')
  const job=useRef<AbortController|null>(null)
  // Personal and example workspaces are loaded separately. Every completed mock in this workspace stays available here.
  const recent=data.interviews.filter(x=>x.simulation).reverse().sort((a, b) => b.simulation!.completedAt.localeCompare(a.simulation!.completedAt))
  const shown=recent.find(x=>x.id===report)
  const answerPrefix = sampleMode ? 'interviewloop.mock.sample.answer.' : 'interviewloop.mock.answer.'
  const key = d?.question ? answerPrefix + d.id + '.' + d.answers.length : undefined
  useEffect(()=>{setAnswer(key ? sessionStorage.getItem(key) ?? '' : '')},[key])
  const question = d?.question && (d.language === language ? d.question : d.questionTranslations?.[language])
  const lastAnswer = d?.answers.at(-1)
  useEffect(() => {
    setBusy('')
    setError('')
    return () => { job.current?.abort(); job.current = null }
  }, [language])
  function edit(value:string){setAnswer(value);if(key)sessionStorage.setItem(key,value)}
  async function run(label:string,fn:(signal:AbortSignal)=>Promise<void>){
    if(job.current)return
    const ctrl=new AbortController(); job.current=ctrl;setBusy(label);setError('')
    try{await fn(ctrl.signal)}catch(e){if(!ctrl.signal.aborted)setError(aiError(e))}
    finally{if(job.current===ctrl){job.current=null;setBusy('')}}
  }
  async function next(draft?:MockDraft){
    if (!draft && !hasRequiredRole) return
    const fresh: MockDraft = draft ?? {id:crypto.randomUUID(),role:role.trim(),jd:jd.trim(),mode,startedAt:new Date().toISOString(),
      language,answers:[],question:null,plan:newMockPlan(mode,source,data.profile.sourceId)}
    const index = fresh.answers.length
    if (index >= draftQuestionCount(fresh)) return
    await run('question',async signal=>{
      const bank = fresh.plan?.bank ?? []
      const prepared = bank.find(item => item.turn === index)
      const history = fresh.answers.map(a => ({ question: a.questionTranslations?.[language] ?? a.question, answer: a.answer }))
      let text = ''
      if (prepared) {
        text = prepared.language === language ? prepared.text : prepared.translations[language]
          ?? (await aiRequest<{values:string[]}>('translate',language,{values:[prepared.text]},false,signal)).values[0]
      }
      let practiceSource: 'bank' | 'model' = 'bank'
      if (!text || history.some(turn => questionKey(turn.question) === questionKey(text))) {
        practiceSource = 'model'
        const reservedQuestions = bank.filter(item => item.turn > index)
          .flatMap(item => [item.text, ...Object.values(item.translations)])
        const room = data.interviews.find(item => item.id === fresh.plan?.interview?.id)
        const input = {preparedQuestions:preparedQuestionStems(room,language),role:fresh.role,jd:fresh.jd,mode:fresh.mode,totalQuestions:draftQuestionCount(fresh),history,interview:fresh.plan?.interview,reservedQuestions,
          resumeEvidence:mockResumeEvidence(data,fresh)}
        text = (await aiRequest<{question:string}>('mock/question',language,input,true,signal)).question
      }
      if(signal.aborted)return
      const patch = { question:text, language, practiceSource, questionTranslations: undefined }
      await save(current=>{
        if(draft)return reviseMock(current,draft,patch)
        if(current.mockDraft)throw new Error('stale_session')
        return {...current,mockDraft:{...fresh,...patch}}
      })
    })
  }
  async function assess(){
    if(!d?.question || !question || !answer.trim())return
    const originalQuestion=d.question, text=answer.trim()
    await run('score',async signal=>{
      if (isReverseReviewQuestion({question:originalQuestion})) {
        const item: ReviewItem = { id:crypto.randomUUID(), question:originalQuestion, answer:text, direction:'candidate', confirmed:true, evidence:[], versions:[], questionLanguage:d.language, questionTranslations:d.questionTranslations }
        if (await save(current=>reviseMock(current,d,{question:null,answers:[...d.answers,item]})) && key) sessionStorage.removeItem(key)
        return
      }
      const out=await aiRequest<MockScore>('review/score',language,{
        format:'coached-v2',question,answer:text,role:d.role,jd:d.jd,
        resumeEvidence:mockResumeEvidence(data,d),
        priorTurns:d.answers.slice(-2).map(turn=>({question:turn.question,answer:turn.answer})),
      },true,signal)
      if(signal.aborted)return
      const item={...scoredAnswer(originalQuestion,text,out,language),questionLanguage:d.language,questionTranslations:d.questionTranslations,practiceSource:d.practiceSource}
      if(await save(current=>reviseMock(current,d,{question:null,answers:[...d.answers,item]})) && key)sessionStorage.removeItem(key)
    })
  }
  async function summarize(entry: Interview, lang: typeof language, signal:AbortSignal) {
    const scored = entry.review.filter(item => !isReverseReviewQuestion(item))
    if (!scored.length) return
    const summary=await aiRequest<MockSummary>('mock/summary',lang,{role:entry.role,turns:scored.map(a=>({question:a.question,answer:a.answer,scores:a.scores,evidence:a.evidence.slice(0,2),suggestions:a.feedback?.suggestions?.slice(0,2)}))},true,signal)
    if(signal.aborted)return
    await save(current => ({ ...current, interviews: current.interviews.map(room => {
      if (room.id !== entry.id || !room.simulation) return room
      const retained = room.review.filter(item => !isReverseReviewQuestion(item))
      if (retained.length !== scored.length || retained.some((row, index) => row.id !== scored[index].id
        || row.question !== scored[index].question || row.answer !== scored[index].answer)) return room
      return { ...room, simulation: { ...room.simulation, summary, summaryLanguage: lang, summaryTranslations: undefined,
        focusId: scored[summary.focusIndex]?.id } }
    }) }))
  }
  async function finish(){
    if(!d?.answers.length)return
    await run('summary',async signal=>{
      const complete=finishMock(data,d.id)
      const entry=complete.interviews.find(i=>i.id===d.id)!
      if(!await save(current=>{reviseMock(current,d,{});return finishMock(current,d.id)}))return
      if(key)sessionStorage.removeItem(key)
      setReport(d.id)
      await summarize(entry,language,signal)
    })
  }
  const notReady=!available && <p className="notice">{t('先连接模型，即可出题并获得评分。 / Connect a model to generate questions and receive scores.')} <a href={routeHref('/settings?from=mock#ai-connection')}>{t('打开 AI 设置 / Open AI settings')} ↗</a></p>
  return <div className="mock-room">
    <header className="mock-heading"><div><h1>{t('模拟面试 / Mock interview')}</h1><p>{t('选一个岗位，把想说的话练出声。 / Pick a role and practise answering out loud.')}</p></div><div className="mock-companion"><CompanionPortrait gender={data.settings.companionGender}/></div></header>
    {error && <p role="alert" className="notice error">{t(error)}</p>}
    {report && !shown && <p role="status" className="notice">{t('在当前练习材料中没有找到这场模拟记录。 / This mock session could not be found in the current workspace.')}</p>}
    {shown ? <><button type="button" className="mock-history-back" disabled={!!busy} onClick={()=>{setReport(undefined);setError('')}}>
      <ArrowLeft size={16} aria-hidden="true"/>{t(d ? '继续进行中的模拟 / Resume current mock' : '返回模拟面试记录 / Back to mock interview history')}</button><Report key={shown.id} item={shown} data={data} save={save}/>
      {busy==='summary' && <p role="status">{t('正在整理整场面试的建议… / Writing your session feedback…')}</p>}
      <div className="actions">{!shown.simulation?.preset && !shown.simulation?.summary && <button disabled={!!busy || !available} onClick={()=>void run('summary',s=>summarize(shown,language,s))}>{t('生成总结建议 / Generate session summary')}</button>}
      {!d && <button disabled={!!busy} onClick={async()=>{
        const chosen = interviews.find(row => row.id === rehearsalRoleId(shown))
        if (chosen && !await chooseInterview(chosen)) return
        if (!chosen) {
          changeFields({role:shown.role,jd:shown.jd ?? '',sourceId:''})
          setDescriptionOpen(!shown.jd?.trim())
        }
        setReport(undefined);setError('');setMode(shown.simulation!.mode)
        if (chosen && requestedId && requestedId !== chosen.id) navigate('/mock?interview='+encodeURIComponent(chosen.id))
      }}>{t('再练一场 / Practise again')}</button>}</div></>
    : sampleRun && sampleAvailable && !d ? <SampleMock key={caseId} integrated={caseId === integratedInterviewId} mode={sampleRun} language={language} save={save} role={role} jd={jd} resumeSourceId={pairedResume?.id} close={() => setSampleRun(undefined)} gender={data.settings.companionGender}
        voiceURI={data.settings.voices?.[language]?.[data.settings.companionGender ?? 'female']}/>
    : d ? <section className="card mock-active">
      <p className="meta">{interviewName({ id: d.plan?.interview?.id, role: d.role }, 'role', t)} · {t(d.mode==='quick'?'极速小测 / Quick drill':'完整面试 / Full interview')}</p>
      <div className="mock-steps" aria-label={t('答题进度 / Question progress')}>{Array.from({length:draftQuestionCount(d)},(_,i)=><span key={i} className={i<d.answers.length?'done':i===d.answers.length?'current':''}/>)}</div>
      {notReady}
      {d.question ? <><p className="meta">{t('第 / Question')} {d.answers.length+1} / {draftQuestionCount(d)}{d.practiceSource && <span className="mock-question-source">{t(d.practiceSource === 'bank' ? '准备题库 / Preparation bank' : '面试官出题 / Interviewer question')}</span>}</p><h2>{question ?? t('中文题目等待翻译 / English question awaiting translation')}</h2>
        <VoiceAnswer recordOnly={isReverseReviewQuestion({question:d.question ?? ''})} key={[d.id,d.answers.length,language,data.settings.companionGender].join('-')} question={question || ''} gender={data.settings.companionGender} cloud={cloud} voiceURI={data.settings.voices?.[language]?.[data.settings.companionGender ?? 'female']} language={language} value={answer} change={edit} submit={assess} busy={Boolean(busy)} available={available && Boolean(question)} />
      </> : <><h2>{t('这一题答得怎么样 / Your answer feedback')}</h2><p>{lastAnswer?.questionTranslations?.[language] ?? lastAnswer?.question}</p>{lastAnswer && <Feedback item={lastAnswer} language={language}/>}</>}
      <div className="actions">{!d.question && d.answers.length<draftQuestionCount(d) && <button className="primary" disabled={!!busy || !available} onClick={()=>next(d)}>{t(busy==='question'?'正在出题… / Preparing question…':'继续下一题 / Next question')}</button>}
      {!!d.answers.length && <button disabled={!!busy} onClick={async()=>{if(!d.question || await confirmAction(t('结束本场并复盘已提交的回答？ / Finish and review your submitted answers?'), t('结束并复盘 / Finish and review')))return finish()}}>{t('结束并查看复盘 / Finish and review')}</button>}
      {!d.answers.length && <button disabled={!!busy} onClick={async()=>{if(await confirmAction(t('退出这场练习？ / Discard this practice session?'), t('退出本场 / Discard session'), { destructive: true }) && await save(current=>{reviseMock(current,d,{});return {...current,mockDraft:undefined}}) && key)sessionStorage.removeItem(key)}}>{t('退出本场 / Discard session')}</button>}</div>
    </section> : <><section className="card form mock-setup"><h2>{t('今天想怎么练？ / How would you like to practise?')}</h2>
      <div className="mock-modes">{(['quick','full'] as const).map(m=><button key={m} aria-pressed={mode===m} onClick={()=>setMode(m)}>{m==='quick'?<Zap/>:<Flag/>}<strong>{t(m==='quick'?'极速小测 / Quick drill':'完整面试 / Full interview')}</strong><small>{t(m==='quick'?'5 题 · 从一个经历练到现场追问 / 5 questions · focused practice and follow-ups':'10 题 · 准备题库抽题，穿插现场追问 / 10 questions · your question bank plus live prompts')}</small></button>)}</div>
      {interviews.length > 0 && <label>{t('从面试记录带入岗位 / Use a saved interview')}
        <select disabled={changingInterview} value={interviews.some(i => i.id === sourceId) ? sourceId : ''} onChange={async e=>{
          const chosen = interviews.find(item => item.id === e.target.value)
          if (await chooseInterview(chosen) && chosen && sampleMode && requestedId && requestedId !== chosen.id) navigate('/mock?interview='+encodeURIComponent(chosen.id))
        }}>
          {(!sampleMode || !sourceId) && <option value="">{t('自动匹配目标岗位 / Match my target role')}</option>}
          {interviews.map(i=><option key={i.id} value={i.id}>{interviewName(i, 'company', t)} · {interviewName(i, 'role', t)}</option>)}</select></label>}
      <label>{t('目标岗位 / Target role')}<input value={interviewName({ id: sourceId, role }, 'role', t)} maxLength={200} onChange={e=>changeFields({role:e.target.value,sourceId:''})} placeholder={t('例如：市场营销实习生 / e.g. Marketing intern')}/></label>
      <details className="mock-jd" open={descriptionOpen} onToggle={event=>setDescriptionOpen(event.currentTarget.open)}>
        <summary>{t('职位描述（必填） / Job description (required)')}</summary>
        <textarea aria-label={t('职位描述 / Job description')} required rows={6} value={jd} maxLength={8000}
          placeholder={t('粘贴招聘信息中的岗位职责和任职要求 / Paste the responsibilities and requirements from the job posting')}
          onChange={e=>changeFields({jd:e.target.value, sourceId:source && source.id === sourceId && !source.jd?.trim() ? sourceId : ''})}/>
      </details>
      {mode === 'full' && available && !sampleAvailable && <p className="mock-mix">{bankCount
        ? t([`从这场面试的准备题库抽 ${bankCount} 题，其余 ${10-bankCount} 题由面试官根据岗位和回答现场出题。`,`${bankCount} questions from this interview’s preparation bank and ${10-bankCount} live questions based on the role and your answers.`])
        : t('本场由面试官现场出 10 题。选取已有准备题的面试可加入题库抽题。 / All 10 questions will be generated live. Choose an interview with saved preparation to include bank questions.')}</p>}
      {sampleAvailable ? <p className="meta">{t('本次使用预置示例题目。作答后可逐题对照示例回答，本次排练不计入 AI 评分。 / Rehearse with preset questions and compare each answer with a sample. This rehearsal is ungraded.')}</p>
        : <>{notReady}{available && <p className="meta">{t('AI 会结合岗位、当前简历中的经历和本场回答提问。评分依据你当场说的内容。 / Questions draw on the role, your current résumé and this conversation. Scores reflect your spoken answer.')}</p>}</>}
      {sampleMode && !available && !sampleAvailable && <p className="meta">{t('在个人档案选择预置简历和示例岗位可直接排练。使用自己的简历或岗位时，请先连接 AI。 / Choose a bundled résumé and role for preset rehearsal. Connect AI for your own résumé or role.')}</p>}
      <div className="actions"><button className="primary" disabled={changingInterview || !hasRequiredRole || (!available && !sampleAvailable) || !!busy} onClick={()=>sampleAvailable ? setSampleRun(mode) : next()}>
        {t(busy?'正在出题… / Preparing question…':sampleAvailable ? '开始示例排练 / Start sample rehearsal' : sampleMode ? '使用 AI 开始第一题 / Start first AI question' : '开始第一题 / Start first question')}</button></div>
      {!sampleMode && activeResume?.text.trim() && <ReferenceDialogue
        key={JSON.stringify([activeResume.id,referenceRevision,role,jd,source?.company,language,referenceQuestions])}
        resume={activeResume} role={role} jd={jd} company={source?.company ?? ''} preparedQuestions={referenceQuestions} language={language} available={available && !busy}/>}
    </section></>}
    {!shown && !sampleRun && <section className="card mock-archive" id="mock-history" aria-labelledby="mock-history-title">
      <header><History size={20} aria-hidden="true"/><h2 id="mock-history-title">{t('模拟面试记录 / Mock interview history')}</h2><span className="meta">{recent.length}</span></header>
      {recent.length ? <ul>{recent.map(item => <li key={item.id}>
        <button type="button" className="mock-history" disabled={!!busy} onClick={()=>{setReport(item.id);setError('')}}>
          <span className="mock-history-name"><strong>{mockRoleName(item, t)}</strong><small>{item.round} · {item.date} · {t([`${item.review.length} 道题`, `${item.review.length} questions`])}</small></span>
          <span className="mock-history-open">{t('查看复盘 / View report')}<ChevronRight size={16} aria-hidden="true"/></span>
        </button>
        <button type="button" className="mock-history-delete" disabled={!!busy} aria-label={t(['删除模拟记录 · '+[item.role,item.round,item.date].join(' · '),'Delete mock session · '+[item.role,item.round,item.date].join(' · ')])}
          onClick={()=>void deleteInterviewRecords([item], save, t)}><Trash2 size={16} aria-hidden="true"/></button>
      </li>)}</ul> : <p className="meta">{t('完成极速小测或完整面试后，可以在这里回看每一道问答。 / Finish a quick drill or a full interview to revisit your answers here.')}</p>}
    </section>}
    <button className="mock-home" onClick={()=>navigate('/')}>{t('返回首页 / Back to home')}</button>
  </div>
}
