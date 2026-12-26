import { useState } from 'react'

/** The first picture that loads; nothing when none does (offline, site gone). */
export function EntryImage({
  sources,
  alt,
  large,
}: {
  sources: (string | undefined)[]
  alt: string
  large?: boolean
}) {
  const all = sources.filter((s): s is string => !!s)
  const [failed, setFailed] = useState(0)
  const src = all[failed]
  if (!src) return null
  return (
    <img
      src={src}
      alt={alt}
      onError={() => setFailed((n) => n + 1)}
      className={`${large ? 'max-h-[70vh]' : 'max-h-56'} w-auto max-w-full rounded border border-black/10 object-contain dark:border-white/10`}
    />
  )
}
