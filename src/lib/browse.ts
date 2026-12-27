// Addresses of the lists: /browse/weapon?path=star-wars/melee
import type { EntryType } from '@/types/entry'

export const stepsQuery = (steps: string[]): string =>
  steps.length ? `path=${steps.map(encodeURIComponent).join('/')}` : ''

export const browsePath = (type: EntryType, steps: string[] = []): string =>
  `/browse/${type}${steps.length ? `?${stepsQuery(steps)}` : ''}`

/** `cat` and `sub` come from older links; `cat=modifier` is a list of its own. */
export function readSteps(params: URLSearchParams): { steps: string[]; modifiers: boolean } {
  const cat = params.get('cat')
  const modifiers = cat === 'modifier'
  const path = params.get('path')?.split('/') ?? (modifiers ? [] : [cat, params.get('sub')])
  return { steps: path.filter((x): x is string => !!x), modifiers }
}
