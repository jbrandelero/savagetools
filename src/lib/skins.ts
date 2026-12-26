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
  '--st-on-accent',
  '--st-highlight',
  '--st-bar',
  '--st-bar-text',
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
