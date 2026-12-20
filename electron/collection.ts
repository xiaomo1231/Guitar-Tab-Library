import { app, dialog, ipcMain } from 'electron'
import path from 'node:path'
import { createHash } from 'node:crypto'
import { watch, promises as fs, type FSWatcher } from 'node:fs'
import { Worker } from 'node:worker_threads'
import type { Source, Collection } from '../src/practice/catalog'
declare const __INITIAL_MUSIC_DIRS__: string[]
let roots: Source[] | undefined
const file = () => path.join(app.getPath('userData'), 'music-folders.json')
const key = (dir: string) =>
  createHash('sha256').update(path.resolve(dir).toLowerCase()).digest('hex').slice(0, 20)
async function sources() {
  if (roots) return roots
  let dirs: string[] = []
  try {
    dirs = JSON.parse(await fs.readFile(file(), 'utf8'))
  } catch {
    try {
      const old = JSON.parse(
        await fs.readFile(path.join(app.getPath('userData'), 'scores.json'), 'utf8'),
      )
      if (old.root) dirs.push(old.root)
    } catch {
      /* first use */
    }
    dirs.push(...__INITIAL_MUSIC_DIRS__)
  }
  roots = [...new Map(dirs.map((dir) => [key(dir), { dir, id: key(dir) }])).values()]
  return roots
}
export async function collectionPath(rel: string) {
  const m = /^@([a-f0-9]{20})\/(.+)$/u.exec(rel)
  if (!m) return null
  const source = (await sources()).find((s) => s.id === m[1])
  if (
    !source ||
    m[2].includes(':') ||
    !/\.(gp[345x]?|gtp|ptb|musicxml|xml|mxl|mid|midi|kar|pdf|txt|tab|jpe?g|png|gif|bmp|tiff?|webp|mp3|wav|m4a|flac|ogg)$/i.test(
      m[2],
    )
  )
    throw Error('请重新添加谱库文件夹。')
  const root = await fs.realpath(source.dir)
  const full = await fs.realpath(path.resolve(root, m[2]))
  const back = path.relative(root, full)
  if (!back || back === '..' || back.startsWith('..' + path.sep) || path.isAbsolute(back))
    throw Error('路径超出谱库范围。')
  return full
}
let watchers: FSWatcher[] = []
let daily: Promise<unknown> | undefined
let revision = 0
const indexes = new Map<string, Collection>()
const scanning = new Map<string, Promise<void>>()
const pending = new Set<string>()
const warmed = new Set<string>()
function observe(list: Source[]) {
  for (const w of watchers) w.close()
  watchers = []
  for (const { dir, id } of list) {
    try {
      const w = watch(dir, { recursive: true, persistent: false }, () => {
        daily = undefined
        pending.add(id)
        revision++
      })
      w.on('error', () => {
        w.close()
        pending.add(id)
        revision++
      })
      watchers.push(w)
    } catch {
      /* offline drive */
    }
  }
}
function work<T>(list: Source[], isDaily: boolean) {
  return new Promise<T>((resolve, reject) => {
    const worker = new Worker(path.join(__dirname, 'collection.cjs'), {
      workerData: { sources: list, daily: isDaily },
    })
    worker.once('message', resolve)
    worker.once('error', (e) => {
      daily = undefined
      reject(e)
    })
  })
}
async function refresh(s: Source) {
  const cachePath = path.join(app.getPath('userData'), 'music-index-v2-' + s.id + '.json')
  if (!warmed.has(s.id)) {
    warmed.add(s.id)
    try {
      const saved = JSON.parse(await fs.readFile(cachePath, 'utf8')) as Collection
      if (saved.sources[0]?.id === s.id && Array.isArray(saved.pieces) && !indexes.has(s.id)) {
        indexes.set(s.id, saved)
        revision++
      }
    } catch {
      /* cold start */
    }
  }
  const result = await work<Collection>([s], false)
  indexes.set(s.id, result)
  if (!result.warnings.length) {
    try {
      await fs.writeFile(cachePath + '.tmp', JSON.stringify(result))
      await fs.rename(cachePath + '.tmp', cachePath)
    } catch {
      /* usable without persistent cache */
    }
  }
}
ipcMain.handle('music:revision', () => revision)
ipcMain.handle('music:list', async (_e, force: boolean) => {
  const list = await sources()
  if (force || !watchers.length) observe(list)
  if (force) daily = undefined
  for (const s of list) {
    if (!scanning.has(s.id) && (force || !indexes.has(s.id) || pending.has(s.id))) {
      pending.delete(s.id)
      scanning.set(
        s.id,
        refresh(s)
          .catch(() => {
            indexes.set(s.id, { sources: [s], pieces: [], warnings: [s.dir] })
          })
          .finally(() => {
            scanning.delete(s.id)
            revision++
          }),
      )
    }
  }
  return {
    sources: list,
    pieces: list.flatMap((s) => indexes.get(s.id)?.pieces ?? []),
    warnings: list.flatMap((s) => indexes.get(s.id)?.warnings ?? []),
    loading: list.some((s) => scanning.has(s.id)),
  }
})
ipcMain.handle('music:daily', async () => (daily ??= work(await sources(), true)))
ipcMain.handle('music:folders', async (_e, remove?: string) => {
  let list = await sources()
  if (remove) list = list.filter((s) => s.id !== remove)
  else {
    const result = await dialog.showOpenDialog({
      properties: ['openDirectory', 'multiSelections'],
      title: '添加谱库文件夹，可多选',
    })
    if (result.canceled) return false
    for (const dir of result.filePaths) {
      const id = key(dir)
      if (!list.some((s) => s.id === id)) list = [...list, { dir, id }]
    }
  }
  await fs.writeFile(file(), JSON.stringify(list.map((s) => s.dir)))
  roots = list
  observe(list)
  daily = undefined
  revision++
  if (remove && /^[a-f0-9]{20}$/.test(remove)) {
    indexes.delete(remove)
    await scanning.get(remove)
    indexes.delete(remove)
    await fs
      .unlink(path.join(app.getPath('userData'), 'music-index-v2-' + remove + '.json'))
      .catch(() => undefined)
  }
  return true
})
