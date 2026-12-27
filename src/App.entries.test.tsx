import { screen, waitFor, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { describe, expect, it, vi } from 'vitest'
import {
  addDebtViaUi, makeServices, openCircle, pick, renderApp, seedCircle, submitDebt, setupCleanEnvironment,
} from './test/harness'

setupCleanEnvironment()

async function open(opts: Parameters<typeof seedCircle>[1] = {}) {
  const user = userEvent.setup()
  const s = makeServices()
  const c = await seedCircle(s, opts)
  renderApp(s)
  await openCircle(user)
  return { user, s, c }
}

describe('catatan', () => {
  it('hutang baru muncul di Permutasi Bayar Hutang, lalu bisa dilunasi', async () => {
    const { user, s, c } = await open()
    await user.click(screen.getByRole('button', { name: 'Tambah catatan' }))
    await submitDebt(user, { from: 'Ani', to: 'Budi', amount: '50000', note: 'Makan siang' })

    expect(await screen.findByText('Catatan ditambahkan')).toBeTruthy()
    expect(screen.queryByRole('dialog')).toBeNull()
    const table = await screen.findByRole('table')
    expect(within(table).getByText('Ani')).toBeTruthy()
    expect(within(table).getByText('Budi')).toBeTruthy()
    expect(within(table).getByText('Rp 50.000')).toBeTruthy()
    expect((await s.api.getCircle(c.token)).entries).toHaveLength(1) // tersimpan di server

    await user.click(within(table).getByRole('button', { name: 'Bayar' }))
    const pay = screen.getByRole('dialog')
    expect((within(pay).getByLabelText('Nominal') as HTMLInputElement).value).toBe('Rp 50.000')
    await user.click(within(pay).getByRole('button', { name: 'Simpan pelunasan' }))

    await waitFor(() => expect(screen.queryByRole('table')).toBeNull())
    expect(await screen.findByText('Pelunasan dicatat')).toBeTruthy()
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
    const { user } = await open()
    await user.click(screen.getByRole('button', { name: 'Tambah catatan' }))
    const dialog = screen.getByRole('dialog')
    await user.click(within(dialog).getByRole('button', { name: 'Patungan' }))
    await pick(user, dialog, 'Dibayar oleh', 'Budi')
    await user.type(within(dialog).getByLabelText('Total'), '90000')
    await user.click(within(dialog).getByRole('button', { name: 'Pilih semua' }))
    await user.type(within(dialog).getByLabelText('Keterangan'), 'Taksi online')
    await user.click(within(dialog).getByRole('button', { name: 'Simpan' }))

    const rows = within(await screen.findByRole('table')).getAllByRole('row')
    expect(rows).toHaveLength(3) // header + Ani→Budi + Citra→Budi
    const text = rows.map((r) => r.textContent).join('|').replace(/\s/g, ' ')
    expect(text).toContain('Ani')
    expect(text).toContain('Citra')
    expect(text).toContain('Rp 30.000')
  })

  it('error validasi tampil inline dan tidak menutup form', async () => {
    const { user } = await open()
    await user.click(screen.getByRole('button', { name: 'Tambah catatan' }))
    const dialog = screen.getByRole('dialog')
    await user.click(within(dialog).getByRole('button', { name: 'Simpan' }))
    expect((await within(dialog).findByRole('alert')).textContent).toMatch(/Keterangan/)
    expect(screen.getByRole('dialog')).toBeTruthy()
  })

  it('error dari server tampil inline dan tombol simpan aktif lagi', async () => {
    const { user, s } = await open()
    await user.click(screen.getByRole('button', { name: 'Tambah catatan' }))
    s.api.failNext() // request berikutnya gagal (mis. koneksi putus)
    await submitDebt(user, { from: 'Ani', to: 'Budi', amount: '1000', note: 'Kopi' })
    const dialog = screen.getByRole('dialog')
    expect((await within(dialog).findByRole('alert')).textContent).toMatch(/koneksi/i)
    expect((within(dialog).getByRole('button', { name: 'Simpan' }) as HTMLButtonElement).disabled).toBe(false)

    await user.click(within(dialog).getByRole('button', { name: 'Simpan' })) // coba lagi: berhasil
    await waitFor(() => expect(screen.queryByRole('dialog')).toBeNull())
    expect(await screen.findByRole('table')).toBeTruthy()
  })

  it('tombol simpan nonaktif selama menyimpan', async () => {
    const { user, s } = await open()
    let release!: () => void
    const gate = new Promise<void>((r) => (release = r))
    const original = s.api.addEntry
    s.api.addEntry = async (...args) => {
      await gate
      return original(...args)
    }
    await user.click(screen.getByRole('button', { name: 'Tambah catatan' }))
    await submitDebt(user, { from: 'Ani', to: 'Budi', amount: '1000', note: 'Kopi' })
    const button = within(screen.getByRole('dialog')).getByRole('button', { name: 'Menyimpan…' }) as HTMLButtonElement
    expect(button.disabled).toBe(true)
    release()
    await waitFor(() => expect(screen.queryByRole('dialog')).toBeNull())
  })

  it('memilih orang yang sama di dua peran mengosongkan peran sebelumnya', async () => {
    const { user } = await open()
    await user.click(screen.getByRole('button', { name: 'Tambah catatan' }))
    const dialog = screen.getByRole('dialog')
    await pick(user, dialog, 'Peminjam (yang berhutang)', 'Ani')
    await pick(user, dialog, 'Pemberi pinjaman (yang dipiutangi)', 'Ani')
    const borrower = within(dialog).getByRole('radiogroup', { name: 'Peminjam (yang berhutang)' })
    const lender = within(dialog).getByRole('radiogroup', { name: 'Pemberi pinjaman (yang dipiutangi)' })
    expect(within(borrower).getByRole('radio', { name: 'Ani' }).getAttribute('aria-checked')).toBe('false')
    expect(within(lender).getByRole('radio', { name: 'Ani' }).getAttribute('aria-checked')).toBe('true')
  })

  it('catatan bertahan setelah membuka ulang aplikasi (data ada di server)', async () => {
    const { user, s } = await open()
    await addDebtViaUi(user, { from: 'Citra', to: 'Ani', amount: '15000', note: 'Kopi' })
    await screen.findByRole('table')

    document.body.innerHTML = ''
    const again = userEvent.setup()
    renderApp(s)
    await openCircle(again)
    expect(within(await screen.findByRole('table')).getByText('Rp 15.000')).toBeTruthy()
  })

  it('hapus catatan memakai modal konfirmasi, bukan dialog bawaan browser', async () => {
    const { user, s, c } = await open()
    const confirm = vi.spyOn(window, 'confirm')
    await addDebtViaUi(user, { from: 'Ani', to: 'Budi', amount: '1000', note: 'Kopi' })
    await screen.findByRole('table')

    await user.click(screen.getByRole('button', { name: 'Menu catatan Kopi' }))
    await user.click(screen.getByRole('menuitem', { name: 'Hapus' }))
    let dialog = screen.getByRole('dialog', { name: 'Hapus catatan?' })
    await user.click(within(dialog).getByRole('button', { name: 'Batal' }))
    expect(screen.getByRole('table')).toBeTruthy() // masih ada

    await user.click(screen.getByRole('button', { name: 'Menu catatan Kopi' }))
    await user.click(screen.getByRole('menuitem', { name: 'Hapus' }))
    dialog = screen.getByRole('dialog', { name: 'Hapus catatan?' })
    await user.click(within(dialog).getByRole('button', { name: 'Hapus' }))
    await waitFor(() => expect(screen.queryByRole('table')).toBeNull())
    expect(await screen.findByText('Catatan dihapus')).toBeTruthy()
    expect((await s.api.getCircle(c.token)).entries).toEqual([])
    expect(confirm).not.toHaveBeenCalled()
  })

  it('edit catatan lewat menu tiga titik', async () => {
    const { user } = await open()
    await addDebtViaUi(user, { from: 'Ani', to: 'Budi', amount: '1000', note: 'Kopi' })
    await screen.findByRole('table')

    await user.click(screen.getByRole('button', { name: 'Menu catatan Kopi' }))
    await user.click(screen.getByRole('menuitem', { name: 'Edit' }))
    const edit = screen.getByRole('dialog', { name: 'Edit catatan' })
    const amount = within(edit).getByLabelText('Jumlah')
    await user.clear(amount)
    await user.type(amount, '2500')
    await user.click(within(edit).getByRole('button', { name: 'Simpan' }))
    expect(await within(await screen.findByRole('table')).findByText('Rp 2.500')).toBeTruthy()
    expect(await screen.findByText('Catatan diperbarui')).toBeTruthy()
  })
})

describe('ringkasan dan riwayat', () => {
  async function openWithEntries(n: number) {
    const user = userEvent.setup()
    const s = makeServices()
    const c = await seedCircle(s)
    for (let i = 1; i <= n; i++) {
      await s.api.addEntry(c.token, {
        type: 'debt', from: c.ids[0], to: c.ids[1], amount: 1000 * i, note: `Catatan ${i}`, date: `2026-01-0${i}`,
      })
    }
    renderApp(s)
    await openCircle(user)
    return user
  }

  it('riwayat dibatasi 5 terbaru, neraca di bawahnya, dan ada tautan ke semua riwayat', async () => {
    const user = await openWithEntries(7)
    expect(await screen.findAllByText(/^Catatan \d ·/)).toHaveLength(5)
    expect(screen.getByText(/^Catatan 7 ·/)).toBeTruthy() // terbaru ada
    expect(screen.queryByText(/^Catatan 2 ·/)).toBeNull() // yang lama tersembunyi

    const riwayat = screen.getByRole('heading', { name: 'Riwayat catatan' })
    const neraca = screen.getByRole('heading', { name: 'Neraca' })
    expect(riwayat.compareDocumentPosition(neraca) & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy()

    await user.click(screen.getByRole('button', { name: 'Lihat semua riwayat (7)' }))
    expect(await screen.findAllByText(/^Catatan \d ·/)).toHaveLength(7)
    expect(screen.getByRole('heading', { name: 'Semua riwayat catatan' })).toBeTruthy()
    expect(screen.queryByRole('heading', { name: 'Neraca' })).toBeNull()
  })

  it('tab Riwayat punya tombol tambah catatan; tautan lihat semua tidak muncul jika ≤ 5', async () => {
    const user = await openWithEntries(0)
    expect(screen.queryByRole('button', { name: /Lihat semua riwayat/ })).toBeNull()

    await user.click(screen.getByRole('tab', { name: 'Riwayat' }))
    await user.click(screen.getByRole('button', { name: 'Tambah catatan' }))
    await submitDebt(user, { from: 'Ani', to: 'Budi', amount: '7000', note: 'Parkir' })
    expect(await screen.findByText(/^Parkir ·/)).toBeTruthy()
    expect(await screen.findByText('Catatan ditambahkan')).toBeTruthy()
  })
})
