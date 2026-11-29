import { demoMaterials, demoReview, demoReviewSummary, sampleDocumentText, v5SampleTranscript, v6SampleTranscript } from './demo-data'
import { marketingReview, marketingEnglishTranscript, marketingEnglishTurns } from './sample-marketing-review'
import { integratedDemoReview, integratedReview, integratedReviewSummary, integratedTranscript, integratedEnglishTranscript, integratedEnglishTurns } from './sample-integrated-review'
import { v8Recordings } from './legacy-samples/recordings-v8'
import { integratedInterviewId, sampleInterviewId } from './profile-role'
import { integratedTarget, sampleRoleIdForTarget, sampleTarget } from './sample-roles'

export const sampleRecordingEdition = 9
export const sampleTurnPrefix = (roomId:string) => roomId + '-v' + sampleRecordingEdition + '-q'

export function oldRecordingTexts(id: typeof sampleInterviewId | typeof integratedInterviewId) {
  return id === sampleInterviewId ? [v8Recordings[id].text,v6SampleTranscript,v5SampleTranscript] : [v8Recordings[id].text]
}

export const sampleRecordings = [
  { id:sampleInterviewId, target:sampleTarget, name:'林禾的面试记录.txt', file:'interview.txt', text:demoMaterials[2].text,
    turns:demoReview, guides:marketingReview, summary:demoReviewSummary,
    english:{text:marketingEnglishTranscript,turns:marketingEnglishTurns,file:'interview-en.txt'} },
  { id:integratedInterviewId, target:integratedTarget, name:'许澄的面试记录.txt', file:'interview-integrated.txt', text:integratedTranscript,
    turns:integratedDemoReview, guides:integratedReview, summary:integratedReviewSummary,
    english:{text:integratedEnglishTranscript,turns:integratedEnglishTurns,file:'interview-integrated-en.txt'} },
] as const

export type SampleRecording = typeof sampleRecordings[number]

export function sampleRecordingForTarget(target?: Parameters<typeof sampleRoleIdForTarget>[0]) {
  const id = sampleRoleIdForTarget(target)
  return sampleRecordings.find(row => row.id === id)
}

export function sampleRecordingForTranscript(value: string) {
  const text = sampleDocumentText(value)
  return sampleRecordings.find(row => sampleDocumentText(row.text) === text)
}
