import type { Score } from '@/music/score'

interface Span {
  /** All coordinates are zero-based bars. */
  source: number
  bars: number
  target: number
}

function startBar(score: Score, first: number, count: number, name: string): number {
  if (!Number.isSafeInteger(first) || first < 1 || !Number.isSafeInteger(count) || count < 1) {
    throw new Error('小节号和小节数都要填从 1 开始的整数。')
  }
  if (first > score.bars || count > score.bars - first + 1) {
    throw new Error(name + '超出当前的 ' + score.bars + ' 小节，请先调整总小节数或缩短选区。')
  }
  return first - 1
}

// Intersect each original event with half-open source windows. A long held
// note or chord may supply a fragment on both sides of a pasted region.
function project<T extends { start: number }, K extends 'beats' | 'bars'>(
  items: (T & Record<K, number>)[],
  spans: Span[],
  length: K,
  units: number,
): (T & Record<K, number>)[] {
  const out: (T & Record<K, number>)[] = []
  for (const { source, bars, target } of spans) {
    if (!bars) continue
    const left = source * units,
      right = left + bars * units
    for (const item of items) {
      const start = Math.max(left, item.start)
      const end = Math.min(right, item.start + item[length])
      if (end > start)
        out.push({ ...item, start: start + (target - source) * units, [length]: end - start })
    }
  }
  return out.sort((a, b) => a.start - b.start)
}

function render(score: Score, bars: number, spans: Span[]): Score {
  const out = structuredClone(score)
  out.bars = bars
  out.melody = project(score.melody, spans, 'beats', score.beatsPerBar)
  out.chords = project(score.chords, spans, 'beats', score.beatsPerBar)
  if (score.sections) {
    out.sections = project(score.sections, spans, 'bars', 1).map((s) =>
      s.off ? { ...s, off: [...s.off] } : s,
    )
  }
  for (const track of out.tracks ?? []) {
    if (track.source === 'manual')
      track.notes = project(track.notes, spans, 'beats', score.beatsPerBar)
  }
  return out
}

/** First bar and length are one-based. Shift the excerpt to beat zero. */
export function excerpt(score: Score, from: number, count: number): Score {
  const source = startBar(score, from, count, '选段')
  return render(score, count, [{ source, bars: count, target: 0 }])
}

/** Replace existing bars, reading every part from the same immutable input. */
export function copyBars(score: Score, from: number, count: number, to: number): Score {
  const source = startBar(score, from, count, '原段落')
  const target = startBar(score, to, count, '目标段落')
  if (source === target) return structuredClone(score)
  const tail = target + count
  return render(score, score.bars, [
    { source: 0, bars: target, target: 0 },
    { source, bars: count, target },
    { source: tail, bars: score.bars - tail, target: tail },
  ])
}
