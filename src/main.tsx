import { assetHref, isPagesBuild, routeAddress, routeHref } from './site'
import { interviewName } from './sample-identity'
import { ArrowLeft, Bookmark, ChevronDown, FileText, Pencil } from 'lucide-react'
import { ConfirmationHost, confirmAction } from './confirmation'
import { TargetRoleForm } from './first-steps'
import { findRoleStudy, integratedInterviewId, isBundledSampleInterviewId, resumeRevision, sameRole, storiesForRole, targetRole } from './profile-role'
import { sampleRoleIdForTarget } from './sample-roles'
import { ProfileStoryCard, StoryContent } from './story-content'
import { RewriteStory } from './rewrite-story'
import { projectWriterVersion } from './selected-story-generation'
import { indexStoryPoints, isUsableStory, orderedStories } from './story-coverage'
import { reflowResumePoint, resumePoints } from './resume-points.mjs'
import { RolePractice } from './role-practice'
import { materialsForAnswer, retainedBehavioralStories } from './behavioral-materials'
import { behavioralSourceStories } from './behavioral-sample-pool'
import { BehavioralCards } from './behavioral-cards'
import { generalCompetency } from './competencies.mjs'
import { ArrowRight, BookOpen, BriefcaseBusiness } from 'lucide-react'
import { profileAddress, ProfileShortcuts, StoryWorkspaceNav, useProfileNavigation } from './profile-shortcuts'
import { InterviewFields, readInterviewFields, interviewFieldLabel } from './interview-fields'
import { localizeMockLabels } from './mock-data'
import { MockInterview } from './mock-interview'
import { catalogResume, savedResumeSources } from './resume-catalog'
import { createSampleWorkspace, sampleInterviewId } from './sample-workspace'
import { readSampleMode, setSampleMode, useSampleMode } from './material-settings'
import { ConnectionSettings } from './connection-settings'
import { PracticePaths } from './practice-paths'
import { clearConnections, remembersAiUse } from './ai-connection'
import { StrictMode, useEffect, useMemo, useRef, useState, type FormEvent, type ReactNode } from 'react'
import { createRoot } from 'react-dom/client'
import { emptyData, id, statuses, withStatus, type Experience, type Interview, type Language, type LocalData, type SourceDocument } from './model'
import './profile-stories.css'
import { experienceLabels, statusLabels } from './labels'
import { maxText } from './import'
import { ResumeInput } from './resume-input'
import { onWorkspaceChange, readData, updateData } from './storage'
import { RecordTransferPanel } from './record-transfer-panel'
import { PreparationWordButton, WordDownloadButton } from './preparation-word-button'
import { profileFilename, profileWord } from './profile-word'
import { LanguageContext, translate, useTranslation, type Message } from './locale'
import { aiError, aiRecipient, clearAiCache } from './ai'
import { localizeReports, needsTranslation } from './localize-reports'
import { PrepareWorkspace, type Save } from './prepare'
import { favoritesLink, prepAnchor, PreparationFavorites } from './preparation-favorites'
import { ReviewWorkspace } from './review'
import { Insights } from './insights'
import { relatedHistory } from './review-data'
import { InterviewList, deleteInterviewRecords } from './interview-list'
import { Dashboard } from './dashboard'
import { DemoPage } from './demo'
import { dashboardCopy } from './copy'
import { isRetiredSampleInterview, jobInterviews, rememberInterview, resumeDestination, saveScrollPosition, scrollPosition } from './workspace-navigation'
import { Navigation, routes, useServiceStatus } from './navigation'
import { Button, WorkspaceSkeleton } from './ui'
import { CompanionSettings } from './companion'
import './style.css'

function Heading({ title, children }: { title: string; children?: ReactNode }) {
  return <header className="heading"><h1>{title}</h1>{children && <p>{children}</p>}</header>
}

function App() {
  const sampleMode = useSampleMode()
  return <Workspace key={sampleMode ? 'example' : 'personal'} sampleMode={sampleMode} />
}

function Workspace({ sampleMode }: { sampleMode: boolean }) {
  const [workspace, setData] = useState<LocalData>()
  const data = useMemo(() => workspace && { ...workspace, interviews: workspace.interviews.map(item =>
    item.simulation ? localizeMockLabels(item, workspace.settings.reportLanguage) : { ...item,
      round: interviewFieldLabel(item.round, 'round', text => translate(workspace.settings.reportLanguage, text)),
      interviewerRole: interviewFieldLabel(item.interviewerRole ?? '', 'interviewerRole', text => translate(workspace.settings.reportLanguage, text)),
    }) }, [workspace])
  const translateOnSwitch = useRef(false)
  const [address, setAddress] = useState(routeAddress)
  const route = address.split('?')[0]
  const [error, setError] = useState('')
  const [saving, setSaving] = useState(false)
  const [menu, setMenu] = useState(false)
  const [translating, setTranslating] = useState(false)
  const [translationError, setTranslationError] = useState('')
  const [created, setCreated] = useState(false)
  const translationRun = useRef<AbortController>(null)
  const inFlight = useRef<Promise<LocalData> | null>(null)
  const serviceStatus = useServiceStatus()
  const language = data?.settings.reportLanguage ?? 'zh'
  const t = (message: Message) => translate(language, message)

  function stopTranslation() {
    translationRun.current?.abort()
    translationRun.current = null
    setTranslating(false)
    setTranslationError('')
  }

  useEffect(() => {
    document.title = language === 'zh' ? 'InterviewLoop · 面试练习室' : 'InterviewLoop · Interview studio'
    document.documentElement.lang = language === 'zh' ? 'zh-CN' : 'en'
  }, [language])

  const ready = Boolean(data)
  useEffect(() => {
    if (!ready || !location.hash) return
    const anchor = document.getElementById(location.hash.slice(1))
    if (!anchor || location.hash === '#create-interview') return
    const target = anchor.id === 'behavioral-questions' ? anchor.closest('.profile-workspace') ?? anchor : anchor
    let active = true
    const frame = window.requestAnimationFrame(() => {
      if (!target.isConnected) return
      const toolbar = document.querySelector('.toolbar')
      const clearance = () => Math.ceil(toolbar?.getBoundingClientRect().height ?? 0) + 16
      const align = () => window.scrollTo(0, window.scrollY + target.getBoundingClientRect().top - clearance())
      align()
      const scrollAfterAlign = window.scrollY
      void document.fonts.ready.then(() => {
        if (active && target.isConnected && Math.abs(window.scrollY - scrollAfterAlign) < 2
          && target.getBoundingClientRect().top < clearance() - 1) align()
      })
    })
    return () => { active = false; window.cancelAnimationFrame(frame) }
  }, [ready, route])

  function load(selectExample: boolean | string = false) {
    setError('')
    void readData(sampleMode, selectExample).then(setData, () => setError('无法读取本地数据，请检查浏览器存储权限。 / Local data could not be read. Check browser storage permissions.'))
  }

  useEffect(() => {
    const initialAddress = routeAddress()
    if (isPagesBuild && location.pathname.includes('/interviews/') && initialAddress.startsWith('/interviews/')) {
      history.replaceState(history.state, '', routeHref(initialAddress + location.hash))
    }
    load(sampleEntry(initialAddress))
    const unsubscribe = onWorkspaceChange(() => load(), sampleMode)
    const onPop = () => {
      stopTranslation()
      const entry = sampleEntry(routeAddress())
      if (sampleMode && entry) load(entry)
      setAddress(routeAddress())
      setMenu(false)
    }
    window.addEventListener('popstate', onPop)
    return () => { unsubscribe(); window.removeEventListener('popstate', onPop) }
  }, [])

  function sampleEntry(path: string): boolean | string {
    const [slug, search] = path.split('#')[0].split('?')
    const params = new URLSearchParams(search)
    const roleId = slug === '/mock' ? params.get('interview') : slug.match(/^\/interviews\/([^/]+)\/(?:prepare|review)$/)?.[1]
    if (roleId && isBundledSampleInterviewId(roleId)) return roleId
    return slug === '/' || params.get('from') === 'guide' && (slug === '/profile' || slug === '/mock')
  }

  function navigate(path: string) {
    if (path === routeAddress() + location.hash) { setMenu(false); return }
    stopTranslation()
    if (match && interview) saveScrollPosition(sampleMode, route, window.scrollY)
    const entry = sampleEntry(path)
    if (sampleMode && entry) load(entry)
    history.pushState(null, '', routeHref(path))
    setAddress(routeAddress())
    setMenu(false)
    window.scrollTo(0, 0)
  }

  const save: Save = async (update, ifBusy) => {
    while (inFlight.current) {
      if (ifBusy !== 'wait') return false
      try { await inFlight.current } catch { /* The next edit can still be saved. */ }
    }
    setSaving(true)
    setError('')
    const write = updateData(update, sampleMode)
    inFlight.current = write
    try {
      setData(await write)
      return true
    } catch {
      setError('保存失败，请重试。 / Could not save. Try again.')
      return false
    } finally {
      inFlight.current = null
      setSaving(false)
    }
  }

  async function startTranslation(snapshot: LocalData, target: Language) {
    translationRun.current?.abort()
    const run = new AbortController()
    translationRun.current = run
    const cancelled = () => run.signal.aborted
    setTranslationError('')
    setTranslating(true)
    try {
      await localizeReports(snapshot, target, cancelled, run.signal, current => {
        if (!cancelled()) setData(current)
      }, sampleMode)
    } catch (failure) {
      if (!cancelled()) setTranslationError(aiError(failure))
    } finally {
      if (!cancelled()) {
        try {
          const current = await readData(sampleMode)
          if (!cancelled()) setData(current)
        } catch {
          if (!cancelled()) setTranslationError('无法读取翻译结果，请重试。 / Could not load the translations. Try again.')
        } finally {
          if (!cancelled()) {
            translationRun.current = null
            setTranslating(false)
          }
        }
      }
    }
  }

  const match = route.match(/^\/interviews\/([^/]+)\/(prepare|review)$/)
  const interview = data?.interviews.find(item => item.id === match?.[1] && !isRetiredSampleInterview(item))
  useEffect(() => {
    if (!sampleMode || !data || interview?.id !== sampleInterviewId || match?.[2] !== 'prepare' || !location.hash.startsWith('#prep-')) return
    const hasLinkedCard = (room: Interview) => room.prep.some(item => '#' + prepAnchor(item.id) === location.hash)
    const other = data.interviews.find(room => room.id === integratedInterviewId)
    if (!other || hasLinkedCard(interview) || !hasLinkedCard(other)) return
    const path = '/interviews/' + other.id + '/prepare' + routeAddress().slice(route.length)
    history.replaceState(null, '', routeHref(path + location.hash))
    load(other.id)
    setAddress(path)
  }, [sampleMode, data, route, interview])
  const legacyMockPrep = Boolean(interview?.simulation && match?.[2] === 'prepare')
  const currentId = interview?.simulation ? undefined : interview?.id
  useEffect(() => {
    if (!legacyMockPrep || !interview) return
    const path = '/mock?report=' + encodeURIComponent(interview.id)
    history.replaceState(null, '', routeHref(path))
    setAddress(path)
  }, [legacyMockPrep, interview?.id])
  useEffect(() => {
    if (!ready) return
    if (route === '/prepare' || route === '/review') {
      rememberInterview(sampleMode, route === '/prepare' ? 'prepare' : 'review', null)
      return
    }
    if (!currentId || !match) return
    rememberInterview(sampleMode, match[2] === 'prepare' ? 'prepare' : 'review', currentId)
    const keep = () => {
      if (routeAddress().split('?')[0] === route) saveScrollPosition(sampleMode, route, window.scrollY)
    }
    const position = scrollPosition(sampleMode, route)
    const frame = window.requestAnimationFrame(() => {
      if (position > 0 && !location.hash) window.scrollTo(0, position)
      window.addEventListener('scroll', keep, { passive: true })
    })
    window.addEventListener('pagehide', keep)
    return () => {
      window.cancelAnimationFrame(frame)
      window.removeEventListener('scroll', keep)
      window.removeEventListener('pagehide', keep)
    }
  }, [sampleMode, ready, route, currentId])
  const destinations = {
    '/profile': sampleMode ? '/profile?from=guide' : '/profile',
    '/prepare': !sampleMode && match?.[2] === 'prepare' && currentId ? route : resumeDestination(sampleMode, 'prepare', data?.interviews ?? [], data?.profile.targetInterviewId),
    '/review': !sampleMode && match?.[2] === 'review' && currentId ? route : resumeDestination(sampleMode, 'review', data?.interviews ?? [], data?.profile.targetInterviewId),
    '/mock': sampleMode ? '/mock?from=guide' : '/mock',
  }
  const base = legacyMockPrep ? '/mock' : match ? '/' + match[2] : route
  const mockParams = new URLSearchParams(address.split('?')[1])
  const mockReport = base === '/mock' ? (legacyMockPrep ? interview?.id : mockParams.get('report') ?? undefined) : undefined
  mockParams.delete('report')
  const mockSetupKey = '/mock?' + mockParams.toString()
  function setMockReport(id?: string) {
    const params = new URLSearchParams(mockParams)
    if (id) params.set('report', id)
    const search = params.toString()
    navigate('/mock' + (search ? '?' + search : ''))
  }
  const page = routes.find(([path]) => path === base)
  const title = page ? t([page[1], page[2]]) : t("页面不存在 / Page not found")
  const openMock = base === '/mock' ? data?.interviews.find(item => item.simulation && item.id === mockReport) : undefined
  const visibleReports = useMemo(() => {
    if (!data || base === '/demo') return
    const views: Interview[] = []
    let actions = base === '/insights' ? data.actions : []
    if (openMock) views.push(openMock)
    if (interview && base === '/prepare') {
      views.push({ ...interview, simulation: undefined, review: [] })
      const related = relatedHistory(data, interview, sampleMode ? sampleRoleIdForTarget(interview) : undefined)
      actions = related.flatMap(row => row.actions)
      for (const sourceId of new Set(related.map(row => row.interviewId))) {
        const source = data.interviews.find(item => item.id === sourceId)!
        views.push({ ...source, simulation: source.simulation && { ...source.simulation, summary: undefined },
          review: related.filter(row => row.interviewId === sourceId).map(row => ({ ...row.item, feedback: undefined })), prep: [], checklist: [] })
      }
    } else if (interview && base === '/review') {
      views.push({ ...interview, simulation: interview.simulation && { ...interview.simulation, summary: undefined }, prep: [], checklist: [] })
      actions = data.actions.filter(task => interview.review.some(item => item.id === task.reviewItemId))
    } else if (base === '/insights') {
      for (const record of data.interviews) {
        const review = record.simulation ? record.review
          .map(row => ({ ...row, versions: [], feedback: undefined })) : []
        if (review.length) views.push({ ...record, simulation: { ...record.simulation!, summary: undefined }, review, prep: [], checklist: [] })
      }
    }
    const target = base === '/profile' && targetRole(data)
    const study = target && findRoleStudy(data, target, language)
    return { ...data, mockDraft: base === '/mock' ? data.mockDraft : undefined,
      profile: base === '/profile' ? { ...data.profile, studies: study ? [study] : [] } : { experiences: [] }, interviews: views, actions }
  }, [data, base, interview, openMock])
  const pendingTranslation = Boolean(!sampleMode && visibleReports && needsTranslation(visibleReports, language))
  const canTranslate = Boolean(!sampleMode && serviceStatus?.configured && serviceStatus.ready !== false)
  const recipient = aiRecipient()
  const translationScope = [route, openMock?.id, visibleReports?.mockDraft?.id, visibleReports?.mockDraft?.question,
    visibleReports?.mockDraft?.answers.length, language, recipient].join('|')
  useEffect(() => {
    setTranslating(false)
    setTranslationError('')
    const requested = translateOnSwitch.current
    translateOnSwitch.current = false
    if (visibleReports && pendingTranslation && canTranslate && (requested || remembersAiUse(recipient))) {
      void startTranslation(visibleReports, language)
    }
    return () => { translationRun.current?.abort(); translationRun.current = null }
  }, [translationScope, pendingTranslation, canTranslate])

  useEffect(() => {
    if (!created) return
    const timer = window.setTimeout(() => setCreated(false), 3600)
    return () => window.clearTimeout(timer)
  }, [created])

  return <LanguageContext.Provider value={language}><div className="app">
    <ConfirmationHost />
    <Navigation destinations={destinations} base={base} menu={menu} setMenu={setMenu} navigate={navigate} language={language}
      gender={data?.settings.companionGender} busy={!data || saving} changeLanguage={async reportLanguage => {
        if (reportLanguage === language || !data) return
        stopTranslation()
        translateOnSwitch.current = Boolean(visibleReports)
        if (!await save(current => ({ ...current, settings: { ...current.settings, reportLanguage } }))) translateOnSwitch.current = false
      }} />
      <main id="content" tabIndex={-1}>
        {isPagesBuild && base !== '/demo' && <p className="notice" id={base === '/settings' ? 'ai-connection' : undefined}>
          {t(['仅支持无API Key的示例简历测试，如需导入简历，请使用', 'Only sample résumé testing is supported without an API key. To import your own résumé, use '])}
          <a href="https://interviewloop-practice-studio.scut-lang.chatgpt.site">{t('链接2 / Link 2')}</a>
          {t(['，连接VPN并配置API Key进行练习', ', connect to a VPN and configure an API key before practicing.'])}
        </p>}
        {translating && <p className="notice" role="status">{t('正在转换报告语言 / Translating reports')}</p>}
        {translationError && <p className="notice error" role="alert">{t(translationError)}</p>}
        {visibleReports && !translating && pendingTranslation && <div className="notice record">
          <p>{t('部分内容暂时显示原文。 / Some content is currently shown in its original language.')}</p>
          {canTranslate && <Button disabled={saving}
            onClick={() => void startTranslation(visibleReports, language)}>{t('转换当前报告 / Translate this report')}</Button>}
        </div>}
        {error && <p className="notice error" role="alert">{t(error)}</p>}
        {base === '/demo' && <DemoPage/>}
        {!data && base !== '/demo' && (error ? <Button onClick={() => load(sampleEntry(address))}>{t("重试 / Retry")}</Button> : <WorkspaceSkeleton label={t("正在读取本地数据 / Loading local data")} />)}
        {data && base !== '/demo' && <fieldset className="workspace-fields" aria-label={t("页面内容 / Page content")} disabled={saving} key={base === '/mock' ? mockSetupKey : address}>
          {base === '/' && <Dashboard data={data} save={save} navigate={navigate} onCreated={() => setCreated(true)} />}
          {base === '/profile' && <Profile data={data} save={save} checkingAI={!serviceStatus} available={Boolean(serviceStatus?.configured && serviceStatus.ready !== false)} />}
          {(base === '/prepare' || base === '/review') && <InterviewPage title={title} interview={interview} data={data} mode={base.slice(1)} navigate={navigate} save={save}
            aiAvailable={Boolean(serviceStatus?.configured && serviceStatus.ready !== false)} />}
          {base === '/insights' && <Insights data={data} save={save} />}
          {base === '/mock' && <MockInterview cloud={serviceStatus?.speech} reportId={mockReport} onReportChange={setMockReport} data={data} save={save} navigate={navigate} available={Boolean(serviceStatus?.configured && serviceStatus.ready !== false)} />}
          {base === '/settings' && <Settings data={data} save={save} status={serviceStatus} />}
          {!page && <Heading title={title}><button onClick={() => navigate('/')}>{t("返回首页 / Back to Home")}</button></Heading>}
        </fieldset>}
      </main>
      {created && <div className="toast" role="status">{t(dashboardCopy.created)}</div>}
  </div></LanguageContext.Provider>
}

function Profile({ data, save, available, checkingAI }: { data: LocalData; save: Save; available: boolean; checkingAI: boolean }) {
  const t = useTranslation()
  const language = data.settings.reportLanguage
  const navigation = useProfileNavigation()
  const [newRoleRequest, setNewRoleRequest] = useState(0)
  const source = data.sources.find(item => item.id === data.profile.sourceId)
  const target = targetRole(data)
  const needsJD = Boolean(target && !target.jd?.trim())
  const targetEntry = needsJD ? '#edit-target-role' : '#new-target-role'
  const revision = useMemo(() => resumeRevision(source?.text), [source?.text])
  const study = target && findRoleStudy(data, target, language)
  const sampleMode = useSampleMode()
  const template = source && catalogResume(source.text)
  const paired = Boolean(template && template.interviewId === sampleRoleIdForTarget(target))
  const points = useMemo(() => resumePoints(source?.text ?? ''), [source?.text])
  const storyPoints = useMemo(() => indexStoryPoints(data.profile.experiences, source, points), [data.profile.experiences, source, points])
  const visibleStory = (story: Experience) => story.evidence?.sourceId !== source?.id || isUsableStory(story,storyPoints)
  const inResumeOrder = (stories: Experience[]) => sampleMode ? stories : orderedStories(stories, storyPoints)
  const matched = target ? storiesForRole(data, target, sampleMode || paired).filter(visibleStory) : []
  const behavioralStudy = target && (study?.behavioral.length ? study : data.profile.studies?.find(row =>
    sameRole(row, target) && (!row.portraitSourceId || row.portraitSourceId === source?.id) && row.behavioral.some(answer => matched.some(story => story.id === answer.experienceId) || answer.materials?.length)) ?? study)
  const behavioralSources = [...behavioralSourceStories(behavioralStudy, data.sources, source?.id), ...retainedBehavioralStories(behavioralStudy, data.profile.experiences, source?.id, matched)]
  const roleStudyIds = new Set(data.profile.studies?.filter(row => target && sameRole(row, target)
    && (!row.portraitSourceId || row.portraitSourceId === source?.id)).map(row => row.id))
  const latestRewrites = new Map(data.profile.experiences.flatMap(row =>
    row.rewrittenFromId && row.evidence?.sourceId === source?.id && row.roleStudyId && roleStudyIds.has(row.roleStudyId)
      ? [[row.rewrittenFromId,row.id] as const] : []))
  // A fresh generation keeps earlier hand-edited stories in the archive. Include those belonging to this role and résumé.
  const exportedStories = [...matched.filter(item => item.kind !== 'education' && item.kind !== 'skill'),
    ...data.profile.experiences.filter(item => item.edited && item.roleStudyId && roleStudyIds.has(item.roleStudyId)
      && (!item.evidence || item.evidence.sourceId === source?.id) && !matched.some(row => row.id === item.id))]
  const canExport = exportedStories.some(story => story.detail.trim()) || behavioralStudy?.behavioral.some(answer =>
    materialsForAnswer(answer, [...exportedStories, ...behavioralSources], language).length > 0)
  const additionalSources = new Map(data.profile.studies?.flatMap(row => (row.behavioralSources ?? []).flatMap(entry =>
    data.sources.some(source => source.id === entry.sourceId && source.text.includes(entry.quote))
      ? [[entry.id, entry] as const] : [])))
  const [error, setError] = useState('')
  const [editor, setEditor] = useState<Experience>()
  const [revealDraft,setRevealDraft] = useState<{id:string;sourceId:string}>()
  const showSavedDraft = (id:string) => {if (source) setRevealDraft({id,sourceId:source.id})}
  useEffect(() => {
    if (!revealDraft) return
    setRevealDraft(undefined)
    if (revealDraft.sourceId !== source?.id) return
    const card = document.getElementById('experience-' + revealDraft.id)
    if (!(card instanceof HTMLDetailsElement) || card.closest('[hidden]')) return
    const archive = card.closest<HTMLDetailsElement>('details.profile-story-archive')
    if (archive) archive.open = true
    card.open = true
    card.querySelector('summary')?.focus({preventScroll:true})
    card.scrollIntoView({block:'nearest'})
  },[revealDraft,source?.id])

  useEffect(() => {
    setEditor(undefined)
    setError('')
  }, [source?.id])

  async function deleteResume(item: SourceDocument) {
    if (!await confirmAction(t('删除此份简历原文及关联的档案证据？ / Delete this résumé text and its linked profile evidence?'), t('删除原文 / Delete résumé'), { destructive: true })) return
    if (await save(current => ({
      ...current,
      sources: current.sources.filter(entry => entry.id !== item.id),
      profile: {
        ...current.profile,
        sourceId: current.profile.sourceId === item.id
          ? savedResumeSources(current, sampleMode).find(row => row.id !== item.id)?.id : current.profile.sourceId,
        studies: current.profile.studies?.map(study => {
          const retainedSources = study.behavioralSources?.filter(entry => entry.sourceId !== item.id)
          const retained = study.storyIds.filter(key => !current.profile.experiences.some(row => row.id === key && row.evidence?.sourceId === item.id))
          const evidenceRemoved = study.portraitSourceId === item.id
          return retained.length === study.storyIds.length && !evidenceRemoved && retainedSources?.length === study.behavioralSources?.length ? study
            : { ...study, storyIds: retained, behavioralSources: retainedSources,
            portraitSourceId: evidenceRemoved ? undefined : study.portraitSourceId,
            competencies: evidenceRemoved ? study.competencies.map(({resumeQuote, resumeStart, resumeEnd, resumeQuoteTranslation, resumeOrganization, resumeOrganizationTranslation, ...row}) => row) : study.competencies }
        }),
        experiences: current.profile.experiences.map(entry => entry.evidence?.sourceId === item.id
          ? { ...entry, evidence: null, tagEvidence: undefined } : entry),
      },
      interviews: current.interviews.map(interview => {
        const removed = new Set(current.profile.experiences.filter(entry => entry.evidence?.sourceId === item.id).map(entry => entry.id))
        removed.add(item.id)
        const clean = (prep: Interview['prep'][number]) => ({
          ...prep, sourceIds: prep.sourceIds.filter(sourceId => sourceId !== item.id),
          evidence: prep.evidence?.filter(entry => !removed.has(entry.sourceId)),
        })
        return { ...interview, prep: interview.prep.map(clean),
          snapshot: interview.snapshot && { ...interview.snapshot, items: interview.snapshot.items.map(clean) } }
      }),
    }))) { clearAiCache(); setEditor(undefined) }
  }

  async function saveExperience(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    if (!editor) return
    const fields = new FormData(event.currentTarget)
    const text = (name: string) => String(fields.get(name) ?? '').trim()
    const quote = text('quote')
    const evidenceSource = data.sources.find(item => item.id === editor.evidence?.sourceId) ?? source
    if (!text('title') || (quote && !evidenceSource?.text.includes(quote))) {
      setError('请填写标题，证据需直接引用所关联简历的原文。 / Enter a title and quote the linked résumé exactly.')
      return
    }
    const next: Experience = {
      edited: true, writerVersion:editor.writerVersion, rewrittenFromId:editor.rewrittenFromId, candidateFacts:editor.candidateFacts, sample: editor.sample, sourceDraft:editor.sourceDraft, roleStudyId: editor.roleStudyId, id: editor.id, kind: editor.kind, title: text('title'),
      ...(editor.question && { question: text('question') || undefined }),
      ...(editor.followUps && { followUps: editor.followUps.flatMap((_, index) => {
        const question = text('probe-question-' + index), answer = text('probe-answer-' + index)
        return question && answer ? [{question, answer}] : []
      }) }),
      ...(editor.missing && { missing: text('missing').split(/\r?\n/u).map(value => value.trim()).filter(Boolean) }),
      detail: text('detail'), tags: text('tags').split(/[,，]/).map(tag => tag.trim()).filter(Boolean),
      evidence: quote && evidenceSource ? { sourceId: evidenceSource.id, quote,
        ...(editor.evidence?.quote === quote && editor.evidence.start !== undefined
          && evidenceSource.text.slice(editor.evidence.start, editor.evidence.end) === quote
          ? { start:editor.evidence.start, end:editor.evidence.end } : {}) } : null,
      tagEvidence: editor.tagEvidence?.filter(item => text('tags').split(/[,，]/).some(tag => tag.trim() === item.tag)
        && quote.includes(item.quote)),
      generatedLanguage: editor.generatedLanguage,
    }
    if (await save(current => ({
      ...current,
      profile: {
        ...current.profile,
        experiences: current.profile.experiences.some(item => item.id === next.id)
          ? current.profile.experiences.map(item => item.id === next.id ? next : item)
          : [...current.profile.experiences, next],
      },
    }))) {
      setEditor(undefined)
      setError('')
    }
  }

  const targetButton = <a className={target && !needsJD ? 'button profile-action' : 'next-step-action'} href={profileAddress(targetEntry)} onClick={event => {
    navigation.follow(event, targetEntry)
    if (event.defaultPrevented) setNewRoleRequest(value => value + 1)
  }}><BriefcaseBusiness size={17} aria-hidden="true"/>{t(needsJD ? '补充职位描述 / Add job description' : '添加目标岗位 / Add target role')}<ArrowRight size={16} aria-hidden="true"/></a>

  const experienceEditor = editor && <form className="form editor" key={editor.id} onSubmit={saveExperience}>
        <label>{t("标题 / Title")}<input name="title" defaultValue={editor.title} required maxLength={200} /></label>
        {editor.question && <label>{t('面试问题 / Interview question')}<textarea name="question" defaultValue={editor.question} rows={2}/></label>}
        <label>{t("面试逐字稿 / Interview script")}<textarea name="detail" autoFocus defaultValue={editor.detail} rows={10} maxLength={maxText} /></label>
        {editor.followUps?.map((probe, index) => <div key={index} className="form">
          <label>{t('追问 / Follow-up question')} {index + 1}<textarea name={'probe-question-' + index} defaultValue={probe.question} rows={2}/></label>
          <label>{t('追问参考回答 / Follow-up answer')}<textarea name={'probe-answer-' + index} defaultValue={probe.answer} rows={3}/></label></div>)}
        {editor.missing && <label>{t('待补事实（每行一条） / Facts to confirm (one per line)')}<textarea name="missing" defaultValue={editor.missing.join('\n')} rows={3}/></label>}
        <label>{t("标签（逗号分隔） / Tags (comma-separated)")}<input name="tags" defaultValue={editor.tags.join(', ')} maxLength={500} /></label>
        <label>{t("原文证据 / Source quote")}<textarea name="quote" defaultValue={editor.evidence?.quote} rows={2} maxLength={maxText} /></label>
        {error && <p className="error" role="alert">{t(error)}</p>}
        <div className="actions"><button className="primary">{t("保存经历 / Save experience")}</button><button type="button" onClick={() => {
          setEditor(undefined)
          setError('')
        }}>{t("取消 / Cancel")}</button></div>
      </form>

  return <>
    <header className="profile-heading">
      <h1>{t('个人档案 / Profile')}</h1>
      <p>{t('用简历中的项目和实习经历，准备面试时能讲清楚的故事。 / Turn your projects and internships into stories you can tell in an interview.')}</p>
    </header>
    <ProfileShortcuts navigation={navigation}/>
    <TargetRoleForm data={data} save={save} available={available} fragment={navigation.fragment}
      newRoleRequest={newRoleRequest} onFinish={navigation.finishNewRole} />
    <section id="resume" className="card form profile-section" tabIndex={-1} aria-labelledby="resume-heading">
      <h2 id="resume-heading">{t(sampleMode ? '示例简历 / Sample résumés' : '导入简历 / Import résumé')}</h2>
      <ResumeInput source={source} sources={savedResumeSources(data, sampleMode)} onDelete={deleteResume} save={save}/>
      {source && <div className="actions profile-resume-next">
        {(!sampleMode || !target || needsJD) && targetButton}
        {target && !needsJD && <a className="next-step-action" href={profileAddress('#experiences')} onClick={event => navigation.follow(event, '#experiences')}><BookOpen size={17} aria-hidden="true"/>{t('准备经历逐字稿 / Prepare interview stories')}<ArrowRight size={16} aria-hidden="true"/></a>}
      </div>}
    </section>
    <section id="experiences" className="profile-section profile-workspace" tabIndex={-1} aria-labelledby="experiences-heading">
      <header className="profile-workspace-header">
        <h2 id="experiences-heading">{t("经历素材 / Interview stories")}</h2>
        {target && <StoryWorkspaceNav navigation={navigation}/>}
        {target && canExport && <div className="actions profile-story-tools">
          <WordDownloadButton build={() => profileWord(target, exportedStories, behavioralStudy, behavioralSources, language)}
            filename={profileFilename(target, language)}>{t('导出档案到 Word / Export profile to Word')}</WordDownloadButton>
        </div>}
      </header>
      {target && !needsJD && <RolePractice data={data} target={target} source={source} available={available} checkingAI={checkingAI} save={save}
        behavioralTab={navigation.fragment === '#behavioral-questions'} onSourceSaved={showSavedDraft}/>}
      <div className="card form profile-matched-panel" hidden={Boolean(target && navigation.fragment === '#behavioral-questions')}>
        {(!target || needsJD) && <div className="form">
          <p className="meta">{t('添加目标岗位和职位描述后，AI 会按岗位能力从简历中推荐项目。 / Add a target role and job description to find projects that match its skills.')}</p>
          <div className="actions">{targetButton}</div>
        </div>}
        <div className="actions profile-story-tools">
          <button onClick={() => {
            setError('')
            setEditor({ id: id(), kind: 'project', title: '', detail: '', tags: [], evidence: null })
          }}>{t("新增经历 / Add experience")}</button>
        </div>
        {editor && !data.profile.experiences.some(row => row.id === editor.id) && experienceEditor}
        {(['stories', 'archive', 'background'] as const).map(group => {
          const entries = inResumeOrder(data.profile.experiences.filter(item => {
            if (!visibleStory(item)) return false
            if (item.kind === 'education' || item.kind === 'skill') return group === 'background'
            const archived = (item.sourceDraft && !item.edited) || (target && !matched.some(story => story.id === item.id))
            return group === (archived ? 'archive' : 'stories')
          }))
          const cards = (group === 'stories' && target ? matched.filter(item => entries.includes(item)) : entries).map(item => {
            const content = item.translations?.[language] ?? item
            const rewritePoint = !sampleMode && !item.sample && !needsJD && target && source && storyPoints.get(item.id)
            const olderDraft = !item.sample && !item.edited && !item.sourceDraft && item.generatedLanguage && item.writerVersion !== projectWriterVersion
            const nextDraft = latestRewrites.get(item.id)
            const previousDraft = item.rewrittenFromId && data.profile.experiences.find(row => row.id === item.rewrittenFromId && row.evidence?.sourceId === source?.id)
            return <ProfileStoryCard key={item.id} id={item.id} story={content}
              metadata={[t(experienceLabels[item.kind]), olderDraft && t('旧版 AI 稿 / Earlier AI draft'), item.rewrittenFromId && t('重写稿 / Rewritten script'), item.sourceDraft && t('简历原文整理 / Draft from résumé'), item.sample && t('示例 / Example')].filter(Boolean).join(' · ')}
              competencies={<Competencies language={language} tags={content.tags}/>}>
              {editor?.id === item.id ? experienceEditor : <>
                <StoryContent story={content} language={language} showQuestion={false}/>
                {item.evidence && data.sources.some(source => source.id === item.evidence?.sourceId && source.text.includes(item.evidence.quote)) &&
                  <details><summary>{t('查看简历依据 / View résumé evidence')}</summary><blockquote>{reflowResumePoint(item.evidence.quote)}</blockquote></details>}
                {rewritePoint && (group === 'archive' || olderDraft || item.sourceDraft || item.rewrittenFromId) && <RewriteStory
                  key={JSON.stringify([source.id,revision,target.role,target.jd,target.company,language])}
                  original={item} point={rewritePoint} target={target} source={source} study={study} language={language}
                  available={available} save={save} onSaved={showSavedDraft}/>}
                <div className="actions">
                  {nextDraft && <button onClick={()=>showSavedDraft(nextDraft)}>{t('查看最新重写稿 / View latest rewrite')}</button>}
                  {previousDraft && <button onClick={()=>showSavedDraft(previousDraft.id)}>{t('查看原稿 / View original script')}</button>}
                  <button onClick={() => { setError(''); setEditor(item) }}>{t("编辑 / Edit")}</button>
                  <button onClick={async () => {
                    if (!await confirmAction(t("删除这条经历？ / Delete this experience?"), t('删除经历 / Delete experience'), { destructive: true })) return
                    if (await save(current => ({
                      ...current, profile: { ...current.profile, experiences: current.profile.experiences.filter(entry => entry.id !== item.id),
                        studies: current.profile.studies?.map(study => study.storyIds.includes(item.id)
                          ? { ...study, storyIds: study.storyIds.filter(key => key !== item.id) } : study) },
                      interviews: current.interviews.map(interview => {
                        const clean = (prep: Interview['prep'][number]) => ({
                          ...prep, sourceIds: prep.sourceIds.filter(sourceId => sourceId !== item.id),
                          evidence: prep.evidence?.filter(entry => entry.sourceId !== item.id),
                        })
                        return { ...interview, prep: interview.prep.map(clean),
                          snapshot: interview.snapshot && { ...interview.snapshot, items: interview.snapshot.items.map(clean) } }
                      }),
                    }))) {
                      clearAiCache()
                      if (editor?.id === item.id) setEditor(undefined)
                    }
                  }}>{t("删除 / Delete")}</button></div>
              </>}
            </ProfileStoryCard>
          })
          if (group !== 'stories') return entries.length > 0 && <details className="profile-story-archive" key={group}>
            <summary>{t(group === 'archive' ? '其他已保存经历 / Other saved experiences' : '已保存的教育与技能 / Saved education and skills')} · {entries.length}</summary>{cards}</details>
          return <div className="profile-story-list" key={group}>
            {!sampleMode && source && entries.length >= 5 && <label className="story-jump">{t('快速定位经历 / Jump to a story')}
              <select value="" onChange={event => showSavedDraft(event.currentTarget.value)}>
                <option value="" disabled>{t('选择公司或项目 / Choose a company or project')}</option>
                {entries.map(item => <option key={item.id} value={item.id}>{item.translations?.[language]?.title ?? item.title}</option>)}
              </select>
            </label>}
            {cards}
          </div>
        })}
        {additionalSources.size > 0 && <details className="profile-story-archive"><summary>{t('八问引用的其他简历项目 / Additional résumé projects used for behavioral questions')}</summary>
          {[...additionalSources.values()].map(entry => <article key={entry.id} id={'experience-' + entry.id} tabIndex={-1}><h3>{entry.title}</h3>
            <blockquote className="preserve">{reflowResumePoint(entry.quote)}</blockquote></article>)}</details>}
      </div>
      {target && <div hidden={navigation.fragment !== '#behavioral-questions'}>
        <BehavioralCards key={JSON.stringify([target.company,target.role,target.jd,source?.id])} study={behavioralStudy} target={target}
          stories={matched} sources={behavioralSources} language={language} onFollowStory={navigation.follow}
          available={available && navigation.fragment === '#behavioral-questions'} save={save}/>
      </div>}
    </section>
  </>
}

function Competencies({ tags, language }: { tags: string[]; language: Language }) {
  const t = useTranslation()
  return tags.length ? <span className="story-competencies" aria-label={t('能力标签 / Competencies')}>
    {[...new Set(tags.map(tag => generalCompetency(tag, language) || tag))].map(tag => <span key={tag}>{tag}</span>)}</span> : null
}

function InterviewPage({ title, interview, data, mode, navigate, save, aiAvailable }: {
  title: string; interview?: Interview; data: LocalData; mode: string; navigate: (path: string) => void; save: Save; aiAvailable: boolean
}) {
  const t = useTranslation()
  const [editing, setEditing] = useState(false)
  const [showJD, setShowJD] = useState(location.hash === '#job-description')
  const jdPanel = useRef<HTMLDivElement>(null)
  function openJD() {
    setShowJD(true)
    window.requestAnimationFrame(() => jdPanel.current?.scrollIntoView({ block: 'start' }))
  }
  useEffect(() => {
    function revealFragment() {
      if (location.hash === '#job-description') openJD()
    }
    window.addEventListener('hashchange', revealFragment)
    return () => window.removeEventListener('hashchange', revealFragment)
  }, [])
  const interviews = jobInterviews(data.interviews)
  if (!interview) return <><Heading title={title}>{t(['全部面试 · ' + interviews.length + ' 场', 'All interviews · ' + interviews.length])}</Heading>
    {routeAddress().startsWith('/interviews/') && <p role="status">{t('这场面试已找不到。 / This interview could not be found.')}</p>}
    {mode === 'prepare' && <PreparationFavorites interviews={interviews} language={data.settings.reportLanguage} save={save} />}
    <InterviewList interviews={interviews} mode={mode} navigate={navigate} save={save} />
  </>
  const interviewId = interview.id
  const path = '/interviews/' + interviewId
  const canStartReview = !interview.simulation && !interview.snapshot && interview.status !== 'reviewed'
  async function setStatus(status: Interview['status']) {
    return save(current => ({
      ...current, interviews: current.interviews.map(item => item.id === interviewId ? withStatus(item, status) : item),
    }))
  }
  async function beginReview() {
    if (await setStatus('reviewPending') && mode === 'prepare') navigate(path + '/review')
  }
  return <>
    <nav className="interview-switcher" aria-label={t('面试记录导航 / Interview records')}>
      <a href={routeHref(interview.simulation ? '/mock#mock-history' : '/' + mode)} className="interview-back">
        <ArrowLeft size={17} aria-hidden="true"/>{t(interview.simulation ? '返回模拟面试记录 / Back to mock interview history' : '返回全部面试 / Back to all interviews')}
        {!interview.simulation && <span className="interview-count">{interviews.length}</span>}
      </a>
      {!interview.simulation && interviews.length > 1 && <label>{t('切换面试 / Switch interview')}
        <select value={interview.id} onChange={event => navigate('/interviews/' + event.currentTarget.value + '/' + mode)}>
          {[...interviews].reverse().map(item => <option key={item.id} value={item.id}>
            {[interviewName(item, 'company', t), interviewName(item, 'role', t), item.round, item.date].filter(Boolean).join(' · ')}
          </option>)}
        </select>
      </label>}
    </nav>
    <header className={'heading interview-heading stage-' + mode}>
      <div className="interview-title">
        <span className="interview-stage-label">{title}</span>
        <h1>{interviewName(interview, 'role', t)}</h1>
        <p>{interviewName(interview, 'company', t)}</p>
      </div>
      <div className="stage-aside">
        {(interview.date || interview.round) && <div className="interview-dateline">
          {interview.date && <time dateTime={interview.date}>{interview.date.replaceAll('-', '.')}</time>}
          {interview.round && <span>{interview.round}</span>}
        </div>}
        <img className="stage-illustration" src={assetHref(mode === 'prepare' ? 'art/studio-prep.webp' : 'art/studio-review.webp')}
          width="165" height="103" alt="" />
      </div>
    </header>
    <section className="card interview-context">
      <div className="interview-toolbar">
        {!interview.simulation && <label className="status-choice">{t('面试状态 / Interview status')}<select value={interview.status}
          onChange={event => void setStatus(event.target.value as Interview['status'])}>
          {statuses.map(status => <option key={status} value={status}>{t(statusLabels[status])}</option>)}
        </select></label>}
        <div className="actions context-tools">
          <button type="button" aria-expanded={showJD} aria-controls="job-description" onClick={() => setShowJD(!showJD)}>
            <FileText size={16} aria-hidden="true"/>{t('职位描述 / Job description')}<ChevronDown size={14} aria-hidden="true" className="jd-caret"/>
          </button>
          {mode === 'prepare' && !interview.simulation && <button type="button" aria-expanded={editing}
            onClick={() => setEditing(!editing)}><Pencil size={15} aria-hidden="true"/>{t('编辑面试信息 / Edit interview details')}</button>}
          {mode === 'prepare' && <PreparationWordButton bank={{ ...interview, company: interviewName(interview, 'company', t), role: interviewName(interview, 'role', t) }}/>}
          {mode === 'prepare' && <a href={routeHref(favoritesLink)} className="context-favorites"><Bookmark size={15} aria-hidden="true"/>{t('我的收藏 / My favorites')}</a>}
          {canStartReview && <button type="button" className="stage-action" aria-describedby="snapshot-note" onClick={() => void beginReview()}>
            {t('保存准备记录，开始复盘 / Save preparation and start review')}
          </button>}
          {mode === 'review' && <button type="button" onClick={() => navigate(interview.simulation ? '/mock?report=' + encodeURIComponent(interviewId) : path + '/prepare')}>
            {t(interview.simulation ? '查看模拟报告 / View mock report' : '查看准备 / View preparation')}</button>}
          {mode === 'prepare' && !canStartReview && <button className="stage-action" type="button" onClick={() => navigate(path + '/review')}>{t('查看复盘 / View review')}</button>}
        </div>
      </div>
      {canStartReview && <p id="snapshot-note" className="meta">{t('开始复盘时会保存此刻的准备题，供你和实际问答对照。 / Starting a review saves a copy of your current practice questions for comparison with the interview.')}</p>}
      <div ref={jdPanel} id="job-description" className="jd-panel" hidden={!showJD}><pre className="source" tabIndex={0}>{interview.jd}</pre></div>
      {editing && <form className="editor form" onSubmit={async event => {
        event.preventDefault()
        const fields = readInterviewFields(event.currentTarget)
        if (!fields.company || !fields.role || !fields.jd) return
        if (isBundledSampleInterviewId(interviewId)) {
          const copy: Interview = { id: id(), ...fields, status: 'pending', prep: [], checklist: [], review: [], sourceIds: [] }
          if (await save(current => ({ ...current, interviews: [...current.interviews, copy],
            profile: { ...current.profile, targetInterviewId: copy.id } }))) navigate('/interviews/' + copy.id + '/prepare')
        } else if (await save(current => ({ ...current, interviews: current.interviews.map(item =>
          item.id === interviewId ? { ...item, ...fields } : item) }))) setEditing(false)
      }}>
        <InterviewFields initial={interview}/>
        <div className="actions"><button className="primary">{t(isBundledSampleInterviewId(interviewId) ? '另存为新面试 / Save as a new interview' : '保存面试信息 / Save interview details')}</button>
          <button type="button" onClick={() => setEditing(false)}>{t('取消 / Cancel')}</button></div>
      </form>}
    </section>
    {mode === 'prepare' ? <PrepareWorkspace interview={interview} data={data} save={save} aiAvailable={aiAvailable} onOpenJobDescription={openJD} />
      : <ReviewWorkspace key={interview.id} interview={interview} data={data} save={save} aiAvailable={aiAvailable} />}
    {mode === 'prepare' && <footer className="interview-management">
      <button type="button" className="danger" onClick={async () => {
        if (await deleteInterviewRecords([interview], save, t)) navigate('/')
      }}>{t('删除面试 / Delete interview')}</button>
    </footer>}
  </>
}

function clearMockSession(sample: boolean) {
  const setupKey = sample ? 'interviewloop.mock.setup.sample' : 'interviewloop.mock.setup'
  const draftPrefix = sample ? 'interviewloop.mock.sample.answer.' : 'interviewloop.mock.answer.'
  for (const key of Object.keys(sessionStorage)) {
    if (key.startsWith('interviewloop.view.' + (sample ? 'example.' : 'personal.')) || key === setupKey || key.startsWith(draftPrefix) || (sample && (key === 'interviewloop.mock.example' || key.startsWith('interviewloop.mock.example.')))) {
      sessionStorage.removeItem(key)
    }
  }
}

function Settings({ data, save, status }: { data: LocalData; save: Save; status: ReturnType<typeof useServiceStatus> }) {
  const t = useTranslation()
  const sampleMode = useSampleMode()
  const [modeError, setModeError] = useState(false)
  return <><Heading title={t("设置 / Settings")} />
    <div className="settings-grid">
      <section className="card form material-settings" id="materials" aria-labelledby="materials-title">
        <div className="materials-heading">
          <h2 id="materials-title">{t('练习材料 / Practice materials')}</h2>
          <label className="material-preference">
            <input type="checkbox" checked={sampleMode} onChange={event => {
              try { setSampleMode(event.currentTarget.checked); setModeError(false) }
              catch { setModeError(true) }
            }}/>
            <span>{t('使用示例材料 / Use example materials')}</span>
          </label>
        </div>
        <PracticePaths />
        {modeError && <p role="alert">{t('未能保存选择。请检查浏览器是否允许本站存储数据。 / Could not save your choice. Check whether the browser allows this site to store data.')}</p>}
      </section>
      <CompanionSettings data={data} save={save} cloud={status?.speech} />
      {!isPagesBuild && new URLSearchParams(location.search).get('from') === 'mock' && <p className="notice"><a href={routeHref('/mock')}>{t('配置完成后，进入模拟面试 / After setup, open mock interview')} →</a></p>}
      {!isPagesBuild && <ConnectionSettings language={data.settings.reportLanguage} status={status} onboarding={new URLSearchParams(location.search).get('from') === 'guide'} />}
      <section className="card"><h2>{t('报告语言 / Report language')}</h2>
        <p>{t('当前选择 / Current selection')} · {data.settings.reportLanguage === 'zh' ? t('中文 / Chinese') : t('英文 / English')}</p>
      </section>
      <section className="card form" id="local-records"><h2>{t('本地数据 / Local data')}</h2>
        <p>{t('简历、经历和面试记录保存在此浏览器。 / Your résumé, experiences and interview records are stored in this browser.')}</p>
        <RecordTransferPanel data={data} save={save}/>
        <div className="actions"><button type="button" className="danger" onClick={async () => {
          const action = t(sampleMode ? '重置示例练习 / Reset sample practice' : '清空个人数据 / Clear personal data')
          const question = t(sampleMode
            ? '将示例材料恢复为初始内容，并清除这套示例的练习进度？ / Restore the original sample materials and clear your sample practice progress?'
            : '清空这个浏览器中的个人资料、面试记录和 AI 连接？此操作无法撤销。 / Clear personal materials, interview records and AI connections in this browser? This cannot be undone.')
          if (!await confirmAction(question, action, { destructive: true }) || readSampleMode() !== sampleMode) return
          const saved = await save(current => sampleMode ? { ...createSampleWorkspace(), settings: current.settings } : emptyData())
          if (!saved) return
          clearAiCache()
          if (!sampleMode) clearConnections()
          clearMockSession(sampleMode)
        }}>{t(sampleMode ? '重置示例练习 / Reset sample practice' : '清空个人数据 / Clear personal data')}</button></div>
      </section>
    </div>
  </>
}

createRoot(document.getElementById('root')!).render(<StrictMode><App /></StrictMode>)
