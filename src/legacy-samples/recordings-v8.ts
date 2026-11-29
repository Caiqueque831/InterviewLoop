import marketing from './marketing-recording-v8.txt?raw'
import marketingEn from './marketing-recording-v8-en.txt?raw'
import integrated from './integrated-recording-v8.txt?raw'
import integratedEn from './integrated-recording-v8-en.txt?raw'
import { integratedInterviewId, sampleInterviewId } from '../profile-role'

function recording(original: string, english: string, followUps: number[]) {
  const pairs = (text:string, pattern:RegExp) => Array.from(text.matchAll(pattern),
    ([,question,answer]) => ({question,answer}))
  return { text:original.trim(), followUps, turns:{
    zh:pairs(original,/^面试官：(.+)\n候选人：(.+)$/gmu),
    en:pairs(english,/^Interviewer: (.+)\nCandidate: (.+)$/gmu),
  } }
}

// The v25 demo pinned these two decks. Historic draft answers and evidence refer to this exact wording.
export const v8Recordings = {
  [sampleInterviewId]:recording(marketing,marketingEn,[2,3,4,6,7,9,12,13,14,17]),
  [integratedInterviewId]:recording(integrated,integratedEn,[1,2,4,7,8,9]),
}
