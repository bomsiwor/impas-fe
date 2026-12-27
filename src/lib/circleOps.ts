import type { Circle, Entry, EntryDraft } from './types'
import { validateDraft } from './validate'

export const newId = (): string => crypto.randomUUID()

export function newCircle(name: string): Circle {
  return { id: newId(), name: name.trim(), members: [], entries: [] }
}

export function renameCircle(c: Circle, name: string): Circle {
  const trimmed = name.trim()
  if (!trimmed) throw new Error('Nama circle wajib diisi')
  if (trimmed.length > 80) throw new Error('Nama circle terlalu panjang')
  return { ...c, name: trimmed }
}

function checkName(c: Circle, name: string, selfId?: string): string {
  const trimmed = name.trim()
  if (!trimmed) throw new Error('Nama anggota wajib diisi')
  const dup = c.members.some(
    (m) => m.id !== selfId && m.name.toLowerCase() === trimmed.toLowerCase(),
  )
  if (dup) throw new Error('Nama anggota sudah ada')
  return trimmed
}

export function addMember(c: Circle, name: string): Circle {
  const trimmed = checkName(c, name)
  return { ...c, members: [...c.members, { id: newId(), name: trimmed }] }
}

export function renameMember(c: Circle, id: string, name: string): Circle {
  const trimmed = checkName(c, name, id)
  return { ...c, members: c.members.map((m) => (m.id === id ? { ...m, name: trimmed } : m)) }
}

export function isMemberUsed(c: Circle, id: string): boolean {
  return c.entries.some((e) =>
    e.type === 'debt' ? e.from === id || e.to === id : e.payer === id || e.participants.includes(id),
  )
}

export function removeMember(c: Circle, id: string): Circle {
  if (isMemberUsed(c, id)) throw new Error('Anggota sudah punya catatan, tidak bisa dihapus')
  return { ...c, members: c.members.filter((m) => m.id !== id) }
}

function normalize(draft: EntryDraft, id: string): Entry {
  return { ...draft, note: draft.note.trim(), id }
}

export function addEntry(c: Circle, draft: EntryDraft): Circle {
  const err = validateDraft(c, draft)
  if (err) throw new Error(err)
  return { ...c, entries: [...c.entries, normalize(draft, newId())] }
}

export function updateEntry(c: Circle, id: string, draft: EntryDraft): Circle {
  if (!c.entries.some((e) => e.id === id)) throw new Error('Catatan tidak ditemukan')
  const err = validateDraft(c, draft)
  if (err) throw new Error(err)
  return { ...c, entries: c.entries.map((e) => (e.id === id ? normalize(draft, id) : e)) }
}

export function removeEntry(c: Circle, id: string): Circle {
  return { ...c, entries: c.entries.filter((e) => e.id !== id) }
}
