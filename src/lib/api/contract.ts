import { afterAll, describe, expect, it } from 'vitest'
import type { DebtDraft, SplitDraft } from '../types'
import { ApiError, type CircleApi } from './types'

const debt = (from: string, to: string, over: Partial<DebtDraft> = {}): DebtDraft => ({
  type: 'debt', from, to, amount: 1000, note: 'makan', date: '2026-01-01', ...over,
})
const split = (payer: string, participants: string[], over: Partial<SplitDraft> = {}): SplitDraft => ({
  type: 'split', payer, total: 9000, participants, note: 'taksi', date: '2026-01-01', ...over,
})

async function rejects(p: Promise<unknown>, code: ApiError['code'], message?: string) {
  const err = await p.then(() => null, (e: unknown) => e)
  expect(err).toBeInstanceOf(ApiError)
  expect((err as ApiError).code).toBe(code)
  if (message) expect((err as ApiError).message).toContain(message)
}

/**
 * Kontrak perilaku CircleApi. Dijalankan terhadap memoryApi (selalu) dan Supabase asli
 * (opsional), sehingga fungsi SQL terbukti berperilaku sama dengan implementasi memori.
 */
export function runContract(label: string, make: () => CircleApi, opts: { skip?: boolean } = {}) {
  const suite = opts.skip ? describe.skip : describe
  suite(`CircleApi contract: ${label}`, () => {
    const api = make()
    const adminTokens: string[] = []

    async function fresh(name = 'contract-test') {
      const c = await api.createCircle(name)
      adminTokens.push(c.adminToken)
      return c
    }
    async function withMembers(...names: string[]) {
      const c = await fresh()
      let snap = await api.getCircle(c.accessToken)
      for (const n of names) snap = await api.addMember(c.accessToken, n)
      return { ...c, token: c.accessToken, snap, ids: snap.members.map((m) => m.id) }
    }

    // Bersihkan circle uji (soft delete) agar tidak menumpuk di project asli.
    afterAll(async () => {
      for (const t of adminTokens) await api.deleteCircle(t).catch(() => {})
    })

    it('membuat circle dengan token yang berbeda dan snapshot awal kosong', async () => {
      const a = await fresh('contract-a')
      const b = await fresh('contract-b')
      expect(a.accessToken).not.toBe(a.adminToken)
      expect(a.accessToken).not.toBe(b.accessToken)
      expect(a.accessToken.length).toBeGreaterThanOrEqual(32)
      const snap = await api.getCircle(a.accessToken)
      expect(snap).toEqual({ id: a.id, name: 'contract-a', members: [], entries: [] })
    })

    it('menolak nama circle kosong dan token yang salah', async () => {
      await rejects(api.createCircle('   '), 'invalid')
      await rejects(api.getCircle('token-yang-tidak-ada'), 'not_found')
      const c = await fresh()
      await rejects(api.getCircle(c.adminToken), 'not_found') // token admin bukan token akses
      await rejects(api.addMember('salah', 'Ani'), 'not_found')
    })

    it('listCircles hanya mengembalikan token valid, berurutan, dengan jumlah anggota', async () => {
      const a = await withMembers('Ani', 'Budi')
      const b = await withMembers('Citra')
      const list = await api.listCircles([b.token, 'tidak-ada', a.token])
      expect(list.map((x) => x.token)).toEqual([b.token, a.token])
      expect(list.map((x) => x.memberCount)).toEqual([1, 2])
      expect(list[0].name).toBe('contract-test')
    })

    it('ubah nama circle: tersimpan, kosong dan terlalu panjang ditolak', async () => {
      const { token } = await withMembers('Ani')
      const renamed = await api.renameCircle(token, '  Geng Baru ')
      expect(renamed.name).toBe('Geng Baru')
      expect((await api.getCircle(token)).name).toBe('Geng Baru')
      expect(renamed.members).toHaveLength(1)
      await rejects(api.renameCircle(token, '  '), 'invalid', 'wajib')
      await rejects(api.renameCircle(token, 'x'.repeat(81)), 'invalid', 'terlalu panjang')
      await rejects(api.renameCircle('token-palsu', 'Apa saja'), 'not_found')
      const list = await api.listCircles([token])
      expect(list[0].name).toBe('Geng Baru')
    })

    it('anggota: tambah, nama duplikat/kosong ditolak, ubah nama', async () => {
      const { token, snap } = await withMembers('Ani')
      expect(snap.members.map((m) => m.name)).toEqual(['Ani'])
      await rejects(api.addMember(token, 'ani'), 'invalid', 'sudah ada')
      await rejects(api.addMember(token, '  '), 'invalid', 'wajib')
      const renamed = await api.renameMember(token, snap.members[0].id, '  Anita ')
      expect(renamed.members[0].name).toBe('Anita')
      await api.addMember(token, 'Budi')
      await rejects(api.renameMember(token, snap.members[0].id, 'budi'), 'invalid', 'sudah ada')
    })

    it('catatan hutang dan patungan: tambah, ubah, hapus; urutan input dipertahankan', async () => {
      const { token, ids } = await withMembers('Ani', 'Budi', 'Citra')
      const [a, b, c] = ids
      let snap = await api.addEntry(token, debt(a, b, { note: '  makan  ' }))
      snap = await api.addEntry(token, split(b, [a, b, c]))
      expect(snap.entries).toHaveLength(2)
      expect(snap.entries[0]).toMatchObject({ type: 'debt', from: a, to: b, amount: 1000, note: 'makan', date: '2026-01-01' })
      expect(snap.entries[1]).toMatchObject({ type: 'split', payer: b, total: 9000, note: 'taksi' })
      expect([...(snap.entries[1] as { participants: string[] }).participants].sort()).toEqual([...ids].sort())

      const id = snap.entries[0].id
      snap = await api.updateEntry(token, id, debt(c, a, { amount: 2500 }))
      expect(snap.entries[0]).toMatchObject({ id, from: c, to: a, amount: 2500 })
      expect(snap.entries).toHaveLength(2)

      snap = await api.removeEntry(token, id)
      expect(snap.entries.map((e) => e.type)).toEqual(['split'])
    })

    it('penanda pelunasan (isPayment) tersimpan dan kembali', async () => {
      const { token, ids } = await withMembers('Ani', 'Budi')
      const snap = await api.addEntry(token, debt(ids[0], ids[1], { isPayment: true, note: 'Pelunasan' }))
      expect(snap.entries[0]).toMatchObject({ type: 'debt', isPayment: true })
      const plain = await api.addEntry(token, debt(ids[0], ids[1]))
      expect((plain.entries[1] as { isPayment?: boolean }).isPayment).toBeFalsy()
    })

    it('validasi catatan di server', async () => {
      const { token, ids } = await withMembers('Ani', 'Budi')
      const [a, b] = ids
      await rejects(api.addEntry(token, debt(a, a)), 'invalid', 'berbeda')
      await rejects(api.addEntry(token, debt(a, b, { amount: 0 })), 'invalid')
      await rejects(api.addEntry(token, debt(a, b, { amount: -5 })), 'invalid')
      await rejects(api.addEntry(token, debt(a, b, { amount: 10.5 })), 'invalid')
      await rejects(api.addEntry(token, debt(a, b, { note: '  ' })), 'invalid', 'Keterangan')
      await rejects(api.addEntry(token, debt(a, '00000000-0000-4000-8000-000000000000')), 'invalid')
      await rejects(api.addEntry(token, split(a, [])), 'invalid', 'minimal 1')
      await rejects(api.addEntry(token, split(a, [a, a])), 'invalid', 'duplikat')
      await rejects(api.addEntry(token, split(a, [a, '00000000-0000-4000-8000-000000000000'])), 'invalid')
      await rejects(api.addEntry(token, split(a, [a, b], { total: 0 })), 'invalid')
      await rejects(api.updateEntry(token, '00000000-0000-4000-8000-000000000000', debt(a, b)), 'invalid', 'tidak ditemukan')
      expect((await api.getCircle(token)).entries).toHaveLength(0) // tidak ada yang tersimpan
    })

    it('anggota yang dipakai catatan tidak bisa dihapus; yang tidak dipakai disoft-delete', async () => {
      const { token, ids } = await withMembers('Ani', 'Budi', 'Citra')
      const [a, b, c] = ids
      await api.addEntry(token, debt(a, b))
      await rejects(api.removeMember(token, a), 'invalid', 'tidak bisa dihapus')
      await rejects(api.removeMember(token, b), 'invalid', 'tidak bisa dihapus')
      const snap = await api.removeMember(token, c)
      expect(snap.members.map((m) => m.name)).toEqual(['Ani', 'Budi'])
      // Nama anggota yang sudah dihapus boleh dipakai lagi.
      const again = await api.addMember(token, 'Citra')
      expect(again.members.map((m) => m.name)).toEqual(['Ani', 'Budi', 'Citra'])
    })

    it('soft delete: catatan yang dihapus tidak muncul lagi dan tidak bisa diubah', async () => {
      const { token, ids } = await withMembers('Ani', 'Budi')
      let snap = await api.addEntry(token, debt(ids[0], ids[1]))
      const id = snap.entries[0].id
      snap = await api.removeEntry(token, id)
      expect(snap.entries).toEqual([])
      await rejects(api.updateEntry(token, id, debt(ids[0], ids[1])), 'invalid', 'tidak ditemukan')
      expect((await api.getCircle(token)).entries).toEqual([])
    })

    it('batas jumlah anggota per circle', async () => {
      const { token, snap } = await withMembers('Anggota 1')
      expect(snap.members).toHaveLength(1)
      for (let i = 2; i <= 50; i++) await api.addMember(token, `Anggota ${i}`)
      await rejects(api.addMember(token, 'Anggota 51'), 'invalid', 'batas 50 anggota')
      expect((await api.getCircle(token)).members).toHaveLength(50)
    }, 120_000)

    it('batas penulisan per menit per circle (rate limit)', async () => {
      const { token, snap } = await withMembers('Ani') // 1 penulisan
      const id = snap.members[0].id
      let ok = 1
      let blocked: unknown = null
      // Jendela tetap per menit: bisa terlewati sekali di tengah loop, jadi beri ruang dua jendela.
      for (let i = 0; i < 300 && !blocked; i++) {
        try {
          await api.renameMember(token, id, i % 2 ? 'Ani' : 'Anita')
          ok++
        } catch (e) {
          blocked = e
        }
      }
      expect(blocked).toBeInstanceOf(ApiError)
      expect((blocked as ApiError).code).toBe('rate_limited')
      expect(ok).toBeGreaterThanOrEqual(100)
      expect(ok).toBeLessThanOrEqual(240)
      // Circle lain tidak terpengaruh.
      const other = await withMembers('Budi')
      expect(other.snap.members).toHaveLength(1)
    }, 180_000)

    it('hapus circle hanya dengan token admin (soft delete)', async () => {
      const c = await fresh('contract-del')
      await rejects(api.deleteCircle(c.accessToken), 'not_found') // token akses tidak cukup
      await rejects(api.deleteCircle('salah'), 'not_found')
      await api.deleteCircle(c.adminToken)
      await rejects(api.getCircle(c.accessToken), 'not_found')
      expect(await api.listCircles([c.accessToken])).toEqual([])
      await rejects(api.deleteCircle(c.adminToken), 'not_found') // sudah terhapus
    })
  })
}
