import type { Message } from './locale'
import { integratedInterviewId, sampleInterviewId } from './profile-role'

export const sampleNames = {
  company: ['消费品牌', 'Consumer brand'],
  role: ['市场营销与运营培训生', 'Marketing and Operations Trainee'],
} as const

export const integratedNames = {
  company: ['消费科技品牌', 'Consumer technology brand'],
  role: ['海外整合营销培训生', 'International Integrated Marketing Trainee'],
} as const

// Only the bundled practice record owns these translations. Other records
// can use identical names, and either field may have been edited independently.
export function interviewName(record: { id?: string; company?: string; role?: string }, field: keyof typeof sampleNames, t: (message: Message) => string) {
  const value = record[field] ?? ''
  const names = record.id === sampleInterviewId ? sampleNames : record.id === integratedInterviewId ? integratedNames : undefined
  return names && value === names[field][0] ? t(names[field]) : value
}
