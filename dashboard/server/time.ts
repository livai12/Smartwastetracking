/** Hari operasional mengikuti WIB (UTC+7), apa pun zona waktu server. */
const WIB = 7 * 3600_000
export const dayOf = (ts: number): string => new Date(ts + WIB).toISOString().slice(0, 10)
export const dayStart = (day: string): number => Date.parse(`${day}T00:00:00Z`) - WIB
export const hhmm = (ts: number): string => new Date(ts + WIB).toISOString().slice(11, 16)
export const isDay = (s: unknown): s is string => typeof s === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(s) && !Number.isNaN(Date.parse(s))
