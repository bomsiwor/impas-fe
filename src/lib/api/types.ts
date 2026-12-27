import type { Circle, EntryDraft } from '../types'

export type ApiErrorCode = 'not_found' | 'invalid' | 'rate_limited' | 'network'

export class ApiError extends Error {
  code: ApiErrorCode
  constructor(code: ApiErrorCode, message: string) {
    super(message)
    this.code = code
  }
}

export type CreatedCircle = { id: string; accessToken: string; adminToken: string }

export type CircleSummary = { token: string; id: string; name: string; memberCount: number }

/**
 * Semua method mutasi mengembalikan snapshot circle terbaru. Token salah atau circle
 * terhapus → ApiError('not_found'); input tidak valid → ApiError('invalid', pesan).
 */
export interface CircleApi {
  createCircle(name: string): Promise<CreatedCircle>
  getCircle(token: string): Promise<Circle>
  listCircles(tokens: string[]): Promise<CircleSummary[]>
  renameCircle(token: string, name: string): Promise<Circle>
  addMember(token: string, name: string): Promise<Circle>
  renameMember(token: string, memberId: string, name: string): Promise<Circle>
  removeMember(token: string, memberId: string): Promise<Circle>
  addEntry(token: string, draft: EntryDraft): Promise<Circle>
  updateEntry(token: string, entryId: string, draft: EntryDraft): Promise<Circle>
  removeEntry(token: string, entryId: string): Promise<Circle>
  deleteCircle(adminToken: string): Promise<void>
}
