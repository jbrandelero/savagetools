import { create } from 'zustand'
import { persist } from 'zustand/middleware'
import type { Build, Part } from '@/lib/builds'
import { newId } from '@/lib/id'
import { browserStorage } from './browserStorage'

export interface SavedBuild extends Build {
  id: string
  name: string
  notes: string
  /** Picture as a base64 `data:` URI. */
  image?: string
}

interface BuildsState {
  builds: SavedBuild[]
  /** Set when the browser refused the last save (storage full). */
  saveFailed: boolean
  create: (name: string, build: Pick<Build, 'kind'> & Partial<Build>) => string
  update: (id: string, patch: Partial<Omit<SavedBuild, 'id'>>) => void
  remove: (id: string) => void
}

const str = (v: unknown) => (typeof v === 'string' ? v : '')

/** Stored JSON is not trusted to be complete; ships used to be all there was. */
function normalizeBuild(raw: Partial<SavedBuild> & { hull?: unknown }): SavedBuild {
  const image = str(raw?.image)
  const parts = Array.isArray(raw?.parts) ? raw.parts : []
  return {
    id: str(raw?.id) || newId(),
    kind: str(raw?.kind) || 'ship',
    name: str(raw?.name),
    notes: str(raw?.notes),
    ...(image.startsWith('data:image/') && { image }),
    base: str(raw?.base) || str(raw?.hull),
    parts: parts
      .filter((p): p is Part => typeof p?.key === 'string')
      .map((p) => ({
        key: p.key,
        qty: Math.max(1, Math.trunc(Number(p.qty)) || 1),
        ...(p.factory === true ? { factory: true } : {}),
      })),
  }
}

export const useBuilds = create<BuildsState>()(
  persist(
    (set, get) => ({
      builds: [],
      saveFailed: false,
      create: (name, build) => {
        const made = normalizeBuild({ name, ...build })
        set({ builds: [...get().builds, made] })
        return made.id
      },
      update: (id, patch) =>
        set({ builds: get().builds.map((b) => (b.id === id ? { ...b, ...patch } : b)) }),
      remove: (id) => set({ builds: get().builds.filter((b) => b.id !== id) }),
    }),
    {
      // The key the ships were saved under.
      name: 'swade-ships',
      version: 1,
      storage: browserStorage((failed) => {
        if (useBuilds.getState().saveFailed !== failed) useBuilds.setState({ saveFailed: failed })
      }),
      partialize: (s) => ({ builds: s.builds }),
      merge: (saved, current) => {
        const old = saved as { builds?: SavedBuild[]; ships?: SavedBuild[] } | undefined
        const list = old?.builds ?? old?.ships
        return { ...current, builds: Array.isArray(list) ? list.map(normalizeBuild) : [] }
      },
    },
  ),
)
