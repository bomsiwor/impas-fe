import { cleanup, render, screen, waitFor, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { afterEach, beforeEach, expect, vi } from 'vitest'
import App from '../App'
import { createMemoryApi } from '../lib/api/memoryApi'
import { addSaved, loadSaved, saveSaved } from '../lib/devices'
import { createMemoryRealtime } from '../lib/realtime/memoryRealtime'
import type { Viewer } from '../lib/viewer'
import type { Services } from '../store/servicesContext'

export type TestServices = Services & { api: ReturnType<typeof createMemoryApi> }
export type User = ReturnType<typeof userEvent.setup>

export const ME: Viewer = { id: 'me', name: 'Kucing Ceria', color: '#6366f1' }

export function makeServices(viewer: Viewer = ME): TestServices {
  return { api: createMemoryApi(), realtime: createMemoryRealtime(), viewer }
}

/** Buat circle di "server" memori dan (opsional) simpan token-nya di perangkat ini. */
export async function seedCircle(
  s: Services,
  opts: { name?: string; members?: string[]; saved?: boolean; admin?: boolean } = {},
) {
  const { name = 'Geng Kantor', members = ['Ani', 'Budi', 'Citra'], saved = true, admin = true } = opts
  const created = await s.api.createCircle(name)
  let snap = await s.api.getCircle(created.accessToken)
  for (const m of members) snap = await s.api.addMember(created.accessToken, m)
  if (saved) {
    saveSaved(
      addSaved(loadSaved(), { token: created.accessToken, adminToken: admin ? created.adminToken : undefined }),
    )
  }
  return { ...created, token: created.accessToken, circleId: created.id, ids: snap.members.map((m) => m.id) }
}

export function renderApp(s: Services, hash = '') {
  window.location.hash = hash
  return render(<App services={s} />)
}

/** Pasang di tiap file tes: bersihkan DOM, penyimpanan, hash, dan mock. */
export function setupCleanEnvironment() {
  beforeEach(() => {
    localStorage.clear()
    window.location.hash = ''
  })
  afterEach(() => {
    cleanup()
    document.documentElement.classList.remove('dark')
    vi.useRealTimers()
    vi.restoreAllMocks()
  })
}

export async function openCircle(user: User, name = 'Geng Kantor') {
  await user.click(await screen.findByRole('button', { name: new RegExp(`^${name}`) }))
  await screen.findByRole('heading', { name })
}

export async function pick(user: User, dialog: HTMLElement, group: string, name: string) {
  const g = within(dialog).getByRole('radiogroup', { name: group })
  await user.click(within(g).getByRole('radio', { name }))
}

/** Isi dan simpan form catatan hutang di dialog yang sedang terbuka. */
export async function submitDebt(
  user: User,
  opts: { from: string; to: string; amount: string; note: string },
) {
  const dialog = screen.getByRole('dialog')
  await pick(user, dialog, 'Peminjam (yang berhutang)', opts.from)
  await pick(user, dialog, 'Pemberi pinjaman (yang dipiutangi)', opts.to)
  await user.type(within(dialog).getByLabelText('Jumlah'), opts.amount)
  await user.type(within(dialog).getByLabelText('Keterangan'), opts.note)
  await user.click(within(dialog).getByRole('button', { name: 'Simpan' }))
}

/** Tambah satu catatan hutang lewat UI dari halaman circle. */
export async function addDebtViaUi(
  user: User,
  opts: { from: string; to: string; amount: string; note: string },
) {
  await user.click(screen.getByRole('button', { name: 'Tambah catatan' }))
  await submitDebt(user, opts)
  await waitFor(() => expect(screen.queryByRole('dialog')).toBeNull())
}

export { waitFor }
