import { useMemo, useState } from 'react'
import { CircleHelp } from 'lucide-react'
import * as engine from '@/audio/engine'
import type { LessonBlock } from '@/course/types'
import { METERS } from '@/music/rhythm'
import { createRng } from '@/music/random'
import { cn } from '@/shared/lib/utils'
import { PlayButton } from './Frame'

type Quiz = Extract<LessonBlock, { type: 'quiz' }>

/** Same order every time the page opens, but the answer is not always first. */
function shuffled(quiz: Quiz): string[] {
  let seed = 7
  for (const ch of quiz.question) seed = (seed * 31 + ch.codePointAt(0)!) % 1_000_003
  return createRng(seed).shuffle([...quiz.options])
}

/** A quick question inside the text: answer, see why, try again freely. */
export function QuizBlock({ block }: { block: Quiz }) {
  const options = useMemo(() => shuffled(block), [block])
  const [picked, setPicked] = useState<string | null>(null)
  const answer = block.options[0]!
  const right = picked === answer
  const hasSound = Boolean(block.notes ?? block.chords ?? block.onsets)

  const play = async () => {
    await engine.ensureAudio()
    engine.stopAll()
    const bpm = block.bpm ?? 90
    const beat = 60 / bpm
    if (block.onsets) {
      const m = METERS[block.meter ?? '4/4']
      const sched = engine.scheduleClicks(bpm / m.click, m.accents.length * 2, { strength: (i) => m.accents[i % m.accents.length]! })
      engine.scheduleRhythmHits([0, 1].flatMap((r) => block.onsets!.map((o) => sched.startAt + (r * m.bar + o) * beat)))
      return
    }
    const events: engine.NoteEvent[] = []
    let t = 0
    for (const chord of block.chords ?? []) {
      chord.forEach((midi) => events.push({ midi, duration: 1.1, at: t, velocity: 0.7 }))
      t += 1.2
    }
    for (const n of block.notes ?? []) {
      events.push({ midi: n.midi, duration: n.beats * beat * 0.92, at: t })
      t += n.beats * beat
    }
    engine.playSequence(events)
  }

  return (
    <section className="rounded-2xl border border-border/80 bg-card p-5">
      <div className="flex items-start justify-between gap-4">
        <div className="flex gap-2.5">
          <CircleHelp className="mt-1 h-4 w-4 shrink-0 text-cyan" />
          <div className="font-medium leading-6">{block.question}</div>
        </div>
        {hasSound && <PlayButton playing={false} onClick={() => void play()} />}
      </div>
      <div className="mt-4 grid gap-2 sm:grid-cols-2">
        {options.map((o) => (
          <button
            key={o}
            type="button"
            aria-pressed={picked === o}
            onClick={() => setPicked(o)}
            className={cn(
              'focus-ring rounded-xl border px-4 py-2.5 text-left text-sm leading-6 transition-colors',
              picked === o ? (right ? 'border-success/60 bg-success/10' : 'border-destructive/50 bg-destructive/10') : 'border-border/80 hover:border-amber/50',
            )}
          >
            {o}
          </button>
        ))}
      </div>
      <p className="mt-3 text-sm leading-6 text-muted-foreground" aria-live="polite">
        {picked === null ? '' : right ? `对。${block.why}` : '不对，再想想，可以重新选。'}
      </p>
    </section>
  )
}
