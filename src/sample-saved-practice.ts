import type { ExtractedExperience } from './ai'
import { sampleAiResponse } from './demo-ai'
import { integratedOptions } from './integrated-marketing'
import { priorMotivationCopies } from './legacy-samples/motivation-copies'
import { id, type Experience, type ExperienceContent, type Interview, type LocalData, type PrepItem } from './model'
import { sourceVersion } from './preparation-version'
import { resumeRevision, sameRole } from './profile-role'
import { sampleRoleIdForSource } from './resume-catalog'
import { samplePreparationOptions } from './sample-preparation'
import { samplePreparationOptionsEn } from './sample-preparation-en'
import { sampleRecordings, type SampleRecording } from './sample-recordings'
import { preparationView, savePreparationView } from './workspace-navigation'

// Signatures of the four bilingual marketing manuscripts carried forward in v34 browser workspaces.
const olderMarketingStories = ['2jl-lmjroq','2m4-1ueo51q','2k2-7r2l2b','2ng-1yncmb6']
function storySignature(story: Experience | ExtractedExperience) {
  const content = (value?: ExperienceContent) => value && [value.title,value.detail,value.question,value.tags,
    value.followUps?.map(probe => [probe.question,probe.answer]),value.missing]
  return resumeRevision(JSON.stringify([content(story),content(story.translations?.en),story.tagEvidence?.map(row => [row.tag,row.quote])]))
}

function refreshMotivation(item: PrepItem, recording: SampleRecording, data: LocalData): PrepItem {
  if (item.section !== 'motivation') return item
  const source = sourceVersion(item)
  if (source?.origin !== 'generated' || !source.sampleReference || !source.content
    || source.content.question !== item.question || source.content.script !== source.text) return item
  const lang = source.language
  const expected = priorMotivationCopies.find(pair => pair[lang].question === item.question && pair[lang].script === source.text)
  if (!expected) return item
  const options = recording === sampleRecordings[0] ? (lang === 'en' ? samplePreparationOptionsEn : samplePreparationOptions)('motivation','why',0)
    : integratedOptions('motivation','motivation',0,lang)
  const now = options.find(card => card.question === item.question)
  if (!now || expected[lang].focus !== source.content.focus || !item.evidence?.length) return item
  const sources = data.sources.filter(doc => sampleRoleIdForSource(doc) === recording.id)
  if (!item.evidence.every(row => {
    if (row.sourceId === 'jd') return recording.target.jd.includes(row.quote)
    const story = data.profile.experiences.find(entry => entry.id === row.sourceId)
    return sources.some(doc => (doc.id === row.sourceId || story?.sample && story.evidence?.sourceId === doc.id)
      && doc.text.includes(row.quote))
  })) return item
  // Leave the original version available for previously linked translations, practice logs and exports.
  const version = {...source,id:source.id + '-motivation-' + resumeRevision(now.script),sourceVersionId:source.id,
    text:now.script,content:{...source.content,focus:now.focus,script:now.script},updatedAt:new Date().toISOString()}
  if (item.versions.some(row => row.id === version.id)) version.id = id()
  return {...item,versions:[...item.versions,version]}
}

function factoryRecording(room: Interview) {
  return !room.simulation && sampleRecordings.find(copy => room.id === copy.id && sameRole(room,copy.target))
}

/** Upgrade the exact previously shipped four-project selection. Saved cards keep pointing to their original manuscripts. */
export function refreshSavedSamplePractice(data: LocalData): LocalData {
  const copies: Experience[] = []
  const studies = data.profile.studies?.map(study => {
    if (!study.sample || study.recommendationsRanked || study.storyIds.length !== 4) return study
    const source = data.sources.find(doc => doc.id === study.portraitSourceId)
    const recording = sampleRecordings.find(copy => copy.id === sampleRoleIdForSource(source) && sameRole(study,copy.target))
    if (!source || !recording) return study
    const {experiences:bank} = sampleAiResponse('profile/extract',{text:source.text,format:'star'}) as {experiences:ExtractedExperience[]}
    if (bank.length !== study.storyIds.length) return study
    const saved = study.storyIds.map(key => data.profile.experiences.find(row => row.id === key))
    // A different order, excerpt, translation or edited story is a learner choice.
    const verified = saved.every((row,i) => {
      const evidence = row?.evidence
      if (!row?.sample || row.roleStudyId !== study.id || row.edited || row.rewrittenFromId || row.sourceDraft
        || row.kind !== bank[i].kind || evidence?.sourceId !== source.id || evidence.quote !== bank[i].quote
        || evidence.start !== undefined && source.text.slice(evidence.start,evidence.end) !== evidence.quote) return false
      const signature = storySignature(row)
      return signature === storySignature(bank[i]) || recording === sampleRecordings[0] && signature === olderMarketingStories[i]
    })
    if (!verified) return study
    const storyIds = bank.slice(0,3).map((entry,i) => {
      const former = saved[i]!
      if (storySignature(former) === storySignature(entry)) return former.id
      const {quote,...current} = entry
      const existing = [...copies,...data.profile.experiences].find(row => row.sample && !row.edited && row.roleStudyId === study.id
        && row.evidence?.sourceId === source.id && row.evidence.quote === quote && storySignature(row) === storySignature(entry))
      if (existing) return existing.id
      const key = former.id + '-match-' + resumeRevision(current.detail)
      const next = {...former,...current,id:data.profile.experiences.some(row => row.id === key) ? id() : key}
      copies.push(next)
      return next.id
    })
    return {...study,recommendationsRanked:true,storyIds}
  })
  const studiesChanged = studies?.some((row,i) => row !== data.profile.studies?.[i])
  const interviews = data.interviews.map(room => {
    const recording = factoryRecording(room)
    if (!recording) return room
    const prep = room.prep.map(item => refreshMotivation(item,recording,data))
    return prep.some((row,i) => row !== room.prep[i]) ? {...room,prep} : room
  })
  if (!studiesChanged && interviews.every((room,i) => room === data.interviews[i])) return data
  return {...data,interviews,profile:studiesChanged ? {...data.profile,studies,
    experiences:copies.length ? [...data.profile.experiences,...copies] : data.profile.experiences} : data.profile}
}

export function refreshPendingSampleMotivation(data: LocalData) {
  for (const room of data.interviews) {
    const recording = factoryRecording(room)
    if (!recording) continue
    const view = preparationView(true,room.id)
    if (!view.pending?.length) continue
    const pending = view.pending.map(draft => {
      const item = refreshMotivation(draft.item,recording,data)
      return item === draft.item ? draft : {...draft,item}
    })
    if (pending.some((draft,i) => draft !== view.pending![i])) savePreparationView(true,room.id,{...view,pending})
  }
}
