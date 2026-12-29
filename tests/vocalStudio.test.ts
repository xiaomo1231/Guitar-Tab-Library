// @vitest-environment node
import 'fake-indexeddb/auto'
import { it, expect } from 'vitest'
import { processVoice, type VoiceJob } from '@/audio/fx/voiceJob'
import { prepKey, referenceTarget } from '@/audio/fx/voicePrep'
import { activeWindow, align, vocalPhrases } from '@/audio/fx/vocalTools'
import { DEFAULT_MIX, cloneMix } from '@/songs/mixPresets'
import { GrooveLabDB, setDbForTests, getDb } from '@/infrastructure/db/database'
import { exportFullBackup, restoreFullBackup } from '@/services/fullBackup'

const rate = 16000
function fixture(cents = 34): VoiceJob {
  const x = Float32Array.from(
    { length: rate * 3 },
    (_, i) => 0.32 * Math.sin((2 * Math.PI * 220 * 2 ** (cents / 1200) * i) / rate),
  )
  const { tune, autoLevel } = cloneMix(DEFAULT_MIX).vocal
  return {
    rate,
    samples: [x],
    tune: { ...tune, on: true, scale: 'chromatic', amount: 1, speedMs: 40, tolerance: 9 },
    level: { ...autoLevel, on: false },
    phrases: [],
    notes: [],
  }
}
function deviation(x: Float64Array, part = 1) {
  const a = x
    .slice(Math.floor(((part + 0.2) * x.length) / 3), Math.floor(((part + 0.8) * x.length) / 3))
    .sort()
  return Math.round((a[Math.floor(a.length / 2)]! - 57) * 100)
}
it('measures the corrected waveform without changing timing or the source', () => {
  const j = fixture(),
    original = j.samples[0]!.slice()
  const { samples, report } = processVoice(j)
  expect(samples[0]!.length).toBe(original.length)
  expect(j.samples[0]!.every((x, i) => x === original[i])).toBe(true)
  expect(Math.abs(deviation(report.pitch) - 34)).toBeLessThan(3)
  expect(Math.abs(deviation(report.shifted))).toBeLessThan(5)
})
it('keeps in-tune audio and silence unchanged', () => {
  const j = fixture(3)
  j.samples[0]!.fill(0, rate, 2 * rate)
  expect(processVoice(j).samples[0]!.every((x, i) => x === j.samples[0]![i])).toBe(true)
})
it('lets the most recent manual region override tuning, including protected phrases', () => {
  const j = fixture()
  j.tune.edits = [
    { startMs: 0, endMs: 2000, cents: 60 },
    { startMs: 1000, endMs: 2000, cents: null },
  ]
  const { report } = processVoice(j)
  expect(Math.abs(deviation(report.shifted, 0) - 94)).toBeLessThan(5)
  expect(deviation(report.shifted)).toBe(deviation(report.pitch))
  expect(Math.abs(deviation(report.shifted, 2))).toBeLessThan(5)
  j.tune.amount = 0
  expect(Math.abs(deviation(processVoice(j).report.shifted, 0) - 94)).toBeLessThan(5)
})
it('matches held reference notes in the singer’s octave and rejects missing guides', () => {
  const note = { startMs: 0, endMs: 7000, midi: 69 }
  expect(referenceTarget([note], 'keep')(6400, 57.3)).toBe(57)
  expect(referenceTarget([note], 'keep')(7300, 57.3)).toBeNull()
  const j = fixture()
  j.tune.scale = 'reference'
  expect(() => processVoice(j)).toThrow(/缺少/)
  const m = cloneMix(DEFAULT_MIX)
  m.vocal.tune = j.tune
  m.vocal.autoLevel.on = true
  expect(prepKey(m, [], [note])).not.toBe(prepKey(m, [], [{ ...note, midi: 70 }]))
  expect(prepKey(m, [], [note])).not.toBe(prepKey(m, [note], [note]))
})
it('locates active voice after an intro and aligns without mutating the take', () => {
  const x = fixture().samples[0]!
  const y = align(x, rate, 3000)
  expect(activeWindow(y, rate, 3).start).toBe(3)
  expect(vocalPhrases(y, rate)[0]!.startMs).toBeGreaterThanOrEqual(2950)
  expect(align(y, rate, -3000).every((a, i) => a === x[i])).toBe(true)
  expect(() => align(x, rate, -3000)).toThrow()
})
it('round trips local audio and edits through the full backup', async () => {
  setDbForTests(new GrooveLabDB('studio-' + Date.now()))
  const mix = cloneMix(DEFAULT_MIX)
  mix.vocal.tune.edits = [{ startMs: 0, endMs: 310, cents: null }]
  await getDb().vocalProjects.put({
    id: 'test',
    name: 'mic.wav',
    raw: new Blob(['raw']),
    title: 'demo',
    backing: new Blob(['bed']),
    guide: { name: 'ref', notes: [], audio: new Blob(['guide']), method: 'yin' },
    mix,
    updated: 5,
    bpm: 90,
    snapshots: [],
    offset: -25,
  })
  const file = await exportFullBackup('0.37.0')
  await getDb().vocalProjects.clear()
  await restoreFullBackup(file)
  const p = await getDb().vocalProjects.get('test')
  expect(await p?.raw.text()).toBe('raw')
  expect(await p?.backing?.text()).toBe('bed')
  expect(await p?.guide?.audio.text()).toBe('guide')
  expect(p?.mix.vocal.tune.edits).toEqual(mix.vocal.tune.edits)
})
