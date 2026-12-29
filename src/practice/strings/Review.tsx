import { useEffect, useRef, useState } from 'react'
import type { Mode } from '../plan'
import type { Progress } from './schedule'
import { changes, flatKey, note, recap } from './neck'
import { ready, run } from './player'
import { Button } from '@/shared/ui/Button'

export function Review({ mode, progress }: { mode: Mode; progress: Progress }) {
  const clip = progress.lab?.clip
  const [active, set] = useState(false)
  const [beat, tick] = useState(-4)
  const [error, warn] = useState(false)
  const live = useRef<ReturnType<typeof run>>()
  const generation = useRef(0)
  useEffect(() => {
    const token = generation
    return () => {
      token.current++
      live.current?.stop()
    }
  }, [])
  if (!clip || !clip.events.length || !progress.bpm) return null
  const { root, scale, bars, events, drums } = clip
  const chords = changes(root, scale, clip.changes)
  const rows = recap(events, chords, root, scale, bars).rows
  const bpm = progress.bpm
  const toggle = async () => {
    const token = ++generation.current
    live.current?.stop()
    tick(-4)
    warn(false)
    set(!active)
    if (active) return
    try {
      const ctx = await ready()
      if (token !== generation.current) return
      live.current = run(ctx, { mode, bpm, chords, bars, events, groove: drums }, tick, () =>
        set(false),
      )
    } catch {
      if (token === generation.current) {
        warn(true)
        set(false)
      }
    }
  }
  return (
    <div className="space-y-2 text-sm">
      <div className="flex flex-wrap items-center gap-2">
        <Button size="sm" variant="outline" onClick={() => void toggle()}>
          {active ? '停止回听' : '回听这次即兴'}
        </Button>
        <span className="num text-xs text-muted-foreground">
          {active
            ? beat < 0
              ? '准备 ' + -beat
              : '第 ' + (Math.floor(beat / 4) + 1) + ' 小节 · 第 ' + ((beat % 4) + 1) + ' 拍'
            : bars + ' 小节 · ' + bpm + ' BPM · 合成回放'}
        </span>
        {error && <span role="alert">回放失败，请检查音频输出。</span>}
      </div>
      <details>
        <summary className="cursor-pointer text-xs text-cyan">逐小节核对音高与起音拍位</summary>
        {rows.map((row, i) => (
          <p
            key={i}
            className={
              'py-1 text-xs leading-5 ' + (active && Math.floor(beat / 4) === i ? 'text-amber' : '')
            }
          >
            {i + 1} · {row.chord.name} ·
            {row.line
              .map(
                (v) =>
                  note(v.midi, flatKey(root, scale), true) +
                  '（' +
                  ((v.beat % 4) + 1).toFixed(2) +
                  ' 拍）',
              )
              .join(' ') || '留白'}{' '}
            {row.hit ? ' · 收在和弦音' : ''}
          </p>
        ))}
      </details>
    </div>
  )
}
