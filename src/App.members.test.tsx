import { screen, waitFor, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { describe, expect, it } from 'vitest'
import { addDebtViaUi, makeServices, openCircle, renderApp, seedCircle, setupCleanEnvironment } from './test/harness'

setupCleanEnvironment()

async function openMembers() {
  const user = userEvent.setup()
  const s = makeServices()
  const c = await seedCircle(s)
  renderApp(s)
  await openCircle(user)
  await user.click(screen.getByRole('tab', { name: 'Anggota' }))
  return { user, s, c }
}

describe('anggota', () => {
  it('menambah anggota lewat modal: validasi inline lalu toast sukses', async () => {
    const { user, s, c } = await openMembers()
    expect(screen.queryByLabelText('Nama anggota')).toBeNull() // tidak ada form inline

    await user.click(screen.getByRole('button', { name: 'Tambah anggota' }))
    const dialog = screen.getByRole('dialog', { name: 'Tambah anggota' })
    await user.click(within(dialog).getByRole('button', { name: 'Simpan' }))
    expect((await within(dialog).findByRole('alert')).textContent).toMatch(/wajib/)

    await user.type(within(dialog).getByLabelText('Nama anggota'), 'ani')
    await user.click(within(dialog).getByRole('button', { name: 'Simpan' }))
    await waitFor(() => expect(within(dialog).getByRole('alert').textContent).toMatch(/sudah ada/))

    await user.clear(within(dialog).getByLabelText('Nama anggota'))
    await user.type(within(dialog).getByLabelText('Nama anggota'), 'Dedi')
    await user.click(within(dialog).getByRole('button', { name: 'Simpan' }))
    await waitFor(() => expect(screen.queryByRole('dialog')).toBeNull())
    expect(await screen.findByText('Dedi')).toBeTruthy()
    expect(await screen.findByText('Anggota "Dedi" ditambahkan')).toBeTruthy()
    expect((await s.api.getCircle(c.token)).members.map((m) => m.name)).toContain('Dedi')
  })

  it('toast error saat menghapus anggota yang punya catatan', async () => {
    const { user } = await openMembers()
    await user.click(screen.getByRole('tab', { name: 'Riwayat' }))
    await addDebtViaUi(user, { from: 'Ani', to: 'Budi', amount: '1000', note: 'Kopi' })
    await user.click(screen.getByRole('tab', { name: 'Anggota' }))

    await user.click(screen.getByRole('button', { name: 'Menu Ani' }))
    await user.click(screen.getByRole('menuitem', { name: 'Hapus' }))
    expect((await screen.findByRole('alert')).textContent).toContain('tidak bisa dihapus')
    expect(screen.queryByRole('dialog')).toBeNull() // tanpa modal konfirmasi
  })

  it('hapus anggota tanpa catatan butuh konfirmasi lewat modal (soft delete)', async () => {
    const { user, s, c } = await openMembers()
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
    await waitFor(() => expect(screen.queryByText('Citra')).toBeNull())
    expect(await screen.findByText('Anggota "Citra" dihapus')).toBeTruthy()
    expect((await s.api.getCircle(c.token)).members.map((m) => m.name)).toEqual(['Ani', 'Budi'])
  })

  it('ubah nama anggota lewat menu tiga titik', async () => {
    const { user } = await openMembers()
    expect(screen.queryByRole('menuitem')).toBeNull()

    await user.click(screen.getByRole('button', { name: 'Menu Ani' }))
    await user.click(screen.getByRole('menuitem', { name: 'Ubah nama' }))
    const input = screen.getByLabelText('Nama baru Ani')
    await user.clear(input)
    await user.type(input, 'Anita')
    await user.click(screen.getByRole('button', { name: 'Simpan nama' }))
    expect(await screen.findByText('Anita')).toBeTruthy()
    expect(await screen.findByText('Nama anggota diubah')).toBeTruthy()
  })

  it('ubah nama yang bentrok menampilkan toast error dan tetap di mode edit', async () => {
    const { user } = await openMembers()
    await user.click(screen.getByRole('button', { name: 'Menu Ani' }))
    await user.click(screen.getByRole('menuitem', { name: 'Ubah nama' }))
    const input = screen.getByLabelText('Nama baru Ani')
    await user.clear(input)
    await user.type(input, 'budi')
    await user.click(screen.getByRole('button', { name: 'Simpan nama' }))
    expect((await screen.findByRole('alert')).textContent).toContain('sudah ada')
    expect(screen.getByLabelText('Nama baru Ani')).toBeTruthy()
  })
})
