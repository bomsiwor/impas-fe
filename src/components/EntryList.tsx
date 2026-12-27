import { formatRupiah } from '../lib/money'
import { sortEntries } from '../lib/entryQuery'
import type { Entry } from '../lib/types'
import { RowMenu, type RowMenuItem } from './RowMenu'

type Props = {
  entries: Entry[]
  nameOf: (id: string) => string
  onEdit: (e: Entry) => void
  onRemove: (e: Entry) => void
  /** Tampilkan paling banyak N catatan terbaru. */
  limit?: number
  /** Urutan sudah ditentukan pemanggil (mis. hasil sort/filter); jangan diurutkan ulang. */
  ordered?: boolean
  emptyText?: string
}

function describe(e: Entry, nameOf: (id: string) => string): string {
  if (e.type === 'debt' && e.isPayment)
    return `${nameOf(e.to)} melunasi ${formatRupiah(e.amount)} ke ${nameOf(e.from)}`
  if (e.type === 'debt') return `${nameOf(e.from)} berhutang ${formatRupiah(e.amount)} ke ${nameOf(e.to)}`
  const who = e.participants.map(nameOf).join(', ')
  return `${nameOf(e.payer)} membayar ${formatRupiah(e.total)}, dibagi rata ke ${e.participants.length} orang (${who})`
}

export function EntryList({ entries, nameOf, onEdit, onRemove, limit, ordered, emptyText = 'Belum ada catatan.' }: Props) {
  if (entries.length === 0) return <p className="text-sm text-slate-500">{emptyText}</p>
  // Terbaru di atas, kecuali urutan sudah ditentukan pemanggil.
  const sorted = (ordered ? entries : sortEntries(entries)).slice(0, limit)

  // Pelunasan tidak bisa diedit (arahnya terbalik dari form); hanya bisa dihapus.
  const menuItems = (e: Entry): RowMenuItem[] => [
    ...(e.type === 'debt' && e.isPayment ? [] : [{ label: 'Edit', onSelect: () => onEdit(e) }]),
    { label: 'Hapus', danger: true, onSelect: () => onRemove(e) },
  ]

  return (
    <ul className="divide-y divide-slate-200 overflow-hidden rounded-xl border border-slate-200 bg-surface">
      {sorted.map((e) => (
        <li key={e.id} className="flex items-start justify-between gap-3 py-2 pl-3 pr-2 text-sm">
          <div>
            <p className="text-slate-900">{describe(e, nameOf)}</p>
            <p className="text-slate-500">
              {e.note} · {e.date}
            </p>
          </div>
          <RowMenu label={`catatan ${e.note}`} items={menuItems(e)} />
        </li>
      ))}
    </ul>
  )
}
