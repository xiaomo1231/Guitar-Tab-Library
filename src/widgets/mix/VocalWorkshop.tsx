import { useEffect, useRef, useState } from 'react'
import { Link, useLocation } from 'react-router-dom'
import { Check, ChevronDown, Headphones } from 'lucide-react'
import { lessonById } from '@/mixing/lessons'
import { Button } from '@/shared/ui/Button'
import { cn } from '@/shared/lib/utils'
import { readWorkshop, vocalSteps, workshopKey, type WorkshopProgress } from './vocalWorkshopSteps'

function resume() {
  try {
    return readWorkshop(localStorage.getItem(workshopKey))
  } catch {
    return readWorkshop(null)
  }
}

/** One selectable step at a time. Completing this does not modify the project or grant course credit. */
export function VocalWorkshop({ desk = false }: { desk?: boolean }) {
  const { hash } = useLocation()
  const [expanded, expand] = useState(hash === '#vocal-workshop')
  const [state, update] = useState(resume)
  const [ephemeral, temporary] = useState(false)
  const [choice, answer] = useState<number>()
  const root = useRef<HTMLElement>(null)
  const i = vocalSteps.findIndex((s) => s.id === state.step)
  const step = vocalSteps[i]!
  const done = state.done.includes(step.id)
  const correct = choice === step.answer
  function persist(next: WorkshopProgress) {
    update(next)
    try {
      localStorage.setItem(workshopKey, JSON.stringify(next))
      temporary(false)
    } catch {
      temporary(true)
    }
  }
  function select(step: string) {
    persist({ ...state, step })
    answer(undefined)
    root.current?.scrollIntoView?.({ block: 'nearest' })
  }
  useEffect(() => {
    if (hash === '#vocal-workshop') {
      expand(true)
      root.current?.scrollIntoView?.({ block: 'start' })
    }
  }, [hash])
  return (
    <section
      ref={root}
      id="vocal-workshop"
      aria-label="人声制作实操课"
      className="scroll-mt-6 rounded-2xl border border-border bg-card"
    >
      <button
        type="button"
        onClick={() => expand(!expanded)}
        aria-controls="vocal-lesson"
        aria-expanded={expanded}
        className="focus-ring flex w-full flex-wrap items-center gap-3 rounded-2xl px-4 py-3 text-left"
      >
        <Headphones aria-hidden className="size-5 text-amber" />
        <span className="font-semibold">人声制作实操课</span>
        <span className="flex-1 text-sm text-muted-foreground">
          {state.done.length === vocalSteps.length ? '已练完 · 可回看' : step.title}
        </span>
        <span className="num text-sm text-cyan">
          {state.done.length} / {vocalSteps.length}
        </span>
        <ChevronDown aria-hidden className={cn('size-4', expanded && 'rotate-180')} />
      </button>
      <div className="border-t border-border p-4" hidden={!expanded} id="vocal-lesson">
        <div className="flex flex-wrap items-center gap-2">
          <select
            className="focus-ring min-w-0 max-w-full rounded-lg border border-border bg-background px-2 py-1.5 text-sm"
            aria-label="选择人声实操步骤"
            value={state.step}
            onChange={(e) => select(e.target.value)}
          >
            {vocalSteps.map((s, n) => (
              <option value={s.id} key={s.id}>
                {state.done.includes(s.id) ? '✓ ' : ''}
                {String(n + 1).padStart(2, '0')} · {s.title}
              </option>
            ))}
          </select>
          <div className="ml-auto flex items-center gap-3 text-sm text-cyan">
            <Link className="focus-ring" to="/academy">
              作曲与编曲
            </Link>
            {desk ? (
              <Link className="focus-ring" to="/mixing">
                后期课堂
              </Link>
            ) : (
              <Link className="focus-ring" to="/vocal#vocal-workshop">
                在人声修音里跟练 →
              </Link>
            )}
          </div>
        </div>
        <div className="mt-4 grid items-start gap-5 text-sm leading-relaxed lg:grid-cols-[1.35fr_1fr]">
          <div className="space-y-3">
            <ol className="space-y-2">
              {step.actions.map((text, index) => (
                <li className="flex items-baseline gap-2" key={text}>
                  <span className="num text-amber">{index + 1}.</span>
                  <span>{text}</span>
                </li>
              ))}
            </ol>
            <p className="border-l-2 border-cyan/50 pl-3">
              <strong className="mr-2 text-cyan">听什么</strong>
              {step.listen}
            </p>
            <details className="rounded-lg bg-muted/60 px-3 py-2">
              <summary className="focus-ring cursor-pointer text-muted-foreground">
                遇到问题怎么调
              </summary>
              <p className="mt-2">{step.fix}</p>
            </details>
          </div>
          <div className="space-y-3 rounded-xl bg-background p-4">
            <p className="font-medium">
              <span className="mr-2 text-amber">自测</span>
              {step.check}
            </p>
            <div className="space-y-2">
              {step.options.map((option, n) => (
                <button
                  key={option}
                  aria-pressed={choice === n}
                  className={cn(
                    'focus-ring block w-full rounded-lg border px-3 py-2 text-left transition-colors',
                    choice === n
                      ? correct
                        ? 'border-cyan bg-cyan/10'
                        : 'border-amber bg-amber/10'
                      : 'border-border hover:bg-muted',
                  )}
                  type="button"
                  onClick={() => answer(n)}
                >
                  {option}
                </button>
              ))}
            </div>
            <p role="status" className="text-sm text-muted-foreground">
              {choice === undefined
                ? '答对后，完成实际操作再打勾。'
                : correct
                  ? '答对了。' + step.why
                  : '再想一想。' + step.why}
            </p>
            <Button
              size="sm"
              variant={done ? 'outline' : 'default'}
              disabled={!correct && !done}
              onClick={() =>
                persist({
                  ...state,
                  done: done ? state.done.filter((id) => id !== step.id) : [...state.done, step.id],
                })
              }
            >
              <Check aria-hidden />
              {done ? '已练习 · 取消标记' : '我已完成这一步'}
            </Button>
          </div>
        </div>
        <div className="mt-4 flex flex-wrap items-center gap-3 text-xs text-muted-foreground">
          <span>配套示范</span>
          {step.lessons.map((id) => (
            <Link className="focus-ring text-cyan" key={id} to={'/mixing/' + id}>
              {lessonById(id)?.title}
            </Link>
          ))}
        </div>
        <div className="mt-3 flex flex-wrap items-center gap-2 border-t border-border pt-3">
          <span className="mr-auto text-xs text-muted-foreground">
            {ephemeral
              ? '本机存储不可用，进度仅本页有效。'
              : '进度保存在本机，和课程成绩、工程分开记录。'}
          </span>
          <Button
            variant="outline"
            size="sm"
            disabled={i === 0}
            onClick={() => select(vocalSteps[i - 1]!.id)}
          >
            上一步
          </Button>
          {i < vocalSteps.length - 1 ? (
            <Button
              size="sm"
              variant={done ? 'default' : 'outline'}
              onClick={() => select(vocalSteps[i + 1]!.id)}
            >
              下一步
            </Button>
          ) : state.done.length < vocalSteps.length ? (
            <Button
              size="sm"
              onClick={() => select(vocalSteps.find((s) => !state.done.includes(s.id))!.id)}
            >
              回到未完成步骤
            </Button>
          ) : (
            <Button size="sm" onClick={() => expand(false)}>
              完成并收起
            </Button>
          )}
        </div>
      </div>
    </section>
  )
}
