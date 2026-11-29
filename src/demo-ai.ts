// Offline generation uses only the bundled corporate case selected for the exercise.
import { priorMotivationCopies } from './legacy-samples/motivation-copies'
import { demoStories, sampleResumeText, sampleStoryQuotes, sampleEnglishStories, previousSampleTranscript, sampleDocumentText, v2SampleTranscript, v3SampleTranscript, v5SampleTranscript, v6SampleTranscript } from './demo-data'
import { integratedDuties, sampleRoleIdForTarget } from './sample-roles'
import { integratedInterviewId, sampleInterviewId } from './profile-role'
import { integratedResumeText } from './resume-catalog'
import { integratedStories, integratedStoryIndex, integratedOptions, integratedCompetencies, integratedBehavioralAnswers, integratedBehaviorCase } from './integrated-marketing'
import { sampleBehavioralProbes } from './sample-behavioral-probes'
import { behavioralSteps, exampleBehavioralAnswers } from './example-behavioral-answers'
import { behavioralIds } from './behavioral-materials'
import { isReverseReviewQuestion } from './review-direction'
import { resumePoints } from './resume-points.mjs'
import { generalCompetency } from './competencies.mjs'
import { samplePreparationOptions, type SamplePreparation } from './sample-preparation'
import { samplePreparationOptionsEn } from './sample-preparation-en'
import { previousIntroIndex, previousSampleIntros } from './previous-sample-intros'
import { englishBehavioralCase } from './sample-behavioral-en'
import { v8Recordings } from './legacy-samples/recordings-v8'
import { sampleRecordings, sampleRecordingForTarget, type SampleRecording } from './sample-recordings'
import { transcriptPages, type TurnSlice } from './transcript'
import type { ExtractedExperience, GeneratedPreparation } from './ai'
import { recipes } from './coaching-recipes'
import { sections, type Language, type Section, type ReviewItem, type AnswerVersion, type PrepItem } from './model'

const record = (value: unknown): Record<string, unknown> =>
  value && typeof value === 'object' && !Array.isArray(value) ? value as Record<string, unknown> : {}
const text = (value: unknown) => typeof value === 'string' ? value.trim() : ''
const items = (value: unknown): unknown[] => Array.isArray(value) ? value : []
const equal = (left: string, right: string) => left.replace(/\s/gu, '') === right.replace(/\s/gu, '')
const matchesTexts = (value: unknown, allowed: string[]) =>
  value === undefined || (Array.isArray(value) && value.every(v => typeof v === 'string' && allowed.includes(v)))
const mismatch = (): never => { throw new Error('sample_mismatch') }
const allowedFields = (input: Record<string, unknown>, fields: string[]) => {
  if (Object.keys(input).some(field => !fields.includes(field))) mismatch()
}
const competencies = demoStories.map(story => ({ name: story.skill, quote: story.requirement }))
const skillNames = [...new Set(competencies.flatMap(row => [row.name, generalCompetency(row.name, 'zh')]))]
const stories: ExtractedExperience[] = demoStories.map((story, index) => {
  const quote = sampleStoryQuotes[index]
  return { kind: 'internship', title: story.title, detail: story.script,
    question: story.question, followUps: story.followUps, missing: [],
    translations: { en: { title:sampleEnglishStories[index].title, detail:sampleEnglishStories[index].detail,
      tags:[generalCompetency(story.skill, 'en')], question:sampleEnglishStories[index].question,
      followUps:sampleEnglishStories[index].followUps, missing:[] } },
    tags: [story.skill], tagEvidence: [{ tag: story.skill, quote: story.source }], quote }
})

export function sampleStoryIndex(value: unknown): number {
  const row = record(value)
  const quote = row.quote ?? record(row.evidence).quote
  return stories.findIndex((story, index) =>
    row.title === story.title && row.detail === story.detail && quote === sampleStoryQuotes[index]
    && Array.isArray(row.tags) && row.tags.length === 1 && row.tags[0] === story.tags[0]
    && (row.kind === undefined || row.kind === story.kind)
    && (row.tagEvidence === undefined || (Array.isArray(row.tagEvidence) && row.tagEvidence.every(value => {
      const evidence = record(value)
      return evidence.tag === story.tags[0] && typeof evidence.quote === 'string' && sampleStoryQuotes[index].includes(evidence.quote)
    }))))
}

const dimensions = ['relevance', 'structure', 'evidence', 'roleFit', 'clarity']
function assessment(rubric: SampleRecording['guides'][number], language: Language) {
  const note = rubric[language]
  return { scores: Object.fromEntries(dimensions.map((key, i) => [key, rubric.ratings[i]])),
    evidence: [rubric.evidence], tags: [rubric.skill], intent: note.intent,
    strength: note.strength, weaknesses: [note.gap], suggestions: [note.action], missing: [] }
}

type ReviewExchange = Pick<ReviewItem, 'question' | 'answer'>

function sameExchange(a: ReviewExchange, b: ReviewExchange) {
  return equal(a.question,b.question) && equal(a.answer,b.answer)
}

function reviewQuotes(recording: SampleRecording) {
  return recording.id === integratedInterviewId ? integratedStories.map(story => story.quote) : sampleStoryQuotes
}

export function sampleReviewExperiences(recording: SampleRecording, resume?: string) {
  return resume ? reviewQuotes(recording).filter(quote => resume.includes(quote)) : []
}

export function localizedSampleReview(item: ReviewItem, language: Language, version?: AnswerVersion) {
  const recording = sampleRecordings.find(source => source.turns.some(turn => sameExchange(turn, item)))
  const index = recording?.turns.findIndex(turn => sameExchange(turn, item)) ?? -1
  const rubric = recording?.guides[index]
  if (!rubric) return {}
  const feedback = item.feedback
  let translatedFeedback
  if (item.sampleAssessment && feedback && feedback.language !== language) {
    const original = assessment(rubric, feedback.language)
    if (feedback.intent === original.intent && feedback.strength === original.strength &&
      JSON.stringify(feedback.weaknesses) === JSON.stringify(original.weaknesses) &&
      JSON.stringify(feedback.suggestions) === JSON.stringify(original.suggestions) && !feedback.missing.length) {
      translatedFeedback = assessment(rubric, language)
    }
  }
  let translatedVersion
  if (version?.sampleReference && version.origin === 'generated' && version.language !== language) {
    const source = rubric[version.language]
    const kind = (['full','limited','clarified','compact'] as const).find(key => source[key] === version.text)
    const translated = kind && rubric[language][kind]
    if (translated) translatedVersion = {...version, language, text: translated}
  }
  return {feedback:translatedFeedback, version:translatedVersion}
}

function reviewOutput(route: string, input: Record<string, unknown>, language: Language) {
  const optimize = route === 'review/optimize'
  allowedFields(input, optimize ? ['question','answer','role','jd','experiences','feedback','evidence','direction','format','conversation','variation'] : ['question','answer','role','jd','format','direction'])
  const recording = sampleRecordingForTarget(input)
  if (!recording) return mismatch()
  const index = recording.turns.findIndex(row => sameExchange(row, {question:text(input.question), answer:text(input.answer)}))
  if (index < 0) return mismatch()
  if (recording.turns[index].recordOnly || isReverseReviewQuestion(recording.turns[index]) || input.direction === 'candidate') throw new Error('candidate_question')
  const rubric = recording.guides[index]
  if (!rubric) return mismatch()
  const quotes = reviewQuotes(recording)
  const score = assessment(rubric, language)
  if (!optimize) {
    if (input.format !== 'assessment-v3') return mismatch()
    return score
  }
  if (input.format !== undefined && input.format !== 'spoken-review-v2') return mismatch()
  if (input.conversation !== undefined && (!Array.isArray(input.conversation) || !input.conversation.every(value => {
    const turn = record(value)
    allowedFields(turn, ['question','answer','when','linked','direction'])
    return (turn.direction === undefined || turn.direction === 'interviewer') && ['before','after'].includes(text(turn.when)) && typeof turn.linked === 'boolean'
      && recording.turns.some(row => !row.recordOnly && sameExchange(row, {question:text(turn.question), answer:text(turn.answer)}))
  }))) return mismatch()
  if (!matchesTexts(input.experiences, quotes)
    || !matchesTexts(input.evidence, score.evidence)) return mismatch()
  const feedback = record(input.feedback)
  allowedFields(feedback, ['intent','strength','weaknesses','suggestions','missing'])
  if ((feedback.intent && feedback.intent !== score.intent) || (feedback.strength && feedback.strength !== score.strength)
    || !matchesTexts(feedback.weaknesses, score.weaknesses) || !matchesTexts(feedback.suggestions, score.suggestions)
    || !matchesTexts(feedback.missing, score.missing)) return mismatch()
  const sourceStory = rubric.sourceStory
  const hasStory = sourceStory !== undefined && items(input.experiences).some(quote => typeof quote === 'string' && quote === quotes[sourceStory])
  const references = rubric[language]
  const followUp = recording.guides[index + 1]?.followUp && recording.turns[index + 1]
  const hasClarification = followUp && items(input.conversation).some(value => {
    const turn = record(value)
    return turn.when === 'after' && turn.linked === true && sameExchange(followUp, {question:text(turn.question), answer:text(turn.answer)})
  })
  const variants = [...new Set([hasStory ? references.full : undefined, hasClarification ? references.clarified : undefined,
    references.limited ?? references.full, references.compact].filter((value): value is string => Boolean(value)))]
  const variation = input.variation ?? 0
  if (typeof variation !== 'number' || !Number.isSafeInteger(variation) || variation < 0) return mismatch()
  return { ...(input.format === 'spoken-review-v2' ? { basis: 'documented' } : {}),
    optimized: variants[variation % variants.length] }
}

function parseSample(input: Record<string, unknown>) {
  allowedFields(input, ['format','segments','before','after'])
  const archived = Object.values(v8Recordings)
  const editions = [...sampleRecordings.map(recording => recording.text.trim()), ...archived.map(row => row.text), previousSampleTranscript, v2SampleTranscript, v3SampleTranscript, v5SampleTranscript, v6SampleTranscript]
  const match = editions.flatMap(source => transcriptPages(source).pages.map(page => ({source, page})))
    .find(({page}) => page.before === input.before && page.after === input.after
      && JSON.stringify(page.segments) === JSON.stringify(input.segments))
  if (input.format !== 'segments-v2' || !match) return mismatch()
  const {source, page} = match
  const recording = sampleRecordings.find(row => row.text.trim() === source)
  const previous = archived.find(row => row.text === source)
  const segments = transcriptPages(source).segments
  const lastQuestion = segments.filter(segment => segment.readable.startsWith('面试官：')).length - 1
  const turns: TurnSlice[] = []
  let question = -1
  let currentKind: TurnSlice['kind'] | undefined
  for (const [absolute, segment] of segments.entries()) {
    const index = absolute - page.offset
    if (index >= page.segments.length) break
    const line = segment.readable
    const startsQuestion = line.startsWith('面试官：'), startsAnswer = line.startsWith('候选人：')
    if (startsQuestion) {
      question++
      const followUp = recording ? recording.guides[question]?.followUp
        : previous ? previous.followUps.includes(question)
        : question < lastQuestion && (source === v6SampleTranscript ? [2,5,7,8,9] : [2,5,6,8]).includes(question)
      currentKind = followUp ? 'followUp' : 'question'
    } else if (question >= 0 && startsAnswer) currentKind = 'answer'
    if (index < 0 || !currentKind) continue
    if (startsQuestion || startsAnswer || !turns.length) turns.push({ start:index, end:index, kind:currentKind })
    else turns[turns.length - 1].end = index
  }
  return { turns }
}

function behavioralCase(id: string, storyIndex: number, language: Language) {
  if (language === 'en') return englishBehavioralCase(id, storyIndex)
  const [entry] = exampleBehavioralAnswers(new Map([[storyIndex, 'selected']]), [id])
  if (entry) return {question: entry.question, script: entry.script}
}

export function translatedBehavioralCase(id: string, index: number, script: string, language: Language) {
  const opposite = language === 'en' ? 'zh' : 'en'
  return behavioralCase(id, index, opposite)?.script === script ? behavioralCase(id, index, language) : undefined
}

export function isSampleBehavioralMaterial(id: string, question: string, storyIndex: number, script: string, integrated = false) {
  return (['zh','en'] as const).some(language => {
    const entry = (integrated ? integratedBehaviorCase : behavioralCase)(id, storyIndex, language)
    return Boolean(entry && question === entry.question && script === entry.script)
  })
}

function prepOptions(section: string, recipe: string, index: number, language: Language) {
  return language === 'en' ? samplePreparationOptionsEn(section, recipe, index) : samplePreparationOptions(section, recipe, index)
}

export function caseBehaviorOptions(id: string, storyIndex: number, language: Language) {
  const manuscript = behavioralCase(id, storyIndex, language)
  if (!manuscript) return []
  const story = language === 'en' ? sampleEnglishStories[storyIndex] : demoStories[storyIndex]
  const [base, alternate] = prepOptions('cases', 'star', storyIndex, language)
  const followUps = sampleBehavioralProbes(storyIndex, behavioralSteps(id, storyIndex), language, base.followUps!, alternate.followUps!)
  const question = language === 'en' ? 'Using ' + story.title + ' as your example: ' + manuscript.question
    : '以「' + story.title + '」为例，' + manuscript.question
  const probe = followUps[0]
  const followUp = language === 'en' ? 'Thinking about ' + story.title + ': ' + probe.question
    : '针对「' + story.title + '」的这次选择，' + probe.question
  const practice = (prompt:string) => language === 'en' ? 'Rehearse with a concrete example: ' + prompt : '用一个具体例子回应这句追问：“' + prompt + '”'
  return [{ ...base, question, focus:manuscript.question, script: manuscript.script, followUps, task:practice(probe.question) },
    { ...base, question: followUp, focus: probe.question, script: probe.answer, followUps: followUps.slice(1), task:practice(followUps[1].question) }]
}

export function knownSamplePrepQuestions(section: Section, recipeId?: string, language?: Language, integrated = false): string[] {
  const languages = language ? [language] : ['zh','en'] as const
  return languages.flatMap(locale => {
    if (integrated) {
      return integratedStories.flatMap((_,index) => recipes[section].filter(r=>!recipeId || r.id===recipeId).flatMap(r =>
        [undefined,...(section==='cases'?behavioralIds:[])].flatMap(id=>integratedOptions(section,r.id,index,locale,id).map(card=>card.question))))
    }
    const known = recipes[section].filter(recipe => !recipeId || recipe.id === recipeId).flatMap(recipe => demoStories.flatMap((_, i) =>
      prepOptions(section, recipe.id, i, locale).map(card => card.question)))
    if (section === 'cases') for (const id of behavioralIds) {
      demoStories.forEach((_, index) => known.push(...caseBehaviorOptions(id, index, locale).map(card => card.question)))
    }
    return known
  })
}

const localizedPrep = new Map<string, ReturnType<typeof prepOptions>[number]>()
const prepSignature = (lang: Language, section: Section, q: string, script: string) => JSON.stringify([lang, section, q, script])

export function samplePrepCounterpart(item: Pick<PrepItem,'section'>, source: AnswerVersion, language: Language): SamplePreparation | undefined {
  if (!source.content || source.origin !== 'generated' || !source.sampleReference || source.language === language) return
  if (!localizedPrep.size) {
    for (const section of sections) {
      const add = (zh: ReturnType<typeof prepOptions>, en: ReturnType<typeof prepOptions>) => zh.forEach((card, i) => {
        if (!en[i]) return
        localizedPrep.set(prepSignature('zh',section,card.question,card.script),en[i])
        localizedPrep.set(prepSignature('en',section,en[i].question,en[i].script),card)
      })
      for (let i = 0; i < integratedStories.length; i++) {
        for (const recipe of recipes[section]) {
          for (const behavior of [undefined, ...(section==='cases' ? behavioralIds : [])]) {
            add(integratedOptions(section,recipe.id,i,'zh',behavior),integratedOptions(section,recipe.id,i,'en',behavior))
          }
        }
      }
      for (let i = 0; i < demoStories.length; i++) {
        for (const recipe of recipes[section]) add(prepOptions(section,recipe.id,i,'zh'),prepOptions(section,recipe.id,i,'en'))
        if (section === 'cases') for (const id of behavioralIds) add(caseBehaviorOptions(id,i,'zh'), caseBehaviorOptions(id,i,'en'))
      }
    }
  }
  if (item.section === 'motivation') {
    const former = priorMotivationCopies.find(pair => pair[source.language].question === source.content!.question
      && pair[source.language].script === source.text)
    if (former) return former[language]
  }
  return localizedPrep.get(prepSignature(source.language, item.section, source.content.question, source.text))
    ?? (item.section === 'intro' ? previousSampleIntros[language][previousIntroIndex(source)] : undefined)
}

function samplePreparation(section: string, input: Record<string, unknown>, language: Language) {
  allowedFields(input, ['format','company','role','jd','round','interviewerRole','recipe','capability','caseId','experiences','resume','selectedQuestion','selectedQuestionLanguage','existingQuestions','jdAnalysis','history','expand','behavioralExamples','behavioralId'])
  const resume = record(input.resume)
  const roleId = sampleRoleIdForTarget(input)
  const integrated = roleId === integratedInterviewId
  const caseIndices = integrated ? integratedStories : stories
  const capabilities = integrated ? integratedStories.map(s=>s.tags[0]) : skillNames
  if (!roleId || !['spoken-v2','spoken-v3','spoken-v4'].includes(text(input.format)) || !sections.includes(section as Section) || input.behavioralExamples != null
    || input.capability && !capabilities.some(name => generalCompetency(name) === generalCompetency(input.capability))
    || !matchesTexts(input.history, []) || !Array.isArray(input.experiences)
    || !['','1面','1 面','一面','第1面','第 1 面','Round 1'].includes(text(input.round)) || !['','业务面','Business interview'].includes(text(input.interviewerRole))) return mismatch()
  const sectionKey = section as Section
  if (!matchesTexts(input.existingQuestions, knownSamplePrepQuestions(sectionKey, undefined, undefined, integrated)) || !matchesTexts(input.jdAnalysis, [])) return mismatch()
  const ids = new Map<number, string>()
  const quotes = new Map<number, string>()
  for (const entry of input.experiences) {
    const i = (integrated ? integratedStoryIndex : sampleStoryIndex)(entry), id = text(record(entry).id)
    if (i < 0 || !id) return mismatch()
    ids.set(i, id)
    const experience = record(entry)
    quotes.set(i, text(experience.quote ?? record(experience.evidence).quote))
  }
  const hasCurrentResume = sampleDocumentText(text(resume.text)) === (integrated ? integratedResumeText : sampleResumeText)
  if (input.resume != null && (!text(resume.id) || !hasCurrentResume)) return mismatch()
  let storyIndex = section === 'intro' && (hasCurrentResume || [0, 1, 2, 3].every(index => ids.has(index))) ? 3 : 0
  if (section === 'cases') {
    const match = [...ids].find(([, id]) => id === input.caseId)
    if (!match || input.capability && generalCompetency(input.capability) !== generalCompetency(caseIndices[match[0]].tags[0])) return mismatch()
    storyIndex = match[0]
  }
  const requested = text(input.recipe)
  const recipe = recipes[sectionKey].find(option => option.id === requested)
    ?? (section === 'intro' && ['short', 'standard'].includes(requested) || section === 'motivation' && ['why', 'career', 'fit'].includes(requested)
      ? recipes[sectionKey][0] : undefined)
  if (!recipe) return mismatch()
  if (input.behavioralId && (section !== 'cases' || !behavioralIds.some(id => id === input.behavioralId))) return mismatch()
  const choices = (locale: Language) => integrated
    ? integratedOptions(section,recipe.id,storyIndex,locale,text(input.behavioralId) || undefined)
    : input.behavioralId ? caseBehaviorOptions(text(input.behavioralId), storyIndex, locale)
    : prepOptions(section, recipe.id, storyIndex, locale)
  const options = choices(language)
  const counterparts = choices(language === 'en' ? 'zh' : 'en')
  if (!options.length) return mismatch()
  const prior = items(input.existingQuestions)
  const requestedTitle = text(input.selectedQuestion)
  if (requestedTitle && (section !== 'motivation' || input.expand)) return mismatch()
  const card = requestedTitle
    ? options.find((row, i) => row.question === requestedTitle || counterparts[i]?.question === requestedTitle)
    : options.find((row, i) => !prior.includes(row.question) && !prior.includes(counterparts[i]?.question))
  if (!card && requestedTitle) return mismatch()
  if (!card) throw new Error('sample_exhausted')
  const script = card.script
  const evidence: GeneratedPreparation['evidence'] = []
  const dutyIndices = new Set(card.jdIndex === undefined ? [] : [card.jdIndex])
  if (section === 'intro') dutyIndices.add(integrated ? 2 : 1)
  for (const index of dutyIndices) {
    evidence.push({sourceId:'jd', quote:integrated ? integratedDuties[index][0] : demoStories[index].requirement})
  }
  const storyIndices = card.storyIndex === undefined ? [] : [card.storyIndex]
  if (section === 'intro') storyIndices.push(...(card.introSources ?? (integrated ? [0,1] : card.storyIndex === 3 ? [0, 1, 2, 3] : [0, 1])))
  for (const idx of new Set(storyIndices)) {
    const sourceId = ids.get(idx) ?? text(resume.id)
    const quote = quotes.get(idx) ?? (hasCurrentResume ? caseIndices[idx].quote : undefined)
    if (!sourceId || !quote) return mismatch()
    evidence.push({ sourceId, quote })
  }
  return { items: [{ question: card.question, focus: card.focus, script, followUps: card.followUps ?? [],
    checklist: card.task ? [{ text: card.task, priority: 'medium' }] : [], outline: card.outline ?? [], missing: [],
    sourceIds: [...new Set(evidence.map(row => row.sourceId))], evidence } satisfies GeneratedPreparation] }
}

/** Only called for an explicitly identified teaching workspace. Never initiates a request. */
export function sampleAiResponse(route: string, value: unknown, language: Language = 'zh'): unknown {
  const input = record(value)
  if (route.startsWith('prepare/')) return samplePreparation(route.slice(8), input, language)
  if (route === 'review/parse') return parseSample(input)
  if (route === 'review/score' || route === 'review/optimize') return reviewOutput(route, input, language)
  if (route === 'profile/portrait') {
    allowedFields(input, ['company','role','jd','resumeText'])
    const roleId = sampleRoleIdForTarget(input)
    if (roleId === integratedInterviewId) {
      const portrait = integratedCompetencies(language)
      if (input.resumeText === undefined) return {competencies:portrait.map(({ name, quote, quoteTranslation }) => ({ name, quote, quoteTranslation }))}
      if (sampleDocumentText(text(input.resumeText)) !== integratedResumeText) return mismatch()
      return {competencies:portrait}
    }
    const hasCurrentResume = sampleDocumentText(text(input.resumeText)) === sampleResumeText
    if (roleId !== sampleInterviewId || input.resumeText !== undefined && !hasCurrentResume) return mismatch()
    return { competencies: competencies.map((row, index) => ({
      name: generalCompetency(row.name, language) || row.name, quote: row.quote,
      ...(language === 'en' ? {quoteTranslation:sampleEnglishStories[index].responsibility} : {}),
      ...(hasCurrentResume ? { resumeQuote:demoStories[index].actionQuote,
        resumeOrganization: demoStories[index].title.split(' · ')[0],
        ...(language === 'en' ? {resumeQuoteTranslation:sampleEnglishStories[index].evidence,
          resumeOrganizationTranslation:sampleEnglishStories[index].company} : {}) } : {}),
    })) }
  }
  if (route === 'profile/extract') {
    allowedFields(input, ['company','role','jd','text','format','competencies','selectedPoints','pointStories','competencyEvidence'])
    const original = text(input.text)
    const passage = sampleDocumentText(original)
    const integrated = Boolean(passage && integratedResumeText.includes(passage))
    const storyBank = integrated ? integratedStories : stories
    const sourceText = integrated ? integratedResumeText : sampleResumeText
    if (input.format !== 'star' || !passage || !sourceText.includes(passage)
      || (input.role !== undefined || input.jd !== undefined || input.company !== undefined) && sampleRoleIdForTarget(input) !== (integrated ? integratedInterviewId : sampleInterviewId)
      || !matchesTexts(input.competencies, integrated ? integratedStories.map(s=>s.tags[0]) : skillNames)) return mismatch()
    const selected = input.selectedPoints
    const quotes = storyBank.map(story=>story.quote)
    const spans = quotes.map(quote => {
      const start = original.indexOf(quote)
      return {start, end:start + quote.length}
    })
    const points = resumePoints(original)
    if (input.competencyEvidence !== undefined && (!Array.isArray(input.competencyEvidence) ||
      input.competencyEvidence.some(entry => {
        const {skill, quote, organization, start, end} = record(entry)
        return !generalCompetency(skill) || typeof quote !== 'string' || !quote.trim()
          || !points.some(p => p.text.includes(quote) && (!organization || p.organization === organization)
            && (start === undefined && end === undefined || typeof start === 'number' && typeof end === 'number'
              && p.start <= start && end <= p.end && original.slice(start,end) === quote))
      }))) return mismatch()
    if (selected !== undefined && (!Array.isArray(selected) || selected.some(range => {
      const {start,end} = record(range)
      return ![...points, ...spans].some(span => span.start >= 0 && span.start === start && span.end === end)
    }))) return mismatch()
    const candidates = storyBank.filter((_, index) => spans[index].start >= 0 && (!Array.isArray(selected) ||
      selected.some(range => {
        const {start,end} = record(range)
        return typeof start === 'number' && typeof end === 'number' && start <= spans[index].start && spans[index].end <= end
      })))
    const roleMatch = Boolean(input.role || input.jd)
    return { experiences: roleMatch ? candidates.slice(0, 3) : candidates }
  }
  if (route === 'profile/behavioral') {
    allowedFields(input, ['role','jd','experiences','competencies','company','questionIds'])
    const roleId = sampleRoleIdForTarget(input)
    const integrated = roleId === integratedInterviewId
    const capabilities = integrated ? integratedStories.map(s=>s.tags[0]) : skillNames
    if (!roleId || !matchesTexts(input.competencies, capabilities) || !Array.isArray(input.experiences)) return mismatch()
    const ids = new Map<number, string>()
    for (const entry of input.experiences) {
      const index = (integrated ? integratedStoryIndex : sampleStoryIndex)(entry), id = text(record(entry).id)
      if (index < 0 || !id) return mismatch()
      ids.set(index, id)
    }
    if (!ids.size || !matchesTexts(input.questionIds, behavioralIds)) return mismatch()
    if (integrated) return {answers:integratedBehavioralAnswers(input.questionIds as string[]|undefined,ids,language)}
    const answers = exampleBehavioralAnswers(ids, input.questionIds as string[] | undefined)
    if (language === 'zh') return {answers}
    const indexById = new Map([...ids].map(([index, id]) => [id, index]))
    return {answers: answers.map(answer => {
      const primary = englishBehavioralCase(answer.id, indexById.get(answer.experienceId)!)!
      return {...answer, ...primary, alternatives: answer.alternatives.map(row => ({
        ...row, script: englishBehavioralCase(answer.id, indexById.get(row.experienceId)!)!.script,
      }))}
    })}
  }
  return mismatch()
}
