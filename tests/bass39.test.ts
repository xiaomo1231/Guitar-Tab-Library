import { expect, it } from 'vitest'
import { bassLessons } from '@/practice/strings/bass'
import { changes, shape, scaleMap, stringsOf } from '@/practice/strings/neck'

it('keeps bass lesson progress keys stable and every lesson actionable', () => {
  expect(bassLessons.map((l) => l.id)).toEqual(
    Array.from({ length: 20 }, (_, i) => 'b' + String(i + 1).padStart(2, '0')),
  )
  for (const lesson of bassLessons) {
    expect(lesson.steps.length).toBeGreaterThanOrEqual(4)
    expect(lesson.theory.length).toBeGreaterThanOrEqual(2)
    expect(new Set(lesson.quiz).size).toBe(4)
    expect([lesson.listen, lesson.goal, lesson.task, lesson.fix].every((t) => t.length > 10)).toBe(
      true,
    )
  }
})
it('matches each written A minor pentatonic fingering on four- and five-string instruments', () => {
  const frets = [
    [5, 8, 5, 7, 5, 7, 5, 7],
    [8, 10, 7, 10, 7, 10, 7, 9],
    [10, 12, 10, 12, 10, 12, 9, 12],
    [12, 15, 12, 15, 12, 14, 12, 14],
    [15, 17, 15, 17, 14, 17, 14, 17],
  ]
  for (const five of [false, true])
    for (const l of bassLessons) {
      const { main } = shape('bass', five, l.root, l.scale, l.position, false)
      for (const p of main) {
        expect(p.midi).toBe(stringsOf('bass', five)[p.row]! + p.fret)
        expect(scaleMap[l.scale].steps).toContain((p.midi - l.root + 12) % 12)
      }
      if (l.skill === 'shape' && l.root === 9 && l.scale === 'minor5') {
        expect(main.filter((p) => p.row <= 3).map((p) => p.fret)).toEqual(frets[l.position])
        expect(main.filter((p) => p.row <= 3 && p.midi % 12 === 9).length).toBeGreaterThan(0)
      }
    }
})
it('distinguishes unisons and octave positions named in the lessons', () => {
  const [g, d, a, e, b] = stringsOf('bass', true)
  expect(e! + 8).toBe(a! + 3)
  expect(d! + 7).toBe(g! + 2)
  expect(a! + 12).toBe(d! + 7)
  expect(g! + 5).toBe(a! + 3 + 12)
  expect(b! + 3 + 12).toBe(a! + 5)
})
it('provides the four chord tones and the modal comparison from the jam lessons', () => {
  expect(changes(9, 'minor', 'four').map((c) => c.name)).toEqual(['Am', 'F', 'C', 'G'])
  expect(changes(9, 'minor', 'four').map((c) => c.pcs[1])).toEqual([0, 9, 4, 11])
  expect(changes(9, 'dorian', 'two').map((c) => c.name)).toEqual(['Am', 'D', 'Am', 'D'])
  expect(changes(9, 'minor', 'two').map((c) => c.name)).toEqual(['Am', 'Dm', 'Am', 'Dm'])
})
