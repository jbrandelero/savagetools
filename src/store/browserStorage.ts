import { createJSONStorage } from 'zustand/middleware'

/** Storage of this browser that tells, instead of breaking, when it is full. */
export const browserStorage = (tell: (failed: boolean) => void) =>
  createJSONStorage(() => ({
    getItem: (k) => localStorage.getItem(k),
    removeItem: (k) => localStorage.removeItem(k),
    setItem: (k, v) => {
      let failed = false
      try {
        localStorage.setItem(k, v)
      } catch {
        failed = true
      }
      // Deferred: this runs inside the store's own `set`.
      queueMicrotask(() => tell(failed))
    },
  }))
