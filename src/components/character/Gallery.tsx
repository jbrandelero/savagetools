import { useState } from 'react'
import { Icon } from '@/components/Icon'
import { ImagePicker } from '@/components/ImagePicker'
import { Modal } from '@/components/Modal'
import { useT } from '@/hooks'
import { MAX_ARTS } from '@/types/character'
import { BTN } from './ui'

/** Longest side kept, in pixels: enough for half a printed page. */
const ART_DIM = 1000

/** The art of a character: small in a row, whole when touched. */
export function Gallery({
  arts,
  onChange,
}: {
  arts: string[]
  onChange: (fn: (arts: string[]) => string[]) => void
}) {
  const { t } = useT()
  const tc = t.characters
  const [open, setOpen] = useState<number>()
  const shown = open === undefined ? undefined : arts[open]
  const tile = 'h-16 w-16 rounded sm:h-24 sm:w-24'
  return (
    <div role="group" aria-label={tc.arts} className="flex shrink-0 flex-wrap gap-2">
      {arts.map((src, i) => (
        <button
          key={i}
          onClick={() => setOpen(i)}
          aria-label={`${tc.arts} ${i + 1}`}
          aria-haspopup="dialog"
          className="rounded hover:opacity-80"
        >
          <img src={src} alt="" className={`${tile} object-cover`} />
        </button>
      ))}
      {arts.length < MAX_ARTS && (
        <ImagePicker
          image={undefined}
          maxDim={ART_DIM}
          onChange={(image) => image && onChange((all) => [...all, image].slice(0, MAX_ARTS))}
        >
          <span
            className={`${tile} flex flex-col items-center justify-center gap-0.5 border border-dashed border-black/30 px-1 text-[11px] leading-tight opacity-75 dark:border-white/30`}
          >
            <Icon name="image" className="h-6 w-6" />
            <span className="max-sm:sr-only">{tc.addArt}</span>
            <span className="tabular-nums">
              {arts.length}/{MAX_ARTS}
            </span>
          </span>
        </ImagePicker>
      )}
      {shown && open !== undefined && (
        <Modal title={`${tc.arts} ${open + 1}`} onClose={() => setOpen(undefined)} wide>
          <img src={shown} alt="" className="mx-auto max-h-[70dvh] max-w-full rounded" />
          <button
            onClick={() => {
              onChange((all) => all.filter((_, i) => i !== open))
              setOpen(undefined)
            }}
            className={`${BTN} mt-3`}
          >
            {t.editor.imageRemove}
          </button>
        </Modal>
      )}
    </div>
  )
}
