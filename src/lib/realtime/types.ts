import type { Viewer } from '../viewer'

export type RealtimeHandlers = {
  /** Daftar orang yang sedang membuka circle (sudah dideduplikasi per perangkat). */
  onViewers: (viewers: Viewer[]) => void
  /** Anggota lain menyimpan perubahan: ambil ulang data. */
  onChanged: () => void
}

export type RealtimeSession = {
  /** Beri tahu anggota lain bahwa ada perubahan (tidak dikirim ke diri sendiri). */
  notifyChanged: () => void
  leave: () => void
}

export interface CircleRealtime {
  join(circleId: string, me: Viewer, handlers: RealtimeHandlers): RealtimeSession
}
