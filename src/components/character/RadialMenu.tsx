import { useEffect, useRef, useState, type KeyboardEvent } from 'react'
import { createPortal } from 'react-dom'
import { GameIcon, type IconName } from '@/components/GameIcon'
import { Icon } from '@/components/Icon'

export interface RadialItem {
  id: string
  label: string
  detail?: string
  icon: IconName
  /** Has a check on it, such as what is already in hand. */
  marked?: boolean
}

/** Room each item takes along the ring, and its height. */
const ITEM = 88
const EDGE = 8
const MIN_RADIUS = 112
const MAX_RADIUS = 190

/** Choices in a ring around where it was opened; what does not fit goes on another page. */
export function RadialMenu({
  label,
  more,
  anchor,
  items,
  current,
  onPick,
  onClose,
}: {
  label: string
  /** Name of the button to the next page. */
  more: string
  anchor: HTMLElement
  items: RadialItem[]
  current?: string
  onPick: (id: string) => void
  onClose: () => void
}) {
  const [, redraw] = useState(0)
  const [focus, setFocus] = useState(() => Math.max(0, items.findIndex((i) => i.id === current)))
  const buttons = useRef<(HTMLButtonElement | null)[]>([])

  useEffect(() => buttons.current[focus]?.focus(), [focus])
  useEffect(() => {
    const onResize = () => redraw((n) => n + 1)
    window.addEventListener('resize', onResize)
    return () => {
      window.removeEventListener('resize', onResize)
      anchor.focus()
    }
  }, [anchor])

  const { innerWidth: vw, innerHeight: vh } = window
  const widest = Math.max(
    80,
    Math.min(MAX_RADIUS, (Math.min(vw, vh) - ITEM) / 2 - EDGE),
  )
  const perPage = Math.max(3, Math.floor((2 * Math.PI * widest) / ITEM))
  const pages = Math.ceil(items.length / perPage)
  const page = Math.floor(focus / perPage)
  const shown = items.slice(page * perPage, (page + 1) * perPage)
  // The fullest page sets the size, so that turning it moves nothing.
  const ring = Math.min(items.length, perPage)
  const radius = Math.min(widest, Math.max(MIN_RADIUS, (ring * ITEM) / (2 * Math.PI)))
  const half = radius + ITEM / 2
  const at = anchor.getBoundingClientRect()
  const within = (middle: number, size: number) =>
    Math.max(half + EDGE, Math.min(size - half - EDGE, middle))
  const lit = items[focus]

  const onKeyDown = (e: KeyboardEvent) => {
    const step =
      e.key === 'ArrowRight' || e.key === 'ArrowDown' || (e.key === 'Tab' && !e.shiftKey)
        ? 1
        : e.key === 'ArrowLeft' || e.key === 'ArrowUp' || e.key === 'Tab'
          ? -1
          : 0
    if (!step && e.key !== 'Escape') return
    // The dialog under it leaves alone a key already taken.
    e.preventDefault()
    if (step) setFocus((focus + step + items.length) % items.length)
    else onClose()
  }

  return createPortal(
    <div className="fixed inset-0 z-[68]" onKeyDown={onKeyDown}>
      <div className="absolute inset-0 bg-black/40" onClick={onClose} />
      <div
        role="menu"
        aria-label={label}
        style={{
          left: within(at.left + at.width / 2, vw) - half,
          top: within(at.top + at.height / 2, vh) - half,
          width: 2 * half,
          height: 2 * half,
        }}
        className="st-radial absolute rounded-full border border-black/20 bg-parchment shadow-2xl dark:border-white/20 dark:bg-night"
      >
        {shown.map((item, n) => {
          const i = page * perPage + n
          const angle = (2 * Math.PI * n) / shown.length - Math.PI / 2
          const on = item.id === current
          return (
            <button
              key={item.id}
              ref={(el) => {
                buttons.current[i] = el
              }}
              role="menuitemradio"
              aria-checked={on}
              aria-label={[item.label, item.detail].filter(Boolean).join(', ')}
              tabIndex={i === focus ? 0 : -1}
              onPointerEnter={(e) => e.pointerType === 'mouse' && setFocus(i)}
              onClick={() => {
                onPick(item.id)
                onClose()
              }}
              style={{
                left: half + radius * Math.cos(angle) - ITEM / 2,
                top: half + radius * Math.sin(angle) - ITEM / 2,
                width: ITEM,
                height: ITEM,
              }}
              className="group absolute flex flex-col items-center justify-center gap-0.5 outline-none"
            >
              <span
                className={`relative flex h-12 w-12 shrink-0 items-center justify-center rounded-full border group-focus-visible:ring-2 group-focus-visible:ring-blood ${
                  on
                    ? 'border-blood bg-blood text-on-accent'
                    : 'border-black/25 bg-black/5 text-blood group-hover:border-blood group-hover:bg-blood/15 dark:border-white/25 dark:bg-white/10 dark:text-brass'
                }`}
              >
                <GameIcon name={item.icon} className="h-7 w-7" />
                {item.marked && (
                  <span className="absolute -right-1 -top-1 flex h-5 w-5 items-center justify-center rounded-full bg-brass text-on-brass">
                    <Icon name="check" className="h-3 w-3" />
                  </span>
                )}
              </span>
              <span
                className={`line-clamp-2 w-full break-words px-1 text-center text-[11px] leading-[1.15] ${on ? 'font-semibold' : ''}`}
              >
                {item.label}
              </span>
            </button>
          )
        })}
        <div
          style={{ width: 2 * (radius - ITEM / 2), height: 2 * (radius - ITEM / 2) }}
          className="pointer-events-none absolute left-1/2 top-1/2 flex -translate-x-1/2 -translate-y-1/2 flex-col items-center justify-center text-center leading-tight"
        >
          {/* The names on the ring may be cut; here is the whole of it. */}
          <strong className="line-clamp-3 max-w-full break-words text-sm">{lit.label}</strong>
          {lit.detail && <span className="mt-0.5 text-xs tabular-nums opacity-75">{lit.detail}</span>}
          {pages > 1 && (
            <button
              tabIndex={-1}
              onClick={() => setFocus(((page + 1) % pages) * perPage)}
              className="pointer-events-auto mt-1 min-h-9 rounded border border-black/20 px-2 text-xs dark:border-white/20"
            >
              {more} {page + 1}/{pages}
            </button>
          )}
        </div>
      </div>
    </div>,
    document.querySelector('.st-play') ?? document.body,
  )
}
