import { afterEach, describe, expect, it } from 'vitest'
import { cleanup, fireEvent, render, screen } from '@testing-library/react'
import { MemoryRouter } from 'react-router-dom'
import { lessonById } from '@/mixing/lessons'
import { VocalWorkshop } from '@/widgets/mix/VocalWorkshop'
import { readWorkshop, vocalSteps, workshopKey } from '@/widgets/mix/vocalWorkshopSteps'

afterEach(() => {
  cleanup()
  localStorage.removeItem(workshopKey)
})
function openPage(desk: boolean) {
  return render(
    <MemoryRouter
      future={{ v7_startTransition: true, v7_relativeSplatPath: true }}
      initialEntries={[desk ? '/vocal#vocal-workshop' : '/mixing']}
    >
      <VocalWorkshop desk={desk} />
    </MemoryRouter>,
  )
}
describe('vocal workshop', () => {
  it('each step links to existing demonstrations and has an actionable self-check', () => {
    expect(vocalSteps.length).toBe(12)
    expect(new Set(vocalSteps.map((x) => x.id)).size).toBe(vocalSteps.length)
    for (const step of vocalSteps) {
      expect(step.lessons.length).toBeGreaterThan(0)
      for (const lesson of step.lessons) expect(lessonById(lesson)?.title).toBeTruthy()
      expect(step.options[step.answer]).toBeTruthy()
      expect(new Set(step.actions).size).toBe(3)
    }
  })
  it('recovers from stale and invalid progress while preserving recognized steps', () => {
    expect(readWorkshop('{')).toEqual({ step: 'source', done: [] })
    expect(
      readWorkshop(JSON.stringify({ step: 'old', done: ['source', 'old', 'source'] })),
    ).toEqual({ step: 'source', done: ['source'] })
  })
  it('opens in the desk, keeps practice separate from the quiz, and resumes in class', () => {
    const page = openPage(true)
    const action = screen.getByText('我已完成这一步')
    expect((action as HTMLButtonElement).disabled).toBe(true)
    fireEvent.click(screen.getByText(vocalSteps[0]!.options[1]))
    expect((action as HTMLButtonElement).disabled).toBe(true)
    fireEvent.click(screen.getByText(vocalSteps[0]!.options[0]))
    expect((action as HTMLButtonElement).disabled).toBe(false)
    expect(localStorage.getItem(workshopKey)).toBeNull()
    fireEvent.click(action)
    fireEvent.click(screen.getByText('下一步'))
    page.unmount()
    openPage(false)
    const opener = screen.getByRole('button', { name: /人声制作实操课/ })
    expect(opener.getAttribute('aria-expanded')).toBe('false')
    fireEvent.click(opener)
    expect((screen.getByLabelText('选择人声实操步骤') as HTMLSelectElement).value).toBe('record')
    fireEvent.click(screen.getByText('上一步'))
    fireEvent.click(screen.getByText('已练习 · 取消标记'))
    expect(readWorkshop(localStorage.getItem(workshopKey)).done).toEqual([])
  })
})
