import { useMemo, useState } from 'react'
import { addEntry, removeEntry, updateEntry } from '../lib/circleOps'
import { computeBalances, settle } from '../lib/ledger'
import type { Circle, Entry, EntryDraft, Transfer } from '../lib/types'
import { useCircles } from '../store/useCircles'
import { useToast } from '../store/useToast'
import { BalanceBars } from './BalanceBars'
import { ConfirmDialog } from './ConfirmDialog'
import { EntryForm } from './EntryForm'
import { EntryList } from './EntryList'
import { MemberManager } from './MemberManager'
import { Modal } from './Modal'
import { PayDialog } from './PayDialog'
import { SettlementTable } from './SettlementTable'

type Tab = 'ringkasan' | 'riwayat' | 'anggota'

const SUMMARY_ENTRY_LIMIT = 5

export function CircleDetail({ circleId, onBack }: { circleId: string; onBack: () => void }) {
  const { circles, update } = useCircles()
  const toast = useToast()
  const circle = circles.find((c) => c.id === circleId)
  const [tab, setTab] = useState<Tab>('ringkasan')
  const [form, setForm] = useState<{ entry?: Entry } | null>(null)
  const [paying, setPaying] = useState<Transfer | null>(null)
  const [removing, setRemoving] = useState<Entry | null>(null)

  const names = useMemo(
    () => Object.fromEntries((circle?.members ?? []).map((m) => [m.id, m.name])),
    [circle],
  )
  const balances = useMemo(
    () => (circle ? computeBalances(circle.members.map((m) => m.id), circle.entries) : {}),
    [circle],
  )
  const transfers = useMemo(() => settle(balances, names), [balances, names])

  if (!circle) return null
  const nameOf = (id: string) => names[id] ?? '?'
  const run = (fn: (c: Circle) => Circle, okMessage: string) => {
    const err = update(circle.id, fn)
    if (!err) toast.success(okMessage)
    return err
  }
  const save = (draft: EntryDraft) =>
    run(
      (c) => (form?.entry ? updateEntry(c, form.entry.id, draft) : addEntry(c, draft)),
      form?.entry ? 'Catatan diperbarui' : 'Catatan ditambahkan',
    )
  const pay = (draft: EntryDraft) => run((c) => addEntry(c, draft), 'Pelunasan dicatat')
  const confirmRemove = (e: Entry) => {
    const err = run((c) => removeEntry(c, e.id), 'Catatan dihapus')
    if (err) toast.error(err)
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

  return (
    <section>
      <button onClick={onBack} className="mb-2 text-sm text-indigo-600 dark:text-indigo-400 hover:underline">← Semua circle</button>
      <h2 className="mb-4 text-xl font-semibold text-slate-900">{circle.name}</h2>

      <div className="mb-6 flex gap-2 border-b border-slate-200">
        {(['ringkasan', 'riwayat', 'anggota'] as const).map((t) => (
          <button key={t} onClick={() => setTab(t)} aria-pressed={tab === t}
            className={`-mb-px border-b-2 px-3 py-2 text-sm font-medium capitalize ${
              tab === t ? 'border-indigo-600 text-indigo-600 dark:text-indigo-400' : 'border-transparent text-slate-500'
            }`}>
            {t}
          </button>
        ))}
      </div>

      {tab === 'anggota' && <MemberManager circle={circle} />}

      {tab === 'riwayat' && (
        <div>
          <div className="mb-3 flex items-center justify-between">
            <h3 className="font-semibold text-slate-900">Semua riwayat catatan</h3>
            {addButton}
          </div>
          {addHint}
          <EntryList entries={circle.entries} nameOf={nameOf} onEdit={(e) => setForm({ entry: e })} onRemove={setRemoving} />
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
      {paying && (
        <PayDialog transfer={paying} nameOf={nameOf} onSubmit={pay} onClose={() => setPaying(null)} />
      )}
    </section>
  )
}
