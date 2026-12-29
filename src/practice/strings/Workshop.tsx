import { useState, useEffect } from 'react'
import { Link, useNavigate, useSearchParams } from 'react-router-dom'
import { ArrowRight, BookOpen, Check, ChevronRight, Search } from 'lucide-react'
import { Button } from '@/shared/ui/Button'
import { Input } from '@/shared/ui/Input'
import { cn } from '@/shared/lib/utils'
import { toast } from '@/features/toast/toastStore'
import { useProfileStore } from '@/features/profile/profileStore'
import { ProfileService } from '@/services/profileService'
import { localDateKey } from '@/services/progressRules'
import { makePlan, names, type Mode, type Entry } from '../plan'
import { update, useJournal, fail } from '../store'
import { Recorder, Pulse } from '../Station'
import { BassPage } from '../BassPage'
import { GuitarPage } from '@/pages/GuitarPage'
import { courses, forToday, theoryLink, lessonById, readyToRate, type Progress } from './schedule'
import { Review } from './Review'
import { StringLab } from './StringLab'
import type { StringLesson } from './types'
import { skills, flatKey, note, scaleMap } from './neck'
const pad = (i: number) => String(i).padStart(2, '0')
const panel = 'rounded-2xl border border-border bg-card p-5'
const heading = (mode: Mode) => names[mode] + (mode === 'bass' ? ' Solo' : '节奏与主音')
const card = (id: string) => document.getElementById(id)?.scrollIntoView({ block: 'start' })
const groups = {
  bass: ['认指板', '五个指型', '换调与音阶', '和弦音与连接', '即兴与 Solo'],
  guitar: ['开放和弦与节奏', '律动与编配', '主音与指板', '技巧与即兴'],
}
function group(mode: Mode, i: number) {
  return mode === 'bass' ? (i < 4 ? 0 : i < 9 ? 1 : i < 12 ? 2 : i < 15 ? 3 : 4) : Math.floor(i / 4)
}
export function Workshop({ mode }: { mode: Mode }) {
  const [params] = useSearchParams()
  const [filter, search] = useState('')
  const [date, change] = useState(localDateKey)
  useEffect(() => {
    const t = setInterval(() => change(localDateKey()), 10000)
    return () => clearInterval(t)
  }, [])
  const logs = useJournal()
  if (params.get('classic') === '1')
    return (
      <div className="space-y-5">
        <Link className="text-cyan" to={'/' + mode}>
          ← 回到{heading(mode)}系统课
        </Link>
        {mode === 'bass' ? <BassPage /> : <GuitarPage />}
      </div>
    )
  if (!logs) return <p>正在读取课程…</p>
  const p = logs.find((x) => x.id === mode + date) ?? makePlan(logs, mode, date)
  const { chosen, chapters, classic, reason, first } = forToday(p, logs)
  const catalog = courses[mode]
  const current = lessonById(mode, params.get('lesson') ?? undefined) ?? chosen
  const pos = catalog.indexOf(current),
    unit = chapters[pos]!
  const count = chapters.filter(
    (c) => c.stable || p.lessons?.[c.lesson.id]?.rating === '稳定',
  ).length
  const visible = catalog.filter((t) =>
    [t.title, t.goal, ...t.theory, ...t.steps, t.id, skills[t.skill]]
      .join(' ')
      .toLowerCase()
      .includes(filter.trim().toLowerCase()),
  )
  return (
    <div className="space-y-6">
      <header className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <p className="mb-2 text-xs tracking-widest text-amber">
            {heading(mode)} · {catalog.length} 课
          </p>
          <h1 className="text-3xl font-semibold">{names[mode]}工坊</h1>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <Button variant="outline" asChild>
            <Link to={'/' + mode + '?classic=1'}>
              {mode === 'bass' ? '基础与经典专项' : '原单元 · 扫弦与演奏检测'}
            </Link>
          </Button>
          <Button variant="outline" asChild>
            <Link to="/guitar/setup">设备检查</Link>
          </Button>
          {mode === 'guitar' && (
            <Button variant="outline" asChild>
              <Link to="/guitar/tone">音色</Link>
            </Button>
          )}
        </div>
      </header>
      <div className="flex flex-wrap items-center gap-3 rounded-xl border border-cyan/20 bg-cyan/5 p-4 text-sm">
        <div className="mr-auto">
          <span className="mr-2 text-cyan">
            {classic ? '系统课建议' : p.done.includes(1) ? '今日技术已完成' : '今日技术'}
          </span>
          {chosen.title}{' '}
          <span className="text-xs text-muted-foreground">
            · {p.lesson === chosen.id ? '已安排' : reason}
          </span>
        </div>
        <label
          className="flex items-center gap-2 text-xs text-muted-foreground"
          title="先学所选位置以后的新课，已指定的今日任务及到期复习优先"
        >
          新课起点
          <select
            aria-label="新课起点"
            className="max-w-48 rounded-lg border border-border bg-background p-2 text-foreground"
            value={catalog[first]!.id}
            onChange={(e) => {
              const startAt = e.target.value
              void update(mode, { startAt }, date)
                .then(() =>
                  toast({
                    title: '已调整新课顺序',
                    description: '下次推荐新课会从这里开始，指定任务与复习优先。',
                    variant: 'success',
                  }),
                )
                .catch(fail)
            }}
          >
            {catalog.map((l, i) => (
              <option key={l.id} value={l.id}>
                {pad(i + 1)} · {l.title}
              </option>
            ))}
          </select>
        </label>
        <Link className="text-cyan" to={'/' + mode + '?lesson=' + chosen.id}>
          打开这课 →
        </Link>
      </div>
      <div className="grid items-start gap-6 lg:grid-cols-[15rem_minmax(0,1fr)]">
        <aside className="space-y-4 lg:sticky lg:top-5">
          <div className="flex justify-between text-xs">
            <span>
              已练稳 {count} / {catalog.length}
            </span>
            <Link className="text-cyan" to="/growth">
              成长记录 →
            </Link>
          </div>
          <div className="h-1.5 overflow-hidden rounded bg-muted">
            <div
              className="h-full bg-cyan"
              style={{ width: (count / catalog.length) * 100 + '%' }}
            />
          </div>
          <div className="relative">
            <Search className="absolute left-3 top-3 size-4 text-muted-foreground" />
            <Input
              aria-label="搜索乐器课"
              className="pl-9"
              placeholder="搜五声、八度、即兴…"
              value={filter}
              onChange={(e) => search(e.target.value)}
            />
          </div>
          <nav
            aria-label="乐器课程"
            className="max-h-56 space-y-3 overflow-y-auto pr-1 lg:max-h-[calc(100vh-11rem)]"
          >
            {!visible.length && (
              <button className="text-sm text-amber" onClick={() => search('')}>
                没有匹配课程 · 清空搜索
              </button>
            )}
            {groups[mode].map((title, n) => {
              const subset = chapters.filter(
                (c, i) => group(mode, i) === n && visible.includes(c.lesson),
              )
              return subset.length ? (
                <div key={title}>
                  <h3 className="py-1 text-xs font-semibold text-muted-foreground">{title}</h3>
                  {subset.map(({ lesson: t, stable, due }) => {
                    const today = p.lessons?.[t.id]
                    return (
                      <Link
                        aria-current={current === t ? 'step' : undefined}
                        key={t.id}
                        to={'/' + mode + '?lesson=' + t.id}
                        onClick={() => window.scrollTo(0, 0)}
                        className={cn(
                          'flex items-start gap-2 rounded-xl px-2 py-2.5 text-sm hover:bg-muted',
                          current === t && 'bg-amber/10 text-amber',
                        )}
                      >
                        <span className="num text-xs opacity-80">
                          {pad(catalog.indexOf(t) + 1)}
                        </span>
                        <span className="flex-1">{t.title}</span>
                        {today?.rating === '再练' || (!today?.rating && due <= 0) ? (
                          <span className="text-xs text-amber">复习</span>
                        ) : stable || today?.rating === '稳定' ? (
                          <Check aria-label="已练稳" className="size-4 text-cyan" />
                        ) : null}
                      </Link>
                    )
                  })}
                </div>
              ) : null
            })}
          </nav>
        </aside>
        <div className="min-w-0 space-y-5">
          <Classroom
            key={date + current.id}
            p={p}
            lesson={current}
            assigned={!classic && current === chosen}
            speed={unit.bpm}
            previous={unit.previous}
            previousDate={unit.previousDate}
          />
          <div className="flex items-center justify-between gap-2 text-sm">
            {pos > 0 && (
              <Link
                className="text-cyan"
                onClick={() => window.scrollTo(0, 0)}
                to={'/' + mode + '?lesson=' + catalog[pos - 1]!.id}
              >
                ← 上一课
              </Link>
            )}
            {pos + 1 < catalog.length ? (
              <Link
                className="ml-auto text-cyan"
                onClick={() => window.scrollTo(0, 0)}
                to={'/' + mode + '?lesson=' + catalog[pos + 1]!.id}
              >
                下一课 · {catalog[pos + 1]!.title} →
              </Link>
            ) : (
              <Link className="ml-auto text-cyan" to="/academy">
                把乐句写进自己的编曲 →
              </Link>
            )}
          </div>
          <details className={panel}>
            <summary className="cursor-pointer text-sm">录下自己的演奏 · 同步到今日记录</summary>
            <Recorder id={p.id} />
          </details>
        </div>
      </div>
    </div>
  )
}
type Props = {
  p: Entry
  lesson: StringLesson
  assigned: boolean
  speed: number
  previous?: Progress
  previousDate?: string
  daily?: boolean
  after?: (p: Entry) => void
}
export function Classroom({
  p,
  lesson: l,
  assigned,
  speed,
  previous,
  previousDate,
  daily = false,
  after,
}: Props) {
  const { mode, date } = p
  const navigate = useNavigate()
  const current = p.lessons?.[l.id] ?? {}
  const [bpm, pace] = useState(current.bpm ?? speed),
    [busy, lock] = useState(false)
  const refresh = useProfileStore((s) => s.refresh)
  const done = p.done.includes(1)
  const idx = courses[mode].indexOf(l)
  const [q, ...opts] = l.quiz
  const flip = (Number(date.slice(-2)) + idx) % 2
  const required = {
    find: '按指定弦完成 4 次找音',
    shape: '按顺序走完当前指型一轮',
    target: '完成 4 次和弦落点',
    jam: '跟完一轮伴奏，至少有 2 次起音',
  }[l.skill]
  const ready = readyToRate(current, l.skill)
  function patch(change: Partial<Progress>) {
    void update(
      mode,
      (x) => ({
        ...(assigned && !x.lesson ? { lesson: l.id } : {}),
        lessons: {
          ...x.lessons,
          [l.id]: {
            ...x.lessons?.[l.id],
            ...change,
            missed: x.lessons?.[l.id]?.missed || change.missed,
          },
        },
      }),
      date,
    ).catch(fail)
  }
  async function schedule() {
    lock(true)
    try {
      if (date !== localDateKey()) throw Error('日期已变，请刷新后重试。')
      if (!done)
        await update(
          mode,
          (x) => (x.done.includes(1) ? {} : { lesson: l.id, rating: undefined }),
          date,
        )
      localStorage.setItem('practice:mode', mode)
      navigate('/today?task=tech')
    } catch (e) {
      fail(e)
    } finally {
      lock(false)
    }
  }
  async function rate(rating: '稳定' | '再练') {
    lock(true)
    try {
      if (date !== localDateKey()) throw Error('日期已变，请重新打开当日计划。')
      const result = await update(
        mode,
        (x) => {
          const a = x.lessons?.[l.id]
          if (!a || !readyToRate(a, l.skill)) throw Error('请先完成本课自测与实操。')
          const add = !x.done.includes(1)
          const tempo = a.bpm ?? bpm
          return {
            lessons: { ...x.lessons, [l.id]: { ...a, rating } },
            ...(add
              ? { lesson: l.id, techBpm: tempo, rating, done: [...x.done, 1] }
              : x.lesson === l.id
                ? { rating, techBpm: tempo }
                : {}),
          }
        },
        date,
      )
      if (result.done.length === 5 && !done) {
        await ProfileService.markDailyComplete(date)
        await refresh()
      }
      toast({
        title: done ? '已保存本课记录' : '已记录今日技术练习',
        description:
          rating === '再练' || current.missed ? '明天优先复习。' : '下次会在此基础上调整速度。',
        variant: 'success',
      })
      after?.(result)
    } catch (e) {
      fail(e)
    } finally {
      lock(false)
    }
  }
  const score = current.lab
  return (
    <article className="min-w-0 space-y-5">
      <section className="space-y-3">
        <div className="flex flex-wrap items-center gap-2 text-xs text-muted-foreground">
          <span className="text-cyan">
            第 {pad(idx + 1)} 课 · 约 {l.minutes} 分钟
          </span>
          <span>
            {note(l.root, flatKey(l.root, l.scale))} {scaleMap[l.scale].name}
          </span>
          <span>{skills[l.skill]}</span>
          {!daily ? (
            <Button className="ml-auto" size="sm" disabled={busy} onClick={() => void schedule()}>
              {done ? '查看今日记录' : assigned ? '去今日计时' : '设为今日技术练习'}
              <ArrowRight />
            </Button>
          ) : (
            <Link className="ml-auto text-cyan" to={'/' + mode + '?lesson=' + l.id}>
              切换课程 →
            </Link>
          )}
        </div>
        {!daily && <h2 className="text-2xl font-semibold">{l.title}</h2>}
        {previous && (
          <div className="space-y-2 rounded-xl bg-muted p-3 text-sm">
            <div className="text-xs text-cyan">
              上次练习 · {previousDate} · {previous.rating} {previous.missed ? ' · 自测曾答错' : ''}{' '}
              · {previous.bpm} BPM → 今天建议 {speed} BPM
            </div>
            {previous.lab?.detail && (
              <p className="text-xs text-muted-foreground">{previous.lab.detail}</p>
            )}
            {previous.note && <p className="whitespace-pre-wrap break-words">{previous.note}</p>}
            <Review progress={previous} mode={mode} />
          </div>
        )}
        <p className="border-l-2 border-amber pl-3 text-sm leading-6">{l.goal}</p>
        <div className="flex flex-wrap items-center gap-3 text-xs text-cyan">
          <button onClick={() => card('string-lab')}>直接动手 ↓</button>
          <button onClick={() => card('string-assess')}>检查练习 ↓</button>
          <Link to={theoryLink(mode, l.id)}>即兴乐理专题 →</Link>
          {l.unit && <Link to={'/guitar/' + l.unit}>原单元 · {l.unit} →</Link>}
        </div>
      </section>
      <details
        className={daily ? 'space-y-3 rounded-xl bg-muted p-4' : 'space-y-3'}
        open={!daily || current.quiz === undefined}
      >
        <summary className="cursor-pointer font-semibold">
          <BookOpen className="mr-2 inline size-4 text-amber" />
          理论与听辨
        </summary>
        {l.theory.map((t) => (
          <p key={t} className="text-[15px] leading-7">
            {t}
          </p>
        ))}
        <p className="text-sm leading-7">
          <span className="mr-2 text-cyan">听什么</span>
          {l.listen}
        </p>
      </details>
      <section className="space-y-2 text-sm">
        <p className="font-medium">
          <span className="mr-2 text-amber">理论自测</span>
          {q}
        </p>
        {[flip, 1 - flip].map((i) => (
          <button
            key={i}
            className={cn(
              'flex w-full items-center gap-2 rounded-xl border p-3 text-left hover:bg-muted',
              current.quiz === i ? 'border-cyan text-cyan' : 'border-border',
            )}
            onClick={() => patch({ quiz: i, missed: current.missed || i !== 0 })}
            aria-pressed={current.quiz === i}
            disabled={current.quiz === 0}
          >
            <ChevronRight className="size-4 shrink-0" />
            {opts[i]}
          </button>
        ))}
        {current.quiz !== undefined && (
          <p role="status" className="leading-6 text-muted-foreground">
            {current.quiz === 0 ? '答对了。' : '再试一下。'}
            {opts[2]}
          </p>
        )}
      </section>
      <div className={daily ? 'space-y-3' : panel + ' space-y-3'}>
        <h3 className="font-semibold">拿起琴，跟着练</h3>
        {l.steps.map((line, i) => (
          <p key={i} className="flex gap-3 text-sm leading-6">
            <span className="num text-amber">{pad(i + 1)}</span>
            {line}
          </p>
        ))}
        <p className="rounded-lg bg-muted p-3 text-sm leading-6">卡住时 {l.fix}</p>
        <details>
          <summary className="cursor-pointer text-sm text-cyan">
            跟拍练习 · 先关掉伴奏再用节拍器
          </summary>
          <div className="pt-2">
            <Pulse key={bpm} tempo={bpm} />
          </div>
        </details>
      </div>
      <div className={daily ? 'min-w-0' : 'min-w-0 ' + panel}>
        <StringLab
          mode={mode}
          lesson={l}
          bpm={bpm}
          setBpm={pace}
          record={(lab, tempo) => {
            if (lab.skill === l.skill) patch({ lab, bpm: tempo })
          }}
        />
      </div>
      <section id="string-assess" className={panel + ' space-y-3 text-sm'}>
        <h3 className="text-lg font-semibold">独立练习</h3>
        <p className="leading-6">{l.task}</p>
        <div className="space-y-2 border-l-2 border-cyan pl-3">
          <p>{current.quiz === 0 ? '✓' : '○'} 理论自测</p>
          <p>
            {score?.skill === l.skill ? '✓' : '○'} {skills[l.skill]} · {required}
          </p>
          {score && (
            <p className="leading-6 text-muted-foreground">
              {score.detail} · {current.bpm} BPM ·{' '}
              {score.input ? '含真琴输入 ' + score.input + ' 音' : '屏幕核对'}
            </p>
          )}
        </div>
        <p className="text-xs leading-5 text-muted-foreground">
          系统核对音高或点按位置。实际指法、消音、音色和节奏请自己听辨。
          {mode === 'guitar' ? '扫弦和换和弦可去原单元实测。' : ''}完成本课实操才会更新上方记录。
        </p>
        <label className="flex items-start gap-2">
          <input
            className="mt-1 accent-amber"
            type="checkbox"
            checked={!!current.performed}
            onChange={(e) => patch({ performed: e.target.checked })}
          />
          已按步骤练过并听完自己的表现
        </label>
        <textarea
          aria-label="本课练习笔记"
          placeholder="卡在哪根弦、哪一个和弦？下次准备怎么练？"
          maxLength={800}
          className="w-full rounded-lg border border-border bg-background p-3"
          defaultValue={current.note ?? ''}
          onChange={(e) => patch({ note: e.target.value })}
        />
        <p className="text-xs text-muted-foreground">
          连续三轮能慢速弹清楚、停干净，再选稳定。再练或自测答错过，次日优先复习。
        </p>
        <div className="flex flex-wrap items-center gap-2">
          {(['再练', '稳定'] as const).map((r) => (
            <Button
              size="sm"
              disabled={!ready || busy}
              key={r}
              variant={current.rating === r ? 'default' : 'outline'}
              onClick={() => void rate(r)}
            >
              {r} · {done ? '保存表现' : assigned ? '完成今日技术' : '替换并完成今日技术'}
            </Button>
          ))}
        </div>
        {current.rating && <p className="text-cyan">今天已记录 · {current.rating}</p>}
      </section>
    </article>
  )
}
