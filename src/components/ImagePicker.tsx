import { useRef, type ReactNode } from 'react'
import { useT } from '@/hooks'
import { fileToEntryImage } from '@/lib/image'
import { useToast } from '@/store/useToast'

/** A picture that opens the file picker, and the way to take it off. */
export function ImagePicker({
  image,
  maxDim,
  className = '',
  onChange,
  children,
}: {
  image: string | undefined
  /** Longest side kept, in pixels. */
  maxDim: number
  className?: string
  onChange: (image: string | undefined) => void
  /** What shows the picture, or its place while there is none. */
  children: ReactNode
}) {
  const { t } = useT()
  const showToast = useToast((s) => s.show)
  const ref = useRef<HTMLInputElement>(null)
  return (
    <div className={`space-y-1 text-center ${className}`}>
      <button
        onClick={() => ref.current?.click()}
        aria-label={t.editor.imagePick}
        title={t.editor.imagePick}
        className="block w-full rounded hover:opacity-80"
      >
        {children}
      </button>
      {image && (
        <button onClick={() => onChange(undefined)} className="text-xs hover:underline">
          {t.editor.imageRemove}
        </button>
      )}
      <input
        ref={ref}
        type="file"
        accept="image/*"
        className="hidden"
        onChange={(e) => {
          const input = e.target
          const file = input.files?.[0]
          input.value = ''
          if (!file) return
          void fileToEntryImage(file, maxDim).then((r) => {
            if (r.ok) onChange(r.dataUrl)
            else showToast(r.error === 'tooBig' ? t.editor.imageTooBig : t.editor.imageInvalid)
          })
        }}
      />
    </div>
  )
}
