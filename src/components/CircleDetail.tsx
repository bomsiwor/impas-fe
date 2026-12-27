import { useMemo, useState } from 'react'
import { computeBalances, settle } from '../lib/ledger'
import type { Circle, Entry, EntryDraft, Transfer } from '../lib/types'
import { useCircleSessionContext } from '../store/useCircleSessionContext'
import { useCircles } from '../store/useCircles'
import { useToast } from '../store/useToast'
import { BalanceBars } from './BalanceBars'
import { ConfirmDialog } from './ConfirmDialog'
import { EntryForm } from './EntryForm'
import { EntryList } from './EntryList'
import { HistoryTab } from './HistoryTab'
import { MemberManager } from './MemberManager'
import { Modal } from './Modal'
import { PayDialog } from './PayDialog'
import { PresenceAvatars } from './PresenceAvatars'
import { SingleFieldDialog } from './SingleFieldDialog'
import { SettlementTable } from './SettlementTable'
import { ShareButton } from './ShareButton'
import { SlidingTabs, type TabItem } from './SlidingTabs'

type Tab = 'ringkasan' | 'riwayat' | 'anggota'

const TABS: TabItem<Tab>[] = [
  { id: 'ringkasan', label: 'Ringkasan' },
  { id: 'riwayat', label: 'Riwayat' },
  { id: 'anggota', label: 'Anggota' },
]

const SUMMARY_ENTRY_LIMIT = 5

const backButton = (onBack: () => void) => (
  <button onClick={onBack} className="mb-2 text-sm text-indigo-600 hover:underline dark:text-indigo-400">
    ← Semua circle
  </button>
)

/** Gerbang status: memuat, tidak ditemukan, gagal; selain itu menampilkan isi circle. */
export function CircleDetail({ onBack }: { onBack: () => void }) {
  const session = useCircleSessionContext()
  const { forget } = useCircles()

  if (session.status === 'loading') {
    return (
      <section>
        {backButton(onBack)}
        <p role="status" className="mt-6 flex items-center gap-2 text-sm text-slate-500">
          <span className="h-4 w-4 animate-spin rounded-full border-2 border-slate-300 border-t-indigo-600 motion-reduce:animate-none" />
          Memuat circle…
        </p>
      </section>
    )
  }

  if (session.status === 'notFound') {
    return (
      <section>
        {backButton(onBack)}
        <div className="mt-6 rounded-lg border border-slate-200 bg-surface p-5">
          <h2 className="font-semibold text-slate-900">Circle tidak ditemukan</h2>
          <p className="mt-1 text-sm text-slate-500">
            Linknya salah atau circle ini sudah dihapus oleh pembuatnya.
          </p>
          <button
            onClick={() => {
              forget(session.token)
              onBack()
            }}
            className="mt-4 rounded-lg bg-indigo-600 px-4 py-2 text-sm font-medium text-white hover:bg-indigo-700"
          >
            Keluarkan dari daftar
          </button>
        </div>
      </section>
    )
  }

  if (session.status === 'error' || !session.circle) {
    return (
      <section>
        {backButton(onBack)}
        <div className="mt-6 rounded-lg border border-slate-200 bg-surface p-5">
          <h2 className="font-semibold text-slate-900">Gagal memuat circle</h2>
          <p className="mt-1 text-sm text-slate-500">Periksa koneksi internetmu, lalu coba lagi.</p>
          <button
            onClick={() => void session.refresh()}
            className="mt-4 rounded-lg bg-indigo-600 px-4 py-2 text-sm font-medium text-white hover:bg-indigo-700"
          >
            Coba lagi
          </button>
        </div>
      </section>
    )
  }

  return <CircleContent circle={session.circle} onBack={onBack} />
}

function CircleContent({ circle, onBack }: { circle: Circle; onBack: () => void }) {
  const { actions, token, stale, refreshing, lastUpdated, refresh, viewers, me } = useCircleSessionContext()
  const toast = useToast()
  const [tab, setTab] = useState<Tab>('ringkasan')
  const [form, setForm] = useState<{ entry?: Entry } | null>(null)
  const [paying, setPaying] = useState<Transfer | null>(null)
  const [removing, setRemoving] = useState<Entry | null>(null)
  const [renaming, setRenaming] = useState(false)

  const names = useMemo(() => Object.fromEntries(circle.members.map((m) => [m.id, m.name])), [circle])
  const balances = useMemo(
    () => computeBalances(circle.members.map((m) => m.id), circle.entries),
    [circle],
  )
  const transfers = useMemo(() => settle(balances, names), [balances, names])

  const nameOf = (id: string) => names[id] ?? '?'
  const save = async (draft: EntryDraft) => {
    const editing = form?.entry
    const err = await (editing ? actions.updateEntry(editing.id, draft) : actions.addEntry(draft))
    if (!err) toast.success(editing ? 'Catatan diperbarui' : 'Catatan ditambahkan')
    return err
  }
  const pay = async (draft: EntryDraft) => {
    const err = await actions.addEntry(draft)
    if (!err) toast.success('Pelunasan dicatat')
    return err
  }
  const confirmRemove = async (e: Entry) => {
    const err = await actions.removeEntry(e.id)
    if (err) toast.error(err)
    else toast.success('Catatan dihapus')
    setRemoving(null)
  }

  const canAdd = circle.members.length >= 2
  const addButton = (
    <button disabled={!canAdd} onClick={() => setForm({})}
      className="rounded-lg bg-indigo-600 px-3 py-1.5 text-sm font-medium text-white hover:bg-indigo-700 disabled:opacity-40">
      Tambah catatan
    </button>
  )
  const addHint = !canAdd && (
    <p className="mb-3 text-sm text-slate-500">Tambahkan minimal 2 anggota di tab Anggota dulu.</p>
  )
  const updatedAt = lastUpdated?.toLocaleTimeString('id-ID', { hour: '2-digit', minute: '2-digit' })

  return (
    <section>
      {backButton(onBack)}
      <div className="mb-2 flex items-start justify-between gap-3">
        <div className="flex min-w-0 items-center gap-1">
          <h2 className="min-w-0 break-words text-xl font-semibold text-slate-900">{circle.name}</h2>
          <button onClick={() => setRenaming(true)} aria-label="Ubah nama circle"
            className="shrink-0 rounded-lg p-1.5 text-slate-500 hover:bg-slate-100 hover:text-slate-700">
            <svg width="16" height="16" viewBox="0 0 16 16" fill="none" stroke="currentColor" strokeWidth="1.6"
              strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
              <path d="M11 2.5l2.5 2.5L5.5 13l-3 .5.5-3L11 2.5z" />
            </svg>
          </button>
        </div>
        <PresenceAvatars viewers={viewers} meId={me.id} />
      </div>

      <div className="mb-2 flex flex-wrap items-center gap-2">
        <ShareButton token={token} name={circle.name} />
        <button
          onClick={() => void refresh()}
          disabled={refreshing}
          aria-label="Muat ulang"
          className="rounded-lg border border-slate-300 p-2 text-slate-600 hover:bg-slate-100 disabled:opacity-60"
        >
          <svg width="16" height="16" viewBox="0 0 16 16" fill="none" stroke="currentColor" strokeWidth="1.8"
            strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"
            className={refreshing ? 'animate-spin motion-reduce:animate-none' : ''}>
            <path d="M13.5 8a5.5 5.5 0 1 1-1.6-3.9M13.5 2.5v3h-3" />
          </svg>
        </button>
        {updatedAt && <span className="text-xs text-slate-500">Diperbarui {updatedAt}</span>}
      </div>
      <p className="mb-4 text-xs text-slate-500">
        Siapa pun yang punya link bisa melihat dan mengubah circle ini.
      </p>
      {stale && (
        <p role="status" className="mb-4 rounded-lg bg-amber-50 px-3 py-2 text-sm text-amber-800 dark:bg-amber-950 dark:text-amber-200">
          Gagal memperbarui. Menampilkan data terakhir.
        </p>
      )}

      <SlidingTabs tabs={TABS} value={tab} onChange={setTab}>
        {tab === 'anggota' && <MemberManager circle={circle} />}

        {tab === 'riwayat' && (
          <div>
            <div className="mb-3 flex items-center justify-between">
              <h3 className="font-semibold text-slate-900">Semua riwayat catatan</h3>
              {addButton}
            </div>
            {addHint}
            <HistoryTab entries={circle.entries} members={circle.members} nameOf={nameOf}
              onEdit={(e) => setForm({ entry: e })} onRemove={setRemoving} />
          </div>
        )}

        {tab === 'ringkasan' && (
          <div className="space-y-8">
            <div>
              <h3 className="mb-3 text-lg font-bold text-slate-900">Permutasi Bayar Hutang</h3>
              <SettlementTable transfers={transfers} nameOf={nameOf} onPay={setPaying} />
            </div>

            <div>
              <div className="mb-3 flex items-center justify-between">
                <h3 className="font-semibold text-slate-900">Riwayat catatan</h3>
                {addButton}
              </div>
              {addHint}
              <EntryList entries={circle.entries} limit={SUMMARY_ENTRY_LIMIT} nameOf={nameOf}
                onEdit={(e) => setForm({ entry: e })} onRemove={setRemoving} />
              {circle.entries.length > SUMMARY_ENTRY_LIMIT && (
                <button onClick={() => setTab('riwayat')}
                  className="mt-3 text-sm font-medium text-indigo-600 hover:underline dark:text-indigo-400">
                  Lihat semua riwayat ({circle.entries.length})
                </button>
              )}
            </div>

            <div>
              <h3 className="mb-3 font-semibold text-slate-900">Neraca</h3>
              <BalanceBars balances={balances} members={circle.members} />
            </div>
          </div>
        )}
      </SlidingTabs>

      {form && (
        <Modal title={form.entry ? 'Edit catatan' : 'Tambah catatan'} onClose={() => setForm(null)}>
          <EntryForm circle={circle} initial={form.entry} onSubmit={save} onClose={() => setForm(null)} />
        </Modal>
      )}
      {removing && (
        <ConfirmDialog
          title="Hapus catatan?"
          message={`Catatan "${removing.note}" akan dihapus dan saldo dihitung ulang.`}
          onClose={() => setRemoving(null)}
          onConfirm={() => confirmRemove(removing)}
        />
      )}
      {renaming && (
        <SingleFieldDialog
          title="Ubah nama circle" label="Nama circle" placeholder="mis. Geng Kantor" submitLabel="Simpan"
          initialValue={circle.name} onClose={() => setRenaming(false)}
          onSubmit={async (name) => {
            const err = await actions.renameCircle(name)
            if (!err) toast.success(`Nama circle diubah menjadi "${name.trim()}"`)
            return err
          }}
        />
      )}
      {paying && (
        <PayDialog transfer={paying} nameOf={nameOf} onSubmit={pay} onClose={() => setPaying(null)} />
      )}
    </section>
  )
}
