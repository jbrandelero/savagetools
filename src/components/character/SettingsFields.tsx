import { useMemo } from 'react'
import { useContentLang, useT } from '@/hooks'
import { eraNames } from '@/lib/eras'
import { useLibrary } from '@/store/useLibrary'
import { BookChooser } from '@/components/character/BookChooser'
import { DiceSkinField } from '@/components/character/DiceSkinField'
import { Field, INPUT, NumInput, SELECT, Toggle } from '@/components/character/ui'
import { SETTING_RULES } from '@/types/character'
import type { NewCharacter } from '@/store/useCharacters'

export type CharacterSettings = Omit<NewCharacter, 'name'>

/** How a character is built and played: asked at creation, changed on the sheet. */
export function SettingsFields({
  value,
  onChange,
}: {
  value: CharacterSettings
  onChange: (patch: Partial<CharacterSettings>) => void
}) {
  const { t } = useT()
  const tc = t.characters
  const lang = useContentLang()
  const chosen = value.eras ?? []
  const books = useLibrary((s) => s.books)
  const eras = useMemo(
    () => [...eraNames((value.books ?? []).flatMap((id) => books[id]?.entries ?? []), lang)],
    [books, value.books, lang],
  )
  return (
    <div className="space-y-4">
      <Toggle
        checked={value.wildCard}
        onChange={(wildCard) => onChange({ wildCard })}
        label={tc.wildCard}
      />
      <fieldset>
        <legend className="mb-1 font-display text-sm font-bold">{tc.points}</legend>
        <div className="grid grid-cols-2 gap-2">
          <Field label={tc.attributePoints}>
            <NumInput
              value={value.points.attributes}
              min={0}
              onChange={(attributes) => onChange({ points: { ...value.points, attributes } })}
            />
          </Field>
          <Field label={tc.skillPoints}>
            <NumInput
              value={value.points.skills}
              min={0}
              onChange={(skills) => onChange({ points: { ...value.points, skills } })}
            />
          </Field>
        </div>
      </fieldset>
      <fieldset>
        <legend className="mb-1 font-display text-sm font-bold">{tc.books}</legend>
        <p className="mb-1 text-xs opacity-75">{tc.booksHint}</p>
        <BookChooser
          selected={value.books ?? []}
          onChange={(books) => onChange({ books })}
        />
      </fieldset>
      {eras.length > 0 && (
        <fieldset>
          <legend className="mb-1 font-display text-sm font-bold">{t.ext.era}</legend>
          <p className="mb-1 text-xs opacity-75">{t.ext.eraHint}</p>
          <div className="grid gap-x-3 gap-y-1.5 sm:grid-cols-2">
            {eras.map(([code, name]) => (
              <Toggle
                key={code}
                checked={chosen.includes(code)}
                onChange={(on) => {
                  const next = on ? [...chosen, code] : chosen.filter((x) => x !== code)
                  onChange({ eras: next.length ? next : undefined })
                }}
                label={name}
              />
            ))}
          </div>
        </fieldset>
      )}
      <fieldset className="space-y-2">
        <legend className="mb-1 font-display text-sm font-bold">{tc.options}</legend>
        <Field label={tc.currency} className="w-48">
          <input
            value={value.currency}
            maxLength={24}
            onChange={(e) => onChange({ currency: e.target.value })}
            placeholder={tc.gold}
            className={INPUT}
          />
        </Field>
        <Toggle
          checked={value.rollDice}
          onChange={(rollDice) => onChange({ rollDice })}
          label={tc.rollDice}
          hint={tc.rollDiceHint}
        />
        <Toggle
          checked={value.trackAmmo}
          onChange={(trackAmmo) => onChange({ trackAmmo })}
          label={tc.trackAmmo}
          hint={tc.trackAmmoHint}
        />
        <Toggle
          checked={value.trackLoad}
          onChange={(trackLoad) => onChange({ trackLoad })}
          label={tc.trackLoad}
          hint={tc.trackLoadHint}
        />
        {value.trackLoad && (
          <Field label={tc.weightUnit} className="w-32">
            <select
              value={value.weightUnit}
              onChange={(e) => onChange({ weightUnit: e.target.value as 'kg' | 'lb' })}
              className={SELECT}
            >
              <option value="kg">kg</option>
              <option value="lb">lb</option>
            </select>
          </Field>
        )}
      </fieldset>
      <fieldset className="space-y-2">
        <legend className="mb-1 font-display text-sm font-bold">{t.turn.rulesTitle}</legend>
        {SETTING_RULES.map((r) => (
          <Toggle
            key={r}
            checked={value.rules.includes(r)}
            onChange={(on) =>
              onChange({ rules: SETTING_RULES.filter((x) => (x === r ? on : value.rules.includes(x))) })
            }
            label={t.turn.rules[r]}
            hint={t.turn.ruleHints[r]}
          />
        ))}
      </fieldset>
      {value.rollDice && (
        <DiceSkinField value={value.diceSkin} onChange={(diceSkin) => onChange({ diceSkin })} />
      )}
    </div>
  )
}
