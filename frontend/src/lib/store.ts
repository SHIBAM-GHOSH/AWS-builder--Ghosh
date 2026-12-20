import { create } from 'zustand'
import { validId } from './config'
export interface Bookmark {
  id: string
  title: string
  cook?: string
  date: number
}
const key = 'andaaz.bookmarks.v1'
function load(): Bookmark[] {
  try {
    const data: unknown = JSON.parse(localStorage.getItem(key) || '[]')
    if (Array.isArray(data))
      return data.filter(
        (item) =>
          item &&
          typeof item.id === 'string' &&
          validId(item.id) &&
          typeof item.title === 'string' &&
          (!item.cook || typeof item.cook === 'string') &&
          Number.isFinite(item.date),
      )
  } catch {
    /* Storage is optional. */
  }
  return []
}
interface Store {
  saved: Bookmark[]
  storageError: boolean
  toggle: (entry: Bookmark) => void
  preview?: { id: string; file: File; title: string }
  setPreview: (value: Store['preview']) => void
}
export const useStore = create<Store>((set) => ({
  saved: load(),
  storageError: false,
  toggle: (entry) =>
    set((state) => {
      const saved = state.saved.some((s) => s.id === entry.id)
        ? state.saved.filter((s) => s.id !== entry.id)
        : [entry, ...state.saved]
      try {
        localStorage.setItem(key, JSON.stringify(saved))
        return { saved, storageError: false }
      } catch {
        return { saved, storageError: true }
      }
    }),
  setPreview: (preview) => set({ preview }),
}))
