import { splitEqually } from './money'
import type { DebtDraft, Entry, Transfer } from './types'

export type Balances = Record<string, number>

/** Saldo bersih per anggota: + dipiutangi, − berhutang. Total selalu 0. */
export function computeBalances(memberIds: string[], entries: Entry[]): Balances {
  const balances: Balances = {}
  for (const id of memberIds) balances[id] = 0
  const add = (id: string, delta: number) => {
    balances[id] = (balances[id] ?? 0) + delta
  }

  for (const e of entries) {
    if (e.type === 'debt') {
      add(e.from, -e.amount)
      add(e.to, e.amount)
    } else {
      const shares = splitEqually(e.total, e.participants, e.payer)
      let credit = 0
      for (const [id, share] of Object.entries(shares)) {
        add(id, -share)
        credit += share
      }
      add(e.payer, credit)
    }
  }
  return balances
}

/**
 * Two pointers: debitur terbesar (i) dilunasi ke kreditur terbesar (j).
 * Urutan deterministik: nominal menurun, seri menurut nama lalu id.
 * Menghasilkan paling banyak n−1 transfer.
 */
export function settle(balances: Balances, names: Record<string, string> = {}): Transfer[] {
  const label = (id: string) => names[id] ?? id
  type Side = { id: string; amount: number }
  const order = (a: Side, b: Side) =>
    b.amount - a.amount || label(a.id).localeCompare(label(b.id)) || a.id.localeCompare(b.id)

  const entries = Object.entries(balances)
  const debtors: Side[] = entries
    .filter(([, v]) => v < 0)
    .map(([id, v]) => ({ id, amount: -v }))
    .sort(order)
  const creditors: Side[] = entries
    .filter(([, v]) => v > 0)
    .map(([id, v]) => ({ id, amount: v }))
    .sort(order)

  const transfers: Transfer[] = []
  let i = 0
  let j = 0
  while (i < debtors.length && j < creditors.length) {
    const d = debtors[i]
    const c = creditors[j]
    const pay = Math.min(d.amount, c.amount)
    transfers.push({ from: d.id, to: c.id, amount: pay })
    d.amount -= pay
    c.amount -= pay
    if (d.amount === 0) i++
    if (c.amount === 0) j++
  }
  return transfers
}

/**
 * Pelunasan = catatan hutang berarah sebaliknya: penerima menjadi `from`
 * (berhutang) dan pembayar menjadi `to`, sehingga saldo pembayar naik.
 */
export function paymentDraft(
  transfer: Transfer,
  amount: number,
  note: string,
  date: string,
): DebtDraft {
  const trimmed = note.trim()
  return {
    type: 'debt',
    from: transfer.to,
    to: transfer.from,
    amount,
    isPayment: true,
    note: trimmed ? `Pelunasan: ${trimmed}` : 'Pelunasan',
    date,
  }
}
