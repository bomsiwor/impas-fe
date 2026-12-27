import { act, screen, waitFor, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { describe, expect, it, vi } from 'vitest'
import { ApiError } from './lib/api/types'
import { circleLink } from './lib/route'
import type { Viewer } from './lib/viewer'
import { POLL_INTERVAL_MS } from './store/useCircleSession'
import {
  addDebtViaUi, makeServices, ME, openCircle, renderApp, seedCircle, setupCleanEnvironment,
} from './test/harness'

setupCleanEnvironment()

const OTHER: Viewer = { id: 'other', name: 'Elang Gesit', color: '#059669' }

describe('status memuat', () => {
  it('menampilkan "Memuat circle…" lalu isi circle', async () => {
    const s = makeServices()
    const c = await seedCircle(s)
    let release!: () => void
    const gate = new Promise<void>((r) => (release = r))
    const original = s.api.getCircle
    s.api.getCircle = async (t) => {
      await gate
      return original(t)
    }
    renderApp(s, `#/c/${c.token}`)
    expect(screen.getByText('Memuat circle…')).toBeTruthy()
    release()
    expect(await screen.findByRole('heading', { name: 'Geng Kantor' })).toBeTruthy()
    expect(screen.queryByText('Memuat circle…')).toBeNull()
  })

  it('gagal memuat: tampilkan pesan dan tombol coba lagi', async () => {
    const user = userEvent.setup()
    const s = makeServices()
    const c = await seedCircle(s)
    const original = s.api.getCircle
    let fail = true
    s.api.getCircle = (t) => {
      if (fail) {
        fail = false
        return Promise.reject(new ApiError('network', 'Tidak ada koneksi ke server'))
      }
      return original(t)
    }
    renderApp(s, `#/c/${c.token}`)
    expect(await screen.findByRole('heading', { name: 'Gagal memuat circle' })).toBeTruthy()
    await user.click(screen.getByRole('button', { name: 'Coba lagi' }))
    expect(await screen.findByRole('heading', { name: 'Geng Kantor' })).toBeTruthy()
  })

  it('refresh gagal setelah data ada: data lama tetap tampil dengan penanda, lalu pulih', async () => {
    const user = userEvent.setup()
    const s = makeServices()
    await seedCircle(s)
    renderApp(s)
    await openCircle(user)

    s.api.failNext()
    await user.click(screen.getByRole('button', { name: 'Muat ulang' }))
    expect(await screen.findByText('Gagal memperbarui. Menampilkan data terakhir.')).toBeTruthy()
    expect(screen.getByRole('heading', { name: 'Geng Kantor' })).toBeTruthy() // data lama utuh

    await user.click(screen.getByRole('button', { name: 'Muat ulang' }))
    await waitFor(() => expect(screen.queryByText(/Gagal memperbarui\. Menampilkan/)).toBeNull())
    expect(screen.getByText(/^Diperbarui /)).toBeTruthy()
  })

  it('circle dihapus pembuatnya saat dibuka: berubah menjadi tidak ditemukan', async () => {
    const user = userEvent.setup()
    const s = makeServices()
    const c = await seedCircle(s)
    renderApp(s)
    await openCircle(user)
    await s.api.deleteCircle(c.adminToken)
    await user.click(screen.getByRole('button', { name: 'Muat ulang' }))
    expect(await screen.findByRole('heading', { name: 'Circle tidak ditemukan' })).toBeTruthy()
  })
})

describe('pembaruan otomatis', () => {
  async function openWithFakeTimers() {
    const s = makeServices()
    const c = await seedCircle(s)
    const getCircle = vi.spyOn(s.api, 'getCircle')
    vi.useFakeTimers()
    renderApp(s, `#/c/${c.token}`)
    await act(async () => {
      await vi.advanceTimersByTimeAsync(10)
    })
    return { s, c, getCircle }
  }

  it('polling tiap 30 detik selama tab terlihat', async () => {
    const { getCircle } = await openWithFakeTimers()
    expect(getCircle).toHaveBeenCalledTimes(1)
    await act(async () => {
      await vi.advanceTimersByTimeAsync(POLL_INTERVAL_MS)
    })
    expect(getCircle).toHaveBeenCalledTimes(2)
    await act(async () => {
      await vi.advanceTimersByTimeAsync(POLL_INTERVAL_MS)
    })
    expect(getCircle).toHaveBeenCalledTimes(3)
  })

  it('tidak polling saat tab tersembunyi, dan refetch saat kembali terlihat/fokus', async () => {
    const { getCircle } = await openWithFakeTimers()
    const visibility = vi.spyOn(document, 'visibilityState', 'get')
    visibility.mockReturnValue('hidden')
    await act(async () => {
      await vi.advanceTimersByTimeAsync(POLL_INTERVAL_MS * 2)
    })
    expect(getCircle).toHaveBeenCalledTimes(1)

    visibility.mockReturnValue('visible')
    await act(async () => {
      document.dispatchEvent(new Event('visibilitychange'))
      await vi.advanceTimersByTimeAsync(10)
    })
    expect(getCircle).toHaveBeenCalledTimes(2)

    await act(async () => {
      window.dispatchEvent(new Event('focus'))
      await vi.advanceTimersByTimeAsync(10)
    })
    expect(getCircle).toHaveBeenCalledTimes(3)
  })

  it('permintaan bersamaan digabung: tidak menumpuk request paralel', async () => {
    const s = makeServices()
    const c = await seedCircle(s)
    let release!: () => void
    const gate = new Promise<void>((r) => (release = r))
    let inFlight = 0
    let maxInFlight = 0
    const original = s.api.getCircle
    s.api.getCircle = async (t) => {
      inFlight++
      maxInFlight = Math.max(maxInFlight, inFlight)
      await gate
      inFlight--
      return original(t)
    }
    renderApp(s, `#/c/${c.token}`)
    await act(async () => {
      window.dispatchEvent(new Event('focus'))
      window.dispatchEvent(new Event('focus'))
    })
    release()
    await screen.findByRole('heading', { name: 'Geng Kantor' })
    expect(maxInFlight).toBe(1)
  })

  it('respons fetch lama tidak menimpa snapshot hasil mutasi yang lebih baru', async () => {
    const user = userEvent.setup()
    const s = makeServices()
    const c = await seedCircle(s)
    renderApp(s, `#/c/${c.token}`)
    await screen.findByRole('heading', { name: 'Geng Kantor' })

    // Fetch berikutnya dibuat lambat dan mengembalikan data LAMA (sebelum catatan ditambah).
    const stale = await s.api.getCircle(c.token)
    const original = s.api.getCircle
    let releaseStale!: () => void
    const gate = new Promise<void>((r) => (releaseStale = r))
    s.api.getCircle = async (t) => {
      await gate
      void t
      return stale
    }
    await user.click(screen.getByRole('button', { name: 'Muat ulang' })) // fetch lambat dimulai
    s.api.getCircle = original
    await addDebtViaUi(user, { from: 'Ani', to: 'Budi', amount: '1000', note: 'Kopi' })
    await screen.findByRole('table')

    releaseStale() // respons lama tiba terlambat
    await act(async () => {
      await new Promise((r) => setTimeout(r, 20))
    })
    expect(screen.getByRole('table')).toBeTruthy() // catatan tidak hilang
  })
})

describe('realtime: sinyal perubahan dan presence', () => {
  async function openWithPeer() {
    const user = userEvent.setup()
    const s = makeServices()
    const c = await seedCircle(s)
    renderApp(s)
    await openCircle(user)
    return { user, s, c }
  }

  it('perubahan dari anggota lain muncul setelah sinyal broadcast', async () => {
    const { s, c } = await openWithPeer()
    const peer = s.realtime.join(c.circleId, OTHER, { onViewers: () => {}, onChanged: () => {} })

    await s.api.addEntry(c.token, {
      type: 'debt', from: c.ids[0], to: c.ids[1], amount: 25000, note: 'Dari teman', date: '2026-02-01',
    })
    expect(screen.queryByRole('table')).toBeNull() // belum ada sinyal: belum terlihat
    peer.notifyChanged()

    const table = await screen.findByRole('table')
    expect(within(table).getByText('Rp 25.000')).toBeTruthy()
  })

  it('menyimpan perubahan memberi sinyal ke anggota lain (bukan ke diri sendiri)', async () => {
    const { user, s, c } = await openWithPeer()
    const onChanged = vi.fn()
    s.realtime.join(c.circleId, OTHER, { onViewers: () => {}, onChanged })
    await addDebtViaUi(user, { from: 'Ani', to: 'Budi', amount: '1000', note: 'Kopi' })
    expect(onChanged).toHaveBeenCalledTimes(1)
  })

  it('presence: jumlah orang, nama sendiri bertanda (Kamu), dan hilang saat keluar', async () => {
    const { user, s, c } = await openWithPeer()
    expect(screen.getByRole('button', { name: 'Hanya kamu' })).toBeTruthy()

    const peer = s.realtime.join(c.circleId, OTHER, { onViewers: () => {}, onChanged: () => {} })
    const button = await screen.findByRole('button', { name: '2 orang melihat' })
    expect(screen.queryByRole('list', { name: 'Sedang melihat' })).toBeNull() // daftar tersembunyi

    await user.click(button)
    const list = screen.getByRole('list', { name: 'Sedang melihat' })
    const items = within(list).getAllByRole('listitem').map((li) => li.textContent)
    expect(items[0]).toContain(ME.name) // kamu di depan
    expect(items[0]).toContain('(Kamu)')
    expect(items[1]).toContain(OTHER.name)
    expect(items[1]).not.toContain('(Kamu)')
    await user.keyboard('{Escape}')
    expect(screen.queryByRole('list', { name: 'Sedang melihat' })).toBeNull()

    act(() => peer.leave())
    expect(await screen.findByRole('button', { name: 'Hanya kamu' })).toBeTruthy()
  })

  it('dua tab di perangkat yang sama dihitung satu orang', async () => {
    const { s, c } = await openWithPeer()
    s.realtime.join(c.circleId, ME, { onViewers: () => {}, onChanged: () => {} }) // tab kedua, id sama
    await act(async () => {})
    expect(screen.getByRole('button', { name: 'Hanya kamu' })).toBeTruthy()
  })

  it('meninggalkan halaman circle keluar dari kanal presence', async () => {
    const { user, s, c } = await openWithPeer()
    const seen: number[] = []
    s.realtime.join(c.circleId, OTHER, { onViewers: (v) => seen.push(v.length), onChanged: () => {} })
    expect(seen.at(-1)).toBe(2)
    await user.click(screen.getByRole('button', { name: '← Semua circle' }))
    await waitFor(() => expect(seen.at(-1)).toBe(1))
  })
})

describe('bagikan link dan muat ulang', () => {
  const stub = (name: 'clipboard' | 'share', value: unknown) =>
    Object.defineProperty(navigator, name, { value, configurable: true })
  const restore = () => {
    // @ts-expect-error membersihkan stub uji
    delete navigator.clipboard
    // @ts-expect-error membersihkan stub uji
    delete navigator.share
  }

  it('menyalin link circle ke clipboard bila share sheet tidak tersedia', async () => {
    const user = userEvent.setup()
    const s = makeServices()
    const c = await seedCircle(s)
    renderApp(s)
    await openCircle(user)
    const writeText = vi.fn().mockResolvedValue(undefined)
    stub('clipboard', { writeText })
    try {
      await user.click(screen.getByRole('button', { name: 'Bagikan link' }))
      expect(writeText).toHaveBeenCalledWith(circleLink(c.token))
      expect(await screen.findByText('Link circle disalin')).toBeTruthy()
    } finally {
      restore()
    }
  })

  it('memakai share sheet bila tersedia', async () => {
    const user = userEvent.setup()
    const s = makeServices()
    const c = await seedCircle(s)
    renderApp(s)
    await openCircle(user)
    const share = vi.fn().mockResolvedValue(undefined)
    const writeText = vi.fn()
    stub('share', share)
    stub('clipboard', { writeText })
    try {
      await user.click(screen.getByRole('button', { name: 'Bagikan link' }))
      expect(share).toHaveBeenCalledWith(expect.objectContaining({ url: circleLink(c.token) }))
      expect(writeText).not.toHaveBeenCalled()
    } finally {
      restore()
    }
  })

  it('menampilkan toast error bila penyalinan gagal, dan peringatan akses tampil', async () => {
    const user = userEvent.setup()
    const s = makeServices()
    await seedCircle(s)
    renderApp(s)
    await openCircle(user)
    stub('clipboard', { writeText: vi.fn().mockRejectedValue(new Error('ditolak')) })
    try {
      expect(screen.getByText(/Siapa pun yang punya link bisa melihat dan mengubah/)).toBeTruthy()
      await user.click(screen.getByRole('button', { name: 'Bagikan link' }))
      expect((await screen.findByRole('alert')).textContent).toContain('Gagal menyalin')
    } finally {
      restore()
    }
  })

  it('tombol muat ulang mengambil data terbaru dari server', async () => {
    const user = userEvent.setup()
    const s = makeServices()
    const c = await seedCircle(s)
    renderApp(s)
    await openCircle(user)
    await s.api.addMember(c.token, 'Dedi') // perubahan dari orang lain
    await user.click(screen.getByRole('tab', { name: 'Anggota' }))
    expect(screen.queryByText('Dedi')).toBeNull()
    await user.click(screen.getByRole('button', { name: 'Muat ulang' }))
    expect(await screen.findByText('Dedi')).toBeTruthy()
  })
})
