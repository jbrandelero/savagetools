import { useMemo, useRef, useState } from 'react'
import { Icon } from '@/components/Icon'
import { useLibrary, EXAMPLE_ID } from '@/store/useLibrary'
import { useToast } from '@/store/useToast'
import { useT, useVisibleManifest } from '@/hooks'
import { EXAMPLE_BOOK } from '@/data/exampleBook'
import { Disclaimer } from '@/components/Disclaimer'
import { langBadge } from '@/i18n'
import { readRules } from '@/lib/rules'
import { downloadText } from '@/lib/download'
import { MAX_IMAGE_BYTES, readAsDataUrl } from '@/lib/image'
import { Modal } from '@/components/Modal'
import type { Book, BookMeta } from '@/types/book'

/** Editable book metadata — the shape the create/edit form works with. */
interface BookMetaDraft {
  title: string
  abbrev: string
  languages: string[]
  category: string
  /** Base64 data URI; undefined means "generate a placeholder". */
  cover?: string
}

const BOOK_CATEGORIES = ['homebrew', 'core', 'compendium'] as const

const fieldCls =
  'rounded border border-black/15 bg-white px-2 py-1 text-sm dark:border-white/15 dark:bg-black/30'

/**
 * Title / abbrev / languages / category / cover form, shared by "new book" and
 * by editing a book already in the library. Always opens as a dialog: book
 * metadata is a whole form, not a one-line tweak.
 */
function BookForm({
  initial,
  modalTitle,
  submitLabel,
  onSubmit,
  onCancel,
}: {
  initial?: BookMetaDraft
  modalTitle: string
  submitLabel: string
  onSubmit: (draft: BookMetaDraft) => void
  onCancel: () => void
}) {
  const { t } = useT()
  const coverRef = useRef<HTMLInputElement>(null)
  const [title, setTitle] = useState(initial?.title ?? '')
  const [abbrev, setAbbrev] = useState(initial?.abbrev ?? '')
  const [langs, setLangs] = useState<string[]>(initial?.languages ?? ['pt-BR'])
  const [category, setCategory] = useState(initial?.category ?? 'homebrew')
  const [cover, setCover] = useState<string | undefined>(initial?.cover)
  const [error, setError] = useState<string | null>(null)

  async function pickCover(files: FileList | null) {
    const file = files?.[0]
    if (!file) return
    if (file.size > MAX_IMAGE_BYTES) {
      setError(t.books.coverTooBig)
      return
    }
    setError(null)
    setCover(await readAsDataUrl(file))
    if (coverRef.current) coverRef.current.value = ''
  }

  function submit() {
    if (!title.trim()) return
    onSubmit({
      title: title.trim(),
      abbrev: abbrev.trim(),
      languages: langs,
      category,
      cover,
    })
  }

  return (
    <Modal title={modalTitle} onClose={onCancel} wide>
      <div className="space-y-3">
        <div className="grid grid-cols-1 gap-3 sm:grid-cols-[1fr_8rem]">
          <label className="block text-xs">
            <span className="mb-0.5 block opacity-75">{t.books.fTitle}</span>
            <input
              autoFocus
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              className={`w-full ${fieldCls}`}
            />
          </label>
          <label className="block text-xs">
            <span className="mb-0.5 block opacity-75">{t.books.fAbbrev}</span>
            <input
              value={abbrev}
              onChange={(e) => setAbbrev(e.target.value)}
              className={`w-full ${fieldCls}`}
            />
          </label>
        </div>

        <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
          <label className="block text-xs">
            <span className="mb-0.5 block opacity-75">{t.books.fCategory}</span>
            <select
              value={category}
              onChange={(e) => setCategory(e.target.value)}
              className={`w-full ${fieldCls}`}
            >
              {BOOK_CATEGORIES.map((c) => (
                <option key={c} value={c}>
                  {(t.books.cats as Record<string, string>)[c] ?? c}
                </option>
              ))}
            </select>
          </label>
          <div className="text-xs">
            <span className="mb-0.5 block opacity-75">{t.books.fLangs}</span>
            <div className="flex gap-1">
              {['pt-BR', 'en'].map((code) => (
                <button
                  key={code}
                  onClick={() =>
                    setLangs((s) =>
                      s.includes(code) ? s.filter((x) => x !== code) : [...s, code],
                    )
                  }
                  className={`rounded px-2 py-1 transition-colors ${
                    langs.includes(code)
                      ? 'bg-blood text-on-accent'
                      : 'bg-black/5 hover:bg-black/10 dark:bg-white/10 dark:hover:bg-white/20'
                  }`}
                >
                  {langBadge([code])}
                </button>
              ))}
            </div>
          </div>
        </div>

        <div className="text-xs">
          <span className="mb-0.5 block opacity-75">{t.books.fCover}</span>
          <div className="flex items-center gap-3">
            {cover && (
              <img
                src={cover}
                alt=""
                className="h-28 w-auto rounded border border-black/10 shadow-sm dark:border-white/10"
              />
            )}
            <input
              ref={coverRef}
              type="file"
              accept="image/*"
              hidden
              onChange={(e) => void pickCover(e.target.files)}
            />
            <div className="flex items-center gap-2">
              <button
                onClick={() => coverRef.current?.click()}
                className="rounded border border-black/15 px-2 py-1 hover:bg-black/5 dark:border-white/15 dark:hover:bg-white/10"
              >
                {t.books.coverPick}
              </button>
              {cover && (
                <button
                  onClick={() => setCover(undefined)}
                  className="opacity-75 hover:text-red-500 hover:opacity-100"
                >
                  {t.books.coverRemove}
                </button>
              )}
            </div>
          </div>
        </div>

        {error && <p className="text-sm text-red-700 dark:text-red-400">{error}</p>}

        <div className="flex justify-end gap-2 border-t border-black/10 pt-3 dark:border-white/10">
          <button
            onClick={onCancel}
            className="rounded border border-black/15 px-3 py-1.5 text-sm hover:bg-black/5 dark:border-white/15 dark:hover:bg-white/10"
          >
            {t.books.cancel}
          </button>
          <button
            onClick={submit}
            disabled={!title.trim()}
            className="rounded bg-blood px-3 py-1.5 text-sm text-on-accent hover:opacity-90 disabled:opacity-50"
          >
            {submitLabel}
          </button>
        </div>
      </div>
    </Modal>
  )
}

/** Books this one builds on that are not there to back it up. */
function BookNeeds({ book, active }: { book: BookMeta; active: string[] }) {
  const { t } = useT()
  const manifest = useLibrary((s) => s.manifest)
  if (!active.includes(book.id)) return null
  const lacking = (book.requires ?? []).filter((id) => !active.includes(id))
  if (lacking.length === 0) return null
  const say = (id: string) => {
    const hit = manifest.find((x) => x.id === id)
    return hit ? `${hit.title} (${t.ext.bookInactive})` : `${id} (${t.ext.bookMissing})`
  }
  return (
    <div className="text-sm text-red-700 dark:text-red-400">
      <Icon name="warning" /> {t.ext.bookNeeds} {lacking.map(say).join(', ')}
    </div>
  )
}

/** Pictures asked for at the same time. */
const AT_ONCE = 6

/** Loads every linked picture once, which the service worker then keeps. */
function KeepImages({ book }: { book: Book }) {
  const { t } = useT()
  const showToast = useToast((s) => s.show)
  const [left, setLeft] = useState(0)
  const urls = useMemo(
    () => [
      ...new Set(
        book.entries
          .flatMap((e) => [e.image, e.imageFull])
          .filter((u): u is string => !!u?.startsWith('https:')),
      ),
    ],
    [book],
  )
  if (!urls.length || !('serviceWorker' in navigator)) return null
  const run = async () => {
    const queue = [...urls]
    let failed = 0
    setLeft(queue.length)
    const load = async () => {
      for (let url = queue.pop(); url; url = queue.pop()) {
        const src = url
        await new Promise<void>((done) => {
          const img = new Image()
          img.onload = () => done()
          img.onerror = () => {
            failed++
            done()
          }
          img.src = src
        })
        setLeft((n) => n - 1)
      }
    }
    await Promise.all(Array.from({ length: AT_ONCE }, load))
    showToast(
      `${t.ext.imagesDone}: ${urls.length - failed}` +
        (failed ? ` · ${failed} ${t.ext.imagesFailed}` : ''),
    )
  }
  return (
    <button
      onClick={() => void run()}
      disabled={left > 0}
      title={t.ext.images}
      aria-label={`${t.ext.images}: ${book.title}`}
      className="rounded border border-black/15 px-2 py-1 text-sm tabular-nums opacity-70 hover:opacity-100 dark:border-white/15"
    >
      {left > 0 ? left : <Icon name="image" />}
    </button>
  )
}

export function Books() {
  const { t } = useT()
  const manifest = useVisibleManifest()
  const books = useLibrary((s) => s.books)
  const origins = useLibrary((s) => s.origins)
  const activeBookIds = useLibrary((s) => s.activeBookIds)
  const toggleBook = useLibrary((s) => s.toggleBook)
  const addBook = useLibrary((s) => s.addBook)
  const removeBook = useLibrary((s) => s.removeBook)
  const createBook = useLibrary((s) => s.createBook)
  const updateBookMeta = useLibrary((s) => s.updateBookMeta)
  const exportBook = useLibrary((s) => s.exportBook)
  const showToast = useToast((s) => s.show)

  const fileRef = useRef<HTMLInputElement>(null)
  const [error, setError] = useState<string | null>(null)
  const [busy, setBusy] = useState(false)
  const [copied, setCopied] = useState(false)
  const [showCreate, setShowCreate] = useState(false)
  const [editingId, setEditingId] = useState<string | null>(null)
  const editingBook = editingId ? books[editingId] : undefined

  const download = (id: string) =>
    downloadText(`${id}.json`, exportBook(id))

  async function copyExample() {
    try {
      await navigator.clipboard.writeText(EXAMPLE_BOOK)
      setCopied(true)
      setTimeout(() => setCopied(false), 1500)
    } catch {
      /* clipboard unavailable */
    }
  }

  async function onFiles(files: FileList | null) {
    if (!files || files.length === 0) return
    setError(null)
    setBusy(true)
    try {
      for (const file of Array.from(files)) {
        const text = await file.text()
        let parsed: unknown
        try {
          parsed = JSON.parse(text)
        } catch {
          throw new Error(`${file.name}: ${t.books.uploadBadJson}`)
        }
        await addBook(parsed)
        const { dropped } = readRules((parsed as { rules?: unknown }).rules)
        if (dropped.length)
          setError(`${file.name}: ${t.books.rulesIgnored} ${dropped.join(', ')}`)
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : String(err))
    } finally {
      setBusy(false)
      if (fileRef.current) fileRef.current.value = ''
    }
  }

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <h1 className="font-display text-xl font-bold">{t.books.title}</h1>
          <p className="text-sm opacity-75">{t.books.enableHint}</p>
        </div>
        <div className="flex flex-col items-end gap-1">
          <input
            ref={fileRef}
            type="file"
            accept="application/json,.json"
            multiple
            hidden
            onChange={(e) => onFiles(e.target.files)}
          />
          <div className="flex gap-2">
            <button
              onClick={() => {
                setEditingId(null)
                setShowCreate(true)
              }}
              className="rounded border border-blood px-3 py-1.5 text-sm text-blood hover:bg-blood/10"
            >
              {t.books.newBook}
            </button>
            <button
              onClick={() => fileRef.current?.click()}
              disabled={busy}
              className="rounded bg-blood px-3 py-1.5 text-sm text-on-accent hover:opacity-90 disabled:opacity-50"
            >
              {busy ? t.loading : t.books.upload}
            </button>
          </div>
          <span className="text-[11px] opacity-70">{t.books.uploadHint}</span>
        </div>
      </div>

      {showCreate && (
        <BookForm
          modalTitle={t.books.newBookTitle}
          submitLabel={t.books.create}
          onCancel={() => setShowCreate(false)}
          onSubmit={(draft) => {
            createBook(draft)
            setShowCreate(false)
          }}
        />
      )}

      {editingBook && (
        <BookForm
          // Remount when switching books so the fields reload.
          key={editingBook.id}
          initial={{
            title: editingBook.title,
            abbrev: editingBook.abbrev,
            languages: editingBook.languages,
            category: editingBook.category ?? 'homebrew',
            cover: editingBook.cover,
          }}
          modalTitle={`${t.books.edit} — ${editingBook.title}`}
          submitLabel={t.books.save}
          onCancel={() => setEditingId(null)}
          onSubmit={(draft) => {
            updateBookMeta(editingBook.id, draft)
            setEditingId(null)
            showToast(t.books.savedToast)
          }}
        />
      )}

      <Disclaimer dismissible={false} />

      {error && (
        <p className="rounded border border-red-500/40 bg-red-500/10 px-3 py-2 text-sm text-red-700 dark:text-red-400">
          {error}
        </p>
      )}

      <details className="st-panel rounded border border-black/10 px-3 py-2 text-sm dark:border-white/10">
        <summary className="cursor-pointer font-medium">
          {t.books.howToTitle}
        </summary>
        <div className="mt-2 space-y-2">
          <p className="opacity-80">{t.books.howToIntro}</p>
          <div className="flex justify-end">
            <button
              onClick={copyExample}
              className="rounded border border-black/15 px-2 py-0.5 text-xs hover:bg-black/5 dark:border-white/15 dark:hover:bg-white/10"
            >
              {copied ? t.books.howToCopied : t.books.howToCopy}
            </button>
          </div>
          <pre className="max-h-96 overflow-auto rounded bg-black/80 p-3 text-[11px] leading-relaxed text-green-100">
            <code>{EXAMPLE_BOOK}</code>
          </pre>
        </div>
      </details>

      <details className="st-panel rounded border border-black/10 px-3 py-2 text-sm dark:border-white/10">
        <summary className="cursor-pointer font-medium">
          {t.books.whereTitle}
        </summary>
        <p className="mt-2 opacity-80">{t.books.whereText}</p>
      </details>

      {manifest.length === 0 ? (
        <p className="opacity-75">{t.books.empty}</p>
      ) : (
        <ul className="space-y-2">
          {manifest.map((m) => {
            const active = activeBookIds.includes(m.id)
            const book = books[m.id]
            const count = book?.entries.length ?? 0
            const cover = book?.cover ?? m.cover
            const userAdded = origins[m.id] === 'user'
            // The bundled example book is read-only, like its entries.
            const editable = m.id !== EXAMPLE_ID
            return (
              <li
                key={m.id}
                className="st-panel rounded border border-black/10 p-3 dark:border-white/10"
              >
                <div className="flex flex-wrap items-center justify-between gap-3 sm:flex-nowrap">
                  <div className="flex min-w-0 items-center gap-3">
                    {cover && (
                      <img
                        src={cover}
                        alt=""
                        className="h-20 w-auto shrink-0 rounded border border-black/10 shadow-sm dark:border-white/10"
                      />
                    )}
                    <div className="min-w-0">
                      <div className="flex flex-wrap items-center gap-2">
                        <span className="font-display font-semibold">{m.title}</span>
                        {m.category && (
                          <span className="rounded bg-black/10 px-1.5 py-0.5 text-[11px] uppercase tracking-wide dark:bg-white/15">
                            {(t.books.cats as Record<string, string>)[m.category] ??
                              m.category}
                          </span>
                        )}
                        {userAdded && (
                          <span className="rounded bg-brass/20 px-1.5 py-0.5 text-[11px] uppercase text-brass">
                            {t.books.uploaded}
                          </span>
                        )}
                        <span className="rounded bg-black/10 px-1.5 py-0.5 text-[11px] font-medium dark:bg-white/15">
                          {langBadge(m.languages)}
                        </span>
                      </div>
                      <div className="text-sm opacity-75">
                        {m.abbrev}
                        {book?.version && ` · v${book.version}`} · {count}{' '}
                        {t.books.entries} · {t.books.languages}:{' '}
                        {m.languages.join(', ')}
                      </div>
                      <BookNeeds book={m} active={activeBookIds} />
                    </div>
                  </div>
                  <div className="ml-auto flex shrink-0 flex-wrap items-center gap-2">
                    {editable && (
                      <button
                        onClick={() => {
                          setShowCreate(false)
                          setEditingId(m.id)
                        }}
                        title={t.books.edit}
                        className="rounded border border-black/15 px-2 py-1 text-sm opacity-70 hover:opacity-100 dark:border-white/15"
                      >
                        <Icon name="pencil" />
                      </button>
                    )}
                    <button
                      onClick={() => download(m.id)}
                      title={t.books.download}
                      className="rounded border border-black/15 px-2 py-1 text-sm opacity-70 hover:opacity-100 dark:border-white/15"
                    >
                      <Icon name="download" />
                    </button>
                    {book && <KeepImages book={book} />}
                    <button
                      onClick={() => toggleBook(m.id)}
                      className={`rounded px-3 py-1 text-sm ${
                        active
                          ? 'bg-blood text-on-accent'
                          : 'border border-black/15 hover:bg-black/5 dark:border-white/15'
                      }`}
                    >
                      {active ? t.books.active : t.books.inactive}
                    </button>
                    <button
                      onClick={() => {
                        if (confirm(t.books.removeConfirm)) void removeBook(m.id)
                      }}
                      title={t.books.remove}
                      className="rounded border border-black/15 px-2 py-1 text-sm opacity-75 hover:border-red-500 hover:text-red-500 dark:border-white/15"
                    >
                      <Icon name="close" />
                    </button>
                  </div>
                </div>
              </li>
            )
          })}
        </ul>
      )}
    </div>
  )
}
