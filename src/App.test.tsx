import { cleanup, render, screen, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import App from './App'
import { saveCircle } from './lib/storage'
import type { Circle } from './lib/types'

const circle: Circle = {
  id: 'c1',
  name: 'Geng Kantor',
  members: [
    { id: 'a', name: 'Ani' },
    { id: 'b', name: 'Budi' },
    { id: 'c', name: 'Citra' },
  ],
  entries: [],
}

beforeEach(() => {
  localStorage.clear()
  saveCircle(circle)
})
afterEach(() => {
  cleanup()
  document.documentElement.classList.remove('dark')
  vi.restoreAllMocks()
})

async function pick(
  user: ReturnType<typeof userEvent.setup>,
  dialog: HTMLElement,
  group: string,
  name: string,
) {
  const g = within(dialog).getByRole('radiogroup', { name: group })
  await user.click(within(g).getByRole('radio', { name }))
}

async function openCircle(user: ReturnType<typeof userEvent.setup>) {
  render(<App />)
  await user.click(screen.getByRole('button', { name: /^Geng Kantor/ }))
}

describe('App', () => {
  it('hutang baru muncul di Permutasi Bayar Hutang, lalu bisa dilunasi', async () => {
    const user = userEvent.setup()
    await openCircle(user)

    await user.click(screen.getByRole('button', { name: 'Tambah catatan' }))
    const dialog = screen.getByRole('dialog')
    await pick(user, dialog, 'Peminjam (yang berhutang)', 'Ani')
    await pick(user, dialog, 'Pemberi pinjaman (yang dipiutangi)', 'Budi')
    await user.type(within(dialog).getByLabelText('Jumlah'), '50000')
    await user.type(within(dialog).getByLabelText('Keterangan'), 'Makan siang')
    await user.click(within(dialog).getByRole('button', { name: 'Simpan' }))

    expect(screen.queryByRole('dialog')).toBeNull()
    expect(screen.getByRole('status').textContent).toContain('Catatan ditambahkan')
    const table = screen.getByRole('table')
    expect(within(table).getByText('Ani')).toBeTruthy()
    expect(within(table).getByText('Budi')).toBeTruthy()
    expect(within(table).getByText('Rp 50.000')).toBeTruthy()

    await user.click(within(table).getByRole('button', { name: 'Bayar' }))
    const pay = screen.getByRole('dialog')
    expect((within(pay).getByLabelText('Nominal') as HTMLInputElement).value).toBe('50000')
    await user.click(within(pay).getByRole('button', { name: 'Simpan pelunasan' }))

    expect(screen.queryByRole('table')).toBeNull()
    expect(screen.getByText('Pelunasan dicatat')).toBeTruthy()
    expect(screen.getByText('Semua sudah impas.')).toBeTruthy()
    expect(screen.getByText(/^Pelunasan ·/)).toBeTruthy()
    expect(screen.getByText(/Ani melunasi .* ke Budi/)).toBeTruthy()
    expect(screen.getAllByRole('button', { name: 'Edit' })).toHaveLength(1) // hanya catatan hutang asli yang bisa diedit
  })

  it('patungan ke semua anggota menghasilkan dua baris pembayaran', async () => {
    const user = userEvent.setup()
    await openCircle(user)

    await user.click(screen.getByRole('button', { name: 'Tambah catatan' }))
    const dialog = screen.getByRole('dialog')
    await user.click(within(dialog).getByRole('button', { name: 'Patungan' }))
    await pick(user, dialog, 'Dibayar oleh', 'Budi')
    await user.type(within(dialog).getByLabelText('Total'), '90000')
    await user.click(within(dialog).getByRole('button', { name: 'Pilih semua' }))
    await user.type(within(dialog).getByLabelText('Keterangan'), 'Taksi online')
    await user.click(within(dialog).getByRole('button', { name: 'Simpan' }))

    const rows = within(screen.getByRole('table')).getAllByRole('row')
    expect(rows).toHaveLength(3) // header + Ani→Budi + Citra→Budi
    const text = rows.map((r) => r.textContent).join('|').replace(/\s/g, ' ')
    expect(text).toContain('Ani')
    expect(text).toContain('Citra')
    expect(text).toContain('Rp 30.000')
  })

  it('memilih orang yang sama di dua peran mengosongkan peran sebelumnya', async () => {
    const user = userEvent.setup()
    await openCircle(user)
    await user.click(screen.getByRole('button', { name: 'Tambah catatan' }))
    const dialog = screen.getByRole('dialog')
    await pick(user, dialog, 'Peminjam (yang berhutang)', 'Ani')
    await pick(user, dialog, 'Pemberi pinjaman (yang dipiutangi)', 'Ani')

    const borrower = within(dialog).getByRole('radiogroup', { name: 'Peminjam (yang berhutang)' })
    const lender = within(dialog).getByRole('radiogroup', { name: 'Pemberi pinjaman (yang dipiutangi)' })
    expect(within(borrower).getByRole('radio', { name: 'Ani' }).getAttribute('aria-checked')).toBe('false')
    expect(within(lender).getByRole('radio', { name: 'Ani' }).getAttribute('aria-checked')).toBe('true')
  })

  it('menampilkan error validasi dan tidak menutup form', async () => {
    const user = userEvent.setup()
    await openCircle(user)
    await user.click(screen.getByRole('button', { name: 'Tambah catatan' }))
    const dialog = screen.getByRole('dialog')
    await user.click(within(dialog).getByRole('button', { name: 'Simpan' }))
    expect(within(dialog).getByRole('alert').textContent).toMatch(/Keterangan/)
  })

  it('catatan tersimpan di localStorage dan bertahan setelah render ulang', async () => {
    const user = userEvent.setup()
    await openCircle(user)
    await user.click(screen.getByRole('button', { name: 'Tambah catatan' }))
    const dialog = screen.getByRole('dialog')
    await pick(user, dialog, 'Peminjam (yang berhutang)', 'Citra')
    await pick(user, dialog, 'Pemberi pinjaman (yang dipiutangi)', 'Ani')
    await user.type(within(dialog).getByLabelText('Jumlah'), '15000')
    await user.type(within(dialog).getByLabelText('Keterangan'), 'Kopi')
    await user.click(within(dialog).getByRole('button', { name: 'Simpan' }))

    cleanup()
    await openCircle(userEvent.setup())
    expect(within(screen.getByRole('table')).getByText('Rp 15.000')).toBeTruthy()
  })

  it('membuat circle lewat modal, bukan form inline', async () => {
    const user = userEvent.setup()
    render(<App />)
    expect(screen.queryByLabelText('Nama circle')).toBeNull()

    await user.click(screen.getByRole('button', { name: 'Buat circle' }))
    const dialog = screen.getByRole('dialog')
    await user.click(within(dialog).getByRole('button', { name: 'Simpan' }))
    expect(within(dialog).getByRole('alert').textContent).toMatch(/wajib/)

    await user.type(within(dialog).getByLabelText('Nama circle'), 'Kos Putra')
    await user.click(within(dialog).getByRole('button', { name: 'Simpan' }))
    expect(screen.queryByRole('dialog')).toBeNull()
    expect(screen.getByRole('button', { name: /^Kos Putra/ })).toBeTruthy()
    expect(screen.getByRole('status').textContent).toContain('Circle "Kos Putra" dibuat')
  })

  it('hapus circle tersembunyi di menu tiga titik dan butuh konfirmasi lewat modal', async () => {
    const user = userEvent.setup()
    const confirm = vi.spyOn(window, 'confirm')
    render(<App />)
    expect(screen.queryByRole('menuitem', { name: 'Hapus' })).toBeNull()

    await user.click(screen.getByRole('button', { name: 'Menu Geng Kantor' }))
    await user.click(screen.getByRole('menuitem', { name: 'Hapus' }))
    let dialog = screen.getByRole('dialog', { name: 'Hapus circle?' })
    expect(dialog.textContent).toContain('Geng Kantor')
    await user.click(within(dialog).getByRole('button', { name: 'Batal' }))
    expect(screen.queryByRole('dialog')).toBeNull()
    expect(screen.getByRole('button', { name: /^Geng Kantor/ })).toBeTruthy() // dibatalkan

    await user.click(screen.getByRole('button', { name: 'Menu Geng Kantor' }))
    await user.keyboard('{Escape}')
    expect(screen.queryByRole('menuitem', { name: 'Hapus' })).toBeNull()

    await user.click(screen.getByRole('button', { name: 'Menu Geng Kantor' }))
    await user.click(screen.getByRole('menuitem', { name: 'Hapus' }))
    dialog = screen.getByRole('dialog', { name: 'Hapus circle?' })
    await user.click(within(dialog).getByRole('button', { name: 'Hapus' }))
    expect(screen.queryByRole('button', { name: /^Geng Kantor/ })).toBeNull()
    expect(localStorage.getItem('impas:v1:circle:c1')).toBeNull()
    expect(screen.getByRole('status').textContent).toContain('Circle "Geng Kantor" dihapus')
    expect(confirm).not.toHaveBeenCalled() // tidak memakai dialog bawaan browser
  })

  it('hapus catatan memakai modal konfirmasi', async () => {
    const user = userEvent.setup()
    const confirm = vi.spyOn(window, 'confirm')
    await openCircle(user)
    await user.click(screen.getByRole('button', { name: 'Tambah catatan' }))
    const form = screen.getByRole('dialog')
    await pick(user, form, 'Peminjam (yang berhutang)', 'Ani')
    await pick(user, form, 'Pemberi pinjaman (yang dipiutangi)', 'Budi')
    await user.type(within(form).getByLabelText('Jumlah'), '1000')
    await user.type(within(form).getByLabelText('Keterangan'), 'Kopi')
    await user.click(within(form).getByRole('button', { name: 'Simpan' }))

    await user.click(screen.getByRole('button', { name: 'Hapus' }))
    let dialog = screen.getByRole('dialog', { name: 'Hapus catatan?' })
    await user.click(within(dialog).getByRole('button', { name: 'Batal' }))
    expect(screen.getByRole('table')).toBeTruthy() // masih ada

    await user.click(screen.getByRole('button', { name: 'Hapus' }))
    dialog = screen.getByRole('dialog', { name: 'Hapus catatan?' })
    await user.click(within(dialog).getByRole('button', { name: 'Hapus' }))
    expect(screen.queryByRole('table')).toBeNull()
    expect(screen.getByText('Catatan dihapus')).toBeTruthy()
    expect(confirm).not.toHaveBeenCalled()
  })

  it('menampilkan toast error saat menghapus anggota yang punya catatan', async () => {
    const user = userEvent.setup()
    await openCircle(user)
    await user.click(screen.getByRole('button', { name: 'Tambah catatan' }))
    const dialog = screen.getByRole('dialog')
    await pick(user, dialog, 'Peminjam (yang berhutang)', 'Ani')
    await pick(user, dialog, 'Pemberi pinjaman (yang dipiutangi)', 'Budi')
    await user.type(within(dialog).getByLabelText('Jumlah'), '1000')
    await user.type(within(dialog).getByLabelText('Keterangan'), 'Kopi')
    await user.click(within(dialog).getByRole('button', { name: 'Simpan' }))

    await user.click(screen.getByRole('button', { name: 'anggota' }))
    await user.click(screen.getAllByRole('button', { name: 'Hapus' })[0]) // Ani
    expect(screen.getByRole('alert').textContent).toContain('tidak bisa dihapus')
  })

  it('menambah anggota lewat modal: validasi inline lalu toast sukses', async () => {
    const user = userEvent.setup()
    await openCircle(user)
    await user.click(screen.getByRole('button', { name: 'anggota' }))
    expect(screen.queryByLabelText('Nama anggota')).toBeNull() // tidak ada form inline

    await user.click(screen.getByRole('button', { name: 'Tambah anggota' }))
    const dialog = screen.getByRole('dialog', { name: 'Tambah anggota' })
    await user.click(within(dialog).getByRole('button', { name: 'Simpan' }))
    expect(within(dialog).getByRole('alert').textContent).toMatch(/wajib/)

    await user.type(within(dialog).getByLabelText('Nama anggota'), 'ani')
    await user.click(within(dialog).getByRole('button', { name: 'Simpan' }))
    expect(within(dialog).getByRole('alert').textContent).toMatch(/sudah ada/)

    await user.clear(within(dialog).getByLabelText('Nama anggota'))
    await user.type(within(dialog).getByLabelText('Nama anggota'), 'Dedi')
    await user.click(within(dialog).getByRole('button', { name: 'Simpan' }))
    expect(screen.queryByRole('dialog')).toBeNull()
    expect(screen.getByText('Dedi')).toBeTruthy()
    expect(screen.getByRole('status').textContent).toContain('Anggota "Dedi" ditambahkan')
  })

  it('hapus anggota tanpa catatan butuh konfirmasi lewat modal', async () => {
    const user = userEvent.setup()
    await openCircle(user)
    await user.click(screen.getByRole('button', { name: 'anggota' }))

    await user.click(screen.getAllByRole('button', { name: 'Hapus' })[2]) // Citra
    let dialog = screen.getByRole('dialog', { name: 'Hapus anggota?' })
    expect(dialog.textContent).toContain('Citra')
    await user.click(within(dialog).getByRole('button', { name: 'Batal' }))
    expect(screen.getByText('Citra')).toBeTruthy()

    await user.click(screen.getAllByRole('button', { name: 'Hapus' })[2])
    dialog = screen.getByRole('dialog', { name: 'Hapus anggota?' })
    await user.click(within(dialog).getByRole('button', { name: 'Hapus' }))
    expect(screen.queryByText('Citra')).toBeNull()
    expect(screen.getByRole('status').textContent).toContain('Anggota "Citra" dihapus')
  })

  it('pilihan tema: gelap menambah class dark, tersimpan, dan bisa kembali ke terang', async () => {
    const user = userEvent.setup()
    render(<App />)
    const html = document.documentElement
    const group = screen.getByRole('radiogroup', { name: 'Tema' })
    expect(within(group).getByRole('radio', { name: 'Sistem' }).getAttribute('aria-checked')).toBe('true')

    await user.click(within(group).getByRole('radio', { name: 'Gelap' }))
    expect(html.classList.contains('dark')).toBe(true)
    expect(localStorage.getItem('impas:theme')).toBe('dark')

    await user.click(within(group).getByRole('radio', { name: 'Terang' }))
    expect(html.classList.contains('dark')).toBe(false)
    expect(localStorage.getItem('impas:theme')).toBe('light')

    await user.click(within(group).getByRole('radio', { name: 'Sistem' }))
    expect(localStorage.getItem('impas:theme')).toBeNull()
  })

  it('tema tersimpan tidak dianggap sebagai circle', () => {
    localStorage.setItem('impas:theme', 'dark')
    render(<App />)
    expect(screen.getByText(/Belum ada circle|Geng Kantor/)).toBeTruthy()
    expect(document.documentElement.classList.contains('dark')).toBe(true)
  })
})
