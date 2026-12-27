import { useRef, useState, type KeyboardEvent, type ReactNode } from 'react'
import { Icon } from '@/components/Icon'
import { useT } from '@/hooks'
import { LinkedText } from '@/components/LinkedText'
import {
  newPage,
  nextMark,
  PAGE_COLORS,
  readLine,
  toggleTask,
  type NotePage,
  type PageColor,
} from '@/lib/notebook'
import { BTN, INPUT } from './ui'

export const COLOR: Record<PageColor, string> = {
  gold: '#c9932f',
  red: '#b3372f',
  green: '#3f8f57',
  blue: '#3a78b5',
  purple: '#8455ad',
  gray: '#808080',
}

type Template = 'blank' | 'session' | 'people' | 'quests' | 'places'
const TEMPLATES: [Template, PageColor][] = [
  ['blank', 'gold'],
  ['session', 'red'],
  ['people', 'blue'],
  ['quests', 'green'],
  ['places', 'purple'],
]

/** Tabbed notes of a character, to write in or to read with the lists live. */
export function Notebook({
  pages,
  onChange,
  page: wanted,
  onPage,
  className = '',
}: {
  pages: NotePage[]
  onChange: (fn: (pages: NotePage[]) => NotePage[]) => void
  /** The open page, by id; the first one when there is none. */
  page: string | undefined
  onPage: (id: string) => void
  className?: string
}) {
  const { t, uiLang } = useT()
  const tn = t.characters.notebook
  const area = useRef<HTMLTextAreaElement>(null)
  const [reading, setReading] = useState(() => pages.some((p) => p.text.trim()))
  const [adding, setAdding] = useState(false)

  const index = Math.max(
    0,
    pages.findIndex((p) => p.id === wanted),
  )
  const page = pages[index]
  const nameOf = (p: NotePage, i: number) => p.title.trim() || `${tn.page} ${i + 1}`
  const patch = (p: Partial<NotePage>) =>
    onChange((all) => all.map((x) => (x.id === page.id ? { ...x, ...p } : x)))
  const today = () => new Date().toLocaleDateString(uiLang)

  const add = (template: Template, color: PageColor) => {
    const made = newPage({
      color,
      title: template === 'blank' ? '' : tn.templates[template],
      text: template === 'blank' ? '' : tn.starts[template].replace('{date}', today()),
    })
    onChange((all) => [...all, made])
    onPage(made.id)
    setAdding(false)
    setReading(false)
  }
  const move = (by: number) =>
    onChange((all) => {
      const from = all.findIndex((x) => x.id === page.id)
      const next = [...all]
      const [taken] = next.splice(from, 1)
      next.splice(from + by, 0, taken)
      return next
    })
  const remove = () => {
    if ((page.text.trim() || page.title.trim()) && !confirm(tn.removeConfirm)) return
    const next = pages[index + 1] ?? pages[index - 1] ?? newPage()
    onChange((all) => {
      const left = all.filter((x) => x.id !== page.id)
      return left.length ? left : [next]
    })
    onPage(next.id)
  }

  /** Types over a stretch of the text as the player would, so undo still works. */
  const type = (text: string, from: number, to: number) => {
    const el = area.current
    if (!el) return
    el.focus()
    el.setSelectionRange(from, to)
    if (document.execCommand(text ? 'insertText' : 'delete', false, text)) return
    el.setRangeText(text, from, to, 'end')
    el.dispatchEvent(new Event('input', { bubbles: true }))
  }
  /** Puts a mark before each line selected, or takes it away. */
  const mark = (prefix: string) => {
    const el = area.current
    if (!el) return
    const from = el.value.lastIndexOf('\n', el.selectionStart - 1) + 1
    const end = el.value.indexOf('\n', el.selectionEnd)
    const to = end < 0 ? el.value.length : end
    const lines = el.value.slice(from, to).split('\n')
    const has = lines.every((l) => l.startsWith(prefix))
    type(lines.map((l) => (has ? l.slice(prefix.length) : prefix + l)).join('\n'), from, to)
  }
  const wrap = (around: string) => {
    const el = area.current
    if (!el) return
    const { selectionStart: from, selectionEnd: to } = el
    type(around + el.value.slice(from, to) + around, from, to)
    if (from === to) el.setSelectionRange(from + around.length, from + around.length)
  }
  const onKeyDown = (e: KeyboardEvent<HTMLTextAreaElement>) => {
    const el = e.currentTarget
    if ((e.ctrlKey || e.metaKey) && (e.key === 'b' || e.key === 'i')) {
      e.preventDefault()
      return wrap(e.key === 'b' ? '**' : '*')
    }
    if (e.key !== 'Enter' || e.shiftKey || e.nativeEvent.isComposing) return
    if (el.selectionStart !== el.selectionEnd) return
    const at = el.selectionStart
    const from = el.value.lastIndexOf('\n', at - 1) + 1
    const next = nextMark(el.value.slice(from, at))
    if (next === undefined) return
    e.preventDefault()
    // An empty item ends the list.
    if (next === '') type('', from, at)
    else type(`\n${next}`, at, at)
  }

  const tools: [string, ReactNode, () => void][] = [
    [tn.heading, 'T', () => mark('# ')],
    [tn.bold, <strong>N</strong>, () => wrap('**')],
    [tn.italic, <em className="font-serif">I</em>, () => wrap('*')],
    [tn.list, '•', () => mark('- ')],
    [tn.task, '☑', () => mark('- [ ] ')],
    [tn.quote, '❝', () => mark('> ')],
    [
      tn.date,
      '📅',
      () => {
        const el = area.current
        if (!el) return
        const at = el.selectionEnd
        const fresh = at === 0 || el.value[at - 1] === '\n'
        type(`${fresh ? '' : '\n'}# ${today()}\n`, at, at)
      },
    ],
  ]

  return (
    <div className={`flex min-h-0 flex-col ${className}`}>
      <div className="flex shrink-0 items-end border-b border-black/15 dark:border-white/15">
        <div role="tablist" aria-label={t.characters.notes} className="flex min-w-0 gap-1 overflow-x-auto">
          {pages.map((p, i) => (
            <button
              key={p.id}
              role="tab"
              aria-selected={p === page}
              onClick={() => onPage(p.id)}
              style={{ borderTopColor: COLOR[p.color] }}
              className={`max-w-[11rem] shrink-0 truncate rounded-t border border-b-0 border-t-4 border-black/15 px-3 py-1 text-sm dark:border-white/15 ${
                p === page
                  ? 'bg-black/5 font-semibold dark:bg-white/10'
                  : 'opacity-70 hover:opacity-100'
              }`}
            >
              {nameOf(p, i)}
            </button>
          ))}
        </div>
        <button
          onClick={() => setAdding(!adding)}
          aria-expanded={adding}
          aria-label={tn.add}
          title={tn.add}
          className="w-11 shrink-0 py-1 text-xl opacity-80 hover:opacity-100"
        >
          +
        </button>
      </div>
      {adding && (
        <div className="flex shrink-0 flex-wrap gap-1.5 pt-2">
          {TEMPLATES.map(([id, color]) => (
            <button key={id} onClick={() => add(id, color)} className={BTN}>
              <span
                aria-hidden
                className="mr-1.5 inline-block h-3 w-3 rounded-full align-[-1px]"
                style={{ background: COLOR[color] }}
              />
              {tn.templates[id]}
            </button>
          ))}
        </div>
      )}

      <div className="flex shrink-0 flex-wrap items-center gap-2 py-2">
        <input
          value={page.title}
          onChange={(e) => patch({ title: e.target.value })}
          placeholder={nameOf(page, index)}
          aria-label={tn.title}
          className={`${INPUT} !w-auto min-w-[8rem] flex-1 font-display !text-base font-bold`}
        />
        <div role="group" aria-label={tn.color} className="flex">
          {PAGE_COLORS.map((color) => (
            <button
              key={color}
              onClick={() => patch({ color })}
              aria-label={tn.colors[color]}
              title={tn.colors[color]}
              aria-pressed={page.color === color}
              className="flex h-8 w-7 items-center justify-center"
            >
              <span
                className={`h-4 w-4 rounded-full ${
                  page.color === color ? 'ring-2 ring-current ring-offset-1 ring-offset-transparent' : ''
                }`}
                style={{ background: COLOR[color] }}
              />
            </button>
          ))}
        </div>
        <div className="flex gap-1">
          <button
            onClick={() => move(-1)}
            disabled={index === 0}
            aria-label={tn.left}
            title={tn.left}
            className={`${BTN} w-9`}
          >
            <Icon name="backward" />
          </button>
          <button
            onClick={() => move(1)}
            disabled={index === pages.length - 1}
            aria-label={tn.right}
            title={tn.right}
            className={`${BTN} w-9`}
          >
            <Icon name="forward" />
          </button>
          <button onClick={remove} aria-label={tn.remove} title={tn.remove} className={`${BTN} w-9`}>
            <Icon name="close" />
          </button>
        </div>
        <button onClick={() => setReading(!reading)} className={`${BTN} font-semibold`}>
          {reading ? tn.write : tn.read}
        </button>
      </div>

      {reading ? (
        <div
          key={page.id}
          className="min-h-[8rem] flex-1 overflow-y-auto overscroll-contain rounded border border-black/10 p-3 leading-relaxed dark:border-white/10 [&_button]:min-h-0"
        >
          {page.text.trim() ? (
            <NoteText
              text={page.text}
              onTask={(line) => patch({ text: toggleTask(page.text, line) })}
            />
          ) : (
            <p className="opacity-75">{tn.empty}</p>
          )}
        </div>
      ) : (
        <>
          <div role="toolbar" aria-label={tn.format} className="flex shrink-0 flex-wrap gap-1 pb-2">
            {tools.map(([label, face, run]) => (
              <button
                key={label}
                // Keeps the selection in the text.
                onMouseDown={(e) => e.preventDefault()}
                onClick={run}
                aria-label={label}
                title={label}
                className={`${BTN} min-w-[2.5rem]`}
              >
                {face}
              </button>
            ))}
          </div>
          <textarea
            key={page.id}
            ref={area}
            value={page.text}
            onChange={(e) => patch({ text: e.target.value })}
            onKeyDown={onKeyDown}
            placeholder={tn.placeholder}
            aria-label={nameOf(page, index)}
            className={`${INPUT} min-h-[12rem] flex-1 resize-none !p-3 !text-base leading-relaxed`}
          />
        </>
      )}
    </div>
  )
}

const HEADING = ['', 'text-xl', 'text-lg', 'text-base']

/** Without `onTask` the page is only to be read. */
export function NoteText({ text, onTask }: { text: string; onTask?: (line: number) => void }) {
  return (
    <>
      {text.split('\n').map((raw, i) => {
        const line = readLine(raw)
        switch (line.kind) {
          case 'blank':
            return <div key={i} className="h-3" />
          case 'rule':
            return <hr key={i} className="my-3 border-black/20 dark:border-white/20" />
          case 'title':
            return (
              <p
                key={i}
                role="heading"
                aria-level={line.level + 2}
                className={`mt-2 font-display font-bold text-blood first:mt-0 dark:text-brass ${HEADING[line.level]}`}
              >
                <Inline text={line.text} />
              </p>
            )
          case 'task':
            return (
              <div key={i} className="flex items-start gap-2">
                <input
                  type="checkbox"
                  checked={line.done}
                  disabled={!onTask}
                  onChange={() => onTask?.(i)}
                  aria-label={line.text}
                  className="mt-1 h-5 w-5 shrink-0"
                  style={{ accentColor: 'var(--st-accent)' }}
                />
                <span className={line.done ? 'line-through opacity-75' : ''}>
                  <Inline text={line.text} />
                </span>
              </div>
            )
          case 'item':
          case 'numbered':
            return (
              <div key={i} className="flex gap-2 pl-1">
                <span>{'mark' in line ? line.mark : '•'}</span>
                <span>
                  <Inline text={line.text} />
                </span>
              </div>
            )
          case 'quote':
            return (
              <blockquote key={i} className="border-l-4 border-brass pl-3 italic opacity-90">
                <Inline text={line.text} />
              </blockquote>
            )
          default:
            return (
              <p key={i}>
                <Inline text={line.text} />
              </p>
            )
        }
      })}
    </>
  )
}

/** Bold, italics, and the names the books know as links. */
function Inline({ text }: { text: string }) {
  return (
    <>
      {text.split(/(\*\*[^*]+\*\*|\*[^*\s][^*]*\*)/).map((part, i) =>
        part.startsWith('**') && part.length > 4 ? (
          <strong key={i}>
            <LinkedText text={part.slice(2, -2)} />
          </strong>
        ) : part.startsWith('*') && part.length > 2 ? (
          <em key={i}>
            <LinkedText text={part.slice(1, -1)} />
          </em>
        ) : (
          <LinkedText key={i} text={part} />
        ),
      )}
    </>
  )
}
