import { useEffect, useMemo, useRef, useState } from 'react'
import { Play, Square } from 'lucide-react'
import {
  ensureAudio,
  outputLatencySeconds,
  playScore,
  rawTime,
  stopArrangement,
} from '@/audio/engine'
import { arrangementEvents, type ArrEvent, type PartId } from '@/music/arrangement'
import { midiToName } from '@/music/pitch'
import { totalBeats, type Score } from '@/music/score'
import { cn } from '@/shared/lib/utils'
import { Button } from '@/shared/ui/Button'
import { earExample, type EarExample } from './earExamples'

const parts: Record<PartId, string> = {
  lead: '旋律',
  keys: '键盘',
  guitar: '吉他',
  bass: '贝斯',
  kick: '底鼓',
  snare: '军鼓',
  hat: '踩镲',
  openhat: '开镲',
  crash: '吊镲',
}
function rowsOf(variants: EarExample['variants']) {
  const rows = new Map<string, ArrEvent>()
  for (const { score } of variants)
    for (const e of arrangementEvents(score)) {
      rows.set(e.part + '-' + e.midi, e)
    }
  return [...rows.values()].sort(
    (a, b) =>
      Number(a.track === 'drums') - Number(b.track === 'drums') ||
      b.midi - a.midi ||
      a.part.localeCompare(b.part),
  )
}
function lanes(score: Score, rows: ArrEvent[]) {
  const events = arrangementEvents(score)
  return rows.map(({ track, part, midi }) => ({
    label: parts[part] + (track === 'drums' ? '' : ' ' + midiToName(midi, { octave: true })),
    events: events.filter((e) => e.midi === midi && e.part === part),
    volume: score.tracks?.find((t) => t.id === track)?.volume ?? 0.9,
    pan: score.tracks?.find((t) => t.id === track)?.pan ?? 0,
  }))
}

export function EarLab({ id }: { id: string }) {
  const lesson = useMemo(() => earExample(id), [id])
  return lesson ? <Demo key={id} example={lesson} /> : null
}

function Demo({ example }: { example: EarExample }) {
  const [index, select] = useState<0 | 1>(0)
  const [running, playing] = useState(false)
  const [error, warn] = useState(false)
  const cursor = useRef<HTMLDivElement>(null)
  const cancel = useRef<(() => void) | null>(null)
  useEffect(
    () => () => {
      cancel.current?.()
    },
    [],
  )
  const { score } = example.variants[index]
  const rows = useMemo(() => rowsOf(example.variants), [example])
  const lanesForScore = useMemo(() => lanes(score, rows), [score, rows])
  const count = totalBeats(score)
  const ticks = Array.from({ length: count }, (_, i) => i)
  function stop() {
    cancel.current?.()
    playing(false)
  }
  async function play(next: 0 | 1) {
    cancel.current?.()
    warn(false)
    select(next)
    playing(true)
    let stale = false,
      started = false,
      frame = 0
    if (cursor.current) cursor.current.style.left = '0%'
    cancel.current = () => {
      stale = true
      cancelAnimationFrame(frame)
      if (started) stopArrangement()
      cancel.current = null
    }
    try {
      // Initial audio permission may resolve after a lesson change. Never queue that stale score.
      await ensureAudio()
      if (stale) return
      started = true
      const { startAt, beatSeconds } = await playScore(example.variants[next].score)
      if (stale) return
      const latency = outputLatencySeconds()
      const draw = () => {
        if (stale) return
        const beat = Math.max(0, (rawTime() - startAt - latency) / beatSeconds)
        if (cursor.current) cursor.current.style.left = Math.min(100, (100 * beat) / count) + '%'
        if (beat >= count + 0.25) stop()
        else frame = requestAnimationFrame(draw)
      }
      frame = requestAnimationFrame(draw)
    } catch {
      if (!stale) {
        stop()
        warn(true)
      }
    }
  }
  return (
    <section
      className="space-y-3 rounded-2xl border border-border bg-card p-4"
      aria-label="听觉实验"
    >
      <div className="flex flex-wrap items-center gap-2">
        <span className="text-xs font-medium text-amber">听一听</span>
        <h3 className="text-sm font-semibold">{example.title}</h3>
        <span className="num ml-auto text-xs text-muted-foreground">
          {score.bpm} BPM · {score.bars} 小节
        </span>
      </div>
      <p className="text-sm leading-relaxed">{example.cue}</p>
      <div className="flex flex-wrap items-center gap-2">
        {example.variants.map(({ label }, i) => (
          <Button
            key={label}
            size="sm"
            variant={index === i ? 'default' : 'outline'}
            aria-pressed={index === i}
            onClick={() => void play(i === 0 ? 0 : 1)}
          >
            <Play aria-hidden /> {i === 0 ? 'A' : 'B'} · {label}
          </Button>
        ))}
        <Button
          variant="ghost"
          size="sm"
          disabled={!running}
          onClick={stop}
          aria-label="停止听觉实验"
        >
          <Square aria-hidden />
          停止
        </Button>
      </div>
      {error && (
        <p className="text-sm text-amber" role="alert">
          示范没有播出。请检查音频输出设备，再点 A 或 B 重试。
        </p>
      )}
      <div
        className="rounded-lg bg-background px-2 py-2"
        role="img"
        aria-label={
          example.variants[index].label +
          '，每拍一列，包含' +
          lanesForScore
            .filter((r) => r.events.length)
            .map((r) => r.label)
            .join('、')
        }
      >
        <div className="flex text-[11px] text-muted-foreground">
          <span className="w-[5.25rem] shrink-0">{index === 0 ? 'A' : 'B'} · 拍数</span>
          {ticks.map((t) => (
            <span key={t} className={cn('flex-1 pl-1', t % 4 === 0 && 'text-amber')}>
              {(t % 4) + 1}
            </span>
          ))}
        </div>
        <div className="relative">
          <div className="absolute inset-y-0 left-[5.25rem] right-0 flex border-r border-border">
            {ticks.map((t) => (
              <div
                key={t}
                className={cn('flex-1 border-l', t % 4 === 0 ? 'border-amber/50' : 'border-border')}
              >
                <div className="h-full w-1/2 border-r border-dashed border-border/70" />
              </div>
            ))}
          </div>
          {lanesForScore.map(({ events, label, pan, volume }) => (
            <div className="relative flex h-5 items-center border-b border-border/40" key={label}>
              <span
                className={cn(
                  'w-[5.25rem] shrink-0 whitespace-nowrap text-[11px]',
                  !events.length && 'text-muted-foreground',
                )}
              >
                {label}
                {pan < 0 ? ' · 左' : pan > 0 ? ' · 右' : ''}
              </span>
              <div className="relative h-3 flex-1">
                {events.map((e) => (
                  <div
                    key={e.start}
                    className={cn(
                      'absolute inset-y-0 rounded-sm border-r-2 border-background',
                      index === 0 ? 'bg-amber' : 'bg-cyan',
                    )}
                    style={{
                      left: (e.start * 100) / count + '%',
                      width: (e.beats * 100) / count + '%',
                      opacity: Math.min(1, 0.3 + volume),
                    }}
                  />
                ))}
              </div>
            </div>
          ))}
          <div
            className="pointer-events-none absolute inset-y-0 left-[5.25rem] right-0"
            hidden={!running}
          >
            <div ref={cursor} className="absolute inset-y-0 w-0.5 bg-foreground" />
          </div>
        </div>
      </div>
      <p className="text-xs text-muted-foreground">
        每列一拍，虚线在半拍。色块左端表示起音，空白行方便对照另一版。试听不会修改草稿。
      </p>
    </section>
  )
}
