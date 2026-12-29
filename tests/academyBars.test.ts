// @vitest-environment node
import { describe, it, expect } from 'vitest'
import { copyBars, excerpt } from '@/academy/bars'
import { emptyScore } from '@/music/score'
import { ensureTracks } from '@/music/arrangement'

function song() {
  const score = emptyScore({
    bars: 4,
    melody: [
      { start: 3.5, beats: 1, midi: 60, lyric: '甲' },
      { start: 6, beats: 1, midi: 62, lyric: '乙' },
      { start: 7.75, beats: 0.5, midi: 64, lyric: '丙' },
      { start: 12, beats: 4, midi: 65 },
    ],
    chords: [{ start: 0, beats: 16, roman: 'I', bass: 1, quality: 'add9' }],
    sections: [{ start: 0, bars: 4, label: 'verse', energy: 1, transpose: 2, off: ['guitar'] }],
    lead: { volume: 0.5, pan: 0.2, mute: false, solo: true, timbre: 'piano' },
  })
  score.tracks = ensureTracks(score).map((t) => ({
    ...t,
    source: 'manual',
    notes: [{ start: 3.5, beats: 5, midi: t.kind === 'drums' ? 36 : 48 }],
  }))
  return score
}

describe('跟做教程的小节复制与试听', () => {
  it('裁剪跨界的音、歌词、和弦、段落和各手动轨，保留混音', () => {
    const score = song()
    const clip = excerpt(score, 2, 1)
    expect(clip.bars).toBe(1)
    expect(clip.lead).toEqual(score.lead)
    expect(clip.melody).toEqual([
      { start: 0, beats: 0.5, midi: 60, lyric: '甲' },
      { start: 2, beats: 1, midi: 62, lyric: '乙' },
      { start: 3.75, beats: 0.25, midi: 64, lyric: '丙' },
    ])
    expect(clip.chords).toEqual([{ start: 0, beats: 4, roman: 'I', bass: 1, quality: 'add9' }])
    expect(clip.sections).toEqual([
      { start: 0, bars: 1, label: 'verse', energy: 1, transpose: 2, off: ['guitar'] },
    ])
    expect(clip.tracks).toHaveLength(4)
    for (const t of clip.tracks!)
      expect(t.notes).toEqual([{ start: 0, beats: 4, midi: t.kind === 'drums' ? 36 : 48 }])
  })
  it('重叠时从原谱取片段，覆盖目标并保留区域外的素材', () => {
    const score = song()
    const snapshot = structuredClone(score)
    const out = copyBars(score, 1, 2, 2)
    expect(out.bars).toBe(4)
    expect(out.melody.map((n) => [n.start, n.beats])).toEqual([
      [3.5, 0.5],
      [7.5, 1],
      [10, 1],
      [11.75, 0.25],
      [12, 4],
    ])
    expect(out.chords.map((c) => [c.start, c.beats])).toEqual([
      [0, 4],
      [4, 8],
      [12, 4],
    ])
    expect(out.sections?.map((s) => [s.start, s.bars])).toEqual([
      [0, 1],
      [1, 2],
      [3, 1],
    ])
    expect(excerpt(out, 2, 2)).toEqual(excerpt(score, 1, 2))
    out.sections![1]!.off!.push('bass')
    out.tracks![0]!.notes[0]!.midi = 55
    expect(out.sections![0]!.off).toEqual(['guitar'])
    expect(score).toEqual(snapshot)
  })
  it('支持反向覆盖、相同范围、空白小节和保留自动轨', () => {
    const score = song()
    score.tracks = ensureTracks(emptyScore())
    expect(copyBars(score, 2, 1, 2)).toEqual(score)
    const out = copyBars(score, 3, 2, 1)
    expect(excerpt(out, 1, 2)).toEqual(excerpt(score, 3, 2))
    expect(out.tracks).toEqual(score.tracks)
    expect(copyBars(emptyScore(), 4, 1, 1)).toEqual(emptyScore())
  })
  it('将16小节扩写至已留出的后半段并保留副歌乐器进出', () => {
    const score = emptyScore({
      bars: 32,
      sections: [
        { start: 0, bars: 8, label: 'verse', energy: 1, off: ['guitar'] },
        { start: 8, bars: 8, label: 'chorus', energy: 3 },
      ],
    })
    expect(excerpt(copyBars(score, 1, 16, 17), 17, 16)).toEqual(excerpt(score, 1, 16))
  })
  it.each([0, -1, 0.1, NaN, Infinity, 5])('拒绝无效位置或长度 %s', (value) => {
    const score = song()
    expect(() => excerpt(score, value, 1)).toThrow(/小节/)
    expect(() => excerpt(score, 1, value)).toThrow(/小节/)
    expect(() => copyBars(score, 1, 1, value)).toThrow(/小节/)
  })
  it('核对整个源与目标范围', () => {
    expect(() => copyBars(song(), 4, 2, 1)).toThrow(/超出/)
    expect(() => copyBars(song(), 1, 2, 4)).toThrow(/超出/)
  })
})
