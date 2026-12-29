import type { RefNote } from '@/songs/singAlong'
/** How far around a moment to look for the original's note (singers come in a little early or late), ms. */
const REF_WINDOW_MS = 150

/**
 * Target lookup for "按原唱音高对齐": the original's note sounding within
 * ±150 ms (the one closest to what was sung), moved to the student's own
 * octave. Where the original has no note: leave it, or the nearest semitone.
 */
export function referenceTarget(
  notes: readonly RefNote[],
  gaps: 'keep' | 'nearest',
): (ms: number, centre: number) => number | null {
  const sorted = [...notes].sort((a, b) => a.startMs - b.startMs)
  const starts = sorted.map((n) => n.startMs)
  const longest = sorted.reduce((d, n) => Math.max(d, n.endMs - n.startMs), 0)
  return (ms, centre) => {
    // first note that could still be sounding at ms − window
    let lo = 0
    let hi = starts.length
    while (lo < hi) {
      const mid = (lo + hi) >> 1
      if (starts[mid]! < ms - REF_WINDOW_MS - longest) lo = mid + 1
      else hi = mid
    }
    let best: number | null = null
    for (let i = lo; i < sorted.length && sorted[i]!.startMs <= ms + REF_WINDOW_MS; i++) {
      const n = sorted[i]!
      if (n.endMs < ms - REF_WINDOW_MS) continue
      const folded = n.midi + 12 * Math.round((centre - n.midi) / 12)
      if (best === null || Math.abs(folded - centre) < Math.abs(best - centre)) best = folded
    }
    if (best !== null) return best
    return gaps === 'nearest' ? Math.round(centre) : null
  }
}
