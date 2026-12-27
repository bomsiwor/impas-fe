import { beforeEach, describe, expect, it } from 'vitest'
import { addSaved, loadSaved, parseToken, removeSaved, saveSaved } from './devices'

beforeEach(() => localStorage.clear())

const T1 = 'a'.repeat(43)
const T2 = 'b'.repeat(43)

describe('devices', () => {
  it('menyimpan, memuat, dan menghapus token circle', () => {
    let list = addSaved(loadSaved(), { token: T1, adminToken: 'ADMIN' })
    list = addSaved(list, { token: T2 })
    saveSaved(list)
    expect(loadSaved()).toEqual([{ token: T1, adminToken: 'ADMIN' }, { token: T2 }])
    saveSaved(removeSaved(list, T1))
    expect(loadSaved()).toEqual([{ token: T2 }])
  })

  it('tidak menduplikasi token dan mempertahankan token admin yang sudah ada', () => {
    let list = addSaved([], { token: T1, adminToken: 'ADMIN' })
    list = addSaved(list, { token: T1 }) // dibuka lewat link biasa
    expect(list).toEqual([{ token: T1, adminToken: 'ADMIN' }])
    list = addSaved(addSaved([], { token: T2 }), { token: T2, adminToken: 'BARU' })
    expect(list).toEqual([{ token: T2, adminToken: 'BARU' }])
  })

  it('data rusak diabaikan', () => {
    localStorage.setItem('impas:v2:circles', '{rusak')
    expect(loadSaved()).toEqual([])
    localStorage.setItem('impas:v2:circles', JSON.stringify([{ token: T1 }, { x: 1 }, 'a']))
    expect(loadSaved()).toEqual([{ token: T1 }])
  })

  it('parseToken menerima link lengkap atau token mentah, menolak selain itu', () => {
    expect(parseToken(T1)).toBe(T1)
    expect(parseToken(`  ${T1}  `)).toBe(T1)
    expect(parseToken(`https://impas.app/#/c/${T1}`)).toBe(T1)
    expect(parseToken(`http://localhost:5173/some/path#/c/${T1}/`)).toBe(T1)
    expect(parseToken('pendek')).toBeNull()
    expect(parseToken('')).toBeNull()
    expect(parseToken('https://example.com/')).toBeNull()
  })
})
