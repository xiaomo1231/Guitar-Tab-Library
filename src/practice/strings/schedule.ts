import type { Entry, Mode } from '../plan'
import { bassLessons } from './bass'
import { guitarLessons } from './guitar'
import type { Skill, ScaleId } from './types'
import type { Changes, Played } from './neck'

export const courses = { bass: bassLessons, guitar: guitarLessons }
export interface PracticeStats {
  skill: Skill
  correct: number
  attempts: number
  input: number
  bars: number
  landing: number
  played: number
  detail?: string
  clip?: {
    events: Played[]
    bars: number
    root: number
    scale: ScaleId
    changes: Changes
    drums: boolean
  }
}
export interface Progress {
  quiz?: number
  missed?: boolean
  lab?: PracticeStats
  performed?: boolean
  rating?: '稳定' | '再练'
  bpm?: number
  note?: string
}
export function lessonById(mode: Mode, id?: string) {
  return courses[mode].find((l) => l.id === id)
}
const day = (date: string) => Date.parse(date) / 86400000
/** A lesson links to the ear exercise most relevant to its instrument task. */
const theoryByLesson: Record<string, string> = {
  b01: 'L0-2',
  b02: 'L0-2',
  b03: 'L0-2',
  b04: 'L0-2',
  b05: 'L1-6',
  b06: 'L1-9',
  b07: 'L1-9',
  b08: 'L1-9',
  b09: 'L1-9',
  b10: 'L1-6',
  b11: 'L1-6',
  b12: 'L3-4',
  b13: 'L2-6',
  b14: 'L2-1',
  b15: 'L3-4',
  b16: 'L5-3',
  b17: 'L1-6',
  b18: 'L1-7',
  b19: 'L1-13',
  b20: 'L5-3',
  g01: 'L2-6',
  g02: 'L2-1',
  g03: 'L5-3',
  g04: 'L5-3',
  g05: 'L0-2',
  g06: 'L0-2',
  g07: 'L5-3',
  g08: 'L5-3',
  g09: 'L0-2',
  g10: 'L1-6',
  g11: 'L1-6',
  g12: 'L1-7',
  g13: 'L1-9',
  g14: 'L1-6',
  g15: 'L2-1',
  g16: 'L5-3',
}
export function theoryLink(mode: Mode, lesson: string) {
  return (
    '/course?instrument=' +
    mode +
    '&topic=' +
    theoryByLesson[lesson] +
    '&from=' +
    lesson +
    '#improv'
  )
}
export function journey(logs: Entry[], mode: Mode, date: string, startAt?: string) {
  const past = logs
    .filter((x) => x.mode === mode && x.date < date && x.lessons)
    .sort((a, b) => b.date.localeCompare(a.date))
  const chapters = courses[mode].map((lesson) => {
    const history = past.filter((e) => e.lessons?.[lesson.id]?.rating)
    const previous = history[0]?.lessons?.[lesson.id]
    const failed = previous?.rating === '再练' || !!previous?.missed
    const stable = history.filter((e) => e.lessons?.[lesson.id]?.rating === '稳定').length
    const interval = failed ? 1 : [3, 7, 14, 30][Math.min(3, Math.max(0, stable - 1))]!
    const due = previous ? day(history[0]!.date) + interval - day(date) : Infinity
    const bpm = previous?.bpm
      ? Math.max(35, Math.min(180, previous.bpm + (failed ? -4 : 4)))
      : lesson.bpm
    return { lesson, previous, previousDate: history[0]?.date, stable, due, failed, bpm }
  })
  const unfinished = past.find(
    (e) =>
      e.lesson &&
      e.lessons?.[e.lesson] &&
      !e.lessons[e.lesson]?.rating &&
      !past.some((later) => later.date > e.date && later.lessons?.[e.lesson!]?.rating),
  )
  const resume = unfinished && chapters.find((c) => c.lesson.id === unfinished.lesson)
  const review = chapters
    .filter((c) => c.due <= 0)
    .sort((a, b) => Number(b.failed) - Number(a.failed) || a.due - b.due)
  const start =
    startAt ??
    logs
      .filter((x) => x.mode === mode && x.date < date && !!x.startAt)
      .sort((a, b) => b.date.localeCompare(a.date))[0]?.startAt
  const first = Math.max(
    0,
    chapters.findIndex((c) => c.lesson.id === start),
  )
  const fresh = [...chapters.slice(first), ...chapters.slice(0, first)].find((c) => !c.previous)
  // Keep a new unit between ordinary spaced reviews. Errors take priority.
  const last = past.find((e) => e.lesson && e.lessons?.[e.lesson]?.rating)
  const reviewed = last && past.some((e) => e.date < last.date && e.lessons?.[last.lesson!]?.rating)
  const recommendation =
    review.find((c) => c.failed) ??
    resume ??
    (!reviewed ? review[0] : undefined) ??
    fresh ??
    review[0] ??
    [...chapters].sort((a, b) => a.due - b.due)[0]!
  const reason = recommendation.failed
    ? '上次需要巩固，先慢练'
    : recommendation === resume
      ? '继续未完成的课'
      : recommendation.due <= 0
        ? '间隔复习'
        : recommendation.previous
          ? '轮换巩固'
          : '学习新课'
  return { chapters, recommendation, reason, first }
}
export function forToday(p: Entry, history: Entry[]) {
  const route = journey(history, p.mode, p.date, p.startAt)
  const chosen = lessonById(p.mode, p.lesson) ?? route.recommendation.lesson
  const classic = p.lesson === 'classic' || (!p.lesson && (p.done.includes(1) || !!p.rating))
  return { ...route, chosen, classic }
}
export function readyToRate(p: Progress, skill: Skill) {
  return (
    p.quiz === 0 &&
    !!p.performed &&
    p.lab?.skill === skill &&
    (skill === 'jam'
      ? p.lab.played >= 2 && p.lab.bars >= 1
      : p.lab.correct >= (skill === 'shape' ? 1 : 4))
  )
}
