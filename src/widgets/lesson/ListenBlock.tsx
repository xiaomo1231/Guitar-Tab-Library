import { useEffect, useRef, useState } from 'react'
import * as engine from '@/audio/engine'
import type { LessonBlock } from '@/course/types'
import { scoreFromNotes } from '@/music/score'
import { spell, spelledName } from '@/music/spelling'
import { ScoreNotation } from '@/widgets/notation/ScoreNotation'
import { cn } from '@/shared/lib/utils'
import { Frame, PlayButton } from './Frame'

type Listen = Extract<LessonBlock, { type: 'listen' }>

/** Seconds from one block chord to the next. */
const CHORD_STEP = 1.2

/** Black keys follow the text of the example: ♭ in the title means flats, otherwise the everyday names (C♯ E♭ F♯ G♯ B♭). */
function noteLabel(midi: number, text: string): string {
  const flats = (text.includes('♭') && !text.includes('♯')) || [3, 10].includes(midi % 12)
  return spelledName(spell(midi, { preferFlats: flats }))
}

/** Notes or chords to play; chords show their notes, lit up in turn. */
export function ListenBlock({ block }: { block: Listen }) {
  const [playing, setPlaying] = useState(false)
  const [active, setActive] = useState(-1)
  const run = useRef(0)
  const text = `${block.title}${block.caption ?? ''}`

  useEffect(
    () => () => {
      run.current++
    },
    [],
  )

  const play = async () => {
    const id = ++run.current
    const live = () => id === run.current
    await engine.ensureAudio()
    if (!live()) return
    engine.stopAll()
    const beat = 60 / (block.bpm ?? 90)
    const events: engine.NoteEvent[] = []
    let t = 0
    for (const chord of block.chords ?? []) {
      chord.forEach((m) => events.push({ midi: m, duration: 1.1, at: t, velocity: 0.7 }))
      t += CHORD_STEP
    }
    for (const n of block.notes ?? []) {
      events.push({ midi: n.midi, duration: n.beats * beat * 0.92, at: t })
      t += n.beats * beat
    }
    setPlaying(true)
    setActive(-1)
    const { startAt, endAt } = engine.playSequence(events)
    block.chords?.forEach((_, i) => engine.onAudioTime(startAt + i * CHORD_STEP, () => live() && setActive(i)))
    engine.onAudioTime(endAt, () => {
      if (!live()) return
      setPlaying(false)
      setActive(-1)
    })
  }

  return (
    <Frame title={block.title} action={<PlayButton playing={playing} onClick={() => void play()} />}>
      {block.staff && block.notes && <ScoreNotation score={scoreFromNotes(block.notes, { tonic: block.keyTonic ?? 60 })} chordLabels="none" />}
      {block.chords && (
        <div className="flex flex-wrap gap-2" aria-label="每个和弦的音，最低音在下面">
          {block.chords.map((chord, i) => (
            <div key={i} className={cn('flex min-w-12 flex-col-reverse items-center rounded-xl border px-3 py-2 text-sm leading-6', i === active ? 'border-cyan bg-cyan-soft/60' : 'border-border/70 bg-background/50')}>
              {[...chord]
                .sort((a, b) => a - b)
                .map((m, k) => (
                  <span key={m} className={k === 0 ? 'font-semibold text-amber' : undefined}>
                    {noteLabel(m, text)}
                  </span>
                ))}
            </div>
          ))}
        </div>
      )}
      {block.caption && <p className="mt-2 text-sm text-muted-foreground">{block.caption}</p>}
    </Frame>
  )
}
