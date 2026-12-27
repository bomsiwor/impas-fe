export const MAX_DIGITS = 12

/** "1234" → "Rp 1.234"; kosong tetap kosong. */
export function formatDigits(digits: string): string {
  return digits ? `Rp ${Number(digits).toLocaleString('id-ID')}` : ''
}

/** Ambil angka saja, buang nol di depan, batasi panjangnya. */
export function toDigits(raw: string): string {
  return raw.replace(/\D/g, '').replace(/^0+/, '').slice(0, MAX_DIGITS)
}

