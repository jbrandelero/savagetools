import { useT } from '@/hooks'
import { raises, signed, type DamageRoll, type DieRoll, type TraitRoll } from '@/lib/dice'
import { BTN } from './ui'

/** One entry of the roll log. */
export interface Rolled {
  id: string
  who: string
  characterId: string
  label: string
  roll: TraitRoll | DamageRoll
  target: number
  /** Repeats the same roll, for a Benny. Absent when it cannot be rerolled. */
  again?: () => TraitRoll
  rerolled?: boolean
  /** Power activation: what to pay, until it is paid. */
  power?: { cost: number; paid: boolean }
  /** Soak roll: the hit waiting for its result. */
  soak?: { damage: number; ap: number; done: boolean }
  /** What went into the roll, such as a power's modifiers. */
  detail?: string
  /** AP shown next to a damage roll. */
  ap?: string
}

function Die({ die, wild, wildLabel }: { die: DieRoll; wild?: boolean; wildLabel?: string }) {
  return (
    <span
      title={wild ? wildLabel : undefined}
      className={`inline-flex items-baseline gap-1 rounded border px-1.5 py-0.5 text-sm tabular-nums ${
        wild ? 'border-brass bg-brass/15' : 'border-black/25 dark:border-white/25'
      }`}
    >
      <span className="text-xs opacity-60">d{die.sides}</span>
      <strong>{die.total}</strong>
      {die.faces.length > 1 && (
        <span className="text-xs opacity-70">({die.faces.join('+')})</span>
      )}
    </span>
  )
}

export function RollCard({
  r,
  latest,
  bennies,
  onReroll,
  onPay,
  onSoak,
}: {
  r: Rolled
  latest: boolean
  bennies: number
  onReroll: () => void
  onPay: () => void
  onSoak: () => void
}) {
  const { t } = useT()
  const tc = t.characters
  const roll = r.roll

  let verdict = ''
  if (roll.kind === 'trait') {
    if (roll.critical) verdict = tc.critical
    else {
      const level = raises(roll.total, r.target)
      const hits = roll.totals.filter((n) => n >= r.target).length
      verdict = level < 0 ? tc.failure : tc.success
      if (level > 0) verdict += ` + ${level} ${level === 1 ? tc.raise1 : tc.raiseN}`
      if (roll.dice.length > 1) verdict = `${hits} ${tc.hits} (${roll.totals.join(', ')})`
    }
  }
  const failed =
    roll.kind === 'trait' && (roll.critical || roll.total < r.target)

  return (
    <div
      className={`st-roll rounded border p-2 ${
        latest
          ? 'border-blood bg-blood/10'
          : 'border-black/10 opacity-70 dark:border-white/10'
      }`}
    >
      <div className="flex items-start gap-3">
        <div
          className={`min-w-[2.5rem] text-center font-display font-bold tabular-nums ${
            latest ? 'text-4xl' : 'text-2xl'
          }`}
        >
          {roll.total}
        </div>
        <div className="min-w-0 flex-1">
          <div className="truncate text-sm font-semibold">
            {r.label}
            {r.ap && <span className="font-normal opacity-70"> · {tc.ap} {r.ap}</span>}
          </div>
          {r.detail && <div className="text-xs opacity-75">{r.detail}</div>}
          {verdict && (
            <div className={`text-sm ${failed ? 'text-red-600 dark:text-red-400' : ''}`}>
              {verdict}
            </div>
          )}
          <div className="mt-1 flex flex-wrap items-center gap-1">
            {roll.dice.map((d, i) => (
              <Die key={i} die={d} />
            ))}
            {roll.kind === 'trait' && roll.wild && (
              <Die die={roll.wild} wild wildLabel={tc.wildDie} />
            )}
            {roll.kind === 'damage' && roll.flat !== 0 && (
              <span className="text-sm tabular-nums">{signed(roll.flat)}</span>
            )}
          </div>
          {roll.kind === 'trait' && roll.parts.length > 0 && (
            <div className="mt-1 text-xs opacity-75">
              {roll.parts.map((p) => `${p.label} ${signed(p.value)}`).join(' · ')}
            </div>
          )}
          {r.rerolled && <div className="text-xs opacity-75">{tc.keptBest}</div>}
        </div>
      </div>
      {latest && roll.kind === 'trait' && (
        <div className="mt-2 flex flex-wrap gap-2 empty:hidden">
          {/* A Critical Failure must be accepted. */}
          {r.again && !roll.critical && !r.power?.paid && !r.soak?.done && (
            <button onClick={onReroll} disabled={bennies < 1} className={BTN}>
              {tc.reroll}
            </button>
          )}
          {r.power && !r.power.paid && (
            <button onClick={onPay} className={BTN}>
              {/* A failed activation still costs one point. */}
              {tc.payPP}: {failed ? 1 : r.power.cost}
              {roll.critical && ` · ${tc.backlash}`}
            </button>
          )}
          {r.soak && !r.soak.done && (
            <button onClick={onSoak} className={BTN}>
              {tc.apply} · {tc.soaked} {roll.critical ? 0 : raises(roll.total, 4) + 1}
            </button>
          )}
        </div>
      )}
    </div>
  )
}
