import { getDb } from '@/infrastructure/db/database'
import { CompositionService } from './courseService'
import { emptyScore } from '@/music/score'
import type { Workbook } from '@/academy/types'

export const freshBook = (): Workbook => ({
  id: 'current',
  title: '我的第一首歌',
  current: 'write01',
  progress: {},
  score: emptyScore({ bars: 8 }),
})
export const AcademyService = {
  async read() {
    const book = await getDb().academy.get('current')
    if (!book) return freshBook()
    if (book.workId && book.published) {
      const c = await CompositionService.get(book.workId)
      if (!c || book.savedKey !== String(c.updatedAt)) book.published = false
    }
    return book
  },
  async store(book: Workbook) {
    await getDb().academy.put(book)
  },
  async publish(book: Workbook, stage: number, label: string) {
    const existing = book.workId ? await CompositionService.get(book.workId) : undefined
    // Never overwrite a version edited independently in the regular studio.
    const same = existing && String(existing.updatedAt) === book.savedKey
    const saved = await CompositionService.save(
      {
        ...(same ? { id: existing.id } : {}),
        title: book.title.trim() || '练习作品',
        score: book.score,
        kind: 'song',
        stage,
        bpm: book.score.bpm,
        steps: book.score.bars * 4,
        cells: [],
      },
      { versionNote: label },
    )
    return { workId: saved.id, savedKey: String(saved.updatedAt), fork: !!existing && !same }
  },
}
