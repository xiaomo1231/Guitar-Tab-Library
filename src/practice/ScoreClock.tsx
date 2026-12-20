import { useEffect, useState } from 'react'
import { Button } from '@/shared/ui/Button'
import { assign, fail, selected, update } from './store'
import { localDateKey } from '@/services/progressRules'
import { names, type Target } from './plan'
export function ScoreClock({ target }: { target: Target }) {
  const [seconds, set] = useState(0)
  const [running, run] = useState(false)
  const [pending, wait] = useState(false)
  const [mode] = useState(selected)
  async function start() {
    wait(true)
    try {
      await assign(target, mode)
      run(true)
    } catch (e) {
      fail(e)
    } finally {
      wait(false)
    }
  }
  useEffect(() => {
    if (!running) return
    let prev = Date.now()
    const flush = () => {
      const delta = Math.min(5, Math.floor((Date.now() - prev) / 1000))
      if (!delta) return
      const date = localDateKey(new Date(prev))
      prev += delta * 1000
      set((n) => n + delta)
      void update(
        mode,
        (p) => ({ seconds: p.seconds.map((v, i) => (i === 4 ? v + delta : v)), target }),
        date,
      ).catch((e) => {
        run(false)
        fail(e)
      })
    }
    const id = setInterval(flush, 1000)
    return () => {
      clearInterval(id)
      flush()
    }
  }, [running, mode, target])
  return (
    <Button
      title="计时会把这首曲子设为今日练曲，离开谱面后自动停止"
      variant="outline"
      size="sm"
      disabled={pending}
      onClick={() => (running ? run(false) : void start())}
    >
      {running ? '暂停' : names[mode] + '练曲计时'} {Math.floor(seconds / 60)}:
      {String(seconds % 60).padStart(2, '0')}
    </Button>
  )
}
