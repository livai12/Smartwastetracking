/**
 * Lapisan basis data. Satu skema PostgreSQL, dua driver:
 *  - DATABASE_URL terisi  -> PostgreSQL sungguhan (pg). Dipakai di produksi.
 *  - kosong               -> PGlite (PostgreSQL di memori). Dipakai untuk pengembangan, uji, dan demo tanpa database;
 *                            data hilang saat proses berhenti.
 */
export interface Queryable {
  query<T = Record<string, any>>(sql: string, params?: unknown[]): Promise<T[]>
}
export interface Db extends Queryable {
  kind: 'postgres' | 'memory'
  exec(sql: string): Promise<void>
  tx<T>(fn: (q: Queryable) => Promise<T>): Promise<T>
  close(): Promise<void>
}

export async function createDb(url = process.env.DATABASE_URL): Promise<Db> {
  if (url) {
    const { default: pg } = await import('pg')
    const pool = new pg.Pool({ connectionString: url, max: 3, idleTimeoutMillis: 10_000 })
    const wrap = (c: { query: (s: string, p?: unknown[]) => Promise<{ rows: any[] }> }): Queryable => ({
      query: async (sql, params) => (await c.query(sql, params as unknown[])).rows,
    })
    return {
      kind: 'postgres',
      ...wrap(pool),
      exec: async sql => { await pool.query(sql) },
      tx: async fn => {
        const c = await pool.connect()
        try {
          await c.query('BEGIN')
          const out = await fn(wrap(c))
          await c.query('COMMIT')
          return out
        } catch (e) {
          await c.query('ROLLBACK').catch(() => {})
          throw e
        } finally {
          c.release()
        }
      },
      close: () => pool.end(),
    }
  }
  const { PGlite } = await import('@electric-sql/pglite')
  const lite = new PGlite()
  await lite.waitReady
  return {
    kind: 'memory',
    query: async (sql, params) => (await lite.query(sql, params as unknown[])).rows as any[],
    exec: async sql => { await lite.exec(sql) },
    tx: fn => lite.transaction(t => fn({ query: async (sql, params) => (await t.query(sql, params as unknown[])).rows as any[] })),
    close: () => lite.close(),
  }
}

/** Skema mengikuti penyimpanan data pada proposal: D1 master, D2 telemetri, D3 ritasi, D4 tonase TPA, D6 agregasi. */
export const SCHEMA = `
CREATE TABLE IF NOT EXISTS tps (id text PRIMARY KEY, name text NOT NULL, kec text NOT NULL);
CREATE TABLE IF NOT EXISTS trucks (id text PRIMARY KEY, plate text NOT NULL, tara double precision NOT NULL);
CREATE TABLE IF NOT EXISTS devices (
  id text PRIMARY KEY, dev_eui text NOT NULL UNIQUE, name text NOT NULL, kec text NOT NULL,
  type text NOT NULL CHECK (type IN ('LDDS75','LCC01-LB')), tps_id text REFERENCES tps(id),
  lng double precision NOT NULL, lat double precision NOT NULL,
  fill double precision NOT NULL DEFAULT 0, batt_v double precision NOT NULL, rssi integer NOT NULL, snr double precision NOT NULL,
  last_seen_at double precision NOT NULL, interval_min integer NOT NULL, gw text NOT NULL, weights jsonb
);
CREATE TABLE IF NOT EXISTS telemetry (
  id bigserial PRIMARY KEY, device_id text NOT NULL REFERENCES devices(id), ts double precision NOT NULL, f_cnt integer,
  fill double precision, batt_v double precision, rssi integer, snr double precision, weights jsonb,
  UNIQUE (device_id, f_cnt)
);
CREATE INDEX IF NOT EXISTS telemetry_dev_ts ON telemetry (device_id, ts DESC);
CREATE TABLE IF NOT EXISTS daily (
  day date PRIMARY KEY, timbulan double precision NOT NULL, hulu double precision NOT NULL, kec_hulu jsonb NOT NULL
);
CREATE TABLE IF NOT EXISTS tpa_weighings (
  id text PRIMARY KEY, day date NOT NULL, ts double precision NOT NULL, truck_id text NOT NULL REFERENCES trucks(id),
  bruto double precision NOT NULL, tara double precision NOT NULL, neto double precision NOT NULL,
  tps_id text REFERENCES tps(id), rit_id text, manual boolean NOT NULL DEFAULT false
);
CREATE INDEX IF NOT EXISTS tpa_day ON tpa_weighings (day);
CREATE TABLE IF NOT EXISTS rit (
  id text PRIMARY KEY, day date NOT NULL, ts double precision NOT NULL, truck_id text NOT NULL REFERENCES trucks(id),
  tps_id text NOT NULL REFERENCES tps(id), tujuan text NOT NULL CHECK (tujuan IN ('TPA','TPS3R','PDU')),
  foto boolean NOT NULL DEFAULT false, offline_created boolean NOT NULL DEFAULT false, note text
);
CREATE INDEX IF NOT EXISTS rit_day ON rit (day);
CREATE TABLE IF NOT EXISTS hulu_weighings (
  id bigserial PRIMARY KEY, day date NOT NULL, ts double precision NOT NULL, device_id text NOT NULL REFERENCES devices(id),
  kategori text NOT NULL CHECK (kategori IN ('organik','anorganik','residu')), kg double precision NOT NULL
);
CREATE TABLE IF NOT EXISTS settings (key text PRIMARY KEY, value jsonb NOT NULL);
CREATE TABLE IF NOT EXISTS events (
  id bigserial PRIMARY KEY, ts double precision NOT NULL, level text NOT NULL CHECK (level IN ('info','warn','alert')), text text NOT NULL
);
CREATE TABLE IF NOT EXISTS tasks (
  id bigserial PRIMARY KEY, device_id text NOT NULL REFERENCES devices(id), t0 double precision NOT NULL,
  emptied boolean NOT NULL DEFAULT false, done boolean NOT NULL DEFAULT false
);
CREATE TABLE IF NOT EXISTS warga (id text PRIMARY KEY, since text NOT NULL);
CREATE TABLE IF NOT EXISTS setoran (
  id text PRIMARY KEY, warga_id text NOT NULL REFERENCES warga(id), ts double precision NOT NULL,
  kategori text NOT NULL CHECK (kategori IN ('anorganik','organik')), kg double precision NOT NULL, poin integer NOT NULL, lokasi text NOT NULL
);
`
