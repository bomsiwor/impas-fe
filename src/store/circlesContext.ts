import { createContext } from 'react'
import type { Circle } from '../lib/types'

export type CirclesContextValue = {
  circles: Circle[]
  errors: string[]
  /** Mengembalikan pesan error, atau null jika berhasil. */
  createCircle: (name: string) => string | null
  /** Mengembalikan pesan error, atau null jika berhasil. */
  deleteCircle: (id: string) => string | null
  /** Terapkan operasi murni ke satu circle lalu simpan. Mengembalikan pesan error atau null. */
  update: (id: string, fn: (c: Circle) => Circle) => string | null
}

export const CirclesContext = createContext<CirclesContextValue | null>(null)
