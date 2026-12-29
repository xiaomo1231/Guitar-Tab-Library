import { Review } from './strings/Review'
import { Classroom } from './strings/Workshop'
import { forToday, lessonById, theoryLink } from './strings/schedule'
import { SoloBoard } from './SoloBoard'
import { useState, useEffect } from 'react'
import { Link, useSearchParams } from 'react-router-dom'
import { Check, Play, Pause, ArrowRight } from 'lucide-react'
import { Button } from '@/shared/ui/Button'
import { ProfileService } from '@/services/profileService'
import { useProfileStore } from '@/features/profile/profileStore'
import { localDateKey } from '@/services/progressRules'
import { DailyPlanService } from '@/services/dailyPlanService'
import { moduleInfo } from '@/drills/types'
import { getDb } from '@/infrastructure/db/database'
import {
  makePlan,
  minutes,
  summary,
  sections,
  concepts,
  drills,
  names,
  type Mode,
  type Entry,
} from './plan'
import { useJournal, fail, selected, update } from './store'
import { Pulse, Board, Recorder, Clip } from './Station'
import { Aerobics } from './Aerobics'
const time = (s: number) => Math.floor(s / 60) + ':' + String(s % 60).padStart(2, '0')
const line = 'border-b border-border pb-5'
function Ear() {
  const [count, report] = useState('')
  useEffect(() => {
    getDb()
      .drillAttempts.where('createdAt')
      .aboveOrEqual(new Date().setHours(0, 0, 0, 0))
      .toArray()
      .then((rows) => {
        const ear = rows.filter((r) => r.module.startsWith('E'))
        if (ear.length)
          report(
            '今天已听辨 ' +
              ear.length +
              ' 题，答对 ' +
              ear.filter((r) => r.correct).length +
              ' 题。',
          )
      })
      .catch(fail)
  }, [])
  const [info, set] = useState<{ id: string; text: string }>()
  useEffect(() => {
    DailyPlanService.today()
      .then((p) => {
        const item =
          p.items.find((x) => !x.completed && moduleInfo(x.module).kind === 'ear') ?? p.items[0]
        if (item) set({ id: item.module, text: item.reason })
      })
      .catch(fail)
  }, [])
  return (
    <div className="space-y-3">
      <p className="text-amber">{count}</p>
      <p>{info?.text ?? '先听两个音，唱出高低，再用乐器核对。'}</p>
      <Link className="text-cyan" to={'/camp/' + (info?.id ?? 'E1')}>
        进入听辨训练 →
      </Link>
      <p className="text-sm text-muted-foreground">完成一轮后回到今日练习，记录完成情况。</p>
    </div>
  )
}
function Theory({
  p,
  save,
  lesson,
}: {
  p: Entry
  lesson: string
  save: (patch: Partial<Entry>) => void
}) {
  const [title, explain, q, ...rest] = concepts[p.topic]
  const rotate = (p.topic + Number(p.date.slice(-2))) % 3
  return (
    <div className="space-y-4">
      <p>{explain}</p>
      <h3 className="font-semibold">{q}</h3>
      <div className="flex flex-wrap gap-2">
        {[0, 1, 2].map((i) => {
          const n = (i + rotate) % 3
          return (
            <Button
              key={n}
              variant={p.answer === n ? 'default' : 'outline'}
              disabled={p.answer === 0}
              onClick={() => save({ answer: n, wrong: p.wrong || n !== 0 })}
            >
              {rest[n]}
            </Button>
          )
        })}
      </div>
      {p.answer !== undefined && (
        <p aria-live="polite" className="text-amber">
          {p.answer === 0
            ? '答对了。' + rest[3]
            : '再试一次，回看「' + title + '」的规则。已加入复习。'}
        </p>
      )}
      <Link to="/course" className="inline-block text-cyan">
        继续六阶段乐理课程 →
      </Link>
      <Link to={theoryLink(p.mode, lesson)} className="block text-cyan">
        即兴专题 · 听和弦，选落点，再上琴 →
      </Link>
      <Board mode={p.mode} />
    </div>
  )
}
function Session({ p, initial, logs }: { p: Entry; initial: number; logs: Entry[] }) {
  const [slot, focus] = useState(initial),
    [running, run] = useState(false)
  const mode = p.mode,
    date = p.date
  const save = (patch: Partial<Entry>) => {
    void update(mode, patch, date).catch(fail)
  }
  const refresh = useProfileStore((s) => s.refresh)
  const sizes = minutes(p.minutes)
  const target = sizes[slot] * 60
  const current = p.seconds[slot]
  const unit = drills[mode][p.unit]
  const { chosen, classic, chapters, reason } = forToday(p, logs)
  const today = chapters.find((c) => c.lesson === chosen)!
  const course = slot === 1 && !classic
  const titles = [
    mode === 'bass' ? '指板盲找音' : '半音阶爬格',
    classic ? unit[0] : chosen.title,
    concepts[p.topic][0],
    '听辨与复习',
    p.target?.title ?? '选一首练习曲',
  ]
  const done = p.done.includes(slot)
  useEffect(() => {
    if (!running) return
    let since = Date.now()
    function flush() {
      const elapsed = Math.min(5, Math.floor((Date.now() - since) / 1000))
      if (elapsed < 1) return
      since += elapsed * 1000
      void update(
        mode,
        (x) => ({ seconds: x.seconds.map((s, i) => (i === slot ? s + elapsed : s)) }),
        date,
      ).catch((e) => {
        run(false)
        fail(e)
      })
    }
    const timer = setInterval(flush, 1000)
    return () => {
      clearInterval(timer)
      flush()
    }
  }, [running, mode, date, slot])
  useEffect(() => {
    if (current === target) run(false)
  }, [current, target])
  function move(i: number) {
    run(false)
    focus(i)
  }
  async function toggle() {
    run(false)
    const result = await update(
      mode,
      (x) => ({
        ...(!done && slot === 1 ? { techBpm: x.tempo, lesson: 'classic' } : {}),
        ...(done && course && x.lessons?.[chosen.id]
          ? {
              rating: undefined,
              lessons: {
                ...x.lessons,
                [chosen.id]: { ...x.lessons[chosen.id], rating: undefined },
              },
            }
          : {}),
        done: done ? x.done.filter((i) => i !== slot) : [...new Set([...x.done, slot])],
      }),
      date,
    )
    if (!done) {
      if (result.done.length === 5) {
        await ProfileService.markDailyComplete(date)
        await refresh()
      } else move(sections.findIndex((_, i) => !result.done.includes(i)))
    }
  }
  return (
    <>
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex gap-1 rounded-xl bg-muted p-1">
          {[15, 30, 45, 60].map((n) => (
            <button
              key={n}
              onClick={() => save({ minutes: n })}
              aria-pressed={n === p.minutes}
              className={
                'focus-ring rounded-lg px-3 py-1.5 text-sm ' +
                (n === p.minutes ? 'bg-card text-amber shadow-sm' : 'text-muted-foreground')
              }
            >
              {n} 分
            </button>
          ))}
        </div>
        <div className="text-sm text-muted-foreground">
          {p.done.length === 5 ? '今天的计划已完成' : p.done.length + ' / 5 项'} 已计时{' '}
          <span className="num text-foreground">{time(p.seconds.reduce((a, b) => a + b, 0))}</span>
        </div>
      </div>
      {!classic && slot !== 1 && (
        <button
          onClick={() => move(1)}
          className="flex w-full flex-wrap items-center justify-between gap-2 rounded-xl border border-cyan/25 bg-cyan/5 px-4 py-3 text-left text-sm"
        >
          <span>
            <span className="mr-3 text-cyan">
              {p.done.includes(1) ? '技术已完成' : p.lesson ? '已安排' : reason}
            </span>
            {chosen.title}
          </span>
          <span className="text-cyan">进入技术练习 →</span>
        </button>
      )}
      <div className="grid gap-6 lg:grid-cols-[minmax(210px,0.8fr)_minmax(0,2fr)]">
        <div>
          <div className="divide-y divide-border">
            {sections.map((name, i) => (
              <button
                key={name}
                aria-pressed={i === slot}
                onClick={() => move(i)}
                className={
                  'focus-ring flex w-full items-start gap-3 px-3 py-4 text-left transition-colors hover:bg-muted ' +
                  (slot === i ? 'border-l-2 border-amber bg-amber/10' : '')
                }
              >
                <span className="num mt-1 text-xs text-amber">
                  {p.done.includes(i) ? <Check size={16} /> : '0' + (i + 1)}
                </span>
                <span className="min-w-0 flex-1">
                  <span className="flex justify-between text-xs text-muted-foreground">
                    {name}
                    <span>{sizes[i]} 分</span>
                  </span>
                  <span className="mt-1 block truncate font-medium">{titles[i]}</span>
                </span>
              </button>
            ))}
          </div>
          <Link to="/growth" className="mt-5 inline-flex items-center gap-2 text-sm text-cyan">
            查看练习记录 <ArrowRight size={14} />
          </Link>
        </div>
        <section className="min-w-0 space-y-5 rounded-2xl border border-border bg-card p-5 xl:p-7">
          <div className={'flex flex-wrap items-center justify-between gap-3 ' + line}>
            <div>
              <div className="text-xs text-muted-foreground">
                {sections[slot]} · 建议 {sizes[slot]} 分钟
              </div>
              <h2 className="mt-1 break-words text-2xl font-semibold">{titles[slot]}</h2>
            </div>
            <div className="flex items-center gap-3">
              <span className="num text-xl">{time(current)}</span>
              <Button variant="outline" onClick={() => run(!running)}>
                {running ? <Pause /> : <Play />}
                {running ? '暂停' : '计时'}
              </Button>
            </div>
          </div>
          {slot === 0 && (
            <>
              <p>
                {mode === 'bass'
                  ? '先在琴上找出指定的音，再点对应品位核对。试着连续四题一次命中。'
                  : '从六弦到一弦，依次用四根手指弹 5、6、7、8 品。每拍一个音，保持手腕放松。'}
              </p>
              {mode === 'bass' ? <SoloBoard unit={8} tempo={p.tempo} /> : <Board mode={mode} />}
            </>
          )}
          {slot === 1 && !done && (
            <div className="flex flex-wrap gap-2">
              <Button
                size="sm"
                variant={classic ? 'outline' : 'default'}
                onClick={() => save({ lesson: chosen.id, rating: undefined })}
              >
                系统跟练
              </Button>
              <Button
                size="sm"
                variant={classic ? 'default' : 'outline'}
                onClick={() => save({ lesson: 'classic', rating: undefined })}
              >
                经典专项{mode === 'guitar' ? '与每日一练' : ''}
              </Button>
            </div>
          )}
          {course && (
            <Classroom
              daily
              assigned
              p={p}
              lesson={chosen}
              key={chosen.id}
              speed={today.bpm}
              previous={today.previous}
              previousDate={today.previousDate}
              after={(result) => {
                run(false)
                if (!done && result.done.length < 5)
                  move(sections.findIndex((_, i) => !result.done.includes(i)))
              }}
            />
          )}
          {slot === 1 && classic && (
            <>
              <div className="rounded-lg bg-muted p-4 font-mono text-xl text-amber">{unit[1]}</div>
              <p>{unit[2]}</p>
              {mode === 'bass' && p.unit >= 8 && (
                <SoloBoard key={p.unit} unit={p.unit} tempo={p.tempo} />
              )}
              <div className="flex flex-wrap items-center gap-2">
                <span className="text-sm text-muted-foreground">本次表现</span>
                {(['再练', '稳定'] as const).map((r) => (
                  <Button
                    key={r}
                    disabled={done}
                    variant={p.rating === r ? 'default' : 'outline'}
                    onClick={() => save({ rating: r })}
                  >
                    {r}
                  </Button>
                ))}
              </div>
              <p className="text-sm text-muted-foreground">
                连续四轮干净、合拍再选稳定。下次遇到这项会提速 4 BPM，选再练则明天降速复习。
              </p>
              {mode === 'bass' && (
                <Link className="block text-cyan" to="/bass?classic=1">
                  选择贝斯专项练习 →
                </Link>
              )}
              {mode === 'guitar' && (
                <>
                  <Link className="block text-cyan" to="/guitar">
                    进入吉他工坊 →
                  </Link>
                  <details>
                    <summary className="cursor-pointer text-amber">
                      365 天每日一练 · 第 {p.day} 天
                    </summary>
                    <Aerobics
                      day={p.day ?? 1}
                      complete={() => save({ attempted: !p.attempted })}
                      completed={!!p.attempted}
                      select={(day, bpm) =>
                        save({
                          day,
                          attempted: day === p.day && p.attempted,
                          ...(bpm ? { tempo: bpm } : {}),
                        })
                      }
                    />
                  </details>
                </>
              )}
            </>
          )}
          {slot === 2 && <Theory p={p} save={save} lesson={chosen.id} />}
          {slot === 3 && <Ear />}
          {slot === 4 && (
            <>
              {p.target && (
                <div className="space-y-3">
                  <p>
                    {p.target.artist} {p.target.part}
                  </p>
                  <Link className="text-cyan" to={p.target.url}>
                    打开谱子 →
                  </Link>
                </div>
              )}
              <p className="text-sm text-amber">
                今日乐理 · {concepts[p.topic][0]}。{concepts[p.topic][6]}{' '}
                然后在谱里找一处相似的音程或节奏。
              </p>
              <p>
                打开谱子后，可在谱面上方重新启动练曲计时。挑最难的两小节，从能稳定弹完的速度开始。连对三遍，再提高
                4 BPM。
              </p>
              <Link className="block text-cyan" to="/music">
                {p.target ? '更换曲目' : '从我的谱库选曲'} →
              </Link>
              <Button
                disabled={!p.target}
                variant="outline"
                onClick={() => save({ songBpm: Math.max(p.songBpm ?? 0, p.tempo) })}
              >
                记录稳定速度 · {p.tempo} BPM
              </Button>
              {p.songBpm && <span className="ml-3 text-sm">已记 {p.songBpm} BPM</span>}
            </>
          )}
          {slot !== 3 && !course && (
            <div className="space-y-3 border-t border-border pt-4">
              <label className="flex items-center gap-4">
                <span className="num w-24 shrink-0">{p.tempo} BPM</span>
                <input
                  className="w-full accent-amber"
                  type="range"
                  min={30}
                  max={220}
                  value={p.tempo}
                  onChange={(e) => save({ tempo: +e.target.value })}
                />
              </label>
              <Pulse tempo={p.tempo} />
            </div>
          )}
          {(!course || done) && (
            <div className="flex flex-wrap items-center justify-between gap-3 border-t border-border pt-4">
              <span className="text-sm text-muted-foreground">
                {done
                  ? '本项已完成'
                  : slot === 1 && !p.rating
                    ? '先选择本次表现'
                    : slot === 2 && p.answer !== 0
                      ? '答对后即可完成'
                      : current >= target
                        ? '已达到建议时长'
                        : '按实际练习情况确认'}
              </span>
              <Button
                variant={done ? 'outline' : 'default'}
                disabled={!done && ((slot === 1 && !p.rating) || (slot === 2 && p.answer !== 0))}
                onClick={() => toggle().catch(fail)}
              >
                {done ? '撤销完成' : '完成本项'}
                <Check />
              </Button>
            </div>
          )}
        </section>
      </div>
      <section className="space-y-3">
        <h2 className="text-lg font-semibold">今日笔记</h2>
        <textarea
          className="w-full rounded-xl border border-border bg-card p-3"
          maxLength={1500}
          defaultValue={p.note}
          onChange={(e) => save({ note: e.target.value })}
          placeholder="记下卡住的小节、指法或下次要尝试的速度…"
        />
        <Recorder id={p.id} />
      </section>
    </>
  )
}
export function PracticePage() {
  const [params] = useSearchParams()
  const [mode, choose] = useState<Mode>(selected)
  const [date, set] = useState(localDateKey)
  useEffect(() => {
    const t = setInterval(() => set(localDateKey()), 10000)
    return () => clearInterval(t)
  }, [])
  const logs = useJournal()
  if (!logs) return <p>正在读取练习记录…</p>
  const p = logs.find((x) => x.id === mode + date) ?? makePlan(logs, mode, date)
  const next = sections.findIndex((_, i) => !p.done.includes(i))
  return (
    <div className="space-y-6">
      <header className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <div className="num text-sm text-muted-foreground">
            {date} · {names[mode]}训练
          </div>
          <h1 className="mt-2 text-4xl font-semibold">今日练习</h1>
        </div>
        <div className="flex gap-2">
          {(['bass', 'guitar'] as const).map((m) => (
            <Button
              key={m}
              aria-pressed={mode === m}
              variant={mode === m ? 'default' : 'outline'}
              onClick={() => {
                localStorage.setItem('practice:mode', m)
                choose(m)
              }}
            >
              {names[m]}
            </Button>
          ))}
        </div>
      </header>
      <Session
        key={p.id}
        logs={logs}
        p={p}
        initial={
          params.get('task') === 'tech'
            ? 1
            : params.get('task') === 'song'
              ? 4
              : params.get('task') === 'theory'
                ? 2
                : Math.max(0, next)
        }
      />
    </div>
  )
}
function PastClips({ id }: { id: string }) {
  const [clips, set] = useState<Blob[]>([])
  useEffect(() => {
    getDb()
      .practiceAudio.where('session')
      .equals(id)
      .toArray()
      .then((a) => set(a.map((c) => c.blob)))
      .catch(fail)
  }, [id])
  return (
    <>
      {clips.map((b, i) => (
        <Clip blob={b} key={i} />
      ))}
    </>
  )
}
export function HistoryPage() {
  const logs = useJournal() ?? []
  const [month, set] = useState(localDateKey().slice(0, 7))
  const [filter, select] = useState('')
  const all = logs.filter((x) => !filter || x.mode === filter)
  const recent = new Date()
  recent.setDate(recent.getDate() - 6)
  const weeks = all.filter((x) => x.date >= localDateKey(recent))
  const rows = all.filter((x) => x.date.startsWith(month))
  const best = new Map<string, number>()
  for (const x of all)
    if (x.target && x.songBpm) {
      const name = names[x.mode] + ' · ' + x.target.artist + ' / ' + x.target.title
      best.set(name, Math.max(best.get(name) ?? 0, x.songBpm))
    }
  return (
    <div className="space-y-7">
      <header className="flex flex-wrap items-center justify-between gap-4">
        <h1 className="text-4xl font-semibold">成长记录</h1>
        <div className="flex gap-3">
          <select
            className="rounded bg-muted p-2"
            value={filter}
            onChange={(e) => select(e.target.value)}
          >
            <option value="">所有乐器</option>
            <option value="bass">贝斯</option>
            <option value="guitar">吉他</option>
          </select>
          <input
            className="rounded bg-muted p-2"
            type="month"
            value={month}
            onChange={(e) => set(e.target.value || localDateKey().slice(0, 7))}
          />
        </div>
      </header>
      {[
        [weeks, '最近七天'],
        [rows, month + ' 月报'],
      ].map(([a, title]) => {
        const r = summary(a as Entry[])
        return (
          <div key={String(title)} className={line}>
            <h2 className="mb-2 font-semibold">{String(title)}</h2>
            <p className="num text-lg">
              <span className="text-amber">{r.days} 天</span> 计时 {time(r.seconds)} 完成 {r.tasks}{' '}
              项 需要复习 {r.review} 次
            </p>
          </div>
        )
      })}
      {best.size > 0 && (
        <details>
          <summary className="cursor-pointer">曲目最高稳定速度</summary>
          {[...best].map(([n, v]) => (
            <p key={n}>
              {n} {v} BPM
            </p>
          ))}
        </details>
      )}
      {!rows.length && (
        <Link className="text-cyan" to="/today">
          这个月还没有记录，去练习 →
        </Link>
      )}
      {rows.map((x) => (
        <article key={x.id} className={'space-y-2 ' + line}>
          <h3 className="font-semibold">
            {x.date} · {names[x.mode]} {x.done.length}/5 {time(summary([x]).seconds)}
          </h3>
          <p className="text-sm text-muted-foreground">
            {lessonById(x.mode, x.lesson)?.title ?? drills[x.mode][x.unit][0]} ·{' '}
            {x.techBpm ?? x.tempo} BPM {x.rating} {concepts[x.topic][0]} {x.wrong ? '需复习' : ''}{' '}
            {x.attempted ? ' · 每日一练 ' + x.day : ''}
          </p>
          {Object.entries(x.lessons ?? {}).map(([id, r]) => (
            <div key={id} className="space-y-1 rounded-xl bg-muted p-3 text-sm">
              <Link className="text-cyan" to={'/' + x.mode + '?lesson=' + id}>
                {lessonById(x.mode, id)?.title} →
              </Link>
              <p>
                {r.quiz === 0 ? '自测通过' : r.missed ? '自测待补' : '未自测'} ·{' '}
                {r.rating ?? '练习中'} {r.bpm && ' · ' + r.bpm + ' BPM'}
              </p>
              <p>{r.lab?.detail}</p>
              <Review mode={x.mode} progress={r} />
              <p className="whitespace-pre-wrap break-words">{r.note}</p>
            </div>
          ))}
          {!!x.found && (
            <p>
              指板找音 · 首次命中 {x.clean ?? 0} / {x.found}
            </p>
          )}
          {x.target && (
            <Link className="text-cyan" to={x.target.url}>
              {x.target.title} {x.songBpm && x.songBpm + ' BPM'}
            </Link>
          )}
          <p className="whitespace-pre-wrap break-words">{x.note}</p>
          <PastClips id={x.id} />
        </article>
      ))}
    </div>
  )
}
