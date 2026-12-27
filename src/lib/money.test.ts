import { describe, expect, it } from 'vitest'
import { todayISO } from './date'
import { formatRupiah, splitEqually } from './money'

describe('formatRupiah', () => {
  it('memformat tanpa desimal dengan pemisah ribuan titik', () => {
    expect(formatRupiah(71800).replace(/\s/g, ' ')).toBe('Rp 71.800')
    expect(formatRupiah(0).replace(/\s/g, ' ')).toBe('Rp 0')
  })
})

describe('splitEqually', () => {
  it('membagi rata jika habis dibagi', () => {
    expect(splitEqually(90000, ['a', 'b', 'c'], 'b')).toEqual({ a: 30000, b: 30000, c: 30000 })
  })

  it('membebankan sisa ke pembayar yang ikut', () => {
    const s = splitEqually(100000, ['a', 'b', 'c'], 'b')
    expect(s).toEqual({ a: 33333, b: 33334, c: 33333 })
  })

  it('pembayar di luar peserta: sisa tidak masuk pembagian', () => {
    const s = splitEqually(100001, ['a', 'c'], 'b')
    expect(s).toEqual({ a: 50000, c: 50000 })
  })

  it('peserta kosong menghasilkan objek kosong', () => {
    expect(splitEqually(1000, [], 'a')).toEqual({})
  })
})

describe('todayISO', () => {
  it('memakai tanggal lokal', () => {
    expect(todayISO(new Date(2026, 0, 5))).toBe('2026-01-05')
  })
})
