import { Modal } from '@/components/Modal'
import { useContentLang, useT } from '@/hooks'
import { gradeName, gradePrice, gradesOf, gradeValue, slotsOf, type Grade } from '@/lib/grades'
import { resolveText } from '@/lib/localized'
import type { SourcedEntry } from '@/types/entry'

/** Asks which grade of an enhanced item is being added. */
export function GradeDialog({
  entry,
  grades = gradesOf(entry),
  onChoose,
  onClose,
}: {
  entry: SourcedEntry
  /** Only these, when the item it goes in limits them. */
  grades?: Grade[]
  onChoose: (grade: Grade) => void
  onClose: () => void
}) {
  const { t, uiLang } = useT()
  const lang = useContentLang()
  return (
    <Modal title={`${resolveText(entry.name, lang)}: ${t.ext.pickGrade}`} onClose={onClose}>
      <ul className="space-y-1.5">
        {grades.map((g) => {
          const slots = slotsOf(entry, g)
          return (
            <li key={g}>
              <button
                onClick={() => onChoose(g)}
                className="flex w-full flex-wrap items-center gap-x-3 rounded border border-black/15 px-3 py-2 text-left text-sm hover:bg-black/5 dark:border-white/15 dark:hover:bg-white/10"
              >
                <span className="mr-auto font-semibold">{resolveText(gradeName(g, entry), lang)}</span>
                <span className="text-xs opacity-70">
                  G {gradeValue(g, entry)}
                  {slots != null && ` · ${t.ext.slots}: ${slots}`}
                </span>
                <span className="w-20 text-right font-semibold tabular-nums">
                  {gradePrice(entry, g).toLocaleString(uiLang)}
                </span>
              </button>
            </li>
          )
        })}
      </ul>
    </Modal>
  )
}
