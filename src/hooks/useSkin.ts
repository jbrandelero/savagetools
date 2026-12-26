import { useEffect, useLayoutEffect, useState } from 'react'
import { useLibrary } from '@/store/useLibrary'
import { isSkinId, type SkinId } from '@/lib/skins'

const STYLE_ID = 'st-custom-css'

/**
 * `?safe` anywhere in the address leaves custom CSS out — the way back for
 * someone whose CSS hid the very page where it is edited.
 */
export function useSafeMode(): boolean {
  const read = () => /[?&]safe\b/.test(window.location.href)
  const [safe, setSafe] = useState(read)
  useEffect(() => {
    const onHash = () => setSafe(read())
    window.addEventListener('hashchange', onHash)
    return () => window.removeEventListener('hashchange', onHash)
  }, [])
  return safe
}

/** The bundled skin behind the active one. */
export function useSkinBase(): SkinId {
  const skin = useLibrary((s) => s.skin)
  const custom = useLibrary((s) => s.customSkins)
  const base = custom.find((s) => s.id === skin)?.base ?? skin
  return isSkinId(base) ? base : 'classic'
}

/** Applies the active skin and its custom CSS to the document. */
export function useSkin() {
  const base = useSkinBase()
  const css = useLibrary((s) => s.skinCss[s.skin] ?? '')
  const safe = useSafeMode()

  // Layout effects: the first paint already wears the skin.
  useLayoutEffect(() => {
    document.documentElement.dataset.skin = base
  }, [base])

  useLayoutEffect(() => {
    let style = document.getElementById(STYLE_ID)
    if (!style) {
      style = document.createElement('style')
      style.id = STYLE_ID
    }
    style.textContent = safe ? '' : css
    // (Re)appended last, so it wins over the bundled stylesheets.
    document.head.append(style)
  }, [css, safe])
}
