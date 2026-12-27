import { describe, expect, it } from 'vitest'
import { DEFAULT_QUERY, isFiltered, partiesOf, queryEntries, sortEntries, type EntryQuery } from './entryQuery'
import type { Entry } from './types'

const debt = (id: string, from: string, to: string, amount: number, date: string, note = id, isPayment = false): Entry =>
  ({ id, type: 'debt', from, to, amount, date, note, isPayment })
const split = (id: string, payer: string, participants: string[], total: number, date: string, note = id): Entry =>
  ({ id, type: 'split', payer, participants, total, date, note })

const E = [
  debt('a', 'ani', 'budi', 5000, '2026-01-10', 'Makan siang'),
  debt('b', 'citra', 'budi', 20000, '2026-01-12', 'Bensin'),
  split('c', 'budi', ['ani', 'budi', 'citra'], 30000, '2026-01-15', 'Renang'),
  debt('d', 'budi', 'ani', 5000, '2026-01-15', 'Pelunasan', true), // ani membayar... budi menerima
]
const q = (patch: Partial<EntryQuery>): EntryQuery => ({ ...DEFAULT_QUERY, ...patch })
const ids = (es: Entry[]) => es.map((e) => e.id).join('')

describe('partiesOf', () => {
  it('hutang: to = kreditur, from = debitur', () => {
    expect(partiesOf(E[0])).toEqual({ creditors: ['budi'], debtors: ['ani'] })
  })
  it('pelunasan tetap seperti hutang aslinya: penerima = kreditur, pembayar = debitur', () => {
    // d: from = budi (penerima), to = ani (pembayar)
    expect(partiesOf(E[3])).toEqual({ creditors: ['budi'], debtors: ['ani'] })
  })
  it('patungan: pembayar = kreditur, peserta (tanpa pembayar) = debitur', () => {
    expect(partiesOf(E[2])).toEqual({ creditors: ['budi'], debtors: ['ani', 'citra'] })
  })
})

describe('sortEntries', () => {
  it('terbaru: tanggal menurun, seri → input terbaru dulu', () => {
    expect(ids(sortEntries(E, 'newest'))).toBe('dcba')
  })
  it('terlama: tanggal naik, seri → urutan input', () => {
    expect(ids(sortEntries(E, 'oldest'))).toBe('abcd')
  })
  it('nominal: patungan memakai total', () => {
    expect(ids(sortEntries(E, 'amount-desc'))).toBe('cbda')
    expect(ids(sortEntries(E, 'amount-asc'))).toBe('dabc')
  })
  it('tidak mengubah array asli', () => {
    const copy = [...E]
    sortEntries(E, 'amount-asc')
    expect(E).toEqual(copy)
  })
})

describe('queryEntries', () => {
  it('tanpa filter: semua, terbaru dulu', () => {
    expect(ids(queryEntries(E, DEFAULT_QUERY))).toBe('dcba')
    expect(isFiltered(DEFAULT_QUERY)).toBe(false)
  })
  it('search hanya di keterangan, tanpa membedakan huruf besar-kecil, spasi pinggir diabaikan', () => {
    expect(ids(queryEntries(E, q({ search: '  MAKAN ' })))).toBe('a')
    expect(ids(queryEntries(E, q({ search: 'budi' })))).toBe('') // nama anggota bukan bagian pencarian
    expect(ids(queryEntries(E, q({ search: '5000' })))).toBe('') // nominal juga bukan
  })
  it('filter kreditur dan debitur; beberapa pilihan = salah satu', () => {
    expect(ids(queryEntries(E, q({ creditors: ['budi'] })))).toBe('dcba')
    expect(ids(queryEntries(E, q({ debtors: ['citra'] })))).toBe('cb')
    expect(ids(queryEntries(E, q({ debtors: ['citra', 'ani'] })))).toBe('dcba')
    expect(ids(queryEntries(E, q({ creditors: ['ani'] })))).toBe('')
  })
  it('kreditur dan debitur digabung dengan AND', () => {
    expect(ids(queryEntries(E, q({ creditors: ['budi'], debtors: ['citra'] })))).toBe('cb')
    expect(ids(queryEntries(E, q({ creditors: ['ani'], debtors: ['budi'] })))).toBe('')
  })
  it('rentang tanggal inklusif, boleh sebelah saja', () => {
    expect(ids(queryEntries(E, q({ from: '2026-01-12', to: '2026-01-15' })))).toBe('dcb')
    expect(ids(queryEntries(E, q({ from: '2026-01-15' })))).toBe('dc')
    expect(ids(queryEntries(E, q({ to: '2026-01-10' })))).toBe('a')
    expect(ids(queryEntries(E, q({ from: '2026-02-01', to: '2026-01-01' })))).toBe('')
  })
  it('semua kriteria digabung, lalu diurutkan', () => {
    expect(ids(queryEntries(E, q({ debtors: ['ani'], sort: 'amount-desc' })))).toBe('cda')
    expect(isFiltered(q({ search: 'x' }))).toBe(true)
  })
})
