import { screen, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { describe, expect, it } from 'vitest'
import { makeServices, openCircle, renderApp, seedCircle, setupCleanEnvironment } from './test/harness'

setupCleanEnvironment()

async function open() {
  const user = userEvent.setup()
  const s = makeServices()
  const c = await seedCircle(s)
  renderApp(s)
  await openCircle(user)
  return { user, s, c }
}

describe('input nominal Rupiah', () => {
  it('tampil sebagai Rp dengan pemisah ribuan selagi diketik; huruf dan simbol diabaikan', async () => {
    const { user } = await open()
    await user.click(screen.getByRole('button', { name: 'Tambah catatan' }))
    const input = within(screen.getByRole('dialog')).getByLabelText('Jumlah') as HTMLInputElement
    expect(input.type).toBe('text')
    expect(input.inputMode).toBe('numeric')
    await user.type(input, '12a3,4.5e6')
    expect(input.value).toBe('Rp 123.456')
    await user.clear(input)
    expect(input.value).toBe('')
    await user.type(input, '0075000')
    expect(input.value).toBe('Rp 75.000')
  })

  it('mengedit di tengah angka mempertahankan posisi kursor', async () => {
    const { user } = await open()
    await user.click(screen.getByRole('button', { name: 'Tambah catatan' }))
    const input = within(screen.getByRole('dialog')).getByLabelText('Jumlah') as HTMLInputElement
    await user.type(input, '1000')
    expect(input.value).toBe('Rp 1.000')
    // Sisipkan "5" setelah angka pertama: 1|.000 → 15.000, kursor tepat setelah "5".
    input.setSelectionRange(4, 4)
    await user.keyboard('5')
    expect(input.value).toBe('Rp 15.000')
    expect(input.selectionStart).toBe(5)
  })

  it('catatan tersimpan dengan angka murni dan tampil sebagai Rupiah', async () => {
    const { user, s, c } = await open()
    await user.click(screen.getByRole('button', { name: 'Tambah catatan' }))
    const dialog = screen.getByRole('dialog')
    const pick = async (group: string, name: string) =>
      user.click(within(within(dialog).getByRole('radiogroup', { name: group })).getByRole('radio', { name }))
    await pick('Peminjam (yang berhutang)', 'Ani')
    await pick('Pemberi pinjaman (yang dipiutangi)', 'Budi')
    await user.type(within(dialog).getByLabelText('Jumlah'), '1250000')
    await user.type(within(dialog).getByLabelText('Keterangan'), 'Sewa')
    await user.click(within(dialog).getByRole('button', { name: 'Simpan' }))
    expect(await screen.findByText(/Ani berhutang Rp\s?1\.250\.000 ke Budi/)).toBeTruthy()
    expect((await s.api.getCircle(c.token)).entries[0]).toMatchObject({ amount: 1250000 })
  })

  it('dialog Bayar memakai format yang sama dan menolak nominal di atas maksimal', async () => {
    const { user, s, c } = await open()
    await s.api.addEntry(c.token, { type: 'debt', from: c.ids[0], to: c.ids[1], amount: 50000, date: '2026-01-01', note: 'x' })
    await user.click(screen.getByRole('button', { name: 'Muat ulang' }))
    await user.click(await screen.findByRole('button', { name: 'Bayar' }))
    const dialog = screen.getByRole('dialog', { name: 'Bayar hutang' })
    const input = within(dialog).getByLabelText('Nominal') as HTMLInputElement
    expect(input.value).toBe('Rp 50.000')
    await user.clear(input)
    await user.type(input, '60000')
    expect(input.value).toBe('Rp 60.000')
    await user.click(within(dialog).getByRole('button', { name: 'Simpan pelunasan' }))
    expect((await within(dialog).findByRole('alert')).textContent).toMatch(/Nominal harus antara Rp\s?1 dan Rp\s?50\.000/)
  })
})

describe('ubah nama circle dari halaman detail', () => {
  it('tombol pensil di sebelah nama membuka dialog terisi nama lama; hasil langsung tampil di judul', async () => {
    const { user, s, c } = await open()
    const heading = screen.getByRole('heading', { name: 'Geng Kantor' })
    const edit = screen.getByRole('button', { name: 'Ubah nama circle' })
    expect(heading.parentElement?.contains(edit)).toBe(true) // bersebelahan dalam satu kelompok

    await user.click(edit)
    const dialog = screen.getByRole('dialog', { name: 'Ubah nama circle' })
    const input = within(dialog).getByLabelText('Nama circle') as HTMLInputElement
    expect(input.value).toBe('Geng Kantor')
    await user.clear(input)
    await user.click(within(dialog).getByRole('button', { name: 'Simpan' }))
    expect((await within(dialog).findByRole('alert')).textContent).toBe('Nama circle wajib diisi')

    await user.type(input, 'Geng Baru')
    await user.click(within(dialog).getByRole('button', { name: 'Simpan' }))
    expect(await screen.findByRole('heading', { name: 'Geng Baru' })).toBeTruthy()
    expect(await screen.findByText('Nama circle diubah menjadi "Geng Baru"')).toBeTruthy()
    expect((await s.api.getCircle(c.token)).name).toBe('Geng Baru')
  })
})
