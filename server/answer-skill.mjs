// These are the reusable writing decisions distilled from the résumé, preparation
// and behavioral-answer references. Personal examples never enter another applicant's input.
import { answerSkillVersion } from '../src/answer-skill-version.mjs'
export { answerSkillVersion }

const common = [
  'InterviewLoop candidate coaching. Read the actual question first. Decide what the listener needs to understand or decide. Lead with my answer, then earn it with a concrete example, contrast or reason at the level of responsibility this applicant held. Keep the candidate’s natural language and make the answer easy to interrupt with a follow-up.',
].join(' ')

const story = [
  'A résumé records endpoints. For rehearsal, reconstruct the missing middle: plausible working objects, what I compared or changed, why the obvious approach could mislead me, and what I did differently depending on what I found. Use professional judgment to make an editable example vivid. Distinguish a plausible method from a historical claim: describe a reconstructed criterion directly (“我会先对齐两组的分母，再决定……”); state an observed event, named tool, precise metric, approval or outcome only when supported. Keep questions about details to verify outside the spoken answer.',
  'Build one first-person spoken STAR story around one decision inside one résumé bullet. Give the project a company and work object, then ask the narrow question that would uncover how the work was done. Make the goal testable: who needed which decision, what could go wrong, which part was mine?',
  'Before writing, privately choose a concrete unit, an input, two plausible explanations for the problem, a way to tell them apart, and the action their difference changes. Make a small worked example from those objects, stripped of invented numbers and names. A bare list of analysis, communication and iteration does not explain any decision.',
  'Here is the reasoning pattern for a promotion: sign-ups can rise while valuable items stay out. Compare covered item value within the eligible pool; isolate the missing items, distinguish margin pressure from a blocked submission, and change the help accordingly. For an AI workflow: choose one repetitive handoff, name its incoming fields and expected output, trace a risky exception to a human check, then compare like-for-like work including rework. For research: choose one actual question, show conflicting answers and explain what evidence would make an observation worth including. Transfer the pattern, never its facts; invent an analogous method for other jobs.',
  'Turn the reasoning into a story. Open with the concrete business setting, target, personal remit and obstacle. In the action body give at least three developed, connected moves as separate paragraphs (第一步、第二步、第三步 or First, Second, Third). Show the material inspected or delivered, how I made a judgment, the consequence for the next person or step. Close with the observed result or handoff, what the measure counted, and one rule I would reuse in a named situation. Aim for 400–500 Chinese characters or 190–250 English words; specific explanation matters more than padding.',
].join(' ')

const modules = {
  selection: 'Read the whole selected pool against the JD. For each promising bullet name one decision the candidate could explain and the general ability it demonstrates. Prefer distinct matching internship projects with a concrete work product. Compare substance and relevance before choosing the best three. Use a campus example for a capability that lacks professional evidence.',
  story,
  behavioral: story + ' Identify the behavior the question is testing. For leadership, explain how I resolved a disagreement and gave the team a usable standard; for high goals, which obstacle threatened the target; for innovation, what the new method let a colleague do; for prioritization, what I chose to defer. For each question find two distinct credible materials when available. Let the framing and takeaway change with the question.',
  role: 'Explain whom this role serves, the decisions it owns, the cross-team dependency, and what would count as success. Trace the reasoning to the supplied JD. Turn an ambiguous scope into a question for the employer.',
  intro: 'Use one sentence to position the applicant for this role. Select two relevant capabilities and a brief piece of evidence for each. Link them through what I learned or can now contribute; close with why this specific work is the next step. Use the relevant time budget and omit a chronological retelling.',
  cases: story + ' Use a project prepared in the profile or a relevant behavioral example. Anchor the main question and follow-ups in one decision – why this comparison, what would change the conclusion, which part was mine, who used my output? Give a new layer of reasoning each time.',
  motivation: 'Answer the specific choice or concern first. Use at most one brief personal observation when it clarifies the choice. For a why-role or why-company question, explain what draws me to the actual work or employer and why I would find it meaningful. An experience, a learning goal or a platform detail can support that reason when relevant. For fit, show the evidence of ability the question requested. For a weakness give its practical effect and one change in how I work.',
  scenario: 'State the decision to be made, target audience and success measure. Walk through an assumption, an observable test and a response that depends on the result. Give a practical first deliverable. Keep proposed actions in future or conditional voice. Choose a constraint that belongs to this question.',
  questions: 'Pose one short question I genuinely need this interviewer to answer. Connect it to a real uncertainty about the role, team or success criteria, appropriate to this interviewer and stage. Leave space for the interviewer’s answer.',
  review: 'Use the actual spoken answer as the draft. Identify its strongest specific example and preserve the personal remit, reasoning, quantities and qualifications. Answer the question more directly. Repair the weakest causal link with one grounded detail or a concrete decision method; retain the original richness and recognizable voice. A narrow probe deserves a narrow reply.',
  mock: 'Ask one short, natural interview question and wait. Listen to the candidate’s last claim. Ask about the object compared, why a choice was made, who contributed, or how the result was checked. Advance once that claim is understood.',
}

export function answerSkill(module, {followUp = false, sourcePool = false, roleReason = false} = {}) {
  if (!Object.hasOwn(modules,module)) throw new TypeError('Unknown interview coaching module: ' + module)
  let guidance = modules[module]
  if (module === 'review' && roleReason)
    guidance = 'Edit the actual spoken answer around the preference the interviewer asked about. Preserve the candidate’s recognizable voice and the relevant details that explain their choice.'
  if (module === 'behavioral' && sourcePool)
    guidance = 'Choose diverse episodes that could support two distinct examples for each behavioral question. Prefer substantial internship decisions; include a campus project that supplies a better example of the behavior. Name each decision and work object so the candidate can distinguish alternatives. Return the source records requested, before any manuscript is written.'
  if (module === 'cases' && followUp)
    guidance = 'Answer this narrow project probe directly. Name the exact signal, comparison or choice asked about. Explain why it mattered and what it changed in the selected project. Keep it in the first person, using a specific working example where useful. Do not restart the project story or insert a full STAR sequence.'
  return '[InterviewLoop coaching ' + answerSkillVersion + ' / ' + module + '] ' + common + ' ' + guidance
}
