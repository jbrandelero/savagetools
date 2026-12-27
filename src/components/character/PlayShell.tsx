import { useEffect, useState, type ReactNode } from 'react'
import { Icon } from '@/components/Icon'
import { useT } from '@/hooks'
import { useMedia } from '@/hooks/useMedia'
import { Toaster } from '@/components/Toaster'
import { FullscreenIcon } from '@/components/icons'
import { BTN_PRIMARY } from './ui'

const HINT_KEY = 'swade-play-hint'

/** Full screen, whether it came from the button or from F11. */
export function useFullscreen() {
  const byBrowser = useMedia('(display-mode: fullscreen)')
  const [byPage, setByPage] = useState(() => !!document.fullscreenElement)
  useEffect(() => {
    const sync = () => setByPage(!!document.fullscreenElement)
    document.addEventListener('fullscreenchange', sync)
    return () => document.removeEventListener('fullscreenchange', sync)
  }, [])
  return {
    on: byBrowser || byPage,
    // F11 can only be undone with F11, and iPhones have no such mode.
    canToggle: document.fullscreenEnabled && (byPage || !byBrowser),
    toggle: () =>
      void (
        document.fullscreenElement
          ? document.exitFullscreen()
          : document.documentElement.requestFullscreen()
      ).catch(() => {}),
  }
}

/** The whole screen for the table: no site menu and no footer. */
export function PlayShell({ children }: { children: ReactNode }) {
  // The sheet has no button to leave full screen, so it ends with play mode.
  useEffect(
    () => () => {
      if (document.fullscreenElement) void document.exitFullscreen().catch(() => {})
    },
    [],
  )
  return (
    <div className="st-app st-play flex h-[100dvh] flex-col overflow-hidden bg-parchment text-ink dark:bg-night dark:text-parchment">
      <FullscreenHint />
      {children}
      <Toaster />
    </div>
  )
}

/** Suggests full screen until it is on or dismissed (for this visit). */
function FullscreenHint() {
  const { t } = useT()
  const { on, canToggle, toggle } = useFullscreen()
  const touch = useMedia('(pointer: coarse)')
  const [hidden, setHidden] = useState(() => sessionStorage.getItem(HINT_KEY) === 'off')
  if (on || hidden || (touch && !canToggle)) return null
  const dismiss = () => {
    sessionStorage.setItem(HINT_KEY, 'off')
    setHidden(true)
  }
  return (
    <div
      role="note"
      className="flex shrink-0 items-center gap-2 border-b border-brass/40 bg-brass/15 px-3 py-1 text-sm"
    >
      <span className="mr-auto">{touch ? t.play.hintTouch : t.play.hintKey}</span>
      {canToggle && (
        <button onClick={toggle} className={`${BTN_PRIMARY} flex items-center gap-2`}>
          <FullscreenIcon className="h-4 w-4" />
          {t.play.fullscreen}
        </button>
      )}
      <button onClick={dismiss} aria-label={t.play.dismiss} className="w-11 shrink-0">
        <Icon name="close" />
      </button>
    </div>
  )
}
