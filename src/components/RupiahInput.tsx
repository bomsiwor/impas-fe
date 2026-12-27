import { useLayoutEffect, useRef, type ChangeEvent } from 'react'
import { formatDigits, toDigits } from '../lib/rupiahInput'
import { inputClass } from './Field'

/**
 * Input nominal Rupiah: tampil "Rp 1.234.567" selagi diketik, tetapi nilainya string angka murni
 * ("1234567"), jadi validasi dan konversi di pemanggil tidak berubah.
 */
export function RupiahInput({
  id,
  value,
  onChange,
  placeholder = 'Rp 0',
}: {
  id?: string
  value: string
  onChange: (digits: string) => void
  placeholder?: string
}) {
  const ref = useRef<HTMLInputElement>(null)
  const digitsBeforeCaret = useRef<number | null>(null)

  // Setelah diformat ulang, kembalikan kursor ke posisi angka yang sama (bukan lompat ke ujung).
  useLayoutEffect(() => {
    const input = ref.current
    const keep = digitsBeforeCaret.current
    digitsBeforeCaret.current = null
    if (!input || keep === null || document.activeElement !== input) return
    let pos = 0
    let seen = 0
    while (pos < input.value.length && seen < keep) if (/\d/.test(input.value[pos++])) seen++
    input.setSelectionRange(pos, pos)
  })

  const handle = (e: ChangeEvent<HTMLInputElement>) => {
    const raw = e.target.value
    const caret = e.target.selectionStart ?? raw.length
    const digits = toDigits(raw)
    // Angka di kiri kursor, dihitung pada hasil akhir (nol depan/pemotongan memengaruhi).
    const before = Math.min(raw.slice(0, caret).replace(/\D/g, '').replace(/^0+/, '').length, digits.length)
    digitsBeforeCaret.current = before
    onChange(digits)
  }

  return (
    <input ref={ref} id={id} type="text" inputMode="numeric" autoComplete="off" placeholder={placeholder}
      className={inputClass} value={formatDigits(value)} onChange={handle} />
  )
}
