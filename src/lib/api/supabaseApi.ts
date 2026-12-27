import type { SupabaseClient } from '@supabase/supabase-js'
import type { Circle, EntryDraft } from '../types'
import { ApiError, type CircleApi, type CircleSummary, type CreatedCircle } from './types'

type RpcError = { message?: string; code?: string } | null

/** Pesan dari fungsi SQL berbentuk "not_found" atau "invalid: <pesan>". */
function toApiError(error: NonNullable<RpcError>): ApiError {
  const msg = error.message ?? ''
  // PT404 = kode kustom PostgREST agar "tidak ditemukan" menjadi HTTP 404 (P0002 dipertahankan untuk kompatibilitas).
  if (msg.startsWith('not_found') || error.code === 'P0002' || error.code === 'PT404') {
    return new ApiError('not_found', 'Circle tidak ditemukan')
  }
  if (msg.startsWith('rate_limited:')) return new ApiError('rate_limited', msg.slice('rate_limited:'.length).trim())
  if (msg.startsWith('invalid:')) return new ApiError('invalid', msg.slice('invalid:'.length).trim())
  if (/fetch|network|failed|timeout/i.test(msg) || !error.code) return new ApiError('network', 'Tidak ada koneksi ke server')
  return new ApiError('invalid', 'Terjadi kesalahan di server')
}

export function createSupabaseApi(client: SupabaseClient): CircleApi {
  async function rpc<T>(fn: string, args: Record<string, unknown>): Promise<T> {
    let result: { data: unknown; error: RpcError }
    try {
      result = await client.rpc(fn, args)
    } catch {
      throw new ApiError('network', 'Tidak ada koneksi ke server')
    }
    if (result.error) throw toApiError(result.error)
    return result.data as T
  }

  return {
    createCircle: (name) => rpc<CreatedCircle>('create_circle', { p_name: name }),
    getCircle: (token) => rpc<Circle>('get_circle', { p_token: token }),
    listCircles: (tokens) => rpc<CircleSummary[]>('list_circles', { p_tokens: tokens }),
    renameCircle: (token, name) => rpc<Circle>('rename_circle', { p_token: token, p_name: name }),
    addMember: (token, name) => rpc<Circle>('add_member', { p_token: token, p_name: name }),
    renameMember: (token, memberId, name) =>
      rpc<Circle>('rename_member', { p_token: token, p_member_id: memberId, p_name: name }),
    removeMember: (token, memberId) => rpc<Circle>('remove_member', { p_token: token, p_member_id: memberId }),
    addEntry: (token, draft: EntryDraft) => rpc<Circle>('add_entry', { p_token: token, p_draft: draft }),
    updateEntry: (token, entryId, draft: EntryDraft) =>
      rpc<Circle>('update_entry', { p_token: token, p_entry_id: entryId, p_draft: draft }),
    removeEntry: (token, entryId) => rpc<Circle>('remove_entry', { p_token: token, p_entry_id: entryId }),
    async deleteCircle(adminToken) {
      await rpc<null>('delete_circle', { p_admin_token: adminToken })
    },
  }
}
