export type ScaleId = 'minor5' | 'major5' | 'minor' | 'major' | 'blues' | 'dorian'
export type Skill = 'find' | 'shape' | 'target' | 'jam'
export interface StringLesson {
  id: string
  title: string
  goal: string
  minutes: number
  theory: string[]
  steps: string[]
  listen: string
  fix: string
  task: string
  quiz: [question: string, correct: string, wrong: string, why: string]
  root: number
  scale: ScaleId
  position: number
  bpm: number
  skill: Skill
  unit?: string
}
