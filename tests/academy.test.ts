// @vitest-environment node
import 'fake-indexeddb/auto'
import { expect, it } from 'vitest'
import { bandDrill, units } from '@/academy/catalog'
import { earExample } from '@/academy/earExamples'
import { checkDraft } from '@/academy/check'
import { copyBars } from '@/academy/bars'
import { AcademyService, freshBook } from '@/services/academy'
import { CompositionService } from '@/services/courseService'
import { getDb, GrooveLabDB, setDbForTests } from '@/infrastructure/db/database'
import { exportFullBackup, restoreFullBackup } from '@/services/fullBackup'
import { ensureTracks, materialize, arrangementEvents } from '@/music/arrangement'
import { resizeScore, type ScoreNote } from '@/music/score'
it('all 30 units have exercises, a theory quiz, guided practice, comparisons and real checks', () => {
  expect(units).toHaveLength(30)
  expect(new Set(units.map((u) => u.id)).size).toBe(30)
  for (const u of units) {
    expect(u.theory.length).toBeGreaterThanOrEqual(2)
    expect(u.steps.length).toBeGreaterThanOrEqual(4)
    expect(new Set(u.quiz).size).toBe(4)
    expect(earExample(u.id)?.variants.length).toBe(2)
    expect(checkDraft(u.id, freshBook())[0]?.[1]).not.toBe('此课暂不可用')
    expect(
      checkDraft(u.id, freshBook()).every(([pass]) => pass),
      u.id,
    ).toBe(false)
  }
})
it('a workbook can meet every check, starting from note entry through a 140 second arrangement', () => {
  const book = freshBook()
  const s = (book.score = bandDrill())
  const hit = (start: number, midi: number, beats = 1): ScoreNote => ({ start, midi, beats })
  s.melody = [
    hit(0, 60),
    hit(1, 67),
    hit(2, 65, 0.5),
    hit(3.5, 64, 0.5),
    hit(4, 60),
    hit(8, 60),
    hit(9, 67),
    hit(10, 65, 0.5),
    hit(11.5, 64, 0.5),
    hit(12, 67),
    hit(29, 60, 2),
    hit(32, 60),
    hit(61, 60, 2),
  ]
  for (const m of s.melody.slice(0, 4)) m.lyric = '啊'
  s.chords[2]!.bass = 1
  s.chords[8]!.quality = 'add9'
  book.workId = 'test'
  book.published = true
  const pass = (id: string) =>
    expect(
      checkDraft(id, book).filter(([p]) => !p),
      id,
    ).toEqual([])
  for (const u of units.slice(0, 12)) pass(u.id)
  s.sections = [
    { start: 0, bars: 8, label: 'verse', energy: 1, off: ['guitar'] },
    { start: 8, bars: 8, label: 'chorus', energy: 3 },
  ]
  s.tracks = ensureTracks(s).map((t) => materialize(s, { ...t, mute: false }))
  for (const t of s.tracks) {
    if (t.kind === 'bass')
      t.notes = [hit(0, 36), hit(15.5, 35, 0.5), hit(16, 36), hit(26, 48, 0.5), hit(28, 36)]
    if (t.kind === 'drums') t.notes = [hit(0, 36, 0.25), hit(31, 38, 0.25), hit(32, 49, 0.25)]
    if (t.kind === 'guitar') {
      t.pan = -0.3
      t.pattern = 'offbeat'
      t.notes = [hit(34, 55, 0.5)]
    }
    if (t.kind === 'keys') {
      t.pan = 0.3
      t.notes = [hit(0, 60, 4)]
    }
  }
  book.progress.band01 = { note: '鼓推副歌' }
  for (const u of units.slice(12, 24)) pass(u.id)
  let full = resizeScore(s, 56)
  for (const [from, len, to] of [
    [1, 16, 17],
    [1, 8, 33],
    [9, 8, 41],
    [9, 8, 49],
  ] as const)
    full = copyBars(full, from, len, to)
  full.sections!.find((v) => v.start === 32)!.label = 'bridge'
  full.sections!.find((v) => v.start === 48)!.label = 'outro'
  full.melody.find((v) => v.start === 128)!.midi = 64
  expect(arrangementEvents(full).length).toBeGreaterThan(30)
  book.score = full
  book.progress.final06 = { note: '第 56 小节落稳' }
  book.exports = ['mid', 'musicxml', 'wav']
  for (const u of units.slice(24)) pass(u.id)
})
it('keeps a workbook through backup and forks if edited outside the lesson', async () => {
  setDbForTests(new GrooveLabDB('academy' + Date.now()))
  const book = freshBook()
  book.score = bandDrill()
  book.current = 'band04'
  book.progress.band04 = { note: '第八小节过门', done: 123 }
  const saved = await AcademyService.publish(book, 0, 'demo')
  Object.assign(book, { workId: saved.workId, savedKey: saved.savedKey, published: true })
  await AcademyService.store(book)
  const backup = await exportFullBackup('0.38.0')
  await getDb().academy.clear()
  await restoreFullBackup(backup)
  expect(await AcademyService.read()).toEqual(book)
  await getDb().compositions.update(saved.workId, { title: '另外的修改', updatedAt: 123 })
  expect((await AcademyService.read()).published).toBe(false)
  const copy = await AcademyService.publish(book, 0, 'demo')
  expect(copy.workId).not.toBe(saved.workId)
  expect((await CompositionService.get(saved.workId))?.title).toBe('另外的修改')
})
