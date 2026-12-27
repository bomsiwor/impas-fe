import { useCallback, useMemo, useState, type ReactNode } from 'react'
import { compareCircles, newCircle } from '../lib/circleOps'
import { loadCircles, removeCircle, saveCircle } from '../lib/storage'
import type { Circle } from '../lib/types'
import { CirclesContext, type CirclesContextValue } from './circlesContext'

const STORAGE_FAIL =
  'Gagal menyimpan ke penyimpanan lokal (mungkin penuh). Perubahan terakhir tidak tersimpan.'

export function CirclesProvider({ children }: { children: ReactNode }) {
  const [initial] = useState(() => loadCircles())
  const [circles, setCircles] = useState<Circle[]>(initial.circles)
  const [storageError, setStorageError] = useState<string | null>(null)

  const persist = useCallback((circle: Circle): boolean => {
    try {
      saveCircle(circle)
      setStorageError(null)
      return true
    } catch {
      setStorageError(STORAGE_FAIL)
      return false
    }
  }, [])

  const createCircle = useCallback(
    (name: string) => {
      if (!name.trim()) return 'Nama circle wajib diisi'
      const circle = newCircle(name)
      if (!persist(circle)) return STORAGE_FAIL
      setCircles((prev) => [...prev, circle].sort(compareCircles))
      return null
    },
    [persist],
  )

  const deleteCircle = useCallback((id: string) => {
    try {
      removeCircle(id)
      setCircles((prev) => prev.filter((c) => c.id !== id))
      return null
    } catch {
      setStorageError(STORAGE_FAIL)
      return STORAGE_FAIL
    }
  }, [])

  const update = useCallback(
    (id: string, fn: (c: Circle) => Circle) => {
      const current = circles.find((c) => c.id === id)
      if (!current) return 'Circle tidak ditemukan'
      let next: Circle
      try {
        next = fn(current)
      } catch (e) {
        return e instanceof Error ? e.message : 'Terjadi kesalahan'
      }
      if (!persist(next)) return STORAGE_FAIL
      setCircles((prev) => prev.map((c) => (c.id === id ? next : c)))
      return null
    },
    [circles, persist],
  )

  const value = useMemo<CirclesContextValue>(
    () => ({
      circles,
      errors: storageError ? [...initial.errors, storageError] : initial.errors,
      createCircle,
      deleteCircle,
      update,
    }),
    [circles, storageError, initial.errors, createCircle, deleteCircle, update],
  )

  return <CirclesContext.Provider value={value}>{children}</CirclesContext.Provider>
}
