import { useState, useRef, useMemo, useEffect } from 'react'
import { Link } from 'react-router-dom'
import { AudioLines, Play, Square, RotateCcw } from 'lucide-react'
import { Button } from '@/shared/ui/Button'
import { cn } from '@/shared/lib/utils'
import { PitchDetector } from '@/audio/pitch/detector'
import { useGuitarAudio } from '@/features/guitar/guitarAudioStore'
import type { Mode } from '../plan'
import { localDateKey } from '@/services/progressRules'
import { mod } from '../solo'
import type { ScaleId, Skill, StringLesson } from './types'
import {
  blindSpot,
  nearest,
  scaleMap,
  degree,
  note,
  flatKey,
  stringsOf,
  address,
  shape,
  shapeCount,
  skills,
  changes,
  posKey,
  recap,
  singleNotes,
  type Played,
  type Cell,
  type Changes,
} from './neck'
import type { PracticeStats } from './schedule'
import { makeOutput, ready, run } from './player'
const field = 'rounded-lg border border-border bg-background px-2 py-1.5 text-sm'
type Config = {
  root: number
  scale: ScaleId
  position: number
  link: boolean
  five: boolean
  skill: Skill
  changes: Changes
  high: boolean
  goal: number
}
interface Props {
  mode: Mode
  lesson: StringLesson
  bpm: number
  setBpm: (n: number) => void
  record: (stats: PracticeStats, bpm: number) => void
}
function defaults(l: StringLesson): Config {
  return {
    root: l.root,
    scale: l.scale,
    position: l.id === 'b06' ? 0 : l.position,
    link: ['b06', 'g16', 'b20'].includes(l.id),
    five: localStorage.getItem('practice:five') === '1',
    skill: l.skill,
    changes: [
      'b05',
      'b06',
      'b07',
      'b08',
      'b09',
      'b10',
      'b11',
      'b12',
      'b13',
      'b16',
      'b17',
      'b18',
      'g03',
      'g04',
      'g05',
      'g07',
      'g10',
      'g11',
      'g12',
      'g13',
      'g14',
    ].includes(l.id)
      ? 'home'
      : l.id === 'b19'
        ? 'two'
        : 'four',
    high: false,
    goal: l.id === 'b14' ? 1 : ['g02', 'g05', 'g15'].includes(l.id) ? 0 : -1,
  }
}
export function StringLab(props: Props) {
  const { lesson, mode } = props
  const [settings, set] = useState(() => defaults(lesson))
  function patch(change: Partial<Config>) {
    set((v) => ({ ...v, ...change }))
  }
  const { scale, position, root, skill, link, five, high, goal } = settings
  return (
    <div className="min-w-0 space-y-4" id="string-lab">
      <div className="flex flex-wrap items-center gap-1.5">
        {(Object.keys(skills) as Skill[]).map((s) => (
          <Button
            key={s}
            aria-pressed={s === skill}
            size="sm"
            variant={s === skill ? 'default' : 'outline'}
            onClick={() => patch({ skill: s })}
          >
            {skills[s]}
            {s === lesson.skill ? ' · 本课' : ''}
          </Button>
        ))}
      </div>
      <div className="flex flex-wrap items-center gap-2 text-xs">
        {skill !== 'find' && (
          <>
            <label>
              调{' '}
              <select
                className={field}
                value={root}
                onChange={(e) => patch({ root: +e.target.value })}
              >
                {Array.from({ length: 12 }, (_, i) => (
                  <option value={i} key={i}>
                    {note(i, flatKey(i, scale))}
                  </option>
                ))}
              </select>
            </label>
            <select
              aria-label="练习音阶"
              className={field}
              value={scale}
              onChange={(e) => patch({ scale: e.target.value as ScaleId, position: 0 })}
            >
              {(Object.keys(scaleMap) as ScaleId[]).map((k) => (
                <option key={k} value={k}>
                  {scaleMap[k].name}
                </option>
              ))}
            </select>
            <select
              aria-label="选择指型"
              className={field}
              value={position}
              onChange={(e) => patch({ position: +e.target.value })}
            >
              {Array.from({ length: shapeCount(scale) }, (_, i) => (
                <option key={i} value={i}>
                  第 {i + 1} 型
                </option>
              ))}
            </select>
            <label>
              <input
                type="checkbox"
                checked={link}
                onChange={(e) => patch({ link: e.target.checked })}
              />{' '}
              相邻型
            </label>
          </>
        )}
        {skill === 'find' && (
          <label className="text-sm">
            <input
              type="checkbox"
              checked={high}
              onChange={(e) => patch({ high: e.target.checked })}
            />{' '}
            高把位 12–23 品
          </label>
        )}
        {mode === 'bass' && (
          <label>
            <input
              type="checkbox"
              checked={five}
              onChange={(e) => {
                localStorage.setItem('practice:five', e.target.checked ? '1' : '0')
                patch({ five: e.target.checked })
              }}
            />{' '}
            低 B 五弦
          </label>
        )}
        {(skill === 'jam' || skill === 'target') && (
          <select
            className={field}
            aria-label="伴奏进行"
            value={settings.changes}
            onChange={(e) => patch({ changes: e.target.value as Changes })}
          >
            <option value="four">四和弦</option>
            <option value="home">只弹主和弦</option>
            <option value="two">一、四级轮换</option>
          </select>
        )}
        {skill === 'target' && (
          <select
            aria-label="目标和弦音"
            className={field}
            value={goal}
            onChange={(e) => patch({ goal: +e.target.value })}
          >
            <option value={-1}>轮换根、三、五音</option>
            <option value={0}>根音</option>
            <option value={1}>三音</option>
            <option value={2}>五音</option>
          </select>
        )}
        <button
          className="ml-auto text-cyan"
          onClick={() => {
            set(defaults(lesson))
            props.setBpm(lesson.bpm)
          }}
        >
          恢复本课设置
        </button>
      </div>
      <Exercise key={JSON.stringify(settings)} {...props} config={settings} />
    </div>
  )
}

function Exercise({ mode, lesson, bpm, setBpm, config, record }: Props & { config: Config }) {
  const { root, scale, position, five, skill, link, goal, high } = config
  const tuning = stringsOf(mode, five)
  const chords = useMemo(() => changes(root, scale, config.changes), [root, scale, config.changes])
  const flat = flatKey(root, scale)
  const frets = useMemo(
    () => shape(mode, five, root, scale, position, link),
    [mode, five, root, scale, position, link],
  )
  const find = skill === 'find',
    target = skill === 'target',
    jam = skill === 'jam',
    walk = skill === 'shape'
  const [reverse, flip] = useState(false)
  const route = reverse ? [...frets.route].reverse() : frets.route
  const [step, advance] = useState(0),
    [wrong, miss] = useState(false),
    [hints, reveal] = useState(false)
  const [turns, attempt] = useState(0),
    [clean, hit] = useState(0),
    [rounds, pass] = useState(0),
    [micHits, read] = useState(0)
  const [feedback, tell] = useState(''),
    [label, name] = useState<'notes' | 'degrees' | 'blank'>('notes')
  const [bars, size] = useState(
      lesson.id === 'b20' ? 16 : ['g08', 'g16'].includes(lesson.id) ? 8 : 4,
    ),
    [drums, groove] = useState(true)
  const [question, ask] = useState(() =>
    blindSpot(
      lesson.id,
      tuning,
      high,
      undefined,
      Number(localDateKey().replaceAll('-', '')) * 100 + Number(lesson.id.slice(1)),
    ),
  )
  const [anchor, point] = useState<Cell>()
  const [beat, clock] = useState(-4),
    [state, status] = useState<'line' | 'session' | 'repeat' | ''>('')
  const [take, save] = useState<Played[]>([]),
    [heard, show] = useState(''),
    [signal, setSignal] = useState<'off' | 'waiting' | 'on'>('off'),
    [error, warn] = useState('')
  const [last, remember] = useState<RunSummary>()
  const notes = useRef<Played[]>([]),
    startToken = useRef(0),
    live = useRef<ReturnType<typeof run>>(),
    output = useRef<ReturnType<typeof makeOutput>>()
  const input = useRef<PitchDetector>(),
    mounted = useRef(false)
  const index = step % route.length
  const expected = route[index]!
  const findMidi = question.midi
  const bar = target ? step % 4 : Math.max(0, Math.min(bars - 1, Math.floor(beat / 4)))
  const chord = chords[bar % 4]!
  const role = goal >= 0 ? goal : step % 3,
    pc = chord.pcs[role]!
  const from = find
    ? high
      ? 12
      : 0
    : mode === 'guitar' && lesson.unit?.startsWith('R') && !walk && position === 0
      ? 0
      : Math.max(0, frets.lo - (target || jam ? 2 : 1))
  const to = find ? from + 11 : Math.min(24, Math.max(frets.hi + 2, from + (target || jam ? 7 : 5)))
  const next = chords[(bar + 1) % 4]!
  const near = nearest(tuning, from, to, anchor ?? frets.route[0]!, pc)
  const following = nearest(
    tuning,
    from,
    to,
    near ?? frets.route[0]!,
    next.pcs[goal >= 0 ? goal : (step + 1) % 3]!,
  )
  const spell = (midi: number, octave = false) =>
    note(midi, flat || (scale === 'blues' && root === 9 && midi % 12 === 3), octave)
  const description =
    note(root, flat) + ' ' + scaleMap[scale].name + ' · 第 ' + (position + 1) + ' 型'
  const summaryText = find
    ? high
      ? '12–23 品'
      : '0–11 品'
    : description +
      (link ? ' · 跨把' : '') +
      (jam || target ? ' · ' + chords.map((c) => c.name).join(' ') : '')
  const suspended = useRef(0)
  useEffect(() => {
    const token = startToken
    mounted.current = true
    return () => {
      mounted.current = false
      token.current++
      input.current?.stop()
      output.current?.dispose()
      live.current?.stop()
    }
  }, [])
  function halt() {
    ++startToken.current
    live.current?.stop()
    live.current = undefined
    status('')
    clock(-4)
  }
  async function ping(midi: number) {
    if (signal === 'on') return
    try {
      const ctx = await ready()
      if (!mounted.current) return
      ;(output.current ??= makeOutput(ctx)).ping(midi)
    } catch (e) {
      warn(String(e))
    }
  }
  async function listen() {
    try {
      const ctx = await ready()
      if (!mounted.current) return
      output.current?.dispose()
      const device = makeOutput(ctx)
      output.current = device
      device.listen(chord, walk || jam ? chord.pcs[1]! : pc)
    } catch (e) {
      warn(String(e))
    }
  }
  function summaryStats(correct: number, attempts: number, inputCount: number): PracticeStats {
    return {
      skill,
      correct,
      attempts,
      input: inputCount,
      bars: 0,
      landing: 0,
      played: 0,
      detail: summaryText,
    }
  }
  function endTake(duration: number) {
    const line = notes.current
      .filter((n) => n.beat >= 0 && n.beat < duration)
      .sort((a, b) => a.beat - b.beat)
    const result = recap(line, chords, root, scale, bars)
    save(line)
    remember({ result, events: line, bpm })
    const played = line.length
    if (!played) {
      tell('本轮没有检测到单音。试试点指板，或检查乐器输入与音量。')
      return
    }
    const desc =
      summaryText + ' · ' + result.hits + '/' + result.active + ' 个有起音的小节收在和弦音'
    if (played >= 2)
      record(
        {
          ...summaryStats(result.hits, result.active, line.filter((n) => n.via === '琴').length),
          played,
          bars: result.active,
          landing: result.hits,
          detail: desc,
          clip: { events: line, bars, root, scale, changes: config.changes, drums },
        },
        bpm,
      )
    tell(
      played < 2
        ? '本轮只收到一个音，下次试着用第二个音回答。'
        : result.hits < result.active
          ? '试着把一个句尾换成本小节的三音或根音，再比较解决感。'
          : '再来一轮，保留落点，只改变起音位置和休止。',
    )
  }
  async function start(which: 'line' | 'session' | 'repeat') {
    if (state) {
      halt()
      tell('已停止，这轮不记入成绩。')
      return
    }
    const token = ++startToken.current
    status(which)
    warn('')
    tell('')
    clock(-4)
    if (which === 'session') {
      notes.current = []
      save([])
    }
    try {
      const ctx = await ready()
      if (!mounted.current || token !== startToken.current) return
      output.current?.dispose()
      output.current = undefined
      live.current = run(
        ctx,
        {
          bpm,
          mode,
          bars: which === 'repeat' && last ? last.result.rows.length : bars,
          chords,
          groove: drums,
          line: which === 'line' ? route : undefined,
          events: which === 'repeat' ? last?.events : undefined,
        },
        clock,
        () => {
          if (token !== startToken.current) return
          if (which === 'session') endTake(bars * 4)
          if (which === 'line') tell('示范结束。用琴或点格按刚才的顺序走一遍。')
          halt()
        },
      )
    } catch (e) {
      warn('伴奏启动失败，请检查输出设备。' + String(e))
      halt()
    }
  }
  function check(midi: number, via: '琴' | '点', cell?: Cell, time?: number) {
    if (state === 'line' || state === 'repeat') return
    if (jam) {
      if (state !== 'session' || !live.current) {
        tell(
          spell(midi, true) +
            ' · 相对主音 ' +
            degree[mod(midi - root, 12)] +
            '。开始即兴后会记录落点。',
        )
        return
      }
      const t = live.current.beat(time)
      if (t < -0.12 || t >= bars * 4) return
      const q = Math.max(0, t)
      notes.current.push({
        midi,
        via,
        beat: q,
        ...(cell ? { row: cell.row, fret: cell.fret } : {}),
      })
      save(notes.current.slice())
      return
    }
    const success = target
      ? midi % 12 === pc
      : find
        ? midi === findMidi && (!cell || cell.row === question.row)
        : midi === expected.midi && (!cell || cell.row === expected.row)
    if (!success) {
      miss(true)
      tell(
        '刚才是 ' +
          spell(midi, true) +
          '。' +
          (target
            ? '找 ' + chord.name + ' 的' + ['根音', '三音', '五音'][role] + '。'
            : find
              ? '留意指定的弦和八度。'
              : '先看弦号，再确认目标品位。'),
      )
      return
    }
    const ok = clean + Number(!wrong && !hints),
      tried = turns + 1,
      received = micHits + Number(via === '琴')
    hit(ok)
    attempt(tried)
    read(received)
    const lap = walk && index + 1 === route.length
    const count = rounds + Number(lap)
    if (lap) pass(count)
    const line = spell(midi, true) + (cell ? ' · ' + address(cell) : ' · 识别到目标音高')
    tell(
      (lap ? '走完一轮！' : '正确 · ') +
        line +
        (wrong || hints ? ' · 本题已纠正，不计首次命中' : ''),
    )
    advance((v) => v + 1)
    miss(false)
    reveal(false)
    if (find) ask(blindSpot(lesson.id, tuning, high, question, question.seed + 1))
    if (target) point(cell ?? near)
    if (walk ? lap : tried >= 4) {
      const stats = summaryStats(walk ? count : tried, tried, received)
      stats.detail = summaryText + ' · 首次命中 ' + ok + '/' + tried
      record(stats, bpm)
    }
  }
  const accept = useRef(check)
  accept.current = check
  async function enable() {
    if (signal === 'on') {
      input.current?.stop()
      input.current = undefined
      setSignal('off')
      show('')
      return
    }
    setSignal('waiting')
    warn('')
    const detector = new PitchDetector()
    input.current = detector
    const stable = singleNotes()
    try {
      await ready()
      if (!mounted.current) return
      output.current?.dispose()
      output.current = undefined
      await detector.start(mode)
      if (!mounted.current || input.current !== detector) {
        detector.stop()
        return
      }
      detector.onFrame((f) => {
        if (!mounted.current || input.current !== detector) return
        if (!f.hz) {
          if (f.t - suspended.current > 0.35) show('')
          stable(null)
          return
        }
        const m = stable(f.hz)
        if (m === null) return
        suspended.current = f.t
        show(note(m, flat, true))
        accept.current(m, '琴', undefined, f.t - useGuitarAudio.getState().judge().seconds - 0.05)
      })
      setSignal('on')
    } catch (e) {
      detector.stop()
      if (mounted.current) {
        setSignal('off')
        warn('无法打开乐器输入，请检查「设备检查」或用屏幕指板练习。' + String(e))
      }
    }
  }
  const main = new Set(frets.main.map(posKey)),
    adjacent = new Set(frets.extra.map(posKey))
  const guide = state === 'line' ? route[beat] : undefined
  const targetPcs = chord.pcs.map((m) => note(m, flat))
  return (
    <section className="min-w-0 space-y-3">
      <div className="flex flex-wrap items-center gap-3">
        <Button
          size="sm"
          disabled={signal === 'waiting' || !!state}
          variant={signal === 'on' ? 'default' : 'outline'}
          onClick={() => void enable()}
        >
          <AudioLines />
          {signal === 'off' ? '开启真琴识别' : signal === 'on' ? '关闭真琴识别' : '正在连接…'}
        </Button>
        {signal === 'on' ? (
          <span className="text-sm text-cyan" role="status">
            {heard || '等待单音…'}
          </span>
        ) : (
          <span className="text-xs text-muted-foreground">
            可直接点指板，或先在真琴上弹再点格核对
          </span>
        )}
        <Link to="/guitar/setup" className="ml-auto text-xs text-cyan">
          设备检查 →
        </Link>
      </div>
      {signal === 'on' && (
        <p className="text-xs text-muted-foreground">
          戴耳机，一次弹一个音，重复音之间消音。只识别实际音高，无法判断用了哪根弦或手指。屏幕点按静音。未录制音频。
        </p>
      )}
      {error && (
        <p className="text-sm text-amber" role="alert">
          {error}
        </p>
      )}
      {(target || jam) && (
        <div className="grid grid-cols-4 gap-1.5">
          {chords.map((h, i) => (
            <div
              key={i}
              className={cn(
                'rounded-xl border p-2 text-center',
                i === bar % 4 ? 'border-amber bg-amber/10' : 'border-border',
              )}
            >
              <div className="font-semibold">{h.name}</div>
              <div className="num text-xs text-muted-foreground">
                {h.pcs.map((m) => note(m, flat)).join(' · ')}
              </div>
            </div>
          ))}
        </div>
      )}
      <div className="flex flex-wrap items-center justify-between gap-2 rounded-xl bg-muted p-3">
        <div className="space-y-1">
          <p className="text-base font-semibold">
            {find
              ? question.source
                ? address(question.source) +
                  ' · 在 ' +
                  (question.row + 1) +
                  ' 弦找' +
                  question.relation +
                  '的音'
                : lesson.id === 'b01'
                  ? '找到 ' + note(findMidi, flat) + (high ? ' 所在的 12 品' : ' 的空弦')
                  : '在 ' + (question.row + 1) + ' 弦找到 ' + note(findMidi, flat)
              : walk
                ? guide
                  ? '示范 · ' + address(guide)
                  : '第 ' +
                    (index + 1) +
                    ' / ' +
                    route.length +
                    ' 音 · ' +
                    address(expected) +
                    ' · ' +
                    spell(expected.midi, true)
                : target
                  ? '找 ' +
                    chord.name +
                    ' 的' +
                    ['根音', '三音', '五音'][role] +
                    ' · ' +
                    targetPcs[role]
                  : state
                    ? beat < 0
                      ? '准备 ' + -beat
                      : '第 ' + (bar + 1) + ' 小节 · 第 ' + ((beat % 4) + 1) + ' 拍 · ' + chord.name
                    : lesson.unit?.startsWith('R')
                      ? '先踩稳四拍，再加右手节奏'
                      : '先哼两小节，再用两小节回答'}
          </p>
          <p className="text-xs text-muted-foreground">
            {jam
              ? state === 'repeat'
                ? '回听上一次的音高与节奏'
                : take.length + ' 次起音 · ' + chord.name + ' 可落在 ' + targetPcs.join(' / ')
              : '首次命中 ' +
                clean +
                ' / ' +
                turns +
                (walk ? ' · 完整 ' + rounds + ' 轮' : '') +
                (micHits ? ' · 真琴命中 ' + micHits : '')}
          </p>
        </div>
        {!jam && (
          <Button size="sm" variant="outline" onClick={() => reveal(true)}>
            提示位置
          </Button>
        )}
      </div>
      <div className="flex flex-wrap items-center gap-2 text-xs">
        {!state && signal === 'off' && (
          <button
            type="button"
            className="rounded-lg border border-border px-2 py-1 text-cyan"
            onClick={() => (find ? void ping(question.source?.midi ?? findMidi) : void listen())}
          >
            {find
              ? question.source
                ? '听参照音'
                : '听目标音'
              : '听 ' + chord.name + ' 与' + (target ? ['根音', '三音', '五音'][role] : '三音')}
          </button>
        )}
        {target && near && following && (
          <span className="leading-5 text-muted-foreground">
            {anchor ? '从上个落点出发' : '先唱出目标音'}
            {hints ? ' · 可选 ' + address(near) : ''} · 下一题 {next.name} 的
            {['根音', '三音', '五音'][goal >= 0 ? goal : (step + 1) % 3]}{' '}
            {hints ? '可去 ' + address(following) : ''}
          </span>
        )}
        {jam && (
          <span className="text-muted-foreground">
            下个和弦 {next.name} · 试着落在三音 {spell(next.pcs[1]!)}
          </span>
        )}
        {walk && link && (
          <span className="text-muted-foreground">
            从第 {position + 1} 型连到第 {((position + 1) % shapeCount(scale)) + 1} 型
          </span>
        )}
      </div>
      <div className="flex flex-wrap items-center gap-2 text-xs">
        {!find && (
          <>
            {(['notes', 'degrees', 'blank'] as const).map((v, i) => (
              <button
                key={v}
                aria-pressed={label === v}
                className={cn(
                  'rounded-lg border px-2 py-1',
                  label === v ? 'border-cyan text-cyan' : 'border-border',
                )}
                onClick={() => name(v)}
              >
                {['音名', '级数', '隐去文字'][i]}
              </button>
            ))}
            <span>级数按主调计算</span>
          </>
        )}
        <span className="ml-auto text-muted-foreground">上方为 1 弦 · 0 是空弦</span>
      </div>
      <div className="overflow-x-auto rounded-xl border border-border bg-background px-1 py-2">
        <div
          className="grid items-center gap-0.5"
          style={{
            gridTemplateColumns: '3.1rem repeat(' + (to - from + 1) + ', minmax(2.25rem,1fr))',
          }}
        >
          <span className="text-center text-xs text-muted-foreground">品</span>
          {Array.from({ length: to - from + 1 }, (_, i) => (
            <span key={i} className="num text-center text-xs text-muted-foreground">
              {from + i}
              {[3, 5, 7, 9, 12, 15, 17, 19, 21, 24].includes(from + i) ? '·' : ''}
            </span>
          ))}
          {tuning.map((m, row) => (
            <div className="contents" key={m}>
              <span className="sticky left-0 z-10 rounded-md bg-card py-2 text-center font-mono text-xs">
                {row + 1}·{find && lesson.id === 'b01' && !hints ? '?' : note(m)}
              </span>
              {Array.from({ length: to - from + 1 }, (_, i) => {
                const fret = i + from,
                  midi = m + fret,
                  cell = { midi, row, fret },
                  key = posKey(cell),
                  d = mod(midi - root, 12)
                const primary = main.has(key),
                  outside = adjacent.has(key),
                  inScale = scaleMap[scale].steps.includes(d)
                const harmony = (target || jam) && chord.pcs.includes(midi % 12)
                const match = guide
                  ? posKey(guide) === key
                  : hints &&
                    (find
                      ? midi === findMidi && row === question.row
                      : target
                        ? midi % 12 === pc
                        : posKey(expected) === key)
                const visible =
                  (!find && (primary || outside || harmony || ((jam || target) && inScale))) ||
                  match
                return (
                  <button
                    type="button"
                    key={i}
                    aria-label={
                      address(cell) + (visible && label !== 'blank' ? ' ' + spell(midi) : '')
                    }
                    disabled={state === 'line' || state === 'repeat'}
                    className={cn(
                      'focus-ring relative flex h-10 items-center justify-center border-r border-border text-xs hover:bg-muted',
                      fret === 0 ? 'border-r-4' : '',
                    )}
                    onClick={() => {
                      void ping(midi)
                      check(midi, '点', cell)
                    }}
                  >
                    <span
                      aria-hidden
                      className="absolute inset-x-0 bg-muted-foreground/40"
                      style={{ height: 1 + row * 0.35 }}
                    />
                    <span
                      className={cn(
                        'relative grid size-8 place-items-center rounded-full font-medium',
                        visible && 'bg-muted text-muted-foreground',
                        visible && primary && 'bg-cyan/15 text-cyan',
                        visible && outside && 'border border-dashed border-cyan text-cyan',
                        visible && d === 0 && 'bg-amber text-background',
                        harmony && 'ring-2 ring-foreground',
                        match && 'bg-foreground text-background ring-2 ring-amber',
                      )}
                    >
                      {visible
                        ? label === 'blank'
                          ? '•'
                          : label === 'degrees' && !find
                            ? degree[d]
                            : spell(midi)
                        : ''}
                    </span>
                  </button>
                )
              })}
            </div>
          ))}
        </div>
      </div>
      {!find && (
        <p className="text-xs leading-5 text-muted-foreground">
          <span className="text-amber">● 主音</span> <span className="text-cyan">● 当前指型</span>
          {link ? ' · 虚线为相邻型新增音' : ''}
          {target || jam ? ' · 实线圈是当前和弦音，可能包含音阶以外的音' : ''} ·{' '}
          {scaleMap[scale].steps.map((n) => degree[n]).join(' ')}
        </p>
      )}
      {walk && (
        <div className="flex flex-wrap items-center gap-2">
          <Button size="sm" variant="outline" onClick={() => void start('line')}>
            {state ? '停止示范' : '慢速示范'}
          </Button>
          <button
            className="text-sm text-cyan"
            disabled={!!state}
            onClick={() => {
              flip(!reverse)
              advance(0)
              miss(false)
              reveal(false)
            }}
          >
            {reverse ? '改为上行' : '改为下行'}
          </button>
          <span className="text-xs text-muted-foreground">
            预备四拍 · 每拍一个音 · {frets.lo}–{frets.hi} 品
          </span>
        </div>
      )}
      {jam && (
        <div className="space-y-3">
          <div className="flex flex-wrap items-center gap-2">
            <Button disabled={state === 'repeat'} size="sm" onClick={() => void start('session')}>
              {state === 'session' ? (
                <>
                  <Square />
                  停止本轮
                </>
              ) : (
                <>
                  <Play />
                  开始即兴
                </>
              )}
            </Button>
            <select
              className={field}
              value={bars}
              disabled={!!state}
              aria-label="即兴小节数"
              onChange={(e) => {
                size(+e.target.value)
                remember(undefined)
                save([])
              }}
            >
              <option value={4}>4 小节</option>
              <option value={8}>8 小节</option>
              <option value={16}>16 小节</option>
            </select>
            <label className="text-xs">
              <input
                type="checkbox"
                disabled={!!state}
                checked={drums}
                onChange={(e) => groove(e.target.checked)}
              />{' '}
              鼓和和弦伴奏
            </label>
            {last?.events.length ? (
              <Button
                disabled={state === 'session'}
                size="sm"
                variant="outline"
                onClick={() => void start('repeat')}
              >
                {state === 'repeat' ? '停止回听' : '回听我的乐句'}
              </Button>
            ) : null}
          </div>
          <div className="grid grid-cols-4 gap-2">
            {[0, 1, 2, 3].map((i) => (
              <span
                key={i}
                className={cn(
                  'h-1.5 rounded bg-muted',
                  !!state && i === mod(beat, 4) && 'bg-amber',
                )}
              />
            ))}
          </div>
          <p className="text-xs leading-5 text-muted-foreground">
            四拍预备。
            {mode === 'guitar' && lesson.unit?.startsWith('R')
              ? '先点单音标出扫弦节奏，再关识别跟伴奏扫完整和弦。'
              : bars === 16
                ? '每四小节一轮，依次练低音、回应、跨把和收束。'
                : bars === 8
                  ? '每两小节一句，先提问和回答，再跨把变化，最后留白收尾。'
                  : '先用两个音提问，第三小节换节奏，末小节停在圈内音。'}
            可点指板或用真琴，结束后重放本轮音高与起音节奏。
          </p>
          {last && (
            <div className="space-y-2 rounded-xl bg-muted p-3 text-sm">
              <div className="font-semibold">
                上轮复盘 · {last.bpm} BPM · 收在和弦音 {last.result.hits}/{last.result.active} 小节
              </div>
              {last.result.rows.map((r, i) => (
                <div key={i} className="flex flex-wrap gap-2 border-b border-border py-1 text-xs">
                  <span className="w-14">
                    {i + 1} · {r.chord.name}
                  </span>
                  <span className="mr-auto">
                    {r.line
                      .map(
                        (v) =>
                          spell(v.midi, true) + '（第 ' + ((v.beat % 4) + 1).toFixed(2) + ' 拍）',
                      )
                      .join(' ') || '留白'}
                  </span>
                  <span className={r.hit ? 'text-cyan' : 'text-muted-foreground'}>
                    {r.last
                      ? r.hit
                        ? '落在和弦音'
                        : '试落到 ' + r.chord.pcs.map((m) => note(m, flat)).join('/')
                      : '无起音'}
                  </span>
                </div>
              ))}
              <p className="text-xs leading-5">
                强拍附近瞄准和弦音 {last.result.attacks} 次 · 音阶内 {last.result.tones}/
                {last.events.length}{' '}
                音。按每小节新起的末音统计，紧张音也可有意保留。回听采用合成音色，按当前速度播放。
              </p>
            </div>
          )}
        </div>
      )}
      <div className="flex flex-wrap items-center gap-2 text-xs">
        <label className="flex flex-1 items-center gap-2">
          <span className="num w-16">{bpm} BPM</span>
          <input
            className="min-w-20 flex-1 accent-amber"
            type="range"
            aria-label="实操速度"
            disabled={!!state}
            min={35}
            max={180}
            value={bpm}
            onChange={(e) => setBpm(+e.target.value)}
          />
        </label>
        {!jam && (
          <Button
            variant="ghost"
            size="sm"
            disabled={!!state}
            onClick={() => {
              advance(0)
              miss(false)
              reveal(false)
              attempt(0)
              hit(0)
              pass(0)
              read(0)
              tell('')
            }}
          >
            <RotateCcw />
            本轮清零
          </Button>
        )}
      </div>
      <p className="text-sm text-cyan" role="status">
        {feedback}
      </p>
    </section>
  )
}
type RunSummary = { result: ReturnType<typeof recap>; events: Played[]; bpm: number }
