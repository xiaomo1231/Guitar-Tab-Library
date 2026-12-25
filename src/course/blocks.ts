/** Short constructors for lesson blocks, so lesson files read like a script. */
import type { DrillStep, Lesson, LessonBlock } from './types'
import type { ModuleId } from '@/drills/types'
import type { MelodyNote } from '@/music/melody'
import type { Mode, RomanId } from '@/music/keys'
import type { ChordTypeId } from '@/music/chords'
import type { ScaleId } from '@/music/scales'

type Block<T extends LessonBlock['type']> = Extract<LessonBlock, { type: T }>
type Extra<T extends LessonBlock['type'], K extends string> = Omit<Block<T>, 'type' | K>

export const h = (title: string): LessonBlock => ({ type: 'heading', title })
export const p = (md: string): LessonBlock => ({ type: 'text', md })
export const tip = (md: string): LessonBlock => ({ type: 'tip', md })

/** The first option is the right answer. */
export const quiz = (question: string, options: string[], why: string, sound: Pick<Block<'quiz'>, 'notes' | 'chords' | 'onsets' | 'meter' | 'bpm'> = {}): LessonBlock => ({ type: 'quiz', question, options, why, ...sound })

/** Pairs of [what goes wrong, how to fix it]. */
export const mistakes = (...items: Array<[string, string]>): LessonBlock => ({ type: 'mistakes', items: items.map(([wrong, fix]) => ({ wrong, fix })) })
export const recap = (...items: string[]): LessonBlock => ({ type: 'recap', items })

export const rhythm = (title: string, onsets: number[], extra: Partial<Extra<'rhythm', 'title' | 'onsets'>> = {}): LessonBlock => ({ type: 'rhythm', title, onsets, ...extra })
export const listen = (title: string, notes: MelodyNote[], extra: Partial<Extra<'listen', 'title' | 'notes'>> = {}): LessonBlock => ({ type: 'listen', title, notes, ...extra })
/** Block chords, one after another. */
export const chords = (title: string, voicings: number[][], caption?: string): LessonBlock => ({ type: 'listen', title, chords: voicings, ...(caption ? { caption } : {}) })
export const chord = (title: string, root: number, quality: ChordTypeId, caption?: string, inversion?: number): LessonBlock => ({ type: 'chord', title, root, quality, ...(caption ? { caption } : {}), ...(inversion !== undefined ? { inversion } : {}) })
export const scale = (title: string, tonic: number, id: ScaleId, caption?: string): LessonBlock => ({ type: 'scale', title, tonic, scale: id, ...(caption ? { caption } : {}) })
export const prog = (title: string, romans: RomanId[], caption?: string, tonic = 60, mode: Mode = 'major'): LessonBlock => ({ type: 'progression', title, tonic, mode, romans, ...(caption ? { caption } : {}) })

export const drill = (id: string, title: string, module: ModuleId, level: number, count: number, extra: Partial<Extra<'drill', 'id' | 'title' | 'module' | 'level' | 'count'>> = {}): LessonBlock => ({ type: 'drill', id, title, module, level, count, pass: 0.6, ...extra })
/** Extra practice that never blocks the lesson. */
export const extra = (id: string, title: string, module: ModuleId, level: number, count: number, more: Partial<Extra<'drill', 'id' | 'title' | 'module' | 'level' | 'count'>> = {}): LessonBlock => drill(id, title, module, level, count, { optional: true, ...more })
/** A drill spelled out question by question. */
export const set = (id: string, title: string, module: ModuleId, level: number, steps: DrillStep[], more: Partial<Extra<'drill', 'id' | 'title' | 'module' | 'level' | 'count' | 'steps'>> = {}): LessonBlock => drill(id, title, module, level, steps.length, { steps, ...more })

/** Notes from [midi, beats] pairs. */
export const notes = (...pairs: Array<[number, number]>): MelodyNote[] => pairs.map(([midi, beats]) => ({ midi, beats }))
/** Notes of equal length. */
export const run = (midis: number[], beats = 1): MelodyNote[] => midis.map((midi) => ({ midi, beats }))

/** What a depth file adds to an existing lesson. */
export interface Depth {
  /** Explanation, examples and quizzes, placed after the core text and before the first drill. */
  blocks: LessonBlock[]
  /** Practice placed after the core drills. */
  drills?: LessonBlock[]
  /** Replaces the core drill with the same id. */
  replace?: LessonBlock[]
  minutes: number
}

/**
 * The finished stage: core lessons with their depth added, new lessons slotted
 * in after the lesson they follow, renumbered in reading order. Ids never
 * change, so saved progress keeps pointing at the same lesson.
 */
export function buildStage(core: readonly Lesson[], depth: Readonly<Record<string, Depth>>, added: ReadonlyArray<[afterId: string, lesson: Omit<Lesson, 'index' | 'stage'>]>): Lesson[] {
  const out: Omit<Lesson, 'index'>[] = core.map((l) => {
    const d = depth[l.id]
    if (!d) return l
    const replaced = l.blocks.map((b) => (b.type === 'drill' && d.replace?.find((r) => r.type === 'drill' && r.id === b.id)) || b)
    const at = replaced.findIndex((b) => b.type === 'drill')
    return { ...l, minutes: d.minutes, blocks: [...replaced.slice(0, at), ...d.blocks, h('练习'), ...replaced.slice(at), ...(d.drills ?? [])] }
  })
  for (const [afterId, lesson] of added) {
    const at = out.findIndex((l) => l.id === afterId)
    if (at < 0) throw new Error(`No lesson ${afterId} to follow`)
    out.splice(at + 1, 0, { ...lesson, stage: core[0]!.stage })
  }
  return out.map((l, i) => ({ ...l, index: i + 1 }))
}
