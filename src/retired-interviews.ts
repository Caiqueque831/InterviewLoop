import type { LocalData } from './model'
import { isRetiredSampleRole, previousSampleInterviewId } from './profile-role'
import { withoutInterviewRecords } from './review-data'
import { isRetiredSampleInterview } from './workspace-navigation'

/** Remove the retired regional case from either workspace, including restored backup copies. */
export function removeRetiredSampleInterviews(data: LocalData): LocalData {
  const retired = data.interviews.filter(isRetiredSampleInterview)
  const next = withoutInterviewRecords(data, retired)
  const clearTarget = isRetiredSampleRole(next.profile.target)
  const clearSelection = next.profile.targetInterviewId === previousSampleInterviewId
    && !next.interviews.some(room => room.id === previousSampleInterviewId)
    || clearTarget && next.profile.targetInterviewId === 'custom'
  if (!clearTarget && !clearSelection) return next
  return { ...next, profile:{ ...next.profile, ...(clearTarget && {target:undefined}), ...(clearSelection && {targetInterviewId:undefined}) } }
}
