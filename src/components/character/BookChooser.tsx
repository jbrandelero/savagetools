import { useT, useVisibleManifest } from '@/hooks'
import { sourceBadgeStyle } from '@/lib/sources'

/** Checklist of the browser's books, core rules first. */
export function BookChooser({
  selected,
  onChange,
}: {
  selected: string[]
  onChange: (ids: string[]) => void
}) {
  const { t } = useT()
  const books = useVisibleManifest()
  const count = books.filter((b) => selected.includes(b.id)).length
  return (
    <div className="space-y-1.5">
      <ul className="max-h-56 space-y-1 overflow-y-auto">
        {books.map((b) => (
          <li key={b.id}>
            <label className="flex cursor-pointer items-center gap-2 rounded px-1 py-0.5 text-sm hover:bg-black/5 dark:hover:bg-white/5">
              <input
                type="checkbox"
                checked={selected.includes(b.id)}
                onChange={(e) =>
                  onChange(
                    e.target.checked
                      ? [...selected, b.id]
                      : selected.filter((id) => id !== b.id),
                  )
                }
                className="h-4 w-4 shrink-0"
                style={{ accentColor: 'var(--st-accent)' }}
              />
              <span className="min-w-0 truncate">{b.title}</span>
              <span
                style={sourceBadgeStyle(b.abbrev)}
                className="ml-auto shrink-0 rounded px-1.5 py-0.5 text-[11px] font-medium"
              >
                {b.abbrev}
              </span>
            </label>
          </li>
        ))}
      </ul>
      {count === 0 && <p className="text-xs text-red-500">{t.characters.noBooks}</p>}
    </div>
  )
}
