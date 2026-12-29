import type { MixSettings } from '@/songs/singTypes'
import type { RefNote } from '@/songs/singAlong'
import type { PhraseSpan } from './autoLevel'
import type { Track } from './pitchCorrect'
import { processVoice, type VoiceJob, type VoiceReport, type VoiceResult } from './voiceJob'
export { referenceTarget } from './reference'
const cache = new WeakMap<AudioBuffer, Map<string, AudioBuffer>>()
const analyses = new WeakMap<AudioBuffer, Track[]>()
const reports = new WeakMap<AudioBuffer, VoiceReport>()
export function reportFor(out: AudioBuffer | null) {
  return out ? reports.get(out) : undefined
}
export function prepKey(
  m: MixSettings,
  phrases: readonly PhraseSpan[] = [],
  notes: readonly RefNote[] = [],
) {
  const { autoLevel: l, tune: t } = m.vocal
  return JSON.stringify([
    l.on && [l.strength, l.phraseDb, phrases.map((p) => [p.startMs, p.endMs])],
    t.on && [t, t.scale === 'reference' && notes.map((n) => [n.startMs, n.endMs, n.midi])],
  ])
}
export function needsPrep(m: MixSettings) {
  return m.vocal.autoLevel.on || m.vocal.tune.on
}
function execute(
  job: VoiceJob,
  signal?: AbortSignal,
  progress?: (n: number) => void,
): Promise<VoiceResult> {
  if (typeof Worker === 'undefined') return Promise.resolve(processVoice(job, progress))
  return new Promise((resolve, reject) => {
    const worker = new Worker(new URL('./voice.worker.ts', import.meta.url), { type: 'module' })
    const close = () => {
      signal?.removeEventListener('abort', abort)
      worker.terminate()
    }
    function abort() {
      close()
      reject(new DOMException('已取消', 'AbortError'))
    }
    if (signal?.aborted) return abort()
    signal?.addEventListener('abort', abort, { once: true })
    worker.onerror = (e) => {
      close()
      reject(new Error(e.message || '人声处理线程启动失败'))
    }
    worker.onmessage = ({ data }) => {
      if (typeof data.progress === 'number') {
        progress?.(data.progress)
        return
      }
      close()
      if (data.error) reject(new Error(data.error))
      else resolve(data.result)
    }
    try {
      worker.postMessage(
        job,
        job.samples.map((a) => a.buffer as ArrayBuffer),
      )
    } catch (e) {
      close()
      reject(e)
    }
  })
}
export async function prepareVoice(
  voice: AudioBuffer,
  m: MixSettings,
  phrases: readonly PhraseSpan[],
  notes: readonly RefNote[] = [],
  signal?: AbortSignal,
  progress?: (n: number) => void,
) {
  if (!needsPrep(m)) return voice
  const key = prepKey(m, phrases, notes)
  const hit = cache.get(voice)?.get(key)
  if (hit) return hit
  const samples = Array.from({ length: voice.numberOfChannels }, (_, i) =>
    voice.getChannelData(i).slice(),
  )
  const result = await execute(
    {
      samples,
      rate: voice.sampleRate,
      tune: m.vocal.tune,
      level: m.vocal.autoLevel,
      phrases,
      notes,
      tracks: analyses.get(voice),
    },
    signal,
    progress,
  )
  const out = new AudioBuffer({
    length: voice.length,
    sampleRate: voice.sampleRate,
    numberOfChannels: voice.numberOfChannels,
  })
  result.samples.forEach((x, i) => out.copyToChannel(x as Float32Array<ArrayBuffer>, i))
  if (result.tracks.length) analyses.set(voice, result.tracks)
  reports.set(out, result.report)
  const versions = cache.get(voice) ?? new Map<string, AudioBuffer>()
  versions.set(key, out)
  const limit = Math.max(
    1,
    Math.min(4, Math.floor((96 * 1024 ** 2) / (voice.length * 4 * voice.numberOfChannels))),
  )
  while (versions.size > limit) versions.delete(versions.keys().next().value!)
  cache.set(voice, versions)
  return out
}
