import { formatRupiah } from '../lib/money'
import type { Transfer } from '../lib/types'

export function SettlementTable({
  transfers,
  nameOf,
  onPay,
}: {
  transfers: Transfer[]
  nameOf: (id: string) => string
  onPay: (t: Transfer) => void
}) {
  if (transfers.length === 0) {
    return <p className="text-sm text-slate-500">Semua sudah impas.</p>
  }
  return (
    <table className="w-full border-collapse text-left text-sm">
      <thead>
        <tr className="bg-slate-100 text-slate-700">
          <th className="border border-slate-300 px-3 py-2">Pembayar (Peminjam)</th>
          <th className="border border-slate-300 px-3 py-2">Penerima (Pemberi pinjaman)</th>
          <th className="border border-slate-300 px-3 py-2 text-right">Nominal</th>
          <th className="border border-slate-300 px-3 py-2" />
        </tr>
      </thead>
      <tbody>
        {transfers.map((t) => (
          <tr key={`${t.from}-${t.to}`}>
            <td className="border border-slate-300 px-3 py-2">{nameOf(t.from)}</td>
            <td className="border border-slate-300 px-3 py-2">{nameOf(t.to)}</td>
            <td className="border border-slate-300 px-3 py-2 text-right tabular-nums">
              {formatRupiah(t.amount)}
            </td>
            <td className="border border-slate-300 px-3 py-2 text-right">
              <button
                onClick={() => onPay(t)}
                className="rounded-md bg-indigo-600 px-3 py-1 text-xs font-medium text-white hover:bg-indigo-700"
              >
                Bayar
              </button>
            </td>
          </tr>
        ))}
      </tbody>
    </table>
  )
}
