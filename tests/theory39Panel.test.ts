import { createElement } from 'react'
import { fireEvent, render, screen, waitFor } from '@testing-library/react'
import { MemoryRouter } from 'react-router-dom'
import { expect, it, vi } from 'vitest'
import * as engine from '@/audio/engine'
import { ImprovBridge } from '@/widgets/lesson/ImprovBridge'
import { readBook } from '@/course/recallStorage'

vi.mock('@/audio/engine', () => ({
  ensureAudio: vi.fn(async () => {}),
  stopAll: vi.fn(),
  playSequence: vi.fn(),
}))

it('opens at the improv anchor, auditions notes, and records a self-check only after a correct answer', async () => {
  const view = render(
    createElement(
      MemoryRouter,
      {
        initialEntries: ['/course#improv'],
        future: { v7_startTransition: true, v7_relativeSplatPath: true },
      },
      createElement(ImprovBridge),
    ),
  )
  const picker = screen.getByRole('combobox', { name: '即兴专题' })
  expect(screen.getByText('选对目标音后可记录自检').closest('button')?.disabled).toBe(true)
  for (let i = 1; i <= 3; i++)
    fireEvent.click(screen.getByRole('button', { name: '试听候选音 ' + i }))
  await waitFor(() => expect(engine.playSequence).toHaveBeenCalledTimes(3))
  const targets = vi.mocked(engine.playSequence).mock.calls.map(([events]) => events.at(-1)?.midi)
  expect(targets.slice().sort()).toEqual([33, 40, 45])
  fireEvent.click(screen.getByRole('button', { name: '选 ' + (targets.indexOf(45) + 1) }))
  fireEvent.click(screen.getByText('已上琴练习并自检'))
  expect(readBook()['L0-2']?.improv).toBe(true)
  fireEvent.change(picker, { target: { value: '1' } })
  fireEvent.click(screen.getByText('六弦吉他'))
  expect(screen.getByText('吉他专项课 →').getAttribute('href')).toBe('/guitar')
  expect(screen.getByText('选对目标音后可记录自检').closest('button')?.disabled).toBe(true)
  view.unmount()
})

it('selects the instrument, theory concept and return lesson when opened from a solo exercise', () => {
  const view = render(
    createElement(
      MemoryRouter,
      {
        initialEntries: ['/course?instrument=guitar&topic=L2-1&from=g15#improv'],
        future: { v7_startTransition: true, v7_relativeSplatPath: true },
      },
      createElement(ImprovBridge),
    ),
  )
  expect(screen.getByText('吉他专项课 →').getAttribute('href')).toBe('/guitar?lesson=g15')
  expect(
    (screen.getByRole('combobox', { name: '即兴专题' }) as HTMLSelectElement).selectedOptions[0]
      ?.textContent,
  ).toContain('换和弦换三音')
  view.unmount()
})
