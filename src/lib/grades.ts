// Enhanced items (`fields.grades`): one entry sold in several grades.
import type { Entry } from '@/types/entry'

export const GRADES = [
  'standard',
  'premium',
  'prototype',
  'advanced',
  'legendary',
  'artifact',
] as const
export type Grade = (typeof GRADES)[number]

/** The "G" in the item texts. */
export const GRADE_VALUE: Record<Grade, number> = {
  standard: 1,
  premium: 1,
  prototype: 2,
  advanced: 2,
  legendary: 3,
  artifact: 3,
}

const PRICE: Record<Grade, number> = {
  standard: 500,
  premium: 1500,
  prototype: 4000,
  advanced: 10000,
  legendary: 25000,
  artifact: 60000,
}

export function isGrade(v: unknown): v is Grade {
  return GRADES.includes(v as Grade)
}

/** Grades the item exists in; empty for ordinary items. */
export function gradesOf(entry: Entry): Grade[] {
  const raw = entry.fields?.grades
  return Array.isArray(raw) ? raw.filter(isGrade) : []
}

export function gradePrice(entry: Entry, grade: Grade): number {
  // Consumables cost a tenth.
  return PRICE[grade] / (entry.tags?.includes('consumivel') ? 10 : 1)
}

/** Modification slots at a grade: 1, or "2+G" for a chassis. */
export function slotsOf(entry: Entry, grade: Grade): number | undefined {
  const raw = entry.fields?.slots
  if (typeof raw === 'number') return raw
  if (typeof raw !== 'string') return undefined
  const terms = raw.split('+').map((x) => (/^\s*g\s*$/i.test(x) ? GRADE_VALUE[grade] : Number(x)))
  return terms.some(Number.isNaN) ? undefined : terms.reduce((a, b) => a + b, 0)
}
