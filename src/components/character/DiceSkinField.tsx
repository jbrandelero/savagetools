import { useEffect, useRef, useState } from 'react'
import { useT } from '@/hooks'
import {
  DICE_FINISHES,
  DICE_PRESETS,
  sameSkin,
  type DicePreset,
  type DiceSkin,
} from '@/lib/diceSkin'
import { SELECT } from './ui'

const COLORS = ['body', 'ink', 'wildBody', 'wildInk'] as const

/** Ready-made looks for the 3D dice, and each color of them. */
export function DiceSkinField({
  value,
  onChange,
}: {
  value: DiceSkin
  onChange: (skin: DiceSkin) => void
}) {
  const { t } = useT()
  const tc = t.characters
  return (
    <fieldset className="space-y-2">
      <legend className="mb-1 font-display text-sm font-bold">{tc.diceSkin}</legend>
      <Preview skin={value} />
      <div className="flex flex-wrap gap-1.5">
        {(Object.keys(DICE_PRESETS) as DicePreset[]).map((id) => {
          const p = DICE_PRESETS[id]
          const on = sameSkin(p, value)
          return (
            <button
              key={id}
              type="button"
              aria-pressed={on}
              onClick={() => onChange(p)}
              className={`flex items-center gap-1.5 rounded border px-2 py-1 text-sm ${
                on
                  ? 'border-blood bg-blood/10 font-semibold'
                  : 'border-black/20 hover:bg-black/5 dark:border-white/20 dark:hover:bg-white/10'
              }`}
            >
              <span aria-hidden className="flex">
                {[p.body, p.wildBody].map((color) => (
                  <span
                    key={color}
                    className="h-3.5 w-3.5 border border-black/30 first:rounded-l last:rounded-r dark:border-white/30"
                    style={{ background: color }}
                  />
                ))}
              </span>
              {tc.dicePresets[id]}
            </button>
          )
        })}
      </div>
      <div className="grid grid-cols-2 gap-x-3 gap-y-1.5">
        {COLORS.map((k) => (
          <label key={k} className="flex cursor-pointer items-center gap-2 text-sm">
            <input
              type="color"
              value={value[k]}
              onChange={(e) => onChange({ ...value, [k]: e.target.value })}
              className="h-7 w-9 shrink-0 cursor-pointer bg-transparent"
            />
            {tc.diceColors[k]}
          </label>
        ))}
      </div>
      <label className="flex items-center gap-2 text-sm">
        {tc.diceFinish}
        <select
          value={value.finish}
          onChange={(e) => onChange({ ...value, finish: e.target.value as DiceSkin['finish'] })}
          className={`${SELECT} !w-auto`}
        >
          {DICE_FINISHES.map((f) => (
            <option key={f} value={f}>
              {tc.diceFinishes[f]}
            </option>
          ))}
        </select>
      </label>
    </fieldset>
  )
}

function Preview({ skin }: { skin: DiceSkin }) {
  const host = useRef<HTMLDivElement>(null)
  const [show, setShow] = useState<(s: DiceSkin) => void>()
  const [failed, setFailed] = useState(false)
  useEffect(() => {
    let gone = false
    let dispose = () => {}
    import('@/lib/dice3d')
      .then((m) => {
        if (gone || !host.current) return
        const still = window.matchMedia('(prefers-reduced-motion: reduce)').matches
        const p = m.createPreview(host.current, still)
        dispose = p.dispose
        setShow(() => p.show)
      })
      .catch(() => setFailed(true))
    return () => {
      gone = true
      dispose()
    }
  }, [])
  useEffect(() => show?.(skin), [show, skin])
  if (failed) return null
  return (
    <div
      ref={host}
      aria-hidden
      className="h-28 overflow-hidden rounded border border-black/10 bg-black/5 dark:border-white/10 dark:bg-black/30"
    />
  )
}
