import { useEffect, useRef, useState } from 'react'
import { Play, Square, Copy, Undo2, Redo2, Save } from 'lucide-react'
import { Button } from '@/shared/ui/Button'
import { Input } from '@/shared/ui/Input'
import * as audio from '@/audio/engine'
import { arrangementEvents } from '@/music/arrangement'
import type { Score } from '@/music/score'
import type { Workbook } from './types'
import { useTransport } from '@/widgets/studio/useTransport'
import { excerpt, copyBars } from './bars'
import { CompositionService } from '@/services/courseService'
import type { Composition } from '@/entities/types'
import { bandDrill } from './catalog'

export function PracticeTools({
  book,
  rename,
  publish,
  change,
  undo,
  redo,
  reset,
  load,
  tab,
  canUndo,
  canRedo,
  saving,
}: {
  book: Workbook
  rename: (v: string) => void
  publish: () => void
  change: (s: Score) => void
  undo: () => void
  redo: () => void
  reset: () => void
  load: (c: Composition) => void
  tab: string
  canUndo: boolean
  canRedo: boolean
  saving: boolean
}) {
  const [works, list] = useState<Composition[]>()
  const [from, start] = useState('1'),
    [count, length] = useState('1'),
    [to, end] = useState('3')
  const [playing, play] = useState(false),
    [message, tell] = useState('')
  const timer = useRef(0),
    token = useRef(0)
  const active = useRef(false)
  const s = book.score
  function stop() {
    ++token.current
    window.clearTimeout(timer.current)
    if (active.current) audio.stopArrangement()
    active.current = false
    play(false)
  }
  useEffect(() => {
    stop()
    const seq = token,
      live = active
    return () => {
      ++seq.current
      window.clearTimeout(timer.current)
      if (live.current) audio.stopArrangement()
      live.current = false
    }
  }, [s, tab])
  const takeTransport = useTransport(stop)
  async function audition() {
    tell('')
    if (playing) {
      stop()
      return
    }
    takeTransport()
    const seq = ++token.current
    try {
      const slice = excerpt(s, +from, +count)
      if (!arrangementEvents(slice).length)
        throw Error('这几小节还没有可听的音符。先在下方卷帘落音，或关闭其他轨道的独奏。')

      active.current = true
      play(true)
      await audio.ensureAudio()
      if (seq !== token.current) return
      const timing = await audio.playScore(slice)
      if (seq !== token.current) return
      timer.current = window.setTimeout(
        () => {
          if (seq === token.current) stop()
        },
        Math.max(0, timing.endAt - audio.now()) * 1000 + 120,
      )
    } catch (e) {
      if (seq === token.current) {
        play(false)
        tell(String(e))
      }
    }
  }
  function paste() {
    try {
      const output = copyBars(s, +from, +count, +to)
      if (
        !confirm(
          '把第 ' +
            from +
            ' 小节起的 ' +
            count +
            ' 小节复制到第 ' +
            to +
            ' 小节？目标区间的旋律、歌词、和弦、段落和手写伴奏将被替换。可撤销。',
        )
      )
        return
      change(output)
      tell('已复制到第 ' + to + ' 至 ' + (+to + +count - 1) + ' 小节。')
    } catch (e) {
      tell(String(e))
    }
  }
  const field = (label: string, v: string, set: (v: string) => void) => (
    <label className="flex items-center gap-1.5">
      {label}
      <input
        aria-label={label}
        type="number"
        min="1"
        max={s.bars}
        className="num w-16 rounded-md border border-border bg-background p-1.5"
        value={v}
        onChange={(e) => set(e.target.value)}
      />
    </label>
  )
  return (
    <section className="space-y-3 rounded-2xl border border-border bg-card p-4 text-sm">
      <div className="flex flex-wrap items-center gap-2">
        <Input
          aria-label="教程作品名"
          className="w-48"
          maxLength={40}
          value={book.title}
          onChange={(e) => rename(e.target.value)}
        />
        <span className="num mr-auto text-xs text-muted-foreground">
          {s.bars} 小节 · {s.bpm} BPM · 约 {Math.round((s.bars * 240) / s.bpm)} 秒
        </span>
        <Button size="sm" variant="outline" disabled={!canUndo} onClick={undo}>
          <Undo2 />
          撤销
        </Button>
        <Button size="sm" variant="outline" disabled={!canRedo} onClick={redo}>
          <Redo2 />
          重做
        </Button>
        <Button
          size="sm"
          disabled={saving || !(s.melody.length || s.chords.length)}
          onClick={publish}
        >
          <Save />
          {saving ? '保存中…' : book.published ? '已存入作品集' : '存入作品集'}
        </Button>
      </div>
      <div className="flex flex-wrap items-center gap-3 border-t border-border pt-3 text-xs">
        {field('起始', from, start)}
        {field('长度', count, length)}小节
        <Button size="sm" variant="outline" onClick={() => void audition()}>
          {playing ? (
            <>
              <Square />
              停止选段
            </>
          ) : (
            <>
              <Play />
              试听选段
            </>
          )}
        </Button>
        {field('贴到', to, end)}
        <Button size="sm" variant="outline" onClick={paste}>
          <Copy />
          复制小节
        </Button>
        <button
          type="button"
          className="ml-auto text-cyan"
          onClick={() => {
            if (
              (!s.melody.length && !s.chords.length) ||
              confirm('用 16 小节和弦练习替换现有谱面？可以撤销。')
            )
              change(bandDrill())
          }}
        >
          载入编曲用和弦
        </button>
        <button type="button" className="text-muted-foreground" onClick={reset}>
          新草稿
        </button>
      </div>
      <div className="flex flex-wrap items-center gap-3 text-xs text-muted-foreground">
        <button
          type="button"
          className="text-cyan"
          onClick={() =>
            void CompositionService.list()
              .then((items) =>
                list(
                  items.filter((c) => c.score && c.score.beatsPerBar === 4 && c.score.bars <= 80),
                ),
              )
              .catch(() => tell('无法读取作品集，请稍后再试。'))
          }
        >
          从作品集练习
        </button>
        {works &&
          (works.length ? (
            <select
              aria-label="载入作品副本"
              className="max-w-64 rounded-md border border-border bg-background p-1"
              value=""
              onChange={(e) => {
                const c = works.find((w) => w.id === e.target.value)
                if (c) load(c)
              }}
            >
              <option disabled value="">
                选择一份作品副本…
              </option>
              {works.map((c) => (
                <option key={c.id} value={c.id}>
                  {c.title} · {new Date(c.updatedAt).toLocaleString('zh-CN')}
                </option>
              ))}
            </select>
          ) : (
            '暂无可用的四四拍乐谱'
          ))}
        <span>自动记住一份草稿。正式保留请存入作品集。</span>
      </div>
      {message && (
        <p role="status" className="text-sm text-amber">
          {message}
        </p>
      )}
    </section>
  )
}
