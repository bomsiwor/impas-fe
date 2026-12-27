import { formatRupiah } from '../lib/money'
import type { Entry } from '../lib/types'

type Props = {
  entries: Entry[]
  nameOf: (id: string) => string
  onEdit: (e: Entry) => void
  onRemove: (e: Entry) => void
}

function describe(e: Entry, nameOf: (id: string) => string): string {
  if (e.type === 'debt' && e.isPayment)
    return `${nameOf(e.to)} melunasi ${formatRupiah(e.amount)} ke ${nameOf(e.from)}`
  if (e.type === 'debt') return `${nameOf(e.from)} berhutang ${formatRupiah(e.amount)} ke ${nameOf(e.to)}`
  const who = e.participants.map(nameOf).join(', ')
  return `${nameOf(e.payer)} membayar ${formatRupiah(e.total)}, dibagi rata ke ${e.participants.length} orang (${who})`
}

export function EntryList({ entries, nameOf, onEdit, onRemove }: Props) {
  if (entries.length === 0) return <p className="text-sm text-slate-500">Belum ada catatan.</p>
  // Terbaru di atas: tanggal menurun, lalu urutan input terbalik.
  const sorted = entries
    .map((e, i) => ({ e, i }))
    .sort((a, b) => b.e.date.localeCompare(a.e.date) || b.i - a.i)
    .map((x) => x.e)

  return (
    <ul className="divide-y divide-slate-200 rounded-lg border border-slate-200">
      {sorted.map((e) => (
        <li key={e.id} className="flex items-start justify-between gap-3 p-3 text-sm">
          <div>
            <p className="text-slate-900">{describe(e, nameOf)}</p>
            <p className="text-slate-500">
              {e.note} · {e.date}
            </p>
          </div>
          <div className="flex shrink-0 gap-2">
            {!(e.type === 'debt' && e.isPayment) && (
              <button onClick={() => onEdit(e)} className="text-indigo-600 dark:text-indigo-400 hover:underline">Edit</button>
            )}
            <button onClick={() => onRemove(e)} className="text-red-600 dark:text-red-400 hover:underline">Hapus</button>
          </div>
        </li>
      ))}
    </ul>
  )
}
