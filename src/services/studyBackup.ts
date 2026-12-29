// Only these two lesson counters are portable. Other local settings, device IDs
// and secrets must never be exported or changed by a file supplied by a user.
export const studyKeys = ['groovelab.lessonReview.v1', 'groovelab.vocal-workshop.1'] as const
type StudyKey = (typeof studyKeys)[number]
export type StudyBackup = Partial<Record<StudyKey, string | null>>

function validPayload(value: string) {
  try {
    const parsed: unknown = JSON.parse(value)
    return parsed !== null && typeof parsed === 'object' && !Array.isArray(parsed)
  } catch {
    return false
  }
}

export function readStudyBackup(exporting = false): StudyBackup | undefined {
  try {
    if (typeof localStorage === 'undefined') return undefined
    const snapshot: StudyBackup = {}
    for (const key of studyKeys) {
      const value = localStorage.getItem(key)
      // An unreadable auxiliary progress marker must not make the whole backup unusable.
      if (!exporting || value === null || validPayload(value)) snapshot[key] = value
    }
    return snapshot
  } catch {
    // A browser may not grant access to localStorage even with IndexedDB available.
    return undefined
  }
}

function put(key: StudyKey, value: string | null) {
  if (value === null) localStorage.removeItem(key)
  else localStorage.setItem(key, value)
}

/** If the local write or the IndexedDB commit fails, return both stores to the previous state. */
export function applyStudyBackup(patch: StudyBackup | undefined) {
  if (!patch) return
  const keys = studyKeys.filter((key) => Object.hasOwn(patch, key))
  if (!keys.length) return
  const previous = readStudyBackup()
  if (!previous) throw new Error('无法访问本机教学进度，请允许本地存储后再恢复。')
  const changed: StudyKey[] = []
  function undo() {
    for (const key of changed.reverse()) put(key, previous![key] ?? null)
  }
  try {
    for (const key of keys) {
      const value = patch[key]
      if (value === previous[key]) continue
      if (value !== null && (typeof value !== 'string' || !validPayload(value)))
        throw new Error('备份中的教学进度无效。')
      put(key, value)
      changed.push(key)
    }
  } catch (error) {
    undo()
    throw error
  }
  return undo
}

export async function resetWithStudyProgress(reset: () => Promise<void>) {
  const stored = readStudyBackup()
  const undo = stored
    ? applyStudyBackup(Object.fromEntries(studyKeys.map((k) => [k, null])))
    : undefined
  try {
    await reset()
  } catch (error) {
    undo?.()
    throw error
  }
}
