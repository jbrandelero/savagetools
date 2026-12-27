import { useRef, type MouseEvent, type PointerEvent } from 'react'

/** How long a press takes to become a question. */
const HOLD = 1000
/** Fields keep their own long press, to select text. */
const FIELDS = 'input, select, textarea, a'
/** Presses already taken: the innermost thing held is the one that answers. */
const taken = new WeakSet<Event>()

/**
 * Press and hold for what is under the finger to explain itself. The click that
 * ends the hold is swallowed, so holding a button never triggers it.
 */
export function useHold(onHold: () => void) {
  const timer = useRef<number>()
  const held = useRef(false)
  const cancel = () => window.clearTimeout(timer.current)
  return {
    onPointerDown(e: PointerEvent) {
      held.current = false
      cancel()
      const { target } = e
      if (e.button !== 0 || taken.has(e.nativeEvent)) return
      // A card pulled from here is drawn elsewhere, but its events still come up.
      if (!(target instanceof Element) || !e.currentTarget.contains(target)) return
      if (target.closest(FIELDS)) return
      taken.add(e.nativeEvent)
      timer.current = window.setTimeout(() => {
        held.current = true
        onHold()
      }, HOLD)
    },
    onPointerUp: cancel,
    onPointerCancel: cancel,
    onPointerLeave: cancel,
    onClickCapture(e: MouseEvent) {
      cancel()
      // A keyboard "click" carries no count.
      if (held.current && e.detail > 0) {
        e.preventDefault()
        e.stopPropagation()
      }
      held.current = false
    },
    onContextMenu(e: MouseEvent) {
      // Touch screens open it on a long press, before the hold is over.
      const touch = (e.nativeEvent as globalThis.PointerEvent).pointerType === 'touch'
      if (touch && !(e.target instanceof Element && e.target.closest(FIELDS))) e.preventDefault()
    },
  }
}
