import { useRef, useState, type ReactNode } from 'react'
import { cn } from '@/shared/lib/utils'

interface RollViewportProps {
  children: ReactNode
  bars: number
  barWidth: number
  keyWidth: number
  rowHeight: number
  lane?: number
  labels: { name: string; dark?: boolean; tonic?: boolean }[]
  onKey?: (index: number) => void
  className?: string
}

/** The header stays inside the same two-axis scroller as the SVG. Only the
 * narrow key strip is duplicated, so the original cell coordinates stay exact. */
export function RollViewport({
  children,
  bars,
  barWidth,
  keyWidth,
  rowHeight,
  lane = 0,
  labels,
  onKey,
  className,
}: RollViewportProps) {
  const viewport = useRef<HTMLDivElement>(null)
  const [pinned, pin] = useState(false)
  const [target, select] = useState(0)
  const numbers = Array.from({ length: bars }, (_, i) => i + 1)
  function jump(bar: number) {
    if (!viewport.current || !bar) return
    viewport.current.scrollLeft = (bar - 1) * barWidth
    pin(viewport.current.scrollLeft > 0)
    select(bar)
  }
  return (
    <div className="min-w-0 space-y-1.5">
      <div className="flex flex-wrap items-center gap-2 text-xs text-muted-foreground">
        <label className="inline-flex items-center gap-2">
          定位小节
          <select
            className="focus-ring rounded-lg border border-border bg-card px-2 py-1 text-foreground"
            value=""
            onChange={(e) => jump(Number(e.target.value))}
          >
            <option value="">跳至…</option>
            {numbers.map((n) => (
              <option key={n} value={n}>
                第 {n} 小节
              </option>
            ))}
          </select>
        </label>
        <span>共 {bars} 小节</span>
        <span className="ml-auto">
          每小节 {onKey ? 8 : 16} 格 · 每拍 {onKey ? 2 : 4} 格
        </span>
      </div>
      <div
        ref={viewport}
        onScroll={(e) => pin(e.currentTarget.scrollLeft > 0)}
        className={cn(
          'isolate overflow-auto rounded-2xl border border-border/70 bg-background/60',
          className,
        )}
      >
        <div
          className="sticky top-0 z-20 flex h-6 select-none bg-card font-mono text-xs"
          style={{ width: keyWidth + barWidth * bars }}
        >
          <span
            style={{ width: keyWidth }}
            className="sticky left-0 flex items-center justify-center bg-muted text-[10px] text-muted-foreground"
          >
            小节
          </span>
          {numbers.map((n) => (
            <span
              key={n}
              style={{ width: barWidth }}
              className={cn(
                'flex items-center border-l border-border px-2',
                n === target ? 'bg-amber/15 font-semibold text-amber' : 'text-foreground',
              )}
            >
              {n}
            </span>
          ))}
        </div>
        {pinned && (
          <div className="sticky left-0 z-10 h-0" style={{ width: keyWidth }}>
            <div className="border-r border-border bg-card" style={{ paddingTop: lane }}>
              {labels.map(({ name, dark, tonic }, i) => {
                const style = { height: rowHeight }
                const cls = cn(
                  'flex w-full items-center justify-end pr-1.5 font-mono text-[10px] leading-none',
                  dark ? 'bg-muted' : 'bg-card',
                  tonic ? 'text-amber' : 'text-foreground',
                  onKey && 'hover:text-cyan',
                )
                return onKey ? (
                  <button
                    key={name}
                    type="button"
                    aria-label={'试听 ' + name}
                    className={cls}
                    style={style}
                    onClick={() => onKey(i)}
                  >
                    {name}
                  </button>
                ) : (
                  <span key={name} className={cls} style={style}>
                    {name}
                  </span>
                )
              })}
            </div>
          </div>
        )}
        {children}
      </div>
    </div>
  )
}
