import { getDb } from '@/infrastructure/db/database'
import { localDateKey } from '@/services/progressRules'
import { makePlan, type Entry, type Mode, type Target } from './plan'
import { liveQuery } from 'dexie'
import { useEffect, useState } from 'react'
import { toast } from '@/features/toast/toastStore'
export function selected(): Mode {
  return localStorage.getItem('practice:mode') === 'guitar' ? 'guitar' : 'bass'
}
export function fail(e: unknown) {
  toast({ title: '操作未完成', description: String(e), variant: 'error' })
}
export function useJournal() {
  const [logs, set] = useState<Entry[]>()
  useEffect(() => {
    const sub = liveQuery(() => getDb().practice.orderBy('date').reverse().toArray()).subscribe({
      next: set,
      error: fail,
    })
    return () => sub.unsubscribe()
  }, [])
  return logs
}
export async function update(
  mode: Mode,
  patch: Partial<Entry> | ((p: Entry) => Partial<Entry>),
  date = localDateKey(),
) {
  const db = getDb()
  return db.transaction('rw', db.practice, async () => {
    const p =
      (await db.practice.get(mode + date)) ?? makePlan(await db.practice.toArray(), mode, date)
    const entry = { ...p, ...(typeof patch === 'function' ? patch(p) : patch) }
    await db.practice.put(entry)
    return entry
  })
}
export async function assign(target: Target, mode = selected()) {
  await update(mode, (p) => ({
    target,
    done: p.target?.url === target.url ? p.done : p.done.filter((i) => i !== 4),
    songBpm: p.target?.url === target.url ? p.songBpm : undefined,
  }))
  localStorage.setItem('practice:mode', mode)
  toast({
    title: '已加入' + (mode === 'bass' ? '贝斯' : '吉他') + '练曲',
    description: target.title,
  })
}
