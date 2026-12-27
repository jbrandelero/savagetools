import { useEffect, useLayoutEffect, useMemo, useState } from 'react'
import { useLibrary } from '@/store/useLibrary'
import { skinsIn, varsOf } from '@/lib/bookSkins'
import type { BookSkin } from '@/types/book'
import { isSkinId, varsCss, type SkinId } from '@/lib/skins'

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

/** The skin in use when it comes from a book that is on. */
function useBookSkin(): BookSkin | undefined {
  const skin = useLibrary((s) => s.skin)
  const books = useLibrary((s) => s.books)
  const active = useLibrary((s) => s.activeBookIds)
  const loading = useLibrary((s) => s.status !== 'ready')
  const copy = useLibrary((s) => s.bookSkin)
  return useMemo(() => {
    if (!skin.startsWith('book:')) return undefined
    if (loading) return copy
    return skinsIn(active.flatMap((id) => books[id] ?? [])).find((s) => s.uid === skin)?.skin
  }, [skin, books, active, loading, copy])
}

/** The bundled skin behind the active one. */
export function useSkinBase(): SkinId {
  const skin = useLibrary((s) => s.skin)
  const custom = useLibrary((s) => s.customSkins)
  const fromBook = useBookSkin()
  const base = fromBook ? (fromBook.base ?? 'classic') : (custom.find((s) => s.id === skin)?.base ?? skin)
  return isSkinId(base) ? base : 'classic'
}

/** Applies the active skin and its custom CSS to the document. */
export function useSkin() {
  const base = useSkinBase()
  const written = useLibrary((s) => s.skinCss[s.skin] ?? '')
  const vars = useLibrary((s) => s.customSkins.find((x) => x.id === s.skin)?.vars)
  const fromBook = useBookSkin()
  const css = useMemo(
    () =>
      (fromBook ? [varsCss(varsOf(fromBook)), fromBook.css] : [varsCss(vars), written])
        .filter(Boolean)
        .join('\n'),
    [fromBook, vars, written],
  )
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
