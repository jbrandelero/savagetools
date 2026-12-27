/** How a character's 3D dice look. */
export const DICE_FINISHES = ['plastic', 'metal', 'crystal'] as const
export type DiceFinish = (typeof DICE_FINISHES)[number]

export interface DiceSkin {
  body: string
  ink: string
  /** The Wild Die stands apart from the others. */
  wildBody: string
  wildInk: string
  finish: DiceFinish
}

const skin = (
  body: string,
  ink: string,
  wildBody: string,
  wildInk: string,
  finish: DiceFinish,
): DiceSkin => ({ body, ink, wildBody, wildInk, finish })

/** Starting points; every color can be changed from there. */
export const DICE_PRESETS = {
  classic: skin('#8f1d1d', '#fff4dc', '#d9a62e', '#1d1610', 'plastic'),
  bone: skin('#e9dcc0', '#3a2413', '#5c2e14', '#f3e6cb', 'plastic'),
  night: skin('#17181d', '#e8c25a', '#e8c25a', '#17181d', 'plastic'),
  steel: skin('#aab2bd', '#14181d', '#c8862f', '#1b1005', 'metal'),
  gold: skin('#e0ab3c', '#2a1902', '#8d97a5', '#0f1216', 'metal'),
  sapphire: skin('#1f6fe0', '#ffffff', '#8b3df0', '#ffffff', 'crystal'),
  emerald: skin('#12a35e', '#ffffff', '#e0572b', '#ffffff', 'crystal'),
} satisfies Record<string, DiceSkin>

export type DicePreset = keyof typeof DICE_PRESETS

export const DEFAULT_DICE: DiceSkin = DICE_PRESETS.classic

export const sameSkin = (a: DiceSkin, b: DiceSkin) =>
  (Object.keys(a) as (keyof DiceSkin)[]).every((k) => a[k] === b[k])

/** Anything saved or imported, with what is missing or broken filled in. */
export function diceSkinFrom(x: unknown): DiceSkin {
  const o = (x && typeof x === 'object' ? x : {}) as Record<string, unknown>
  const color = (k: Exclude<keyof DiceSkin, 'finish'>) => {
    const v = o[k]
    return typeof v === 'string' && /^#[0-9a-f]{6}$/i.test(v) ? v : DEFAULT_DICE[k]
  }
  return {
    body: color('body'),
    ink: color('ink'),
    wildBody: color('wildBody'),
    wildInk: color('wildInk'),
    finish: DICE_FINISHES.find((f) => f === o.finish) ?? DEFAULT_DICE.finish,
  }
}
