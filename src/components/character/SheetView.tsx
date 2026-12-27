import { Fragment, useMemo, type ReactNode } from 'react'
import { useContentLang, useResolvedEntries, useT } from '@/hooks'
import { signed, stepLabel } from '@/lib/dice'
import { equipped } from '@/lib/equipped'
import { resolveText } from '@/lib/localized'
import { attackSkill, currentStats, derive, skillName } from '@/lib/swade'
import { Icon } from '@/components/Icon'
import { JokerIcon } from '@/components/icons'
import { gradeLine } from './ItemMods'
import { NoteText } from './Notebook'
import { EntryName, Portrait } from './ui'
import { ATTRIBUTES, type Character, type CharacterTrait, type Enhanced } from '@/types/character'

/** The whole sheet to read, with everything in use already counted. */
export function SheetView({ c }: { c: Character }) {
  const { t, uiLang } = useT()
  const tc = t.characters
  const lang = useContentLang()
  const entries = useResolvedEntries()
  const known = useMemo(() => new Set(entries.map((e) => e.key)), [entries])
  const active = equipped(c)
  const d = derive(c)
  const now = currentStats(active, d)

  const n = (x: number) => x.toLocaleString(uiLang)
  const main: [string, ReactNode][] = [
    [tc.pace, now.pace],
    [tc.parry, now.parry],
    [tc.toughness, d.armor ? `${d.toughness} (${d.armor})` : d.toughness],
  ]
  const rest: Fact[] = [
    [tc.running, `d${active.runningDie}`],
    [tc.size, active.mods.size !== 0 && signed(active.mods.size)],
    [tc.maxPP, active.maxPP > 0 && `${c.play.pp}/${active.maxPP}`],
    [tc.load, c.trackLoad && `${n(d.load)}/${n(d.loadLimit)} ${c.weightUnit}`],
    [c.currency.trim() || tc.gold, c.money],
    [tc.advances, c.advances.length > 0 && c.advances.length],
    [tc.player, c.player],
  ]

  const traits = (rows: CharacterTrait[]) =>
    rows.map((x) => (
      <Row
        key={x.id}
        name={<EntryName name={x.name} entryKey={x.key} known={known} />}
        side={x.severity && <span className="text-sm font-normal opacity-75">{tc[x.severity]}</span>}
        lines={[x.note, ...(x.options ?? []).map((o) => o.name)]}
      />
    ))
  const item = (
    x: Enhanced & { id: string; key?: string; name: string; note: string },
    name: string,
    facts: Fact[],
    side?: ReactNode,
    inUse?: string | false,
  ) => (
    <Row
      key={x.id}
      name={<EntryName name={name} entryKey={x.key} known={known} />}
      side={side}
      facts={facts}
      inUse={inUse}
      lines={[gradeLine(x, t, uiLang), (x.mods ?? []).map((m) => m.name).join(', '), x.note]}
    />
  )
  const pages = c.notebook.filter((p) => p.text.trim())

  return (
    <div className="space-y-6">
      <div className="space-y-2">
        <dl className="grid grid-cols-3 divide-x divide-black/10 rounded bg-black/5 py-2 text-center dark:divide-white/10 dark:bg-white/5">
          {main.map(([label, v]) => (
            <div key={label} className="flex min-w-0 flex-col-reverse px-1">
              <dt className="text-xs opacity-75 sm:text-sm">{label}</dt>
              <dd className="font-display text-2xl font-bold leading-tight tabular-nums">{v}</dd>
            </div>
          ))}
        </dl>
        <dl className="grid grid-cols-5 text-center">
          {ATTRIBUTES.map((a) => (
            <div key={a} className="flex min-w-0 flex-col-reverse py-1">
              <dt className="text-xs opacity-75 sm:text-sm">{tc.attr[a]}</dt>
              <dd className="font-display text-lg font-bold leading-tight">
                {stepLabel(active.attributes[a])}
              </dd>
            </div>
          ))}
        </dl>
        <Facts list={rest} />
      </div>

      {/* Who they are on one side, what they carry on the other. */}
      <div className="grid items-start gap-x-8 gap-y-6 md:grid-cols-2">
        <div className="space-y-6">
          <Block title={tc.skills} show={active.skills.length > 0}>
            <ul>
              {active.skills
                .map((s) => ({ s, name: skillName(s, uiLang) }))
                .sort((a, b) => a.name.localeCompare(b.name))
                .map(({ s, name }) => (
                  <li
                    key={s.id}
                    className="flex items-baseline gap-2 py-0.5"
                  >
                    <span className="min-w-0 flex-1">
                      {name}
                      <span className="ml-1.5 text-xs opacity-75">
                        {[tc.attr[s.attribute], s.specialty].filter(Boolean).join(' · ')}
                      </span>
                    </span>
                    <strong className="tabular-nums">{stepLabel(s.step)}</strong>
                  </li>
                ))}
            </ul>
          </Block>

          <Block title={tc.hindrances} show={c.hindrances.length > 0}>
            <Rows>{traits(c.hindrances)}</Rows>
          </Block>
          <Block title={tc.edges} show={c.edges.length > 0}>
            <Rows>{traits(c.edges)}</Rows>
          </Block>
          <Block title={tc.abilities} show={c.abilities.length > 0}>
            <Rows>{traits(c.abilities)}</Rows>
          </Block>

        </div>
        <div className="space-y-6">
          <Block title={tc.weapons} show={c.weapons.length > 0}>
            <Rows>
              {byUse(active.weapons, (w) => w.ready).map((w) => {
                const { skill } = attackSkill(active, w)
                return item(
                  w,
                  w.name,
                  [
                    [tc.ap, w.ap !== '0' && w.ap],
                    [tc.range, w.range],
                    [tc.rof, w.rof],
                    [tc.shots, w.shots > 0 && (c.trackAmmo ? `${w.ammo}/${w.shots}` : w.shots)],
                    [tc.minStr, w.minStr],
                    [tc.parryBonus, w.parry !== 0 && signed(w.parry)],
                    [
                      tc.attackSkill,
                      skill ? `${skillName(skill, uiLang)} ${stepLabel(skill.step)}` : tc.unskilled,
                    ],
                  ],
                  w.damage,
                  w.ready && tc.ready,
                )
              })}
            </Rows>
          </Block>
          <Block title={tc.armor} show={c.armor.length > 0}>
            <Rows>
              {byUse(active.armor, (a) => a.equipped).map((a) =>
                item(
                  a,
                  a.name,
                  [
                    [tc.parryBonus, a.parry !== 0 && signed(a.parry)],
                    [tc.slot, tc.slots[a.slot]],
                    [tc.minStr, a.minStr],
                  ],
                  a.armor !== 0 && signed(a.armor),
                  a.equipped && tc.equipped,
                ),
              )}
            </Rows>
          </Block>
          <Block title={tc.gear} show={c.gear.length > 0}>
            <Rows>{c.gear.map((g) => item(g, g.qty === 1 ? g.name : `${g.qty}× ${g.name}`, []))}</Rows>
          </Block>

          <Block title={tc.powers} show={c.powers.length > 0 || !!c.arcaneBackground}>
            {c.arcaneBackground && <p className="mb-1 text-sm opacity-75">{c.arcaneBackground}</p>}
            <Rows>
              {c.powers.map((p) => (
                <Row
                  key={p.id}
                  name={<EntryName name={p.alias || p.name} entryKey={p.key} known={known} />}
                  side={p.pp && `${p.pp} ${tc.pp}`}
                  facts={[
                    [tc.range, p.range],
                    [tc.duration, p.duration],
                  ]}
                  lines={[p.alias && p.alias !== p.name ? p.name : '', p.trapping, p.note]}
                />
              ))}
            </Rows>
          </Block>

        </div>
      </div>

      <Block title={t.companions.title} show={c.companions.length > 0}>
        <p>
          {c.companions
            .map((x) => {
              const e = x.kind === 'entry' && entries.find((y) => y.key === x.ref)
              return x.alias || (e && resolveText(e.name, lang)) || x.name
            })
            .join(', ')}
        </p>
      </Block>
      <Block title={tc.advances} show={c.advances.some((a) => a.note)}>
        <ol className="list-decimal space-y-0.5 pl-6 text-sm">
          {c.advances.map((a) => (
            <li key={a.id}>
              {tc.advanceTypes[a.type]}
              {a.note && `: ${a.note}`}
            </li>
          ))}
        </ol>
      </Block>
      <Block title={tc.description} show={!!c.description.trim()}>
        <p className="max-w-[70ch] whitespace-pre-line leading-relaxed">{c.description}</p>
      </Block>
      <Block title={tc.notes} show={pages.length > 0}>
        <div className="max-w-[70ch] space-y-2 leading-relaxed">
          {pages.map((p) => (
            <Fragment key={p.id}>
              {p.title && <h4 className="font-semibold">{p.title}</h4>}
              <NoteText text={p.text} />
            </Fragment>
          ))}
        </div>
      </Block>
    </div>
  )
}

/** Portrait and one line about who it is, where the title does not say it. */
export function SheetIdentity({ c }: { c: Character }) {
  const { t } = useT()
  return (
    <div className="mb-4 flex items-center gap-3">
      <Portrait src={c.image} name={c.name || t.characters.unnamed} className="h-14 w-14" />
      <p className="min-w-0">
        {[t.ranks[derive(c).rank], c.ancestry.name, c.concept].filter(Boolean).join(' · ')}
        {c.wildCard && <JokerIcon className="ml-1.5 inline h-4 w-4 align-[-0.15em] text-brass" />}
      </p>
    </div>
  )
}

function Block({ title, show, children }: { title: string; show: boolean; children: ReactNode }) {
  if (!show) return null
  return (
    <section>
      <h3 className="mb-1 font-display text-base font-bold text-blood dark:text-brass">
        {title}
      </h3>
      {children}
    </section>
  )
}

type Fact = [label: string, value: ReactNode]

/** What is in hand or worn comes first. */
const byUse = <T,>(list: T[], used: (x: T) => boolean) =>
  [...list].sort((a, b) => Number(used(b)) - Number(used(a)))

function Facts({ list }: { list: Fact[] }) {
  const shown = list.filter(([, v]) => v !== undefined && v !== false && v !== '')
  if (!shown.length) return null
  return (
    <dl className="flex flex-wrap gap-x-4 gap-y-0.5 text-sm tabular-nums">
      {shown.map(([label, v]) => (
        <div key={label} className="flex gap-1.5">
          <dt className="opacity-75">{label}</dt>
          <dd className="font-semibold">{v}</dd>
        </div>
      ))}
    </dl>
  )
}

const Rows = ({ children }: { children: ReactNode }) => (
  <ul className="[@media(pointer:coarse)]:space-y-1">{children}</ul>
)

/** The whole line opens the rule, not only the words of the name. */
function Row({
  name,
  side,
  inUse,
  facts = [],
  lines = [],
}: {
  name: ReactNode
  /** The number looked for first: damage, armor, cost. */
  side?: ReactNode
  inUse?: string | false
  facts?: Fact[]
  lines?: (string | undefined)[]
}) {
  return (
    <li className="relative -mx-2 rounded px-2 py-1.5 has-[button:hover]:bg-black/5 dark:has-[button:hover]:bg-white/5 [@media(pointer:coarse)]:py-2.5 [&_button]:min-h-0 [&_button]:after:absolute [&_button]:after:inset-0 [&_button]:after:rounded">
      <div className="flex items-baseline gap-2">
        <span className="min-w-0 flex-1">
          {name}
          {inUse && (
            <span className="ml-2 whitespace-nowrap text-xs font-semibold text-brass">
              <Icon name="check" /> {inUse}
            </span>
          )}
        </span>
        {side && <strong className="shrink-0 text-right tabular-nums">{side}</strong>}
      </div>
      <Facts list={facts} />
      {lines.filter(Boolean).map((l, i) => (
        <p key={i} className="whitespace-pre-line text-sm opacity-80">
          {l}
        </p>
      ))}
    </li>
  )
}
