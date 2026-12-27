import type { Balances } from '../lib/ledger'
import { formatRupiah } from '../lib/money'
import type { Member } from '../lib/types'

export function BalanceBars({ balances, members }: { balances: Balances; members: Member[] }) {
  const rows = members
    .map((m) => ({ name: m.name, value: balances[m.id] ?? 0 }))
    .sort((a, b) => a.value - b.value || a.name.localeCompare(b.name))
  const max = Math.max(1, ...rows.map((r) => Math.abs(r.value)))

  if (rows.length === 0) return <p className="text-sm text-slate-500">Belum ada anggota.</p>

  return (
    <ul className="space-y-2" aria-label="Neraca saldo">
      {rows.map((r) => {
        const width = `${(Math.abs(r.value) / max) * 50}%`
        return (
          <li key={r.name} className="grid grid-cols-[5rem_1fr_7rem] items-center gap-3 text-sm">
            <span className="truncate font-medium text-slate-800">{r.name}</span>
            <div className="relative h-6">
              <div className="absolute inset-y-0 left-1/2 w-px bg-slate-300" />
              {r.value < 0 && (
                <div className="absolute inset-y-1 rounded-l bg-red-500" style={{ right: '50%', width }} />
              )}
              {r.value > 0 && (
                <div className="absolute inset-y-1 rounded-r bg-emerald-500" style={{ left: '50%', width }} />
              )}
            </div>
            <span
              className={`text-right tabular-nums ${
                r.value < 0 ? 'text-red-600 dark:text-red-400' : r.value > 0 ? 'text-emerald-600 dark:text-emerald-400' : 'text-slate-500'
              }`}
            >
              {r.value > 0 ? '+' : r.value < 0 ? '−' : ''}
              {formatRupiah(Math.abs(r.value))}
            </span>
          </li>
        )
      })}
    </ul>
  )
}
