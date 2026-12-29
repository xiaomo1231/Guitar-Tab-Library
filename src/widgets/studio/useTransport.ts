import { useEffect, useRef } from 'react'
// The arrangement engine has a single live rig. Keep its UI owner in sync when
// switching between an excerpt and the full score without remounting either editor.
let current: (() => void) | undefined
export function useTransport(cancel: () => void) {
  const fn = useRef(cancel)
  fn.current = cancel
  const owner = useRef(() => fn.current())
  useEffect(() => {
    const id = owner.current
    return () => {
      if (current === id) current = undefined
    }
  }, [])
  return () => {
    current?.()
    current = owner.current
  }
}
