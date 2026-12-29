import { describe, expect, it } from 'vitest'
import { arpeggio } from '@/course/handsOn'
import { topics, location as fretLocation } from '@/course/improv'
import { readBook, save } from '@/course/recallStorage'
import { checkCreation, checkSong, scoreFromSpec, signatureTonic } from '@/course/rules'
import { allLessons, lessonById } from '@/course/stages'
import { chordRole, scaleRole, bassExamples } from '@/course/theoryTools'
import type { CreationSpec, SongCreationSpec } from '@/course/types'
import { ensureTracks } from '@/music/arrangement'
import { pitchClass } from '@/music/pitch'

describe('乐理到指板', () => {
  it('does not add stage gates, and all examples are playable at concert pitch', () => {
    expect(allLessons()).toHaveLength(78)
    expect(new Set(topics.map((t) => t.id)).size).toBe(topics.length)
    expect(topics.map((t) => t.choices[0])).toEqual([45, 36, 40, 41, 40, 38, 39, 47, 31])
    for (const t of topics) {
      expect(lessonById(t.id)).toBeTruthy()
      expect(new Set(t.choices).size).toBe(3)
      for (const midi of t.choices) {
        for (const guitar of [false, true]) {
          const loc = fretLocation(midi, guitar)
          expect(loc.positions.length, t.title).toBeGreaterThan(0)
          expect(loc.target).toBe(midi + (guitar ? 12 : 0))
        }
      }
    }
    expect(fretLocation(45, false).positions).toContain('D 弦 7 品')
    expect(fretLocation(39, true).name).toBe('E♭3')
  })
  it('keeps bookmarks and practice markers through review updates', () => {
    const id = 'L1-6'
    save(id, { saved: true })
    save(id, { improv: true })
    save(id, { seen: 1 })
    expect(readBook()[id]).toMatchObject({ saved: true, improv: true, seen: 1 })
  })
  it('uses the parent major to display mode signatures', () => {
    const modes = [
      'major',
      'dorian',
      'phrygian',
      'lydian',
      'mixolydian',
      'natural_minor',
      'locrian',
    ] as const
    const tonics = [60, 62, 64, 65, 67, 69, 71]
    modes.forEach((mode, i) => expect(pitchClass(signatureTonic(tonics[i]!, mode))).toBe(0))
    expect(signatureTonic(57, 'pentatonic_minor')).toBe(60)
  })
  it('names altered intervals and extensions by quality', () => {
    expect(chordRole('sus4', 5)).toBe('四')
    expect(chordRole('sus2', 2)).toBe('二')
    expect(chordRole('power', 7)).toBe('五')
    expect(chordRole('add9', 14)).toBe('九')
    expect(scaleRole('blues', 6)).toBe('♭5')
    expect(scaleRole('locrian', 6)).toBe('♭5')
    expect(scaleRole('lydian', 6)).toBe('♯4')
    const add9 = arpeggio(60, 'add9').map((n) => n.midi)
    expect(add9).toEqual([60, 64, 67, 74, 84])
    expect(arpeggio(60, 'maj', 1).map((n) => n.midi)).toEqual([64, 67, 72, 76])
  })
  it('transposes examples and changes the octave name on bass', () => {
    const result = bassExamples([60, 64, 67], ['C4', '三', '五'])
    expect(result.notes).toEqual([36, 40, 43])
    expect(result.labels).toEqual(['C2', '三', '五'])
    expect(result.truncated).toBe(false)
  })
  it('requires a silent downbeat in the grid for the syncopation lesson', () => {
    const spec = lessonById('L0-5')!.creation as CreationSpec
    const cells = [1, 0, 1, 0, 1, 0, 1, 0, 1, 0, 1, 0, 1, 0, 1, 1]
    expect(checkCreation(spec, cells).ok).toBe(false)
    cells[11] = 1
    cells[12] = 0
    expect(checkCreation(spec, cells).ok).toBe(true)
  })
  it('only credits audible keys and guitar for the stereo lesson', () => {
    const spec = lessonById('L5-11')!.creation as SongCreationSpec
    const score = scoreFromSpec(spec)
    const tracks = ensureTracks(score).map((t) => ({
      ...t,
      mute: false,
      pan: t.kind === 'keys' ? 0.4 : -0.4,
    }))
    expect(checkSong(spec, { ...score, tracks }).problems).toEqual([])
    for (const patch of [
      { mute: true },
      { volume: 0 },
      { solo: true },
      { pan: 0 },
      { source: 'manual' as const, notes: [] },
    ]) {
      const changed = tracks.map((t) => (t.kind === 'guitar' ? { ...t, ...patch } : t))
      expect(checkSong(spec, { ...score, tracks: changed }).ok).toBe(false)
    }
  })
})
