import { lessonById } from './stages'
import type { Notebook, StudyState } from './recall'
import { toast } from '@/features/toast/toastStore'
const key = 'groovelab.lessonReview.v1'
export function readBook(): Notebook {
  try {
    const obj: unknown = JSON.parse(localStorage.getItem(key) ?? '{}')
    if (obj && typeof obj === 'object')
      return Object.fromEntries(
        Object.entries(obj).filter(([k, v]) => lessonById(k) && v && typeof v === 'object'),
      )
  } catch {
    /* unavailable */
  }
  return {}
}
export function save(id: string, patch: StudyState) {
  try {
    const all = readBook()
    all[id] = { ...all[id], ...patch }
    localStorage.setItem(key, JSON.stringify(all))
  } catch {
    toast({ title: '浏览器未能保存复习记录', variant: 'warning' })
  }
}
