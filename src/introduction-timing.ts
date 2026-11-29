import type { ChecklistTask, Interview, LocalData, PrepItem } from './model'

// Only rewrite the requested rehearsal duration. A figure inside the candidate's work history is evidence.
export function twoMinuteLabel(value: string) {
  const cn = /(?:六十\s*秒|九十\s*秒|60\s*秒|90\s*秒|一分半(?:钟)?|一\s*分钟|1\s*分钟)/gu
  const en = /\b(?:sixty|ninety|60|90)[- ]seconds?\b|\b(?:one|1|a)[- ]minute\b/giu
  return value.replace(cn, (duration, offset: number, original: string) => {
    const before = original.slice(0, offset)
    const after = original.slice(offset + duration.length)
    const next = after.replace(/^\s*(?:(?:左右|上下|以内|之内|内)\s*)?(?:的?时间(?:里|内|中)?)?\s*[，,]?\s*/u, '')
    const describesIntro = /^(?:的|来)?(?:(?:简单|简短|简要)地?)?(?:(?:完成|做|作|进行|准备|练习|讲完|说完)(?:一个|个|一段|一次|一下|这段)?(?:简单的?|简短的?)?)?(?:自我介绍|介绍(?:一下|下)?(?:你自己|您自己|自己)|介绍(?=[，。；！？、,.!?\s]|$)|从教育背景)/u.test(next)
    const followsIntro = /(?:介绍自己|自我介绍|介绍控制|逐字稿控制|开场控制)(?:[，,：: ]*(?:时长|控制|保持|限制|在|用时|约|大约|不超过|为|到))*$/u.test(before)
    if (describesIntro || followsIntro && /^(?:(?:以内|之内|内|左右))?(?=[，。；！？,.!?\s]|$)/u.test(after)) return '两分钟'
    return duration
  }).replace(en, (duration, offset: number, original: string) => {
    const before = original.slice(0, offset)
    const after = original.slice(offset + duration.length)
    if (/^\s+(?:self[- ]introduction|introduction|intro\b|pitch|answer|overview)/iu.test(after)) return 'two-minute'
    if (/^\s+(?:to\s+)?(?:introduce|present|rehearse)\b/iu.test(after) || /\b(?:introduce|introduction|pitch|introducing|rehearse|practice|practise)\b[^.!?]{0,70}(?:in|under|to|about|within)\s*$/iu.test(before)) return 'two minutes'
    return duration
  })
}

function updateItem(item: PrepItem) {
  if (item.section !== 'intro') return item
  const question = twoMinuteLabel(item.question)
  const versions = item.versions.map(version => {
    if (!version.content) return version
    const title = twoMinuteLabel(version.content.question)
    return title === version.content.question ? version : { ...version, content: { ...version.content, question: title } }
  })
  return question === item.question && versions.every((v, i) => v === item.versions[i]) ? item : { ...item, question, versions }
}

function updateTask(task: ChecklistTask) {
  const text = twoMinuteLabel(task.text)
  const translations = { ...task.translations }
  let changed = text !== task.text
  for (const lang of ['zh', 'en'] as const) {
    const saved = translations[lang]
    if (!saved) continue
    translations[lang] = twoMinuteLabel(saved)
    changed ||= saved !== translations[lang]
  }
  return changed ? { ...task, text, ...(task.translations && { translations }) } : task
}

export function normalizeIntroInterview(interview: Interview) {
  const introIds = new Set(interview.prep.filter(q => q.section === 'intro').map(q => q.id))
  if (!introIds.size) return interview
  const prep = interview.prep.map(updateItem)
  const checklist = interview.checklist.map(task => task.prepItemId && introIds.has(task.prepItemId) ? updateTask(task) : task)
  return prep.every((item, i) => item === interview.prep[i]) && checklist.every((item, i) => item === interview.checklist[i])
    ? interview : { ...interview, prep, checklist }
}

export function normalizeIntroductionTiming(data: LocalData): LocalData {
  const interviews = data.interviews.map(normalizeIntroInterview)
  return interviews.every((item, i) => item === data.interviews[i]) ? data : { ...data, interviews }
}
