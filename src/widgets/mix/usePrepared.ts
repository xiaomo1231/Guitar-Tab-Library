import { useState, useEffect, useRef } from 'react'
import type { MixSettings } from '@/songs/singTypes'
import type { RefNote } from '@/songs/singAlong'
import type { PhraseSpan } from '@/audio/fx/autoLevel'
import { prepareVoice, prepKey, needsPrep } from '@/audio/fx/voicePrep'
export function usePrepared(
  raw: AudioBuffer | null,
  mix: MixSettings,
  phrases: readonly PhraseSpan[],
  notes?: RefNote[],
) {
  const key = raw && needsPrep(mix) ? prepKey(mix, phrases, notes) : ''
  const [finished, save] = useState<{
    input: AudioBuffer
    key: string
    output?: AudioBuffer
    error?: string
  }>()
  const [progress, show] = useState(0)
  const [attempt, retry] = useState(0)
  const current = useRef({ mix, phrases, notes })
  current.current = { mix, phrases, notes }
  useEffect(() => {
    if (!raw || !key) return
    const ctrl = new AbortController()
    show(0)
    const timer = setTimeout(() => {
      const { mix, phrases, notes } = current.current
      void prepareVoice(raw, mix, phrases, notes, ctrl.signal, (n) => show(Math.floor(n * 100)))
        .then((output) => {
          if (!ctrl.signal.aborted) save({ input: raw, key, output })
        })
        .catch((e) => {
          if (!ctrl.signal.aborted) save({ input: raw, key, error: String(e) })
        })
    }, 180)
    return () => {
      clearTimeout(timer)
      ctrl.abort()
    }
  }, [raw, key, attempt])
  const ready = finished?.input === raw && finished.key === key ? finished : null
  return {
    voice: ready?.output ?? raw,
    prepping: !!key && !ready,
    error: ready?.error,
    progress,
    retry: () => {
      save(undefined)
      retry((n) => n + 1)
    },
  }
}
