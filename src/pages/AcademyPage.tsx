import { useState, useEffect, useRef, useMemo } from 'react'
import { Link } from 'react-router-dom'
import {
  ArrowRight,
  ArrowLeft,
  Check,
  CheckCircle2,
  Circle,
  BookOpen,
  SlidersHorizontal,
  ChevronRight,
  ExternalLink,
  Search,
} from 'lucide-react'
import { chapters, units } from '@/academy/catalog'
import { checkDraft } from '@/academy/check'
import type { Workbook, Tab, Unit } from '@/academy/types'
import type { Score } from '@/music/score'
import { AcademyService, freshBook } from '@/services/academy'
import { CompositionService } from '@/services/courseService'
import { EarLab } from '@/academy/EarLab'
import { PracticeTools } from '@/academy/PracticeTools'
import { StudioWorkspace } from '@/widgets/studio/StudioWorkspace'
import { useProfileStore } from '@/features/profile/profileStore'
import { toast } from '@/features/toast/toastStore'
import { Button } from '@/shared/ui/Button'
import { Input } from '@/shared/ui/Input'
import { cn } from '@/shared/lib/utils'
const pad = (n: number) => String(n).padStart(2, '0')
const top = () => window.scrollTo(0, 0)
const panel = 'rounded-2xl border border-border bg-card p-5'
const features = {
  melody: true,
  chords: true,
  lyrics: true,
  keyEditable: true,
  barsEditable: true,
  advancedChords: true,
}
export function AcademyPage() {
  const [initial, ready] = useState<Workbook>(),
    [error, fail] = useState('')
  useEffect(() => {
    let alive = true
    void AcademyService.read()
      .then((b) => {
        if (alive) ready(b)
      })
      .catch((e) => fail(String(e)))
    return () => {
      alive = false
    }
  }, [])
  if (!initial)
    return (
      <p role="status">
        {error ? '无法打开学习草稿，请检查磁盘空间后重新打开。' + error : '正在打开课程与草稿…'}
      </p>
    )
  return <Course initial={initial} />
}
function Course({ initial }: { initial: Workbook }) {
  const profile = useProfileStore((s) => s.profile)!
  const [book, update] = useState(initial),
    latest = useRef(initial),
    serial = useRef(0)
  const [state, status] = useState(''),
    [saving, pending] = useState(false)
  const [desk, show] = useState(false),
    [filter, search] = useState(''),
    [remaining, only] = useState(false)
  const [tab, setTab] = useState<Tab>('compose'),
    [step, focus] = useState(0)
  const [past, history] = useState<Score[]>([]),
    [future, ahead] = useState<Score[]>([]),
    [key, reload] = useState(0)
  const idx = Math.max(
      0,
      units.findIndex((u) => u.id === book.current),
    ),
    u = units[idx]!
  const ch = chapters.find((c) => c.lessons.includes(u))!
  const progress = book.progress[u.id] ?? {}
  const checks = useMemo(() => checkDraft(u.id, book), [u, book])
  const done = units.filter((t) => book.progress[t.id]?.done).length
  const right = progress.answer === u.quiz[1],
    ok = checks.every(([pass]) => pass)
  const results = units.filter(
    (t) =>
      (!remaining || !book.progress[t.id]?.done) &&
      [t.title, t.goal, t.task, ...t.theory, ...t.steps]
        .join(' ')
        .toLowerCase()
        .includes(filter.trim().toLowerCase()),
  )
  function patch(part: Partial<Workbook>) {
    const next = { ...latest.current, ...part }
    latest.current = next
    update(next)
    const id = ++serial.current
    status('正在保存…')
    void AcademyService.store(next)
      .then(() => {
        if (id === serial.current) status('草稿已保存到本机')
      })
      .catch(() => {
        if (id === serial.current) status('保存失败')
      })
  }
  function mark(info: Workbook['progress'][string]) {
    const p = latest.current.progress
    patch({ progress: { ...p, [u.id]: { ...p[u.id], ...info } } })
  }
  function open(t: Unit, practice = false) {
    if (t.id !== book.current) patch({ current: t.id })
    show(practice)
    setTab(t.tab)
    focus(0)
    top()
  }
  function retry() {
    patch({})
  }
  async function publish() {
    if (saving) return null
    const snapshot = latest.current
    if (!snapshot.title.trim()) {
      toast({ title: '请先填写作品名', variant: 'warning' })
      return null
    }
    pending(true)
    try {
      const { savedKey, workId, fork } = await AcademyService.publish(
        snapshot,
        profile.unlockedStage,
        u.title,
      )
      if (snapshot.score === latest.current.score && snapshot.title === latest.current.title)
        patch({ savedKey, workId, published: true })
      toast({ title: fork ? '作品集版本已变动，另存了新副本' : '已存入作品集', variant: 'success' })
      return workId
    } catch (e) {
      toast({ title: '无法保存作品', description: String(e), variant: 'error' })
      return null
    } finally {
      pending(false)
    }
  }
  function setScore(score: Score, external = true) {
    patch({ score, published: false, exports: [] })
    if (external) reload((x) => x + 1)
  }
  function change(score: Score, external = true) {
    if (score.bars < book.score.bars && !confirm('缩短长度将截去后面的音符和段落。确定继续吗？'))
      return
    history((p) => [...p.slice(-39), book.score])
    ahead([])
    setScore(score, external)
  }
  function reset() {
    if (saving || !confirm('重新开始一份空白草稿？未存入作品集的谱面将丢失，课堂进度和笔记保留。'))
      return
    history([])
    ahead([])
    reload((x) => x + 1)
    patch({
      ...freshBook(),
      current: u.id,
      progress: book.progress,
      workId: undefined,
      savedKey: undefined,
      published: false,
      exports: [],
    })
  }
  function exported(format: string) {
    if (latest.current.score !== book.score) return
    patch({ exports: [...new Set([...(latest.current.exports ?? []), format])] })
    if (book.workId && book.published) void CompositionService.markExported(book.workId)
  }
  const task = (
    <section className={panel + ' space-y-4'} id="academy-check">
      <h3 className="flex items-center gap-2 font-semibold">
        <CheckCircle2 className="size-5 text-cyan" />
        独立练习与检查
      </h3>
      <p className="text-sm leading-7">{u.task}</p>
      <div className="space-y-2 text-sm" aria-live="polite">
        {checks.map(([pass, text]) => (
          <p className="flex items-baseline gap-2" key={text}>
            <span className={pass ? 'text-cyan' : 'text-muted-foreground'}>
              {pass ? '✓ 已满足' : '○ 待练'}
            </span>
            {text}
          </p>
        ))}
        <p className="text-xs text-muted-foreground">
          按本课要求检查当前谱面或操作记录。听感、演奏和下载结果请自行核对。改写后保留历史完成记录。
        </p>
      </div>
      <textarea
        className="min-h-20 w-full rounded-xl border border-border bg-background p-3 text-sm"
        aria-label="本课笔记"
        placeholder="本课笔记 · 哪个小节有变化？你听到了什么？"
        maxLength={2000}
        value={progress.note ?? ''}
        onChange={(e) => mark({ note: e.target.value })}
      />
      <label className="flex items-center gap-2 text-sm">
        <input
          type="checkbox"
          className="size-4 accent-cyan"
          checked={!!progress.tried}
          onChange={(e) => mark({ tried: e.target.checked })}
        />
        我已动手练习，并对照试听或核对了文件
      </label>
      <div className="flex flex-wrap items-center gap-3">
        {!progress.done ? (
          <Button
            disabled={!ok || !right || !progress.tried}
            onClick={() => {
              mark({ done: Date.now() })
              toast({ title: '完成第 ' + (idx + 1) + ' 课', variant: 'success' })
            }}
          >
            完成本课
          </Button>
        ) : (
          <span className="text-cyan">✓ 已完成本课</span>
        )}
        {!right && (
          <button
            className="text-sm text-amber"
            onClick={() => {
              show(false)
              requestAnimationFrame(() =>
                document.getElementById('academy-quiz')?.scrollIntoView({ block: 'center' }),
              )
            }}
          >
            去完成理论自测
          </button>
        )}
        {!desk && (
          <Button variant="outline" onClick={() => open(u, true)}>
            打开练习台
          </Button>
        )}
        {idx + 1 < units.length ? (
          <Button className="ml-auto" variant="ghost" onClick={() => open(units[idx + 1]!)}>
            下一课
            <ArrowRight />
          </Button>
        ) : (
          <Button className="ml-auto" asChild variant="outline">
            <Link to="/vocal#vocal-workshop">继续录音与混音 →</Link>
          </Button>
        )}
      </div>
    </section>
  )
  return (
    <div className="space-y-5">
      <header className="space-y-4">
        <div className="flex flex-wrap items-center gap-4">
          <div className="mr-auto">
            <div className="font-mono text-xs tracking-[.2em] text-amber">
              创作课 / {pad(idx + 1)} · {units.length}
            </div>
            <h1 className="mt-2 text-3xl font-semibold">{desk ? u.title : '作曲与编曲'}</h1>
          </div>
          <div className="text-right text-xs text-muted-foreground">
            <p>
              {done} / {units.length} 课完成 · {state || '独立学习草稿'}
            </p>
            <div className="mt-2 h-1.5 w-52 overflow-hidden rounded-full bg-muted">
              <div
                className="h-full bg-cyan"
                style={{ width: (100 * done) / units.length + '%' }}
              />
            </div>
          </div>
          <Button variant={desk ? 'outline' : 'default'} onClick={() => open(u, !desk)}>
            {desk ? (
              <>
                <BookOpen />
                返回讲解
              </>
            ) : (
              <>
                <SlidersHorizontal />
                打开练习台
              </>
            )}
          </Button>
        </div>
        {state === '保存失败' && (
          <p className="text-amber" role="alert">
            本机写入失败，请检查空间，离开前先导出作品。
            <Button variant="outline" onClick={retry}>
              重试保存
            </Button>
          </p>
        )}
        {!desk && (
          <p className="text-sm text-muted-foreground">
            从第一个音写到一首 2–3 分钟的作品。三章共用同一份草稿，课程可自由选学。
            <Link to="/course" className="text-cyan">
              {' '}
              回到乐理课堂 →
            </Link>
          </p>
        )}
      </header>
      {!desk ? (
        <div className="grid items-start gap-6 lg:grid-cols-[15rem_minmax(0,1fr)]">
          <aside className="space-y-3 lg:sticky lg:top-4">
            <div className="relative">
              <Search className="absolute left-3 top-3 size-4 text-muted-foreground" />
              <Input
                aria-label="搜索制作课"
                className="pl-9"
                placeholder="搜贝斯、旋律、和弦…"
                value={filter}
                onChange={(e) => search(e.target.value)}
              />
            </div>
            <label className="flex items-center gap-2 text-xs text-muted-foreground">
              <input type="checkbox" checked={remaining} onChange={(e) => only(e.target.checked)} />
              仅看未完成<span className="ml-auto">{results.length} 课</span>
            </label>
            <nav
              aria-label="制作课程目录"
              className="max-h-56 space-y-4 overflow-y-auto pr-1 lg:max-h-[calc(100vh-12rem)]"
            >
              {!results.length && (
                <button
                  className="py-3 text-sm text-amber"
                  onClick={() => {
                    search('')
                    only(false)
                  }}
                >
                  没有匹配课程，重置筛选
                </button>
              )}
              {chapters.map((c) => {
                const visible = c.lessons.filter((t) => results.includes(t))
                return visible.length ? (
                  <div key={c.title}>
                    <h2 className="mb-1 text-xs font-semibold text-muted-foreground">
                      {c.tag} · {c.title}
                    </h2>
                    {visible.map((t) => (
                      <button
                        key={t.id}
                        aria-current={t === u ? 'step' : undefined}
                        onClick={() => open(t)}
                        className={cn(
                          'focus-ring flex w-full items-start gap-2 rounded-lg px-2 py-2 text-left text-sm',
                          t === u ? 'bg-amber/10 text-amber' : 'hover:bg-muted',
                        )}
                      >
                        <span className="num pt-0.5 text-xs opacity-80">
                          {pad(units.indexOf(t) + 1)}
                        </span>
                        <span className="flex-1">{t.title}</span>
                        {book.progress[t.id]?.done && (
                          <Check aria-label="已完成" className="size-4 text-cyan" />
                        )}
                      </button>
                    ))}
                  </div>
                ) : null
              })}
            </nav>
            <Link className="block text-sm text-cyan" to="/vocal#vocal-workshop">
              录音与后期实操 →
            </Link>
          </aside>
          <article className="min-w-0 space-y-5" key={u.id}>
            <div className="flex items-center gap-2 text-xs text-muted-foreground">
              <span className="mr-auto text-cyan">
                {ch.tag} / 约 {u.minutes} 分钟
              </span>
              <Button
                size="sm"
                variant="ghost"
                disabled={!idx}
                aria-label="上一课"
                onClick={() => open(units[idx - 1]!)}
              >
                <ArrowLeft />
              </Button>
              <Button
                size="sm"
                variant="ghost"
                aria-label="下一课"
                disabled={idx === units.length - 1}
                onClick={() => open(units[idx + 1]!)}
              >
                <ArrowRight />
              </Button>
            </div>
            <h2 className="text-2xl font-semibold">{u.title}</h2>
            <p className="border-l-2 border-amber pl-4 text-sm leading-6">{u.goal}</p>
            {u.theory.map((p) => (
              <p key={p} className="text-[15px] leading-7">
                {p}
              </p>
            ))}
            <EarLab id={u.id} />
            <p className="text-sm leading-7">
              <span className="mr-3 text-cyan">听辨重点</span>
              {u.listen}
            </p>
            <Quiz
              key={u.id}
              unit={u}
              answer={progress.answer}
              choose={(answer) => mark({ answer })}
            />
            <section className="space-y-4">
              <h3 className="font-semibold">跟着做</h3>
              {u.steps.map((v, i) => (
                <button
                  className="group flex w-full items-start gap-3 text-left text-sm leading-7"
                  key={i}
                  onClick={() => {
                    open(u, true)
                    focus(i)
                  }}
                >
                  <span className="num text-amber">{pad(i + 1)}</span>
                  <span className="flex-1 group-hover:text-cyan">{v}</span>
                  <ChevronRight className="mt-1 size-4 text-muted-foreground" />
                </button>
              ))}
              <p className="rounded-xl bg-muted p-4 text-sm leading-7">遇到问题？ {u.fix}</p>
            </section>
            {task}
            <div className="space-y-2 text-sm">
              <p className="text-xs text-muted-foreground">
                延伸观看 · B 站，需联网，软件操作以本课为准
              </p>
              <a
                className="inline-flex items-center gap-1 text-cyan"
                href={'https://www.bilibili.com/video/' + ch.video + '/'}
                target="_blank"
                rel="noopener noreferrer"
              >
                {ch.label}
                <ExternalLink className="size-4" />
              </a>
              <p className="leading-6 text-muted-foreground">{ch.cue}</p>
            </div>
          </article>
        </div>
      ) : (
        <>
          <div className="sticky top-0 z-20 rounded-2xl border border-cyan/30 bg-card p-4 shadow-soft">
            <div className="flex flex-wrap items-center gap-2 text-xs">
              <span className="mr-auto text-cyan">
                跟做 {step + 1} / {u.steps.length}
              </span>
              <Button
                variant="ghost"
                size="sm"
                disabled={step === 0}
                onClick={() => focus(step - 1)}
              >
                上一步
              </Button>
              <Button
                variant="outline"
                size="sm"
                disabled={step + 1 === u.steps.length}
                onClick={() => focus(step + 1)}
              >
                下一步
              </Button>
              <button
                className="text-amber"
                onClick={() =>
                  document.getElementById('academy-check')?.scrollIntoView({ block: 'center' })
                }
              >
                检查练习 {checks.filter(([v]) => v).length}/{checks.length} ↓
              </button>
            </div>
            <p className="mt-1 text-sm leading-6">{u.steps[step]}</p>
          </div>
          <PracticeTools
            tab={tab}
            load={(c) => {
              if (
                !c.score ||
                saving ||
                !confirm(
                  '载入「' + c.title + '」的副本并替换当前练习草稿？未存入作品集的改动会丢失。',
                )
              )
                return
              history([])
              ahead([])
              reload((x) => x + 1)
              patch({
                title: (c.title + ' · 练习').slice(0, 40),
                score: c.score,
                workId: undefined,
                savedKey: undefined,
                published: false,
                exports: [],
              })
            }}
            book={book}
            rename={(title) => patch({ title, published: false, exports: [] })}
            saving={saving}
            publish={() => void publish()}
            change={change}
            reset={reset}
            canUndo={!!past.length}
            canRedo={!!future.length}
            undo={() => {
              ahead((f) => [book.score, ...f])
              history((p) => p.slice(0, -1))
              setScore(past.at(-1)!)
            }}
            redo={() => {
              history((p) => [...p, book.score])
              ahead((f) => f.slice(1))
              setScore(future[0]!)
            }}
          />
          <StudioWorkspace
            score={book.score}
            onChange={(s) => change(s, false)}
            compositionId={book.workId ?? null}
            title={book.title}
            dirty={!book.published}
            onSave={publish}
            features={features}
            arrangeUnlocked
            instrument={profile.instrument}
            editorKey={'practice-' + key}
            tab={tab}
            onTabChange={setTab}
            onExported={exported}
          />
          <div className="space-y-2 rounded-xl bg-muted p-4 text-sm leading-6">
            <p>试听时 {u.listen}</p>
            <p>遇到问题 {u.fix}</p>
          </div>
          {task}
          <Button variant="ghost" onClick={top}>
            ↑ 回到练习工具
          </Button>
        </>
      )}
    </div>
  )
}
function Quiz({
  unit,
  answer,
  choose,
}: {
  unit: Unit
  answer?: string
  choose: (s: string) => void
}) {
  const [question, yes, no, why] = unit.quiz
  const [flip] = useState(() => Math.random() < 0.5)
  return (
    <section id="academy-quiz" className={panel + ' space-y-3'}>
      <h3 className="text-xs font-semibold text-amber">理论自测</h3>
      <p className="font-medium">{question}</p>
      {(flip ? [yes, no] : [no, yes]).map((v) => (
        <button
          key={v}
          aria-pressed={answer === v}
          className={cn(
            'flex w-full items-center gap-2 rounded-lg border px-3 py-2 text-left text-sm',
            answer === v ? 'border-cyan text-cyan' : 'border-border hover:bg-muted',
          )}
          onClick={() => choose(v)}
        >
          {answer === v ? (
            <CheckCircle2 className="size-4 shrink-0" />
          ) : (
            <Circle className="size-4 shrink-0" />
          )}
          {v}
        </button>
      ))}
      {answer && (
        <p role="status" className="text-sm leading-6">
          {answer === yes ? '答对了。' : '再试一次。'}
          {why}
        </p>
      )}
    </section>
  )
}
