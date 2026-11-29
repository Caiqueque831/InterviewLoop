import type { ExtractedExperience } from './ai'
import { sampleAiResponse } from './demo-ai'
import { behavioralSourceStories as savedSourceStories } from './behavioral-materials'
import type { RoleStudy, RoleTarget, SourceDocument } from './model'
import { sampleRoleIdForSource } from './resume-catalog'
import { sampleRoleIdForTarget } from './sample-roles'

/** The role shortlist may be smaller than the set of résumé points supporting behavioral questions. */
export function bundledBehavioralPool(target: RoleTarget, source: SourceDocument) {
  const roleId = sampleRoleIdForSource(source)
  if (!roleId || roleId !== sampleRoleIdForTarget(target)) return []
  const { experiences } = sampleAiResponse('profile/extract', { text:source.text, format:'star' }) as { experiences:ExtractedExperience[] }
  return experiences
}

export function behavioralSourceStories(study: RoleStudy | undefined, documents: SourceDocument[], currentSourceId?: string) {
  const rows = savedSourceStories(study, documents, currentSourceId)
  const resume = documents.find(doc => doc.id === currentSourceId)
  if (!rows.length || !study?.sample || !resume) return rows
  const pool = bundledBehavioralPool(study, resume)
  return rows.map(row => {
    const example = pool.find(entry => entry.quote === row.evidence?.quote)
    return example ? {...row, ...example, sample:true as const} : row
  })
}
