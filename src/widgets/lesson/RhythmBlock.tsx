import { useEffect, useRef, useState } from 'react'
import * as engine from '@/audio/engine'
import type { LessonBlock } from '@/course/types'
import { METERS, countCells, tempoLabel, type MeterId } from '@/music/rhythm'
import { RhythmStaff } from '@/widgets/notation/RhythmStaff'
import { Button } from '@/shared/ui/Button'
import { cn } from '@/shared/lib/utils'
import { Frame, PlayButton } from './Frame'

const SPEEDS = [
  { id: 'slow', label: '慢', factor: 0.65 },
  { id: 'normal', label: '原速', factor: 1 },
  { id: 'fast', label: '快', factor: 1.25 },
] as const

/** Repeats of the bar per press: enough to feel the loop. */
const REPEATS = 2

/** A rhythm example: staff, counting cells that light up while it plays, three speeds. */
export function RhythmBlock({ block }: { block: Extract<LessonBlock, { type: 'rhythm' }> }) {
  const meter: MeterId = block.meter ?? (block.beats === 3 ? '3/4' : block.beats === 2 ? '2/4' : '4/4')
  const m = METERS[meter]
  const base = block.bpm ?? 90
  const [speed, setSpeed] = useState<(typeof SPEEDS)[number]['id']>('normal')
  const [active, setActive] = useState(-1)
  const timers = useRef<number[]>([])
  const run = useRef(0)
  const cells = countCells(block.onsets, meter)
  const bpm = Math.round(base * SPEEDS.find((s) => s.id === speed)!.factor)

  const clear = () => {
    timers.current.forEach((t) => window.clearTimeout(t))
    timers.current = []
  }
  useEffect(
    () => () => {
      run.current++
      clear()
    },
    [],
  )

  const play = async () => {
    const id = ++run.current
    clear()
    await engine.ensureAudio()
    if (id !== run.current) return
    engine.stopAll()
    const beat = 60 / bpm
    const sched = engine.scheduleClicks(bpm / m.click, m.accents.length * REPEATS, { strength: (i) => m.accents[i % m.accents.length]! })
    const at = (rep: number, onset: number) => sched.startAt + (rep * m.bar + onset) * beat
    const reps = Array.from({ length: REPEATS }, (_, r) => r)
    engine.scheduleRhythmHits(reps.flatMap((r) => block.onsets.map((o) => at(r, o))))
    const now = engine.rawTime()
    for (const r of reps) {
      cells.forEach((c, i) => timers.current.push(window.setTimeout(() => setActive(i), Math.max(0, (at(r, c.at) - now) * 1000))))
    }
    timers.current.push(window.setTimeout(() => setActive(-1), Math.max(0, (at(REPEATS, 0) - now) * 1000)))
  }

  return (
    <Frame
      title={block.title}
      action={
        <div className="flex items-center gap-2">
          <div className="flex rounded-lg border border-border/80 p-0.5" role="group" aria-label="速度">
            {SPEEDS.map((s) => (
              <Button key={s.id} size="sm" variant={speed === s.id ? 'secondary' : 'ghost'} aria-pressed={speed === s.id} onClick={() => setSpeed(s.id)}>
                {s.label}
              </Button>
            ))}
          </div>
          <PlayButton playing={active >= 0} onClick={() => void play()} />
        </div>
      }
    >
      <RhythmStaff onsets={block.onsets} {...(block.rests ? { rests: block.rests } : {})} meter={meter} />
      <div className="mt-2 flex items-center gap-1" aria-label="数拍">
        {cells.map((c, i) => (
          <span
            key={c.at}
            className={cn(
              'num flex h-8 min-w-0 flex-1 items-center justify-center rounded-md border text-xs',
              block.onsets.some((o) => Math.abs(o - c.at) < 0.01) ? 'border-amber/50 bg-amber-soft/40 text-foreground' : 'border-border/60 text-muted-foreground',
              c.beat && 'font-semibold',
              i === active && 'border-cyan bg-cyan-soft/60 text-foreground',
            )}
          >
            {c.say}
          </span>
        ))}
      </div>
      <p className="mt-2 text-sm text-muted-foreground">
        {tempoLabel(meter, bpm)}，亮着的格子要发声。{block.caption ?? ''}
      </p>
    </Frame>
  )
}
