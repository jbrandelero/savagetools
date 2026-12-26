import { create } from 'zustand'
import { persist } from 'zustand/middleware'
import { isHull, partKind, type ShipBuild, type ShipPart } from '@/lib/ships'
import { newId } from '@/lib/id'

export interface Ship extends ShipBuild {
  id: string
  name: string
  notes: string
}

interface ShipsState {
  ships: Ship[]
  create: (name: string, build?: ShipBuild) => string
  update: (id: string, patch: Partial<Omit<Ship, 'id'>>) => void
  remove: (id: string) => void
}

/** Stored JSON is not trusted to be complete. */
function normalizeShip(raw: Partial<Ship> | undefined): Ship {
  const parts = Array.isArray(raw?.parts) ? raw.parts : []
  return {
    id: typeof raw?.id === 'string' ? raw.id : newId(),
    name: typeof raw?.name === 'string' ? raw.name : '',
    notes: typeof raw?.notes === 'string' ? raw.notes : '',
    hull: typeof raw?.hull === 'string' && isHull(raw.hull) ? raw.hull : '',
    parts: parts
      .filter((p): p is ShipPart => typeof p?.key === 'string' && !!partKind(p.key))
      .map((p) => ({ key: p.key, qty: Math.max(1, Math.trunc(Number(p.qty)) || 1) })),
  }
}

export const useShips = create<ShipsState>()(
  persist(
    (set, get) => ({
      ships: [],
      create: (name, build) => {
        const ship = normalizeShip({ name, ...build })
        set({ ships: [...get().ships, ship] })
        return ship.id
      },
      update: (id, patch) =>
        set({ ships: get().ships.map((s) => (s.id === id ? { ...s, ...patch } : s)) }),
      remove: (id) => set({ ships: get().ships.filter((s) => s.id !== id) }),
    }),
    {
      name: 'swade-ships',
      version: 1,
      partialize: (s) => ({ ships: s.ships }),
      merge: (saved, current) => {
        const ships = (saved as Partial<ShipsState> | undefined)?.ships
        return { ...current, ships: Array.isArray(ships) ? ships.map(normalizeShip) : [] }
      },
    },
  ),
)
