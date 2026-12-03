export const nf = (n: number, d = 0) =>
  n.toLocaleString('id-ID', { minimumFractionDigits: d, maximumFractionDigits: d })

export const fmtDate = (d: Date, long = false) =>
  d.toLocaleDateString('id-ID', long
    ? { weekday: 'long', day: 'numeric', month: 'long', year: 'numeric' }
    : { day: '2-digit', month: 'short' })

export const fmtTime = (ms: number) =>
  new Date(ms).toLocaleTimeString('id-ID', { hour: '2-digit', minute: '2-digit' }).replace('.', ':')

export const ageLabel = (min: number) => {
  if (min < 1) return 'baru saja'
  if (min < 60) return `${Math.floor(min)} mnt lalu`
  if (min < 60 * 48) return `${Math.floor(min / 60)} jam lalu`
  return `${Math.floor(min / 1440)} hari lalu`
}

export function mulberry32(seed: number) {
  let a = seed >>> 0
  return () => {
    a = (a + 0x6d2b79f5) >>> 0
    let t = a
    t = Math.imul(t ^ (t >>> 15), t | 1)
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61)
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296
  }
}
