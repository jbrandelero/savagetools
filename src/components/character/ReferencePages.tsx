import { useEffect, useLayoutEffect, useRef, useState, type CSSProperties, type ReactNode } from 'react'
import { GameIcon, type IconName } from '@/components/GameIcon'
import { useContentLang, useResolvedEntries, useT } from '@/hooks'
import { categoryLabel } from '@/i18n/categories'
import { resolveText } from '@/lib/localized'
import { softBreaks, splitOutModifiers } from '@/lib/powerBuild'
import { FREE_ACTIONS } from '@/lib/turn'
import type { ActionGroup, ActionKind } from '@/i18n/action'
import { isRanged } from '@/lib/swade'
import type { Character, CharacterWeapon } from '@/types/character'
import type { LocalizedText, SourcedEntry } from '@/types/entry'
import { ACTION_RULE, GROUPS, ICON } from './ActionDialog'
import { TURN_RULE } from './turnUi'

/** Measured with a stand-in font, the text would seem longer than it is. */
export const paperFonts = () =>
  Promise.allSettled(
    ['400 10pt Barlow', '600 10pt Barlow', "700 10pt 'Barlow Condensed'"].map((x) =>
      document.fonts.load(x),
    ),
  )

const SIZE = 8
const MIN_SIZE = 7.3
/** Longer than this, a term is told by its summary. */
const LONG = 330

export const Foot = ({ of, books }: { of: string; books: string }) => (
  <footer>
    <b>{of}</b> {books}
  </footer>
)

function Reference({
  title,
  hint,
  icon,
  columns,
  books,
  children,
  after,
}: {
  title: string
  hint: string
  icon: IconName
  columns: number
  books: string
  children: ReactNode
  /** Another subject, when there is room for two in the page. */
  after?: ReactNode
}) {
  // Down to a size still easy to read, so as to spend less paper.
  const page = useRef<HTMLElement>(null)
  const [size, setSize] = useState(SIZE)
  const [spills, setSpills] = useState(false)
  const [ready, setReady] = useState(false)
  useEffect(() => {
    let gone = false
    void paperFonts().then(() => !gone && setReady(true))
    return () => {
      gone = true
    }
  }, [])
  useLayoutEffect(() => {
    const el = page.current
    if (!el || spills || !ready) return
    const sheet = (el.offsetWidth * 297) / 210
    if (el.offsetHeight <= sheet + 1) return
    if (size > MIN_SIZE) return setSize(size - 0.2)
    // It takes more than one anyway: then with the text at its best.
    setSpills(true)
    setSize(SIZE)
  })
  return (
    <article ref={page} className="page free ref" style={{ '--fs': `${size}pt` } as CSSProperties}>
      <Subject icon={icon} title={title} hint={hint} />
      <div className="cards" style={{ columns }}>
        {children}
      </div>
      {after}
      <Foot of={title} books={books} />
    </article>
  )
}

/** Heads every block of these pages, at the top or halfway down one. */
function Subject({ icon, title, hint }: { icon: IconName; title: string; hint: string }) {
  return (
    <div className="subject">
      <GameIcon name={icon} className="h-6 w-6" />
      <strong>{title}</strong>
      <span>{hint}</span>
    </div>
  )
}

function Card({
  name,
  tag,
  icon,
  children,
}: {
  name: string
  tag?: string
  icon?: IconName
  children: ReactNode
}) {
  return (
    <section className="card">
      <h3>
        {icon && <GameIcon name={icon} className="card-icon" />}
        <span>{name}</span>
        {tag && <small>{tag}</small>}
      </h3>
      {children}
    </section>
  )
}

/** One run of cards after another in the same columns, with no gaps between groups. */
const Group = ({ title, children }: { title: string; children: ReactNode }) => (
  <>
    <h2>{title}</h2>
    {children}
  </>
)

const Text = ({ children }: { children: string }) => (
  <>
    {children
      .split('\n')
      .filter((x) => x.trim())
      .map((x, i) => (
        <p key={i}>{x}</p>
      ))}
  </>
)

// ------------------------------------------------------------------- terms

/** States the side bar only names. */
const CONDITIONS = [
  'rule:shaken',
  'rule:distracted-and-vulnerable',
  'rule:stunned',
  'rule:bound-and-entangled',
  'rule:prone',
  'rule:wounds',
  'rule:fatigue',
  'rule:incapacitation',
]
/** Rules a sheet may lean on; the others are for the Game Master or for creation. */
const RULES = ['combat', 'situational', 'gear-rules']
const ALSO = ['rule:fear', 'rule:hazards']
/** These print adjectives ("Light"), so they are looked for on the items alone. */
const PROPERTIES = ['weapon-properties', 'armor-properties']
/** Too broad to be worth a card. */
const OBVIOUS = ['rule:combat', 'rule:attacks', 'rule:custos', 'rule:dano', 'rule:damage', 'rule:aparar', 'rule:actions', 'rule:situational-rules', 'rule:armadura-nota', 'rule:extras-and-consequences']
/** The page of actions already tells these. */
const ON_ACTIONS = [...Object.values(ACTION_RULE), ...Object.values(TURN_RULE)].map((x) => `rule:${x}`)
/** Columns of the table of weapons, for those who have something in them. */
const COLUMNS: Record<string, (w: CharacterWeapon) => boolean> = {
  'rule:perfurante-de-armadura': (w) => Number(w.ap) > 0,
  'rule:distancia': isRanged,
  'rule:cadencia-de-tiro': isRanged,
}

/** Ways to say a name: "Armor Piercing (AP)" is also "AP". */
function aliases(name: string): string[] {
  const bare = name.replace(/\s*\([^)]*\)/g, '').trim()
  const short = [...name.matchAll(/\(([^)]*)\)/g)].map((m) => m[1]).filter((x) => /^[A-Z][A-Za-z]{1,3}$/.test(x) && /[A-Z].*[A-Z]/.test(x))
  return [bare, ...short].filter((x) => x.length > 1)
}

const escape = (s: string) => s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')
/** Terms are written with a capital, which tells them from common words. */
const says = (text: string, term: string) =>
  new RegExp(`(?<![\\p{L}\\p{N}])${escape(term)}(?![\\p{L}\\p{N}])`, 'u').test(text)

/** What the other pages say, without the pages of reference. */
function printed(): string {
  const out: string[] = []
  for (const page of document.querySelectorAll('.st-export .page:not(.ref, .told)')) {
    const walk = document.createTreeWalker(page, NodeFilter.SHOW_TEXT)
    while (walk.nextNode()) {
      // Names of the character's own things are no terms.
      if (!walk.currentNode.parentElement?.closest('header, footer, th, .facts, .line > b, h3'))
        out.push(walk.currentNode.nodeValue ?? '')
    }
  }
  return out.join('\n')
}

/** The words of the sheets that the sheets do not explain. */
export function Terms({ sheets, books }: { sheets: Character[]; books: string }) {
  const { t } = useT()
  const tx = t.characters.paper
  const lang = useContentLang()
  const entries = useResolvedEntries()
  const [text, setText] = useState('')
  const last = useRef('')
  // Read after every drawing: what the pages say changes as the books load.
  useLayoutEffect(() => {
    const now = printed()
    if (now === last.current) return
    last.current = now
    setText(now)
  })

  const find = (key: string | undefined) => entries.find((e) => e.key === key)
  const notes = (rows: { key?: string; note: string }[]) =>
    rows
      .map((x) => `${x.note} ${resolveText(find(x.key)?.fields?.notes as LocalizedText | undefined, lang)}`)
      .join('\n')
  const ofWeapons = notes(sheets.flatMap((c) => c.weapons))
  const ofArmor = notes(sheets.flatMap((c) => [...c.armor, ...c.gear]))
  // What is about a kind of being matters to those who are one.
  const beings = entries.filter((e) => e.type === 'ancestry')
  const kindsOf = (e: SourcedEntry) =>
    [resolveText(e.name, lang), categoryLabel(e.category, lang)].filter(Boolean)
  const kinds = new Set(beings.flatMap(kindsOf))
  const own = new Set(
    beings.filter((e) => sheets.some((c) => c.ancestry.key === e.key)).flatMap(kindsOf),
  )

  const where = (e: SourcedEntry): string | undefined => {
    if (CONDITIONS.includes(e.key)) return tx.conditions
    if (e.type !== 'rule' || OBVIOUS.includes(e.key) || ON_ACTIONS.includes(e.key)) return undefined
    const column = COLUMNS[e.key]
    if (column) return sheets.some((c) => c.weapons.some(column)) ? tx.rules : undefined
    const words = aliases(resolveText(e.name, lang))
    if (PROPERTIES.includes(e.subcategory ?? '')) {
      const on = e.subcategory === 'weapon-properties' ? ofWeapons : ofArmor
      return words.some((w) => says(on, w)) ? categoryLabel(e.subcategory, lang) : undefined
    }
    if (words.some((w) => own.has(w))) return tx.rules
    if (words.some((w) => kinds.has(w))) return undefined
    const listed = RULES.includes(e.category ?? '') || ALSO.includes(e.key)
    return listed && e.autolink !== false && words.some((w) => says(text, w)) ? tx.rules : undefined
  }
  const groups = new Map<string, SourcedEntry[]>(
    [tx.conditions, ...PROPERTIES.map((x) => categoryLabel(x, lang)), tx.rules].map((x) => [x, []]),
  )
  for (const e of entries) {
    const at = where(e)
    if (at) groups.set(at, [...(groups.get(at) ?? []), e])
  }
  const about = (e: SourcedEntry) => {
    const { body } = splitOutModifiers(softBreaks(resolveText(e.description, lang)))
    const summary = resolveText(e.summary, lang)
    const thin = summary.length < 100 && body.length < 2 * LONG
    return body && (body.length <= LONG || thin || !summary) ? body : summary
  }

  return (
    <Reference
      title={tx.terms}
      hint={tx.termsHint}
      icon="rule-book"
      columns={3}
      books={books}
      after={sheets.some((c) => c.powers.length > 0) && <Modifiers />}
    >
      {[...groups].map(([title, list]) =>
        list.length ? (
          <Group key={title} title={title}>
            {list
              .map((e) => ({ e, name: resolveText(e.name, lang) }))
              .sort((a, b) =>
                title === tx.conditions
                  ? CONDITIONS.indexOf(a.e.key) - CONDITIONS.indexOf(b.e.key)
                  : a.name.localeCompare(b.name),
              )
              .map(({ e, name }) => (
                <Card
                  key={e.key}
                  name={PROPERTIES.includes(e.subcategory ?? '') ? aliases(name)[0] : name}
                >
                  <Text>{about(e)}</Text>
                </Card>
              ))}
          </Group>
        ) : null,
      )}
    </Reference>
  )
}

// ----------------------------------------------------------------- actions

const WHOLE_TURN: ActionKind[] = ['defend', 'aim']
/** Their own text already says how they end. */
const TOLD: ActionKind[] = ['support', 'grapple', 'push', 'free', 'evade', 'firstaid', 'resist', 'recover', 'area', 'smash', 'interrupt']
/** A raise changes only the damage. */
const SAME_RAISE: ActionKind[] = ['disarm']
const GROUP_ORDER: ActionGroup[] = ['fight', 'maneuver', 'team', 'move', 'stance', 'rest', 'react']
const SITUATIONS = ['range', 'cover', 'light', 'called', 'scale', 'speed'] as const
const FLAGS = ['drop', 'vulnerableFoe', 'unarmedFoe', 'proneFoe', 'twoWeapons', 'closeQuarters', 'unstable', 'snapfire', 'burst'] as const

export function Actions({ books }: { books: string }) {
  const { t } = useT()
  const tx = t.characters.paper
  const ta = t.action
  const groups = GROUP_ORDER.flatMap((g) => GROUPS.filter(([x]) => x === g))
  return (
    <Reference title={tx.actions} hint={tx.actionsHint} icon="sword-clash" columns={4} books={books}>
      {groups.map(([group, kinds]) => (
        <Group key={group} title={ta.groups[group]}>
          {kinds.map((k) => {
            const ends = TOLD.includes(k) ? undefined : ta.ends[k]
            return (
              <Card
                key={k}
                name={ta.name[k]}
                icon={ICON[k]}
                tag={
                  group === 'react'
                    ? tx.reaction
                    : WHOLE_TURN.includes(k)
                      ? tx.wholeTurn
                      : FREE_ACTIONS.includes(k)
                        ? tx.freeAction
                        : tx.action
                }
              >
                <p>{ta.what[k]}</p>
                {ends && (
                  <>
                    <p>
                      <b>{tx.success}:</b> {ends[1]}
                    </p>
                    {!SAME_RAISE.includes(k) && (
                      <p>
                        <b>{tx.raise}:</b> {ends[2]}
                      </p>
                    )}
                  </>
                )}
              </Card>
            )
          })}
        </Group>
      ))}
      <Group title={tx.attackMods}>
        {SITUATIONS.map((k) => (
          <Card key={k} name={t.turn.lists[k]}>
            <ul>
              {t.turn.options[k].slice(1).map((x) => {
                const m = x.match(/^(.+?) \(([^)]+)\)$/)
                return (
                  <li key={x}>
                    {m?.[1] ?? x} <b>{m?.[2]}</b>
                  </li>
                )
              })}
            </ul>
          </Card>
        ))}
        <Card name={t.turn.lists.gang}>
          <p>{tx.gang}</p>
        </Card>
        {FLAGS.map((k) => (
          <Card key={k} name={t.turn.toggles[k]}>
            <p>{t.turn.hints[k]}</p>
          </Card>
        ))}
      </Group>
    </Reference>
  )
}

// ---------------------------------------------------------- power modifiers

/** What any power takes, under the terms. */
function Modifiers() {
  const { t } = useT()
  const tx = t.characters.paper
  const lang = useContentLang()
  const entries = useResolvedEntries()
  const all = entries
    .filter((e) => e.type === 'power' && e.category === 'modifier')
    .map((e) => ({ e, name: resolveText(e.name, lang) }))
    .sort((a, b) => a.name.localeCompare(b.name))
  const card = ({ e, name }: { e: SourcedEntry; name: string }) => (
    <Card key={e.key} name={name} tag={`${String(e.fields?.cost ?? '').replace(/-/g, '−')} ${t.characters.pp}`}>
      <Text>{softBreaks(resolveText(e.description, lang))}</Text>
    </Card>
  )
  const limits = all.filter((x) => x.e.fields?.limitation === true)
  return (
    <>
      <Subject icon="magic-swirl" title={tx.powerMods} hint={tx.powerModsHint} />
      <div className="cards" style={{ columns: 3 }}>
      <Group title={t.nav.modifiers}>
        {all.filter((x) => !limits.includes(x)).map(card)}
      </Group>
      {limits.length > 0 && <Group title={tx.limits}>{limits.map(card)}</Group>}
      </div>
    </>
  )
}
