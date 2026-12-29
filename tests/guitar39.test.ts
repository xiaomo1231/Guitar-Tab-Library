import { describe, expect, it } from 'vitest'
import { guitarLessons } from '@/practice/strings/guitar'
import { shape, shapeCount, skills, changes, scaleMap, stringsOf } from '@/practice/strings/neck'
import { ALL_UNITS } from '@/guitar/units'
import { pentatonicBox, noteQuiz, tabMidi } from '@/guitar/scales'

const tuning = [40, 45, 50, 55, 59, 64]

describe('吉他课程和专项练习', () => {
  it('每个单元都能回到对应的完整课程和有效的练习预设', () => {
    expect(guitarLessons).toHaveLength(16)
    expect(guitarLessons.map((t) => t.unit)).toEqual(ALL_UNITS.map((u) => u.id))
    expect(new Set(guitarLessons.map((t) => t.skill))).toEqual(new Set(Object.keys(skills)))
    guitarLessons.forEach((t, i) => {
      expect(t.id).toBe('g' + String(i + 1).padStart(2, '0'))
      expect(Number.isInteger(t.root)).toBe(true)
      expect(t.root).toBeGreaterThanOrEqual(0)
      expect(t.root).toBeLessThan(12)
      expect(scaleMap[t.scale]).toBeDefined()
      expect(skills[t.skill]).toBeDefined()
      expect(Number.isInteger(t.position)).toBe(true)
      expect(t.position).toBeGreaterThanOrEqual(0)
      expect(t.position).toBeLessThan(shapeCount(t.scale))
      expect(t.bpm).toBeGreaterThanOrEqual(40)
      expect(t.bpm).toBeLessThanOrEqual(160)
      expect(t.minutes).toBeGreaterThan(0)
      expect(t.theory.length).toBeGreaterThanOrEqual(2)
      expect(t.steps.length).toBeGreaterThanOrEqual(4)
      expect(t.quiz).toHaveLength(4)
      expect(t.quiz[1]).not.toBe(t.quiz[2])
      for (const content of [
        t.title,
        t.goal,
        ...t.theory,
        ...t.steps,
        t.listen,
        t.fix,
        t.task,
        ...t.quiz,
      ])
        expect(content.trim().length).toBeGreaterThan(0)
      const box = shape('guitar', false, t.root, t.scale, t.position, false)
      expect(box.lo).toBeGreaterThanOrEqual(0)
      expect(box.hi).toBeLessThanOrEqual(24)
    })
  })

  it('五型在两套指板上弦号、品位和实际音高一致，包括跨 B 弦', () => {
    expect(stringsOf('guitar', false)).toEqual([...tuning].reverse())
    for (let p = 0; p < 5; p++) {
      const classic = pentatonicBox(9, p + 1, tuning)
      const next = shape('guitar', false, 9, 'minor5', p, false)
      expect(next.main).toEqual(
        classic.map((n) => ({ row: 5 - n.string, fret: n.fret, midi: tabMidi(n, tuning) })),
      )
    }
    expect(shape('guitar', false, 0, 'major5', 0, false).main).toEqual(
      shape('guitar', false, 9, 'minor5', 1, false).main,
    )
  })

  it('落点课的三音都能跟实际和声对上，明确五声中缺少 F、B', () => {
    const lesson = guitarLessons.find((t) => t.unit === 'L7')!
    const progression = changes(lesson.root, lesson.scale, 'four')
    expect(progression.map((h) => h.name)).toEqual(['Am', 'F', 'C', 'G'])
    expect(progression.map((h) => h.pcs[1])).toEqual([0, 9, 4, 11])
    const five = scaleMap.minor5.steps.map((n) => (n + lesson.root) % 12)
    const natural = scaleMap[lesson.scale].steps.map((n) => (n + lesson.root) % 12)
    expect(natural.filter((pc) => !five.includes(pc))).toEqual([11, 5])
  })

  it('找音出题可复现，相邻题不重复音名，限弦生效', () => {
    const questions = noteQuiz(40, tuning, 99, [0, 1])
    expect(questions).toHaveLength(40)
    expect(questions).toEqual(noteQuiz(40, tuning, 99, [0, 1]))
    questions.forEach((q, i) => {
      expect([0, 1]).toContain(q.string)
      expect(q.name).not.toBe(questions[i - 1]?.name)
      expect(tabMidi(q, tuning)).toBe(q.midi)
    })
  })
})
