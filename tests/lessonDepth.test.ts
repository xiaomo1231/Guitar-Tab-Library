import { beforeEach, describe, expect, it } from 'vitest'
import { GrooveLabDB, setDbForTests } from '@/infrastructure/db/database'
import { STAGES, allLessons, lessonById } from '@/course/stages'
import type { LessonBlock } from '@/course/types'
import { THEORY_LEVELS, type TheoryTopic } from '@/drills/levelsP2'
import { RHYTHM_TAP_LEVELS } from '@/drills/levels'
import { generateQuestion, questionKey, tapOnsets } from '@/drills/generators'
import { gradeQuestion } from '@/drills/grading'
import { generateTheoryItem, noteAbove } from '@/drills/theory'
import type { RhythmChoiceQuestion, RhythmPatternQuestion, RhythmTapQuestion } from '@/drills/types'
import { chordNotes } from '@/music/chords'
import { createRng } from '@/music/random'
import { METERS, RHYTHM_PATTERNS, countCells, rhythmPatternById } from '@/music/rhythm'
import { figuresFromOnsets } from '@/widgets/notation/rhythmFigures'
import { CompositionService, CourseService } from '@/services/courseService'
import { DrillService } from '@/services/drillService'
import { lessonText } from '@/services/lessonQAService'

let counter = 0
beforeEach(() => {
  setDbForTests(new GrooveLabDB(`depth-${Date.now()}-${counter++}`))
})

const blocksOf = <T extends LessonBlock['type']>(type: T) => allLessons().flatMap((l) => l.blocks.filter((b): b is Extract<LessonBlock, { type: T }> => b.type === type).map((block) => ({ id: l.id, block })))

describe('lesson depth', () => {
  it('every lesson explains, checks, warns and sums up', () => {
    for (const l of allLessons()) {
      const count = (t: LessonBlock['type']) => l.blocks.filter((b) => b.type === t).length
      expect(count('heading'), l.id).toBeGreaterThanOrEqual(2)
      expect(count('quiz'), l.id).toBeGreaterThanOrEqual(2)
      expect(count('mistakes'), l.id).toBe(1)
      expect(count('recap'), l.id).toBe(1)
      expect(l.blocks.some((b) => b.type === 'drill' && !b.optional), l.id).toBe(true)
      expect(lessonText(l)).toContain('小结')
    }
  })

  it('quizzes have distinct options and a reason', () => {
    for (const { id, block } of blocksOf('quiz')) {
      expect(new Set(block.options).size, `${id} ${block.question}`).toBe(block.options.length)
      expect(block.options.length, `${id} ${block.question}`).toBeGreaterThanOrEqual(2)
      expect(block.why.length).toBeGreaterThan(4)
    }
  })

  it('rhythm examples fit their bar and count out cleanly', () => {
    for (const { id, block } of [...blocksOf('rhythm'), ...blocksOf('quiz').filter((q) => q.block.onsets)]) {
      const meter = block.meter ?? ('beats' in block && block.beats === 3 ? '3/4' : '4/4')
      const cells = countCells(block.onsets!, meter)
      for (const o of block.onsets!) {
        expect(o, id).toBeLessThan(METERS[meter].bar)
        expect(cells.some((c) => Math.abs(c.at - o) < 0.01), `${id} ${o}`).toBe(true)
      }
      const rests = 'rests' in block ? (block.rests ?? []) : []
      for (const r of rests) expect(block.onsets!.some((o) => Math.abs(o - r) < 0.01), `${id} rest on a hit`).toBe(false)
      const drawn = figuresFromOnsets(block.onsets!, METERS[meter].bar, rests).reduce((t, f) => t + f.beats, 0)
      expect(drawn, `${id} bar is full`).toBeCloseTo(METERS[meter].bar, 2)
    }
  })

  it('melodies drawn on a staff keep every note inside its bar', () => {
    for (const { id, block } of blocksOf('listen')) {
      if (!block.staff) continue
      let at = 0
      for (const n of block.notes ?? []) {
        expect((at % 4) + n.beats, `${id} ${block.title}`).toBeLessThanOrEqual(4)
        at += n.beats
      }
    }
  })

  it('spelled-out drills ask for things that exist', () => {
    for (const { id, block } of blocksOf('drill')) {
      for (const step of block.steps ?? []) {
        const module = step.module ?? block.module
        const q = generateQuestion(module, step.level ?? block.level, { seed: 3, variant: step })
        if (step.pattern) {
          expect((q as RhythmPatternQuestion).patternId, id).toBe(step.pattern)
          expect(rhythmPatternById(step.pattern).level, `${id} ${step.pattern}`).toBeLessThanOrEqual(step.level ?? block.level)
        }
        if (step.task) expect((q as RhythmTapQuestion).task).toBe(step.task)
        if (step.bpm) expect((q as RhythmTapQuestion).bpm).toBe(step.bpm)
        if (step.meter) expect((q as RhythmTapQuestion).meter, id).toBe(step.meter)
      }
    }
  })

  it('拍与拍号 no longer asks the same question three times', () => {
    const d1 = lessonById('L0-3')!.blocks.find((b) => b.type === 'drill' && b.id === 'd1')
    if (d1?.type !== 'drill' || !d1.steps) throw new Error('d1 is spelled out')
    expect(d1.count).toBe(8)
    const keys = d1.steps.map((s) => questionKey(generateQuestion('R1', s.level ?? 1, { seed: 1, variant: s })))
    expect(new Set(keys).size).toBe(8)
  })

  it('optional practice never blocks completion, and old lesson ids survive', async () => {
    const lesson = lessonById('L0-3')!
    const required = lesson.blocks.flatMap((b) => (b.type === 'drill' && !b.optional ? [b.id] : []))
    const optional = lesson.blocks.filter((b) => b.type === 'drill' && b.optional)
    expect(optional.length).toBeGreaterThan(0)
    const comp = await CompositionService.save({ title: 't', kind: 'rhythm', lessonId: lesson.id, stage: 0, bpm: 90, steps: 8, cells: [1, 1, 1, 1, null, null, null, null] })
    await CourseService.attachCreation(lesson.id, comp.id)
    for (const id of required) await CourseService.markExercise(lesson.id, id)
    expect((await CourseService.completeIfReady(lesson)).completed).toBe(true)
    for (const [stage, n] of [8, 10, 10, 10, 10, 12].entries()) for (let i = 1; i <= n; i++) expect(STAGES[stage]!.lessons.some((l) => l.id === `L${stage}-${i}`)).toBe(true)
  })
})

describe('richer drills', () => {
  it('tapping varies tempo, meter and task, and a perfect tap scores full marks', () => {
    for (const { level } of RHYTHM_TAP_LEVELS) {
      const seen = new Set<string>()
      for (let seed = 0; seed < 40; seed++) {
        const q = generateQuestion('R1', level, { seed }) as RhythmTapQuestion
        seen.add(questionKey(q)!)
        expect(q.onsets).toEqual(tapOnsets(q.meter, q.task, q.beats / METERS[q.meter].bar))
        expect(Math.max(...q.onsets)).toBeLessThan(q.beats)
        expect(gradeQuestion(q, { kind: 'taps', taps: [...q.onsets] }).credit, q.prompt).toBe(1)
      }
      expect(seen.size, `level ${level}`).toBeGreaterThanOrEqual(5)
    }
  })

  it('rhythm dictation offers one meter and options that sound different', () => {
    for (let level = 1; level <= 5; level++) {
      for (let seed = 0; seed < 60; seed++) {
        const q = generateQuestion('E9', level, { seed }) as RhythmChoiceQuestion
        expect(q.options.length).toBe(4)
        expect(q.options.filter((o) => o.id === q.answer)).toHaveLength(1)
        expect(new Set(q.options.map((o) => JSON.stringify(o.bars))).size).toBe(q.options.length)
        for (const o of q.options) for (const bar of o.bars) expect(Math.max(...bar)).toBeLessThan(q.beatsPerBar)
      }
    }
  })

  it('pattern ids are unique and no two patterns are the same rhythm', () => {
    expect(new Set(RHYTHM_PATTERNS.map((p) => p.id)).size).toBe(RHYTHM_PATTERNS.length)
    const sound = RHYTHM_PATTERNS.map((p) => `${p.meter ?? '4/4'}|${p.onsets.join(',')}|${(p.rests ?? []).join(',')}`)
    expect(sound.filter((x, i) => sound.indexOf(x) !== i)).toEqual([])
  })

  it('every theory topic asks a solvable question with distinct options', () => {
    const topics = new Set<TheoryTopic>(THEORY_LEVELS.flatMap((l) => l.topics))
    expect(topics.size).toBe(12)
    for (const topic of topics) {
      const prompts = new Set<string>()
      for (let seed = 0; seed < 300; seed++) {
        const item = generateTheoryItem(topic, createRng(seed))
        prompts.add(item.prompt)
        const values = item.options.map((o) => o.value)
        expect(values, item.prompt).toContain(item.answer)
        expect(new Set(values).size, item.prompt).toBe(values.length)
        expect(new Set(item.options.map((o) => o.label)).size, item.prompt).toBe(values.length)
        expect(values.length, item.prompt).toBeGreaterThanOrEqual(2)
      }
      expect(prompts.size, topic).toBeGreaterThanOrEqual(8)
    }
  })

  it('chord spelling uses the right letters', () => {
    const PC: Record<string, number> = { C: 0, D: 2, E: 4, F: 5, G: 7, A: 9, B: 11 }
    const pc = (n: string) => (PC[n[0]!]! + (n.match(/♯/g)?.length ?? 0) - (n.match(/♭/g)?.length ?? 0) + 12) % 12
    expect([noteAbove('D', 2, 4), noteAbove('D', 4, 7)]).toEqual(['F♯', 'A'])
    expect(noteAbove('B♭', 2, 3)).toBe('D♭')
    expect(noteAbove('E♭', 4, 6)).toBe('B♭♭')
    for (const root of ['C', 'E♭', 'F♯', 'A']) {
      const want = chordNotes(60 + pc(root), 'dom7').map((m) => m % 12)
      expect([root, noteAbove(root, 2, 4), noteAbove(root, 4, 7), noteAbove(root, 6, 10)].map(pc)).toEqual(want)
    }
  })

  it('a drill does not repeat one of its last questions', async () => {
    const recent: string[] = []
    for (let i = 0; i < 20; i++) {
      const q = await DrillService.nextQuestion('T1', { levelOverride: 1, recent: recent.slice(-6) })
      expect(recent.slice(-6)).not.toContain(questionKey(q))
      recent.push(questionKey(q)!)
    }
  })

  it('lengths no single note can write are tied, not struck again', () => {
    const figs = figuresFromOnsets([0, 2.5], 4)
    expect(figs.map((f) => [f.beats, Boolean(f.tied)])).toEqual([[2, false], [0.5, true], [1.5, false]])
  })
})
