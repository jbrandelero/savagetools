export const SKIN_IDS = ['classic', 'medieval', 'scifi', 'starwars'] as const
export type SkinId = (typeof SKIN_IDS)[number]

export function isSkinId(id: string): id is SkinId {
  return (SKIN_IDS as readonly string[]).includes(id)
}

/** Variables every skin defines, in the order the template lists them. */
export const SKIN_VARS = [
  '--st-paper',
  '--st-ink',
  '--st-night',
  '--st-raised',
  '--st-accent',
  '--st-accent-text',
  '--st-on-accent',
  '--st-highlight',
  '--st-on-highlight',
  '--st-bar',
  '--st-bar-text',
  '--st-bar-highlight',
  '--st-panel-border',
  '--st-radius',
  '--st-font-body',
  '--st-font-display',
  '--st-font-size',
  '--st-background',
] as const

/** First line of an exported skin, so importing it restores name and base. */
export function skinHeader(name: string, base: SkinId): string {
  return `/* savagetools-skin: ${JSON.stringify({ name: name.replace(/\*\//g, ''), base })} */`
}

export function parseSkinFile(text: string): { name?: string; base?: SkinId; css: string } {
  const m = text.match(/^\s*\/\* savagetools-skin: (\{.*\}) \*\/\r?\n?/)
  if (!m) return { css: text }
  const css = text.slice(m[0].length)
  try {
    const head = JSON.parse(m[1]) as { name?: unknown; base?: unknown }
    return {
      name: typeof head.name === 'string' ? head.name : undefined,
      base: typeof head.base === 'string' && isSkinId(head.base) ? head.base : undefined,
      css,
    }
  } catch {
    return { css }
  }
}

/** The skin the user puts together; there is always one to pick. */
export const CUSTOM_SKIN = 'custom'

export type SkinMode = 'light' | 'dark'
/** Values chosen on screen, by variable, for each mode. */
export type SkinVars = Partial<Record<SkinMode, Record<string, string>>>

/** The colors of a mode, in pairs with what they are read against. */
export const SKIN_COLORS: Record<SkinMode, { name: string; on?: string }[]> = {
  light: [
    { name: '--st-paper' },
    { name: '--st-ink', on: '--st-paper' },
    { name: '--st-accent' },
    { name: '--st-on-accent', on: '--st-accent' },
    { name: '--st-accent-text', on: '--st-paper' },
    { name: '--st-highlight', on: '--st-paper' },
    { name: '--st-on-highlight', on: '--st-highlight' },
    { name: '--st-bar' },
    { name: '--st-bar-text', on: '--st-bar' },
    { name: '--st-bar-highlight', on: '--st-bar' },
    { name: '--st-panel-border' },
  ],
  dark: [
    { name: '--st-night' },
    { name: '--st-raised' },
    { name: '--st-paper', on: '--st-night' },
    { name: '--st-accent' },
    { name: '--st-on-accent', on: '--st-accent' },
    { name: '--st-accent-text', on: '--st-night' },
    { name: '--st-highlight', on: '--st-night' },
    { name: '--st-on-highlight', on: '--st-highlight' },
    { name: '--st-bar' },
    { name: '--st-bar-text', on: '--st-bar' },
    { name: '--st-bar-highlight', on: '--st-bar' },
    { name: '--st-panel-border' },
  ],
}

export const SKIN_FONTS = [
  "system-ui, -apple-system, 'Segoe UI', Roboto, sans-serif",
  'Georgia, serif',
  "'Oswald', 'Arial Narrow', sans-serif",
  "'EB Garamond', Georgia, serif",
  "'Cinzel', Georgia, serif",
  "'Rajdhani', system-ui, sans-serif",
  "'Orbitron', system-ui, sans-serif",
  "'Barlow', system-ui, sans-serif",
  "'Barlow Condensed', 'Arial Narrow', sans-serif",
]

const SCOPE: Record<SkinMode, string> = { light: ':root:not(.dark)', dark: ':root.dark' }

/** The values chosen on screen as CSS, ahead of what the user writes. */
export function varsCss(vars: SkinVars | undefined): string {
  return (Object.keys(SCOPE) as SkinMode[])
    .flatMap((mode) => {
      const list = Object.entries(vars?.[mode] ?? {})
      return list.length
        ? [`${SCOPE[mode]} {\n${list.map(([k, v]) => `  ${k}: ${v};`).join('\n')}\n}`]
        : []
    })
    .join('\n')
}

/** Red, green and blue of any CSS color, over white when it is see-through. */
export function rgbOf(color: string): [number, number, number] {
  const ctx = document.createElement('canvas').getContext('2d', { willReadFrequently: true })
  if (!ctx) return [0, 0, 0]
  ctx.fillStyle = '#888'
  ctx.fillStyle = color
  ctx.fillRect(0, 0, 1, 1)
  const [r, g, b, a] = ctx.getImageData(0, 0, 1, 1).data
  // See-through colors come back as the color they are made of.
  return a ? [r, g, b] : [136, 136, 136]
}

export const hexOf = (color: string): string =>
  '#' + rgbOf(color).map((n) => n.toString(16).padStart(2, '0')).join('')

export function contrast(a: string, b: string): number {
  const light = (c: string) => {
    const [r, g, bl] = rgbOf(c).map((v) => {
      const x = v / 255
      return x <= 0.03928 ? x / 12.92 : ((x + 0.055) / 1.055) ** 2.4
    })
    return 0.2126 * r + 0.7152 * g + 0.0722 * bl
  }
  const [x, y] = [light(a), light(b)]
  return (Math.max(x, y) + 0.05) / (Math.min(x, y) + 0.05)
}
