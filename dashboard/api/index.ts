import { getApp } from '../server/app.js'

export default {
  async fetch(request: Request): Promise<Response> {
    return (await getApp()).fetch(request)
  },
}
