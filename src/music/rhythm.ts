/**
 * Rhythm patterns for the tapping drills. A pattern is a list of onsets in
 * beats (quarter notes) within a bar, plus the bar length. Durations are
 * derived from the next onset so the notation renderer can draw them.
 */
export type RhythmFigure = 'quarter' | 'eighth' | 'dotted' | 'syncopation' | 'sixteenth' | 'triplet' | 'rest'

export type MeterId = '2/4' | '3/4' | '4/4' | '6/8'

export interface Meter {
  id: MeterId
  /** How it is read aloud in Chinese. */
  name: string
  /** Bar length in quarter notes. */
  bar: number
  /** Distance between metronome clicks in quarter notes (eighths in 6/8). */
  click: number
  /** Strength of each click in the bar: 2 strong, 1 medium, 0 weak. */
  accents: ReadonlyArray<0 | 1 | 2>
  /** The same in words. */
  feel: string
}

export const METERS: Record<MeterId, Meter> = {
  '2/4': { id: '2/4', name: '四二拍', bar: 2, click: 1, accents: [2, 0], feel: '强 弱' },
  '3/4': { id: '3/4', name: '四三拍', bar: 3, click: 1, accents: [2, 0, 0], feel: '强 弱 弱' },
  '4/4': { id: '4/4', name: '四四拍', bar: 4, click: 1, accents: [2, 0, 1, 0], feel: '强 弱 次强 弱' },
  '6/8': { id: '6/8', name: '八六拍', bar: 3, click: 0.5, accents: [2, 0, 0, 1, 0, 0], feel: '强 弱 弱 次强 弱 弱' },
}

/** Tempo as the student should feel it: 6/8 is counted in dotted quarters. */
export function tempoLabel(meter: MeterId, quarterBpm: number): string {
  return meter === '6/8' ? `大拍 ${Math.round((quarterBpm * 2) / 3)} BPM` : `${quarterBpm} BPM`
}

export interface CountCell {
  /** Quarter notes from the bar start. */
  at: number
  /** What to say: 1 & 2 &, 1 e & a, 1 啦 哩, or 1–6 in 6/8. */
  say: string
  beat: boolean
}

/** The counting grid for a bar, as fine as the onsets need. */
export function countCells(onsets: readonly number[], meter: MeterId = '4/4'): CountCell[] {
  const m = METERS[meter]
  const on = (step: number) => onsets.every((o) => Math.abs(o / step - Math.round(o / step)) < 0.02)
  if (meter === '6/8') {
    const fine = !on(0.5)
    return Array.from({ length: fine ? 12 : 6 }, (_, i) => {
      const eighth = fine ? Math.floor(i / 2) : i
      const head = !fine || i % 2 === 0
      return { at: fine ? i * 0.25 : i * 0.5, say: head ? String(eighth + 1) : '&', beat: head && eighth % 3 === 0 }
    })
  }
  const parts = on(0.5) ? 2 : on(0.25) ? 4 : on(1 / 3) ? 3 : on(1 / 6) ? 6 : 12
  const words: Record<number, string[]> = { 2: ['&'], 3: ['啦', '哩'], 4: ['e', '&', 'a'] }
  return Array.from({ length: m.bar * parts }, (_, i) => {
    const k = i % parts
    return { at: round(i / parts), say: k === 0 ? String(Math.floor(i / parts) + 1) : (words[parts]?.[k - 1] ?? '·'), beat: k === 0 }
  })
}

export interface RhythmPattern {
  id: string
  /** Onsets in beats from the bar start, strictly increasing, all < beats. */
  onsets: readonly number[]
  /** Rests in beats from the bar start (a note otherwise lasts until the next one). */
  rests?: readonly number[]
  /** Bar length in quarter notes. */
  beats: number
  /** Figures the pattern exercises — these become skill ids. */
  figures: readonly RhythmFigure[]
  level: number
  /** Defaults to 4/4. */
  meter?: MeterId
}

const Q = 1
const E = 0.5
const S = 0.25
const T = 1 / 3

function onsetsFromDurations(durations: readonly number[], rests: readonly boolean[] = []): number[] {
  const onsets: number[] = []
  let t = 0
  durations.forEach((d, i) => {
    if (!rests[i]) onsets.push(round(t))
    t += d
  })
  return onsets
}

/** Where the silences of a pattern start, so the staff can draw them. */
function restsFromDurations(durations: readonly number[], rests: readonly boolean[]): number[] {
  return onsetsFromDurations(durations, rests.map((r) => !r))
}

function round(x: number): number {
  return Math.round(x * 1000) / 1000
}

export const RHYTHM_PATTERNS: readonly RhythmPattern[] = [
  // Level 1 — quarters and eighths
  { id: 'q4', onsets: onsetsFromDurations([Q, Q, Q, Q]), beats: 4, figures: ['quarter'], level: 1 },
  { id: 'q2e2q', onsets: onsetsFromDurations([Q, Q, E, E, Q]), beats: 4, figures: ['quarter', 'eighth'], level: 1 },
  { id: 'e2q_e2q', onsets: onsetsFromDurations([E, E, Q, E, E, Q]), beats: 4, figures: ['eighth'], level: 1 },
  { id: 'q_e2_q_e2', onsets: onsetsFromDurations([Q, E, E, Q, E, E]), beats: 4, figures: ['eighth'], level: 1 },
  { id: 'e8', onsets: onsetsFromDurations([E, E, E, E, E, E, E, E]), beats: 4, figures: ['eighth'], level: 1 },
  // Level 2 — dotted and syncopation
  { id: 'dq_e_q_q', onsets: onsetsFromDurations([1.5, E, Q, Q]), beats: 4, figures: ['dotted'], level: 2 },
  { id: 'q_dq_e_q', onsets: onsetsFromDurations([Q, 1.5, E, Q]), beats: 4, figures: ['dotted'], level: 2 },
  { id: 'e_q_e_q_q', onsets: onsetsFromDurations([E, Q, E, Q, Q]), beats: 4, figures: ['syncopation'], level: 2 },
  { id: 'e_q_q_e_q', onsets: onsetsFromDurations([E, Q, Q, E, Q]), beats: 4, figures: ['syncopation'], level: 2 },
  { id: 'q_e_q_e_q', onsets: onsetsFromDurations([Q, E, Q, E, Q]), beats: 4, figures: ['syncopation'], level: 2 },
  // Level 3 — sixteenths
  { id: 's4_q_e2_q', onsets: onsetsFromDurations([S, S, S, S, Q, E, E, Q]), beats: 4, figures: ['sixteenth'], level: 3 },
  { id: 'e_s2_q_q_q', onsets: onsetsFromDurations([E, S, S, Q, Q, Q]), beats: 4, figures: ['sixteenth'], level: 3 },
  { id: 's2_e_q_s2_e_q', onsets: onsetsFromDurations([S, S, E, Q, S, S, E, Q]), beats: 4, figures: ['sixteenth'], level: 3 },
  { id: 'de_s_q_q_q', onsets: onsetsFromDurations([0.75, S, Q, Q, Q]), beats: 4, figures: ['sixteenth', 'dotted'], level: 3 },
  // Level 4 — triplets
  { id: 't3_q_q_q', onsets: onsetsFromDurations([T, T, T, Q, Q, Q]), beats: 4, figures: ['triplet'], level: 4 },
  { id: 'q_t3_q_t3', onsets: onsetsFromDurations([Q, T, T, T, Q, T, T, T]), beats: 4, figures: ['triplet'], level: 4 },
  { id: 'q_q_t3_q', onsets: onsetsFromDurations([Q, Q, T, T, T, Q]), beats: 4, figures: ['triplet'], level: 4 },
  // Level 5 — rests and pickups
  { id: 'r_q_q_q', onsets: onsetsFromDurations([Q, Q, Q, Q], [true, false, false, false]), rests: restsFromDurations([Q, Q, Q, Q], [true, false, false, false]), beats: 4, figures: ['rest'], level: 5 },
  { id: 'q_r_e2_q', onsets: onsetsFromDurations([Q, Q, E, E, Q], [false, true, false, false, false]), rests: restsFromDurations([Q, Q, E, E, Q], [false, true, false, false, false]), beats: 4, figures: ['rest', 'eighth'], level: 5 },
  { id: 'e_r_e2_q_q', onsets: onsetsFromDurations([E, E, E, E, Q, Q], [false, true, false, false, false, false]), rests: restsFromDurations([E, E, E, E, Q, Q], [false, true, false, false, false, false]), beats: 4, figures: ['rest', 'eighth'], level: 5 },
  { id: 'q_q_r_e2', onsets: onsetsFromDurations([Q, Q, Q, E, E], [false, false, true, false, false]), rests: restsFromDurations([Q, Q, Q, E, E], [false, false, true, false, false]), beats: 4, figures: ['rest', 'eighth'], level: 5 },
  // --- more of each level, including 2/4, 3/4 and 6/8 bars -------------------
  // Level 1
  { id: 'h_q_q', onsets: onsetsFromDurations([2, Q, Q]), beats: 4, figures: ['quarter'], level: 1 },
  { id: 'q_q_h', onsets: onsetsFromDurations([Q, Q, 2]), beats: 4, figures: ['quarter'], level: 1 },
  { id: 'h_e2_q', onsets: onsetsFromDurations([2, E, E, Q]), beats: 4, figures: ['quarter', 'eighth'], level: 1 },
  { id: 'e4_h', onsets: onsetsFromDurations([E, E, E, E, 2]), beats: 4, figures: ['eighth'], level: 1 },
  { id: 'e2_q_q_e2', onsets: onsetsFromDurations([E, E, Q, Q, E, E]), beats: 4, figures: ['eighth'], level: 1 },
  { id: 'q_e4_q', onsets: onsetsFromDurations([Q, E, E, E, E, Q]), beats: 4, figures: ['eighth'], level: 1 },
  { id: 'w_q3', onsets: onsetsFromDurations([Q, Q, Q]), beats: 3, meter: '3/4', figures: ['quarter'], level: 1 },
  { id: 'w_h_q', onsets: onsetsFromDurations([2, Q]), beats: 3, meter: '3/4', figures: ['quarter'], level: 1 },
  { id: 'w_q_e4', onsets: onsetsFromDurations([Q, E, E, E, E]), beats: 3, meter: '3/4', figures: ['eighth'], level: 1 },
  { id: 'w_q_e2_q', onsets: onsetsFromDurations([Q, E, E, Q]), beats: 3, meter: '3/4', figures: ['eighth'], level: 1 },
  { id: 'm_q2', onsets: onsetsFromDurations([Q, Q]), beats: 2, meter: '2/4', figures: ['quarter'], level: 1 },
  { id: 'm_e4', onsets: onsetsFromDurations([E, E, E, E]), beats: 2, meter: '2/4', figures: ['eighth'], level: 1 },
  { id: 'm_e2_q', onsets: onsetsFromDurations([E, E, Q]), beats: 2, meter: '2/4', figures: ['eighth'], level: 1 },
  { id: 'm_q_e2', onsets: onsetsFromDurations([Q, E, E]), beats: 2, meter: '2/4', figures: ['eighth'], level: 1 },
  // Level 2
  { id: 'dq_e_dq_e', onsets: onsetsFromDurations([1.5, E, 1.5, E]), beats: 4, figures: ['dotted'], level: 2 },
  { id: 'q_q_dq_e', onsets: onsetsFromDurations([Q, Q, 1.5, E]), beats: 4, figures: ['dotted'], level: 2 },
  { id: 'e_q_e_e_q_e', onsets: onsetsFromDurations([E, Q, E, E, Q, E]), beats: 4, figures: ['syncopation'], level: 2 },
  { id: 'tresillo', onsets: onsetsFromDurations([1.5, 1.5, Q]), beats: 4, figures: ['dotted', 'syncopation'], level: 2 },
  { id: 'q_e_q_e_q2', onsets: onsetsFromDurations([E, E, E, Q, E, Q]), beats: 4, figures: ['syncopation'], level: 2 },
  { id: 'w_dq_e_q', onsets: onsetsFromDurations([1.5, E, Q]), beats: 3, meter: '3/4', figures: ['dotted'], level: 2 },
  { id: 'w_e_q_e_q', onsets: onsetsFromDurations([E, Q, E, Q]), beats: 3, meter: '3/4', figures: ['syncopation'], level: 2 },
  { id: 'c_dq_dq', onsets: onsetsFromDurations([1.5, 1.5]), beats: 3, meter: '6/8', figures: ['dotted'], level: 2 },
  { id: 'c_e3_dq', onsets: onsetsFromDurations([E, E, E, 1.5]), beats: 3, meter: '6/8', figures: ['dotted', 'eighth'], level: 2 },
  { id: 'c_q_e_q_e', onsets: onsetsFromDurations([Q, E, Q, E]), beats: 3, meter: '6/8', figures: ['dotted', 'eighth'], level: 2 },
  { id: 'c_q_e_e3', onsets: onsetsFromDurations([Q, E, E, E, E]), beats: 3, meter: '6/8', figures: ['dotted', 'eighth'], level: 2 },
  // Level 3
  { id: 'q_s4_q_s4', onsets: onsetsFromDurations([Q, S, S, S, S, Q, S, S, S, S]), beats: 4, figures: ['sixteenth'], level: 3 },
  { id: 'q_e_s2_q_e_s2', onsets: onsetsFromDurations([Q, E, S, S, Q, E, S, S]), beats: 4, figures: ['sixteenth'], level: 3 },
  { id: 's2_e_s2_e_q_q', onsets: onsetsFromDurations([S, S, E, S, S, E, Q, Q]), beats: 4, figures: ['sixteenth'], level: 3 },
  { id: 'q_s_e_s_q_q', onsets: onsetsFromDurations([Q, S, E, S, Q, Q]), beats: 4, figures: ['sixteenth', 'syncopation'], level: 3 },
  { id: 'de_s_de_s_q_q', onsets: onsetsFromDurations([0.75, S, 0.75, S, Q, Q]), beats: 4, figures: ['sixteenth', 'dotted'], level: 3 },
  { id: 'w_e_s2_e2_q', onsets: onsetsFromDurations([E, S, S, E, E, Q]), beats: 3, meter: '3/4', figures: ['sixteenth'], level: 3 },
  { id: 'w_s4_q_q', onsets: onsetsFromDurations([S, S, S, S, Q, Q]), beats: 3, meter: '3/4', figures: ['sixteenth'], level: 3 },
  // Level 4
  { id: 't3_t3_q_q', onsets: onsetsFromDurations([T, T, T, T, T, T, Q, Q]), beats: 4, figures: ['triplet'], level: 4 },
  { id: 't3_e2_t3_q', onsets: onsetsFromDurations([T, T, T, E, E, T, T, T, Q]), beats: 4, figures: ['triplet', 'eighth'], level: 4 },
  { id: 'q_t3_e2_q', onsets: onsetsFromDurations([Q, T, T, T, E, E, Q]), beats: 4, figures: ['triplet', 'eighth'], level: 4 },
  { id: 'shuffle', onsets: onsetsFromDurations([2 * T, T, 2 * T, T, 2 * T, T, Q]), beats: 4, figures: ['triplet'], level: 4 },
  { id: 'shuffle_q', onsets: onsetsFromDurations([Q, 2 * T, T, Q, 2 * T, T]), beats: 4, figures: ['triplet'], level: 4 },
  { id: 'w_t3_q_q', onsets: onsetsFromDurations([T, T, T, Q, Q]), beats: 3, meter: '3/4', figures: ['triplet'], level: 4 },
  // Level 5
  { id: 'r_e_e_q_q', onsets: onsetsFromDurations([E, E, Q, Q, Q], [true, false, false, false, false]), rests: restsFromDurations([E, E, Q, Q, Q], [true, false, false, false, false]), beats: 4, figures: ['rest', 'syncopation'], level: 5 },
  { id: 'r_q_r_q', onsets: onsetsFromDurations([Q, Q, Q, Q], [true, false, true, false]), rests: restsFromDurations([Q, Q, Q, Q], [true, false, true, false]), beats: 4, figures: ['rest'], level: 5 },
  { id: 'pickup_e2', onsets: onsetsFromDurations([Q, Q, Q, E, E], [true, true, true, false, false]), rests: restsFromDurations([Q, Q, Q, E, E], [true, true, true, false, false]), beats: 4, figures: ['rest', 'eighth'], level: 5 },
  { id: 'offbeats', onsets: onsetsFromDurations([E, E, E, E, E, E, E, E], [true, false, true, false, true, false, true, false]), rests: restsFromDurations([E, E, E, E, E, E, E, E], [true, false, true, false, true, false, true, false]), beats: 4, figures: ['rest', 'syncopation'], level: 5 },
  { id: 'q_re_q_re_q', onsets: onsetsFromDurations([Q, E, E, Q, E, E], [false, true, false, false, true, false]), rests: restsFromDurations([Q, E, E, Q, E, E], [false, true, false, false, true, false]), beats: 4, figures: ['rest', 'syncopation'], level: 5 },
  { id: 'w_r_q_q', onsets: onsetsFromDurations([Q, Q, Q], [true, false, false]), rests: restsFromDurations([Q, Q, Q], [true, false, false]), beats: 3, meter: '3/4', figures: ['rest'], level: 5 },
]

export function rhythmPatternsForLevel(level: number): RhythmPattern[] {
  return RHYTHM_PATTERNS.filter((p) => p.level <= level)
}

export function rhythmPatternById(id: string): RhythmPattern {
  const found = RHYTHM_PATTERNS.find((p) => p.id === id)
  if (!found) throw new Error(`Unknown rhythm pattern ${id}`)
  return found
}

/** Convert beats to milliseconds at a tempo. */
export function beatsToMs(beats: number, bpm: number): number {
  return (beats * 60000) / bpm
}

export const FIGURE_LABEL: Record<RhythmFigure, string> = {
  quarter: '四分音符',
  eighth: '八分音符',
  dotted: '附点',
  syncopation: '切分',
  sixteenth: '十六分音符',
  triplet: '三连音',
  rest: '休止',
}
