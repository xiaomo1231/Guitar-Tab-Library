import type { MixSettings } from '@/songs/singTypes'
import type { RefNote } from '@/songs/singAlong'
import { rideLevels, type PhraseSpan } from './autoLevel'
import {
  correctPitch,
  emptyStats,
  scalePitchClasses,
  trackPitch,
  type Track,
  type TuneStats,
} from './pitchCorrect'
import { referenceTarget } from './reference'
export interface VoiceJob {
  samples: Float32Array[]
  rate: number
  tune: MixSettings['vocal']['tune']
  level: MixSettings['vocal']['autoLevel']
  phrases: readonly PhraseSpan[]
  notes: readonly RefNote[]
  tracks?: Track[]
}
export interface VoiceReport {
  stats: TuneStats
  pitch: Float64Array
  shifted: Float64Array
  step: number
  offset: number
  peak: number
  clips: number
}
export interface VoiceResult {
  samples: Float32Array[]
  tracks: Track[]
  report: VoiceReport
}
export function processVoice(job: VoiceJob, progress: (n: number) => void = () => {}): VoiceResult {
  const { samples, rate, tune: t, level, phrases, notes } = job
  const stats = emptyStats(),
    tracks: Track[] = []
  const report: VoiceReport = {
    stats,
    pitch: new Float64Array(),
    shifted: new Float64Array(),
    step: 0,
    offset: 0,
    peak: 0,
    clips: 0,
  }
  if (t.on && t.scale === 'reference' && !notes.length)
    throw Error('缺少原唱旋律，请改用「最近的半音」或指定调性。')
  const out = samples.map((x, i) => {
    const tell = (n: number) => progress((i + n) / samples.length)
    for (const a of x) {
      const abs = Math.abs(a)
      report.peak = Math.max(report.peak, abs)
      if (abs >= 0.999) report.clips++
    }
    let y = x
    if (t.on) {
      const track = job.tracks?.[i] ?? trackPitch(x, rate, (n) => tell(n * 0.55))
      tracks.push(track)
      tell(0.55)
      y = correctPitch(x, rate, {
        track,
        amount: t.amount,
        speedMs: t.speedMs,
        stats,
        tolerance: t.tolerance,
        edits: t.edits,
        ...(t.scale === 'key' ? { scale: scalePitchClasses(t.keyTonic, t.mode) } : {}),
        ...(t.scale === 'reference'
          ? { target: referenceTarget(notes, t.gaps), maxShift: t.range }
          : {}),
        progress: (n) => tell(0.55 + 0.23 * n),
      })
      if (!i) {
        report.step = track.hop / rate
        report.offset = (track.centre[0] ?? 0) / rate
        report.pitch = track.midi
        // Re-measure the rendered samples so the graph shows the actual result, including vibrato.
        report.shifted =
          t.amount > 0 || t.edits?.length
            ? trackPitch(y, rate, (n) => tell(0.78 + 0.21 * n)).midi
            : track.midi
      }
    }
    if (level.on && phrases.length)
      y = rideLevels(y, rate, phrases, level.strength, level.phraseDb).samples
    tell(1)
    return y
  })
  return { samples: out, tracks, report }
}
