import { describe, expect, it } from 'vitest'
import {
  addEntry, addMember, isMemberUsed, newCircle, removeEntry, removeMember, renameMember, updateEntry,
} from './circleOps'
import type { DebtDraft, SplitDraft } from './types'

function setup() {
  let c = newCircle('  Geng  ')
  c = addMember(c, 'Ani')
  c = addMember(c, 'Budi')
  return { c, a: c.members[0].id, b: c.members[1].id }
}
const debtDraft = (from: string, to: string, over: Partial<DebtDraft> = {}): DebtDraft => ({
  type: 'debt', from, to, amount: 1000, note: 'makan', date: '2026-01-01', ...over,
})

describe('anggota', () => {
  it('menormalkan nama circle dan menolak nama anggota kosong/duplikat', () => {
    const { c } = setup()
    expect(c.name).toBe('Geng')
    expect(() => addMember(c, '  ')).toThrow('wajib')
    expect(() => addMember(c, 'ani')).toThrow('sudah ada')
  })

  it('mengubah nama dan menolak duplikat dengan anggota lain', () => {
    const { c, a, b } = setup()
    expect(renameMember(c, a, 'Anita').members[0].name).toBe('Anita')
    expect(renameMember(c, a, 'Ani').members[0].name).toBe('Ani')
    expect(() => renameMember(c, a, 'Budi')).toThrow('sudah ada')
    expect(b).toBeTruthy()
  })

  it('anggota yang punya catatan tidak bisa dihapus', () => {
    const { c, a, b } = setup()
    const withEntry = addEntry(c, debtDraft(a, b))
    expect(isMemberUsed(withEntry, a)).toBe(true)
    expect(() => removeMember(withEntry, a)).toThrow('tidak bisa dihapus')
    expect(removeMember(c, a).members).toHaveLength(1)
  })
})

describe('catatan', () => {
  it('menambah, mengubah, menghapus catatan hutang', () => {
    const { c, a, b } = setup()
    const added = addEntry(c, debtDraft(a, b, { note: '  makan  ' }))
    expect(added.entries).toHaveLength(1)
    expect(added.entries[0].note).toBe('makan')

    const id = added.entries[0].id
    const updated = updateEntry(added, id, debtDraft(b, a, { amount: 2500 }))
    expect(updated.entries[0]).toMatchObject({ id, from: b, to: a, amount: 2500 })
    expect(removeEntry(updated, id).entries).toHaveLength(0)
    expect(() => updateEntry(added, 'nope', debtDraft(a, b))).toThrow('tidak ditemukan')
  })

  it('validasi hutang', () => {
    const { c, a, b } = setup()
    expect(() => addEntry(c, debtDraft(a, a))).toThrow('harus berbeda')
    expect(() => addEntry(c, debtDraft(a, b, { amount: 0 }))).toThrow('lebih dari 0')
    expect(() => addEntry(c, debtDraft(a, b, { amount: 10.5 }))).toThrow('bilangan bulat')
    expect(() => addEntry(c, debtDraft(a, b, { note: ' ' }))).toThrow('Keterangan')
    expect(() => addEntry(c, debtDraft(a, 'x'))).toThrow('Pilih peminjam')
  })

  it('validasi patungan', () => {
    const { c, a, b } = setup()
    const base: SplitDraft = { type: 'split', payer: a, total: 9000, participants: [a, b], note: 'taksi', date: '2026-01-01' }
    expect(addEntry(c, base).entries).toHaveLength(1)
    expect(() => addEntry(c, { ...base, participants: [] })).toThrow('minimal 1')
    expect(() => addEntry(c, { ...base, participants: [a, a] })).toThrow('duplikat')
    expect(() => addEntry(c, { ...base, participants: [a, 'x'] })).toThrow('bukan anggota')
    expect(() => addEntry(c, { ...base, payer: 'x' })).toThrow('membayar')
    expect(() => addEntry(c, { ...base, total: -5 })).toThrow('lebih dari 0')
  })
})
