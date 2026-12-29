// @vitest-environment node
import 'fake-indexeddb/auto'
import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest'
import { getDb, GrooveLabDB, setDbForTests } from '@/infrastructure/db/database'
import { exportFullBackup, restoreFullBackup } from '@/services/fullBackup'
import { resetAllData } from '@/services/dataService'
import { workshopKey } from '@/widgets/mix/vocalWorkshopSteps'
import { readBook, save } from '@/course/recallStorage'

let index = 0
const storage = new Map<string, string>()
const workshop = JSON.stringify({ step: 'export', done: ['export'] })
const review = 'groovelab.lessonReview.v1'
beforeEach(() => {
  setDbForTests(new GrooveLabDB('study-restore-' + index++))
  storage.clear()
  vi.stubGlobal('localStorage', {
    getItem: (key: string) => storage.get(key) ?? null,
    setItem: (key: string, value: string) => storage.set(key, value),
    removeItem: (key: string) => storage.delete(key),
  })
})
afterEach(() => vi.unstubAllGlobals())

describe('teaching progress in full backup', () => {
  it('restores learning data and resets only portable local progress', async () => {
    save('L0-2', { saved: true, seen: 7, level: 1, due: 25 })
    storage.set(workshopKey, workshop)
    storage.set('device-config', 'not-portable')
    await getDb().table('academy').put({ id: 'workbook' })
    const file = await exportFullBackup('0.38.0')
    expect(await file.text()).not.toContain('not-portable')
    await resetAllData()
    expect(storage.has(review)).toBe(false)
    expect(storage.has(workshopKey)).toBe(false)
    expect(storage.get('device-config')).toBe('not-portable')
    expect(await getDb().table('academy').count()).toBe(0)
    await restoreFullBackup(file)
    expect(storage.get(workshopKey)).toBe(workshop)
    expect(readBook()['L0-2']).toMatchObject({ saved: true, seen: 7, level: 1, due: 25 })
    expect(await getDb().table('academy').count()).toBe(1)
  })
  it('leaves newer local progress and workbook untouched when missing from an old header', async () => {
    const raw = await (await exportFullBackup('0.37.0')).arrayBuffer()
    const header = JSON.parse(new TextDecoder().decode(raw.slice(12)))
    delete header.tables.academy
    delete header.study
    const data = new TextEncoder().encode(JSON.stringify(header))
    new DataView(raw).setUint32(8, data.byteLength, true)
    storage.set(workshopKey, workshop)
    await getDb().table('academy').put({ id: 'workbook' })
    await restoreFullBackup(new Blob([raw.slice(0, 12), data]))
    expect(await getDb().table('academy').count()).toBe(1)
    expect(storage.get(workshopKey)).toBe(workshop)
  })
  it('exports the rest of the backup even if one local progress marker is unreadable', async () => {
    storage.set(review, '{')
    storage.set(workshopKey, workshop)
    const file = await exportFullBackup('0.38.0')
    storage.clear()
    save('L0-2', { level: 3 })
    await restoreFullBackup(file)
    expect(storage.get(workshopKey)).toBe(workshop)
    expect(readBook()['L0-2']?.level).toBe(3)
  })
  it('rolls back partial local and IndexedDB writes on insufficient storage', async () => {
    storage.set(workshopKey, workshop)
    save('L0-2', { level: 2 })
    const file = await exportFullBackup('0.38.0')
    storage.delete(workshopKey)
    save('L0-2', { level: 1 })
    await getDb().table('academy').put({ id: 'previous' })
    vi.spyOn(localStorage, 'setItem').mockImplementation((key, value) => {
      if (key === workshopKey) throw new Error('quota')
      storage.set(key, value)
    })
    await expect(restoreFullBackup(file)).rejects.toThrow('quota')
    expect(readBook()['L0-2']?.level).toBe(1)
    expect(await getDb().table('academy').get('previous')).toBeTruthy()
  })
})
