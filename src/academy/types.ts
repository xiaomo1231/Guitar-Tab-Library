import type { Score } from '@/music/score'
export type Tab = 'compose' | 'arrange' | 'review' | 'export'
export interface Unit {
  id: string
  title: string
  minutes: number
  goal: string
  theory: string[]
  steps: string[]
  listen: string
  fix: string
  task: string
  quiz: [question: string, correct: string, distractor: string, why: string]
  tab: Tab
}
export interface Workbook {
  id: 'current'
  title: string
  score: Score
  current: string
  progress: Record<string, { answer?: string; note?: string; done?: number; tried?: boolean }>
  workId?: string
  savedKey?: string
  published?: boolean
  exports?: string[]
}
