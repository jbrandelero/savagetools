import { useEffect, useState } from 'react'
import { useT } from '@/hooks'
import { Modal } from './Modal'

/** Asks what to call a favorite power combination; the name may stay empty. */
export function BuildNameDialog({
  initial = '',
  hint,
  onSave,
  onClose,
}: {
  initial?: string
  /** What the favorite is listed as when it has no name. */
  hint: string
  onSave: (name: string | undefined) => void
  onClose: () => void
}) {
  const { t } = useT()
  const [name, setName] = useState(initial)
  // Read before the field takes the focus, to give it back at the end.
  const [before] = useState(() => document.activeElement)
  useEffect(
    () => () => {
      if (before instanceof HTMLElement) before.focus()
    },
    [before],
  )
  return (
    <Modal title={t.builder.nameTitle} onClose={onClose} small>
      <form
        onSubmit={(e) => {
          e.preventDefault()
          onSave(name.trim() || undefined)
          onClose()
        }}
        className="space-y-3"
      >
        <label className="block text-sm">
          <span className="mb-1 block opacity-70">{t.builder.nameLabel}</span>
          <input
            autoFocus
            value={name}
            onChange={(e) => setName(e.target.value)}
            placeholder={hint}
            maxLength={80}
            className="w-full rounded border border-black/15 bg-white/60 px-2 py-1.5 text-base outline-none focus:border-blood dark:border-white/15 dark:bg-white/5"
          />
        </label>
        <div className="flex justify-end gap-2">
          <button
            type="button"
            onClick={onClose}
            className="rounded border border-black/15 px-3 py-1.5 text-sm hover:bg-black/5 dark:border-white/15 dark:hover:bg-white/10"
          >
            {t.builder.cancel}
          </button>
          <button
            type="submit"
            className="rounded bg-blood px-4 py-1.5 text-sm font-semibold text-on-accent hover:opacity-90"
          >
            {t.builder.nameSave}
          </button>
        </div>
      </form>
    </Modal>
  )
}
