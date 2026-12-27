import { useEffect, type ReactNode } from 'react'
import { Icon } from '@/components/Icon'
import { useT } from '@/hooks'

/**
 * Centered dialog over a dimmed page. Closes on its button, on a backdrop click
 * and on Escape. The title stays in place and what is under it scrolls.
 */
export function Modal({
  title,
  onClose,
  children,
  wide,
  small,
}: {
  title: string
  onClose: () => void
  children: ReactNode
  /** Roomier panel, for forms with side-by-side columns. */
  wide?: boolean
  /** Just big enough for a question. */
  small?: boolean
}) {
  const { t } = useT()
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose()
    }
    document.addEventListener('keydown', onKey)
    return () => document.removeEventListener('keydown', onKey)
  }, [onClose])

  return (
    <div
      className="fixed inset-0 z-[90] flex items-start justify-center p-2 sm:p-4 sm:pt-[max(1rem,6dvh)]"
      role="dialog"
      aria-modal="true"
      aria-label={title}
    >
      <div className="absolute inset-0 bg-black/50" onClick={onClose} />
      <div
        className={`st-modal relative z-10 flex max-h-full w-full flex-col st-panel rounded border border-black/10 bg-parchment shadow-xl dark:border-white/10 dark:bg-night ${
          wide ? 'max-w-3xl' : small ? 'max-w-sm' : 'max-w-2xl'
        }`}
      >
        <div className="flex shrink-0 items-center justify-between gap-2 px-4 pb-2 pt-4">
          <h2 className="font-display text-lg font-bold text-blood">{title}</h2>
          <button
            onClick={onClose}
            aria-label={t.encounters.close}
            title={t.encounters.close}
            className="-mr-2 flex h-9 w-9 shrink-0 items-center justify-center rounded opacity-75 hover:bg-black/5 hover:opacity-100 dark:hover:bg-white/10"
          >
            <Icon name="close" />
          </button>
        </div>
        <div className="min-h-0 overflow-y-auto overscroll-contain px-4 pb-4 pt-1">{children}</div>
      </div>
    </div>
  )
}
