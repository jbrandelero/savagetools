import type { ReactNode } from 'react'
import { Modal } from '@/components/Modal'
import { useContentLang, useT } from '@/hooks'
import { setAncestry } from '@/lib/ancestry'
import { stepLabel } from '@/lib/dice'
import { resolveText } from '@/lib/localized'
import { applyTemplate } from '@/lib/readyCharacter'
import { skillName } from '@/lib/swade'
import { BTN, BTN_PRIMARY } from './ui'
import type { Character, CharacterTrait } from '@/types/character'
import type { SourcedEntry } from '@/types/entry'

/** Asks before an ancestry replaces the ancestral abilities on the sheet. */
export function AncestryDialog({
  c,
  entry,
  skills,
  onApply,
  onClose,
}: {
  c: Character
  entry: SourcedEntry
  skills: SourcedEntry[]
  onApply: (fn: (c: Character) => Character) => void
  onClose: () => void
}) {
  const { t } = useT()
  const ti = t.importing
  const lang = useContentLang()
  const name = resolveText(entry.name, lang)
  const gained = setAncestry(c, entry, skills, lang).abilities.filter((a) => a.ancestral)
  const lost = c.abilities.filter((a) => a.ancestral)
  const apply = (fn: (c: Character) => Character) => {
    onApply(fn)
    onClose()
  }
  return (
    <Modal title={name} onClose={onClose}>
      <div className="space-y-4">
        <p className="max-w-[65ch] font-medium">{lost.length ? ti.askReplace : ti.askAbilities}</p>
        <Changes title={ti.comeIn}>{gained.map((a) => <Trait key={a.id} trait={a} />)}</Changes>
        {lost.length > 0 && (
          <Changes title={ti.goOut}>{lost.map((a) => <Trait key={a.id} trait={{ ...a, note: '' }} />)}</Changes>
        )}
        <Buttons>
          <button onClick={onClose} className={BTN}>
            {t.characters.cancel}
          </button>
          <button
            onClick={() => apply((x) => ({ ...x, ancestry: { key: entry.key, name } }))}
            className={BTN}
          >
            {ti.onlyAncestry}
          </button>
          <button onClick={() => apply((x) => setAncestry(x, entry, skills, lang))} className={BTN_PRIMARY}>
            {lost.length ? ti.replace : ti.bringAbilities}
          </button>
        </Buttons>
      </div>
    </Modal>
  )
}

/** What an archetype or background would write on the sheet, and that it is only that. */
export function TemplateDialog({
  c,
  entry,
  entries,
  onApply,
  onClose,
}: {
  c: Character
  entry: SourcedEntry
  entries: SourcedEntry[]
  onApply: (fn: (c: Character) => Character) => void
  onClose: () => void
}) {
  const { t, uiLang } = useT()
  const ti = t.importing
  const tc = t.characters
  const lang = useContentLang()
  const next = applyTemplate(c, entry, entries, lang)
  const fresh = <T extends { id: string }>(now: T[], was: T[]) =>
    now.filter((x) => !was.some((y) => y.id === x.id))
  const skills = fresh(next.skills, c.skills)
  const traits: [string, CharacterTrait[]][] = [
    [tc.edges, fresh(next.edges, c.edges)],
    [tc.hindrances, fresh(next.hindrances, c.hindrances)],
  ]
  const story = next.description.slice(c.description.length).trim()
  const empty = !skills.length && !story && traits.every(([, rows]) => !rows.length)
  return (
    <Modal title={resolveText(entry.name, lang)} onClose={onClose}>
      <div className="space-y-4">
        <div className="rounded border border-brass bg-brass/10 px-3 py-2">
          <p className="font-semibold">{ti.onlyModel}</p>
          <p className="max-w-[65ch] text-sm">{ti.modelMeans}</p>
        </div>
        <p className="font-medium">{empty ? ti.nothingNew : ti.askModel}</p>
        {skills.length > 0 && (
          <Changes title={tc.skills}>
            {skills.map((s) => (
              <li key={s.id}>
                {skillName(s, uiLang)} <strong>{stepLabel(s.step)}</strong>
              </li>
            ))}
          </Changes>
        )}
        {traits.map(
          ([title, rows]) =>
            rows.length > 0 && (
              <Changes key={title} title={title}>
                {rows.map((x) => (
                  <Trait key={x.id} trait={x} />
                ))}
              </Changes>
            ),
        )}
        {story && (
          <Changes title={tc.description}>
            <li className="max-w-[70ch]">{story}</li>
          </Changes>
        )}
        <Buttons>
          <button onClick={onClose} className={BTN}>
            {tc.cancel}
          </button>
          <button
            onClick={() => {
              onApply((x) => ({ ...x, concept: applyTemplate(x, entry, entries, lang).concept }))
              onClose()
            }}
            className={BTN}
          >
            {ti.onlyConcept}
          </button>
          {!empty && (
            <button
              onClick={() => {
                onApply((x) => applyTemplate(x, entry, entries, lang))
                onClose()
              }}
              className={BTN_PRIMARY}
            >
              {ti.bringModel}
            </button>
          )}
        </Buttons>
      </div>
    </Modal>
  )
}

const Buttons = ({ children }: { children: ReactNode }) => (
  <div className="sticky -bottom-4 -mx-4 -mb-4 flex flex-wrap justify-end gap-2 border-t border-black/10 bg-parchment px-4 py-3 dark:border-white/10 dark:bg-night">
    {children}
  </div>
)

function Changes({ title, children }: { title: string; children: ReactNode }) {
  return (
    <section>
      <h3 className="mb-1 font-display text-sm font-bold text-blood dark:text-brass">{title}</h3>
      <ul className="space-y-1.5 text-sm">{children}</ul>
    </section>
  )
}

const Trait = ({ trait }: { trait: CharacterTrait }) => (
  <li>
    <strong className="font-semibold">{trait.name}</strong>
    {trait.note && <span className="block max-w-[70ch] opacity-80">{trait.note}</span>}
  </li>
)
