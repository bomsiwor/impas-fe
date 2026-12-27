import { describe, expect, it } from 'vitest'
import { runContract } from './contract'
import { createMemoryApi, DEFAULT_LIMITS } from './memoryApi'
import { ApiError } from './types'

runContract('memoryApi', createMemoryApi)

describe('memoryApi helpers', () => {
  it('failNext membuat satu panggilan berikutnya gagal lalu pulih', async () => {
    const api = createMemoryApi()
    const c = await api.createCircle('x')
    api.failNext()
    await expect(api.getCircle(c.accessToken)).rejects.toBeInstanceOf(ApiError)
    expect((await api.getCircle(c.accessToken)).name).toBe('x')
  })

  it('mengembalikan salinan, bukan referensi internal', async () => {
    const api = createMemoryApi()
    const c = await api.createCircle('x')
    const snap = await api.getCircle(c.accessToken)
    snap.name = 'diubah-dari-luar'
    expect((await api.getCircle(c.accessToken)).name).toBe('x')
  })
})

describe('memoryApi: batas', () => {
  const draft = (a: string, b: string) => ({
    type: 'debt' as const, from: a, to: b, amount: 1000, note: 'x', date: '2026-01-01',
  })

  it('batas catatan per circle', async () => {
    const api = createMemoryApi({ maxEntries: 3 })
    const c = await api.createCircle('x')
    await api.addMember(c.accessToken, 'A')
    const snap = await api.addMember(c.accessToken, 'B')
    const [a, b] = snap.members.map((m) => m.id)
    for (let i = 0; i < 3; i++) await api.addEntry(c.accessToken, draft(a, b))
    await expect(api.addEntry(c.accessToken, draft(a, b))).rejects.toMatchObject({
      code: 'invalid',
      message: expect.stringContaining('batas 3 catatan'),
    })
    // Menghapus satu catatan membebaskan kuota.
    const after = await api.removeEntry(c.accessToken, (await api.getCircle(c.accessToken)).entries[0].id)
    expect(after.entries).toHaveLength(2)
    await api.addEntry(c.accessToken, draft(a, b))
  })

  it('batas penulisan per menit memakai jendela tetap dan pulih di menit berikutnya', async () => {
    let t = 1_000_000 * 60_000 // awal sebuah menit
    const api = createMemoryApi({ writesPerMinute: 3 }, () => t)
    const c = await api.createCircle('x')
    await api.addMember(c.accessToken, 'A')
    await api.addMember(c.accessToken, 'B')
    await api.addMember(c.accessToken, 'C')
    await expect(api.addMember(c.accessToken, 'D')).rejects.toMatchObject({ code: 'rate_limited' })
    // Membaca tidak dibatasi.
    expect((await api.getCircle(c.accessToken)).members).toHaveLength(3)
    t += 60_000 // menit berikutnya
    expect((await api.addMember(c.accessToken, 'D')).members).toHaveLength(4)
  })

  it('operasi yang gagal validasi tidak menghabiskan jatah penulisan', async () => {
    const api = createMemoryApi({ writesPerMinute: 2 })
    const c = await api.createCircle('x')
    for (let i = 0; i < 10; i++) await expect(api.addMember(c.accessToken, '  ')).rejects.toMatchObject({ code: 'invalid' })
    await api.addMember(c.accessToken, 'A')
    await api.addMember(c.accessToken, 'B')
    await expect(api.addMember(c.accessToken, 'C')).rejects.toMatchObject({ code: 'rate_limited' })
  })

  it('batas pembuatan circle per jam', async () => {
    let t = 5_000 * 3_600_000
    const api = createMemoryApi({ createsPerHour: 2 }, () => t)
    await api.createCircle('a')
    await api.createCircle('b')
    await expect(api.createCircle('c')).rejects.toMatchObject({ code: 'rate_limited' })
    t += 3_600_000
    await api.createCircle('c')
  })

  it('batas bawaan sama dengan yang tertulis di spec/migrasi', () => {
    expect(DEFAULT_LIMITS).toEqual({ maxMembers: 50, maxEntries: 5000, writesPerMinute: 120, createsPerHour: 30 })
  })
})
