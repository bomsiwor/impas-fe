import { screen, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { describe, expect, it } from 'vitest'
import { makeServices, openCircle, renderApp, seedCircle, setupCleanEnvironment } from './test/harness'

setupCleanEnvironment()

async function openHistory() {
  const user = userEvent.setup()
  const s = makeServices()
  const c = await seedCircle(s)
  const [ani, budi, citra] = c.ids
  const d = (from: string, to: string, amount: number, date: string, note: string) =>
    s.api.addEntry(c.token, { type: 'debt', from, to, amount, date, note })
  await d(ani, budi, 5000, '2026-01-10', 'Makan siang')
  await d(citra, budi, 20000, '2026-01-12', 'Bensin')
  await d(ani, citra, 9000, '2026-01-15', 'Kopi')
  renderApp(s)
  await openCircle(user)
  await user.click(screen.getByRole('tab', { name: 'Riwayat' }))
  return user
}

const notes = () => screen.queryAllByText(/^(Makan siang|Bensin|Kopi) ·/).map((n) => n.textContent!.split(' ·')[0])

describe('riwayat: cari, urutkan, filter', () => {
  it('awalnya terbaru dulu, tanpa panel filter dan tanpa ringkasan hasil', async () => {
    await openHistory()
    expect(notes()).toEqual(['Kopi', 'Bensin', 'Makan siang'])
    expect(screen.queryByLabelText('Kreditur (yang dipiutangi)')).toBeNull()
    expect(screen.queryByRole('status')).toBeNull()
  })

  it('search hanya di keterangan, dengan jumlah hasil dan reset', async () => {
    const user = await openHistory()
    await user.type(screen.getByRole('searchbox', { name: 'Cari keterangan' }), 'ben')
    expect(notes()).toEqual(['Bensin'])
    expect(screen.getByRole('status').textContent).toContain('1 dari 3 catatan')

    await user.clear(screen.getByRole('searchbox', { name: 'Cari keterangan' }))
    await user.type(screen.getByRole('searchbox', { name: 'Cari keterangan' }), 'Ani')
    expect(notes()).toEqual([])
    expect(screen.getByText('Tidak ada catatan yang cocok.')).toBeTruthy()

    await user.click(screen.getByRole('button', { name: 'Reset filter' }))
    expect(notes()).toHaveLength(3)
    expect((screen.getByRole('searchbox') as HTMLInputElement).value).toBe('')
  })

  it('sort tanggal dan nominal', async () => {
    const user = await openHistory()
    const sort = screen.getByRole('combobox', { name: 'Urutkan' })
    await user.selectOptions(sort, 'Terlama')
    expect(notes()).toEqual(['Makan siang', 'Bensin', 'Kopi'])
    await user.selectOptions(sort, 'Nominal terbesar')
    expect(notes()).toEqual(['Bensin', 'Kopi', 'Makan siang'])
    await user.selectOptions(sort, 'Nominal terkecil')
    expect(notes()).toEqual(['Makan siang', 'Kopi', 'Bensin'])
  })

  it('filter lewat modal: perubahan langsung berlaku, setelah ditutup hanya info filter yang tampil', async () => {
    const user = await openHistory()
    await user.click(screen.getByRole('button', { name: 'Filter' }))
    const dialog = screen.getByRole('dialog', { name: 'Filter riwayat' })

    await user.click(within(within(dialog).getByRole('group', { name: 'Kreditur (yang dipiutangi)' })).getByRole('checkbox', { name: 'Budi' }))
    expect(notes()).toEqual(['Bensin', 'Makan siang'])
    await user.click(within(within(dialog).getByRole('group', { name: 'Debitur (yang berhutang)' })).getByRole('checkbox', { name: 'Ani' }))
    expect(notes()).toEqual(['Makan siang'])
    await user.type(within(dialog).getByLabelText('Dari tanggal'), '2026-01-01')
    await user.type(within(dialog).getByLabelText('Sampai tanggal'), '2026-01-31')

    await user.click(within(dialog).getByRole('button', { name: 'Selesai' }))
    expect(screen.queryByRole('dialog')).toBeNull()
    expect(screen.queryByRole('checkbox')).toBeNull() // kontrol filter tidak tampil lagi
    const info = within(screen.getByRole('list', { name: 'Filter aktif' }))
    expect(info.getByText('Kreditur: Budi')).toBeTruthy()
    expect(info.getByText('Debitur: Ani')).toBeTruthy()
    expect(info.getByText(/^Tanggal: 1 Jan 2026 – 31 Jan 2026$/)).toBeTruthy()
    expect(screen.getByRole('button', { name: 'Filter (3)' })).toBeTruthy()
    expect(notes()).toEqual(['Makan siang'])
  })

  it('chip bisa dihapus satu per satu dan Reset di modal membersihkan semuanya', async () => {
    const user = await openHistory()
    await user.click(screen.getByRole('button', { name: 'Filter' }))
    let dialog = screen.getByRole('dialog', { name: 'Filter riwayat' })
    await user.click(within(within(dialog).getByRole('group', { name: 'Kreditur (yang dipiutangi)' })).getByRole('checkbox', { name: 'Budi' }))
    await user.type(within(dialog).getByLabelText('Dari tanggal'), '2026-01-12')
    await user.click(within(dialog).getByRole('button', { name: 'Selesai' }))
    expect(notes()).toEqual(['Bensin'])
    expect(screen.getByText('Tanggal: Dari 12 Jan 2026')).toBeTruthy()

    await user.click(screen.getByRole('button', { name: 'Hapus filter Tanggal: Dari 12 Jan 2026' }))
    expect(notes()).toEqual(['Bensin', 'Makan siang'])
    expect(screen.queryByText(/^Tanggal:/)).toBeNull()

    await user.click(screen.getByRole('button', { name: 'Filter (1)' }))
    dialog = screen.getByRole('dialog', { name: 'Filter riwayat' })
    await user.click(within(dialog).getByRole('button', { name: 'Reset' }))
    expect(notes()).toHaveLength(3)
    expect(screen.queryByRole('list', { name: 'Filter aktif' })).toBeNull()
  })

  it('Escape menutup modal tanpa menghapus filter', async () => {
    const user = await openHistory()
    await user.click(screen.getByRole('button', { name: 'Filter' }))
    await user.click(within(screen.getByRole('group', { name: 'Debitur (yang berhutang)' })).getByRole('checkbox', { name: 'Citra' }))
    await user.keyboard('{Escape}')
    expect(screen.queryByRole('dialog')).toBeNull()
    expect(notes()).toEqual(['Bensin'])
  })
})
