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

    // Menu pelunasan hanya berisi Hapus; menu catatan hutang asli punya Edit dan Hapus.
    expect(screen.queryByRole('menuitem')).toBeNull() // menu tersembunyi sampai dibuka
    await user.click(screen.getByRole('button', { name: 'Menu catatan Pelunasan' }))
    expect(screen.getAllByRole('menuitem').map((m) => m.textContent)).toEqual(['Hapus'])
    await user.keyboard('{Escape}')
    await user.click(screen.getByRole('button', { name: 'Menu catatan Makan siang' }))
    expect(screen.getAllByRole('menuitem').map((m) => m.textContent)).toEqual(['Edit', 'Hapus'])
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

    await user.click(screen.getByRole('button', { name: 'Menu catatan Kopi' }))
    await user.click(screen.getByRole('menuitem', { name: 'Hapus' }))
    let dialog = screen.getByRole('dialog', { name: 'Hapus catatan?' })
    await user.click(within(dialog).getByRole('button', { name: 'Batal' }))
    expect(screen.getByRole('table')).toBeTruthy() // masih ada

    await user.click(screen.getByRole('button', { name: 'Menu catatan Kopi' }))
    await user.click(screen.getByRole('menuitem', { name: 'Hapus' }))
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

    await user.click(screen.getByRole('tab', { name: 'Anggota' }))
    await user.click(screen.getByRole('button', { name: 'Menu Ani' }))
    await user.click(screen.getByRole('menuitem', { name: 'Hapus' }))
    expect(screen.getByRole('alert').textContent).toContain('tidak bisa dihapus')
  })

  it('menambah anggota lewat modal: validasi inline lalu toast sukses', async () => {
    const user = userEvent.setup()
    await openCircle(user)
    await user.click(screen.getByRole('tab', { name: 'Anggota' }))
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
    await user.click(screen.getByRole('tab', { name: 'Anggota' }))

    await user.click(screen.getByRole('button', { name: 'Menu Citra' }))
    await user.click(screen.getByRole('menuitem', { name: 'Hapus' }))
    let dialog = screen.getByRole('dialog', { name: 'Hapus anggota?' })
    expect(dialog.textContent).toContain('Citra')
    await user.click(within(dialog).getByRole('button', { name: 'Batal' }))
    expect(screen.getByText('Citra')).toBeTruthy()

    await user.click(screen.getByRole('button', { name: 'Menu Citra' }))
    await user.click(screen.getByRole('menuitem', { name: 'Hapus' }))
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

  it('edit catatan lewat menu tiga titik', async () => {
    const user = userEvent.setup()
    await openCircle(user)
    await user.click(screen.getByRole('button', { name: 'Tambah catatan' }))
    const form = screen.getByRole('dialog')
    await pick(user, form, 'Peminjam (yang berhutang)', 'Ani')
    await pick(user, form, 'Pemberi pinjaman (yang dipiutangi)', 'Budi')
    await user.type(within(form).getByLabelText('Jumlah'), '1000')
    await user.type(within(form).getByLabelText('Keterangan'), 'Kopi')
    await user.click(within(form).getByRole('button', { name: 'Simpan' }))

    await user.click(screen.getByRole('button', { name: 'Menu catatan Kopi' }))
    await user.click(screen.getByRole('menuitem', { name: 'Edit' }))
    const edit = screen.getByRole('dialog', { name: 'Edit catatan' })
    const amount = within(edit).getByLabelText('Jumlah')
    await user.clear(amount)
    await user.type(amount, '2500')
    await user.click(within(edit).getByRole('button', { name: 'Simpan' }))
    expect(within(screen.getByRole('table')).getByText('Rp 2.500')).toBeTruthy()
    expect(screen.getByText('Catatan diperbarui')).toBeTruthy()
  })

  it('ubah nama anggota lewat menu tiga titik', async () => {
    const user = userEvent.setup()
    await openCircle(user)
    await user.click(screen.getByRole('tab', { name: 'Anggota' }))
    expect(screen.queryByRole('menuitem')).toBeNull()

    await user.click(screen.getByRole('button', { name: 'Menu Ani' }))
    await user.click(screen.getByRole('menuitem', { name: 'Ubah nama' }))
    const input = screen.getByLabelText('Nama baru Ani')
    await user.clear(input)
    await user.type(input, 'Anita')
    await user.click(screen.getByRole('button', { name: 'Simpan nama' }))
    expect(screen.getByText('Anita')).toBeTruthy()
    expect(screen.getByText('Nama anggota diubah')).toBeTruthy()
  })

  it('gradasi latar bersifat dekoratif: tidak bisa diklik dan disembunyikan dari pembaca layar', () => {
    render(<App />)
    const bg = screen.getByTestId('ambient-background')
    expect(bg.getAttribute('aria-hidden')).toBe('true')
    expect(bg.className).toContain('pointer-events-none')
  })

  it('ringkasan: riwayat dibatasi 5 terbaru, neraca di bawahnya, dan ada tautan ke semua riwayat', async () => {
    const user = userEvent.setup()
    saveCircle({
      ...circle,
      entries: Array.from({ length: 7 }, (_, i) => ({
        id: `e${i}`, type: 'debt' as const, from: 'a', to: 'b', amount: 1000 * (i + 1),
        note: `Catatan ${i + 1}`, date: `2026-01-0${i + 1}`,
      })),
    })
    await openCircle(user)

    expect(screen.getAllByText(/^Catatan \d ·/)).toHaveLength(5)
    expect(screen.getByText(/^Catatan 7 ·/)).toBeTruthy() // terbaru ada
    expect(screen.queryByText(/^Catatan 2 ·/)).toBeNull() // yang lama tersembunyi

    const riwayat = screen.getByRole('heading', { name: 'Riwayat catatan' })
    const neraca = screen.getByRole('heading', { name: 'Neraca' })
    expect(riwayat.compareDocumentPosition(neraca) & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy()

    await user.click(screen.getByRole('button', { name: 'Lihat semua riwayat (7)' }))
    expect(screen.getAllByText(/^Catatan \d ·/)).toHaveLength(7)
    expect(screen.getByRole('heading', { name: 'Semua riwayat catatan' })).toBeTruthy()
    expect(screen.queryByRole('heading', { name: 'Neraca' })).toBeNull()
  })

  it('tab Riwayat punya tombol tambah catatan; tautan lihat semua tidak muncul jika ≤ 5', async () => {
    const user = userEvent.setup()
    await openCircle(user)
    expect(screen.queryByRole('button', { name: /Lihat semua riwayat/ })).toBeNull()

    await user.click(screen.getByRole('tab', { name: 'Riwayat' }))
    await user.click(screen.getByRole('button', { name: 'Tambah catatan' }))
    const dialog = screen.getByRole('dialog', { name: 'Tambah catatan' })
    await pick(user, dialog, 'Peminjam (yang berhutang)', 'Ani')
    await pick(user, dialog, 'Pemberi pinjaman (yang dipiutangi)', 'Budi')
    await user.type(within(dialog).getByLabelText('Jumlah'), '7000')
    await user.type(within(dialog).getByLabelText('Keterangan'), 'Parkir')
    await user.click(within(dialog).getByRole('button', { name: 'Simpan' }))

    expect(screen.getByText(/^Parkir ·/)).toBeTruthy()
    expect(screen.getByText('Catatan ditambahkan')).toBeTruthy()
  })

  it('menampilkan watermark di footer', () => {
    render(<App />)
    expect(within(screen.getByRole('contentinfo')).getByText('Created by Bomsiwor')).toBeTruthy()
  })

  it('tab geser: ARIA, arah slide sesuai urutan, dan navigasi keyboard', async () => {
    const user = userEvent.setup()
    await openCircle(user)
    const tablist = screen.getByRole('tablist')
    const tab = (name: string) => within(tablist).getByRole('tab', { name })
    const selected = () =>
      within(tablist).getAllByRole('tab').find((t) => t.getAttribute('aria-selected') === 'true')?.textContent

    expect(selected()).toBe('Ringkasan')
    expect(screen.getByTestId('tab-indicator')).toBeTruthy()
    expect(screen.getByRole('tabpanel').className).not.toContain('animate-slide') // tanpa animasi saat pertama tampil

    await user.click(tab('Riwayat')) // maju → konten masuk dari kanan
    expect(selected()).toBe('Riwayat')
    expect(screen.getByRole('tabpanel').className).toContain('animate-slide-in-right')
    expect(screen.getByRole('tabpanel').getAttribute('aria-labelledby')).toBe(tab('Riwayat').id)

    await user.click(tab('Ringkasan')) // mundur → dari kiri
    expect(screen.getByRole('tabpanel').className).toContain('animate-slide-in-left')

    tab('Ringkasan').focus()
    await user.keyboard('{ArrowRight}')
    expect(selected()).toBe('Riwayat')
    expect(document.activeElement).toBe(tab('Riwayat'))
    await user.keyboard('{End}')
    expect(selected()).toBe('Anggota')
    await user.keyboard('{ArrowRight}') // berputar ke awal
    expect(selected()).toBe('Ringkasan')
    await user.keyboard('{ArrowLeft}') // berputar ke akhir
    expect(selected()).toBe('Anggota')
    await user.keyboard('{Home}')
    expect(selected()).toBe('Ringkasan')
  })

  it('empty state: label di atas tombol "Buat circle" yang ada di tengah, dengan ikon plus', async () => {
    localStorage.clear()
    const user = userEvent.setup()
    render(<App />)

    const empty = screen.getByTestId('empty-state')
    expect(empty.className).toContain('justify-center')
    expect(empty.className).toContain('items-center')
    const label = within(empty).getByText(/Belum ada circle/)
    const button = within(empty).getByRole('button', { name: 'Buat circle' })
    expect(label.compareDocumentPosition(button) & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy() // label di atas
    expect(button.querySelector('svg')).toBeTruthy() // ikon plus
    expect(button.firstElementChild?.tagName.toLowerCase()).toBe('svg') // sebelum teks

    await user.click(button)
    expect(screen.getByRole('dialog', { name: 'Buat circle' })).toBeTruthy()
  })

  it('tombol Buat circle tetap ber-ikon plus saat sudah ada circle, tanpa empty state', () => {
    render(<App />)
    expect(screen.queryByTestId('empty-state')).toBeNull()
    expect(screen.getByRole('button', { name: 'Buat circle' }).querySelector('svg')).toBeTruthy()
    // Induknya bukan kolom flex (yang akan meregangkan tombol selebar penuh).
    const parent = screen.getByRole('button', { name: 'Buat circle' }).parentElement!
    expect(parent.className).not.toContain('flex')
  })
})
