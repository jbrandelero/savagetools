import { useRef } from 'react'
import { useLibrary } from '@/store/useLibrary'
import { useToast } from '@/store/useToast'
import { useT } from '@/hooks'
import { useSafeMode, useSkinBase } from '@/hooks/useSkin'
import { parseSkinFile, SKIN_IDS, SKIN_VARS, skinHeader, type SkinId } from '@/lib/skins'
import { downloadText } from '@/lib/download'
import { slugify } from '@/lib/slug'
import { BTN, BTN_PRIMARY, Field, INPUT } from '@/components/character/ui'

/** Skin gallery plus the custom CSS of the active one. */
export function Skins() {
  const { t } = useT()
  const ts = t.skins
  const theme = useLibrary((s) => s.theme)
  const skin = useLibrary((s) => s.skin)
  const customSkins = useLibrary((s) => s.customSkins)
  const css = useLibrary((s) => s.skinCss[s.skin] ?? '')
  const setSkin = useLibrary((s) => s.setSkin)
  const setSkinCss = useLibrary((s) => s.setSkinCss)
  const createSkin = useLibrary((s) => s.createSkin)
  const renameSkin = useLibrary((s) => s.renameSkin)
  const removeSkin = useLibrary((s) => s.removeSkin)
  const showToast = useToast((s) => s.show)
  const base = useSkinBase()
  const safe = useSafeMode()
  const fileRef = useRef<HTMLInputElement>(null)

  const custom = customSkins.find((s) => s.id === skin)
  const activeName = custom?.name ?? ts.names[base]

  const insertVars = () => {
    const computed = getComputedStyle(document.documentElement)
    const lines = SKIN_VARS.map(
      (v) => `  ${v}: ${computed.getPropertyValue(v).trim().replace(/\s+/g, ' ')};`,
    )
    // Values are those of the mode on screen, so scope them to that mode.
    const scope = theme === 'dark' ? ':root.dark' : ':root:not(.dark)'
    setSkinCss(skin, `${css}${css.trim() ? '\n\n' : ''}${scope} {\n${lines.join('\n')}\n}\n`)
  }

  const importFile = async (file: File | undefined) => {
    if (!file) return
    try {
      const parsed = parseSkinFile(await file.text())
      createSkin(
        parsed.name || file.name.replace(/\.css$/i, '') || ts.newName,
        parsed.base ?? 'classic',
        parsed.css,
      )
      showToast(ts.imported)
    } catch {
      showToast(ts.importFailed)
    }
  }

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-center gap-2">
        <h1 className="mr-auto font-display text-xl font-bold">{ts.title}</h1>
        <button onClick={() => fileRef.current?.click()} className={BTN}>
          {ts.import}
        </button>
        <input
          ref={fileRef}
          type="file"
          accept=".css,text/css"
          className="hidden"
          onChange={(e) => {
            const input = e.target
            void importFile(input.files?.[0]).finally(() => (input.value = ''))
          }}
        />
        <button
          onClick={() => createSkin(ts.newName, base, css)}
          title={ts.createHint}
          className={BTN_PRIMARY}
        >
          {ts.create}
        </button>
      </div>
      <p className="max-w-3xl text-sm opacity-80">{ts.intro}</p>
      {safe && (
        <p role="status" className="rounded border border-brass bg-brass/10 p-3 text-sm">
          {ts.safe}
        </p>
      )}

      <ul className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
        {SKIN_IDS.map((id) => (
          <SkinCard
            key={id}
            base={id}
            name={ts.names[id]}
            blurb={ts.blurbs[id]}
            active={skin === id}
            onPick={() => setSkin(id)}
          />
        ))}
        {customSkins.map((s) => (
          <SkinCard
            key={s.id}
            base={s.base}
            name={s.name || ts.custom}
            blurb={`${ts.basedOn} ${ts.names[s.base]}`}
            active={skin === s.id}
            onPick={() => setSkin(s.id)}
          />
        ))}
      </ul>

      <section className="st-panel rounded border border-black/10 p-3 dark:border-white/10">
        <div className="mb-2 flex flex-wrap items-end gap-2">
          <div className="mr-auto min-w-0">
            <h2 className="font-display text-base font-bold">
              {ts.cssTitle}: {activeName}
            </h2>
            <p className="text-xs opacity-70">{ts.cssHint}</p>
          </div>
          <button onClick={insertVars} className={BTN}>
            {ts.insertVars}
          </button>
          <button
            onClick={() =>
              downloadText(
                `${slugify(activeName) || 'skin'}.css`,
                `${skinHeader(activeName, base)}\n${css}`,
                'text/css',
              )
            }
            className={BTN}
          >
            {ts.export}
          </button>
          <button
            onClick={() => {
              if (confirm(ts.clearConfirm)) setSkinCss(skin, '')
            }}
            disabled={!css}
            className={BTN}
          >
            {ts.clear}
          </button>
        </div>
        {custom && (
          <div className="mb-2 flex flex-wrap items-end gap-2">
            <Field label={ts.name} className="w-64">
              <input
                value={custom.name}
                onChange={(e) => renameSkin(custom.id, e.target.value)}
                className={INPUT}
              />
            </Field>
            <button
              onClick={() => {
                if (confirm(ts.removeConfirm)) removeSkin(custom.id)
              }}
              className={`${BTN} hover:border-red-500 hover:text-red-500`}
            >
              {ts.remove}
            </button>
          </div>
        )}
        <textarea
          value={css}
          onChange={(e) => setSkinCss(skin, e.target.value)}
          aria-label={ts.cssTitle}
          spellCheck={false}
          autoCapitalize="off"
          placeholder={':root {\n  --st-accent: rebeccapurple;\n}\n.st-panel {\n  border-radius: 12px;\n}'}
          className={`${INPUT} h-72 resize-y !font-mono leading-relaxed`}
        />
        <p className="mt-2 text-xs opacity-80">
          {ts.safeHint} <code className="font-mono">#/skins?safe</code>
        </p>
        <details className="mt-3 text-sm">
          <summary className="cursor-pointer">{ts.classesTitle}</summary>
          <dl className="mt-2 grid gap-x-6 gap-y-1 sm:grid-cols-2">
            {Object.entries(ts.classes).map(([cls, what]) => (
              <div key={cls} className="flex gap-2">
                <dt className="shrink-0 font-mono text-xs leading-5">.{cls}</dt>
                <dd className="opacity-70">{what}</dd>
              </div>
            ))}
          </dl>
        </details>
      </section>
    </div>
  )
}

function SkinCard({
  base,
  name,
  blurb,
  active,
  onPick,
}: {
  base: SkinId
  name: string
  blurb: string
  active: boolean
  onPick: () => void
}) {
  return (
    <li>
      <button
        onClick={onPick}
        aria-pressed={active}
        className={`block w-full overflow-hidden rounded border-2 text-left ${
          active ? 'border-blood' : 'border-black/15 hover:border-blood/60 dark:border-white/15'
        }`}
      >
        {/* `data-skin` gives the sample its own variables, whatever is active. */}
        <span
          data-skin={base}
          aria-hidden
          className="block"
          style={{ fontFamily: 'var(--st-font-body)' }}
        >
          <span className="block bg-bar px-3 py-1.5 font-display text-sm font-bold text-brass">
            Savage
          </span>
          <span className="block bg-parchment text-ink dark:bg-night dark:text-parchment">
            <span
              className="flex items-center gap-2 px-3 py-4"
              style={{ background: 'var(--st-background)' }}
            >
              <span className="font-display text-2xl font-bold text-blood">d8</span>
              <span className="text-sm">+ d6</span>
              <span className="ml-auto rounded bg-blood px-2 py-0.5 text-xs text-on-accent">
                12
              </span>
              <span className="h-4 w-4 rounded-full bg-brass" />
            </span>
          </span>
        </span>
        <span className="block px-3 py-2">
          <span className="block truncate font-display text-sm font-bold">
            {name} {active && '✓'}
          </span>
          <span className="block text-xs opacity-70">{blurb}</span>
        </span>
      </button>
    </li>
  )
}
