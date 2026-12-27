import { createContext, useContext, useEffect, useRef, useState, type ReactNode } from 'react'
import { Icon } from '@/components/Icon'
import { createPortal } from 'react-dom'
import { useContentLang, useT } from '@/hooks'
import { useHold } from '@/hooks/useHold'
import { EntryBody } from '@/components/EntryView'
import { GameIcon, type IconName } from '@/components/GameIcon'
import { entryField, resolveText } from '@/lib/localized'
import { softBreaks, splitOutModifiers } from '@/lib/powerBuild'
import type { SourcedEntry } from '@/types/entry'

/** What the character's books say, by entry key. */
export const BookEntries = createContext<Map<string, SourcedEntry>>(new Map())

export type Fact = [label: string, value: string | number | false | undefined]

/** Something that comes with it, with a text of its own to read at the table. */
export type Extra = [name: string, text: string]

/** Cards laid out on the table; `wide` ones carry more controls. */
export function CardGrid({ wide, children }: { wide?: boolean; children: ReactNode }) {
  return (
    <div
      className={`grid gap-2.5 ${
        wide
          ? 'grid-cols-[repeat(auto-fill,minmax(min(100%,17rem),1fr))]'
          : 'grid-cols-[repeat(auto-fill,minmax(10rem,1fr))]'
      }`}
    >
      {children}
    </div>
  )
}

/**
 * One thing to consult at the table, as a playing card: icon, name, numbers and
 * text in sight. A tap pulls the card up, large and with the whole text, and
 * playing it (any button with `data-play`) puts it back.
 */
export function PlayCard({
  title,
  icon,
  badge,
  keys = [],
  text,
  note,
  extras = [],
  facts = [],
  inPlay,
  narrow,
  detail,
  image,
  children,
}: {
  title: string
  icon: IconName
  badge?: ReactNode
  /** Candidate book entries; the first one the books have is shown. */
  keys?: (string | undefined)[]
  /** Shown when no book has it. */
  text?: string
  /** The player's own words. */
  note?: string
  /** Modifications and chosen options. */
  extras?: Extra[]
  facts?: Fact[]
  /** In hand or worn: the card stands out. */
  inPlay?: boolean
  /** Name on a line of its own, so it fits whole. */
  narrow?: boolean
  /** What the pulled card shows instead of the numbers and the text. */
  detail?: ReactNode
  /** Stands in for the icon when the card is pulled. */
  image?: string
  /** Controls, at the foot of the card. */
  children?: ReactNode
}) {
  const { t } = useT()
  const lang = useContentLang()
  const books = useContext(BookEntries)
  const [open, setOpen] = useState(false)
  const hold = useHold(() => setOpen(true))
  const key = keys.find((k) => k && books.has(k))
  const entry = key ? books.get(key) : undefined
  const summary = entry ? resolveText(entry.summary, lang) : ''
  const body = entry
    ? splitOutModifiers(softBreaks(resolveText(entry.description, lang))).body
    : ''
  // Gear often has its whole text in the notes; an item's own note repeats them.
  const printed = entry && !note ? entryField(entry, 'notes', lang) : ''
  const preview = summary || body || printed || text || ''
  const shown = facts.filter(([, value]) => value !== undefined && value !== false && value !== '')

  const numbers = shown.length > 0 && (
    <dl className="flex flex-wrap gap-1">
      {shown.map(([label, value]) => (
        <div key={label} className="rounded bg-black/5 px-1.5 py-0.5 text-sm dark:bg-white/10">
          <dt className="inline text-xs opacity-70">{label} </dt>
          <dd className="inline font-semibold">{value}</dd>
        </div>
      ))}
    </dl>
  )

  const added = extras.map(([name, words], i) => (
    <span key={i} className="block text-sm leading-snug">
      <strong className="font-semibold">{name}</strong>
      {words && <span className="opacity-75">: {words}</span>}
    </span>
  ))

  return (
    <>
      <article
        {...hold}
        className={`${CARD} min-h-[11rem] flex-col p-2.5 ${
          inPlay ? 'border-brass ring-1 ring-brass' : 'border-black/20 dark:border-white/20'
        }`}
      >
        <GameIcon
          name={icon}
          className="pointer-events-none absolute -bottom-3 -right-3 h-28 w-28 opacity-[0.06]"
        />
        <button
          onClick={() => setOpen(true)}
          aria-haspopup="dialog"
          className="relative flex flex-1 flex-col gap-1.5 text-left"
        >
          {narrow && <CardName>{title}</CardName>}
          <span className="flex w-full items-center gap-2 border-b border-black/10 pb-1.5 dark:border-white/10">
            <IconSeal icon={icon} className="h-9 w-9 p-1.5" />
            <span className="min-w-0 flex-1">
              {!narrow && (
                <span className="block break-words font-display font-bold leading-tight">
                  {title}
                </span>
              )}
              {badge && <span className="block text-xs leading-tight opacity-70">{badge}</span>}
            </span>
          </span>
          {preview && (
            <span className="line-clamp-4 text-sm leading-snug opacity-90">{preview}</span>
          )}
          {note && <span className="line-clamp-3 text-sm italic leading-snug">{note}</span>}
          {added}
          {!preview && !note && !added.length && shown.length === 0 && <span className="text-sm opacity-75">{t.play.noText}</span>}
        </button>
        {(numbers || children) && (
          <div className="relative mt-2 space-y-2">
            {numbers}
            {children}
          </div>
        )}
      </article>
      {/* Outside the card, whose lift would drag it along. */}
      {open && (
        <PulledCard
          title={title}
          icon={icon}
          badge={badge}
          wide={!!detail}
          image={image}
          onClose={() => setOpen(false)}
        >
          {detail ? (
            <>
              {note && <p className="whitespace-pre-line italic">{note}</p>}
              {children && (
                <div className="flex flex-wrap items-end gap-x-6 gap-y-2 border-b border-black/10 pb-3 dark:border-white/10">
                  {children}
                </div>
              )}
              {detail}
            </>
          ) : (
            <>
              {numbers}
              {note && <p className="whitespace-pre-line italic">{note}</p>}
              {added}
              {summary && !body.includes(summary) && <p className="font-medium">{summary}</p>}
              {entry ? (
                // Links inside the text are not finger-sized buttons.
                <div className="space-y-3 [&_button]:min-h-0">
                  <EntryBody entry={entry} />
                </div>
              ) : (
                <p className="whitespace-pre-line leading-relaxed">
                  {preview || (!note && t.play.noText)}
                </p>
              )}
              {children && (
                <div className="border-t border-black/10 pt-3 dark:border-white/10">{children}</div>
              )}
            </>
          )}
        </PulledCard>
      )}
    </>
  )
}

const CARD =
  'st-playing-card relative flex min-w-0 overflow-hidden rounded-lg border bg-white/50 shadow transition duration-150 motion-safe:hover:-translate-y-1 motion-safe:hover:shadow-lg dark:bg-raised'

/** Shrinks a long name to the width of its card instead of breaking it. */
function CardName({ children }: { children: string }) {
  return (
    <span className="block w-full [container-type:inline-size]">
      <span
        className="block font-display font-bold leading-tight"
        style={{ fontSize: `clamp(0.65rem, ${Math.floor(1000 / (children.length * 0.6)) / 10}cqw, 1rem)` }}
      >
        {children}
      </span>
    </span>
  )
}

/** A small card for what has only a name and a die, such as an attribute. */
export function MiniCard({
  title,
  icon,
  keys,
  text,
  children,
}: Explained & { children: ReactNode }) {
  const [open, setOpen] = useState(false)
  const hold = useHold(() => setOpen(true))
  return (
    <>
      <article
        {...hold}
        className={`${CARD} items-center gap-1 border-black/20 p-1 max-sm:flex-col sm:gap-1.5 sm:p-1.5 dark:border-white/20`}
      >
        <GameIcon
          name={icon}
          className="pointer-events-none absolute -bottom-2 -right-2 h-16 w-16 opacity-[0.06]"
        />
        <GameIcon name={icon} className="h-8 w-8 shrink-0 text-blood sm:h-10 sm:w-10 lg:h-7 lg:w-7 xl:h-10 xl:w-10 dark:text-brass" />
        <div className="relative w-full min-w-0 flex-1 space-y-1">
          <button
            onClick={() => setOpen(true)}
            aria-haspopup="dialog"
            className="!min-h-0 w-full max-sm:text-center sm:text-left"
          >
            <CardName>{title}</CardName>
          </button>
          {children}
        </div>
      </article>
      {open && (
        <InfoCard {...{ title, icon, keys, text }} onClose={() => setOpen(false)}>
          {children}
        </InfoCard>
      )}
    </>
  )
}

export interface Explained {
  title: string
  icon: IconName
  /** Candidate book entries; the first one the books have is shown. */
  keys?: (string | undefined)[]
  /** Shown when no book has it. */
  text?: string
}

/** The rule behind something on the console, in a pulled card. */
export function InfoCard({
  title,
  icon,
  keys = [],
  text,
  onClose,
  children,
}: Explained & { onClose: () => void; children?: ReactNode }) {
  const { t } = useT()
  const books = useContext(BookEntries)
  const key = keys.find((k) => k && books.has(k))
  const entry = key ? books.get(key) : undefined
  return (
    <PulledCard title={title} icon={icon} onClose={onClose}>
      {text && <p className={entry ? 'font-medium' : 'leading-relaxed'}>{text}</p>}
      {entry && (
        <div className="space-y-3 [&_button]:min-h-0">
          <EntryBody entry={entry} />
        </div>
      )}
      {!text && !entry && <p>{t.play.noText}</p>}
      {children && (
        <div className="border-t border-black/10 pt-3 dark:border-white/10">{children}</div>
      )}
    </PulledCard>
  )
}

/** The card's icon on a round seal. */
function IconSeal({ icon, className }: { icon: IconName; className: string }) {
  return (
    <span
      className={`flex shrink-0 items-center justify-center rounded-full border border-brass/60 bg-brass/15 text-blood dark:text-brass ${className}`}
    >
      <GameIcon name={icon} className="h-full w-full" />
    </span>
  )
}

function PulledCard({
  title,
  icon,
  badge,
  wide,
  image,
  onClose,
  children,
}: {
  title: string
  icon: IconName
  badge?: ReactNode
  wide?: boolean
  image?: string
  onClose: () => void
  children: ReactNode
}) {
  const { t } = useT()
  const panel = useRef<HTMLDivElement>(null)
  const close = useRef(onClose)
  close.current = onClose
  useEffect(() => {
    const before = document.activeElement
    panel.current?.focus()
    const onKey = (e: KeyboardEvent) => {
      // An entry window on top takes the key first.
      if (e.key === 'Escape' && !e.defaultPrevented) close.current()
    }
    document.addEventListener('keydown', onKey)
    return () => {
      document.removeEventListener('keydown', onKey)
      if (before instanceof HTMLElement) before.focus()
    }
  }, [])
  // On top of the console, out of whatever card or list it was pulled from.
  return createPortal(
    <div
      data-info-card
      className="fixed inset-0 z-[75] flex items-center justify-center p-3"
      onClick={(e) => {
        const play = e.target instanceof Element && e.target.closest('[data-play]')
        if (play || e.target === e.currentTarget) onClose()
      }}
    >
      <div className="pointer-events-none absolute inset-0 bg-black/60" />
      <div
        ref={panel}
        tabIndex={-1}
        role="dialog"
        aria-modal="true"
        aria-label={title}
        className={`st-modal st-pulled-card relative flex max-h-full w-full flex-col overflow-hidden rounded-lg border-2 border-brass bg-parchment shadow-2xl outline-none dark:bg-raised ${
          wide ? 'max-w-3xl' : 'max-w-lg'
        }`}
      >
        <header className="flex shrink-0 items-center gap-3 border-b border-black/10 p-3 dark:border-white/10">
          {image ? (
            <img src={image} alt="" className="h-14 w-14 shrink-0 rounded-full object-cover" />
          ) : (
            <IconSeal icon={icon} className="h-14 w-14 p-2.5" />
          )}
          <div className="min-w-0 flex-1">
            <h2 className="break-words font-display text-xl font-bold leading-tight">{title}</h2>
            {badge && <p className="text-sm opacity-70">{badge}</p>}
          </div>
          <button
            onClick={onClose}
            aria-label={t.encounters.close}
            title={t.encounters.close}
            className="w-11 self-start opacity-70 hover:opacity-100"
          >
            <Icon name="close" />
          </button>
        </header>
        <div className="min-h-0 space-y-3 overflow-y-auto overscroll-contain p-3">{children}</div>
      </div>
    </div>,
    document.querySelector('.st-play') ?? document.body,
  )
}

/** The die to roll, with everything weighing on it right now. */
export function RollButton({
  die,
  modifier,
  label,
  small,
  onClick,
}: {
  die: string
  modifier?: string
  label: string
  small?: boolean
  /** Without it the die is only shown. */
  onClick?: () => void
}) {
  const face = (
    <>
      {!small && <GameIcon name="rolling-dices" className="h-5 w-5 opacity-80" />}
      <span className="whitespace-nowrap font-display text-lg font-bold">{die}</span>
      {modifier && (
        <span className={`text-sm font-semibold ${modifier.startsWith('+') ? 'text-emerald-700 dark:text-emerald-400' : 'text-red-700 dark:text-red-400'}`}>{modifier}</span>
      )}
    </>
  )
  if (!onClick)
    return (
      <p className="flex w-full items-center justify-center gap-x-2 rounded border border-black/15 px-1 py-1.5 dark:border-white/15">
        {face}
      </p>
    )
  return (
    <button
      data-play
      onClick={onClick}
      aria-label={label}
      title={label}
      className="st-trait flex w-full items-center justify-center gap-x-2 rounded border border-blood bg-blood/10 px-1 hover:bg-blood/20 active:bg-blood/30"
    >
      {face}
    </button>
  )
}
