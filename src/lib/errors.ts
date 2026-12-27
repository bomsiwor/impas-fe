import { ApiError } from './api/types'

export function messageOf(e: unknown): string {
  if (e instanceof ApiError) return e.message
  return 'Terjadi kesalahan. Coba lagi.'
}
