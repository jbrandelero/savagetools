import { useState } from 'react'
import { useActiveRules, useContentLang, useT } from '@/hooks'
import { EntryPicker, type PickCheck } from '@/components/EntryPicker'
import { GradeDialog } from '@/components/character/GradeDialog'
import { BTN, EntryName, NumInput, RemoveButton } from '@/components/character/ui'
import { toMod } from '@/lib/characterItems'
import { signed } from '@/lib/dice'
import { gradeName, gradesOf, gradeValue, type Grade } from '@/lib/grades'
import {
  allowedGrades,
  gradeLimit,
  fittingOf,
  fittingsFor,
  modProblems,
  type Host,
  type HostList,
} from '@/lib/itemMods'
import { resolveText } from '@/lib/localized'
import type {
  Character,
  CharacterArmor,
  CharacterWeapon,
  Enhanced,
  ItemMod,
} from '@/types/character'
import type { SourcedEntry } from '@/types/entry'

/** "Protótipo (G 2) · Preço: 4.000", for enhanced items. */
export function gradeLine(
  item: { grade?: Grade; price?: number },
  t: ReturnType<typeof useT>['t'],
  lang: string,
): string | undefined {
  if (!item.grade) return undefined
  const price = (item.price ?? 0).toLocaleString(lang)
  return `${resolveText(gradeName(item.grade), lang)} (G ${gradeValue(item.grade)}) · ${t.ext.price}: ${price}`
}

/** What is installed in an item, and the button to install more. */
export function ModPanel({
  list,
  item,
  entry,
  base,
  known,
  onAdd,
  onPatch,
}: {
  list: HostList
  item: Host
  entry?: SourcedEntry
  base?: SourcedEntry
  known: Set<string>
  onAdd: () => void
  onPatch: (p: Pick<Enhanced, 'mods' | 'slots'>) => void
}) {
  const { t, uiLang } = useT()
  const mods = item.mods ?? []
  const { fittings } = useActiveRules()
  const takes = fittingsFor(fittings, list, entry, base).length > 0
  if (!mods.length && !takes) return null
  return (
    <div className="space-y-1 text-sm">
      <div className="flex flex-wrap items-center gap-2">
        <span className="font-semibold">{t.ext.mods}</span>
        <span className="flex items-center gap-1 text-xs">
          {t.ext.modSlots}: {mods.length} /
          <span className="w-14">
            <NumInput
              value={item.slots ?? 1}
              min={0}
              label={`${t.ext.modSlots}: ${item.name}`}
              onChange={(slots) => onPatch({ slots })}
            />
          </span>
        </span>
        {takes && (
          <button onClick={onAdd} className={`${BTN} !px-2 !py-1 text-xs`}>
            {t.ext.addMod}
          </button>
        )}
      </div>
      <ul className="space-y-1">
        {mods.map((m) => (
          <li key={m.id} className="flex items-start gap-2 pl-3 text-xs">
            <div className="mr-auto min-w-0">
              <EntryName name={m.name} entryKey={m.key} known={known} />{' '}
              <span className="opacity-75">{gradeLine(m, t, uiLang)}</span>
              {m.note && <p className="opacity-90">{m.note}</p>}
            </div>
            <RemoveButton
              onClick={() => onPatch({ mods: mods.filter((x) => x.id !== m.id) })}
              name={m.name}
            />
          </li>
        ))}
      </ul>
    </div>
  )
}

/** Numbers an item has in play, when its enhancements change them. */
export function PlayLine<T extends CharacterWeapon | CharacterArmor>({
  before,
  after,
}: {
  before: T
  after: T
}) {
  const { t } = useT()
  const tc = t.characters
  const e = after.effects ?? {}
  const facts =
    'damage' in after && 'damage' in before
      ? [
          e.attack && `${tc.attack} ${signed(e.attack)}`,
          after.damage !== before.damage && `${tc.damage} ${after.damage}`,
          after.ap !== before.ap && `${tc.ap} ${after.ap}`,
          after.range !== before.range && `${tc.range} ${after.range}`,
          after.rof !== before.rof && `${tc.rof} ${after.rof}`,
          after.shots !== before.shots && `${tc.shots} ${after.shots}`,
        ]
      : [
          'armor' in after &&
            'armor' in before &&
            after.armor !== before.armor &&
            `${tc.armorValue} +${after.armor}`,
        ]
  const line = [
    ...facts,
    after.parry !== before.parry && `${tc.parryBonus} ${signed(after.parry)}`,
    after.minStr !== before.minStr && `${tc.minStr} ${after.minStr}`,
  ].filter(Boolean)
  if (!line.length) return null
  return (
    <p className="text-sm">
      <strong className="font-semibold">{t.ext.withMods}:</strong> {line.join(' · ')}
    </p>
  )
}

/** Modifications that fit an item, with the grade it can take. */
export function ModPicker({
  c,
  list,
  item,
  find,
  reqCheck,
  onInstall,
  onClose,
}: {
  c: Character
  list: HostList
  item: Host
  find: (key: string) => SourcedEntry | undefined
  reqCheck: (e: SourcedEntry) => PickCheck
  onInstall: (mod: ItemMod) => void
  onClose: () => void
}) {
  const { t } = useT()
  const lang = useContentLang()
  const [grading, setGrading] = useState<SourcedEntry | null>(null)
  const entry = item.key ? find(item.key) : undefined
  const { fittings } = useActiveRules()
  const kinds = fittingsFor(
    fittings,
    list,
    entry,
    item.baseKey ? find(item.baseKey) : undefined,
  )
  const limitFor = (e: SourcedEntry) => {
    const f = fittingOf(kinds, e)
    return f && gradeLimit(f, item, entry)
  }
  /** Above the limit only when the player chose to ignore the rules. */
  const gradesFor = (e: SourcedEntry) => {
    const allowed = allowedGrades(e, limitFor(e))
    return allowed.length ? allowed : gradesOf(e)
  }

  const check = (e: SourcedEntry): PickCheck => {
    const f = fittingOf(kinds, e)
    const problems = (f ? modProblems(c, item, f, limitFor(e), e, find) : []).map((p) =>
      p === 'perPerson'
        ? `${t.ext.modProblem.perPerson} ${f?.perPerson}`
        : t.ext.modProblem[p],
    )
    const req = reqCheck(e)
    return {
      blocked: problems.length > 0 || req.blocked,
      note: [...problems, req.note].filter(Boolean).join(' · ') || undefined,
    }
  }
  const pick = (e: SourcedEntry) => {
    const grades = gradesFor(e)
    if (grades.length > 1) setGrading(e)
    else onInstall(toMod(e, lang, grades[0]))
  }

  return (
    <>
      <EntryPicker
        title={`${t.ext.pickMod}: ${item.name || resolveText(entry?.name, lang)}`}
        initialType="gear"
        onlyType="gear"
        filter={(e) => !!fittingOf(kinds, e)}
        picked={new Set((item.mods ?? []).flatMap((m) => m.key ?? []))}
        check={check}
        onPick={pick}
        onClose={() => !grading && onClose()}
      />
      {grading && (
        <GradeDialog
          entry={grading}
          grades={gradesFor(grading)}
          onChoose={(grade) => {
            onInstall(toMod(grading, lang, grade))
            setGrading(null)
          }}
          onClose={() => setGrading(null)}
        />
      )}
    </>
  )
}
