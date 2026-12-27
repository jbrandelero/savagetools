import { useT } from '@/hooks'
import { Icon } from '@/components/Icon'
import { raises, signed, type DamageRoll, type DieRoll, type TraitRoll } from '@/lib/dice'
import type { CharacterPower } from '@/types/character'
import { BTN } from './ui'

/** One entry of the roll log. */
export interface Rolled {
  id: string
  who: string
  characterId: string
  label: string
  roll: TraitRoll | DamageRoll
  /** Absent when only the Game Master knows it, such as the Parry of a foe. */
  target?: number
  /** Repeats the same roll, for a Benny. Absent when it cannot be rerolled. */
  again?: () => TraitRoll | DamageRoll
  rerolled?: boolean
  /** Power activation: what to pay, until it is paid. */
  power?: {
    row: CharacterPower
    cost: number
    paid: boolean
    /** Cast with fewer points than it costs: any failure is critical. */
    short?: boolean
    /** Setting Rule: powers have no points. */
    noPoints?: boolean
  }
  /** A Critical Failure rerolled by Dumb Luck. */
  lucky?: boolean
  /** What went into the roll, such as a power's modifiers. */
  detail?: string
  /** AP shown next to a damage roll. */
  ap?: string
}

/** Nobody has less than this, so under it a blow misses for sure. */
const LOWEST_PARRY = 2

/** How a roll ended; a shorted power that fails brings its backlash. */
export function outcome(r: Rolled): { failed: boolean; backlash: boolean } {
  if (r.roll.kind !== 'trait') return { failed: false, backlash: false }
  const failed = r.roll.critical || r.roll.total < (r.target ?? LOWEST_PARRY)
  return { failed, backlash: r.roll.critical || (failed && !!r.power?.short) }
}

function Die({ die, wild, wildLabel }: { die: DieRoll; wild?: boolean; wildLabel?: string }) {
  return (
    <span
      title={wild ? wildLabel : undefined}
      className={`inline-flex items-baseline gap-1 rounded border px-1.5 py-0.5 text-sm tabular-nums ${
        wild ? 'border-brass bg-brass/15' : 'border-black/25 dark:border-white/25'
      }`}
    >
      <span className="text-xs opacity-75">d{die.sides}</span>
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
  onDismiss,
  dumbLuck,
}: {
  r: Rolled
  latest: boolean
  bennies: number
  onReroll: () => void
  onPay: () => void
  /** As a toast: short, and gone at a tap. */
  onDismiss?: () => void
  /** Setting Rule: a Critical Failure may be rerolled, once. */
  dumbLuck?: boolean
}) {
  const { t } = useT()
  const tc = t.characters
  const roll = r.roll

  let verdict = ''
  if (roll.kind === 'trait') {
    if (roll.critical) verdict = tc.critical
    else if (r.target === undefined)
      verdict = roll.total < LOWEST_PARRY ? tc.failure : tc.reaches(roll.totals)
    else {
      const { target } = r
      const level = raises(roll.total, target)
      const hits = roll.totals.filter((n) => n >= target).length
      verdict = level < 0 ? tc.failure : tc.success
      if (level > 0) verdict += ` + ${level} ${level === 1 ? tc.raise1 : tc.raiseN}`
      if (roll.dice.length > 1) verdict = `${hits} ${tc.hits} (${roll.totals.join(', ')})`
    }
  }
  const { failed, backlash } = outcome(r)

  const verdictLine = (
    <div className={`text-sm ${failed ? 'text-red-700 dark:text-red-400' : ''}`}>{verdict}</div>
  )

  return (
    <div
      className={`st-roll rounded border ${
        onDismiss
          ? 'st-roll-toast border-blood bg-parchment px-2 py-1.5 shadow-lg dark:bg-raised'
          : latest
            ? 'border-blood bg-blood/10 p-2'
            : 'border-black/10 p-2 opacity-70 dark:border-white/10'
      }`}
    >
      <div
        onClick={onDismiss}
        className={`flex gap-3 ${onDismiss ? 'cursor-pointer items-center' : 'items-start'}`}
      >
        <div
          className={`min-w-[2.5rem] text-center font-display font-bold tabular-nums ${
            onDismiss ? 'text-3xl leading-none' : latest ? 'text-4xl' : 'text-2xl'
          }`}
        >
          {roll.total}
        </div>
        <div className="min-w-0 flex-1">
          <div className="truncate text-sm font-semibold">
            {r.label}
            {r.ap && <span className="font-normal opacity-70"> · {tc.ap} {r.ap}</span>}
          </div>
          {r.detail && !onDismiss && <div className="text-xs opacity-75">{r.detail}</div>}
          {verdict && !onDismiss && verdictLine}
          <div className={`flex flex-wrap items-center gap-1 ${onDismiss ? '' : 'mt-1'}`}>
            {verdict && onDismiss && verdictLine}
            {roll.dice.map((d, i) => (
              <Die key={i} die={d} />
            ))}
            {roll.kind === 'trait' && roll.wild && (
              <Die die={roll.wild} wild wildLabel={tc.wildDie} />
            )}
            {roll.kind === 'trait' && roll.bonus && (
              <span title={t.turn.extraDie} className="flex items-center gap-1">
                +<Die die={roll.bonus} />
              </span>
            )}
            {roll.kind === 'damage' && roll.flat !== 0 && (
              <span className="text-sm tabular-nums">{signed(roll.flat)}</span>
            )}
          </div>
          {roll.kind === 'trait' && roll.parts.length > 0 && !onDismiss && (
            <div className="mt-1 text-xs opacity-75">
              {roll.parts.map((p) => `${p.label} ${signed(p.value)}`).join(' · ')}
            </div>
          )}
          {r.rerolled && <div className="text-xs opacity-75">{tc.keptBest}</div>}
        </div>
        {onDismiss && (
          <button aria-label={t.play.dismiss} className="-my-1 w-9 shrink-0 self-start opacity-70">
            <Icon name="close" />
          </button>
        )}
      </div>
      {latest && (
        <div className={`flex flex-wrap gap-2 empty:hidden ${onDismiss ? 'mt-1' : 'mt-2'}`}>
          {/* A Critical Failure must be accepted. */}
          {r.again &&
            !r.power?.paid &&
            (roll.kind !== 'trait' || !roll.critical || (dumbLuck && !r.lucky)) && (
            <button onClick={onReroll} disabled={bennies < 1} className={BTN}>
              {tc.reroll}
            </button>
          )}
          {r.power && !r.power.paid && (
            <button onClick={onPay} className={BTN}>
              {/* A failed activation still costs one point. */}
              {r.power.noPoints ? t.turn.apply : `${tc.payPP}: ${failed ? 1 : r.power.cost}`}
              {failed && r.power.noPoints && ` · ${t.turn.shakenToo}`}
              {backlash && ` · ${tc.backlash}`}
              {backlash && !r.power.noPoints && ` · ${t.turn.backlashEnds}`}
            </button>
          )}
        </div>
      )}
    </div>
  )
}
