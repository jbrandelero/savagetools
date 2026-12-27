import { createContext } from 'react'

/**
 * Book ids that everything below reads the compendium from, instead of the
 * globally active ones. Character sheets set it to the character's own books,
 * so pickers, links and entry windows all agree on the same set.
 */
export const BookScopeContext = createContext<string[] | undefined>(undefined)
