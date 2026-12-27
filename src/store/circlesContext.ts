import { createContext } from 'react'
import type { CircleSummary } from '../lib/api/types'
import type { SavedCircle } from '../lib/devices'

export type CirclesContextValue = {
  /** Circle yang pernah dibuka di perangkat ini (hanya token). */
  saved: SavedCircle[]
  summaries: Record<string, CircleSummary | undefined>
  loading: boolean
  loadError: boolean
  /** Semua aksi mengembalikan pesan error, atau null jika berhasil. */
  createCircle: (name: string) => Promise<string | null>
  joinCircle: (linkOrToken: string) => Promise<string | null>
  /** Ingat circle yang dibuka lewat link, setelah server memastikan tokennya valid. */
  rememberCircle: (token: string) => void
  renameCircle: (token: string, name: string) => Promise<string | null>
  /** Lepas dari daftar perangkat ini saja; data di server tidak berubah. */
  forget: (token: string) => void
  /** Soft delete di server (hanya perangkat dengan token admin). */
  deleteForEveryone: (token: string) => Promise<string | null>
  refreshSummaries: () => Promise<void>
}

export const CirclesContext = createContext<CirclesContextValue | null>(null)
