import { describe, expect, it } from 'vitest'
import { formatDigits, MAX_DIGITS, toDigits } from './rupiahInput'

describe('rupiahInput', () => {
  it('memformat dengan pemisah ribuan titik', () => {
    expect(formatDigits('')).toBe('')
    expect(formatDigits('5')).toBe('Rp 5')
    expect(formatDigits('1234567')).toBe('Rp 1.234.567')
  })
  it('hanya menyisakan angka: abaikan huruf, simbol, spasi, desimal, minus', () => {
    expect(toDigits('Rp 1.234.567')).toBe('1234567')
    expect(toDigits('12a3,4-5')).toBe('12345')
    expect(toDigits('Rp ')).toBe('')
  })
  it('membuang nol di depan dan membatasi panjang', () => {
    expect(toDigits('000150')).toBe('150')
    expect(toDigits('0')).toBe('')
    expect(toDigits('9'.repeat(30))).toHaveLength(MAX_DIGITS)
  })
})
