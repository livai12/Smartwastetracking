import { tpaLevel, type Device } from './data'
import type { Store } from './store'
import { nf } from './format'

export interface ActionItem {
  id: string
  sev: 1 | 2 | 3
  kind: 'tpa' | 'penuh' | 'baterai' | 'senyap' | 'sinyal' | 'rit'
  title: string
  detail: string
  devId?: string
}

/** Daftar tindakan yang harus dilihat admin, diurutkan dari paling mendesak. Dipakai pusat kendali dan lonceng notifikasi. */
export function buildActions(s: Pick<Store, 'tpa' | 'alerts' | 'tanpaRitasi' | 'recRows' | 'devices'>): ActionItem[] {
  const out: ActionItem[] = []
  const lv = tpaLevel(s.tpa)
  if (lv.level !== 'normal') out.push({ id: 'tpa', sev: lv.level === 'siaga' ? 2 : 3, kind: 'tpa', title: `Beban TPA ${nf(lv.pct, 0)}% dari kapasitas`, detail: `${nf(s.tpa, 1)} t masuk hari ini. ${lv.label}.` })
  const dev = (id: string): Device | undefined => s.devices.find(d => d.id === id)
  for (const a of s.alerts) {
    const d = dev(a.devId)
    if (a.kind === 'penuh') out.push({ id: `${a.devId}-penuh`, sev: 3, kind: 'penuh', title: `${a.name} hampir penuh`, detail: a.text, devId: a.devId })
    else if (a.kind === 'senyap') out.push({ id: `${a.devId}-senyap`, sev: 2, kind: 'senyap', title: `${a.name} tidak mengirim data`, detail: a.text, devId: a.devId })
    else out.push({ id: `${a.devId}-${a.kind}`, sev: 1, kind: a.kind as ActionItem['kind'], title: `${a.name}: ${a.kind === 'baterai' ? 'baterai rendah' : 'sinyal lemah'}`, detail: a.text + (d ? '' : ''), devId: a.devId })
  }
  const n = s.recRows.filter(r => r.status === 'tanpa-ritasi' && !r.manual).length
  if (s.tanpaRitasi > 0 && n > 0) out.push({ id: 'rit', sev: 2, kind: 'rit', title: `${n} rit tanpa scan QR`, detail: `${nf(s.tanpaRitasi, 1)} t di jembatan timbang belum tertaut ke TPS asal.` })
  return out.sort((a, b) => b.sev - a.sev)
}
