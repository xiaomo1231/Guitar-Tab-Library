// @vitest-environment node
import 'fake-indexeddb/auto'
import Dexie from 'dexie'
import { it, expect } from 'vitest'
import { GrooveLabDB, setDbForTests } from '@/infrastructure/db/database'
import { exportFullBackup, restoreFullBackup } from '@/services/fullBackup'
import { makePlan, summary, minutes } from '@/practice/plan'
import { identify, groupPages } from '@/practice/catalog'
it('isolates instruments, repeats weak points and lowers tempo', () => {
  const first = makePlan([], 'bass', '2026-12-30')
  first.done = [1, 2]
  first.wrong = true
  first.rating = '再练'
  const next = makePlan([first], 'bass', '2026-12-31')
  expect(next).toMatchObject({ unit: 9, topic: 0, tempo: 56 })
  expect(makePlan([first], 'guitar', '2026-12-31')).toMatchObject({ tempo: 60, day: 1 })
  first.rating = '稳定'
  first.wrong = false
  expect(makePlan([first], 'bass', '2027-01-01')).toMatchObject({ unit: 10, topic: 1 })
})
it('only advances confirmed guitar days and counts shared dates once', () => {
  const g = makePlan([], 'guitar', '2026-12-31')
  const b = makePlan([], 'bass', g.date)
  g.done = [1]
  b.seconds[0] = 72
  expect(makePlan([g], 'guitar', '2027-01-01').day).toBe(1)
  g.attempted = true
  expect(makePlan([g], 'guitar', '2027-01-01').day).toBe(2)
  expect(summary([g, b])).toMatchObject({ days: 1, seconds: 72, tasks: 1 })
  for (const n of [15, 30, 45, 60]) expect(minutes(n).reduce((a, b) => a + b)).toBe(n)
})
it('recognizes both layouts without indexing scripts and drafts', () => {
  expect(identify('Beyond/冲开一切/贝斯/冲开一切 贝斯 五弦.musicxml', '')).toMatchObject({
    artist: 'Beyond',
    title: '冲开一切',
    part: '贝斯',
  })
  expect(identify('1-华语/乐队组合/Beyond/光辉岁月.gp5', '')).toMatchObject({
    artist: 'Beyond',
    title: '光辉岁月',
  })
  expect(identify('Artist - Song.gp', '')).toMatchObject({ artist: 'Artist', title: 'Song' })
  for (const s of [
    '_工具/a.jpg',
    'A/b/_扒谱进度/x.txt',
    'a.py',
    'A/B/截图/_crop/页-2.png',
    'x.musicxml.bak',
  ])
    expect(identify(s, '')).toBeNull()
  const rows = [10, 2, 1].map((x) => identify('Beyond/光辉岁月/电吉他/截图/页-' + x + '.png', '')!)
  const pages = groupPages(rows)
  expect(pages).toHaveLength(1)
  expect(pages[0].pages?.[1]).toContain('页-2.png')
})
it('restores session and recordings together', async () => {
  const db = new GrooveLabDB('practice-test')
  setDbForTests(db)
  await db.profile.put({ id: 'me', displayName: 'test', createdAt: 1 } as never)
  const p = makePlan([], 'bass')
  await db.practice.put(p)
  await db.practiceAudio.put({ id: 'test', session: p.id, blob: new Blob(['hello']) })
  const backup = await exportFullBackup('0.34.0')
  await db.practice.clear()
  await db.practiceAudio.clear()
  await restoreFullBackup(backup)
  expect(await db.practice.get(p.id)).toEqual(p)
  expect(await (await db.practiceAudio.get('test'))!.blob.text()).toBe('hello')
})

it('adds the practice tables without replacing earlier learner data', async () => {
  const name = 'upgrade-v14'
  const old = new Dexie(name)
  old.version(14).stores({ profile: 'id', pitchLogs: 'id, at' })
  await old.table('profile').put({ id: 'me', xp: 184, instrument: 'guitar' })
  await old.table('pitchLogs').put({ id: 'sample', at: 34 })
  old.close()
  const db = new GrooveLabDB(name)
  expect((await db.profile.get('me'))?.xp).toBe(184)
  expect(await db.pitchLogs.count()).toBe(1)
  expect(await db.practice.count()).toBe(0)
  expect(await db.practiceAudio.count()).toBe(0)
  db.close()
})
it('keeps independent lessons under a teacher separate', () => {
  const music = identify('_教程与练习/老师/课件/02 节奏.gp', '')
  expect(music).toMatchObject({ title: '02 节奏', artist: '老师' })
})
