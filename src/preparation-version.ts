import type { Language, PrepItem } from './model'

import { samplePrepCounterpart } from './demo-ai'

export function sourceVersion(item: PrepItem) {
  return item.versions.findLast(version => version.origin !== 'translated')
}

export function displayVersion(item: PrepItem, language: Language) {
  const source = sourceVersion(item)
  if (!source || source.language === language) return source
  const stored = item.versions.findLast(version => version.language === language && version.sourceVersionId === source.id)
  if (stored) return stored
  const preset = samplePrepCounterpart(item, source, language)
  if (!preset || !source.content) return source
  return {...source, language, text:preset.script, content:{...source.content, question:preset.question,
    focus:preset.focus, script:preset.script, outline:preset.outline ?? source.content.outline, followUps:preset.followUps ?? []}}
}
