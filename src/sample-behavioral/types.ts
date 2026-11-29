import type { behavioralIds } from '../behavioral-materials'

type Pair = readonly [string, string]
export type BehavioralId = (typeof behavioralIds)[number]

export interface InternshipAnswers {
  actions: Record<string, Pair>
  answers: Record<BehavioralId, {
    opening: Pair
    steps: readonly [string, string, string]
    closing: Pair
  }>
}
