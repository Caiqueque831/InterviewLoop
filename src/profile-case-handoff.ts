import type { Experience, Language, SourceDocument } from './model'

// Carry the original question and probes across the profile → preparation boundary.
// Old unambiguous source quotes can be resolved even if they predate stored offsets.
export function linkedProfileCase(story: Experience, resume: Pick<SourceDocument,'id'|'text'>, language: Language) {
  const evidence = story.evidence
  if (story.sample || story.sourceDraft || story.edited || !story.roleStudyId || story.generatedLanguage !== language ||
      !story.question?.trim() || !story.followUps || story.followUps.length < 2 || !evidence?.quote ||
      evidence.sourceId !== resume.id || resume.id.startsWith('interviewloop-example-')) return
  const quote = evidence.quote
  let start = evidence.start
  if (start === undefined && evidence.end === undefined) {
    start = resume.text.indexOf(quote)
    if (start < 0 || start !== resume.text.lastIndexOf(quote)) return
  }
  if (start === undefined || !Number.isSafeInteger(start) || start < 0) return
  const end = evidence.end ?? start + quote.length
  if (end !== start + quote.length || resume.text.slice(start, end) !== quote) return
  return { experienceId:story.id, language, sourceId:resume.id, start, end,
    question:story.question, followUps:story.followUps.slice(0,4) }
}
