import type { Entry, LocalizedText } from './entry'
import type { SkinId } from '@/lib/skins'
import type { BookRules } from './rules'

/** A name, or a name with its place among the others beside it. */
export type CategoryDef = LocalizedText | { name: LocalizedText; order?: number }

/** A look a book brings: a bundled skin with other values and, if need be, CSS. */
export interface BookSkin {
  id: string
  name: LocalizedText
  description?: LocalizedText
  /** Bundled skin it starts from. */
  base?: SkinId
  /** Values of the `--st-…` variables in each version. */
  light?: Record<string, string>
  dark?: Record<string, string>
  css?: string
}

/** Entry in the manifest — describes a book without loading its entries. */
export interface BookMeta {
  id: string
  title: string
  abbrev: string
  /** File under public/data/books/, e.g. "swade-core.json". */
  file: string
  /** Content languages present in this book, e.g. ["pt-BR", "en"]. */
  languages: string[]
  version?: string
  publisher?: string
  /** True for the base rulebook; UI may pin it. */
  core?: boolean
  /** Grouping label, e.g. "core" | "compendium" | "example" | "homebrew". */
  category?: string
  /** Ids of the books this one builds on. */
  requires?: string[]
  /** Cover image as a data: URI (base64). Lives in the book file. */
  cover?: string
}

export interface Manifest {
  books: BookMeta[]
}

/** A book file loaded from disk. */
export interface Book {
  id: string
  title: string
  abbrev: string
  languages: string[]
  version?: string
  publisher?: string
  category?: string
  requires?: string[]
  cover?: string
  /** Names of the steps of its tree, by slug, and their order if not by name. */
  categories?: Record<string, CategoryDef>
  /** First steps of the tree for every entry with no `path` of its own. */
  branch?: string[]
  /** Looks for the whole app that come with the book. */
  skins?: BookSkin[]
  /** How the things in this book are put together, graded and fitted. */
  rules?: BookRules
  entries: Entry[]
}
