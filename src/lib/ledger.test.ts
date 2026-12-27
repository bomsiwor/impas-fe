import { describe, expect, it } from 'vitest'
import { computeBalances, paymentDraft, settle, type Balances } from './ledger'
import type { DebtEntry, Entry, SplitEntry } from './types'

let seq = 0
const debt = (from: string, to: string, amount: number): DebtEntry => ({
  id: `d${seq++}`, type: 'debt', from, to, amount, note: 'x', date: '2026-01-01',
})
const split = (payer: string, total: number, participants: string[]): SplitEntry => ({
  id: `s${seq++}`, type: 'split', payer, total, participants, note: 'x', date: '2026-01-01',
})
const sum = (b: Balances) => Object.values(b).reduce((a, v) => a + v, 0)

describe('computeBalances', () => {
  it('hutang langsung: berhutang negatif, dipiutangi positif', () => {
    const b = computeBalances(['a', 'b'], [debt('a', 'b', 50000)])
    expect(b).toEqual({ a: -50000, b: 50000 })
  })

  it('patungan sebagian peserta, pembayar ikut', () => {
    const b = computeBalances(['a', 'b', 'c', 'd'], [split('b', 90000, ['a', 'b', 'c'])])
    expect(b).toEqual({ a: -30000, b: 60000, c: -30000, d: 0 })
  })

  it('sisa pembagian dibebankan ke pembayar dan total tetap 0', () => {
    const b = computeBalances(['a', 'b', 'c'], [split('b', 100000, ['a', 'b', 'c'])])
    expect(b).toEqual({ a: -33333, b: 66666, c: -33333 })
    expect(sum(b)).toBe(0)
  })

  it('pembayar di luar peserta tetap seimbang', () => {
    const b = computeBalances(['a', 'b', 'c'], [split('b', 100001, ['a', 'c'])])
    expect(b).toEqual({ a: -50000, b: 100000, c: -50000 })
    expect(sum(b)).toBe(0)
  })
})

describe('settle', () => {
  it('siklus A→B→C→A dengan nominal sama menjadi impas', () => {
    const entries: Entry[] = [debt('a', 'b', 100), debt('b', 'c', 100), debt('c', 'a', 100)]
    expect(settle(computeBalances(['a', 'b', 'c'], entries))).toEqual([])
  })

  it('kasus bintang: semua membayar ke satu kreditur, urut nominal lalu nama', () => {
    const owed: Record<string, number> = {
      Salman: 71800, Yasri: 71800, Fajari: 59800, Syafiq: 42000, Itzan: 42000, Dylan: 29800, Yuan: 11800,
    }
    const names: Record<string, string> = { Boma: 'Boma' }
    const entries: Entry[] = []
    for (const [n, amt] of Object.entries(owed)) {
      names[n] = n
      entries.push(debt(n, 'Boma', amt))
    }
    const transfers = settle(computeBalances(Object.keys(names), entries), names)
    expect(transfers.map((t) => t.from)).toEqual([
      'Salman', 'Yasri', 'Fajari', 'Itzan', 'Syafiq', 'Dylan', 'Yuan',
    ])
    expect(transfers.every((t) => t.to === 'Boma')).toBe(true)
    expect(transfers.map((t) => t.amount)).toEqual([71800, 71800, 59800, 42000, 42000, 29800, 11800])
  })

  it('6 hutang kusut menjadi 3 transfer', () => {
    const entries: Entry[] = [
      debt('Ani', 'Budi', 50000), debt('Budi', 'Citra', 50000), debt('Citra', 'Ani', 30000),
      debt('Dedi', 'Eka', 100000), debt('Eka', 'Budi', 20000), debt('Citra', 'Dedi', 40000),
    ]
    const names = { Ani: 'Ani', Budi: 'Budi', Citra: 'Citra', Dedi: 'Dedi', Eka: 'Eka' }
    const b = computeBalances(Object.keys(names), entries)
    expect(b).toEqual({ Ani: -20000, Budi: 20000, Citra: -20000, Dedi: -60000, Eka: 80000 })
    expect(settle(b, names)).toEqual([
      { from: 'Dedi', to: 'Eka', amount: 60000 },
      { from: 'Ani', to: 'Eka', amount: 20000 },
      { from: 'Citra', to: 'Budi', amount: 20000 },
    ])
  })

  it('selalu melunasi semua saldo dengan paling banyak n−1 transfer', () => {
    let s = 42
    const rand = () => {
      s = (s * 1664525 + 1013904223) % 4294967296
      return s / 4294967296
    }
    for (let run = 0; run < 200; run++) {
      const n = 2 + Math.floor(rand() * 7)
      const ids = Array.from({ length: n }, (_, i) => `m${i}`)
      const balances: Balances = {}
      let total = 0
      for (const id of ids.slice(0, -1)) {
        const v = Math.round((rand() - 0.5) * 200000)
        balances[id] = v
        total += v
      }
      balances[ids[n - 1]] = -total

      const transfers = settle(balances)
      expect(transfers.length).toBeLessThanOrEqual(n - 1)
      const after = { ...balances }
      for (const t of transfers) {
        after[t.from] += t.amount
        after[t.to] -= t.amount
      }
      for (const id of ids) expect(after[id] === 0).toBe(true)
    }
  })
})

describe('paymentDraft', () => {
  it('membayar sesuai baris rencana mengurangi saldo yang benar', () => {
    const entries: Entry[] = [debt('a', 'b', 50000), debt('c', 'b', 20000)]
    const ids = ['a', 'b', 'c']
    const [first] = settle(computeBalances(ids, entries))
    expect(first).toEqual({ from: 'a', to: 'b', amount: 50000 })

    const draft = paymentDraft(first, first.amount, '', '2026-01-02')
    expect(draft.note).toBe('Pelunasan')
    expect(draft.isPayment).toBe(true)
    const after = computeBalances(ids, [...entries, { ...draft, id: 'p1' }])
    expect(after).toEqual({ a: 0, b: 20000, c: -20000 })
  })

  it('cicilan sebagian dan keterangan tambahan', () => {
    const draft = paymentDraft({ from: 'a', to: 'b', amount: 50000 }, 20000, 'transfer BCA', '2026-01-02')
    expect(draft.note).toBe('Pelunasan: transfer BCA')
    const after = computeBalances(['a', 'b'], [debt('a', 'b', 50000), { ...draft, id: 'p' }])
    expect(after).toEqual({ a: -30000, b: 30000 })
  })
})
