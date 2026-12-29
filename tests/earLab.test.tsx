import { afterEach, beforeEach, expect, it, vi } from 'vitest'
import { act, cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react'
import { earExample } from '@/academy/earExamples'
import { EarLab } from '@/academy/EarLab'
import { write } from '@/academy/write'
import { arrange } from '@/academy/arrange'
import { final } from '@/academy/final'
import { arrangementEvents } from '@/music/arrangement'
import { totalBeats } from '@/music/score'
import { ensureAudio, playScore, stopArrangement } from '@/audio/engine'

vi.mock('@/audio/engine', () => ({
  ensureAudio: vi.fn(async () => {}),
  outputLatencySeconds: () => 0,
  rawTime: () => 0,
  playScore: vi.fn(async () => ({ startAt: 0, endAt: 2, beatSeconds: 0.625 })),
  stopArrangement: vi.fn(),
}))
beforeEach(() => {
  vi.stubGlobal(
    'requestAnimationFrame',
    vi.fn(() => 1),
  )
  vi.stubGlobal('cancelAnimationFrame', vi.fn())
})
afterEach(() => {
  cleanup()
  vi.unstubAllGlobals()
  vi.clearAllMocks()
})
it('provides two distinct, short playable examples for each project lesson', () => {
  const courses = [...write, ...arrange, ...final]
  expect(courses.length).toBe(30)
  for (const { id } of courses) {
    const example = earExample(id)!
    const [a, b] = example.variants
    expect(a.score).not.toEqual(b.score)
    expect(totalBeats(a.score)).toBe(totalBeats(b.score))
    for (const { score } of example.variants) {
      const played = arrangementEvents(score)
      expect(played.length).toBeGreaterThan(0)
      expect(
        played.every((e) => e.start >= 0 && e.beats > 0 && e.start + e.beats <= totalBeats(score)),
      ).toBe(true)
      expect(new Set(played.map((e) => [e.track, e.midi, e.start].join('/'))).size).toBe(
        played.length,
      )
    }
  }
  expect(earExample('missing')).toBeUndefined()
})
it('plays the selected variant, stops on switch, lesson change and unmount', async () => {
  const view = render(<EarLab id="band07" />)
  fireEvent.click(screen.getByText(/A · 低音重复/))
  await waitFor(() => expect(playScore).toHaveBeenCalledTimes(1))
  fireEvent.click(screen.getByText(/B · 高八度回应/))
  await waitFor(() => expect(playScore).toHaveBeenCalledTimes(2))
  expect(stopArrangement).toHaveBeenCalledTimes(1)
  expect(screen.getByRole('img').getAttribute('aria-label')).toContain('贝斯 C3')
  view.rerender(<EarLab id="write01" />)
  expect(stopArrangement).toHaveBeenCalledTimes(2)
  fireEvent.click(screen.getByText(/A · 原地重复/))
  await waitFor(() => expect(playScore).toHaveBeenCalledTimes(3))
  view.unmount()
  expect(stopArrangement).toHaveBeenCalledTimes(3)
})
it('discards pending playback after cancellation', async () => {
  let ready!: () => void
  vi.mocked(ensureAudio).mockReturnValueOnce(
    new Promise<void>((r) => {
      ready = r
    }),
  )
  render(<EarLab id="write01" />)
  fireEvent.click(screen.getByText(/A · 原地重复/))
  fireEvent.click(screen.getByRole('button', { name: '停止听觉实验' }))
  await act(async () => ready())
  expect(playScore).not.toHaveBeenCalled()
})
it('shows a recoverable failure when audio is unavailable', async () => {
  vi.mocked(ensureAudio).mockRejectedValueOnce(Error('no audio'))
  render(<EarLab id="write01" />)
  fireEvent.click(screen.getByText(/A · 原地重复/))
  expect(await screen.findByRole('alert')).toBeTruthy()
  fireEvent.click(screen.getByText(/B · 第三拍抬高/))
  await waitFor(() => expect(playScore).toHaveBeenCalledTimes(1))
  expect(screen.queryByRole('alert')).toBeNull()
})
