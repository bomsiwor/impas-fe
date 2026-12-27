import { describe, expect, it } from 'vitest'
import { runContract } from './contract'
import { createMemoryApi } from './memoryApi'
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
