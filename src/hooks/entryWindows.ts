import { createContext, useContext } from 'react'

/** What a window shows when no book has the entry it was opened for. */
export interface WindowText {
  title: string
  text: string
}

/** Opens one entry (by canonical key) in a floating, non-blocking window. */
export type OpenEntry = (key: string, fallback?: WindowText) => void

/**
 * Set by `EntryWindowProvider`. When present, auto-linked references open a
 * window; when null (the default) they navigate to the entry page as usual.
 */
export const EntryWindowContext = createContext<OpenEntry | null>(null)

export function useEntryWindow(): OpenEntry | null {
  return useContext(EntryWindowContext)
}
