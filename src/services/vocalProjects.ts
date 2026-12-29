import { analyzeReference } from '@/audio/pitch/referenceCurve'
import { notesOf, type RefNote } from '@/songs/singAlong'
import { getDb } from '@/infrastructure/db/database'
import type { MixSettings } from '@/songs/singTypes'
import { DEFAULT_MIX, cloneMix, clampMix } from '@/songs/mixPresets'
import { align, vocalPhrases } from '@/audio/fx/vocalTools'
export interface VocalProject {
  id: string
  updated: number
  title: string
  name: string
  raw: Blob
  backing?: Blob
  backingName?: string
  guide?: { name: string; audio: Blob; notes: RefNote[]; method: string }
  mix: MixSettings
  bpm: number
  offset: number
  snapshots: { name: string; mix: MixSettings }[]
}
export function firstMix() {
  const m = cloneMix(DEFAULT_MIX)
  m.vocal.tune = { ...m.vocal.tune, on: true, amount: 0.72, speedMs: 68, tolerance: 8 }
  m.vocal.autoLevel = { on: true, strength: 0.42, phraseDb: {} }
  m.vocal.reverb.mix = 0.095
  m.vocal.reverb.decay = 1.35
  m.master.targetLufs = -16
  m.master.ceilingDb = -1
  m.master.limiter = true
  return m
}
export async function decodeTrack(blob: Blob, mono: boolean) {
  if (!blob.size || blob.size > 512 * 1024 * 1024) throw Error('音频为空或超过 512 MB。')
  const ctx = new OfflineAudioContext(1, 1, 44100)
  const b = await ctx.decodeAudioData(await blob.arrayBuffer()).catch(() => {
    throw Error('无法解码音频。请检查文件，或换成 WAV、MP3、FLAC 或 M4A。')
  })
  if (b.duration < 0.08 || b.duration > 1200) throw Error('请使用 0.08 秒到 20 分钟内的素材。')
  if (!mono) {
    if (b.numberOfChannels <= 2) return b
    throw Error('伴奏请用单声道或立体声文件。')
  }
  const buf = ctx.createBuffer(1, b.length, b.sampleRate)
  const out = buf.getChannelData(0)
  let power = 0,
    bestPower = 0,
    best = 0
  for (let j = 0; j < b.numberOfChannels; j++) {
    const x = b.getChannelData(j)
    let sum = 0
    for (let k = 0; k < x.length; k++) {
      out[k] += x[k] / b.numberOfChannels
      sum += x[k] * x[k]
    }
    if (sum > bestPower) {
      bestPower = sum
      best = j
    }
  }
  for (const v of out) power += v * v
  if (power < bestPower * 0.14) out.set(b.getChannelData(best))
  if (!bestPower || !out.every(Number.isFinite)) throw Error('人声轨中没有有效信号，请检查输入。')
  return buf
}
export function prepareTimeline(b: AudioBuffer, offset: number) {
  const x = align(b.getChannelData(0), b.sampleRate, offset)
  const buffer = offset
    ? new AudioBuffer({ numberOfChannels: 1, length: x.length, sampleRate: b.sampleRate })
    : b
  if (offset) buffer.getChannelData(0).set(x)
  return { buffer, phrases: vocalPhrases(x, b.sampleRate) }
}
export function moveTimeline(mix: MixSettings, ms: number) {
  const m = cloneMix(mix)
  if (m.vocal.tune.edits)
    m.vocal.tune.edits = m.vocal.tune.edits
      .map((e) => ({ ...e, startMs: Math.max(0, e.startMs + ms), endMs: e.endMs + ms }))
      .filter((e) => e.endMs > e.startMs)
  return m
}
export const VocalProjects = {
  async list() {
    return getDb().vocalProjects.orderBy('updated').reverse().toArray()
  },
  async recent() {
    const db = getDb()
    const takes = await db.singTakes.orderBy('createdAt').reverse().limit(40).toArray()
    const clips = await db.practiceAudio.orderBy(':id').reverse().limit(30).toArray()
    return [
      ...takes
        .filter((t) => t.audio)
        .map((t) => ({
          blob: t.audio!,
          name:
            (t.phrase < 0 ? '跟唱完整版' : '跟唱第 ' + (t.phrase + 1) + ' 句') +
            ' · ' +
            new Date(t.createdAt).toLocaleString('zh-CN'),
        })),
      ...clips.map((t) => ({
        blob: t.blob,
        name: '练习录音 · ' + t.session + ' · ' + t.id.slice(-6),
      })),
    ]
  },
  async save(p: VocalProject) {
    return getDb().vocalProjects.put({ ...p, mix: clampMix(p.mix) })
  },
  async remove(id: string) {
    await getDb().vocalProjects.delete(id)
  },
}

export async function readGuide(file: File, progress: (value: number) => void) {
  const audio = new Blob([await file.arrayBuffer()], { type: file.type })
  const b = await decodeTrack(audio, true)
  const ctx = new OfflineAudioContext(1, Math.ceil(b.duration * 16000), 16000)
  const s = ctx.createBufferSource()
  s.buffer = b
  s.connect(ctx.destination)
  s.start()
  const x = (await ctx.startRendering()).getChannelData(0)
  const { curve, method } = await analyzeReference(x, progress)
  const notes = notesOf(curve)
  if (!notes.length) throw Error('没有识别出稳定的参考音。请用清晰的人声分轨。')
  return { name: file.name, audio, method, notes }
}
