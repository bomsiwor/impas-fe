import type { Circle, EntryDraft } from './types'

const isPositiveInt = (n: number) => Number.isInteger(n) && n > 0

export function validateDraft(circle: Circle, d: EntryDraft): string | null {
  const ids = new Set(circle.members.map((m) => m.id))
  if (!d.note.trim()) return 'Keterangan wajib diisi'
  if (!d.date) return 'Tanggal wajib diisi'

  if (d.type === 'debt') {
    if (!isPositiveInt(d.amount)) return 'Jumlah harus bilangan bulat lebih dari 0'
    if (!ids.has(d.from) || !ids.has(d.to)) return 'Pilih anggota yang berhutang dan yang dipiutangi'
    if (d.from === d.to) return 'Yang berhutang dan yang dipiutangi harus berbeda'
    return null
  }

  if (!isPositiveInt(d.total)) return 'Total harus bilangan bulat lebih dari 0'
  if (!ids.has(d.payer)) return 'Pilih siapa yang membayar'
  if (d.participants.length < 1) return 'Pilih minimal 1 peserta'
  if (new Set(d.participants).size !== d.participants.length) return 'Peserta tidak boleh duplikat'
  if (!d.participants.every((p) => ids.has(p))) return 'Ada peserta yang bukan anggota circle'
  return null
}
