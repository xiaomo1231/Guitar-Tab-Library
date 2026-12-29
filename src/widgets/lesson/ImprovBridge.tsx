import { useEffect, useRef, useState } from 'react'
import { Link, useLocation } from 'react-router-dom'
import { ChevronDown, Volume2 } from 'lucide-react'
import * as engine from '@/audio/engine'
import { topics, location as fretLocation, type ImprovTopic } from '@/course/improv'
import { readBook, save } from '@/course/recallStorage'
import { useProfileStore } from '@/features/profile/profileStore'
import { Button } from '@/shared/ui/Button'

/** Optional instrument practice. Completion is independent of lesson unlocks. */
export function ImprovBridge({ lessonId }: { lessonId?: string }) {
  const { hash, search } = useLocation()
  const params = new URLSearchParams(search)
  const source = params.get('from')
  const requested = topics.findIndex((t) => t.id === params.get('topic'))
  const panel = useRef<HTMLElement>(null)
  const [open, expand] = useState(hash === '#improv')
  const preferred = useProfileStore((s) => s.profile?.instrument)
  const [guitar, setGuitar] = useState((params.get('instrument') ?? preferred) === 'guitar')
  const [book, setBook] = useState(readBook)
  const [index, setIndex] = useState(() =>
    lessonId
      ? topics.findIndex((t) => t.id === lessonId)
      : requested >= 0
        ? requested
        : Math.max(
            0,
            topics.findIndex((t) => !book[t.id]?.improv),
          ),
  )
  const topic = topics[index]
  useEffect(() => {
    if (hash !== '#improv') return
    expand(true)
    const frame = requestAnimationFrame(() => panel.current?.scrollIntoView?.({ block: 'start' }))
    return () => cancelAnimationFrame(frame)
  }, [hash])
  if (!topic) return null
  const same = source && (guitar ? /^g[0-9]{2}$/ : /^b[0-9]{2}$/).test(source)
  const done = !!book[topic.id]?.improv
  const count = topics.filter((t) => book[t.id]?.improv).length
  return (
    <section
      ref={panel}
      id="improv"
      className="scroll-mt-20 rounded-2xl border border-cyan/30 bg-card p-5"
    >
      <button
        type="button"
        className="focus-ring flex w-full items-center justify-between gap-2 rounded text-left"
        aria-expanded={open}
        onClick={() => expand(!open)}
      >
        <span>
          <span className="block text-sm text-cyan">
            选练 · 乐理用到指板上{' '}
            {lessonId ? (done ? '· 已练' : '') : `· ${count}/${topics.length}`}
          </span>
          <span className="mt-1 block font-semibold">
            {lessonId ? topic.title : '吉他与贝斯即兴 · 从听出落点到弹出短句'}
          </span>
        </span>
        <ChevronDown className={open ? 'shrink-0 rotate-180' : 'shrink-0'} aria-hidden />
      </button>
      {open && (
        <div className="mt-4 space-y-4 border-t border-border pt-4 text-sm leading-6">
          <div className="flex flex-wrap items-center gap-2">
            {!lessonId && (
              <select
                aria-label="即兴专题"
                className="focus-ring max-w-full rounded-lg border border-border bg-background p-2"
                value={index}
                onChange={(e) => setIndex(Number(e.target.value))}
              >
                {topics.map((t, i) => (
                  <option key={t.id} value={i}>
                    {i + 1} · {t.title}
                    {book[t.id]?.improv ? ' ✓' : ''}
                  </option>
                ))}
              </select>
            )}
            {[false, true].map((g) => (
              <Button
                key={String(g)}
                aria-pressed={guitar === g}
                variant={guitar === g ? 'secondary' : 'outline'}
                onClick={() => setGuitar(g)}
              >
                {g ? '六弦吉他' : '四弦贝斯'}
              </Button>
            ))}
            <span className="text-xs text-muted-foreground">标准调弦 · 无变调夹 · 实际音高</span>
          </div>
          <ImprovExercise
            key={topic.id + String(guitar)}
            topic={topic}
            guitar={guitar}
            done={done}
            onDone={() => {
              save(topic.id, { improv: true })
              setBook(readBook())
            }}
          />
          <div className="flex flex-wrap items-center gap-4 text-cyan">
            {lessonId ? (
              <Link to="/course#improv">全部即兴专题 →</Link>
            ) : (
              <Button variant="outline" onClick={() => setIndex((index + 1) % topics.length)}>
                {index === topics.length - 1 ? '从头复习' : '下一题'}
              </Button>
            )}
            <Link to={(guitar ? '/guitar' : '/bass') + (same ? '?lesson=' + source : '')}>
              {guitar ? '吉他' : '贝斯'}专项课 →
            </Link>
            <Link to="/today?task=theory">今日乐理练习 →</Link>
          </div>
        </div>
      )}
    </section>
  )
}

function ImprovExercise({
  topic,
  guitar,
  done,
  onDone,
}: {
  topic: ImprovTopic
  guitar: boolean
  done: boolean
  onDone: () => void
}) {
  const [options] = useState(() => {
    const choices = [...topic.choices]
    for (let i = choices.length - 1; i > 0; i--) {
      const j = Math.floor(Math.random() * (i + 1))
      const temp = choices[i]!
      choices[i] = choices[j]!
      choices[j] = temp
    }
    return choices
  })
  const [chosen, choose] = useState<number>()
  const [solved, solve] = useState(false)
  const [error, setError] = useState(false)
  const correct = topic.choices[0]
  const note = fretLocation(correct, guitar)
  async function play(midi: number) {
    const target = fretLocation(midi, guitar).target
    setError(false)
    try {
      await engine.ensureAudio()
      engine.stopAll()
      engine.playSequence([
        ...topic.chord.map((n) => ({ midi: n + 12, at: 0, duration: 1.6, velocity: 0.38 })),
        { midi: target, at: 0.35, duration: 1.15, velocity: 0.95 },
      ])
    } catch {
      setError(true)
    }
  }
  return (
    <div className="space-y-3">
      <p>{topic.idea}</p>
      <div className="space-y-2 rounded-xl bg-secondary/50 p-4">
        <p className="font-semibold">先听 · {topic.prompt}</p>
        <p className="text-muted-foreground">
          先响 {topic.chordName}，稍后进入的是候选音。逐个试听，先哼再选。低音听不清时可切到吉他。
        </p>
        <div className="flex flex-wrap gap-2">
          {options.map((midi, i) => {
            const sound = fretLocation(midi, guitar)
            return (
              <div className="flex flex-wrap items-center gap-1" key={midi}>
                <Button
                  variant="outline"
                  aria-label={'试听候选音 ' + (i + 1)}
                  onClick={() => void play(midi)}
                >
                  <Volume2 />
                  {i + 1}
                </Button>
                <Button
                  variant={chosen === midi ? 'default' : 'secondary'}
                  aria-pressed={chosen === midi}
                  onClick={() => {
                    choose(midi)
                    if (midi === correct) solve(true)
                  }}
                >
                  选 {i + 1}
                  {(solved || chosen === midi) && ' · ' + sound.name}
                </Button>
              </div>
            )
          })}
        </div>
        {error && <p role="alert">当前无法播放。可以对照下方把位，在自己的琴上比较各音。</p>}
        <div aria-live="polite">
          {chosen !== undefined && (
            <p>
              {chosen === correct ? '选对了。' : '再听一次，比较和弦与后进入的音。'}
              {topic.answer}
            </p>
          )}
          {solved && (
            <p className="text-cyan">
              目标 {note.name} · {note.positions.join(' 或 ')}
            </p>
          )}
        </div>
        <details>
          <summary className="cursor-pointer text-muted-foreground">
            查看三个音的弦位（0 品为空弦）
          </summary>
          {options.map((midi, i) => {
            const sound = fretLocation(midi, guitar)
            return (
              <p key={midi}>
                {i + 1} · {sound.name} · {sound.positions.join(' 或 ')}
              </p>
            )
          })}
        </details>
      </div>
      <p>
        <strong>上琴 · </strong>
        {topic.play}
      </p>
      <p>
        <strong>自检 · </strong>
        {topic.self}
      </p>
      <Button disabled={!solved || done} onClick={onDone}>
        {done ? '本题已练过' : solved ? '已上琴练习并自检' : '选对目标音后可记录自检'}
      </Button>
    </div>
  )
}
