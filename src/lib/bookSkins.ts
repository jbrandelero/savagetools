// Skins that come inside books: what is accepted from them and how they are found.
import type { Book, BookSkin } from '@/types/book'
import type { LocalizedText } from '@/types/entry'
import { isText } from '@/lib/rules'
import { isSkinId, type SkinVars } from '@/lib/skins'

type Raw = Record<string, unknown>
const isObj = (v: unknown): v is Raw => !!v && typeof v === 'object' && !Array.isArray(v)

/**
 * Whether some CSS asks for something outside the book. Books are passed
 * around, and an image on another site would tell it who is reading.
 */
export function reachesOut(css: string): boolean {
  const plain = css
    // Escapes could spell any of the words below.
    .replace(/\\([0-9a-f]{1,6})\s?/gi, (_, h: string) => {
      const n = parseInt(h, 16)
      return n > 0 && n < 0x110000 ? String.fromCodePoint(n) : ''
    })
    .replace(/\\/g, '')
    .replace(/\/\*[\s\S]*?\*\//g, '')
    .replace(/url\(\s*(?:"data:[^"]*"|'data:[^']*'|data:[^)"']*|["']?#[^)]*)\s*\)/gi, '')
  return /@import|url\(|image-set\(|\bsrc\(|\bimage\(|\/\//i.test(plain)
}

/** A value that stays inside its own declaration. */
const isValue = (v: unknown): v is string =>
  typeof v === 'string' &&
  !/[;{}"']/.test(v.replace(/"[^"\\\n]*"|'[^'\\\n]*'/g, '')) &&
  !reachesOut(v)

function readVars(raw: unknown): Record<string, string> | undefined {
  if (!isObj(raw)) return undefined
  const list = Object.entries(raw).filter(
    (x): x is [string, string] => /^--st-[a-z-]+$/.test(x[0]) && isValue(x[1]),
  )
  return list.length ? Object.fromEntries(list) : undefined
}

export function readSkins(raw: unknown): BookSkin[] | undefined {
  if (!Array.isArray(raw)) return undefined
  const skins = raw.flatMap((x): BookSkin[] => {
    if (!isObj(x) || typeof x.id !== 'string' || !x.id || !isText(x.name)) return []
    const light = readVars(x.light)
    const dark = readVars(x.dark)
    const css = typeof x.css === 'string' && !reachesOut(x.css) ? x.css : undefined
    return [
      {
        id: x.id,
        name: x.name as LocalizedText,
        ...(isText(x.description) ? { description: x.description as LocalizedText } : {}),
        ...(typeof x.base === 'string' && isSkinId(x.base) ? { base: x.base } : {}),
        ...(light ? { light } : {}),
        ...(dark ? { dark } : {}),
        ...(css ? { css } : {}),
      },
    ]
  })
  return skins.length ? skins : undefined
}

export const bookSkinId = (book: string, skin: string) => `book:${book}:${skin}`

export interface FoundSkin {
  /** What the app keeps when it is picked. */
  uid: string
  book: Book
  skin: BookSkin
}

export const skinsIn = (books: Book[]): FoundSkin[] =>
  books.flatMap((book) =>
    (book.skins ?? []).map((skin) => ({ uid: bookSkinId(book.id, skin.id), book, skin })),
  )

export const varsOf = (s: BookSkin): SkinVars => ({ light: s.light, dark: s.dark })
