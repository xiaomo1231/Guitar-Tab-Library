import { cleanup, fireEvent, render, screen } from '@testing-library/react'
import { afterEach, it, expect, vi } from 'vitest'
import { emptyScore } from '@/music/score'
import { PianoRoll } from '@/widgets/studio/PianoRoll'
import { TrackRoll, DrumGrid } from '@/widgets/studio/TrackRoll'

afterEach(cleanup)
const score = emptyScore({ bars: 8 })
function jump(name: string, width: number) {
  const grid = screen.getByRole('grid', { name })
  const scroller = grid.parentElement!
  fireEvent.change(screen.getByLabelText('定位小节'), { target: { value: '6' } })
  expect(scroller.scrollLeft).toBe(5 * width)
  expect(screen.getByText('6')).toBeTruthy()
  return { grid, scroller }
}

it(' keeps original audition and edit targets, and pins the pitch label on a jump', () => {
  const audition = vi.fn(),
    add = vi.fn()
  render(
    <PianoRoll
      score={score}
      cursorBeat={null}
      low={60}
      high={60}
      onAudition={audition}
      onAdd={add}
      onRemove={vi.fn()}
    />,
  )
  const { grid, scroller } = jump('钢琴卷帘', 176)
  fireEvent.click(screen.getByRole('button', { name: '试听 C4' }))
  expect(audition).toHaveBeenCalledWith(60)
  const row = grid.querySelector('text')!.parentElement!
  fireEvent.pointerDown(row.querySelector('rect[x="934"]')!)
  expect(add).toHaveBeenCalledWith(20, 60)
  fireEvent.scroll(scroller, { target: { scrollLeft: 0 } })
  expect(screen.queryByRole('button', { name: '试听 C4' })).toBeNull()
  fireEvent.pointerDown(row.querySelector('rect[x="0"]')!)
  expect(audition).toHaveBeenCalledTimes(2)
})
it('uses the same pitch on pinned keys in a backing track', () => {
  const audition = vi.fn()
  render(
    <TrackRoll
      score={score}
      notes={[]}
      cursorBeat={null}
      low={36}
      high={38}
      onAudition={audition}
      onToggle={vi.fn()}
    />,
  )
  jump('轨道音符', 176)
  fireEvent.click(screen.getByRole('button', { name: '试听 C2' }))
  expect(audition).toHaveBeenCalledWith(36)
})
it('uses sixteen steps per bar and keeps the drum names visible', () => {
  render(<DrumGrid score={score} notes={[]} cursorBeat={null} onToggle={vi.fn()} />)
  jump('鼓谱', 224)
  expect(screen.getByText('底鼓', { selector: 'span' })).toBeTruthy()
})
