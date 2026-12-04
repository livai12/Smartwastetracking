import { serve } from '@hono/node-server'
import { getApp } from './app.js'

const port = Number(process.env.PORT ?? 8787)
const app = await getApp()
serve({ fetch: app.fetch, port }, i => console.log(`API siap di http://localhost:${i.port}/api  (penyimpanan: ${process.env.DATABASE_URL ? 'PostgreSQL' : 'memori, hilang saat berhenti'})`))
