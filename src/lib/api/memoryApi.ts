import { addEntry, addMember, newId, removeEntry, removeMember, renameCircle, renameMember, updateEntry } from '../circleOps'
import type { Circle, EntryDraft } from '../types'
import { ApiError, type CircleApi, type CircleSummary, type CreatedCircle } from './types'

/** Harus sama dengan konstanta di supabase/migrations/0002_rate_limits.sql. */
export type Limits = {
  maxMembers: number
  maxEntries: number
  /** Penulisan per menit per circle (jendela tetap, seperti di SQL). */
  writesPerMinute: number
  /** Pembuatan circle per jam per klien (di server: per IP). */
  createsPerHour: number
}

export const DEFAULT_LIMITS: Limits = { maxMembers: 50, maxEntries: 5000, writesPerMinute: 120, createsPerHour: 30 }

export const RATE_LIMITED_MESSAGE = 'Terlalu banyak permintaan, coba lagi sebentar'

type Stored = {
  circle: Circle
  accessToken: string
  adminToken: string
  deleted: boolean
  /** Soft delete: anggota/catatan yang dihapus disimpan di sini, tidak dibuang. */
  trash: { members: Circle['members']; entries: Circle['entries'] }
  writes: { window: number; count: number }
}

const clone = <T>(v: T): T => structuredClone(v)
const token = () => `${newId()}${newId()}`.replaceAll('-', '')
const windowOf = (now: number, ms: number) => Math.floor(now / ms)

/** Implementasi in-memory dengan perilaku yang sama dengan fungsi RPC di Supabase. */
export function createMemoryApi(
  overrides: Partial<Limits> = {},
  now: () => number = Date.now,
): CircleApi & { failNext(error?: ApiError): void } {
  const limits = { ...DEFAULT_LIMITS, ...overrides }
  const records: Stored[] = []
  let pendingFailure: ApiError | null = null
  let creates = { window: -1, count: 0 }

  const guard = () => {
    if (pendingFailure) {
      const e = pendingFailure
      pendingFailure = null
      throw e
    }
  }

  const byAccess = (t: string): Stored => {
    const r = records.find((x) => x.accessToken === t && !x.deleted)
    if (!r) throw new ApiError('not_found', 'Circle tidak ditemukan')
    return r
  }

  // Seperti fungsi SQL: cek token, cek batas tulis, jalankan operasi. Operasi yang gagal validasi
  // tidak dihitung (di SQL, transaksinya di-rollback). Error validasi menjadi ApiError('invalid').
  const mutate = async (t: string, fn: (c: Circle) => Circle): Promise<Circle> => {
    guard()
    const r = byAccess(t)
    const win = windowOf(now(), 60_000)
    if (r.writes.window !== win) r.writes = { window: win, count: 0 }
    if (r.writes.count >= limits.writesPerMinute) throw new ApiError('rate_limited', RATE_LIMITED_MESSAGE)

    let next: Circle
    try {
      next = fn(r.circle)
    } catch (e) {
      throw new ApiError('invalid', e instanceof Error ? e.message : 'Data tidak valid')
    }
    r.writes.count++
    // Catat yang terhapus (soft delete) sebelum state diganti.
    r.trash.members.push(...r.circle.members.filter((m) => !next.members.some((n) => n.id === m.id)))
    r.trash.entries.push(...r.circle.entries.filter((e) => !next.entries.some((n) => n.id === e.id)))
    r.circle = next
    return clone(r.circle)
  }

  const quota = (count: number, max: number, what: string) => {
    if (count >= max) throw new Error(`Circle sudah mencapai batas ${max} ${what}`)
  }

  return {
    failNext(error = new ApiError('network', 'Tidak ada koneksi')) {
      pendingFailure = error
    },

    async createCircle(name: string): Promise<CreatedCircle> {
      guard()
      const trimmed = name.trim()
      if (!trimmed) throw new ApiError('invalid', 'Nama circle wajib diisi')
      const win = windowOf(now(), 3_600_000)
      if (creates.window !== win) creates = { window: win, count: 0 }
      if (creates.count >= limits.createsPerHour) throw new ApiError('rate_limited', RATE_LIMITED_MESSAGE)
      creates.count++
      const rec: Stored = {
        circle: { id: newId(), name: trimmed, members: [], entries: [] },
        accessToken: token(),
        adminToken: token(),
        deleted: false,
        trash: { members: [], entries: [] },
        writes: { window: -1, count: 0 },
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

    renameCircle: (t, name) => mutate(t, (c) => renameCircle(c, name)),
    addMember: (t, name) =>
      mutate(t, (c) => {
        quota(c.members.length, limits.maxMembers, 'anggota')
        return addMember(c, name)
      }),
    renameMember: (t, id, name) => mutate(t, (c) => renameMember(c, id, name)),
    removeMember: (t, id) => mutate(t, (c) => removeMember(c, id)),
    addEntry: (t, draft: EntryDraft) =>
      mutate(t, (c) => {
        quota(c.entries.length, limits.maxEntries, 'catatan')
        return addEntry(c, draft)
      }),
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
