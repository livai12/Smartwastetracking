import type { Kec } from './data'

export type Metric = 'timbulan' | 'tpa' | 'residu'
/** m = meter tinggi blok per satuan (t atau %) pada peta 3D. */
export const METRIC_META: Record<Metric, { label: string; unit: string; m: number }> = {
  timbulan: { label: 'Timbulan', unit: 't', m: 7 },
  tpa: { label: 'Ke TPA', unit: 't', m: 7 },
  residu: { label: 'Residu', unit: '%', m: 28 },
}
export interface KecStat { kec: Kec; timbulan: number; hulu: number; tpa: number; residu: number }
