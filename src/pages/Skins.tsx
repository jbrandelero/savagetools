import { useEffect, useRef, useState, type CSSProperties } from 'react'
import { useLibrary } from '@/store/useLibrary'
import { useToast } from '@/store/useToast'
import { useContentLang, useT } from '@/hooks'
import { useSafeMode, useSkinBase } from '@/hooks/useSkin'
import {
  contrast,
  CUSTOM_SKIN,
  hexOf,
  parseSkinFile,
  SKIN_COLORS,
  SKIN_FONTS,
  SKIN_IDS,
  SKIN_VARS,
  skinHeader,
  varsCss,
  type SkinId,
  type SkinMode,
} from '@/lib/skins'
import { downloadText } from '@/lib/download'
import { slugify } from '@/lib/slug'
import { Icon } from '@/components/Icon'
import { Modal } from '@/components/Modal'
import { reachesOut, skinsIn, varsOf } from '@/lib/bookSkins'
import { resolveText } from '@/lib/localized'
import { EXAMPLE_ID } from '@/store/useLibrary'
import type { Book, BookSkin } from '@/types/book'
import { BTN, BTN_PRIMARY, Field, INPUT, SELECT } from '@/components/character/ui'

/** Skin gallery, and the editor of the user's own. */
export function Skins() {
  const { t } = useT()
  const ts = t.skins
  const skin = useLibrary((s) => s.skin)
  const customSkins = useLibrary((s) => s.customSkins)
  const setSkin = useLibrary((s) => s.setSkin)
  const patchSkin = useLibrary((s) => s.patchSkin)
  const safe = useSafeMode()
  const mine = customSkins.find((s) => s.id === CUSTOM_SKIN)
  const books = useLibrary((s) => s.books)
  const active = useLibrary((s) => s.activeBookIds)
  const setSkinCss = useLibrary((s) => s.setSkinCss)
  const removeBookSkin = useLibrary((s) => s.removeBookSkin)
  const lang = useContentLang()
  const theme = useLibrary((s) => s.theme)
  const fromBooks = skinsIn(active.flatMap((id) => books[id] ?? []))
  const worn = fromBooks.find((s) => s.uid === skin)
  const editing = customSkins.some((s) => s.id === skin)

  return (
    <div className="space-y-5">
      <h1 className="font-display text-xl font-bold">{ts.title}</h1>
      <p className="max-w-[70ch] text-sm opacity-80">{ts.intro}</p>
      {safe && (
        <p role="status" className="rounded border border-brass bg-brass/10 p-3 text-sm">
          {ts.safe}
        </p>
      )}

      <ul className="grid gap-3 sm:grid-cols-2 lg:grid-cols-5">
        {SKIN_IDS.map((id) => (
          <SkinCard
            key={id}
            base={id}
            name={ts.names[id]}
            blurb={ts.blurbs[id]}
            active={skin === id}
            onPick={() => setSkin(id)}
          />
        ))}
        <SkinCard
          base={mine?.base ?? 'classic'}
          own={skin === CUSTOM_SKIN}
          name={ts.names.custom}
          blurb={ts.customBlurb}
          active={skin === CUSTOM_SKIN}
          onPick={() => {
            // The first time, it starts as the skin that was on.
            if (!mine) {
              patchSkin(CUSTOM_SKIN, worn ? { base: worn.skin.base ?? 'classic', vars: varsOf(worn.skin) } : {})
              if (worn?.skin.css) setSkinCss(CUSTOM_SKIN, worn.skin.css)
            }
            setSkin(CUSTOM_SKIN)
          }}
        />
        {customSkins
          .filter((s) => s.id !== CUSTOM_SKIN)
          .map((s) => (
            <SkinCard
              key={s.id}
              base={s.base}
              own={skin === s.id}
              name={s.name || ts.names.custom}
              blurb={`${ts.basedOn} ${ts.names[s.base]}`}
              active={skin === s.id}
              onPick={() => setSkin(s.id)}
            />
          ))}
      </ul>

      {fromBooks.length > 0 && (
        <section className="space-y-2">
          <h2 className="font-display text-base font-bold">{ts.fromBooks}</h2>
          <ul className="grid gap-3 sm:grid-cols-2 lg:grid-cols-5">
            {fromBooks.map(({ uid, book, skin: s }) => (
              <SkinCard
                key={uid}
                base={s.base ?? 'classic'}
                vars={{ ...s.light, ...(theme === 'dark' && s.dark) }}
                name={resolveText(s.name, lang)}
                blurb={[resolveText(s.description, lang), book.title].filter(Boolean).join(' · ')}
                active={skin === uid}
                onPick={() => setSkin(uid)}
              />
            ))}
          </ul>
          {worn && worn.book.id !== EXAMPLE_ID && (
            <button
              onClick={() => {
                if (confirm(ts.takeOutConfirm)) removeBookSkin(worn.book.id, worn.skin.id)
              }}
              className={BTN}
            >
              {ts.takeOut}: {resolveText(worn.skin.name, lang)}
            </button>
          )}
        </section>
      )}

      {editing && <SkinEditor key={skin} id={skin} />}
    </div>
  )
}

function SkinEditor({ id }: { id: string }) {
  const { t } = useT()
  const ts = t.skins
  const mode: SkinMode = useLibrary((s) => s.theme)
  const toggleTheme = useLibrary((s) => s.toggleTheme)
  const mine = useLibrary((s) => s.customSkins.find((x) => x.id === id))
  const css = useLibrary((s) => s.skinCss[id] ?? '')
  const patchSkin = useLibrary((s) => s.patchSkin)
  const setSkinCss = useLibrary((s) => s.setSkinCss)
  const removeSkin = useLibrary((s) => s.removeSkin)
  const showToast = useToast((s) => s.show)
  const base = useSkinBase()
  const fileRef = useRef<HTMLInputElement>(null)
  const name = mine?.name || ts.names.custom
  const vars = mine?.vars

  /** What is on screen: the skin it starts from, the choices and the CSS. */
  const [now, setNow] = useState<Record<string, string>>({})
  useEffect(() => {
    // After the skin and the mode reach the page, which effects do too.
    const frame = requestAnimationFrame(() => {
      const computed = getComputedStyle(document.documentElement)
      setNow(
        Object.fromEntries(SKIN_VARS.map((v) => [v, resolved(computed.getPropertyValue(v).trim())])),
      )
    })
    return () => cancelAnimationFrame(frame)
  }, [mode, vars, css, base])

  /** Fonts and shape are the same in both versions. */
  const set = (values: Record<string, string | undefined>, both = false) => {
    const change = (m: SkinMode) => {
      const next = { ...(vars?.[m] ?? {}) }
      for (const [k, v] of Object.entries(values)) {
        if (v === undefined) delete next[k]
        else next[k] = v
      }
      return next
    }
    patchSkin(id, {
      vars: {
        ...vars,
        [mode]: change(mode),
        ...(both && { light: change('light'), dark: change('dark') }),
      },
    })
  }
  const books = useLibrary((s) => s.books)
  const hosts = Object.values(books).filter((b) => b.id !== EXAMPLE_ID)
  const [hosting, setHosting] = useState(false)
  const chosen = vars?.[mode] ?? {}
  const label = (v: string) => {
    const l = ts.vars[v]
    return typeof l === 'string' ? l : l[mode]
  }

  const importFile = async (file: File | undefined) => {
    if (!file) return
    try {
      const parsed = parseSkinFile(await file.text())
      patchSkin(id, { base: parsed.base ?? base, vars: undefined })
      setSkinCss(id, parsed.css)
      showToast(ts.imported)
    } catch {
      showToast(ts.importFailed)
    }
  }

  const insertVars = () => {
    const scope = mode === 'dark' ? ':root.dark' : ':root:not(.dark)'
    const lines = SKIN_VARS.map((v) => `  ${v}: ${now[v] ?? ''};`)
    setSkinCss(id, `${css}${css.trim() ? '\n\n' : ''}${scope} {\n${lines.join('\n')}\n}\n`)
  }

  const undo = (names: string[], both = false) =>
    names.some((v) => chosen[v] !== undefined) && (
      <button
        onClick={() => set(Object.fromEntries(names.map((v) => [v, undefined])), both)}
        aria-label={`${ts.undo}: ${label(names[0]) ?? names[0]}`}
        title={ts.undo}
        className="px-1.5 opacity-75 hover:opacity-100"
      >
        <Icon name="close" />
      </button>
    )
  const font = (v: string, title: string) => (
    <Field label={title}>
      <select
        value={SKIN_FONTS.includes(chosen[v]) ? chosen[v] : ''}
        onChange={(e) => set({ [v]: e.target.value || undefined }, true)}
        className={SELECT}
      >
        <option value="">{ts.names[base]}</option>
        {SKIN_FONTS.map((f) => (
          <option key={f} value={f}>
            {f.startsWith('system') ? ts.systemFont : f.split(',')[0].replace(/'/g, '')}
          </option>
        ))}
      </select>
    </Field>
  )
  const slider = (v: string, title: string, unit: string, min: number, max: number, step: number) => {
    const value = parseFloat(now[v] ?? '') || 0
    return (
      <Field label={`${title}: ${Math.round(value * 100) / 100}${unit}`}>
        <input
          type="range"
          min={min}
          max={max}
          step={step}
          value={value}
          onChange={(e) => set({ [v]: `${e.target.value}${unit}` }, true)}
          className="h-9 w-full accent-blood"
        />
      </Field>
    )
  }

  return (
    <div className="grid items-start gap-4 lg:grid-cols-2">
      {hosting && (
        <ToBook
          books={hosts}
          skin={{ base, light: vars?.light, dark: vars?.dark, ...(css.trim() ? { css } : {}) }}
          onClose={() => setHosting(false)}
        />
      )}
      <section className="st-panel rounded border border-black/10 p-3 dark:border-white/10">
        <div className="mb-3 flex flex-wrap items-end gap-2">
          <div className="mr-auto min-w-0">
            <h2 className="font-display text-base font-bold">{ts.colorsTitle}</h2>
            <p className="max-w-[60ch] text-sm opacity-75">{ts.colorsHint}</p>
          </div>
          <div role="group" aria-label={ts.mode} className="flex">
            {(['light', 'dark'] as const).map((m) => (
              <button
                key={m}
                onClick={() => m !== mode && toggleTheme()}
                aria-pressed={m === mode}
                className={`border px-3 py-1 text-sm first:rounded-l last:rounded-r ${
                  m === mode
                    ? 'border-blood bg-blood font-semibold text-on-accent'
                    : 'border-black/15 hover:bg-black/5 dark:border-white/15 dark:hover:bg-white/10'
                }`}
              >
                <Icon name={m === 'light' ? 'sun' : 'moon'} /> {ts.modes[m]}
              </button>
            ))}
          </div>
        </div>
        <ul className="grid gap-x-4 gap-y-1.5 sm:grid-cols-2">
          {SKIN_COLORS[mode].map(({ name: v, on }) => {
            const value = now[v]
            const ratio = value && on && now[on] ? contrast(value, now[on]) : undefined
            return (
              <li key={v} className="flex min-w-0 items-center gap-2 text-sm">
                <input
                  type="color"
                  id={`skin${v}`}
                  value={value ? hexOf(value) : '#000000'}
                  onChange={(e) => set({ [v]: e.target.value })}
                  className="h-10 w-12 shrink-0 cursor-pointer rounded border border-black/20 bg-transparent p-0.5 dark:border-white/20"
                />
                <label htmlFor={`skin${v}`} className="min-w-0 flex-1 cursor-pointer leading-tight">
                  {label(v)}
                  <span className="block truncate text-xs tabular-nums opacity-75">
                    {value ? hexOf(value) : ''}
                    {ratio !== undefined && ratio < 4.5 && (
                      <span className="ml-1.5 font-semibold text-red-700 dark:text-red-400">
                        <Icon name="warning" /> {ts.lowContrast}
                      </span>
                    )}
                  </span>
                </label>
                {undo([v])}
              </li>
            )
          })}
        </ul>
        <h2 className="mb-2 mt-5 font-display text-base font-bold">{ts.shapeTitle}</h2>
        <div className="grid gap-3 sm:grid-cols-2">
          {font('--st-font-display', ts.displayFont)}
          {font('--st-font-body', ts.bodyFont)}
          {slider('--st-font-size', ts.size, '%', 85, 130, 5)}
          {slider('--st-radius', ts.radius, 'rem', 0, 1, 0.0625)}
        </div>
      </section>

      <section className="st-panel rounded border border-black/10 p-3 dark:border-white/10">
        <div className="mb-3 flex flex-wrap items-end gap-2">
          <Field label={ts.base} className="w-40">
            <select
              value={base}
              onChange={(e) => patchSkin(id, { base: e.target.value as SkinId })}
              className={SELECT}
            >
              {SKIN_IDS.map((s) => (
                <option key={s} value={s}>
                  {ts.names[s]}
                </option>
              ))}
            </select>
          </Field>
          {id !== CUSTOM_SKIN && (
            <Field label={ts.name} className="w-48">
              <input
                value={mine?.name ?? ''}
                onChange={(e) => patchSkin(id, { name: e.target.value })}
                className={INPUT}
              />
            </Field>
          )}
          <span className="flex flex-wrap gap-2">
            <button onClick={() => fileRef.current?.click()} className={BTN}>
              {ts.import}
            </button>
            <input
              ref={fileRef}
              type="file"
              accept=".css,text/css"
              className="hidden"
              onChange={(e) => {
                const input = e.target
                void importFile(input.files?.[0]).finally(() => (input.value = ''))
              }}
            />
            <button
              onClick={() =>
                downloadText(
                  `${slugify(name) || 'skin'}.css`,
                  [skinHeader(name, base), varsCss(vars), css].filter(Boolean).join('\n'),
                  'text/css',
                )
              }
              className={BTN}
            >
              {ts.export}
            </button>
            <button
              onClick={() => {
                if (!confirm(ts.resetConfirm)) return
                patchSkin(id, { vars: undefined })
                setSkinCss(id, '')
              }}
              disabled={!css && !vars}
              className={BTN}
            >
              {ts.reset}
            </button>
            {hosts.length > 0 && (
              <button onClick={() => setHosting(true)} disabled={!css && !vars} className={BTN}>
                {ts.toBook}
              </button>
            )}
            {id !== CUSTOM_SKIN && (
              <button
                onClick={() => {
                  if (confirm(ts.removeConfirm)) removeSkin(id)
                }}
                className={BTN}
              >
                {ts.remove}
              </button>
            )}
          </span>
        </div>
        <div className="mb-2 flex flex-wrap items-end gap-2">
          <div className="mr-auto min-w-0">
            <h2 className="font-display text-base font-bold">{ts.cssTitle}</h2>
            <p className="text-sm opacity-75">{ts.cssHint}</p>
          </div>
          <button onClick={insertVars} className={BTN}>
            {ts.insertVars}
          </button>
        </div>
        <textarea
          value={css}
          onChange={(e) => setSkinCss(id, e.target.value)}
          aria-label={ts.cssTitle}
          spellCheck={false}
          autoCapitalize="off"
          placeholder={'.st-panel {\n  border-radius: 12px;\n}'}
          className={`${INPUT} h-72 resize-y !font-mono leading-relaxed`}
        />
        <p className="mt-2 text-sm opacity-80">
          {ts.safeHint} <code className="font-mono">#/skins?safe</code>
        </p>
        <details className="mt-3 text-sm">
          <summary className="cursor-pointer">{ts.classesTitle}</summary>
          <dl className="mt-2 grid gap-x-6 gap-y-1 sm:grid-cols-2">
            {Object.entries(ts.classes).map(([cls, what]) => (
              <div key={cls} className="flex gap-2">
                <dt className="shrink-0 font-mono text-xs leading-5">.{cls}</dt>
                <dd className="opacity-75">{what}</dd>
              </div>
            ))}
          </dl>
        </details>
      </section>
    </div>
  )
}

/** Puts the skin on screen inside a book, so that it goes wherever the book goes. */
function ToBook({
  books,
  skin,
  onClose,
}: {
  books: Book[]
  skin: Omit<BookSkin, 'id' | 'name'>
  onClose: () => void
}) {
  const { t } = useT()
  const ts = t.skins
  const save = useLibrary((s) => s.saveBookSkin)
  const showToast = useToast((s) => s.show)
  const [book, setBook] = useState(books[0].id)
  const [name, setName] = useState('')
  const lang = useContentLang()
  const id = slugify(name)
  const taken = books.find((b) => b.id === book)?.skins?.some((s) => s.id === id)
  const remote = !!skin.css && reachesOut(skin.css)
  return (
    <Modal title={ts.toBook} onClose={onClose} small>
      <form
        className="space-y-3"
        onSubmit={(e) => {
          e.preventDefault()
          if (!id || remote) return
          save(book, { ...skin, id, name: { [lang]: name.trim() } })
          showToast(ts.savedToBook)
          onClose()
        }}
      >
        <Field label={ts.name}>
          <input autoFocus value={name} onChange={(e) => setName(e.target.value)} className={INPUT} />
        </Field>
        <Field label={ts.book}>
          <select value={book} onChange={(e) => setBook(e.target.value)} className={SELECT}>
            {books.map((b) => (
              <option key={b.id} value={b.id}>
                {b.title}
              </option>
            ))}
          </select>
        </Field>
        {taken && <p className="text-sm">{ts.replaces}</p>}
        {remote && (
          <p role="alert" className="text-sm text-red-700 dark:text-red-400">
            {ts.remote}
          </p>
        )}
        <button type="submit" disabled={!id || remote} className={BTN_PRIMARY}>
          {ts.toBookAction}
        </button>
      </form>
    </Modal>
  )
}

/** A variable that points to another reads as `var(…)`; ask for what it is. */
function resolved(value: string): string {
  const m = value.match(/^var\((--[\w-]+)\)$/)
  return m ? getComputedStyle(document.documentElement).getPropertyValue(m[1]).trim() : value
}

function SkinCard({
  base,
  own,
  vars,
  name,
  blurb,
  active,
  onPick,
}: {
  base: SkinId
  /** Shows the variables in use on the page instead of the bundled ones. */
  own?: boolean
  /** Values it has on top of its base. */
  vars?: Record<string, string>
  name: string
  blurb: string
  active: boolean
  onPick: () => void
}) {
  return (
    <li>
      <button
        onClick={onPick}
        aria-pressed={active}
        className={`st-panel flex h-full w-full flex-col overflow-hidden rounded border-2 text-left ${
          active ? 'border-blood' : 'border-black/15 hover:border-blood/60 dark:border-white/15'
        }`}
      >
        {/* `data-skin` gives the sample its own variables, whatever is active. */}
        <span
          data-skin={own ? undefined : base}
          aria-hidden
          className="block w-full"
          style={{ ...(vars as CSSProperties), fontFamily: 'var(--st-font-body)' }}
        >
          <span className="block bg-bar px-3 py-1.5 font-display text-sm font-bold text-bar-brass">
            Savage
          </span>
          <span className="block bg-parchment text-ink dark:bg-night dark:text-parchment">
            <span
              className="flex items-center gap-2 px-3 py-4"
              style={{ background: 'var(--st-background)' }}
            >
              <span className="font-display text-2xl font-bold text-blood">d8</span>
              <span className="text-sm">+ d6</span>
              <span className="ml-auto rounded bg-blood px-2 py-0.5 text-xs text-on-accent">
                12
              </span>
              <span className="h-4 w-4 rounded-full bg-brass" />
            </span>
          </span>
        </span>
        <span className="block px-3 py-2">
          <span className="flex items-center gap-1 font-display text-sm font-bold">
            <span className="truncate">{name}</span> {active && <Icon name="check" />}
          </span>
          <span className="block text-xs opacity-75">{blurb}</span>
        </span>
      </button>
    </li>
  )
}
