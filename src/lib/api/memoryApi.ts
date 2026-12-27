import { addEntry, addMember, newId, removeEntry, removeMember, renameMember, updateEntry } from '../circleOps'
import type { Circle, EntryDraft } from '../types'
import { ApiError, type CircleApi, type CircleSummary, type CreatedCircle } from './types'

type Record = {
  circle: Circle
  accessToken: string
  adminToken: string
  deleted: boolean
  /** Soft delete: anggota/catatan yang dihapus disimpan di sini, tidak dibuang. */
  trash: { members: Circle['members']; entries: Circle['entries'] }
}

const clone = <T>(v: T): T => structuredClone(v)
const token = () => `${newId()}${newId()}`.replaceAll('-', '')

/** Implementasi in-memory dengan perilaku yang sama dengan fungsi RPC di Supabase. */
export function createMemoryApi(): CircleApi & { failNext(error?: ApiError): void } {
  const records: Record[] = []
  let pendingFailure: ApiError | null = null

  const guard = () => {
    if (pendingFailure) {
      const e = pendingFailure
      pendingFailure = null
      throw e
    }
  }

  const byAccess = (t: string): Record => {
    const r = records.find((x) => x.accessToken === t && !x.deleted)
    if (!r) throw new ApiError('not_found', 'Circle tidak ditemukan')
    return r
  }

  // Menjalankan operasi murni; error validasi menjadi ApiError('invalid').
  const mutate = async (t: string, fn: (c: Circle, r: Record) => Circle): Promise<Circle> => {
    guard()
    const r = byAccess(t)
    try {
      const next = fn(r.circle, r)
      // Catat yang terhapus (soft delete) sebelum state diganti.
      r.trash.members.push(...r.circle.members.filter((m) => !next.members.some((n) => n.id === m.id)))
      r.trash.entries.push(...r.circle.entries.filter((e) => !next.entries.some((n) => n.id === e.id)))
      r.circle = next
    } catch (e) {
      throw new ApiError('invalid', e instanceof Error ? e.message : 'Data tidak valid')
    }
    return clone(r.circle)
  }

  return {
    failNext(error = new ApiError('network', 'Tidak ada koneksi')) {
      pendingFailure = error
    },

    async createCircle(name: string): Promise<CreatedCircle> {
      guard()
      const trimmed = name.trim()
      if (!trimmed) throw new ApiError('invalid', 'Nama circle wajib diisi')
      const rec: Record = {
        circle: { id: newId(), name: trimmed, members: [], entries: [] },
        accessToken: token(),
        adminToken: token(),
        deleted: false,
        trash: { members: [], entries: [] },
      }
      records.push(rec)
      return { id: rec.circle.id, accessToken: rec.accessToken, adminToken: rec.adminToken }
    },

    async getCircle(t) {
      guard()
      return clone(byAccess(t).circle)
    },

    async listCircles(tokens): Promise<CircleSummary[]> {
      guard()
      const out: CircleSummary[] = []
      for (const t of tokens) {
        const r = records.find((x) => x.accessToken === t && !x.deleted)
        if (r) out.push({ token: t, id: r.circle.id, name: r.circle.name, memberCount: r.circle.members.length })
      }
      return out
    },

    addMember: (t, name) => mutate(t, (c) => addMember(c, name)),
    renameMember: (t, id, name) => mutate(t, (c) => renameMember(c, id, name)),
    removeMember: (t, id) => mutate(t, (c) => removeMember(c, id)),
    addEntry: (t, draft: EntryDraft) => mutate(t, (c) => addEntry(c, draft)),
    updateEntry: (t, id, draft: EntryDraft) => mutate(t, (c) => updateEntry(c, id, draft)),
    removeEntry: (t, id) => mutate(t, (c) => removeEntry(c, id)),

    async deleteCircle(adminToken) {
      guard()
      const r = records.find((x) => x.adminToken === adminToken && !x.deleted)
      if (!r) throw new ApiError('not_found', 'Circle tidak ditemukan')
      r.deleted = true
    },
  }
}
