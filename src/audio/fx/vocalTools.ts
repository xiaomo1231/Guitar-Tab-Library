import type { PhraseSpan } from './autoLevel'
// Select the most active vocal stretch, avoiding instrumental intros and solos.
export function activeWindow(samples: Float32Array, rate: number, seconds = 24) {
  const size = Math.min(samples.length, Math.round(seconds * rate))
  const hop = Math.max(1, Math.round(rate * 0.1))
  let sum = 0,
    best = -1,
    start = 0
  for (let i = 0; i < samples.length; i++) {
    const v = samples[i]!
    sum += Math.min(v * v, 0.04)
    if (i >= size) {
      const old = samples[i - size]!
      sum -= Math.min(old * old, 0.04)
    }
    if (i >= size - 1 && ((i + 1 - size) % hop === 0 || i === samples.length - 1) && sum > best) {
      start = i + 1 - size
      best = sum
    }
  }
  return { start: start / rate, end: (start + size) / rate }
}
export function vocalPhrases(x: Float32Array, rate: number): PhraseSpan[] {
  const hop = Math.round(rate * 0.025)
  const frames: number[] = []
  for (let i = 0; i < x.length; i += hop) {
    let power = 0
    for (let j = i; j < Math.min(i + hop, x.length); j++) power += x[j]! ** 2
    frames.push(Math.sqrt(power / hop))
  }
  const sorted = frames.slice().sort((a, b) => a - b)
  const gate = Math.max(
    0.001,
    (sorted[Math.floor(sorted.length * 0.95)] ?? 0) * 0.085,
    (sorted[Math.floor(sorted.length * 0.99)] ?? 0) * 0.035,
  )
  const out: PhraseSpan[] = []
  let from = -1,
    last = -1
  for (let i = 0; i <= frames.length; i++) {
    if ((frames[i] ?? 0) > gate) {
      if (from < 0) from = i
      last = i
    }
    if (from >= 0 && (i === frames.length || i - last >= 10 || i - from >= 320)) {
      if (last - from >= 4)
        out.push({
          startMs: Math.round(((from * hop) / rate) * 1000),
          endMs: Math.round((Math.min(x.length, (last + 1) * hop) / rate) * 1000),
        })
      from = -1
    }
  }
  return out
}
export function align(x: Float32Array, rate: number, ms: number) {
  const n = Math.round((ms * rate) / 1000)
  if (n === 0) return x
  if (n <= -x.length) throw Error('提前量超过了人声时长。')
  const out = new Float32Array(x.length + n)
  out.set(x.subarray(Math.max(0, -n)), Math.max(0, n))
  return out
}
