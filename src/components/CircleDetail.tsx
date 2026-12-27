import { useMemo, useState } from 'react'
import { addEntry, removeEntry, updateEntry } from '../lib/circleOps'
import { computeBalances, settle } from '../lib/ledger'
import type { Entry, EntryDraft, Transfer } from '../lib/types'
import { useCircles } from '../store/useCircles'
import { BalanceBars } from './BalanceBars'
import { EntryForm } from './EntryForm'
import { EntryList } from './EntryList'
import { MemberManager } from './MemberManager'
import { Modal } from './Modal'
import { PayDialog } from './PayDialog'
import { SettlementTable } from './SettlementTable'

type Tab = 'ringkasan' | 'anggota'

export function CircleDetail({ circleId, onBack }: { circleId: string; onBack: () => void }) {
  const { circles, update } = useCircles()
  const circle = circles.find((c) => c.id === circleId)
  const [tab, setTab] = useState<Tab>('ringkasan')
  const [form, setForm] = useState<{ entry?: Entry } | null>(null)
  const [paying, setPaying] = useState<Transfer | null>(null)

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
  const save = (draft: EntryDraft) =>
    update(circle.id, (c) => (form?.entry ? updateEntry(c, form.entry.id, draft) : addEntry(c, draft)))
  const pay = (draft: EntryDraft) => update(circle.id, (c) => addEntry(c, draft))
  const remove = (e: Entry) => {
    if (window.confirm('Hapus catatan ini?')) update(circle.id, (c) => removeEntry(c, e.id))
  }
  const canAdd = circle.members.length >= 2

  return (
    <section>
      <button onClick={onBack} className="mb-2 text-sm text-indigo-600 hover:underline">← Semua circle</button>
      <h2 className="mb-4 text-xl font-semibold text-slate-900">{circle.name}</h2>

      <div className="mb-6 flex gap-2 border-b border-slate-200">
        {(['ringkasan', 'anggota'] as const).map((t) => (
          <button key={t} onClick={() => setTab(t)} aria-pressed={tab === t}
            className={`-mb-px border-b-2 px-3 py-2 text-sm font-medium capitalize ${
              tab === t ? 'border-indigo-600 text-indigo-600' : 'border-transparent text-slate-500'
            }`}>
            {t}
          </button>
        ))}
      </div>

      {tab === 'anggota' ? (
        <MemberManager circle={circle} />
      ) : (
        <div className="space-y-8">
          <div>
            <h3 className="mb-3 font-semibold text-slate-900">Neraca</h3>
            <BalanceBars balances={balances} members={circle.members} />
          </div>

          <div>
            <h3 className="mb-3 text-lg font-bold text-slate-900">Permutasi Bayar Hutang</h3>
            <SettlementTable transfers={transfers} nameOf={nameOf} onPay={setPaying} />
          </div>

          <div>
            <div className="mb-3 flex items-center justify-between">
              <h3 className="font-semibold text-slate-900">Riwayat catatan</h3>
              <button disabled={!canAdd} onClick={() => setForm({})}
                className="rounded-lg bg-indigo-600 px-3 py-1.5 text-sm font-medium text-white hover:bg-indigo-700 disabled:opacity-40">
                Tambah catatan
              </button>
            </div>
            {!canAdd && (
              <p className="mb-3 text-sm text-slate-500">Tambahkan minimal 2 anggota di tab Anggota dulu.</p>
            )}
            <EntryList entries={circle.entries} nameOf={nameOf} onEdit={(e) => setForm({ entry: e })} onRemove={remove} />
          </div>
        </div>
      )}

      {form && (
        <Modal title={form.entry ? 'Edit catatan' : 'Tambah catatan'} onClose={() => setForm(null)}>
          <EntryForm circle={circle} initial={form.entry} onSubmit={save} onClose={() => setForm(null)} />
        </Modal>
      )}
      {paying && (
        <PayDialog transfer={paying} nameOf={nameOf} onSubmit={pay} onClose={() => setPaying(null)} />
      )}
    </section>
  )
}
