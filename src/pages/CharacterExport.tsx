import { useCallback, useEffect, useLayoutEffect, useMemo, useRef, useState, type CSSProperties, type ReactNode } from 'react'
import { createPortal } from 'react-dom'
import { Link, useParams } from 'react-router-dom'
import { useContentLang, useResolvedEntries, useT, useVisibleManifest } from '@/hooks'
import { BookScopeContext } from '@/hooks/bookScope'
import { usePowerMods } from '@/hooks/powerMods'
import { formatField, splitAbilities } from '@/components/EntryView'
import { useResolve, type Resolved } from '@/components/character/Companions'
import { Icon } from '@/components/Icon'
import { Actions, Foot, paperFonts, Terms } from '@/components/character/ReferencePages'
import { COLOR, NoteText } from '@/components/character/Notebook'
import { gradeLine } from '@/components/character/ItemMods'
import { costOf, fromBuild, keyOf, useLabels } from '@/components/character/SpellBook'
import { BTN, BTN_PRIMARY } from '@/components/character/ui'
import { NotFound } from '@/pages/CharacterSheet'
import { categoryLabel } from '@/i18n/categories'
import { useCharacters } from '@/store/useCharacters'
import { useLibrary } from '@/store/useLibrary'
import { signed, stepLabel } from '@/lib/dice'
import { equipped } from '@/lib/equipped'
import { resolveText } from '@/lib/localized'
import { modifiersText, powerName, powerSkill } from '@/lib/powerExtras'
import { softBreaks, splitOutModifiers } from '@/lib/powerBuild'
import { attackSkill, derive, isRanged, skillName } from '@/lib/swade'
import type { LocalizedText, SourcedEntry } from '@/types/entry'
import {
  ATTRIBUTES,
  type Character,
  type CharacterPower,
  type CharacterTrait,
  type Companion,
  type Enhanced,
} from '@/types/character'
import '@/export.css'

/** Longer than this, what an Edge does is told by its summary. */
const LONG = 280
/** Points the text goes down to before the sheet takes another page. */
const SIZES = [9.5, 9.2, 8.9, 8.6, 8.3, 8, 7.7, 7.4]
const A4 = 794

/** The sheet on paper: one page, and another with the powers. */
export function CharacterExport() {
  const { id } = useParams()
  const c = useCharacters((s) => s.characters.find((x) => x.id === id))
  if (!c) return <NotFound />
  return (
    <BookScopeContext.Provider value={c.books}>
      <Export key={c.id} c={c} />
    </BookScopeContext.Provider>
  )
}

type Find = (key: string | undefined) => SourcedEntry | undefined

/** The accent of the skin on white paper, whatever the version on screen. */
function skinAccent(): string {
  const probe = document.createElement('canvas').getContext('2d')
  const accent = getComputedStyle(document.documentElement).getPropertyValue('--st-accent').trim()
  if (!probe || !accent) return '#8c2415'
  probe.fillStyle = '#8c2415'
  probe.fillStyle = accent
  return /^#[\da-f]{6}$/i.test(probe.fillStyle) ? probe.fillStyle : '#8c2415'
}

function Export({ c }: { c: Character }) {
  const { t } = useT()
  const tx = t.characters.paper
  const update = useCharacters((s) => s.update)
  const [color, setColor] = useState(() => c.paperColor ?? skinAccent())
  // Dragging over the palette changes it many times a second: saved when it rests,
  // or on the way out.
  const unsaved = useRef<{ color: string; timer: number }>()
  const save = useCallback(() => {
    if (!unsaved.current) return
    const { color: paperColor, timer } = unsaved.current
    window.clearTimeout(timer)
    unsaved.current = undefined
    update(c.id, (x) => ({ ...x, paperColor }))
  }, [c.id, update])
  useEffect(() => {
    window.addEventListener('pagehide', save)
    return () => {
      window.removeEventListener('pagehide', save)
      save()
    }
  }, [save])
  const pick = (next: string) => {
    setColor(next)
    window.clearTimeout(unsaved.current?.timer)
    unsaved.current = { color: next, timer: window.setTimeout(save, 400) }
  }
  const [zoom, setZoom] = useState(1)
  // The story and the notes are the player's own business: only when asked for.
  const [extra, setExtra] = useState({ reference: true, story: false, notes: false })
  const has = {
    reference: true,
    story: c.arts.length > 0 || !!c.description.trim(),
    notes: c.notebook.some((p) => p.text.trim()),
  }
  const name = c.name || t.characters.unnamed

  useEffect(() => {
    const fit = () => setZoom(Math.min(1, (document.documentElement.clientWidth - 16) / A4))
    fit()
    window.addEventListener('resize', fit)
    return () => window.removeEventListener('resize', fit)
  }, [])
  // The browser names the PDF after the page.
  useEffect(() => {
    const before = document.title
    document.title = name
    return () => {
      document.title = before
    }
  }, [name])

  return createPortal(
    <div className="st-export" style={{ '--c': color, '--zoom': zoom } as CSSProperties}>
      <div className="st-export-bar bg-bar text-bar-text">
        <Link to={`/characters/${c.id}`} className={`${BTN} inline-flex items-center`}>
          <Icon name="left" className="mr-1 h-4 w-4" /> {t.characters.sheet}
        </Link>
        <p className="min-w-0 flex-1 basis-40 text-sm">{tx.hint}</p>
        {(['reference', 'story', 'notes'] as const).map((k) => (
          <label
            key={k}
            title={has[k] ? undefined : k === 'story' ? tx.noStory : tx.noNotes}
            className={`flex min-h-11 items-center gap-2 text-sm ${has[k] ? 'cursor-pointer' : 'opacity-60'}`}
          >
            <input
              type="checkbox"
              checked={extra[k] && has[k]}
              disabled={!has[k]}
              onChange={(e) => setExtra({ ...extra, [k]: e.target.checked })}
              className="h-5 w-5"
            />
            {tx[k]}
          </label>
        ))}
        <label className="flex min-h-11 items-center gap-2 text-sm">
          {tx.color}
          <input
            type="color"
            value={color}
            onChange={(e) => pick(e.target.value)}
            className="h-9 w-11 cursor-pointer rounded border border-white/30 bg-transparent"
          />
        </label>
        <button onClick={() => window.print()} className={`${BTN_PRIMARY} flex items-center gap-2`}>
          <Icon name="download" className="h-5 w-5" /> {tx.save}
        </button>
      </div>
      <main>
        <AllPages
          c={c}
          reference={extra.reference}
          story={extra.story && has.story}
          notes={extra.notes && has.notes}
        />
      </main>
    </div>,
    document.body,
  )
}

/** The pages of one sheet, read with the books it is made from. */
function Pages({ c }: { c: Character }) {
  const entries = useResolvedEntries()
  const find = useMemo(() => {
    const byKey = new Map(entries.map((e) => [e.key, e]))
    return (key: string | undefined) => (key ? byKey.get(key) : undefined)
  }, [entries])
  return (
    <>
      <Sheet c={c} find={find} />
      {c.powers.length > 0 && <Powers c={c} find={find} />}
    </>
  )
}

/**
 * The sheet, whoever goes along (a sheet, with all of its pages; the others, one
 * each) and, for the table, the pages that explain what the rest only names.
 */
function AllPages({
  c,
  reference,
  story,
  notes,
}: {
  c: Character
  reference: boolean
  story: boolean
  notes: boolean
}) {
  const resolve = useResolve()
  const books = useBookNames(c)
  const sheets = [c]
  const others = c.companions.map((x) => {
    const who = resolve(x)
    const sheet = who.character
    // The same sheet twice is one page; two beasts of a kind are two.
    if (who.missing || (sheet && sheets.includes(sheet))) return null
    if (!sheet) return <Beast key={x.id} x={x} who={who} books={books} />
    sheets.push(sheet)
    return (
      <BookScopeContext.Provider key={x.id} value={sheet.books}>
        <Pages c={sheet} />
      </BookScopeContext.Provider>
    )
  })
  return (
    <>
      <Pages c={c} />
      {story && <Story c={c} books={books} />}
      {notes && <Notes c={c} books={books} />}
      {others}
      {reference && (
        <>
          <Terms sheets={sheets} books={books} />
          <Actions books={books} />
        </>
      )}
    </>
  )
}

/** Art, description and background. */
function Story({ c, books }: { c: Character; books: string }) {
  const { t } = useT()
  const tc = t.characters
  const name = c.name || tc.unnamed
  /** Width over height of each picture, once it is known. */
  const [shape, setShape] = useState<Record<number, number>>({})
  // The pictures shrink, down to half, if that keeps it all in one page.
  const page = useRef<HTMLElement>(null)
  const [scale, setScale] = useState(1)
  const [spills, setSpills] = useState(false)
  const known = Object.keys(shape).length >= c.arts.length
  useLayoutEffect(() => {
    let gone = false
    if (known && !spills)
      void paperFonts().then(() => {
        const el = page.current
        if (!el || gone || el.offsetHeight <= (el.offsetWidth * 297) / 210 + 1) return
        if (c.arts.length && scale > 0.5) return setScale(scale - 0.05)
        setSpills(true)
        setScale(1)
      })
    return () => {
      gone = true
    }
  }, [known, scale, spills, c])
  const wide = c.arts.reduce((sum, _, i) => sum + (shape[i] ?? 1), 0)
  // Three wide pictures in one row would be too low: the first gets its own.
  const rows =
    c.arts.length === 3 && wide > 3.2 ? [[0], [1, 2]] : c.arts.length ? [c.arts.map((_, i) => i)] : []
  return (
    <article ref={page} className="page free told">
      <Head
        name={name}
        concept={c.concept}
        image={c.image}
        side={<strong>{tc.description}</strong>}
      />
      {rows.map((row) => (
        // Side by side at the same height, with nothing cut off.
        <div key={row.join()} className="arts" style={{ width: `${scale * 100}%` }}>
          {row.map((i) => (
            <img
              key={i}
              src={c.arts[i]}
              alt=""
              onLoad={(e) => {
                const { naturalWidth: w, naturalHeight: h } = e.currentTarget
                if (h) setShape((all) => ({ ...all, [i]: w / h }))
              }}
              style={{ flex: `${shape[i] ?? 1} 1 0` }}
            />
          ))}
        </div>
      ))}
      {c.description.trim() && (
        <div className={`telling ${c.description.length > 900 ? 'two' : ''}`}>
          {c.description
            .split('\n')
            .filter((x) => x.trim())
            .map((x, i) => (
              <p key={i}>{x}</p>
            ))}
        </div>
      )}
      <Foot of={name} books={books} />
    </article>
  )
}

/** Every page of the notebook with something written. */
function Notes({ c, books }: { c: Character; books: string }) {
  const { t } = useT()
  const tc = t.characters
  const name = c.name || tc.unnamed
  return (
    <article className="page free told">
      <Head name={name} concept={c.concept} image={c.image} side={<strong>{tc.notes}</strong>} />
      <div className="telling two">
        {c.notebook.map((p, i) =>
          p.text.trim() ? (
            <section key={p.id} className="note" style={{ borderColor: COLOR[p.color] }}>
              <h2 style={{ borderColor: COLOR[p.color] }}>
                {p.title.trim() || `${tc.notebook.page} ${i + 1}`}
              </h2>
              <NoteText text={p.text} />
            </section>
          ) : null,
        )}
      </div>
      <Foot of={name} books={books} />
    </article>
  )
}

/** Something from a book or from the builder. */
function Beast({ x, who, books }: { x: Companion; who: Resolved; books: string }) {
  const { t } = useT()
  const tc = t.characters
  const lang = useContentLang()
  const entries = useResolvedEntries()
  const named = (key: string) => entries.find((e) => e.key === key)
  const { entry, build } = who
  const fields = entry?.fields ?? {}
  const label = (k: string) =>
    (t.fields as Record<string, string>)[k] ?? k.replace(/^./, (l) => l.toUpperCase())
  const creature = entry?.type === 'bestiary'
  const attributes = creature ? who.traits.slice(0, 5) : []
  const skills = creature ? who.traits.slice(5) : []
  const text = (v: unknown) => resolveText(v as LocalizedText | undefined, lang)
  const own = (keys: string[]) =>
    keys.flatMap((k): [string, string][] => {
      const shown = fields[k] === undefined ? '' : formatField(k, fields[k], lang)
      return shown ? [[label(k), shown]] : []
    })
  const facts = [...who.facts, ...(creature ? [] : own(['size', 'cost']))].filter(([, v]) => v)
  const rest = own(['gear', 'notes', 'cargo'])
  const abilities = splitAbilities(text(fields.specialAbilities))
  // Many entries print their abilities again under the text.
  const about = softBreaks(text(entry?.description))
    .split('\n')
    .filter((l) => l.trim() && !abilities.includes(l.trim()) && !l.startsWith(label('specialAbilities')))
  const name = x.alias || who.name
  const die = (p: { sides: number; mod: number }) => `d${p.sides}${p.mod ? signed(p.mod) : ''}`
  return (
    <article className="page free" style={{ '--fs': '9.5pt' } as CSSProperties}>
      <Head
        name={name}
        concept={entry && !creature ? categoryLabel(entry.category, lang) || who.kind : who.kind}
        phrase={x.alias ? who.name : undefined}
        image={entry?.image ?? build?.image}
        side={x.note && <span>{x.note}</span>}
      />
      <div className="body">
        <Side
          bennies={0}
          wounds={who.wounds}
          shields={who.shields}
          creature={creature}
        />
        <div>
          {attributes.length > 0 && (
            <dl className="numbers">
              {attributes.map((p) => (
                <div key={p.name}>
                  <dt>{p.name}</dt>
                  <dd>{die(p)}</dd>
                </div>
              ))}
              {facts.map(([k, v]) => (
                <div key={String(k)} className="dark">
                  <dt>{k}</dt>
                  <dd>{v}</dd>
                </div>
              ))}
            </dl>
          )}
          {attributes.length === 0 && facts.length > 0 && (
            <dl className="numbers many">
              {facts.map(([k, v]) => (
                <div key={String(k)} className="dark">
                  <dt>{k}</dt>
                  <dd>{v}</dd>
                </div>
              ))}
            </dl>
          )}
          {(entry?.imageFull ?? build?.image) && (
            <img className="art" src={entry?.imageFull ?? build?.image} alt="" />
          )}
          {about.length > 0 && (
            <div className="about">
              {about.map((l, i) => (
                <p key={i}>{l}</p>
              ))}
            </div>
          )}
          {skills.length > 0 && (
            <>
              <Title>{tc.skills}</Title>
              <p>{skills.map((p) => `${p.name} ${die(p)}`).join(', ')}</p>
            </>
          )}
          {abilities.length > 0 && (
            <>
              <Title>{label('specialAbilities')}</Title>
              {abilities.map((a, i) => {
                const m = a.match(/^([^:.]{2,60}):\s*([\s\S]+)$/)
                return m ? (
                  <Line key={i} name={m[1]}>
                    {m[2]}
                  </Line>
                ) : (
                  <p key={i}>{a}</p>
                )
              })}
            </>
          )}
          {build && build.parts.length > 0 && (
            <>
              <Title>{tc.gear}</Title>
              {build.parts.map((p) => (
                <Line
                  key={p.key}
                  name={`${text(named(p.key)?.name) || p.key}${p.qty > 1 ? ` (${p.qty})` : ''}`}
                >
                  {text(named(p.key)?.fields?.notes) || text(named(p.key)?.summary)}
                </Line>
              ))}
            </>
          )}
          {rest.map(([k, v]) => (
            <div key={k}>
              <Title>{k}</Title>
              <p>{v}</p>
            </div>
          ))}
          {build?.notes && (
            <>
              <Title>{tc.notes}</Title>
              <p>{build.notes}</p>
            </>
          )}
        </div>
      </div>
      <Foot of={name} books={books} />
    </article>
  )
}

const Title = ({ children }: { children: ReactNode }) => <h2>{children}</h2>

const Line = ({ name, children }: { name: string; children?: ReactNode }) => (
  <p className="line">
    <b>{name}</b> {children}
  </p>
)

const Circles = ({ n }: { n: number }) => (
  <span className="circles">
    {Array.from({ length: n }, (_, i) => (
      <i key={i} />
    ))}
  </span>
)

const Track = ({ label, marks }: { label: string; marks: string[] }) => (
  <div>
    <h3>{label}</h3>
    <p className="marks">
      {marks.map((x, i) => (
        <i key={i}>{x}</i>
      ))}
    </p>
  </div>
)

/** What is marked during the game; things have neither Fatigue nor conditions. */
function Side({
  bennies,
  wounds,
  shields = 0,
  creature,
}: {
  bennies: number
  wounds: number
  shields?: number
  creature?: boolean
}) {
  const { t } = useT()
  const tc = t.characters
  const { shaken, incapacitated, states } = t.combat
  const conditions = creature
    ? [shaken, ...Object.values(states), incapacitated]
    : [shaken, incapacitated]
  return (
    <aside className={bennies + wounds + shields > 7 ? 'tight' : ''}>
      {bennies > 0 && <Track label={tc.bennies} marks={Array(bennies).fill('')} />}
      {shields > 0 && (
        <Track label={(t.fields as Record<string, string>).shields} marks={Array(shields).fill('')} />
      )}
      {wounds > 0 && (
        <Track
          label={tc.wounds}
          // The penalty stops at three, however many Wounds one can take.
          marks={Array.from({ length: wounds }, (_, i) => `−${Math.min(3, i + 1)}`)}
        />
      )}
      {creature && <Track label={tc.fatigue} marks={['−1', '−2']} />}
      <ul>
        {conditions.map((x) => (
          <li key={x}>{x}</li>
        ))}
      </ul>
    </aside>
  )
}

function Head({
  name,
  concept,
  image,
  side,
  phrase,
}: {
  name: string
  concept?: string
  image?: string
  side: ReactNode
  phrase?: string
}) {
  return (
    <header>
      <div className="seal">
        {image ? <img src={image} alt="" /> : <span>{name.charAt(0)}</span>}
      </div>
      <div className="who">
        {concept && <p className="concept">{concept}</p>}
        <h1>{name}</h1>
        {phrase && <p className="phrase">{phrase}</p>}
      </div>
      <div className="side">{side}</div>
    </header>
  )
}

function useBookNames(c: Character): string {
  const manifest = useVisibleManifest()
  return manifest
    .filter((m) => !c.books || c.books.includes(m.id))
    .map((m) => m.title)
    .slice(0, 4)
    .join(' · ')
}

function Sheet({ c, find }: { c: Character; find: Find }) {
  const { t, uiLang } = useT()
  const tc = t.characters
  const tx = tc.paper
  const lang = useContentLang()
  const active = equipped(c)
  const d = derive(c)
  const page = useRef<HTMLElement>(null)
  const [size, setSize] = useState(0)
  const [free, setFree] = useState(false)
  const books = useBookNames(c)

  // Smaller text while it does not fit; past the last size, more paper.
  useLayoutEffect(() => {
    let gone = false
    void paperFonts().then(() => {
      const el = page.current
      if (!el || gone || free || el.scrollHeight <= el.clientHeight + 1) return
      if (size < SIZES.length - 1) setSize(size + 1)
      else setFree(true)
    })
    return () => {
      gone = true
    }
  }, [size, free, c, find])

  const about = (e: SourcedEntry | undefined, note?: string) => {
    if (note) return note
    if (!e) return ''
    const body = splitOutModifiers(softBreaks(resolveText(e.description, lang)))
      .body.replace(/^REQUISITOS?: [^.]*\. */, '')
      .trim()
    const summary = resolveText(e.summary, lang)
    const printed = resolveText(e.fields?.notes as LocalizedText | undefined, lang)
    return body && (body.length <= LONG || !summary) ? body : summary || printed
  }
  const traits = (rows: CharacterTrait[]) =>
    rows.map((x) => (
      <Line key={x.id} name={x.severity ? `${x.name} (${tc[x.severity]})` : x.name}>
        {[about(find(x.key), x.note), ...(x.options ?? []).map((o) => o.name)]
          .filter(Boolean)
          .join(' ')}
      </Line>
    ))
  const strength = stepLabel(active.attributes.strength)
  const item = (x: Enhanced & { key?: string; note: string }, facts: (string | false)[] = []) =>
    [
      ...facts,
      gradeLine(x, t, uiLang),
      (x.mods ?? []).map((m) => m.name).join(', '),
      x.note || resolveText(find(x.key)?.fields?.notes as LocalizedText | undefined, lang),
    ]
      .filter(Boolean)
      .map((s) => String(s).replace(/[.\s]+$/, ''))
      .map((s) => `${s}.`)
      .join(' ')

  const inborn = c.abilities.filter((x) => x.ancestral)
  const others = c.abilities.filter((x) => !x.ancestral)
  const load =
    c.trackLoad && `${tc.load}: ${d.load.toLocaleString(uiLang)}/${d.loadLimit} ${c.weightUnit}`

  return (
    <article
      ref={page}
      className={`page ${free ? 'free' : ''}`}
      style={{ '--fs': `${SIZES[size]}pt` } as CSSProperties}
    >
      <Head
        name={c.name || tc.unnamed}
        concept={c.concept}
        image={c.image}
        side={
          <>
            <span className="rank">{t.ranks[d.rank]}</span>
            {c.player && <strong>{c.player}</strong>}
            <span>{[c.ancestry.name, c.arcaneBackground].filter(Boolean).join(' · ')}</span>
            {active.mods.size !== 0 && (
              <span>
                {tc.size} {signed(active.mods.size)}
              </span>
            )}
            {c.eras?.length ? <span>{c.eras.join(', ')}</span> : null}
          </>
        }
      />
      <div className="body">
        <Side bennies={d.maxBennies} wounds={d.maxWounds} creature />
        <div>
      <dl className="numbers">
        {ATTRIBUTES.map((a) => (
          <div key={a}>
            <dt>{tc.attr[a]}</dt>
            <dd>{stepLabel(active.attributes[a])}</dd>
          </div>
        ))}
        <div className="dark first">
          <dt>{tc.pace}</dt>
          <dd>
            {d.pace}
            <small> +d{active.runningDie}</small>
          </dd>
        </div>
        <div className="dark">
          <dt>{tc.parry}</dt>
          <dd>{d.parry}</dd>
        </div>
        <div className="dark">
          <dt>{tc.toughness}</dt>
          <dd>
            {d.toughness}
            {d.armor > 0 && <small> ({d.armor})</small>}
          </dd>
        </div>
      </dl>
      <div className="columns">
        <div>
          <Title>{tc.skills}</Title>
          <ul className="skills">
            {active.skills
              .map((s) => ({ s, name: skillName(s, uiLang) }))
              .sort((a, b) => a.name.localeCompare(b.name))
              .map(({ s, name }) => (
                <li key={s.id}>
                  <span>
                    {name} <small>{[tc.attr[s.attribute].slice(0, 3), s.specialty].filter(Boolean).join(' · ')}</small>
                  </span>
                  <b>{stepLabel(s.step)}</b>
                </li>
              ))}
            <li>
              <span>{tc.unskilled}</span>
              <b>d4−2</b>
            </li>
          </ul>
          {c.hindrances.length > 0 && (
            <>
              <Title>{tc.hindrances}</Title>
              <div className="stacked">{traits(c.hindrances)}</div>
            </>
          )}
        </div>
        <div>
          <Title>{tx.attacks}</Title>
          <table>
            <thead>
              <tr>
                {[tx.weapon, tx.skill, tc.damage, tc.ap, tc.range, tc.rof, tc.shots].map((h) => (
                  <th key={h}>{h}</th>
                ))}
              </tr>
            </thead>
            <tbody>
              {[
                ...active.weapons,
                ...(active.weapons.some((w) => w.ancestral) ? [] : [undefined]),
              ].map((w) => {
                const { skill } = w ? attackSkill(active, w) : { skill: active.skills.find((s) => s.ref === 'fighting') }
                return (
                  <tr key={w?.id ?? 'fists'}>
                    <td>
                      <b>{w?.name ?? t.turn.unarmed}</b>
                      {w && <small>{item(w)}</small>}
                    </td>
                    <td>
                      {skill ? `${skillName(skill, uiLang)} ${stepLabel(skill.step)}` : 'd4−2'}
                    </td>
                    <td>{w ? w.damage.replace(/^(For|Str)\b/, strength) : strength}</td>
                    <td>{w?.ap || '–'}</td>
                    <td>{w && isRanged(w) ? w.range : tx.adjacent}</td>
                    <td>{w?.rof || '–'}</td>
                    <td>{w?.shots || '–'}</td>
                  </tr>
                )
              })}
            </tbody>
          </table>
          {c.edges.length > 0 && (
            <>
              <Title>{tc.edges}</Title>
              {traits(c.edges)}
            </>
          )}
          {others.length > 0 && (
            <>
              <Title>{tc.abilities}</Title>
              {traits(others)}
            </>
          )}
          {inborn.length > 0 && (
            <>
              <Title>
                {tc.ancestry}: {c.ancestry.name}
              </Title>
              {traits(inborn)}
            </>
          )}
          {(c.armor.length > 0 || c.gear.length > 0 || load) && (
            <>
              <Title>{tc.gear}</Title>
              {active.armor.map((a) => (
                <Line key={a.id} name={a.name}>
                  {item(a, [
                    a.armor > 0 && `${tx.armor} +${a.armor}`,
                    a.parry !== 0 && `${tc.parry} ${a.parry > 0 ? '+' : ''}${a.parry}`,
                    tc.slots[a.slot],
                  ])}
                </Line>
              ))}
              {c.gear.map((g) => (
                <Line key={g.id} name={g.qty !== 1 ? `${g.name} (${g.qty})` : g.name}>
                  {item(g)}
                </Line>
              ))}
              {load && <p className="load">{load}</p>}
            </>
          )}
          {/* Room to write: it changes every session. */}
          <div className="money">
            <h3>{c.currency.trim() || tc.gold}</h3>
            <span>{c.money}</span>
          </div>
        </div>
      </div>
        </div>
      </div>
      <Foot of={c.name || tc.unnamed} books={books} />
    </article>
  )
}

function Powers({ c, find }: { c: Character; find: Find }) {
  const { t, uiLang } = useT()
  const tc = t.characters
  const active = equipped(c)
  const d = derive(c)
  const skills = [
    ...new Set(
      c.powers.flatMap((p) => {
        const s = powerSkill(active, p)
        return s ? `${skillName(s, uiLang)} ${stepLabel(s.step)}` : []
      }),
    ),
  ]
  const books = useBookNames(c)
  return (
    <article className="page free powers">
      <Head
        name={c.name || tc.unnamed}
        concept={c.concept}
        image={c.image}
        phrase={c.arcaneBackground}
        side={
          <>
            <span className="rank">{t.ranks[d.rank]}</span>
            <strong>{tc.powers}</strong>
            {skills.map((s) => (
              <span key={s}>{s}</span>
            ))}
          </>
        }
      />
      {active.maxPP > 0 && (
        <p className="points">
          {tc.pp} <b>{active.maxPP}</b> <Circles n={Math.min(60, active.maxPP)} />
        </p>
      )}
      <div className="flow">
        {[...c.powers]
          .sort((a, b) => powerName(a).localeCompare(powerName(b)))
          .map((p) => (
            <PowerText key={p.id} p={p} find={find} />
          ))}
      </div>
      <Foot of={c.name || tc.unnamed} books={books} />
    </article>
  )
}

function PowerText({ p, find }: { p: CharacterPower; find: Find }) {
  const { t } = useT()
  const tc = t.characters
  const lang = useContentLang()
  const entry = find(p.key)
  const mods = usePowerMods(entry, keyOf(p))
  const labels = useLabels()
  const builds = useLibrary((s) => s.builds).filter((b) => b.powerKey === keyOf(p))
  const body = entry ? splitOutModifiers(softBreaks(resolveText(entry.description, lang))).body : ''
  const extra = entry ? modifiersText(entry, lang, find) : ''
  const name = powerName(p)
  return (
    <section className="power">
      <h3>
        {name}
        {name !== p.name && <small> {p.name}</small>}
      </h3>
      <p className="facts">
        {[
          p.pp && `${p.pp} ${tc.pp}`,
          p.range && `${tc.range}: ${p.range}`,
          p.duration && `${tc.duration}: ${p.duration}`,
          entry?.rank && t.ranks[entry.rank],
        ]
          .filter(Boolean)
          .join(' · ')}
      </p>
      {p.trapping && <p className="trapping">{p.trapping}</p>}
      {(body || resolveText(entry?.summary, lang)).split('\n').filter(Boolean).map((x, i) => (
        <p key={i}>{x}</p>
      ))}
      {p.note && <p>{p.note}</p>}
      {extra && (
        <div className="mods">
          <h4>{t.nav.modifiers}</h4>
          {extra.split('\n').filter(Boolean).map((x, i) => (
            <p key={i}>{x}</p>
          ))}
        </div>
      )}
      {builds.length > 0 && (
        <div className="mods">
          <h4>{t.play.presets}</h4>
          {builds.map((b) => {
            const what = labels(entry, mods, fromBuild(b)) || t.ext.versionBase
            return (
              <p key={b.id}>
                <b>
                  {b.name || what} ({costOf(p, entry, mods, fromBuild(b))} {tc.pp})
                </b>{' '}
                {b.name ? what : ''}
              </p>
            )
          })}
        </div>
      )}
    </section>
  )
}
