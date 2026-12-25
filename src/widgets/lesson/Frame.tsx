import { Play, Square } from 'lucide-react'
import { Button } from '@/shared/ui/Button'

/** Card around a playable lesson example. */
export function Frame({ title, children, action }: { title: string; children: React.ReactNode; action?: React.ReactNode }) {
  return (
    <figure className="rounded-2xl border border-border/80 bg-card p-5 surface-gradient">
      <figcaption className="mb-3 flex items-center justify-between gap-4">
        <span className="font-medium">{title}</span>
        {action}
      </figcaption>
      {children}
    </figure>
  )
}

export function PlayButton({ playing, onClick }: { playing: boolean; onClick: () => void }) {
  return (
    <Button variant="outline" size="sm" onClick={onClick}>
      {playing ? <Square /> : <Play />} {playing ? '播放中' : '播放'}
    </Button>
  )
}
