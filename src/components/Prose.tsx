import { LinkedText } from './LinkedText'
import { softBreaks } from '@/lib/powerBuild'

/** A book description as readable, auto-linked paragraphs. */
export function Prose({
  text,
  selfKey,
  sourceId,
}: {
  text: string
  selfKey?: string
  sourceId?: string
}) {
  return (
    <section className="space-y-2 leading-relaxed">
      {splitProse(text).map((para, i) => {
        const m = para.match(/^([A-ZÀ-Ú][^:]{1,34}):\s+([\s\S]*)$/)
        return (
          <p key={i}>
            {m && <strong className="font-semibold">{m[1]}: </strong>}
            <LinkedText text={m ? m[2] : para} selfKey={selfKey} sourceId={sourceId} />
          </p>
        )
      })}
    </section>
  )
}

/**
 * Break a run-on description into readable paragraphs: at explicit line breaks,
 * before inline "Label:" sub-rules, and by grouping sentences in long walls.
 */
function splitProse(text: string): string[] {
  const t = softBreaks(text).trim()
  if (!t) return []
  const out: string[] = []
  for (const raw of t.split(/\n+/)) {
    // Break before a capitalized "Label:" that starts after a sentence end.
    const segments = raw.split(
      /(?<=[.!?"”)])\s+(?=[A-ZÀ-Ú][^.:!?]{1,34}:\s)/u,
    )
    for (const seg of segments) {
      const s = seg.trim()
      if (!s) continue
      const hasLabel = /^[A-ZÀ-Ú][^:]{1,34}:\s/.test(s)
      if (hasLabel || s.length <= 300) {
        out.push(s)
        continue
      }
      // Long unlabeled wall: group into paragraphs of two sentences.
      const sentences = s.split(/(?<=[.!?])\s+(?=[A-ZÀ-Ú"“])/u)
      for (let i = 0; i < sentences.length; i += 2) {
        out.push(sentences.slice(i, i + 2).join(' ').trim())
      }
    }
  }
  return out.filter(Boolean)
}
