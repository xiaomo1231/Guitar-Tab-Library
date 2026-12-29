import { describe, it, expect } from 'vitest'
import { allLessons, lessonById } from '@/course/stages'
import { recallCards, review, matches, isDue } from '@/course/recall'

describe('lesson recall', () => {
  it('has a unique prompt, a practical check and a related lesson for each ID', () => {
    const lessons = allLessons()
    expect(new Set(Object.values(recallCards).map((x) => x[0])).size).toBe(lessons.length)
    for (const lesson of lessons) {
      const [q, a, x, related] = recallCards[lesson.id]!
      expect(q).toContain('？')
      expect(a.length).toBeGreaterThan(10)
      expect(x.length).toBeGreaterThan(10)
      expect(related).not.toBe(lesson.id)
      expect(lessonById(related)).toBeDefined()
    }
  })
  it('searches by alias, summary, words or practical prompts', () => {
    expect(matches(lessonById('L5-3')!, 'BASS 底鼓')).toBe(true)
    expect(matches(lessonById('L0-2')!, '贝司 12')).toBe(true)
    expect(matches(lessonById('L0-2')!, '不存在的和声')).toBe(false)
    expect(matches(lessonById('L3-7')!, 'hook')).toBe(true)
  })
  it('reviews after a day, reschedules an early miss, preserves bookmarks and limits intervals', () => {
    const now = 1000000,
      day = 86400000
    expect(isDue(undefined, now, now + day - 1)).toBe(false)
    expect(isDue(undefined, now, now + day)).toBe(true)
    const miss = review({ saved: true, level: 2 }, false, now)
    expect(isDue(miss, 1, now + 599999)).toBe(false)
    expect(isDue(miss, 1, now + 600000)).toBe(true)
    let s = miss
    for (const days of [1, 3, 7, 14, 30, 30]) {
      s = review(s, true, now)
      expect(s.saved).toBe(true)
      expect(s.due).toBe(now + days * day)
    }
  })
})
