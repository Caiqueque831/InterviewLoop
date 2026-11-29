import { routeHref } from './site'
import { useEffect, useMemo, useRef, useState } from 'react'
import { Layers3, Plus, Square } from 'lucide-react'
import { aiError, aiRecipient, aiRequest, type ExtractedExperience } from './ai'
import { remembersAiUse } from './ai-connection'
import { useTranslation } from './locale'
import { id, type BehavioralAnswer, type BehavioralSource, type Experience, type Language, type LocalData, type PracticeProgress, type RoleCompetency, type RoleStudy, type RoleTarget, type SourceDocument } from './model'
import type { Save } from './prepare'
import { findRoleStudy, integratedInterviewId, portraitVersion, recommendedStudyStories, replaceStudy, resumeRevision, sameRole, sourceNeedsTranslation, targetRole } from './profile-role'
import { sampleRoleIdForSource, selectSampleResume } from './resume-catalog'
import { sampleRoleIdForTarget } from './sample-roles'
import { integratedStories, integratedStoryIndex } from './integrated-marketing'
import { demoStories } from './demo-data'
import { sampleStoryIndex } from './demo-ai'
import { mergeProfileStories, sourcePointForStory } from './profile-stories'
import { behavioralIds, distinctBehavioralSources, hasBehavioralPair, withGeneratedAnswers } from './behavioral-materials'
import { bundledBehavioralPool } from './behavioral-sample-pool'
import { generalCompetency, stripDutyMarker } from './competencies.mjs'
import { projectWriterVersion, verifiedRecommendations } from './selected-story-generation'
import { indexStoryPoints, isUsableStory } from './story-coverage'
import { ResumePointPicker, useResumeSelection } from './resume-point-picker'
import { reflowResumePoint } from './resume-points.mjs'
import { useSampleMode } from './material-settings'
import { profileAddress } from './profile-shortcuts'
import { projectCasesAnchor } from './workspace-navigation'

type Props = { data: LocalData; target: RoleTarget; source?: SourceDocument; save: Save; available: boolean; checkingAI?: boolean; behavioralTab?: boolean; onSourceSaved?: (storyId:string) => void }

function citedAction(row: RoleCompetency, source: SourceDocument) {
  const {resumeQuote: quote, resumeStart: start, resumeEnd: end} = row
  if (!quote) return
  if (start === undefined && end === undefined) return source.text.includes(quote) ? quote : undefined
  if (start !== undefined && end !== undefined && start >= 0 && source.text.slice(start,end) === quote) return quote
}

export function RolePractice(props: Props) {
  const revision = useMemo(() => resumeRevision(props.source?.text), [props.source?.text])
  const mode = useSampleMode()
  const key = JSON.stringify([mode, props.target.role, props.target.jd, props.target.company, props.source?.id, revision])
  return <RoleSelection key={key} {...props} examples={mode} sourceRevision={revision}/>
}

type ContextProps = Props & {examples: boolean; sourceRevision?: string}

function RoleSelection(props: ContextProps) {
  const study = findRoleStudy(props.data, props.target, props.data.settings.reportLanguage)
  const savedStarts = study && props.source && study.portraitSourceId === props.source.id &&
    study.portraitSourceRevision === props.sourceRevision ? study.practiceProgress?.selectedStarts : undefined
  const selection = useResumeSelection(props.source?.text ?? '', savedStarts)
  // Keep selected source passages when a language switch restarts localized generation.
  return <LocalizedRolePractice key={props.data.settings.reportLanguage} {...props} selection={selection}/>
}

function LocalizedRolePractice({ data, target, source, save, available, checkingAI = false, behavioralTab = false, examples, sourceRevision, selection, onSourceSaved }: ContextProps & {
  selection: ReturnType<typeof useResumeSelection>
}) {
  const t = useTranslation()
  const language = data.settings.reportLanguage
  const roleCase = sampleRoleIdForTarget(target)
  const sampleRole = Boolean(examples && roleCase)
  const sourceCase = sampleRoleIdForSource(source)
  const integrated = roleCase === integratedInterviewId
  const storyIndex = integrated ? integratedStoryIndex : sampleStoryIndex
  const sampleSkills = integrated ? integratedStories.map(row=>row.tags[0]) : demoStories.map(story => story.skill)
  const matchingResume = Boolean(roleCase && sourceCase === roleCase)
  const samplePortrait = Boolean(sampleRole && (!source || matchingResume))
  const selectedKey = selection.selected.map(point => point.start).join(',')
  const liveSelection = useRef(selectedKey)
  liveSelection.current = selectedKey
  const study = findRoleStudy(data, target, language)
  const [portraitOpen, setPortraitOpen] = useState(true)
  const [phase, setPhase] = useState<'' | 'portrait' | 'stories' | 'behavioral'>('')
  const [error, setError] = useState('')
  const [stopped,setStopped] = useState(false)
  const suppressAutoPortrait = useRef(false)
  const samplePassage = Boolean(sampleRole && matchingResume)
  const unrelatedExample = !examples && Boolean(sourceCase) && !roleCase
  const canExtract = !unrelatedExample && (available || samplePassage)
  const scope = JSON.stringify([sourceRevision, selectedKey, samplePassage ? 'sample' : projectWriterVersion, portraitVersion])
  const [attemptedScope, setAttemptedScope] = useState('')
  const isCurrentAttempt = attemptedScope === scope
  const request = useRef<AbortController | null>(null)
  const liveSave = useRef(save)
  liveSave.current = save
  useEffect(() => () => { request.current?.abort(); request.current = null }, [])

  const validTarget = (current: LocalData) => {
    const selected = targetRole(current)
    return current.settings.reportLanguage === language && selected && sameRole(target, selected)
  }
  function stop() {
    suppressAutoPortrait.current = true
    request.current?.abort()
    request.current = null
    setPhase('')
    setStopped(true)
  }
  async function work(step: Exclude<typeof phase,''>, action: (signal: AbortSignal) => Promise<void>) {
    if (request.current) return
    const controller = new AbortController()
    request.current = controller
    setPhase(step)
    setStopped(false)
    setAttemptedScope(scope)
    setError('')
    try { await action(controller.signal) }
    catch (ex) { if (!controller.signal.aborted) setError(ex instanceof Error && ex.message === 'save_failed' ? '保存失败，请重试。 / Could not save. Try again.' : aiError(ex)) }
    finally {
      if (request.current === controller) { request.current = null; setPhase('') }
    }
  }
  const freshPortrait = study?.competencies.length && study.portraitVersion === portraitVersion &&
    study.portraitSourceId === source?.id && study.portraitSourceRevision === sourceRevision
  async function loadPortrait(signal: AbortSignal, refresh = false) {
    const { competencies } = await aiRequest<{ competencies: RoleCompetency[] }>('profile/portrait', language,
      { role:target.role, jd:target.jd, company:target.company, resumeText:source?.text }, refresh, signal, samplePortrait)
    signal.throwIfAborted()
    let next: RoleStudy | undefined
    const stored = await liveSave.current(current => {
      if (signal.aborted || !validTarget(current) || current.profile.sourceId !== source?.id ||
        source && !current.sources.some(row => row.id === source.id && row.text === source.text)) return current
      const previous = findRoleStudy(current, target, language)
      next = { ...previous, role:target.role, company:target.company, jd:target.jd, id:previous?.id ?? id(), language,
        sample:samplePortrait || undefined, competencies, portraitVersion, portraitSourceId:source?.id, portraitSourceRevision:sourceRevision,
        storyIds:previous?.storyIds ?? [], behavioral:previous?.behavioral ?? [] }
      return replaceStudy(current, next)
    }, 'wait')
    signal.throwIfAborted()
    if (!stored) throw new Error('save_failed')
    if (next) setPortraitOpen(true)
    return next
  }
  async function portrait(refresh = false) {
    await work('portrait', async signal => { await loadPortrait(signal, refresh) })
  }
  // A new role, résumé or language remounts this workspace. StrictMode cleanup cancels the first scheduled request.
  useEffect(() => {
    if ((!samplePortrait && (!available || checkingAI || !remembersAiUse(aiRecipient()))) || freshPortrait || !target.jd.trim()) return
    const timer = setTimeout(() => {if (!suppressAutoPortrait.current) void portrait()}, 0)
    return () => clearTimeout(timer)
  }, [available, checkingAI, samplePortrait, study?.id, study?.portraitVersion, study?.portraitSourceId, study?.portraitSourceRevision, sourceRevision, source?.id, language, target.role, target.jd, target.company])

  const storyPoints = useMemo(() => indexStoryPoints(data.profile.experiences, source, selection.points), [data.profile.experiences, source, selection.points])
  const experiences = recommendedStudyStories(study, data.profile.experiences)
    .filter(row => source && row.evidence?.sourceId === source.id && isUsableStory(row,storyPoints))
  const legacy = !study?.practiceProgress && freshPortrait && study?.recommendationsRanked && experiences.length > 0 &&
    experiences.length === study.storyIds.length && experiences.every(row => row.detail.trim() &&
      (row.edited || (samplePassage ? row.sample : row.writerVersion === projectWriterVersion)))
  const selectedEvidence = (study?.behavioralSources ?? []).filter(row => row.sourceId === source?.id &&
    selection.resolve(row.quote, row.sourceStart, row.sourceEnd, row.title))
  const selectedStories = experiences.filter(story => story.evidence && selection.resolve(story.evidence.quote,story.evidence.start,story.evidence.end,story.title))
  const selectedStarts = selection.selected.map(point => point.start)
  const evidenceRows = selectedStories.map(story => ({id:story.id, quote:story.evidence!.quote}))
  const oldPool = new Set(distinctBehavioralSources([...evidenceRows,...selectedEvidence]).map(row => row.id))
  // V39 stored the ranked stories and cited passages, but not the picker state.
  // Every checked point must already be represented, without any featured story outside it.
  const legacyPoints = new Set(legacy && source ? [
    ...selectedStories.map(story => storyPoints.get(story.id)?.start),
    ...selectedEvidence.map(row => sourcePointForStory({evidence:{sourceId:row.sourceId,quote:row.quote,start:row.sourceStart,end:row.sourceEnd}},source,selection.points)?.start),
  ] : [])
  const adopted: PracticeProgress | undefined = legacy && selectedStories.length === experiences.length &&
    selectedStarts.length > 0 && selectedStarts.every(start => legacyPoints.has(start)) ? {
      scope,selectedStarts,storyCount:experiences.length,remainingStories:0,sourceIds:[...oldPool],
      answered:behavioralIds.filter(id => {
        const answer = study.behavioral.find(row => row.id === id)
        return hasBehavioralPair(answer,oldPool) && answer!.alternatives?.every(row => oldPool.has(row.experienceId)) !== false
      }),
    } : undefined
  const checkpoint = study?.practiceProgress?.scope === scope ? study.practiceProgress : adopted
  const currentSources = new Set(distinctBehavioralSources([
    ...evidenceRows, ...selectedEvidence.filter(row => checkpoint?.sourceIds?.includes(row.id)),
  ]).map(row => row.id))
  const savedQuestions = behavioralIds.filter(id => checkpoint?.answered.includes(id) && hasBehavioralPair(study?.behavioral.find(row => row.id === id), currentSources)).length
  const reusableStories = Boolean(checkpoint && freshPortrait && checkpoint.storyCount === experiences.length && checkpoint.storyCount === study?.storyIds.length)
  const noEvidence = reusableStories && !checkpoint?.remainingStories && checkpoint?.sourceIds?.length === 0
  const complete = reusableStories && !checkpoint?.remainingStories && savedQuestions === behavioralIds.length

  function currentContext(current: LocalData, signal: AbortSignal) {
    return !signal.aborted && liveSelection.current === selectedKey && validTarget(current) &&
      source && current.profile.sourceId === source.id && current.sources.some(row => row.id === source.id && row.text === source.text)
  }
  const sampleAnswers = (stories: Experience[]) => samplePassage &&
    stories.every(story => story.evidence?.sourceId === source?.id && storyIndex(story) >= 0)
  async function generateEight(currentStudy: RoleStudy, stories: Experience[], signal: AbortSignal) {
    if (!source || !selection.hasSelection || !currentStudy.practiceProgress) return
    // The passage picker can narrow the selection after the featured stories were saved.
    const selectedStories: Experience[] = []
    const spans: {start: number; end: number}[] = []
    for (const story of stories) {
      const evidence = story.evidence
      if (evidence?.sourceId !== source.id) continue
      const span = selection.resolve(evidence.quote, evidence.start, evidence.end, story.title)
      if (span) { selectedStories.push(story); spans.push(span) }
    }
    const sample = sampleAnswers(selectedStories)
    if (unrelatedExample || (!available && !sample)) throw new Error('unconfigured')
    const extras: BehavioralSource[] = []
    const samplePool = sample ? bundledBehavioralPool(target, source) : []
    if (sample) {
      for (const entry of samplePool) {
        const span = selection.resolve(entry.quote, undefined, undefined, entry.title)
        if (!span || spans.some(existing => existing.start < span.end && span.start < existing.end)) continue
        extras.push({id:'behavioral-'+source.id+'-'+span.start+'-'+span.end, title:entry.title,
          kind:entry.kind === 'internship' ? 'internship' : 'project', sourceId:source.id,
          sourceStart:span.start, sourceEnd:span.end, quote:span.quote})
        spans.push(span)
      }
    } else {
      let passages: Omit<BehavioralSource,'sourceId'>[]
      if (currentStudy.practiceProgress.sourceIds) {
        passages = currentStudy.behavioralSources?.filter(row => row.sourceId === source.id && currentStudy.practiceProgress?.sourceIds?.includes(row.id)) ?? []
      } else try {
        passages = (await aiRequest<{sources: Omit<BehavioralSource,'sourceId'>[]}>('profile/behavioral-sources', language,
          selection.request, false, signal)).sources
      } catch (ex) {
        if (!selectedStories.length || !(ex instanceof Error) || !['output_format','source_mismatch','output_incomplete'].includes(ex.message)) throw ex
        passages = currentStudy.behavioralSources?.filter(row => row.sourceId === source.id) ?? []
      }
      for (const entry of passages) {
        const span = selection.resolve(entry.quote, entry.sourceStart, entry.sourceEnd, entry.title)
        if (!span || spans.some(existing => existing.start < span.end && span.start < existing.end)) continue
        extras.push({...entry, quote:span.quote, sourceId:source.id, sourceStart:span.start, sourceEnd:span.end,
          id:'behavioral-'+source.id+'-'+span.start+'-'+span.end})
        spans.push(span)
      }
    }
    const pool = distinctBehavioralSources([
      ...selectedStories.map(({id,kind,title,detail,tags,evidence}) => ({id,kind,title,detail,tags,quote:evidence!.quote})),
      ...extras.map(({id,kind,title,quote}) => {
        const example = samplePool.find(row => row.quote === quote)
        return example ? {...example,id} : {id,kind,title,quote}
      }),
    ])
    const poolIds = new Set(pool.map(item => item.id))
    const covered = (id: string) => currentStudy.practiceProgress!.answered.includes(id) &&
      hasBehavioralPair(currentStudy.behavioral.find(answer => answer.id === id), poolIds)
    const requestedIds = behavioralIds.filter(id => !covered(id))

    // Save the verified source pool before writing. Stopping on the first question can resume here.
    async function saveBatch(answers: BehavioralAnswer[]) {
      let committed = false
      const stored = await liveSave.current(current => {
        const saved = current.profile.studies?.find(row => row.id === currentStudy.id)
        if (!currentContext(current, signal) || !saved?.practiceProgress || saved.practiceProgress.scope !== scope ||
          selectedStories.some(story => !saved.storyIds.includes(story.id) || !current.profile.experiences.some(row =>
            row.id === story.id && row.detail === story.detail && row.evidence?.quote === story.evidence?.quote))) return current
        const sourcesById = new Map([...(saved.behavioralSources ?? []), ...extras].map(entry => [entry.id, entry]))
        committed = true
        return replaceStudy(current, {...saved, behavioralSources:[...sourcesById.values()],
          practiceProgress:{...saved.practiceProgress, sourceIds:[...poolIds],
            answered:[...new Set([...saved.practiceProgress.answered, ...answers.map(answer => answer.id)])]},
          behavioral:withGeneratedAnswers(saved.behavioral, answers)})
      }, 'wait')
      signal.throwIfAborted()
      if (!stored) throw new Error('save_failed')
      return committed
    }
    signal.throwIfAborted()
    const savedPool = currentStudy.practiceProgress.sourceIds
    if ((!savedPool || savedPool.length !== poolIds.size || savedPool.some(id => !poolIds.has(id))) && !await saveBatch([])) return
    if (!pool.length) return
    let incomplete = false
    for (let i = 0; i < requestedIds.length; i += 2) {
      const questionIds = requestedIds.slice(i, i + 2)
      const result = await aiRequest<{ answers: BehavioralAnswer[] }>('profile/behavioral', language, {
        role: target.role, jd: target.jd, questionIds,
        competencies: sample ? sampleSkills : currentStudy.competencies.map(row => row.name),
        experiences: pool,
      }, true, signal, sample)
      signal.throwIfAborted()
      const answers = questionIds.flatMap((id): BehavioralAnswer[] => {
        const answer = result.answers?.find(row => row.id === id && hasBehavioralPair(row, poolIds))
        return answer ? [sample ? {...answer,sample:true} : answer] : []
      })
      if (answers.length !== questionIds.length) incomplete = true
      if (!answers.length) continue
      if (!await saveBatch(answers)) return
    }
    if (incomplete) setError('部分行为题未能生成，可继续补全剩余题目。 / Some behavioral answers are missing. Continue to finish the remaining questions.')
    return !incomplete
  }
  async function generateStories(refreshAnswers = false) {
    if (!canExtract || !source || !selection.hasSelection || noEvidence ||
      (refreshAnswers ? !complete || !behavioralTab : complete)) return
    const resume = source
    await work(refreshAnswers ? 'behavioral' : freshPortrait ? 'stories' : 'portrait', async signal => {
      const activeStudy = freshPortrait ? study : await loadPortrait(signal)
      if (!activeStudy) return
      if (reusableStories && checkpoint && !checkpoint.remainingStories) {
        let resumed = activeStudy
        if (adopted || refreshAnswers) {
          let committed = false
          const saved = await liveSave.current(current => {
            const latest = findRoleStudy(current,target,language)
            if (!currentContext(current,signal) || !latest || latest.id !== activeStudy.id ||
              JSON.stringify(latest.storyIds) !== JSON.stringify(activeStudy.storyIds) ||
              (adopted ? latest.practiceProgress : latest.practiceProgress?.scope !== scope)) return current
            const progress = latest.practiceProgress ?? checkpoint
            if (refreshAnswers && !behavioralIds.every(id => progress.answered.includes(id) &&
              hasBehavioralPair(latest.behavioral.find(row => row.id === id),currentSources))) return current
            committed = true
            resumed = {...latest,practiceProgress:progress}
            if (refreshAnswers) {
              const versions = [...latest.behavioral, ...(latest.archivedBehavioral ?? [])]
              resumed = {...resumed,archivedBehavioral:[...new Map(versions.map(row => [JSON.stringify(row),row])).values()],
                practiceProgress:{...progress,answered:[]}}
            }
            return replaceStudy(current,resumed)
          }, 'wait')
          signal.throwIfAborted()
          if (!saved) throw new Error('save_failed')
          if (!committed) return
        }
        setPhase('behavioral')
        await generateEight(resumed, experiences, signal)
        return
      }
      setPhase('stories')
      // A partial writer response names its successful stories. Retry only the unsaved points.
      const retained = reusableStories && checkpoint?.remainingStories ? experiences : []
      const completedPoints = retained.map(story => sourcePointForStory(story, resume, selection.points))
      const pendingPoints = selection.selected.filter(point => !completedPoints.some(done => done &&
        (point.start === done.start || point.project && point.project === done.project && point.organization === done.organization && point.role === done.role)))
      const outputLanguage = samplePassage ? 'zh' : language
      const competencyEvidence = activeStudy.competencies.flatMap(row => {
        const quote = citedAction(row,source)
        if (!quote) return []
        const {resumeOrganization: organization, resumeStart: start, resumeEnd: end} = row
        const selected = pendingPoints.some(point => point.text.includes(quote)
          && (!organization || point.organization === organization)
          && (start === undefined || end !== undefined && point.start <= start && end <= point.end))
        return selected ? [{skill:row.name, quote, organization, start, end}] : []
      })
      const context = {company:target.company, role:target.role, jd:target.jd,
        competencies:samplePassage ? sampleSkills : activeStudy.competencies.map(row => row.name)}
      let selected: Experience[] = []
      let persistedStudy = activeStudy
      async function storeRecommendations(rows: ExtractedExperience[], confirmedEmpty: boolean, remainingStories: number) {
        const entries: Experience[] = rows.flatMap(({quote,sourceStart,sourceEnd,...story}) => {
          const span = selection.resolve(quote,sourceStart,sourceEnd,story.title)
          return span ? [{...story,id:id(),roleStudyId:persistedStudy.id,sample:samplePassage || undefined,
            generatedLanguage:outputLanguage,writerVersion:samplePassage ? undefined : projectWriterVersion,evidence:{sourceId:resume.id,...span}}] : []
        })
        if (!entries.length && !confirmedEmpty && !retained.length) return false
        let committed = false
        const stored = await liveSave.current(current => {
          if (!currentContext(current, signal)) return current
          const savedStories = current.profile.experiences.map(row => samplePassage && row.evidence?.sourceId === resume.id && row.sample && !row.edited && storyIndex(row) < 0
            ? {...row,edited:true} : row)
          const latestStudy = findRoleStudy(current,target,language) ?? persistedStudy
          if (latestStudy.id !== persistedStudy.id || latestStudy.storyIds.length !== persistedStudy.storyIds.length ||
            latestStudy.storyIds.some((key, index) => key !== persistedStudy.storyIds[index])) return current
          const editedByPoint = new Map<number, Experience>()
          if (!samplePassage) {
            for (const row of savedStories) {
              if (!row.edited || row.roleStudyId !== latestStudy.id) continue
              const point = sourcePointForStory(row, resume, selection.points)
              if (point) editedByPoint.set(point.start, row)
            }
          }
          const scoped = entries.map(entry => {
            const point = sourcePointForStory(entry, resume, selection.points)
            return (point && editedByPoint.get(point.start)) ?? {...entry,roleStudyId:latestStudy.id}
          })
          // A pre-checkpoint ranking may have used another selection. Keep its earlier wording
          // in the story archive whenever a new manuscript differs.
          const manuscript = (row: Experience) => JSON.stringify([row.kind,row.title,row.detail,row.question,row.followUps,
            row.tags,row.tagEvidence,row.missing,row.translations,row.evidence?.quote])
          const newManuscripts = new Set(scoped.map(manuscript))
          const protectedStories = new Set(!latestStudy.practiceProgress ? latestStudy.storyIds.filter(key => {
            const previous = savedStories.find(row => row.id === key)
            return previous && !previous.edited && !newManuscripts.has(manuscript(previous))
          }) : [])
          const merged = mergeProfileStories(savedStories,scoped.filter(row => !row.edited),resume.text,
            samplePassage ? undefined : source,selection.points,protectedStories)
          selected = scoped.flatMap(entry => entry.edited ? [entry] : merged.find(row=>row.id === entry.id) ?? merged.find(row =>
            !row.edited && !row.sourceDraft && !row.rewrittenFromId && row.roleStudyId === latestStudy.id &&
            row.writerVersion === entry.writerVersion && row.detail === entry.detail &&
            row.title === entry.title && row.evidence?.quote === entry.evidence?.quote &&
            row.evidence?.start === entry.evidence?.start) ?? [])
          // Replacing the active IDs leaves older scripts available to linked records and the archive.
          if (retained.some(story => !latestStudy.storyIds.includes(story.id) || !current.profile.experiences.some(row => row.id === story.id && row.detail === story.detail))) return current
          selected = [...retained,...selected]
          const progress: PracticeProgress = {scope, selectedStarts, storyCount:selected.length, remainingStories,
            sourceIds:retained.length ? checkpoint?.sourceIds : undefined,
            answered:retained.length ? checkpoint?.answered ?? [] : []}
          persistedStudy = {...latestStudy,recommendationsRanked:true,storyIds:selected.map(row => row.id),practiceProgress:progress,
            ...(!latestStudy.practiceProgress && !latestStudy.archivedBehavioral && latestStudy.behavioral.some(row => row.script.trim()) &&
              {archivedBehavioral:latestStudy.behavioral})}
          committed = true
          const updated = replaceStudy(current,persistedStudy)
          return {...updated,profile:{...updated.profile,experiences:merged}}
        },'wait')
        if (!stored) throw new Error('save_failed')
        signal.throwIfAborted()
        return committed
      }
      const result = pendingPoints.length ? await aiRequest<{experiences: ExtractedExperience[]; omitted?:number}>('profile/extract',outputLanguage,
        {...context, format:'star', text:source.text, competencyEvidence,
          ...(retained.length && {remainingStoryLimit:Math.min(checkpoint!.remainingStories,3-retained.length)}),
          selectedPoints:pendingPoints.map(({start,end}) => ({start,end}))}, false, signal, samplePassage) : {experiences:[]}
      signal.throwIfAborted()
      const written = verifiedRecommendations(result.experiences, pendingPoints).slice(0, 3-retained.length)
      const confirmedEmpty = result.experiences.length === 0 && !result.omitted
      if (result.experiences.length && !written.length) throw new Error('source_mismatch')
      if (!await storeRecommendations(written, confirmedEmpty, Math.min(result.omitted ?? 0, 3-retained.length-written.length))) {
        if (!written.length && result.omitted) setError('岗位经历未能生成，请重试。 / The stories could not be generated. Try again.')
        return
      }
      setPhase('behavioral')
      const finished = await generateEight(persistedStudy,selected,signal)
      signal.throwIfAborted()
      if (finished && selected.length && !persistedStudy.practiceProgress?.remainingStories) onSourceSaved?.(selected[0].id)
    })
  }
  const targetInterview = data.interviews.find(row => row.id === data.profile.targetInterviewId && !row.simulation && sameRole(row, target))
    ?? data.interviews.findLast(row => !row.simulation && sameRole(row, target))
  const portraitLabel = <span className="portrait-label"><Layers3 size={19} aria-hidden="true"/>{t('岗位能力画像 / Role competencies')}</span>
  const portraitContent = <>
      {samplePortrait && (study ? study.sample : sampleRole) && <p className="meta">{t('示例参考 · 无需 API Key / Example · No API key needed')}</p>}
      {study?.competencies.length ? <div className="portrait-match-list">{study.competencies.map((row, index) => {
        const proof = source && (!study.portraitSourceId || study.portraitSourceId === source.id) && citedAction(row,source)
        return <article key={index} className="portrait-match"><h4><span>{t('通用能力 / Transferable skill')}</span>{generalCompetency(row.name, language) || row.name}</h4>
          <dl><div><dt>{t('岗位职责 / JD responsibility')}</dt><dd><PortraitEvidence quote={stripDutyMarker(row.quote)} translation={row.quoteTranslation} language={language}/></dd></div>
          <div><dt>{t('简历佐证 / Résumé evidence')}</dt><dd>{proof ? <><PortraitEvidence organization={row.resumeOrganization} organizationTranslation={row.resumeOrganizationTranslation} quote={proof} translation={row.resumeQuoteTranslation} language={language}/></> : (source
            ? t('当前简历缺少直接佐证 / No direct evidence in this résumé')
            : t('导入简历后匹配 / Import a résumé to match this skill'))}</dd></div></dl>
        </article>
      })}</div>
        : checkingAI && !samplePortrait ? <p role="status">{t('正在检查 AI 连接… / Checking the AI connection…')}</p> : phase === 'portrait' ? <p role="status">{t('正在从职位描述提取关键能力… / Reading the role requirements…')}</p> :
        available || samplePortrait ? <button onClick={() => void portrait()}>{t('分析职位描述 / Analyze job description')}</button>
          : <a href={routeHref('/settings#ai-connection')} className="button">{t('连接 AI，分析岗位 / Connect AI to analyze this role')}</a>}
    </>
  const portraitPanel = study?.competencies.length ? <details className="profile-portrait portrait-overview" open={portraitOpen}
    onToggle={event => { if (event.target === event.currentTarget) setPortraitOpen(event.currentTarget.open) }}>
    <summary>{portraitLabel}<span className="portrait-skills">{study.competencies.map(row => generalCompetency(row.name, language) || row.name).join(' · ')}</span></summary>
    {portraitContent}
    {(samplePortrait || available) && <button type="button" disabled={Boolean(phase)} onClick={() => void portrait(true)}>
      {t('重新分析岗位 / Analyze role again')}</button>}
  </details> : <div className="profile-portrait"><h3>{portraitLabel}</h3>{portraitContent}</div>
  const progressVisible = Boolean(phase || checkpoint || isCurrentAttempt && (error || stopped))
  const storyProgress = phase === 'portrait' ? t('正在分析岗位… / Analyzing the role…')
    : phase === 'stories' ? t('正在匹配并撰写… / Matching and writing…')
    : checkpoint ? t([`已保存 ${experiences.length} 条`, `${experiences.length} saved`]) : t('待生成 / Waiting')
  const answerProgress = phase === 'behavioral'
    ? t([`正在生成 · ${savedQuestions}/8`, `Writing · ${savedQuestions}/8`])
    : savedQuestions || checkpoint?.sourceIds ? t([`已保存 ${savedQuestions}/8`, `${savedQuestions}/8 saved`]) : t('待生成 / Waiting')
  const primaryLabel = noEvidence ? '请更换简历要点 / Choose different résumé points' : complete ? '素材已生成 / Materials generated'
    : reusableStories ? '继续生成剩余素材 / Continue unfinished materials'
    : '生成岗位匹配经历与宝洁八大问 / Generate matched stories and P&G answers'
  return <div className="profile-role-work">
    {sampleRole && roleCase && source && !matchingResume && <div className="actions">
      <button type="button" onClick={() => void save(current => selectSampleResume(current, roleCase), 'wait')}>
        {t('使用预置简历，无需 API Key / Use the bundled résumé without an API key')}</button>
      <span className="meta">{t('当前简历和已写的经历会保留。 / Your current résumé and saved stories will stay available.')}</span>
    </div>}
    {source && <ResumePointPicker selection={selection} disabled={Boolean(phase)}/>}
    <div className="practice-actions">
      <div className="actions">
        {source && (available || samplePassage) && !unrelatedExample && <button className="primary" type="button"
          disabled={Boolean(phase) || !selection.hasSelection || complete || noEvidence} onClick={() => generateStories()}>{t(primaryLabel)}</button>}
        {source && checkingAI && !available && !samplePassage && !unrelatedExample && <span role="status">{t('正在检查 AI 连接… / Checking the AI connection…')}</span>}
        {source && !checkingAI && !available && !samplePassage && !unrelatedExample && <a className="next-step-action" href={routeHref('/settings#ai-connection')}>{t('连接 AI，生成面试素材 / Connect AI to generate interview materials')}</a>}
        {unrelatedExample && <a className="button" href={profileAddress('#resume')}>{t('为这个岗位选择个人简历 / Choose your own résumé for this role')}</a>}
        {!source && <a className="button" href={profileAddress('#resume')}>{t('导入简历，匹配项目经历 / Import résumé to match your projects')}</a>}
      </div>
      <div className="actions practice-interview-actions">
        {targetInterview && experiences.length > 0 && <a className="button" href={routeHref('/interviews/' + encodeURIComponent(targetInterview.id) + '/prepare#' + projectCasesAnchor)}>
          {t('用这些经历准备项目追问 / Prepare follow-ups with these stories')}</a>}
        <a className="button" href={routeHref('/?from=stories#create-interview')}><Plus size={16} aria-hidden="true"/>{t('用此岗位新建面试 / Create an interview for this role')}</a>
      </div>
    </div>
    {progressVisible && <div className="practice-generation-progress" data-running={Boolean(phase)}>
      <div role="status">
        <span><strong>{t('岗位匹配经历 / Role-matched stories')}</strong>{storyProgress}</span>
        <span><strong>{t('宝洁八大问 / P&G eight questions')}</strong>{answerProgress}</span>
        {isCurrentAttempt && stopped && <span>{t('已停止生成。 / Generation stopped.')}</span>}
      </div>
      {behavioralTab && complete && canExtract && (available || sampleAnswers(experiences)) && !phase &&
        <button type="button" onClick={() => generateStories(true)}>{t('重新生成八问推荐素材 / Regenerate P&G answers')}</button>}
      {phase && <button type="button" onClick={stop}><Square size={14} aria-hidden="true"/>{t('停止生成 / Stop generation')}</button>}
    </div>}
    {isCurrentAttempt && error && <p className="notice error" role="alert">{t(error)}</p>}
    {noEvidence && <p role="status">{t('请选一段有具体项目或工作行动的简历原文。 / Select a résumé passage describing a project or an action you took.')}</p>}
    {!!checkpoint?.remainingStories && !phase && <p role="status">{t([`还有 ${checkpoint.remainingStories} 条岗位经历待生成。`, `${checkpoint.remainingStories} role-matched stories still need to be written.`])}</p>}
    {!behavioralTab && portraitPanel}
  </div>
}


function PortraitEvidence({ quote, translation, organization, organizationTranslation, language }: {
  quote: string; translation?: string; organization?: string; organizationTranslation?: string; language: Language
}) {
  const t = useTranslation()
  const translatedQuote = sourceNeedsTranslation(quote, language)
  const name = organization && sourceNeedsTranslation(organization, language) ? organizationTranslation : organization
  return <>{name && <strong className="resume-organization">{name}</strong>}{translatedQuote ? translation : reflowResumePoint(quote)}
    {(translatedQuote || organization && name !== organization) && <details className="portrait-original">
      <summary>{t('查看原文 / View original')}</summary>
      {organization && <strong className="resume-organization">{organization}</strong>}<blockquote>{reflowResumePoint(quote)}</blockquote></details>}
  </>
}
