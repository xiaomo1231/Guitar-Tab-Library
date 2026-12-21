import { useEffect, useMemo, useRef, useState } from 'react'
import { Button } from '@/shared/ui/Button'
import { layout, mod, noteNames, phrase, question, scales, strings, type Spot } from './solo'
import { useJournal, update, fail } from './store'
import { localDateKey } from '@/services/progressRules'
function play(c: AudioContext, midi: number, at: number, length: number) {
  const osc = c.createOscillator(),
    vol = c.createGain()
  osc.type = 'triangle'
  osc.frequency.value = 440 * 2 ** ((midi - 69) / 12)
  vol.gain.setValueAtTime(0.001, at)
  vol.gain.linearRampToValueAtTime(0.29, at + 0.01)
  vol.gain.exponentialRampToValueAtTime(0.001, at + length)
  osc.connect(vol).connect(c.destination)
  osc.start(at)
  osc.stop(at + length + 0.01)
}
const input = 'rounded-lg bg-muted px-2 py-1.5 text-sm focus-ring'
export function SoloBoard({ unit, tempo }: { unit: number; tempo: number }) {
  const [five, setFive] = useState(() => localStorage.getItem('practice:five') === '1')
  const [quiz, setQuiz] = useState(unit === 8)
  const [root, key] = useState(() => Number(localStorage.getItem('solo:root') ?? 9))
  const [scale, choose] = useState(unit === 12 ? 1 : unit === 13 ? 2 : 0)
  const [position, change] = useState(0),
    [linked, link] = useState(unit === 11),
    [degrees, label] = useState(false)
  const [q, ask] = useState(() => question(five)),
    [response, tell] = useState(''),
    [hint, reveal] = useState(false)
  const [miss, mistake] = useState(false),
    [index, mark] = useState(-1)
  const ctx = useRef<AudioContext | null>(null),
    timer = useRef<number | undefined>(undefined)
  const stats = useJournal()?.find((x) => x.id === 'bass' + localDateKey())
  const { main, adjacent } = useMemo(
    () => layout(root, scale, position, five, linked),
    [root, scale, position, five, linked],
  )
  const run = useMemo(() => phrase(main, adjacent, unit), [main, adjacent, unit])
  const spots = [...main, ...adjacent]
  const start = quiz ? 0 : Math.max(0, Math.min(...spots.map((s) => s.fret)) - 1)
  const width = quiz ? 12 : Math.max(...spots.map((s) => s.fret)) - start + 2
  const first = run[index]
  function halt() {
    clearInterval(timer.current)
    if (ctx.current) void ctx.current.close()
    ctx.current = null
  }
  useEffect(() => {
    mark(-1)
    return halt
  }, [run, quiz, tempo])
  function audio() {
    const c = (ctx.current ??= new AudioContext())
    void c.resume()
    return c
  }
  function demo() {
    halt()
    if (index >= 0) {
      mark(-1)
      return
    }
    const c = audio(),
      step = 30 / tempo,
      begin = c.currentTime + 0.06
    run.forEach((s, i) => play(c, s.midi, begin + step * i, step * 0.95))
    mark(0)
    timer.current = window.setInterval(() => {
      const n = Math.max(0, Math.floor((c.currentTime - begin) / step))
      if (n >= run.length) {
        halt()
        mark(-1)
      } else mark(n)
    }, 24)
  }
  function reset(f = five) {
    ask(question(f, q.row * 12 + q.fret))
    mistake(false)
    reveal(false)
    tell('')
  }
  function hit(row: number, fret: number) {
    halt()
    mark(-1)
    const c = audio(),
      midi = strings[row] + fret
    play(c, midi, c.currentTime, 0.86)
    if (!quiz) {
      tell(noteNames[midi % 12] + ' · ' + (row + 1) + ' 弦 ' + fret + ' 品')
      return
    }
    if (q.row === row && q.fret === fret) {
      const clean = !miss && !hint
      void update('bass', (p) => ({
        found: (p.found ?? 0) + 1,
        clean: (p.clean ?? 0) + Number(clean),
      })).catch(fail)
      reset()
      tell(
        '找到了 ' +
          noteNames[q.pitch] +
          ' · ' +
          (row + 1) +
          ' 弦 ' +
          fret +
          ' 品。' +
          (clean ? '一次命中！' : '再来一题。'),
      )
    } else {
      mistake(true)
      tell(
        row !== q.row
          ? '换到第 ' + (q.row + 1) + ' 弦再试。'
          : '这是 ' + noteNames[midi % 12] + '，往' + (fret < q.fret ? '高' : '低') + '品找。',
      )
    }
  }
  function cell(row: number, fret: number) {
    const matches = (s: Spot) => s.row === row && s.fret === fret
    const s = spots.find(matches),
      midi = strings[row] + fret
    const lit = first && matches(first)
    const answer = quiz && hint && q.row === row && q.fret === fret
    const display = quiz
      ? answer
        ? noteNames[q.pitch]
        : ''
      : s
        ? degrees
          ? scales[scale].labels[s.degree]
          : noteNames[midi % 12]
        : ''
    return (
      <button
        key={fret}
        onClick={() => hit(row, fret)}
        aria-label={row + 1 + ' 弦 ' + fret + ' 品 ' + display}
        className={
          'focus-ring relative grid h-10 place-items-center border-r border-border hover:bg-muted ' +
          (quiz && row === q.row ? 'bg-cyan/10' : 'bg-background/60')
        }
      >
        <span
          className="absolute w-full bg-muted-foreground/50"
          style={{ height: 1 + row * 0.35 }}
        />
        <span
          className={
            'relative grid size-7 place-items-center rounded-full text-xs font-semibold ' +
            (lit
              ? 'bg-foreground text-background'
              : answer || (!quiz && s?.degree === 0)
                ? 'bg-amber text-background'
                : display
                  ? main.some(matches)
                    ? 'bg-cyan/20 text-cyan'
                    : 'border border-cyan bg-card text-cyan'
                  : '')
          }
        >
          {display}
        </span>
      </button>
    )
  }
  return (
    <div className="min-w-0 space-y-3">
      <div className="flex flex-wrap items-center gap-2">
        <Button
          size="sm"
          variant={quiz ? 'default' : 'outline'}
          onClick={() => {
            setQuiz(true)
            reset()
          }}
        >
          盲找音
        </Button>
        <Button
          size="sm"
          variant={quiz ? 'outline' : 'default'}
          onClick={() => {
            setQuiz(false)
            tell('')
          }}
        >
          音阶指型
        </Button>
        <button
          className={input + ' ml-auto'}
          onClick={() => {
            localStorage.setItem('practice:five', five ? '0' : '1')
            setFive(!five)
            reset(!five)
          }}
        >
          {five ? '五弦 · B E A D G' : '四弦 · E A D G'} ⇄
        </button>
      </div>
      {quiz ? (
        <div className="flex flex-wrap items-center justify-between gap-2">
          <p>
            第 {q.row + 1} 弦（{noteNames[strings[q.row] % 12]} 弦）找{' '}
            <strong className="text-xl text-amber">{noteNames[q.pitch]}</strong>
          </p>
          <button className="text-sm text-cyan" onClick={() => reveal(true)}>
            显示位置
          </button>
        </div>
      ) : (
        <>
          <div className="flex flex-wrap items-center gap-2">
            <select
              className={input}
              aria-label="根音"
              value={root}
              onChange={(e) => {
                key(+e.target.value)
                localStorage.setItem('solo:root', e.target.value)
              }}
            >
              {noteNames.map((n, i) => (
                <option key={n} value={i}>
                  {n}
                </option>
              ))}
            </select>
            <select
              className={input}
              aria-label="音阶"
              value={scale}
              onChange={(e) => {
                choose(+e.target.value)
                change(0)
              }}
            >
              {scales.map((s, i) => (
                <option key={s.name} value={i}>
                  {s.name}
                </option>
              ))}
            </select>
            <button className={input} onClick={() => label(!degrees)}>
              {degrees ? '级数' : '音名'} ⇄
            </button>
            <label className="text-sm">
              <input type="checkbox" checked={linked} onChange={(e) => link(e.target.checked)} />{' '}
              相邻型
            </label>
          </div>
          <div className="flex flex-wrap gap-1">
            {scales[scale].steps.map((_, i) => (
              <Button
                key={i}
                size="sm"
                variant={position === i ? 'default' : 'outline'}
                onClick={() => change(i)}
              >
                第 {i + 1} 型
              </Button>
            ))}
          </div>
        </>
      )}
      <div className="overflow-x-auto">
        <div
          className="grid items-center"
          style={{ gridTemplateColumns: '26px repeat(' + width + ',minmax(30px,1fr))' }}
        >
          <span />
          {Array.from({ length: width }, (_, i) => (
            <span key={i} className="num pb-1 text-center text-xs text-muted-foreground">
              {i + start}
            </span>
          ))}
          {strings.slice(0, five ? 5 : 4).map((s, row) => (
            <div className="contents" key={s}>
              <span className="text-xs text-muted-foreground">{noteNames[s % 12]}</span>
              {Array.from({ length: width }, (_, i) => cell(row, start + i))}
            </div>
          ))}
        </div>
      </div>
      {quiz ? (
        <p className="text-sm text-muted-foreground">
          今天找到 {stats?.found ?? 0} 个音 · 首次命中 {stats?.clean ?? 0} 次 · 0 品为空弦
        </p>
      ) : (
        <>
          <p className="text-xs text-muted-foreground">
            <span className="text-amber">橙色为根音</span> · 蓝色为音阶音
            {linked ? ' · 空心为相邻型新增音' : ''} · 每拍两音
          </p>
          <div className="flex flex-wrap items-center gap-3">
            <Button variant="outline" size="sm" onClick={demo}>
              {index >= 0 ? '停止示范' : '试听指法'} · {tempo} BPM
            </Button>
            <span className="num text-sm">
              {first
                ? first.row + 1 + ' 弦 ' + first.fret + ' 品 · ' + noteNames[mod(first.midi, 12)]
                : noteNames[root] + ' ' + scales[scale].name}
            </span>
          </div>
        </>
      )}
      <p role="status" className="text-sm text-cyan">
        {response}
      </p>
    </div>
  )
}
