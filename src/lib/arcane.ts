// What an Arcane Background says at the top of its text: "PERÍCIA ARCANA: Usar a
// Força (Espírito). PODERES INICIAIS: 3. PONTOS DE PODER: 10."
import type { Character } from '@/types/character'
import type { SourcedEntry } from '@/types/entry'
import { newSkill } from '@/lib/ancestry'
import { resolveText } from '@/lib/localized'
import { skillNamed } from '@/lib/swade'
import { fold } from '@/lib/text'

export function applyArcaneBackground(
  c: Character,
  e: SourcedEntry,
  skills: SourcedEntry[],
  lang: string,
): Character {
  if (!e.key.startsWith('arcane-background:')) return c
  const text = resolveText(e.description, lang)
  const skillText = text.match(/(?:per[ií]cia arcana|arcane skill):\s*([^.(]+)/i)?.[1].trim()
  const points = Number(text.match(/(?:pontos de poder|power points):\s*(\d+)/i)?.[1] ?? 0)
  // Never replaces what a first background already set.
  const next = { ...c, arcaneBackground: c.arcaneBackground || resolveText(e.name, lang) }
  if (points > c.maxPP) {
    next.maxPP = points
    next.play = { ...c.play, pp: points }
  }
  if (!skillText) return next
  const own = skillNamed(c, fold(skillText))
  const added = own ? undefined : newSkill(skillText, skills, lang)
  if (added) next.skills = [...c.skills, added]
  const current = c.skills.some((s) => s.id === c.arcaneSkillId)
  if (!current) next.arcaneSkillId = own?.id ?? added?.id ?? ''
  return next
}
