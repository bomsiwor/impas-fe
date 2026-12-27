import { screen, waitFor, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { describe, expect, it } from 'vitest'
import { loadSaved } from './lib/devices'
import { circleLink } from './lib/route'
import { makeServices, openCircle, renderApp, seedCircle, setupCleanEnvironment } from './test/harness'

setupCleanEnvironment()

describe('daftar circle', () => {
  it('empty state: label di atas tombol "Buat circle" yang ada di tengah, dengan ikon plus', async () => {
    const user = userEvent.setup()
    renderApp(makeServices())

    const empty = screen.getByTestId('empty-state')
    expect(empty.className).toContain('justify-center')
    expect(empty.className).toContain('items-center')
    const label = within(empty).getByText(/Belum ada circle/)
    const button = within(empty).getByRole('button', { name: 'Buat circle' })
    expect(label.compareDocumentPosition(button) & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy() // label di atas
    expect(button.firstElementChild?.tagName.toLowerCase()).toBe('svg') // ikon sebelum teks
    expect(within(empty).getByRole('button', { name: 'Gabung lewat link' })).toBeTruthy()

    await user.click(button)
    expect(screen.getByRole('dialog', { name: 'Buat circle' })).toBeTruthy()
  })

  it('tombol Buat circle tetap ber-ikon plus saat sudah ada circle, tanpa empty state', async () => {
    const s = makeServices()
    await seedCircle(s)
    renderApp(s)
    const button = await screen.findByRole('button', { name: 'Buat circle' })
    expect(screen.queryByTestId('empty-state')).toBeNull()
    expect(button.querySelector('svg')).toBeTruthy()
    // Induknya bukan kolom flex (yang akan meregangkan tombol selebar penuh).
    expect(button.parentElement!.className).not.toContain('flex-col')
  })

  it('menampilkan nama dan jumlah anggota dari server', async () => {
    const s = makeServices()
    await seedCircle(s, { name: 'Kos Putra', members: ['A', 'B'] })
    renderApp(s)
    const row = await screen.findByRole('button', { name: /^Kos Putra/ })
    expect(row.textContent).toContain('2 anggota')
  })

  it('membuat circle lewat modal: validasi, tersimpan di perangkat, lalu terbuka', async () => {
    const user = userEvent.setup()
    renderApp(makeServices())
    await user.click(screen.getByRole('button', { name: 'Buat circle' }))
    const dialog = screen.getByRole('dialog', { name: 'Buat circle' })

    await user.click(within(dialog).getByRole('button', { name: 'Simpan' }))
    expect((await within(dialog).findByRole('alert')).textContent).toMatch(/wajib/)

    await user.type(within(dialog).getByLabelText('Nama circle'), 'Kos Putra')
    await user.click(within(dialog).getByRole('button', { name: 'Simpan' }))

    expect(await screen.findByRole('heading', { name: 'Kos Putra' })).toBeTruthy()
    expect(screen.queryByRole('dialog')).toBeNull()
    expect(await screen.findByText('Circle "Kos Putra" dibuat')).toBeTruthy()
    const saved = loadSaved()
    expect(saved).toHaveLength(1)
    expect(saved[0].adminToken).toBeTruthy() // pembuat memegang token admin
    expect(window.location.hash).toBe(`#/c/${saved[0].token}`)

    await user.click(screen.getByRole('button', { name: '← Semua circle' }))
    expect(await screen.findByRole('button', { name: /^Kos Putra/ })).toBeTruthy()
  })

  it('bergabung lewat link: menolak yang tidak valid atau tidak ada, menerima yang benar', async () => {
    const user = userEvent.setup()
    const s = makeServices()
    const target = await seedCircle(s, { name: 'Dari Teman', saved: false })
    renderApp(s)

    await user.click(screen.getByRole('button', { name: 'Gabung lewat link' }))
    const dialog = screen.getByRole('dialog', { name: 'Gabung lewat link' })
    const input = within(dialog).getByLabelText('Link atau kode circle')

    await user.type(input, 'xx')
    await user.click(within(dialog).getByRole('button', { name: 'Gabung' }))
    expect((await within(dialog).findByRole('alert')).textContent).toMatch(/tidak valid/)

    await user.clear(input)
    await user.type(input, 'z'.repeat(43))
    await user.click(within(dialog).getByRole('button', { name: 'Gabung' }))
    await waitFor(() => expect(within(dialog).getByRole('alert').textContent).toMatch(/tidak ditemukan/))

    await user.clear(input)
    await user.type(input, circleLink(target.token))
    await user.click(within(dialog).getByRole('button', { name: 'Gabung' }))
    expect(await screen.findByRole('heading', { name: 'Dari Teman' })).toBeTruthy()
    expect(loadSaved()).toEqual([{ token: target.token }]) // tanpa token admin
  })

  it('membuka link langsung menambahkan circle ke daftar setelah token terbukti valid', async () => {
    const user = userEvent.setup()
    const s = makeServices()
    const target = await seedCircle(s, { name: 'Via Link', saved: false })
    renderApp(s, `#/c/${target.token}`)

    expect(await screen.findByRole('heading', { name: 'Via Link' })).toBeTruthy()
    await waitFor(() => expect(loadSaved()).toEqual([{ token: target.token }]))
    await user.click(screen.getByRole('button', { name: '← Semua circle' }))
    expect(await screen.findByRole('button', { name: /^Via Link/ })).toBeTruthy()
  })

  it('link tidak valid: halaman tidak ditemukan, tidak disimpan, bisa keluar', async () => {
    const user = userEvent.setup()
    renderApp(makeServices(), `#/c/${'q'.repeat(43)}`)
    expect(await screen.findByRole('heading', { name: 'Circle tidak ditemukan' })).toBeTruthy()
    expect(loadSaved()).toEqual([])
    await user.click(screen.getByRole('button', { name: 'Keluarkan dari daftar' }))
    expect(await screen.findByTestId('empty-state')).toBeTruthy()
  })

  it('menu tiga titik: pemegang link biasa hanya bisa mengeluarkan dari daftar', async () => {
    const user = userEvent.setup()
    const s = makeServices()
    const c = await seedCircle(s, { admin: false })
    renderApp(s)
    expect(screen.queryByRole('menuitem')).toBeNull() // tersembunyi sampai dibuka
    await user.click(await screen.findByRole('button', { name: 'Menu Geng Kantor' }))
    expect(screen.getAllByRole('menuitem').map((m) => m.textContent)).toEqual(['Ubah nama', 'Keluarkan dari daftar'])

    await user.click(screen.getByRole('menuitem', { name: 'Keluarkan dari daftar' }))
    const dialog = screen.getByRole('dialog', { name: 'Keluarkan dari daftar?' })
    await user.click(within(dialog).getByRole('button', { name: 'Batal' }))
    expect(screen.getByRole('button', { name: /^Geng Kantor/ })).toBeTruthy()

    await user.click(screen.getByRole('button', { name: 'Menu Geng Kantor' }))
    await user.click(screen.getByRole('menuitem', { name: 'Keluarkan dari daftar' }))
    await user.click(within(screen.getByRole('dialog')).getByRole('button', { name: 'Keluarkan' }))
    expect(await screen.findByTestId('empty-state')).toBeTruthy()
    expect(loadSaved()).toEqual([])
    expect((await s.api.getCircle(c.token)).name).toBe('Geng Kantor') // data di server utuh
  })

  it('ubah nama circle lewat menu: terisi nama lama, validasi, tersimpan di server, bisa dari pemegang link biasa', async () => {
    const user = userEvent.setup()
    const s = makeServices()
    const c = await seedCircle(s, { admin: false })
    renderApp(s)
    await user.click(await screen.findByRole('button', { name: 'Menu Geng Kantor' }))
    await user.click(screen.getByRole('menuitem', { name: 'Ubah nama' }))
    const dialog = screen.getByRole('dialog', { name: 'Ubah nama circle' })
    const input = within(dialog).getByLabelText('Nama circle') as HTMLInputElement
    expect(input.value).toBe('Geng Kantor')

    await user.clear(input)
    await user.click(within(dialog).getByRole('button', { name: 'Simpan' }))
    expect(await within(dialog).findByRole('alert')).toHaveProperty('textContent', 'Nama circle wajib diisi')

    await user.type(input, 'Geng Baru')
    await user.click(within(dialog).getByRole('button', { name: 'Simpan' }))
    expect(await screen.findByRole('button', { name: /^Geng Baru/ })).toBeTruthy()
    expect(await screen.findByText('Nama circle diubah menjadi "Geng Baru"')).toBeTruthy()
    expect((await s.api.getCircle(c.token)).name).toBe('Geng Baru')
  })

  it('pembuat bisa menghapus untuk semua orang (soft delete di server) lewat modal konfirmasi', async () => {
    const user = userEvent.setup()
    const s = makeServices()
    const c = await seedCircle(s)
    renderApp(s)
    await user.click(await screen.findByRole('button', { name: 'Menu Geng Kantor' }))
    expect(screen.getAllByRole('menuitem').map((m) => m.textContent)).toEqual([
      'Ubah nama',
      'Keluarkan dari daftar',
      'Hapus untuk semua orang',
    ])
    await user.keyboard('{Escape}')
    expect(screen.queryByRole('menuitem')).toBeNull()

    await user.click(screen.getByRole('button', { name: 'Menu Geng Kantor' }))
    await user.click(screen.getByRole('menuitem', { name: 'Hapus untuk semua orang' }))
    let dialog = screen.getByRole('dialog', { name: 'Hapus circle untuk semua orang?' })
    await user.click(within(dialog).getByRole('button', { name: 'Batal' }))
    expect(screen.getByRole('button', { name: /^Geng Kantor/ })).toBeTruthy()

    await user.click(screen.getByRole('button', { name: 'Menu Geng Kantor' }))
    await user.click(screen.getByRole('menuitem', { name: 'Hapus untuk semua orang' }))
    dialog = screen.getByRole('dialog', { name: 'Hapus circle untuk semua orang?' })
    await user.click(within(dialog).getByRole('button', { name: 'Hapus' }))

    expect(await screen.findByTestId('empty-state')).toBeTruthy()
    expect(await screen.findByText('Circle "Geng Kantor" dihapus')).toBeTruthy()
    await expect(s.api.getCircle(c.token)).rejects.toMatchObject({ code: 'not_found' })
  })

  it('circle yang dihapus pembuatnya tampil sebagai tidak tersedia, bisa dikeluarkan', async () => {
    const s = makeServices()
    const c = await seedCircle(s, { admin: false })
    const other = await s.api.listCircles([c.token]) // memastikan ada
    expect(other).toHaveLength(1)
    await s.api.deleteCircle(c.adminToken)
    renderApp(s)
    expect(await screen.findByRole('button', { name: /^Circle tidak tersedia/ })).toBeTruthy()
  })

  it('mengganti circle lewat link tidak membawa state circle sebelumnya', async () => {
    const user = userEvent.setup()
    const s = makeServices()
    await seedCircle(s, { name: 'Satu', members: ['A', 'B'] })
    await seedCircle(s, { name: 'Dua', members: ['C', 'D'] })
    renderApp(s)
    await openCircle(user, 'Satu')
    await user.click(screen.getByRole('button', { name: '← Semua circle' }))
    await openCircle(user, 'Dua')
    expect(screen.queryByRole('heading', { name: 'Satu' })).toBeNull()
  })
})
