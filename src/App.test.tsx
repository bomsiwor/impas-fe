import { cleanup, render, screen, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { afterEach, beforeEach, describe, expect, it } from 'vitest'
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
afterEach(cleanup)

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
    await user.selectOptions(within(dialog).getByLabelText('Peminjam (yang berhutang)'), 'Ani')
    await user.selectOptions(within(dialog).getByLabelText('Pemberi pinjaman (yang dipiutangi)'), 'Budi')
    await user.type(within(dialog).getByLabelText('Jumlah'), '50000')
    await user.type(within(dialog).getByLabelText('Keterangan'), 'Makan siang')
    await user.click(within(dialog).getByRole('button', { name: 'Simpan' }))

    expect(screen.queryByRole('dialog')).toBeNull()
    const table = screen.getByRole('table')
    expect(within(table).getByText('Ani')).toBeTruthy()
    expect(within(table).getByText('Budi')).toBeTruthy()
    expect(within(table).getByText('Rp 50.000')).toBeTruthy()

    await user.click(within(table).getByRole('button', { name: 'Bayar' }))
    const pay = screen.getByRole('dialog')
    expect((within(pay).getByLabelText('Nominal') as HTMLInputElement).value).toBe('50000')
    await user.click(within(pay).getByRole('button', { name: 'Simpan pelunasan' }))

    expect(screen.queryByRole('table')).toBeNull()
    expect(screen.getByText('Semua sudah impas.')).toBeTruthy()
    expect(screen.getByText(/Pelunasan/)).toBeTruthy()
  })

  it('patungan ke semua anggota menghasilkan dua baris pembayaran', async () => {
    const user = userEvent.setup()
    await openCircle(user)

    await user.click(screen.getByRole('button', { name: 'Tambah catatan' }))
    const dialog = screen.getByRole('dialog')
    await user.click(within(dialog).getByRole('button', { name: 'Patungan' }))
    await user.selectOptions(within(dialog).getByLabelText('Dibayar oleh'), 'Budi')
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
    await user.selectOptions(within(dialog).getByLabelText('Peminjam (yang berhutang)'), 'Citra')
    await user.selectOptions(within(dialog).getByLabelText('Pemberi pinjaman (yang dipiutangi)'), 'Ani')
    await user.type(within(dialog).getByLabelText('Jumlah'), '15000')
    await user.type(within(dialog).getByLabelText('Keterangan'), 'Kopi')
    await user.click(within(dialog).getByRole('button', { name: 'Simpan' }))

    cleanup()
    await openCircle(userEvent.setup())
    expect(within(screen.getByRole('table')).getByText('Rp 15.000')).toBeTruthy()
  })
})
