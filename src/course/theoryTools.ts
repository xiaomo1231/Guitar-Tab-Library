import type { ChordTypeId } from '@/music/chords'
import { degreeLabel, degreeFromSemitone, type ScaleId } from '@/music/scales'
import { pitchClass, midiToName } from '@/music/pitch'
import { fitOctave, INSTRUMENT_RANGE } from './handsOn'

/** The interval's name depends on what it replaces, not on its position in a voicing. */
export function chordRole(quality: ChordTypeId, interval: number) {
  const pc = pitchClass(interval)
  if (pc === 0) return '根'
  if (pc === 2) return quality === 'add9' ? '九' : '二'
  if (pc === 5) return '四'
  if (pc === 3 || pc === 4) return '三'
  if (pc === 6 || pc === 7 || pc === 8) return '五'
  return '七'
}
export function scaleRole(scale: ScaleId, distance: number) {
  if (pitchClass(distance) === 6 && (scale === 'blues' || scale === 'locrian')) return '♭5'
  return degreeLabel(degreeFromSemitone(distance))
}

/** Demonstrate written notes in the same register the bass practice task expects. */
export function bassExamples(notes: number[], labels?: string[]) {
  const { low, high } = INSTRUMENT_RANGE.bass
  const shift = notes.length ? fitOctave(notes, low, high) : 0
  const pairs = notes
    .map((midi, i) => ({ midi: midi + shift, label: labels?.[i] }))
    .filter((p) => p.midi >= low && p.midi <= high)
  return {
    notes: pairs.map((p) => p.midi),
    labels: pairs.map((p) =>
      p.label && !/^[A-G][♯♭]?[0-9]$/.test(p.label)
        ? p.label
        : midiToName(p.midi, { octave: true }),
    ),
    truncated: pairs.length !== notes.length,
  }
}
