// @vitest-environment node
import { describe, expect, it } from 'vitest'
import { makePlan, summary, type Entry, type Mode } from '@/practice/plan'
import {
  address,
  blindSpot,
  changes,
  nearest,
  note,
  posKey,
  recap,
  scaleMap,
  shape,
  shapeCount,
  singleNotes,
  stringsOf,
  type Played,
} from '@/practice/strings/neck'
import {
  courses,
  forToday,
  journey,
  readyToRate,
  type PracticeStats,
  type Progress,
} from '@/practice/strings/schedule'
import type { ScaleId, Skill } from '@/practice/strings/types'

const scales: Record<ScaleId, number[]> = {
  minor5: [0, 3, 5, 7, 10],
  major5: [0, 2, 4, 7, 9],
  minor: [0, 2, 3, 5, 7, 8, 10],
  major: [0, 2, 4, 5, 7, 9, 11],
  blues: [0, 3, 5, 6, 7, 10],
  dorian: [0, 2, 3, 5, 7, 9, 10],
}
const scaleIds = Object.keys(scales) as ScaleId[]
const instruments: [Mode, boolean, number[]][] = [
  ['bass', false, [43, 38, 33, 28]],
  ['bass', true, [43, 38, 33, 28, 23]],
  ['guitar', false, [64, 59, 55, 50, 45, 40]],
]
describe.each(instruments)('%s five-string=%s', (mode, five, tuning) => {
  it('labels the open strings and octave positions', () => {
    expect(stringsOf(mode, five)).toEqual(tuning)
    const last = tuning.at(-1)!
    expect(note(last, false, true)).toBe(five ? 'B0' : mode === 'bass' ? 'E1' : 'E2')
    expect(address({ row: 0, fret: 0, midi: tuning[0]! })).toBe('1 弦 空弦')
    expect(address({ row: 1, fret: 12, midi: tuning[1]! + 12 })).toBe('2 弦 12 品')
  })
  it.each(scaleIds)(
    'keeps every %s position playable in twelve keys, alone and linked',
    (scale) => {
      const steps = scales[scale]
      expect(scaleMap[scale].steps).toEqual(steps)
      expect(shapeCount(scale)).toBe(scale === 'blues' ? 5 : steps.length)
      for (let root = 0; root < 12; root++)
        for (let pos = 0; pos < shapeCount(scale); pos++)
          for (const link of [false, true]) {
            const { main, extra, route, lo, hi } = shape(mode, five, root, scale, pos, link)
            const context = JSON.stringify({ root, pos, link })
            const cells = main.concat(extra)
            const keys = new Set(cells.map(posKey))
            const frets = cells.map((c) => c.fret)
            expect([lo, hi], context).toEqual([Math.min(...frets), Math.max(...frets)])
            expect(
              lo >= 0 &&
                hi <= 20 &&
                cells.every(
                  (c) =>
                    Number.isInteger(c.fret) &&
                    tuning[c.row]! + c.fret === c.midi &&
                    steps.includes((c.midi - root) % 12),
                ),
              context,
            ).toBe(true)
            expect(keys.size, context).toBe(cells.length)
            expect(new Set(main.map((c) => c.row)).size, context).toBe(tuning.length)
            expect(
              extra.length > 0 && route.some((c) => extra.some((d) => posKey(d) === posKey(c))),
              context,
            ).toBe(link)
            expect(
              route.every((c) => keys.has(posKey(c))),
              context,
            ).toBe(true)
            for (const line of [main, route]) {
              expect(
                line.every((c, i) => i === 0 || line[i - 1]!.midi < c.midi),
                context,
              ).toBe(true)
              expect(new Set(line.map((c) => c.midi % 12)).size, context).toBe(steps.length)
            }
          }
    },
  )
  it('avoids duplicate prompts and respects intervals in both registers', () => {
    for (const id of mode === 'bass' ? ['b01', 'b02', 'b03', 'b04'] : ['g01', 'g06', 'g09', 'g12'])
      for (const high of [false, true]) {
        for (const seed of [0, 33, 77, 20261229, 2147483647]) {
          const prompt = blindSpot(id, tuning, high, undefined, seed)
          expect(blindSpot(id, tuning, high, undefined, seed)).toEqual(prompt)
          const next = blindSpot(id, tuning, high, prompt, seed + 1)
          expect(posKey(next)).not.toBe(posKey(prompt))
          expect(prompt.fret >= 12).toBe(high)
          expect(prompt.midi).toBe(tuning[prompt.row]! + prompt.fret)
          if (id === 'b01') expect(prompt.fret % 12).toBe(0)
          if (id === 'b02') expect([3, 5, 7, 8]).toContain(prompt.fret % 12)
          if (id === 'g06') expect(prompt.row).toBeGreaterThanOrEqual(4)
          if (['b03', 'b04', 'g09', 'g12'].includes(id)) {
            const source = prompt.source!
            expect(source.midi).toBe(tuning[source.row]! + source.fret)
            expect(source.fret >= 12).toBe(high)
            const distance = prompt.midi - source.midi
            expect(distance).toBe(
              prompt.relation === '高八度' ? 12 : prompt.relation === '同音高' ? 0 : 2,
            )
            expect(
              ({ b03: [0], b04: [12], g09: [0, 12], g12: [2] } as Record<string, number[]>)[id],
            ).toContain(distance)
          }
        }
      }
  })
})
it('accounts for the G–B third and finds nearby chord tones outside the shape', () => {
  const { main } = shape('guitar', false, 9, 'minor5', 0, false)
  expect(main.map((c) => c.fret)).toEqual([5, 8, 5, 7, 5, 7, 5, 7, 5, 8, 5, 8])
  const tuning = stringsOf('guitar', false)
  expect(nearest(tuning, 5, 8, main[0]!, 11)).toEqual({ row: 5, midi: 47, fret: 7 })
  expect(nearest(tuning, 5, 5, main[0]!, 11)).toBeUndefined()
})
it.each(scaleIds)('transposes all %s loops with their triad qualities', (scale) => {
  const major = scale === 'major' || scale === 'major5'
  const modal = scale === 'dorian'
  const home = [0, major ? 4 : 3]
  const subdominant = [5, major || modal ? 4 : 3]
  const progressions = {
    home: [home, home, home, home],
    two: [home, subdominant, home, subdominant],
    four: major
      ? [home, [7, 4], [9, 3], subdominant]
      : modal
        ? [home, subdominant, [10, 4], home]
        : [home, [8, 4], [3, 4], [10, 4]],
  }
  for (let root = 0; root < 12; root++)
    for (const kind of ['home', 'two', 'four'] as const) {
      const chords = changes(root, scale, kind)
      expect(chords).toHaveLength(4)
      for (const [index, chord] of chords.entries()) {
        const [offset, third] = progressions[kind][index]!
        const pc = (root + offset!) % 12
        expect(chord).toMatchObject({
          root: pc,
          minor: third === 3,
          pcs: [pc, (pc + third!) % 12, (pc + 7) % 12],
        })
        expect(chord.name.endsWith('m')).toBe(third === 3)
      }
    }
})

describe('jam feedback', () => {
  const play = (beat: number, midi: number, via: Played['via'] = '琴'): Played => ({
    beat,
    midi,
    via,
  })
  it('separates entry timing, ending chord tones, scale tones and rests across a loop', () => {
    const notes = [
      play(0.55, 45),
      play(3.99, 50),
      play(4, 41, '点'),
      play(7, 45),
      play(12.56, 47),
      play(16, 46),
      play(17, 48),
    ]
    const stats = recap(notes, changes(9, 'minor5', 'four'), 9, 'minor5', 5)
    expect(stats).toMatchObject({ active: 4, attacks: 2, hits: 3, tones: 4 })
    expect(
      stats.rows.map((r) => [r.chord.name, r.line.length, r.last?.midi, r.early, r.hit]),
    ).toEqual([
      ['Am', 2, 50, true, false],
      ['F', 2, 45, true, true],
      ['C', 0, undefined, false, false],
      ['G', 1, 47, false, true],
      ['Am', 2, 48, false, true],
    ])
  })
  it('discards count-in and events at or beyond the ending beat', () => {
    const h = changes(9, 'minor5', 'home')
    expect(recap([play(-0.1, 45), play(4, 45), play(5, 48)], h, 9, 'minor5', 1)).toEqual(
      recap([], h, 9, 'minor5', 1),
    )
  })
  it('waits for three stable frames, ignores dropouts and rearms on rests and new pitches', () => {
    const detect = singleNotes()
    expect([440, 440, 440, 440, null, 440, 440, 440].map(detect)).toEqual([
      null,
      null,
      69,
      null,
      null,
      null,
      null,
      null,
    ])
    expect([null, null, null, 440, 440, 440, 220, 220, 220].map(detect)).toEqual([
      null,
      null,
      null,
      null,
      null,
      69,
      null,
      null,
      57,
    ])
    const hz = (cents: number) => 440 * 2 ** (cents / 1200)
    expect([hz(45), hz(45), hz(45), hz(38), 440, hz(-38)].map(detect)).toEqual([
      null,
      null,
      null,
      null,
      null,
      69,
    ])
  })
})

const day = (n: number) => new Date(Date.UTC(2026, 11, n)).toISOString().slice(0, 10)
function log(
  n: number,
  id: string,
  p: Progress = { rating: '稳定', bpm: 70 },
  mode: Mode = 'bass',
): Entry {
  return { ...makePlan([], mode, day(n)), lesson: id, lessons: { [id]: p } }
}
const lab = (skill: Skill): PracticeStats => ({
  skill,
  correct: skill === 'shape' ? 1 : 4,
  attempts: 4,
  input: 1,
  bars: 1,
  landing: 1,
  played: 2,
})
describe('daily lesson scheduling', () => {
  it('starts from lesson one and ignores other instruments, today and future entries', () => {
    const logs = [log(4, 'b01'), log(3, 'b01'), log(1, 'b01', undefined, 'guitar')]
    const first = journey(logs, 'bass', day(3))
    expect(first).toMatchObject({
      reason: '学习新课',
      recommendation: {
        lesson: { id: 'b01' },
        stable: 0,
        due: Infinity,
        bpm: courses.bass[0]!.bpm,
      },
    })
    expect(journey([], 'guitar', day(3)).recommendation.lesson.id).toBe('g01')
    expect(
      journey([log(1, 'g01', undefined, 'guitar')], 'guitar', day(3)).recommendation.lesson.id,
    ).toBe('g02')
  })
  it('alternates ordinary due reviews with new material and prioritizes the oldest due lesson', () => {
    const logs = [log(2, 'b02'), log(1, 'b01')]
    expect(journey(logs, 'bass', day(3)).recommendation.lesson.id).toBe('b03')
    expect(journey(logs, 'bass', day(4))).toMatchObject({
      reason: '间隔复习',
      recommendation: { lesson: { id: 'b01' }, due: 0, bpm: 74 },
    })
    expect(journey(logs, 'bass', day(5)).recommendation.lesson.id).toBe('b01')
    logs.push(log(5, 'b01'))
    expect(journey(logs, 'bass', day(6)).recommendation.lesson.id).toBe('b03')
    logs.push(log(6, 'b03'))
    expect(journey(logs, 'bass', day(7)).recommendation.lesson.id).toBe('b02')
  })
  it('extends stable intervals through the new year, capping them at 30 days and tempo at 180', () => {
    const history: Entry[] = []
    for (const [i, interval] of [3, 7, 14, 30, 30].entries()) {
      const last = 29 + i
      history.push(log(last, 'b01', { rating: '稳定', bpm: 179 }))
      const next = journey(history, 'bass', day(last + 1)).chapters[0]!
      expect(next).toMatchObject({ stable: i + 1, bpm: 180, due: interval - 1 })
      expect(journey(history, 'bass', day(last + interval)).chapters[0]!.due).toBe(0)
    }
  })
  it('resumes the latest unfinished lesson even if a newer interruption has since been completed', () => {
    const history = [log(1, 'b03', { quiz: 0 }), log(2, 'b04', { quiz: 1 })]
    expect(journey(history, 'bass', day(3)).recommendation.lesson.id).toBe('b04')
    history.push(log(3, 'b04'))
    expect(journey(history, 'bass', day(4))).toMatchObject({
      reason: '继续未完成的课',
      recommendation: { lesson: { id: 'b03' } },
    })
    history.push(log(4, 'b03'))
    expect(journey(history, 'bass', day(5)).recommendation.lesson.id).toBe('b01')
  })
  it('prioritizes a missed quiz or self-rated retry over interrupted and overdue work; recovers after a clean pass', () => {
    const history = [
      log(1, 'b01'),
      log(4, 'b03', { quiz: 0 }),
      log(5, 'b04', { rating: '稳定', missed: true, bpm: 60 }),
    ]
    expect(journey(history, 'bass', day(6))).toMatchObject({
      reason: '上次需要巩固，先慢练',
      recommendation: { lesson: { id: 'b04' }, failed: true, due: 0, bpm: 56 },
    })
    history.push(log(6, 'b04', { rating: '再练', bpm: 37 }))
    expect(journey(history, 'bass', day(7)).recommendation).toMatchObject({
      lesson: { id: 'b04' },
      bpm: 35,
      due: 0,
      failed: true,
    })
    history.push(log(7, 'b04', { rating: '稳定', bpm: 35 }))
    const recovered = journey(history, 'bass', day(8))
    expect(recovered.chapters[3]).toMatchObject({ failed: false, bpm: 39 })
    expect(recovered.recommendation.lesson.id).toBe('b03')
  })
  it('rotates completed material if no new or due lesson remains', () => {
    const all = Object.fromEntries(courses.bass.map(({ id }) => [id, { rating: '稳定' as const }]))
    const history = [{ ...log(1, 'b01'), lessons: all }]
    expect(journey(history, 'bass', day(2))).toMatchObject({
      reason: '轮换巩固',
      recommendation: { due: 2 },
    })
    expect(journey(history, 'bass', day(4)).reason).toBe('间隔复习')
  })
  it('preserves an explicit lesson, legacy daily tasks and manual classic selection', () => {
    const blank = makePlan([], 'bass', day(3))
    const history = [log(1, 'b01')]
    expect(forToday(blank, history)).toMatchObject({ classic: false, chosen: { id: 'b02' } })
    expect(forToday({ ...blank, lesson: 'classic' }, history).classic).toBe(true)
    expect(forToday({ ...blank, done: [1] }, history).classic).toBe(true)
    expect(forToday({ ...blank, rating: '稳定' }, history).classic).toBe(true)
    expect(forToday({ ...blank, lesson: 'b08', done: [1] }, history)).toMatchObject({
      classic: false,
      chosen: { id: 'b08' },
    })
    expect(forToday({ ...blank, lesson: 'g01' }, history).chosen.id).toBe('b02')
    const classic = { ...makePlan([], 'bass', day(1)), done: [1], rating: '稳定' as const }
    const course = { ...log(2, 'b01'), done: [1], unit: classic.unit + 1, rating: '稳定' as const }
    expect(makePlan([classic, course], 'bass', day(3)).unit).toBe(classic.unit + 1)
  })
  it('includes standalone quizzes and jam sessions in daily totals without double-counting dates or reviews', () => {
    expect(
      summary([
        log(1, 'b01', { quiz: 0 }),
        log(1, 'g01', { lab: lab('shape') }, 'guitar'),
        log(2, 'b01', { lab: lab('jam') }),
        log(3, 'b03', { rating: '稳定', missed: true }),
        log(4, 'b04', { rating: '再练', missed: true }),
        log(5, 'b05', {}),
      ]),
    ).toMatchObject({ days: 4, review: 2, tasks: 0 })
  })
})
const skills: Skill[] = ['find', 'shape', 'target', 'jam']
it.each(skills)(
  'requires the corrected quiz, real practice and a sufficient same-skill result for %s',
  (skill) => {
    const result = lab(skill)
    const p: Progress = { quiz: 0, performed: true, lab: result }
    expect(readyToRate(p, skill)).toBe(true)
    expect(readyToRate({ ...p, missed: true }, skill)).toBe(true)
    expect(readyToRate({ ...p, quiz: 1 }, skill)).toBe(false)
    expect(readyToRate({ performed: true, lab: result }, skill)).toBe(false)
    expect(readyToRate({ ...p, performed: false }, skill)).toBe(false)
    expect(readyToRate({ quiz: 0, performed: true }, skill)).toBe(false)
    expect(readyToRate(p, skill === 'jam' ? 'find' : 'jam')).toBe(false)
    if (skill === 'jam') {
      expect(readyToRate({ ...p, lab: { ...result, played: 1 } }, skill)).toBe(false)
      expect(readyToRate({ ...p, lab: { ...result, bars: 0 } }, skill)).toBe(false)
      expect(readyToRate({ ...p, lab: { ...result, correct: 0 } }, skill)).toBe(true)
    } else {
      expect(readyToRate({ ...p, lab: { ...result, correct: result.correct - 1 } }, skill)).toBe(
        false,
      )
    }
  },
)

it('advances from a custom solo starting point while keeping review and pinned tasks', () => {
  const plan = { ...makePlan([], 'bass', day(1)), startAt: 'b13' }
  expect(forToday(plan, []).chosen.id).toBe('b13')
  expect(forToday({ ...plan, lesson: 'b05' }, []).chosen.id).toBe('b05')
  const past = { ...log(1, 'b13'), startAt: 'b13' }
  expect(journey([past], 'bass', day(2)).recommendation.lesson.id).toBe('b14')
  expect(journey([past], 'bass', day(4)).recommendation.lesson.id).toBe('b13')
  expect(journey([past], 'guitar', day(2)).recommendation.lesson.id).toBe('g01')
})
