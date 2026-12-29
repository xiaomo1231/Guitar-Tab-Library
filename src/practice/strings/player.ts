import * as Tone from 'tone'
import { ensureAudio, outputLatencySeconds } from '@/audio/engine'
import type { Cell, Harmony, Played } from './neck'
import type { Mode } from '../plan'
export type Run = {
  mode: Mode
  bpm: number
  chords: Harmony[]
  bars: number
  groove: boolean
  events?: Played[]
  line?: Cell[]
}
export async function ready() {
  await ensureAudio()
  return Tone.getContext().rawContext as AudioContext
}
function tone(
  c: AudioContext,
  bus: GainNode,
  f: number,
  at: number,
  duration: number,
  volume: number,
  kind: OscillatorType = 'sine',
  kick = false,
) {
  const voice = c.createOscillator(),
    env = c.createGain()
  voice.type = kind
  voice.frequency.setValueAtTime(f, at)
  if (kick) voice.frequency.exponentialRampToValueAtTime(48, at + 0.085)
  env.gain.setValueAtTime(0, at)
  env.gain.linearRampToValueAtTime(volume, at + 0.008)
  env.gain.exponentialRampToValueAtTime(0.00001, at + duration)
  voice.connect(env).connect(bus)
  voice.start(at)
  voice.stop(at + duration + 0.01)
}
function note(c: AudioContext, out: GainNode, midi: number, at: number, duration: number) {
  const hz = 440 * 2 ** ((midi - 69) / 12)
  tone(c, out, hz, at, duration, 0.26, 'triangle')
  tone(c, out, hz * 2, at, duration * 0.75, 0.075)
  tone(c, out, hz * 3, at, duration * 0.4, 0.03)
}
export function makeOutput(ctx: AudioContext) {
  const out = ctx.createGain()
  out.connect(ctx.destination)
  return {
    ping: (midi: number) => note(ctx, out, midi, ctx.currentTime + 0.01, 0.85),
    listen: (h: Harmony, pc: number) => {
      const at = ctx.currentTime + 0.025
      const base = h.root < 6 ? 60 + h.root : 48 + h.root
      for (const m of [base, base + (h.minor ? 3 : 4), base + 7])
        tone(ctx, out, 440 * 2 ** ((m - 69) / 12), at, 2.45, 0.12, 'triangle')
      note(ctx, out, base + ((pc - h.root + 12) % 12), at + 0.48, 1.25)
    },
    dispose: () => {
      out.disconnect()
    },
  }
}
/** A single scheduled pass with a four-beat count-in. The UI, click track
 * and timestamped input all follow the same AudioContext, not setInterval. */
export function run(
  ctx: AudioContext,
  config: Run,
  onBeat: (n: number) => void,
  finish: () => void,
) {
  const { bpm, chords, bars, events, line, groove } = config
  const bus = ctx.createGain()
  bus.connect(ctx.destination)
  const period = 60 / bpm,
    delay = outputLatencySeconds(),
    begin = ctx.currentTime + 0.15 + 4 * period
  const beats = line ? line.length : bars * 4
  for (let i = -4; i < beats; i++) {
    const at = begin + i * period
    if (i < 0 || !groove || line)
      tone(ctx, bus, i % 4 === 0 ? 1320 : 880, at, 0.075, i < 0 ? 0.12 : 0.062)
    else {
      if (i % 4 === 0) {
        const chord = chords[(i / 4) % chords.length]!
        const root = chord.root < 6 ? 60 + chord.root : 48 + chord.root
        ;[root, root + (chord.minor ? 3 : 4), root + 7].forEach((m, j) => {
          tone(
            ctx,
            bus,
            440 * 2 ** ((m - 69) / 12),
            at + j * 0.007,
            3.95 * period,
            0.082,
            'triangle',
          )
          tone(
            ctx,
            bus,
            440 * 2 ** ((m - 69) / 12),
            at + 2 * period,
            0.88 * period,
            0.046,
            'triangle',
          )
        })
        if (config.mode === 'guitar') note(ctx, bus, root - 24, at, 1.8 * period)
      }
      if (i % 2 === 0) tone(ctx, bus, 132, at, 0.25, 0.18, 'sine', true)
      else {
        tone(ctx, bus, 190, at, 0.16, 0.068, 'triangle')
        tone(ctx, bus, 2930, at, 0.09, 0.029, 'square')
      }
      for (const off of [0, 0.5]) tone(ctx, bus, 5400, at + period * off, 0.043, 0.021, 'square')
    }
  }
  line?.forEach((c, i) => note(ctx, bus, c.midi, begin + i * period, 0.94 * period))
  events?.forEach((e, i) =>
    note(
      ctx,
      bus,
      e.midi,
      begin + e.beat * period,
      Math.min(1.1, Math.max(0.09, ((events[i + 1]?.beat ?? beats) - e.beat) * period)),
    ),
  )
  const beat = (seconds = ctx.currentTime - delay) => (seconds - begin) / period
  let prev = -6
  const timer = window.setInterval(() => {
    const n = Math.floor(beat())
    if (n !== prev) {
      prev = n
      if (n < beats) onBeat(Math.max(-4, n))
    }
    if (beat() >= beats + 0.18) {
      stop()
      finish()
    }
  }, 24)
  function stop() {
    window.clearInterval(timer)
    bus.disconnect()
  }
  return { stop, beat, beats }
}
