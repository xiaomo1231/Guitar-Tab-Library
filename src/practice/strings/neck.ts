import { createRng, randomSeed } from '@/music/random'
import type { Mode } from '../plan'
import { mod } from '../solo'
import type { ScaleId, Skill } from './types'
export const scaleMap = {
  minor5: { name: '小调五声', steps: [0, 3, 5, 7, 10] },
  major5: { name: '大调五声', steps: [0, 2, 4, 7, 9] },
  minor: { name: '自然小调', steps: [0, 2, 3, 5, 7, 8, 10] },
  major: { name: '大调', steps: [0, 2, 4, 5, 7, 9, 11] },
  blues: { name: '小调布鲁斯', steps: [0, 3, 5, 6, 7, 10] },
  dorian: { name: '多利亚', steps: [0, 2, 3, 5, 7, 9, 10] },
}
export const skills: Record<Skill, string> = {
  find: '盲找音',
  shape: '走指型',
  target: '和弦落点',
  jam: '即兴问答',
}
const sharps = ['C', 'C♯', 'D', 'D♯', 'E', 'F', 'F♯', 'G', 'G♯', 'A', 'A♯', 'B']
const flats = ['C', 'D♭', 'D', 'E♭', 'E', 'F', 'G♭', 'G', 'A♭', 'A', 'B♭', 'B']
export const degree = ['1', '♭2', '2', '♭3', '3', '4', '♭5', '5', '♭6', '6', '♭7', '7']
export function note(midi: number, flat = false, octave = false) {
  return (flat ? flats : sharps)[mod(midi, 12)]! + (octave ? Math.floor(midi / 12) - 1 : '')
}
export const isMinor = (scale: ScaleId) => scaleMap[scale].steps.includes(3)
export const flatKey = (root: number, scale: ScaleId) =>
  [5, 10, 3, 8, 1, 6].includes((root + (scale === 'dorian' ? 10 : isMinor(scale) ? 3 : 0)) % 12)
export const stringsOf = (mode: Mode, five: boolean) =>
  mode === 'guitar' ? [64, 59, 55, 50, 45, 40] : five ? [43, 38, 33, 28, 23] : [43, 38, 33, 28]
export type Cell = { row: number; fret: number; midi: number }
export const address = (c: Cell) => c.row + 1 + ' 弦 ' + (c.fret ? c.fret + ' 品' : '空弦')
export const posKey = (c: Cell) => c.row + '-' + c.fret
export interface Prompt extends Cell {
  source?: Cell
  relation?: string
}
export function blindSpot(
  id: string,
  tuning: number[],
  high: boolean,
  previous?: Cell,
  seed = randomSeed(),
) {
  const pool: Prompt[] = []
  const start = high ? 12 : 0
  const cell = (row: number, f: number) => ({
    row,
    fret: f + start,
    midi: tuning[row]! + f + start,
  })
  for (let row = 0; row < tuning.length; row++) {
    if (id === 'g06' && row < 4) continue
    if (id === 'g12' && row > 2) continue
    for (let i = 0; i < 12; i++) {
      const target = cell(row, i)
      if (previous && posKey(target) === posKey(previous)) continue
      switch (id) {
        case 'b01':
          if (i === 0) pool.push(target)
          break
        case 'b02':
          if ([3, 5, 7, 8].includes(i)) pool.push(target)
          break
        case 'b03':
        case 'b04':
        case 'g09': {
          const jump = id === 'g09' ? (i % 2 ? 1 : 2) : id === 'b03' ? 1 : 2
          const src = row + jump
          if (src >= tuning.length) break
          const diff = jump === 2 ? 12 : 0
          const f = target.midi - diff - tuning[src]! - start
          if (f >= 0 && f <= 11)
            pool.push({ ...target, source: cell(src, f), relation: diff ? '高八度' : '同音高' })
          break
        }
        case 'g01':
          if (i === 0 || i === [0, 1, 2, 2, 2, 1][row]) pool.push(target)
          break
        case 'g12':
          if (i >= 5) pool.push({ ...target, source: cell(row, i - 2), relation: '高全音' })
          break
        default:
          pool.push(target)
      }
    }
  }
  return { ...createRng(seed).pick(pool), seed }
}
export const shapeCount = (scale: ScaleId) => (scale === 'blues' ? 5 : scaleMap[scale].steps.length)
/** Anchor on the low E. Using physical open-string pitches also compensates
 * for the guitar's G–B third, and extends a fifth bass string downward. */
export function shape(
  mode: Mode,
  five: boolean,
  root: number,
  scale: ScaleId,
  position: number,
  link: boolean,
) {
  const tuning = stringsOf(mode, five)
  const steps = scaleMap[scale === 'blues' ? 'minor5' : scale].steps,
    n = steps.length,
    per = n === 5 ? 2 : 3
  const rowE = mode === 'bass' ? 3 : 5
  const base = tuning[rowE]! + mod(root - 4, 12)
  const make = (offset: number) => {
    const out: Cell[] = []
    for (let row = tuning.length - 1; row >= 0; row--) {
      const string: Cell[] = []
      for (let i = 0; i < per; i++) {
        const index = offset + (rowE - row) * per + i
        const midi = base + steps[mod(index, n)]! + 12 * Math.floor(index / n)
        string.push({ row, midi, fret: midi - tuning[row]! })
      }
      if (scale === 'blues') {
        const a = string[0]!,
          b = string[1]!
        // When 4 and 5 straddle two strings keep the passing tone on the fourth's string.
        const fourth = [a, b].find((c) => mod(c.midi - root, 12) === 5)
        if (fourth)
          string.splice(string.indexOf(fourth) + 1, 0, {
            row,
            fret: fourth.fret + 1,
            midi: fourth.midi + 1,
          })
      }
      out.push(...string)
    }
    return out
  }
  const main = make(position),
    extra = link ? make(position + 1) : [],
    all = main.concat(extra)
  const low = Math.min(...all.map((p) => p.fret)),
    high = Math.max(...all.map((p) => p.fret))
  const shift = low < 0 ? 12 : high > 20 && low >= 12 ? -12 : 0
  const move = (v: Cell) => ({ ...v, fret: v.fret + shift, midi: v.midi + shift })
  const a = main.map(move),
    b = extra.map(move)
  const paired = a.length ? b.filter((c) => !a.some((d) => posKey(d) === posKey(c))) : []
  const route = link
    ? [
        ...a.filter((c) => c.row === rowE),
        ...paired.filter((c) => c.row === rowE),
        ...b.filter((c) => c.row < rowE),
      ]
    : a
  return { main: a, extra: paired, route, lo: low + shift, hi: high + shift }
}
export type Harmony = { name: string; pcs: number[]; minor: boolean; root: number }
export type Changes = 'home' | 'four' | 'two'
export function changes(root: number, scale: ScaleId, kind: Changes): Harmony[] {
  const min = isMinor(scale)
  const offsets =
    kind === 'home'
      ? [0, 0, 0, 0]
      : kind === 'two'
        ? [0, 5, 0, 5]
        : scale === 'dorian'
          ? [0, 5, 10, 0]
          : min
            ? [0, 8, 3, 10]
            : [0, 7, 9, 5]
  return offsets.map((delta) => {
    const minor = min ? delta === 0 || (delta === 5 && scale !== 'dorian') : delta === 9
    const pc = mod(root + delta, 12)
    return {
      root: pc,
      name: note(pc, flatKey(root, scale)) + (minor ? 'm' : ''),
      minor,
      pcs: [pc, (pc + (minor ? 3 : 4)) % 12, (pc + 7) % 12],
    }
  })
}
/** Keep the resolution near the last position, without treating a
 * pentatonic fingering as a hard limit on available chord tones. */
export function nearest(tuning: number[], lo: number, hi: number, anchor: Cell, pc: number) {
  const options: Cell[] = []
  for (const [row, m] of tuning.entries())
    for (let fret = lo; fret <= hi; fret++) {
      if ((m + fret) % 12 === pc) options.push({ row, fret, midi: m + fret })
    }
  const cost = (v: Cell) =>
    Math.abs(v.midi - anchor.midi) * 2 +
    Math.abs(v.fret - anchor.fret) +
    Math.abs(v.row - anchor.row) * 2
  return options.sort((a, b) => cost(a) - cost(b))[0]
}
export interface Played {
  beat: number
  midi: number
  via: '琴' | '点'
  row?: number
  fret?: number
}
export function recap(notes: Played[], h: Harmony[], root: number, scale: ScaleId, bars: number) {
  const rows = Array.from({ length: bars }, (_, bar) => {
    const chord = h[bar % h.length]!
    const line = notes.filter((n) => n.beat >= bar * 4 && n.beat < (bar + 1) * 4)
    const last = line.at(-1),
      hit = !!last && chord.pcs.includes(last.midi % 12)
    const start = line[0]
    const early = !!start && start.beat - bar * 4 <= 0.55 && chord.pcs.includes(start.midi % 12)
    return { chord, line, last, hit, early }
  })
  const sounding = rows.filter((v) => v.last)
  const tones = notes.filter(
    (n) =>
      n.beat >= 0 && n.beat < bars * 4 && scaleMap[scale].steps.includes(mod(n.midi - root, 12)),
  ).length
  return {
    rows,
    tones,
    active: sounding.length,
    hits: sounding.filter((v) => v.hit).length,
    attacks: sounding.filter((v) => v.early).length,
  }
}
/** One event per stable pitch, re-arm on a rest or different pitch. */
export function singleNotes() {
  let prev = -1,
    n = 0,
    sent = -1
  return (hz: number | null) => {
    const raw = hz ? 69 + 12 * Math.log2(hz / 440) : -1
    const m = Math.abs(raw - Math.round(raw)) < 0.42 ? Math.round(raw) : -1
    if (prev === m) n++
    else {
      prev = m
      n = 1
    }
    if (n >= 3 && m !== sent) {
      sent = m
      if (m >= 0) return m
    }
    return null
  }
}
