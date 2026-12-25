import { describe, expect, it } from 'vitest'
import { HitPool, type HitVoice } from '@/audio/hitPool'

/** Behaves like a monophonic Tone.js synth: times must strictly increase. */
function setup() {
  const hits: number[] = []
  const voices: Array<{ disposed: boolean }> = []
  const pool = new HitPool((): HitVoice => {
    let last = -Infinity
    const state = { disposed: false }
    voices.push(state)
    return {
      triggerAttackRelease(_note, _duration, time) {
        if (time <= last) throw new Error('Start time must be strictly greater than previous start time')
        last = time
        hits.push(time)
      },
      dispose() {
        state.disposed = true
      },
    }
  })
  return { pool, hits, voices }
}

describe('HitPool', () => {
  it('plays all eight eighth notes on one voice', () => {
    const { pool, hits, voices } = setup()
    const eighths = Array.from({ length: 8 }, (_, i) => i / 3)
    eighths.forEach((t) => pool.play('A5', 0.04, t))
    expect(hits).toEqual(eighths)
    expect(voices).toHaveLength(1)
  })
  it('keeps hits that coincide with, or come before, hits already scheduled', () => {
    const { pool, hits } = setup()
    ;[0, 4, 0, 0.5, 4].forEach((t) => pool.play('A5', 0.04, t))
    expect(hits).toEqual([0, 4, 0, 0.5, 4])
  })
  it('clear cancels every voice and the pool still plays afterwards', () => {
    const { pool, hits, voices } = setup()
    ;[0, 4, 2].forEach((t) => pool.play('A5', 0.04, t))
    pool.clear()
    expect(voices.every((v) => v.disposed)).toBe(true)
    pool.play('A5', 0.04, 1)
    expect(hits.at(-1)).toBe(1)
  })
})
