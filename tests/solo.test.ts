import { expect, it } from 'vitest'
import { layout, phrase, scales, strings, mod, question } from '@/practice/solo'
import { drills, makePlan } from '@/practice/plan'
it('uses the standard A minor pentatonic box and shows the shared fret on adjacent shapes', () => {
  const { main, adjacent } = layout(9, 0, 0, false, true)
  expect(main.map((x) => x.fret)).toEqual([5, 8, 5, 7, 5, 7, 5, 7])
  expect(adjacent.map((x) => x.fret)).toEqual([8, 10, 7, 10, 7, 10, 7, 9])
  expect(phrase(main, [], 15).at(-1)?.degree).toBe(0)
})
it('preserves pitch, degree, tuning, and playable positions across keys and shapes', () => {
  for (const five of [false, true])
    for (let root = 0; root < 12; root++)
      scales.forEach((scale, s) =>
        scale.steps.forEach((_, p) => {
          const { main, adjacent } = layout(root, s, p, five, true)
          expect(new Set(main.map((x) => x.row)).size).toBe(five ? 5 : 4)
          for (const spot of [...main, ...adjacent]) {
            if (
              spot.fret < 0 ||
              spot.fret > 24 ||
              spot.midi !== strings[spot.row] + spot.fret ||
              mod(spot.midi - root, 12) !== scale.steps[spot.degree]
            )
              throw Error(JSON.stringify({ root, s, p, spot }))
          }
          for (const row of new Set(main.map((x) => x.row)))
            expect(
              adjacent.some(
                (x) => x.row === row && main.some((y) => y.midi === x.midi && y.row === row),
              ),
            ).toBe(true)
        }),
      )
})
it('asks for frets in one octave and avoids repeating the previous answer', () => {
  let prev = -1
  for (let i = 0; i < 80; i++) {
    const q = question(i % 2 === 0, prev)
    expect(q.fret + 12 * q.row).not.toBe(prev)
    expect(q.pitch).toBe((strings[q.row] + q.fret) % 12)
    prev = q.fret + 12 * q.row
  }
})
it('keeps old bass unit identifiers stable and routes completed basics into solo', () => {
  const old = makePlan([], 'bass', '2026-12-01')
  expect(old.unit).toBe(9)
  old.unit = 0
  old.done = [1]
  old.rating = '稳定'
  expect(drills.bass[old.unit][0]).toBe('交替拨弦')
  expect(makePlan([old], 'bass', '2026-12-02').unit).toBe(9)
  old.unit = 15
  expect(makePlan([old], 'bass', '2026-12-02').unit).toBe(9)
})
