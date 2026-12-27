import { newId } from '@/lib/id'

export const PAGE_COLORS = ['gold', 'red', 'green', 'blue', 'purple', 'gray'] as const
export type PageColor = (typeof PAGE_COLORS)[number]

/** One tab of a character's notebook. */
export interface NotePage {
  id: string
  title: string
  color: PageColor
  /** Plain text with a few marks: # title, - item, - [ ] task, > quote, **bold**. */
  text: string
}

export const newPage = (p: Partial<NotePage> = {}): NotePage => ({
  id: newId(),
  title: '',
  color: 'gold',
  text: '',
  ...p,
})

/** Saved pages, or the single note sheets had before; never without a page. */
export function notebookFrom(pages: unknown, note: unknown): NotePage[] {
  const read = (Array.isArray(pages) ? pages : []).flatMap((x): NotePage[] => {
    if (!x || typeof x !== 'object') return []
    const o = x as Record<string, unknown>
    const str = (v: unknown) => (typeof v === 'string' ? v : '')
    return [
      newPage({
        ...(str(o.id) && { id: str(o.id) }),
        title: str(o.title),
        color: PAGE_COLORS.find((k) => k === o.color) ?? 'gold',
        text: str(o.text),
      }),
    ]
  })
  return read.length ? read : [newPage({ text: typeof note === 'string' ? note : '' })]
}

const TASK = /^(\s*[-*] \[)([ xX])(\] ?)(.*)$/

export type NoteLine =
  | { kind: 'title'; level: number; text: string }
  | { kind: 'task'; done: boolean; text: string }
  | { kind: 'item' | 'quote' | 'text'; text: string }
  | { kind: 'numbered'; mark: string; text: string }
  | { kind: 'rule' | 'blank' }

export function readLine(line: string): NoteLine {
  const task = TASK.exec(line)
  if (task) return { kind: 'task', done: task[2] !== ' ', text: task[4] }
  const title = /^(#{1,3})\s+(.*)$/.exec(line)
  if (title) return { kind: 'title', level: title[1].length, text: title[2] }
  const item = /^\s*[-*•] (.*)$/.exec(line)
  if (item) return { kind: 'item', text: item[1] }
  const numbered = /^\s*(\d+[.)]) (.*)$/.exec(line)
  if (numbered) return { kind: 'numbered', mark: numbered[1], text: numbered[2] }
  const quote = /^> ?(.*)$/.exec(line)
  if (quote) return { kind: 'quote', text: quote[1] }
  if (/^\s*-{3,}\s*$/.test(line)) return { kind: 'rule' }
  return line.trim() ? { kind: 'text', text: line } : { kind: 'blank' }
}

/** Ticks or unticks the task on a line. */
export const toggleTask = (text: string, index: number) =>
  text
    .split('\n')
    .map((line, i) =>
      i === index ? line.replace(TASK, (_, a, x, b, c) => a + (x === ' ' ? 'x' : ' ') + b + c) : line,
    )
    .join('\n')

/** What starts the next line when Enter is pressed in a list; '' ends the list. */
export function nextMark(line: string): string | undefined {
  const m = /^(\s*(?:[-*] \[[ xX]\] |[-*] |(\d+)([.)]) ))(.*)$/.exec(line)
  if (!m) return undefined
  if (!m[4].trim()) return ''
  if (m[2]) return `${Number(m[2]) + 1}${m[3]} `
  return m[1].replace(/\[[xX]\]/, '[ ]')
}
