import { useContentLang, useT } from '@/hooks'
import type { OpenList } from '@/lib/options'
import { resolveText } from '@/lib/localized'
import { newId } from '@/lib/id'
import { RemoveButton, SELECT } from '@/components/character/ui'
import type { CharacterTrait, TraitOption } from '@/types/character'
import { RANKS, type Rank } from '@/types/entry'

/** Dropdown with the options still to choose; nothing once all are chosen. */
export function OptionPicker({
  lists,
  chosen,
  rank,
  onChoose,
}: {
  lists: OpenList[]
  /** Keys of the options already on the sheet. */
  chosen: string[]
  rank: Rank
  onChoose: (o: Omit<TraitOption, 'id'>) => void
}) {
  const { t } = useT()
  const lang = useContentLang()
  const all = lists.flatMap((l) => l.options)
  const taken = chosen.filter((k) => all.some((o) => o.key === k)).length
  if (!all.length || taken >= lists[0].choose) return null
  const tooSoon = (r?: string) => RANKS.indexOf(r as Rank) > RANKS.indexOf(rank)
  return (
    <select
      value=""
      aria-label={t.ext.chooseOption}
      onChange={(e) => {
        const o = all.find((x) => x.key === e.target.value)
        if (o) onChoose({ key: o.key, name: o.name, text: o.text, effects: o.effects })
      }}
      className={`${SELECT} mt-1`}
    >
      <option value="">
        {t.ext.chooseOption} ({taken}/{lists[0].choose})
      </option>
      {lists.map((l) => (
        <optgroup key={l.entry.key} label={resolveText(l.entry.name, lang)}>
          {l.options.map((o) => (
            <option key={o.key} value={o.key} disabled={chosen.includes(o.key) || tooSoon(o.rank)}>
              {o.name}
              {tooSoon(o.rank) ? ` (${t.ranks[o.rank as Rank]})` : ''}
            </option>
          ))}
        </optgroup>
      ))}
    </select>
  )
}

/** The options chosen for an edge, with the dropdown for those left. */
export function TraitOptions({
  row,
  lists,
  rank,
  onChange,
}: {
  row: CharacterTrait
  lists: OpenList[]
  rank: Rank
  onChange: (options: TraitOption[]) => void
}) {
  const chosen = row.options ?? []
  return (
    <>
      {chosen.map((o) => (
        <div key={o.id} className="flex items-start gap-2 pl-3 text-xs">
          <p className="mr-auto">
            <strong>{o.name}:</strong> {o.text}
          </p>
          <RemoveButton
            onClick={() => onChange(chosen.filter((x) => x.id !== o.id))}
            name={o.name}
          />
        </div>
      ))}
      <OptionPicker
        lists={lists}
        chosen={chosen.map((o) => o.key)}
        rank={rank}
        onChoose={(o) => onChange([...chosen, { id: newId(), ...o }])}
      />
    </>
  )
}
