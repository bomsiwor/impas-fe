export type Member = { id: string; name: string }

export type DebtEntry = {
  id: string
  type: 'debt'
  from: string // yang berhutang (member id)
  to: string // yang dipiutangi (member id)
  amount: number // integer Rupiah
  note: string
  date: string // YYYY-MM-DD
  /** true jika ini pelunasan: `to` adalah pembayar, `from` penerima. */
  isPayment?: boolean
}

export type SplitEntry = {
  id: string
  type: 'split'
  payer: string
  total: number
  participants: string[]
  note: string
  date: string
}

export type Entry = DebtEntry | SplitEntry
export type DebtDraft = Omit<DebtEntry, 'id'>
export type SplitDraft = Omit<SplitEntry, 'id'>
export type EntryDraft = DebtDraft | SplitDraft

export type Circle = { id: string; name: string; members: Member[]; entries: Entry[] }

export type Transfer = { from: string; to: string; amount: number }
