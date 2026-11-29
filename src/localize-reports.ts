import { preferredReviewVersion, localizedReviewVersion } from './review-version'
import { useEffect, useState } from 'react'
import { aiError, aiRequest, contentValues, withContentValues } from './ai'
import { id, type AnswerVersion, type Language, type LocalData } from './model'
import { readSampleMode, useSampleMode } from './material-settings'
import { updateData } from './storage'
import { isReverseReviewQuestion } from './review-direction'
import { mockLanguage } from './mock-data'
import { sourceNeedsTranslation } from './profile-role'
import { experienceTextValues, translatedExperience } from './profile-stories'
import type { ReviewItem, RoleCompetency } from './model'

import { displayVersion, sourceVersion } from './preparation-version'
export { displayVersion, sourceVersion } from './preparation-version'

type TranslationJob = { values: string[]; apply: (current: LocalData, translated: string[]) => LocalData }

function translateReviewItem(item: ReviewItem, language: Language, fallback: Language | undefined,
  update: (current: LocalData, fn: (row: ReviewItem) => ReviewItem) => LocalData): TranslationJob | undefined {
  if (isReverseReviewQuestion(item)) return
  const origin = item.questionLanguage ?? fallback
  const question = origin && origin !== 'original' && origin !== language && !item.questionTranslations?.[language]
  const original = preferredReviewVersion(item)
  const answer = original && !localizedReviewVersion(item, original, language)
  const feedback = item.feedback
  const comments = feedback && feedback.language !== language && !item.localizedFeedback?.[language]
  const values = [...(question ? [item.question] : []), ...(answer ? [original.text] : []),
    ...(comments ? [...(feedback.intent ? [feedback.intent] : []), ...(feedback.strength ? [feedback.strength] : []), ...feedback.weaknesses, ...feedback.suggestions, ...feedback.missing] : [])]
  if (!values.length) return
  return { values, apply: (current, result) => {
    const translatedQuestion = question ? result.shift() : undefined
    const translatedAnswer = answer ? result.shift() : undefined
    const translatedFeedback = comments ? { ...(feedback.intent ? { intent: result.shift() } : {}),
      ...(feedback.strength ? { strength: result.shift() } : {}), weaknesses: result.splice(0, feedback.weaknesses.length),
      suggestions: result.splice(0, feedback.suggestions.length), missing: result } : undefined
    return update(current, row => {
      if (row.id !== item.id) return row
      const next = { ...row }
      if (translatedQuestion && row.question === item.question && row.questionLanguage !== 'original') {
        next.questionTranslations = { ...row.questionTranslations, [language]: translatedQuestion }
      }
      if (translatedAnswer !== undefined && original && row.versions.some(v => v.id === original.id && v.text === original.text)
        && !row.versions.some(v => v.language === language && v.sourceVersionId === original.id && v.origin === 'translated')) {
        next.versions = [...row.versions, { id: id(), language, text: translatedAnswer, origin: 'translated',
          sourceVersionId: original.id, updatedAt: new Date().toISOString() }]
      }
      if (translatedFeedback && JSON.stringify(feedback) === JSON.stringify(row.feedback)) {
        next.localizedFeedback = { ...row.localizedFeedback, [language]: translatedFeedback }
      }
      return next
    })
  } }
}

function translationJobs(data: LocalData, language: Language) {
  const jobs: TranslationJob[] = []
  const draft = data.mockDraft
  if (draft?.question && draft.language !== language && !draft.questionTranslations?.[language]) {
    jobs.push({ values: [draft.question], apply: (current, [text]) => {
      const live = current.mockDraft
      if (!live || live.id !== draft.id || live.question !== draft.question || live.answers.length !== draft.answers.length) return current
      return { ...current, mockDraft: { ...live, questionTranslations: { ...live.questionTranslations, [language]: text } } }
    } })
  }
  const last = draft?.answers.at(-1)
  if (draft && !draft.question && last) {
    const job = translateReviewItem(last, language, last.feedback?.language ?? draft.language, (current, change) => {
      if (current.mockDraft?.id !== draft.id) return current
      return { ...current, mockDraft: { ...current.mockDraft, answers: current.mockDraft.answers.map(change) } }
    })
    if (job) jobs.push(job)
  }
  for (const study of data.profile.studies ?? []) {
    if (study.language !== language) continue
    study.competencies.forEach((row, index) => {
      const pairs = [['quote', 'quoteTranslation'], ['resumeQuote', 'resumeQuoteTranslation'],
        ['resumeOrganization', 'resumeOrganizationTranslation']] as const
      const pending = pairs.filter(([original, translated]) =>
        row[original] && !row[translated] && sourceNeedsTranslation(row[original]!, language))
      if (!pending.length) return
      jobs.push({values: pending.map(([original]) => row[original]!), apply: (current, result) => ({
        ...current, profile: {...current.profile, studies: current.profile.studies?.map(saved => saved.id !== study.id ? saved : {
          ...saved, competencies: saved.competencies.map((entry, i) => {
            if (i !== index || entry.name !== row.name || entry.quote !== row.quote || entry.resumeQuote !== row.resumeQuote) return entry
            const updated: RoleCompetency = {...entry}
            pending.forEach(([original, translated], j) => {
              if (entry[original] === row[original] && !entry[translated]) updated[translated] = result[j]
            })
            return updated
          }),
        })},
      })})
    })
  }
  for (const item of data.profile.experiences) {
    // Local résumé drafts preserve the source language, even when automatic AI translation is enabled.
    if (item.sourceDraft || !item.generatedLanguage || item.generatedLanguage === language) continue
    const values = experienceTextValues(item)
    const previous = item.translations?.[language]
    if (previous && experienceTextValues(previous).length === values.length) continue
    jobs.push({ values, apply: (current, translated) => ({
      ...current, profile: { ...current.profile, experiences: current.profile.experiences.map(entry =>
        entry.id === item.id && JSON.stringify(experienceTextValues(entry)) === JSON.stringify(values)
          ? { ...entry, translations: { ...entry.translations, [language]: translatedExperience(item, translated) } }
          : entry) },
    }) })
  }

  for (const interview of data.interviews) {
    const sim = interview.simulation
    if (sim?.summary && (sim.summaryLanguage ?? mockLanguage(interview)) !== language && !sim.summaryTranslations?.[language]) {
      const original = sim.summary
      jobs.push({ values: [original.overview, original.strength, original.practice],
        apply: (current, [overview, strength, practice]) => ({ ...current, interviews: current.interviews.map(entry =>
          entry.id === interview.id && entry.simulation && JSON.stringify(entry.simulation.summary) === JSON.stringify(original)
            ? { ...entry, simulation: { ...entry.simulation, summaryTranslations: { ...entry.simulation.summaryTranslations,
              [language]: { ...original, overview, strength, practice } } } } : entry) }) })
    }
    for (const item of interview.review) {
      const job = translateReviewItem(item, language, sim ? mockLanguage(interview) : undefined, (current, change) => ({
        ...current, interviews: current.interviews.map(entry => entry.id === interview.id ? { ...entry, review: entry.review.map(change) } : entry),
      }))
      if (job) jobs.push(job)
    }
    for (const item of interview.prep) {
      const version = displayVersion(item, language)
      if (!version?.content || version.language === language) continue
      const original = version.content
      jobs.push({
        values: contentValues(original),
        apply: (current, values) => {
          const content = withContentValues(original, values)
          const translated: AnswerVersion = {
            id: id(), origin: 'translated', sourceVersionId: version.id, sampleReference: version.sampleReference,
            language, content, text: content.script, updatedAt: new Date().toISOString(),
          }
          return {
            ...current,
            interviews: current.interviews.map(entry => entry.id === interview.id ? {
              ...entry,
              prep: entry.prep.map(prep => prep.id === item.id && sourceVersion(prep)?.id === version.id
                && displayVersion(prep, language)?.language !== language
                ? { ...prep, versions: [...prep.versions, translated] } : prep),
            } : entry),
          }
        },
      })
    }

    const tasks = interview.checklist.filter(task => task.generatedLanguage && task.generatedLanguage !== language && !task.translations?.[language])
    for (const task of tasks) jobs.push({
      values: [task.text],
      apply: (current, [text]) => ({
        ...current,
        interviews: current.interviews.map(entry => entry.id === interview.id ? {
          ...entry, checklist: entry.checklist.map(existing => existing.id === task.id && existing.text === task.text
            ? { ...existing, translations: { ...existing.translations, [language]: text } } : existing),
        } : entry),
      }),
    })
  }

  for (const task of data.actions.filter(entry => entry.generatedLanguage && entry.generatedLanguage !== language && !entry.translations?.[language])) {
    jobs.push({
      values: [task.text],
      apply: (current, [text]) => ({ ...current, actions: current.actions.map(entry =>
        entry.id === task.id && entry.text === task.text ? { ...entry, translations: { ...entry.translations, [language]: text } } : entry) }),
    })
  }

  return jobs
}

export function needsTranslation(data: LocalData, language: Language) {
  return translationJobs(data, language).length > 0
}

function* batches(values: string[]) {
  let batch: string[] = [], characters = 0
  for (const value of values) {
    if (batch.length && (batch.length >= 70 || characters + value.length > 5000)) {
      yield batch
      batch = []; characters = 0
    }
    batch.push(value); characters += value.length
  }
  if (batch.length) yield batch
}

// A draft can still be open when the header changes language. Keep its original until the user saves it.
export function useDraftLanguage(source: Language | undefined, target: Language, values: string[]) {
  const sampleMode = useSampleMode()
  const key = !sampleMode && source && source !== target && values.length ? JSON.stringify([target, ...values]) : ''
  const [result, setResult] = useState<{ key: string; texts?: Map<string, string>; error?: string }>()
  const [attempt, setAttempt] = useState(0)
  useEffect(() => {
    if (!key) return
    const request = new AbortController()
    const [lang, ...original] = JSON.parse(key) as [Language, ...string[]]
    async function run() {
      try {
        const texts = new Map<string, string>()
        for (const batch of batches([...new Set(original)])) {
          const output = await aiRequest<{ values: string[] }>('translate', lang, { values: batch }, false, request.signal)
          batch.forEach((value, i) => texts.set(value, output.values[i]))
        }
        if (!request.signal.aborted) setResult({ key, texts })
      } catch (e) { if (!request.signal.aborted) setResult({ key, error: aiError(e) }) }
    }
    void run()
    return () => request.abort()
  }, [key, attempt])
  const current = key && result?.key === key ? result : undefined
  return { text: (original: string) => current?.texts?.get(original) ?? original,
    pending: Boolean(key && !current), failed: current?.error !== undefined, error: current?.error,
    retry: () => { setResult(undefined); setAttempt(n => n + 1) } }
}

export async function localizeReports(data: LocalData, language: Language, cancelled: () => boolean,
  signal?: AbortSignal, onSaved?: (data: LocalData) => void, sampleMode = readSampleMode()) {
  const jobs = translationJobs(data, language)
  const values = jobs.flatMap(job => job.values)
  let jobIndex = 0
  const translated: string[] = []
  for (const batch of batches(values)) {
    if (cancelled()) return
    const output = await aiRequest<{ values: string[] }>('translate', language, { values: batch }, false, signal)
    if (cancelled()) return
    translated.push(...output.values)
    const complete: { job: typeof jobs[number]; values: string[] }[] = []
    while (jobIndex < jobs.length && translated.length >= jobs[jobIndex].values.length) {
      const job = jobs[jobIndex++]
      complete.push({ job, values: translated.splice(0, job.values.length) })
    }
    if (complete.length) {
      const saved = await updateData(current => complete.reduce(
        (next, entry) => entry.job.apply(next, entry.values), current), sampleMode)
      onSaved?.(saved)
    }
  }
}
