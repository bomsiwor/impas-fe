export type Route = { name: 'list' } | { name: 'circle'; token: string }

export function parseRoute(hash: string): Route {
  const m = /^#\/c\/([A-Za-z0-9_-]+)\/?$/.exec(hash)
  return m ? { name: 'circle', token: m[1] } : { name: 'list' }
}

export const circleHash = (token: string) => `#/c/${token}`

/** Link lengkap yang dibagikan ke anggota lain. */
export function circleLink(token: string, loc: Pick<Location, 'origin' | 'pathname'> = window.location): string {
  return `${loc.origin}${loc.pathname}${circleHash(token)}`
}
