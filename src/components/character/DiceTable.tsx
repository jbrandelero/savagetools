import { useEffect, useRef, useState } from 'react'
import type { Stage } from '@/lib/dice3d'
import type { DiceSkin } from '@/lib/diceSkin'
import type { Throw } from '@/lib/throws'

/** How long a result waits for the 3D code to arrive. */
const PATIENCE = 2500

/**
 * Dice and Bennies thrown over the console. Without 3D, or for who asks for less
 * motion, the result simply shows up.
 */
export function DiceTable({
  what,
  skin,
  onLanded,
}: {
  what: Throw | undefined
  skin: DiceSkin
  onLanded: (id: string) => void
}) {
  const host = useRef<HTMLDivElement>(null)
  const stage = useRef<Promise<Stage | undefined>>()
  const [rolling, setRolling] = useState(false)
  const latest = useRef({ skin, onLanded })
  latest.current = { skin, onLanded }

  useEffect(() => {
    let gone = false
    const reduced = window.matchMedia('(prefers-reduced-motion: reduce)').matches
    const ready = reduced
      ? Promise.resolve(undefined)
      : import('@/lib/dice3d').then((m) =>
          gone || !host.current ? undefined : m.createStage(host.current),
        )
    const safe = ready.catch(() => undefined)
    stage.current = safe
    return () => {
      gone = true
      void safe.then((s) => s?.dispose())
    }
  }, [])

  useEffect(() => {
    if (!what) return
    let over = false
    const land = () => {
      if (over) return
      over = true
      setRolling(false)
      latest.current.onLanded(what.id)
    }
    setRolling(true)
    const wait = window.setTimeout(land, PATIENCE)
    void stage.current?.then((s) => {
      window.clearTimeout(wait)
      if (over) return
      if (!s) return land()
      try {
        s.play(what, latest.current.skin, land)
      } catch {
        land()
      }
    })
    return () => {
      over = true
      window.clearTimeout(wait)
    }
  }, [what])

  return (
    <div
      aria-hidden
      onClick={() => void stage.current?.then((s) => s?.skip())}
      className={`fixed inset-0 z-[95] transition-colors duration-300 ${
        rolling ? 'bg-black/45' : 'pointer-events-none'
      }`}
    >
      <div ref={host} className="h-full w-full" style={{ opacity: 0 }} />
    </div>
  )
}
