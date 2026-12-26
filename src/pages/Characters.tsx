import { useRef, useState } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import { useCharacters, type NewCharacter } from '@/store/useCharacters'
import { useLibrary, visibleBookIds } from '@/store/useLibrary'
import { useToast } from '@/store/useToast'
import { useT } from '@/hooks'
import { derive } from '@/lib/swade'
import { downloadText } from '@/lib/download'
import { slugify } from '@/lib/slug'
import { BookChooser } from '@/components/character/BookChooser'
import { Modal } from '@/components/Modal'
import { JokerIcon } from '@/components/icons'
import {
  BTN,
  BTN_PRIMARY,
  Field,
  INPUT,
  NumInput,
  Portrait,
  SaveWarning,
  SELECT,
  Toggle,
} from '@/components/character/ui'
import { DEFAULT_POINTS, type Character } from '@/types/character'

/** Every character in this browser, one card each. */
export function Characters() {
  const { t } = useT()
  const tc = t.characters
  const characters = useCharacters((s) => s.characters)
  const saveFailed = useCharacters((s) => s.saveFailed)
  const importJson = useCharacters((s) => s.importJson)
  const showToast = useToast((s) => s.show)
  const fileRef = useRef<HTMLInputElement>(null)
  const [creating, setCreating] = useState(false)

  const importFiles = async (files: FileList | null) => {
    let added = 0
    for (const file of files ?? []) {
      try {
        added += importJson(JSON.parse(await file.text()))
      } catch {
        // Not JSON: reported below along with files holding no sheet.
      }
    }
    showToast(added ? `${tc.imported} ${added}` : tc.importFailed)
  }

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center gap-2">
        <h1 className="mr-auto font-display text-xl font-bold">{tc.title}</h1>
        {characters.length > 1 && (
          <button
            onClick={() =>
              downloadText('savagetools-characters.json', JSON.stringify(characters, null, 2))
            }
            className={BTN}
          >
            {tc.exportAll}
          </button>
        )}
        <button onClick={() => fileRef.current?.click()} className={BTN}>
          {tc.import}
        </button>
        <input
          ref={fileRef}
          type="file"
          accept=".json,application/json"
          multiple
          className="hidden"
          onChange={(e) => {
            const input = e.target
            void importFiles(input.files).finally(() => (input.value = ''))
          }}
        />
        <button onClick={() => setCreating(true)} className={BTN_PRIMARY}>
          {tc.create}
        </button>
      </div>

      <SaveWarning failed={saveFailed} />

      {characters.length === 0 ? (
        <p className="opacity-70">{tc.empty}</p>
      ) : (
        <ul className="grid gap-3 sm:grid-cols-2 xl:grid-cols-3">
          {characters.map((c) => (
            <CharacterCard key={c.id} c={c} />
          ))}
        </ul>
      )}

      {creating && <CreateDialog onClose={() => setCreating(false)} />}
    </div>
  )
}

function CharacterCard({ c }: { c: Character }) {
  const { t } = useT()
  const tc = t.characters
  const duplicate = useCharacters((s) => s.duplicate)
  const remove = useCharacters((s) => s.remove)
  const d = derive(c)
  const name = c.name || tc.unnamed
  const facts: [string, string | number][] = [
    [tc.pace, d.pace],
    [tc.parry, d.parry],
    [tc.toughness, d.armor ? `${d.toughness} (${d.armor})` : d.toughness],
  ]
  return (
    <li className="st-panel st-card flex flex-col gap-3 rounded border border-black/10 bg-white/40 p-3 dark:border-white/10 dark:bg-white/5">
      <div className="flex gap-3">
        <Portrait src={c.image} name={name} className="h-20 w-20" />
        <div className="min-w-0">
          <h2 className="flex items-center gap-1.5 font-display text-lg font-bold">
            <Link to={`/characters/${c.id}`} className="truncate hover:underline">
              {name}
            </Link>
            {c.wildCard && <JokerIcon className="h-4 w-4 shrink-0 text-brass" />}
          </h2>
          <p className="truncate text-sm opacity-70">
            {[t.ranks[d.rank], c.ancestry.name, c.concept].filter(Boolean).join(' · ')}
          </p>
          <dl className="mt-1 flex flex-wrap gap-x-3 text-sm">
            {facts.map(([label, value]) => (
              <div key={label} className="flex gap-1">
                <dt className="opacity-60">{label}</dt>
                <dd className="font-semibold tabular-nums">{value}</dd>
              </div>
            ))}
          </dl>
        </div>
      </div>
      <div className="mt-auto flex flex-wrap items-center gap-2">
        <Link to={`/characters/${c.id}/play`} className={BTN_PRIMARY}>
          {tc.play}
        </Link>
        <Link to={`/characters/${c.id}`} className={BTN}>
          {tc.sheet}
        </Link>
        <span className="ml-auto flex gap-3 text-xs">
          <button
            onClick={() => duplicate(c.id, `${name} ${tc.copySuffix}`)}
            className="opacity-70 hover:underline hover:opacity-100"
          >
            {tc.duplicate}
          </button>
          <button
            onClick={() =>
              downloadText(`${slugify(name) || 'character'}.json`, JSON.stringify(c, null, 2))
            }
            className="opacity-70 hover:underline hover:opacity-100"
          >
            {tc.export}
          </button>
          <button
            onClick={() => {
              if (confirm(tc.removeConfirm)) remove(c.id)
            }}
            className="opacity-70 hover:text-red-500 hover:underline hover:opacity-100"
          >
            {tc.remove}
          </button>
        </span>
      </div>
    </li>
  )
}

/** Name and optional rules; everything else happens on the sheet. */
function CreateDialog({ onClose }: { onClose: () => void }) {
  const { t, uiLang } = useT()
  const tc = t.characters
  const create = useCharacters((s) => s.create)
  const navigate = useNavigate()
  const [form, setForm] = useState<NewCharacter>({
    name: '',
    wildCard: true,
    weightUnit: uiLang === 'pt-BR' ? 'kg' : 'lb',
    trackAmmo: true,
    trackLoad: true,
    points: DEFAULT_POINTS,
    // Start from what is already switched on in the library.
    books: visibleBookIds(useLibrary.getState().activeBookIds),
  })
  const patch = (p: Partial<NewCharacter>) => setForm((f) => ({ ...f, ...p }))

  return (
    <Modal title={tc.createTitle} onClose={onClose}>
      <form
        className="space-y-4"
        onSubmit={(e) => {
          e.preventDefault()
          const id = create({ ...form, name: form.name.trim() || tc.unnamed })
          navigate(`/characters/${id}`)
        }}
      >
        <Field label={tc.name}>
          <input
            autoFocus
            value={form.name}
            onChange={(e) => patch({ name: e.target.value })}
            placeholder={tc.unnamed}
            className={INPUT}
          />
        </Field>
        <Toggle
          checked={form.wildCard}
          onChange={(wildCard) => patch({ wildCard })}
          label={tc.wildCard}
        />
        <fieldset>
          <legend className="mb-1 font-display text-sm font-bold">{tc.points}</legend>
          <div className="grid grid-cols-2 gap-2">
            <Field label={tc.attributePoints}>
              <NumInput
                value={form.points.attributes}
                min={0}
                onChange={(attributes) => patch({ points: { ...form.points, attributes } })}
              />
            </Field>
            <Field label={tc.skillPoints}>
              <NumInput
                value={form.points.skills}
                min={0}
                onChange={(skills) => patch({ points: { ...form.points, skills } })}
              />
            </Field>
          </div>
        </fieldset>
        <fieldset>
          <legend className="mb-1 font-display text-sm font-bold">{tc.books}</legend>
          <p className="mb-1 text-xs opacity-60">{tc.booksHint}</p>
          <BookChooser
            selected={form.books ?? []}
            onChange={(books) => patch({ books })}
          />
        </fieldset>
        <fieldset className="space-y-2">
          <legend className="mb-1 font-display text-sm font-bold">{tc.options}</legend>
          <Toggle
            checked={form.trackAmmo}
            onChange={(trackAmmo) => patch({ trackAmmo })}
            label={tc.trackAmmo}
            hint={tc.trackAmmoHint}
          />
          <Toggle
            checked={form.trackLoad}
            onChange={(trackLoad) => patch({ trackLoad })}
            label={tc.trackLoad}
            hint={tc.trackLoadHint}
          />
          {form.trackLoad && (
            <Field label={tc.weightUnit} className="w-32">
              <select
                value={form.weightUnit}
                onChange={(e) => patch({ weightUnit: e.target.value as 'kg' | 'lb' })}
                className={SELECT}
              >
                <option value="kg">kg</option>
                <option value="lb">lb</option>
              </select>
            </Field>
          )}
          <p className="text-xs opacity-60">{tc.optionsLater}</p>
        </fieldset>
        <div className="flex justify-end gap-2">
          <button type="button" onClick={onClose} className={BTN}>
            {tc.cancel}
          </button>
          <button type="submit" className={BTN_PRIMARY}>
            {tc.createAction}
          </button>
        </div>
      </form>
    </Modal>
  )
}
