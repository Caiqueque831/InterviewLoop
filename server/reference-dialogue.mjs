import { answerSkill } from './answer-skill.mjs'
import { isInterviewInvitation } from '../src/review-direction.ts'
import { array, object, short, text } from './ai-schema.mjs'
import { businessInterview, candidateReply, interviewResumeEvidence, isSingleManagerQuestion, preparedQuestions, questionKey, asksHiringTeam } from './interview-writing.mjs'

export function referenceDialogue(input) {
  const evidence = interviewResumeEvidence(input)
  if (!evidence.length || typeof input.role !== 'string' || !input.role.trim() || input.role.length > 200
    || typeof input.jd !== 'string' || !input.jd.trim() || input.jd.length > 8000) return
  const prepared = preparedQuestions(input)
  const used = new Set(prepared.map(questionKey))
  return {
    schema: object({ turns: array(object({ question:short, answer:text, resumeQuote:short }), 10, 8) }),
    modelInput: { role:input.role, jd:input.jd, company:typeof input.company === 'string' ? input.company.slice(0,200) : '', resumeEvidence:evidence,preparedQuestions:prepared.filter(q => q.length <= short.maxLength).slice(-8) },
    instructions: [
      'Simulate one continuous first-round business interview with 8–10 short exchanges between a hiring manager and the candidate whose experience appears in the input. Each question is one turn by that manager. Each answer is a plausible spoken reference response by that candidate.',
      answerSkill('mock'), businessInterview, candidateReply,
      'Use preparedQuestions, when supplied, to see which capabilities were rehearsed. Start from the résumé and job to ask for another detail in fresh words. A past question is a topic hint, never evidence that the applicant did something.',
      'Open with a brief role-fit introduction, then follow one experience through an actual deliverable, a choice the candidate made and its business implications. Ask at least two follow-ups that pick up a concrete phrase or decision in the preceding answer: if the candidate names a group, method or team outcome, let the manager probe how it was identified, applied or personally achieved, whichever is still unclear. Let the question target what is still unclear in that answer. Explore the candidate’s reasons for their choices and a real difficulty only where their experience supports it.',
      'Choose one routine, hypothetical decision the job owner would face. Ask how the candidate would start. If their answer leaves a useful detail open, ask about its reasoning or evidence in that same situation. Once it is clear, move on. Keep the facts stable and use only company details supplied in the input. Finish by inviting a candidate question, with a substantive question in the candidate’s reply.',
      'For at least two turns about past work, put a short exact substring from resumeEvidence into resumeQuote. Use an empty string when a turn explores a hypothetical, transferable reasoning or motivation without a factual résumé claim. Ground past results in the evidence. Write proposed work as a proposal. Give compact answers that address the question at hand in a natural speaking voice.',
    ].join(' '),
    check: ({turns}) => {
      const questions = new Set(turns.map(turn => questionKey(turn.question)))
      return questions.size === turns.length && turns.every(turn => isSingleManagerQuestion(turn.question) && !used.has(questionKey(turn.question)) && turn.answer.trim() && (!asksHiringTeam(turn.answer) || isInterviewInvitation(turn.question))
        && (!turn.resumeQuote || (turn.resumeQuote.trim() && evidence.some(line => line.includes(turn.resumeQuote)))))
        && turns.filter(turn => turn.resumeQuote.trim()).length >= 2
    },
    correction: 'Use one distinct spoken question per turn, different from the supplied preparation stems, and answer only that question. Split unrelated requests across turns. Use an ordinary job decision with stable facts and remove role-play instructions. Include exact short résumé quotes for at least two relevant turns, with no invented or translated evidence.',
  }
}
