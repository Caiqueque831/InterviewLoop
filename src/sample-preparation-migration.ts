import { demoStories } from './demo-data'
import type { Experience, LocalData, PrepItem } from './model'
import { integratedInterviewId, sampleInterviewId, sameRole } from './profile-role'
import { sampleRoleIdForSource } from './resume-catalog'
import { integratedDuties, integratedTarget, sampleTarget } from './sample-roles'
import { preparationView, savePreparationView } from './workspace-navigation'

function roleRooms(data: LocalData) {
  const first = data.interviews.find(room => room.id === sampleInterviewId && sameRole(room,sampleTarget))
  const second = data.interviews.find(room => room.id === integratedInterviewId && sameRole(room,integratedTarget))
  return first && second ? { first, second } : undefined
}

function integratedProof(data: LocalData) {
  const resumes = data.sources.filter(source => sampleRoleIdForSource(source) === integratedInterviewId)
  const proof = new Map(resumes.map(source => [source.id, source.text]))
  for (const story of data.profile.experiences) {
    if (story.evidence && resumes.some(source => source.id === story.evidence!.sourceId && source.text.includes(story.evidence!.quote))) {
      proof.set(story.id,story.evidence.quote)
    }
  }
  return proof
}

// Older example cards used the first room for both CVs. Require exclusive, verifiable CV2 evidence.
function relocatedItem(item: PrepItem, proof: Map<string,string>, story?: Experience): PrepItem | undefined {
  const sourceText = (key: string) => key === story?.id && story.evidence && proof.get(story.evidence.sourceId)?.includes(story.evidence.quote)
    ? story.evidence.quote : proof.get(key)
  const citations = item.evidence ?? []
  const keys = [...item.sourceIds, ...citations.map(entry => entry.sourceId)].filter(key => key !== 'jd')
  if (!keys.length || keys.some(key => !sourceText(key))) return
  const evidence = []
  for (const entry of citations) {
    if (entry.sourceId === 'jd') {
      if (entry.quote && integratedTarget.jd.includes(entry.quote)) evidence.push(entry)
      else {
        const index = demoStories.findIndex(story => story.requirement === entry.quote)
        if (index < 0) return
        evidence.push({ ...entry,quote:integratedDuties[index][0] })
      }
    } else {
      if (!entry.quote || !sourceText(entry.sourceId)?.includes(entry.quote)) return
      evidence.push(entry)
    }
  }
  return item.evidence ? { ...item,evidence } : item
}

export function relocateIntegratedPreparation(data: LocalData): LocalData {
  const rooms = roleRooms(data)
  if (!rooms?.first.prep.length) return data
  const { first,second } = rooms
  const proof = integratedProof(data)
  const moved = new Map<string,PrepItem>()
  for (const item of first.prep) {
    if (second.prep.some(other => other.id === item.id) || first.review.some(turn => turn.matchedPrepItemId === item.id)) continue
    const next = relocatedItem(item,proof)
    if (next) moved.set(item.id,next)
  }
  if (!moved.size) return data
  const belongs = (task: {prepItemId?:string}) => Boolean(task.prepItemId && moved.has(task.prepItemId))
  return { ...data,interviews:data.interviews.map(room => {
    if (room === first) return { ...room,prep:room.prep.filter(item => !moved.has(item.id)),checklist:room.checklist.filter(task => !belongs(task)) }
    if (room === second) return { ...room,status:room.status === 'pending' ? 'preparing' : room.status,
      prep:[...room.prep,...moved.values()],checklist:[...room.checklist,...first.checklist.filter(task => belongs(task) && !room.checklist.some(row => row.id === task.id))] }
    return room
  }) }
}

// Session drafts are tab-local; another tab may already have migrated the IndexedDB record.
export function relocateIntegratedDrafts(data: LocalData) {
  const from = preparationView(true,sampleInterviewId)
  if (!from.pending?.length && !Object.values(from.practiceByView ?? {}).some(row => row?.sourceId)) return
  const rooms = roleRooms(data)
  if (!rooms) return
  const proof = integratedProof(data)
  const to = preparationView(true,integratedInterviewId)
  const pending = [...(to.pending ?? [])]
  const movedIds = new Set<string>()
  for (const draft of from.pending ?? []) {
    if (!draft?.item?.sourceIds || draft.replacesId && !rooms.second.prep.some(row => row.id === draft.replacesId)) continue
    const item = relocatedItem(draft.item,proof,draft.story)
    if (!item) continue
    const next = { ...draft,item }
    const existing = pending.find(row => row.item.id === item.id)
    if (existing && JSON.stringify(existing) !== JSON.stringify(next)) continue
    if (!existing) pending.push(next)
    movedIds.add(item.id)
  }
  const practice = { ...to.practiceByView }
  const remaining = { ...from.practiceByView }
  for (const [key,draft] of Object.entries(remaining)) {
    if (!draft?.sourceId || !proof.has(draft.sourceId) || practice[key] && JSON.stringify(practice[key]) !== JSON.stringify(draft)) continue
    practice[key] = draft
    delete remaining[key]
  }
  if (!movedIds.size && Object.keys(remaining).length === Object.keys(from.practiceByView ?? {}).length) return
  const saved = { ...to,pending,practiceByView:practice }
  savePreparationView(true,integratedInterviewId,saved)
  if (JSON.stringify(preparationView(true,integratedInterviewId)) !== JSON.stringify(saved)) return
  savePreparationView(true,sampleInterviewId,{...from,pending:from.pending?.filter(row => !movedIds.has(row.item.id)),practiceByView:remaining})
}
