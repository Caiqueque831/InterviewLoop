import { routeHref } from './site'
import { preferredReviewVersion, localizedReviewVersion } from './review-version'
import { ChevronLeft, ChevronRight, FileUp, Layers3 } from 'lucide-react'
import { useEffect, useMemo, useRef, useState, type FormEvent, type MouseEvent } from 'react'
import { AnswerCard } from './answer-card'
import { PreparationChecklist, QuestionTasks } from './preparation-checklist'
import { linkedProfileCase } from './profile-case-handoff'
import { addDraftToBank, inSubtype, matchingCard, newDraft, type DraftCard } from './preparation-deck'
import { recipes } from './coaching-recipes'
import { aiError, aiRequest, contentValues, withContentValues, type GeneratedPreparation } from './ai'
import { useTranslation } from './locale'
import { displayVersion, useDraftLanguage } from './localize-reports'
import { sectionLabels } from './labels'
import { PreparationChart } from './practice-charts'
import { linkedPrepSection, prepAnchor } from './preparation-favorites'
import { addPracticeQuestion, removePracticeQuestion, relatedHistory, reviewLink, type PracticeDraft } from './review-data'
import { sections, type Experience, type Interview, type LocalData, type PrepItem, type Section } from './model'
import { catalogResume, selectSampleRole } from './resume-catalog'
import { integratedStories, integratedStoryIndex } from './integrated-marketing'
import { demoStories } from './demo-data'
import { isSampleBehavioralMaterial, knownSamplePrepQuestions, sampleStoryIndex } from './demo-ai'
import { sampleRoleIdForTarget } from './sample-roles'
import { refreshPendingSampleIntro } from './sample-intro-draft'
import { integratedInterviewId, recommendedStudyStories, sameRole, targetRole } from './profile-role'
import { behavioralQuestions, materialsForAnswer, retainedBehavioralStories } from './behavioral-materials'
import { behavioralSourceStories } from './behavioral-sample-pool'
import { generalCompetency } from './competencies.mjs'
import { indexStoryPoints, isUsableStory, orderedStories } from './story-coverage'
import { resumePoints } from './resume-points.mjs'
import { useSampleMode } from './material-settings'
import { preparationView, projectCasesAnchor, savePreparationView } from './workspace-navigation'
import './preparation-deck.css'

export type Save = (update: (data: LocalData) => LocalData, ifBusy?: 'wait') => Promise<boolean>
type Props = { interview: Interview; data: LocalData; save: Save; aiAvailable?: boolean; onOpenJobDescription?: () => void }
const caseKind = (item: Pick<Experience, 'kind'>) => ['internship', 'project', 'achievement'].includes(item.kind)
const defaultRecipe = (_section: Section) => 'all'
const questionKey = (value: string) => value.normalize('NFKC').toLowerCase().replace(/[^\p{L}\p{N}]/gu, '')
const keyFor = (section: Section, subtype: string) => section + '/' + subtype

export function PrepareWorkspace(props: Props) {
  return <Preparation key={props.interview.id} {...props}/>
}

function Preparation({ interview, data, save, aiAvailable = true, onOpenJobDescription }: Props) {
  const t = useTranslation()
  const examples = useSampleMode()
  const language = data.settings.reportLanguage
  const hash = globalThis.location?.hash ?? ''
  const fromStories = hash === '#' + projectCasesAnchor
  const linked = interview.prep.find(item => '#' + prepAnchor(item.id) === hash)
  const [lastView] = useState(() => preparationView(examples, interview.id))
  const linkedSection = fromStories || linked ? linkedPrepSection(interview, hash) : undefined
  const [active, changeSection] = useState<Section>(() => linkedSection ??
    (lastView.active && sections.includes(lastView.active) ? lastView.active : 'jd'))
  const [recipeBySection, setRecipeBySection] = useState<Partial<Record<Section, string>>>(() =>
    linkedSection ? { ...lastView.recipes, [linkedSection]: 'all' } : lastView.recipes ?? {})
  // Only project cases expose a saved filter; legacy subtype selections must not hide other cards.
  const selectedRecipe = active === 'cases' && recipeBySection.cases?.startsWith('skill:') ? recipeBySection.cases : 'all'
  const viewKey = keyFor(active, selectedRecipe)
  const [selectedIds, setSelectedIds] = useState<Record<string, string>>(() => linked ? { ...lastView.cards, [keyFor(linked.section, defaultRecipe(linked.section))]: linked.id } : lastView.cards ?? {})
  const [generating, setGenerating] = useState<{ section: Section; recipe: string }>()
  const running = generating?.section === active && generating.recipe === selectedRecipe
  const request = useRef<AbortController>(null)
  const saving = useRef(false)
  useEffect(() => () => request.current?.abort(), [])
  const [errors, setErrors] = useState<Record<string, string>>({})
  const [pending, setPending] = useState<DraftCard[]>(() => {
    const drafts = lastView.pending?.filter(card => !interview.prep.some(row => row.id === card.item.id)) ?? []
    return examples ? drafts.map(card => refreshPendingSampleIntro(card, interview, data)) : drafts
  })
  const [progress, setProgress] = useState('')
  const [editing, setEditing] = useState(false)
  const [historyIds, setHistoryIds] = useState<string[]>([])
  const [practiceByView, setPracticeByView] = useState<Record<string, PracticeDraft | undefined>>(lastView.practiceByView ?? {})
  const practice = practiceByView[viewKey]
  function setPractice(value: PracticeDraft | undefined) {
    setPracticeByView(current => ({ ...current, [viewKey]: value }))
  }
  function setPage(itemId: string) {
    setEditing(false)
    setSelectedIds(current => ({ ...current, [viewKey]: itemId }))
  }
  function setSubtype(section: Section, recipe: string) {
    setEditing(false)
    setRecipeBySection(current => ({ ...current, [section]: recipe }))
  }
  const currentResume = data.sources.find(source => source.id === data.profile.sourceId)
  const sampleRole = examples ? sampleRoleIdForTarget(interview) : undefined
  const template = currentResume && catalogResume(currentResume.text)
  const integrated = sampleRole === integratedInterviewId
  const storyIndex = integrated ? integratedStoryIndex : sampleStoryIndex
  const sampleSkills = integrated ? integratedStories.map(row=>row.tags[0]) : demoStories.map(row=>row.skill)
  const teachingMaterials = Boolean(sampleRole && (!currentResume || template?.interviewId === sampleRole))
  const resume = !examples && template ? undefined : currentResume
  const studies = (data.profile.studies ?? []).filter(row => sameRole(row, interview)
    && (!row.portraitSourceId || row.portraitSourceId === resume?.id))
  const study = studies.find(row => row.language === language && (row.recommendationsRanked || row.storyIds.length))
    ?? studies.find(row => row.recommendationsRanked || row.storyIds.length)
    ?? studies[0]
  const portraitSkills = study?.competencies.map(row => generalCompetency(row.name, language)).filter(Boolean) ?? []
  const currentTarget = targetRole(data)
  const targetIsCurrent = currentTarget && sameRole(currentTarget, interview)
  const additionalCases = behavioralSourceStories(study, data.sources, resume?.id)
  const externalSources = new Map(additionalCases.map(story => [story.id, story.evidence!.sourceId]))
  const featured = recommendedStudyStories(study, data.profile.experiences)
  const sourceIds = new Set(featured.map(story => story.id))
  const behavioralOnly = new Set([...externalSources.keys(),
    ...retainedBehavioralStories(study, data.profile.experiences, resume?.id, featured).map(story => story.id)])
  const points = useMemo(() => resumePoints(resume?.text ?? ''),[resume?.text])
  const storyPoints = useMemo(() => indexStoryPoints(data.profile.experiences,resume,points),[data.profile.experiences,resume,points])
  const candidates = [...data.profile.experiences, ...additionalCases].filter(story => {
    if (!caseKind(story) || !story.detail.trim() || (story.sourceDraft && !story.edited)) return false
    if (!examples && (story.sample || template)) return false
    const original = story.evidence
    if (original && (!resume || original.sourceId !== resume.id || !original.quote || !resume.text.includes(original.quote))) return false
    if (!original && story.generatedLanguage) return false
    if (!isUsableStory(story,storyPoints)) return false
    if (sourceIds.has(story.id) || behavioralOnly.has(story.id)) return true
    // A source-backed story from an older profile can predate role studies and skill tags.
    if (original && !story.roleStudyId && !story.sample && !template && targetIsCurrent &&
      (!study?.recommendationsRanked && !study?.storyIds.length && (story.question?.trim() || !story.generatedLanguage))) return true
    if (!study?.storyIds.length || story.roleStudyId || story.generatedLanguage) return false
    // Earlier imports and hand-written stories have no study ID. Match them through the original résumé and role skills.
    return (targetIsCurrent || portraitSkills.length > 0) && (!portraitSkills.length ||
      story.tags.some(tag => portraitSkills.includes(generalCompetency(tag, language))))
  })
  const realCases = teachingMaterials ? candidates : orderedStories(candidates, storyPoints)
  // Older sessions could use either teaching résumé for one interview.
  const otherExampleSources = new Set(examples && currentResume ? data.sources
    .filter(row => row.id !== currentResume.id && catalogResume(row.text)).map(row => row.id) : [])
  for (const story of data.profile.experiences) {
    if (story.evidence && otherExampleSources.has(story.evidence.sourceId)) otherExampleSources.add(story.id)
  }
  const belongsHere = (card:PrepItem) => card.id === linked?.id || !card.versions.length
    || card.versions.some(version => !version.sampleReference || version.origin === 'edited')
    || !card.sourceIds.some(key => otherExampleSources.has(key))
  const relevantPrep = interview.prep.filter(belongsHere)
  const saved = relevantPrep.filter(item => item.section === active)
  const competencies = [...new Set(portraitSkills.length ? portraitSkills
    : realCases.flatMap(story => story.tags.map(tag => generalCompetency(tag, language))).filter(Boolean))]
  const capability = selectedRecipe.startsWith('skill:') ? generalCompetency(selectedRecipe.slice('skill:'.length), language) : ''
  const missingSkill = active === 'cases' && selectedRecipe.startsWith('skill:') && !competencies.includes(capability)
  useEffect(() => {
    if (missingSkill) setSubtype('cases', 'all')
  }, [missingSkill])
  const matches = realCases.filter(story => story.tags.some(tag => generalCompetency(tag, language) === capability))
  const caseChoices = capability ? matches : realCases
  const [behaviorId, setBehaviorId] = useState(fromStories ? '' : lastView.behaviorId ?? '')
  const caseMaterials = (study?.behavioral ?? []).map(answer => ({ answer,
    materials: materialsForAnswer(answer, caseChoices, language).filter(row => row.experienceId && row.script.trim() && caseChoices.some(story => story.id === row.experienceId)),
  })).filter(row => row.materials.length)
  const selectedBehavior = active === 'cases' ? caseMaterials.find(row => row.answer.id === behaviorId) : undefined
  const eligibleStories = selectedBehavior ? caseChoices.filter(story => selectedBehavior.materials.some(row => row.experienceId === story.id)) : caseChoices.filter(story => !behavioralOnly.has(story.id))
  const [caseIds, setCaseIds] = useState<string[]>(fromStories ? [] : lastView.caseIds ?? [])
  useEffect(() => {
    savePreparationView(examples, interview.id, { active, recipes: recipeBySection, cards: selectedIds, pending, practiceByView, behaviorId, caseIds })
  }, [examples, interview.id, active, recipeBySection, selectedIds, pending, practiceByView, behaviorId, caseIds])
  const selectedCases = eligibleStories.filter(item => caseIds.includes(item.id))
  const visible = (item: PrepItem) => belongsHere(item) && item.section === active && inSubtype(item, selectedRecipe, realCases)
  const pendingHere = pending.filter(card => visible(card.item))
  const deck = [...saved.filter(visible), ...pendingHere.map(card => card.item)]
  const page = Math.max(0, deck.findIndex(row => row.id === selectedIds[viewKey]))
  const item = deck[page]
  const draft = pending.find(card => card.item.id === item?.id)
  const version = draft && displayVersion(draft.item, language)
  const fields = version?.content ? contentValues(version.content) : []
  const canTranslate = aiAvailable && !examples && !version?.sampleReference
  const translated = useDraftLanguage(canTranslate ? version?.language : undefined, language, [...fields, ...(draft?.tasks.map(task => task.text) ?? [])].filter(Boolean))
  const translatedContent = canTranslate && version?.content && version.language !== language && !translated.pending && !translated.failed
    ? withContentValues(version.content, fields.map(translated.text)) : undefined
  const presented = translatedContent && version ? { ...item, versions: [...item.versions, { ...version, id: version.id + '-' + language,
    origin: 'translated' as const, language, sourceVersionId: version.id, text: translatedContent.script, content: translatedContent }] } : item
  const history = relatedHistory(data, interview, teachingMaterials ? sampleRole : undefined)
  const selectedHistory = history.filter(entry => historyIds.includes(entry.item.id))
  const activeSources = active === 'cases' ? (selectedCases.length ? selectedCases : eligibleStories) : []
  const casePoolForSelection = selectedCases.length ? selectedCases : eligibleStories.slice(0, teachingMaterials && template ? sampleSkills.length : 1)
  const profileScripts = activeSources.filter(story => !story.sample && !template && resume && story.evidence?.sourceId === resume.id)
    .flatMap(story => {
      const content = story.translations?.[language] ?? story
      if (selectedBehavior) return selectedBehavior.materials.filter(row => row.experienceId === story.id)
        .map(row => ({key:row.id, title:content.title, question:selectedBehavior.answer.question, script:row.script, followUps:[]}))
      return [{key:story.id, title:content.title, question:content.question?.trim() || story.question?.trim()
        || t(['在「' + content.title + '」这段经历中，你具体做了什么？', 'What did you work on in “' + content.title + '”?']),
        script:content.detail || story.detail, followUps:content.followUps ?? story.followUps ?? []}]
    })
  const hasSampleResume = Boolean(template)
  const roleOnly = active === 'jd' || active === 'questions' || active === 'scenarios'
  const sampleBehavior = !selectedBehavior || selectedBehavior.materials.every(row => {
    const story = realCases.find(source => source.id === row.experienceId)
    return Boolean(story && isSampleBehavioralMaterial(selectedBehavior.answer.id, selectedBehavior.answer.question, storyIndex(story), row.script, integrated))
  })
  const sampleMode = teachingMaterials && sampleBehavior && (!capability || sampleSkills.some(skill => generalCompetency(skill, language) === capability)) &&
    (!interview.round.trim() || ['1面','1 面','一面','第1面','第 1 面','Round 1'].includes(interview.round.trim())) &&
    (!interview.interviewerRole?.trim() || ['业务面','Business interview'].includes(interview.interviewerRole.trim())) &&
    selectedHistory.length === 0 && (roleOnly || hasSampleResume || activeSources.length > 0) &&
    activeSources.every(story => storyIndex(story) >= 0 && Boolean(template) && story.evidence?.sourceId === resume?.id)
  const canGenerate = aiAvailable || sampleMode
  const hasJD = Boolean(interview.jd?.trim())
  const canDraft = canGenerate && hasJD && (active !== 'cases' || casePoolForSelection.length > 0) && (active !== 'intro' || Boolean(resume?.text.trim()))
  const historyLinks = new Map(data.interviews.flatMap(entry => entry.review.map(item =>
    [item.id, reviewLink(entry.id, item.id)] as const)))
  const originals = new Map<string,string>([['jd', interview.jd], ...data.sources.map(row => [row.id, row.text] as const)])
  for (const story of [...data.profile.experiences, ...(draft?.story ? [draft.story] : [])]) {
    const original = story.evidence ? originals.get(story.evidence.sourceId) ?? story.evidence.quote : story.detail
    originals.set(story.id, original)
  }
  const updateInterview = (update: (current: Interview) => Interview) => save(current => ({
    ...current, interviews: current.interviews.map(item => item.id === interview.id ? update(item) : item),
  }))

  async function openProfile(event: MouseEvent<HTMLAnchorElement>) {
    if (data.profile.targetInterviewId === interview.id) return
    event.preventDefault()
    const href = event.currentTarget.href
    if (await save(current => sampleRole === interview.id ? selectSampleRole(current, interview.id)
      : { ...current, profile: { ...current.profile, targetInterviewId: interview.id } })) window.location.assign(href)
  }

  async function savePractice(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    if (!practice || !practice.question.trim() || saving.current) return
    saving.current = true
    let addedId = ''
    try {
      if (await save(current => {
        const hasSource = current.interviews.some(entry => entry.review.some(row => row.id === practice.sourceId && row.confirmed))
        const subtype = active === practice.section && selectedRecipe !== 'all' ? selectedRecipe : undefined
        return { ...current, interviews: current.interviews.map(entry => {
          if (entry.id !== interview.id) return entry
          const updated = addPracticeQuestion(entry, { ...practice, recipeId: subtype, sourceId: hasSource ? practice.sourceId : undefined,
            answer: practice.section === 'questions' ? '' : practice.answer })
          addedId = updated.prep.at(-1)!.id
          return updated
        }) }
      })) {
        setPractice(undefined)
        const targetRecipe = practice.section === active ? selectedRecipe : defaultRecipe(practice.section)
        setSubtype(practice.section, targetRecipe)
        changeSection(practice.section)
        setSelectedIds(current => ({ ...current, [keyFor(practice.section, targetRecipe)]: addedId }))
      }
    } finally { saving.current = false }
  }

  async function generate(section: Section, expand = false, connected = false) {
    if (request.current || !canDraft || (connected && !aiAvailable)) return
    const local = sampleMode && !connected
    const reportLanguage = language
    const controller = new AbortController()
    request.current = controller
    function setError(message: string) {
      setErrors(current => ({ ...current, [viewKey]: message }))
    }
    setError('')
    setGenerating({ section, recipe: selectedRecipe })
    try {
      const currentItems = [...saved, ...pending.map(card => card.item).filter(row => belongsHere(row) && row.section === section)]
      const options = recipes[section]
      const previous = currentItems.flatMap(item => [item.question, displayVersion(item, language)?.content?.question ?? '']).filter(Boolean)
      const replacing = !expand && (section === 'intro' || section === 'motivation') && !draft ? item : undefined
      const currentVersion = replacing && displayVersion(replacing, language)
      const fromAnotherExample = replacing?.sourceIds.some(sourceId => otherExampleSources.has(sourceId))
      const selectedQuestion = replacing?.section === 'motivation' && !fromAnotherExample
        ? currentVersion?.content?.question || replacing.question : undefined
      const preferred = options.find(row => row.id === selectedRecipe) ?? options[currentItems.length % options.length]
      const preset = local && expand && selectedRecipe === 'all' && section !== 'cases'
        ? [preferred, ...options].find(option => knownSamplePrepQuestions(section, option.id, language, integrated).some(title => !previous.includes(title))) ?? preferred : preferred
      const plan = section === 'cases' ? casePoolForSelection.map(story => ({ recipe: options[0], story }))
        : [{ recipe: preset, story: undefined }]
      const sampleTitles = local ? new Set(knownSamplePrepQuestions(section, undefined, undefined, integrated)) : undefined
      const used = new Set((expand ? previous : []).map(questionKey))
      const generated: string[] = []
      for (const [index, { recipe, story }] of plan.entries()) {
        const skill = section === 'cases' && story ? capability || story.tags.map(tag => generalCompetency(tag, language)).find(Boolean) || '' : ''
        setProgress(t(section === 'questions' ? '正在写反问 / Writing questions to ask' : '正在写逐字稿 / Writing your script') + ' · ' + (index + 1) + ' / ' + plan.length)
        const sources = story ? [story] : []
        const manuscripts = !local && story && selectedBehavior ? selectedBehavior.materials.filter(row => row.experienceId === story.id)
          .map(row => ({ question: selectedBehavior.answer.question, script: row.script, experienceId: story.id })) : undefined
        const introCompetencies = section === 'intro' && !local && resume ? study?.competencies
          .filter(row => row.quote && row.resumeQuote && interview.jd.includes(row.quote) && resume.text.includes(row.resumeQuote))
          .slice(0, 8).map(row => ({ name: row.name, jdQuote: row.quote, resumeQuote: row.resumeQuote })) : undefined
        const priorCard = !local && expand && section === 'cases' && story
          ? currentItems.findLast(row => row.sourceIds.includes(story.id)) : undefined
        const priorVersion = priorCard && displayVersion(priorCard, language)
        const output = await aiRequest<{ items: GeneratedPreparation[] }>('prepare/' + section, reportLanguage, {
          format: 'spoken-v4', expand, selectedQuestion, selectedQuestionLanguage: selectedQuestion ? currentVersion?.language : undefined, behavioralId: selectedBehavior?.answer.id, behavioralExamples: manuscripts, recipe: recipe.id, capability: skill, caseId: story?.id,
          company: interview.company, role: interview.role, jd: interview.jd, round: interview.round,
          interviewerRole: interview.interviewerRole ?? '',
          experiences: sources.map(({ id, kind, title, detail, tags, evidence, tagEvidence, generatedLanguage }) =>
            ({ id, kind, title, detail, tags, tagEvidence: local ? undefined : tagEvidence, generatedLanguage, quote: evidence?.quote ?? '' })),
          resume: (section === 'intro' || section === 'motivation') && resume ? { id: resume.id, text: resume.text } : undefined,
          ...(introCompetencies?.length ? { introCompetencies } : {}),
          ...(!examples && !template && !local && !expand && !selectedQuestion && !selectedBehavior && story && resume &&
            {linkedProfileCase: linkedProfileCase(story, resume, reportLanguage)}),
          ...(story && priorCard && priorVersion?.text && { previousCaseAnswer: {experienceId: story.id,
            question: priorVersion.content?.question ?? priorCard.question, answer: priorVersion.text} }),
          existingQuestions: [...new Set([...(expand ? previous : []), ...generated])].filter(title => !sampleTitles || sampleTitles.has(title)),
          jdAnalysis: local || section !== 'cases' ? undefined : interview.prep.filter(item => item.section === 'jd')
            .map(item => displayVersion(item, language)).filter(version => teachingMaterials || !version?.sampleReference)
            .map(version => version?.content?.focus).filter(Boolean),
          history: selectedHistory.map(({ item, actions }) => ({
            id: item.id, question: item.question, ...(section === 'cases' && {answer: item.answer, tags: item.tags ?? [],
              optimized: preferredReviewVersion(item)?.text ?? '', actions: actions.map(action => action.text)}),
          })),
        }, !!previous.length, controller.signal, local).catch(failure => {
          if (local && failure instanceof Error && failure.message === 'sample_exhausted') return undefined
          throw failure
        })
        if (controller.signal.aborted) return
        if (!output) continue
        const cards = output.items.filter(content => {
          const key = questionKey(content.question)
          if (used.has(key)) return false
          used.add(key)
          return true
        }).map(content => {
          const resolved = (id: string) => externalSources.get(id) ?? id
          const card = { ...content, sourceIds: [...new Set(content.sourceIds.map(resolved))],
            evidence: content.evidence.map(row => ({ ...row, sourceId: resolved(row.sourceId) })) }
          const created = newDraft(card, section, section === 'cases' && skill ? 'skill:' + generalCompetency(skill) : recipe.id, reportLanguage, undefined, local)
          return { ...created, replacesId: replacing?.id }
        })
        if (!cards.length) { setError('本次返回的题目已在题库或草稿中，可以再次拓展。 / This question is already saved or in your drafts. Try expanding again.'); continue }
        if (cards.length && !generated.length) setPage(cards[0].item.id)
        generated.push(...cards.map(card => card.item.question))
        setPending(current => [...current, ...cards])
      }
      if (!generated.length && local) throw new Error('sample_exhausted')
    } catch (failure) {
      if (!controller.signal.aborted) setError(failure instanceof Error && failure.message === 'sample_exhausted' ? '此方向的预置示例已全部展示。 / You have seen every example for this prompt.' : aiError(failure))
    } finally {
      request.current = null
      setGenerating(undefined)
      setProgress('')
    }
  }

  async function accept(card: DraftCard) {
    if (saving.current) return
    saving.current = true
    let savedId = card.item.id
    try {
      if (await save(current => {
        const target = current.interviews.find(row => row.id === interview.id)
        if (target) savedId = matchingCard(target, card.item, card.replacesId)?.id ?? savedId
        return addDraftToBank(current, interview.id, card)
      })) {
        setPending(current => current.filter(entry => entry.item.id !== card.item.id))
        setPage(savedId)
      }
    } finally { saving.current = false }
  }
  return <>
    {!!history.length && <section className="card form">
      <h2>{t('上次问过的相关题 / Related questions from past interviews')}</h2>
      {history.map(({ interviewId, item, actions }) => {
        const source = preferredReviewVersion(item)
        const answer = localizedReviewVersion(item, source, language) ?? source
        const included = interview.prep.some(question => question.sourceIds.includes(item.id))
        return <article key={item.id} className="experience">
          <h3>{item.questionTranslations?.[language] ?? item.question}</h3>
          <a href={routeHref(reviewLink(interviewId, item.id))}>{t('查看复盘原始记录 / View original review')}</a>
          {(answer?.text || item.answer) && <details><summary>{t('上次的回答 / Previous answer')}</summary>
            <p className="preserve">{answer?.text || item.answer}</p></details>}
          {actions.map(task => <p key={task.id}>{task.translations?.[language] ?? task.text}</p>)}
          <div className="actions"><button type="button" disabled={included || Boolean(practice)} onClick={() => {
            setPractice({ section: active === 'jd' ? 'cases' : active, language: answer?.language ?? language,
              question: item.question, answer: answer?.text || item.answer, sourceId: item.id })
          }}>{included ? t('已加入本场准备 / In this preparation') : t('带入本场准备 / Use in this interview')}</button></div>
          {aiAvailable && <label className="task-toggle"><input type="checkbox" checked={historyIds.includes(item.id)} onChange={event => {
            const checked = event.target.checked
            setHistoryIds(current => checked ? [...current, item.id] : current.filter(entry => entry !== item.id))
          }} />{t(active === 'cases' ? 'AI 生成时发送这道题、回答及练习任务 / Include this question, answers and actions when generating with AI' : '生成时参考这道题 / Include this question when generating')}</label>}
        </article>
      })}
    </section>}
    <section id={active === 'cases' ? projectCasesAnchor : undefined} className="card practice-composition" aria-label={t('准备区 / Preparation sections')}>
      <PreparationChart items={relevantPrep} active={active} select={section => { setEditing(false); changeSection(section) }} />
      <div className="practice-section-body form" id="practice-section-content">
        <h2>{t(sectionLabels[active])}</h2>
        {active === 'cases' && competencies.length > 0 && <label>{t('练习能力 / Skill to practise')}
          <select value={selectedRecipe} disabled={editing} onChange={event => setSubtype(active, event.target.value)}>
            <option value="all">{t('全部能力 / All skills')}</option>
            {competencies.map(skill => <option key={skill} value={'skill:' + generalCompetency(skill)}>{skill}</option>)}
          </select>
        </label>}
        {sampleMode && <p className="meta">{t('示例参考 · 无需 API Key / Example · No API key needed')}</p>}
        {examples && !sampleMode && aiAvailable && <p className="meta">{t('点击生成后，已连接的模型会使用当前选中的材料。 / Generating will send the selected materials to your connected model.')}</p>}
        {active === 'intro' && !resume && <a className="next-step-action" href={routeHref('/profile#resume')} onClick={openProfile}>
          <FileUp size={17} aria-hidden="true"/>{t('前往个人档案导入简历 / Import your résumé in Profile')}
        </a>}
        {active === 'cases' && <>
          {!eligibleStories.length && (resume
            ? <a className="next-step-action" href={routeHref('/profile#experiences')} onClick={openProfile}>
                <Layers3 size={17} aria-hidden="true"/>{t(capability ? '去个人档案补充匹配这项能力的经历 / Add a story for this skill in Profile' : '为这个岗位生成经历逐字稿 / Draft stories for this role')}
              </a>
            : <a className="next-step-action" href={routeHref('/profile#resume')} onClick={openProfile}>
                <FileUp size={17} aria-hidden="true"/>{t('前往个人档案导入简历 / Import your résumé in Profile')}
              </a>)}
          {caseMaterials.length > 0 && <label>{t('本次出题素材 / Material for the next question')}<select value={selectedBehavior?.answer.id ?? ''}
            disabled={editing || Boolean(generating)} onChange={event => { setBehaviorId(event.target.value); setCaseIds([]) }}>
            <option value="">{t('岗位匹配经历 / Role-matched stories')}</option>
            <optgroup label={t('宝洁八大问 / P&G behavioral questions')}>{caseMaterials.map(({answer}) =>
              <option key={answer.id} value={answer.id}>{answer.sample ? behavioralQuestions([], language).find(row => row.id === answer.id)?.question ?? answer.question : answer.question}</option>)}</optgroup>
          </select></label>}
          {eligibleStories.length === 1 && <p className="prep-story-source"><span>{t('本次案例 / Selected story')}</span>
            <a href={routeHref(externalSources.has(eligibleStories[0].id) ? '/profile#behavioral-questions' : '/profile#experience-' + eligibleStories[0].id)}>{eligibleStories[0].translations?.[language]?.title ?? eligibleStories[0].title}</a></p>}
          {eligibleStories.length > 1 && <fieldset className="prep-story-picker">
            <legend>{t('选择经历 / Choose stories')}</legend>
            <p className="meta">{t(teachingMaterials && template ? '留空时使用示例经历。 / Leave blank to use the example stories.' : selectedCases.length ? [`将为勾选的 ${selectedCases.length} 段经历出题。`, `Questions will use the ${selectedCases.length} selected stories.`] : '可在下方浏览全部逐字稿。直接生成时只深挖第一段，也可以勾选指定经历。 / Browse all scripts below. Generate for the first story, or select the ones you want.')}</p>
            <div>{eligibleStories.map(story => {
              const checked = selectedCases.some(current => current.id === story.id)
              return <label key={story.id}><input type="checkbox" checked={checked} disabled={running}
                onChange={() => setCaseIds(ids => checked ? ids.filter(id => id !== story.id) : [...ids, story.id])}/>
                {story.translations?.[language]?.title ?? story.title}</label>
            })}</div>
          </fieldset>}
        </>}
        {!hasJD && <a className="next-step-action" href={routeHref('/profile#edit-target-role')} onClick={openProfile}>{t('补充职位描述后按岗位出题 / Add a job description for role-specific questions')}</a>}
        <div className="actions deck-actions">
          {draft ? <button type="button" className="primary" disabled={editing} onClick={() => void accept(draft)}>
              {t('加入准备题库 / Add to question bank')}</button>
            : pendingHere.length > 0 ? <button type="button" className="primary" disabled={editing}
              onClick={() => setPage(pendingHere[0].item.id)}>{t('查看待加入题目 / View pending question')}</button>
            : canDraft && <button type="button" className="primary" disabled={Boolean(generating) || editing}
              onClick={() => generate(active)}>{t(active === 'questions' ? '生成反问 / Generate questions to ask'
                : deck.length ? '重新生成逐字稿 / Regenerate scripts' : '生成回答逐字稿 / Generate answer scripts')}</button>}
          <button type="button" aria-expanded={Boolean(practice)} disabled={Boolean(practice) || editing} onClick={() =>
            setPractice({ section: active, language, question: '', answer: '' })}>{t('写一道准备题 / Write a practice question')}</button>
          {draft && <button type="button" disabled={editing} onClick={() => {
            setPending(current => current.filter(entry => entry.item.id !== draft.item.id))
            setPage((deck[page + 1] ?? deck[page - 1])?.id ?? '')
          }}>{t('放弃此稿 / Discard draft')}</button>}
          <button type="button" disabled={!canDraft || Boolean(generating) || editing} onClick={() => void generate(active, true)}>{t('拓展题库 / Expand questions')}</button>
          {sampleMode && aiAvailable && errors[viewKey]?.startsWith('此方向的预置示例') && <button type="button" disabled={Boolean(generating) || editing}
            onClick={() => void generate(active, true, true)}>{t('用已连接模型拓展 / Expand with connected model')}</button>}
        </div>
        {generating && !running && <button type="button" onClick={() => { setSubtype(generating.section, generating.recipe); changeSection(generating.section) }}>
          {t('查看生成进度 / View generation progress')} · {t(sectionLabels[generating.section])}
        </button>}
      {practice && <form className="editor form" onSubmit={savePractice}>
        <label>{t('分类 / Section')}<select value={practice.section} onChange={event =>
          setPractice({ ...practice, section: event.target.value as Section })}>
          {sections.map(section => <option key={section} value={section}>{t(sectionLabels[section])}</option>)}</select></label>
        <label>{t('准备题目 / Practice question')}<textarea autoFocus rows={2} maxLength={3000} required value={practice.question}
          onChange={event => setPractice({ ...practice, question: event.target.value })} /></label>
        {practice.section !== 'questions' && <label>{t('我的回答（可稍后补写） / My answer (optional)')}<textarea rows={4} maxLength={3000} value={practice.answer}
          onChange={event => setPractice({ ...practice, answer: event.target.value })} /></label>}
        <div className="actions"><button className="primary" disabled={!practice.question.trim()}>{t('保存准备题 / Save practice question')}</button>
          <button type="button" onClick={() => setPractice(undefined)}>{t('取消 / Cancel')}</button></div>
      </form>}
      {running && <div className="actions">
        <p role="status">{progress || t('正在生成准备内容 / Generating preparation')}</p>
        <button onClick={() => request.current?.abort()}>{t('取消生成 / Cancel generation')}</button>
      </div>}
        {errors[viewKey] && <p className="notice error" role="alert">{t(errors[viewKey])}</p>}
        {profileScripts.length > 0 && <section className="question-reader" aria-label={t('个人档案逐字稿 / Scripts from your profile')}>
          <h3>{t('个人档案逐字稿 / Scripts from your profile')}</h3>
          {profileScripts.map((script,index) => <details className="experience" key={script.key} open={index === 0 && (!item || !canGenerate || Boolean(errors[viewKey]) || fromStories)}>
            <summary>{script.question}</summary>
            <p className="meta">{script.title}</p>
            <p className="preserve">{script.script}</p>
            <details className="answer-followups">
              <summary>{t(script.followUps.length ? '追问与参考回答 / Follow-ups and reference answers' : '追问练习 / Follow-up practice')}</summary>
              {script.followUps.length ? script.followUps.map((follow,i) => <div key={i}><strong>{follow.question}</strong><p className="preserve">{follow.answer}</p></div>)
                : <p>{t(['如果用一项交付说明你在「' + script.title + '」里的贡献，你会选哪一项？',
                    'Which deliverable would you use to show your own contribution to “' + script.title + '”?'])}</p>}
            </details>
          </details>)}
        </section>}
        {!canGenerate && <a className="button" href={routeHref('/settings')}>{t('配置 AI 辅助起草 / Set up AI drafting')}</a>}
        {item && <div className="question-reader">
          <div className="question-reader-header">
            <span className={'question-state' + (draft ? ' pending' : '')}>{draft ? t('待加入题库 / Draft') : t('已在题库 / In your bank')}</span>
            {deck.length > 1 && <nav aria-label={t('准备题翻页 / Browse questions')} className="deck-pagination">
              <button type="button" aria-label={t('上一题 / Previous question')} disabled={!page || editing} onClick={() => setPage(deck[page - 1].id)}><ChevronLeft size={17}/></button>
              <span aria-live="polite">{page + 1} / {deck.length}</span>
              <button type="button" aria-label={t('下一题 / Next question')} disabled={page === deck.length - 1 || editing} onClick={() => setPage(deck[page + 1].id)}><ChevronRight size={17}/></button>
            </nav>}
          </div>
          {draft && translated.pending && <p role="status">{t('正在翻译草稿… / Translating draft…')}</p>}
          {draft && translated.failed && <button onClick={translated.retry}>{t('翻译草稿 / Translate draft')}</button>}
          <AnswerCard key={item.id} item={presented} preview={Boolean(draft)} originals={originals} onEditingChange={setEditing} onOpenJobDescription={onOpenJobDescription}
            linkedTaskCount={interview.checklist.filter(task => task.prepItemId === item.id).length}
            historyLinks={historyLinks} resumeIds={data.sources.map(source => source.id)} language={language}
            questionTasks={item.section === 'questions' ? null : draft ? <div className="question-checklist">
              <strong>{t('准备清单 / Preparation checklist')}</strong>
              {draft.tasks.map(task => <label className="task-toggle" key={task.id}><input type="checkbox" checked={task.done} onChange={e => {
                const done = e.target.checked
                setPending(current => current.map(entry => entry.item.id !== item.id ? entry : { ...entry,
                  tasks: entry.tasks.map(row => row.id === task.id ? { ...row, done } : row) }))
              }}/>{task.translations?.[language] ?? translated.text(task.text)}</label>)}
            </div> : <QuestionTasks item={item} interview={interview} language={language} update={updateInterview}/>}
            remove={async () => {
              const success = await updateInterview(current => removePracticeQuestion(current, item.id))
              if (success) setPage((deck[page + 1] ?? deck[page - 1])?.id ?? '')
              return success
            }}
            update={draft ? async transform => {
              setPending(current => current.map(entry => entry.item.id !== item.id ? entry : { ...entry, item: transform(presented) }))
              return true
            } : transform => updateInterview(current => ({
              ...current, prep: current.prep.map(entry => entry.id === item.id ? transform(entry) : entry),
            }))}/>
        </div>}
      </div>
    </section>
    <PreparationChecklist key={interview.id} interview={interview} language={language} update={updateInterview}/>
  </>
}
