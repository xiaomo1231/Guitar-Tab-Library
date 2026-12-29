import { useEffect, useState } from 'react'
import { Link } from 'react-router-dom'
import { Bookmark, Check } from 'lucide-react'
import { lessonById } from '@/course/stages'
import type { Lesson } from '@/course/types'
import { review, recallCards } from '@/course/recall'
import { Button } from '@/shared/ui/Button'
import { readBook, save } from '@/course/recallStorage'
export function LessonBookmark({ id }: { id: string }) {
  const [saved, set] = useState(() => !!readBook()[id]?.saved)
  useEffect(() => save(id, { seen: Date.now() }), [id])
  return (
    <Button
      size="sm"
      variant="ghost"
      aria-pressed={saved}
      onClick={() => {
        save(id, { saved: !saved })
        set(!saved)
      }}
    >
      <Bookmark className={saved ? 'fill-amber text-amber' : ''} />
      {saved ? '已收藏' : '收藏本课'}
    </Button>
  )
}
export function LessonRecall({ lesson, stage }: { lesson: Lesson; stage: number }) {
  const [shown, show] = useState(false)
  const [state, change] = useState(() => readBook()[lesson.id] ?? {})
  const [graded, grade] = useState(false)
  const card = recallCards[lesson.id]
  if (!card) return null
  const [question, answer, experiment, related] = card
  const other = lessonById(related)
  function mark(yes: boolean) {
    const next = review(state, yes, Date.now())
    save(lesson.id, { level: next.level, due: next.due })
    change(next)
    grade(true)
  }
  return (
    <section id="recall" className="scroll-mt-20 rounded-3xl border border-cyan/30 bg-card p-6">
      <div className="flex flex-wrap items-center justify-between gap-2 text-xs text-muted-foreground">
        <span className="font-medium text-cyan">课后回想 · 自评不影响解锁</span>
        {state.due && (
          <span>
            下次复习{' '}
            {new Date(state.due).toLocaleString('zh-CN', {
              month: 'short',
              day: 'numeric',
              hour: '2-digit',
              minute: '2-digit',
            })}
          </span>
        )}
      </div>
      <h2 className="my-4 text-xl font-semibold">{question}</h2>
      {!shown ? (
        <Button variant="outline" size="sm" onClick={() => show(true)}>
          想好后看讲解
        </Button>
      ) : (
        <div className="space-y-4">
          <p className="leading-7">{answer}</p>
          <p className="rounded-xl bg-muted/50 p-4 text-sm leading-6">
            <strong className="mr-2 text-amber">动手验证</strong>
            {experiment}
          </p>
          <div className="flex flex-wrap gap-3">
            {graded ? (
              <>
                <span className="inline-flex items-center gap-1 text-sm text-success">
                  <Check className="h-4 w-4" />
                  已安排复习
                </span>
                <Link className="text-sm text-cyan" to="/course?filter=due">
                  查看待复习课程 →
                </Link>
              </>
            ) : (
              <>
                <Button size="sm" variant="outline" onClick={() => mark(false)}>
                  再想一次 · 10 分钟后
                </Button>
                <Button size="sm" onClick={() => mark(true)}>
                  能解释了 · 延后复习
                </Button>
              </>
            )}
          </div>
        </div>
      )}
      <div className="mt-5 flex flex-wrap gap-x-5 gap-y-2 border-t border-border pt-4 text-sm">
        {other && other.stage <= stage && (
          <Link className="text-cyan" to={'/course/' + other.id}>
            关联课 · {other.title} →
          </Link>
        )}
        <a className="text-cyan" href="#creation">
          回到微创作 ↑
        </a>
        <Link className="text-cyan" to="/academy">
          作曲与编曲教程 →
        </Link>
      </div>
    </section>
  )
}
