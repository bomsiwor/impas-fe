import { createContext } from 'react'
import type { Circle, EntryDraft } from '../lib/types'
import type { Viewer } from '../lib/viewer'

export type SessionStatus = 'loading' | 'ready' | 'error' | 'notFound'

/** Semua aksi mengembalikan pesan error, atau null jika berhasil. */
export type CircleActions = {
  renameCircle: (name: string) => Promise<string | null>
  addMember: (name: string) => Promise<string | null>
  renameMember: (id: string, name: string) => Promise<string | null>
  removeMember: (id: string) => Promise<string | null>
  addEntry: (draft: EntryDraft) => Promise<string | null>
  updateEntry: (id: string, draft: EntryDraft) => Promise<string | null>
  removeEntry: (id: string) => Promise<string | null>
}

export type CircleSession = {
  token: string
  status: SessionStatus
  circle: Circle | null
  /** Refresh terakhir gagal, tapi data lama masih ditampilkan. */
  stale: boolean
  refreshing: boolean
  lastUpdated: Date | null
  refresh: () => Promise<void>
  viewers: Viewer[]
  me: Viewer
  actions: CircleActions
}

export const CircleSessionContext = createContext<CircleSession | null>(null)
