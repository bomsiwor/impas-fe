const rupiah = new Intl.NumberFormat('id-ID', {
  style: 'currency',
  currency: 'IDR',
  minimumFractionDigits: 0,
  maximumFractionDigits: 0,
})

export function formatRupiah(n: number): string {
  return rupiah.format(n)
}

/**
 * Bagi rata `total` ke `participants`. Sisa (total mod jumlah peserta)
 * dibebankan ke `payer` jika ia ikut sebagai peserta; jika tidak, sisa
 * ditanggung pembayar di luar pembagian.
 */
export function splitEqually(
  total: number,
  participants: string[],
  payer: string,
): Record<string, number> {
  const n = participants.length
  if (n === 0) return {}
  const base = Math.floor(total / n)
  const remainder = total - base * n
  const shares: Record<string, number> = {}
  for (const p of participants) shares[p] = base
  if (remainder > 0 && payer in shares) shares[payer] += remainder
  return shares
}
