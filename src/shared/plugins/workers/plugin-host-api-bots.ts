import { z } from 'zod'
import { ALL_SURFACES, WORKER_ONLY, spec } from './plugin-host-method-spec'

export const PLUGIN_HOST_API_1_11_SINCE = '1.4.261'

export const PLUGIN_BOTS_API = {
  'bots.list': spec({
    summary:
      "Lists this host's bots by id, name and agent; parent relationships belong to the plugin.",
    since: 11,
    scope: 'desktop',
    capability: 'bots:read',
    mutation: false,
    surfaces: ALL_SURFACES,
    params: z.lazy(() => z.strictObject({}).optional()),
    result: z.lazy(() =>
      z.object({ bots: z.array(z.object({ id: z.string(), name: z.string(), agent: z.string() })) })
    )
  }),
  'bots.open': spec({
    summary: "Shows a bot's home in Orca's desktop window, by id on this host.",
    since: 11,
    scope: 'desktop',
    capability: 'workspace:write',
    mutation: true,
    surfaces: WORKER_ONLY,
    params: z.lazy(() => z.strictObject({ botId: z.string().min(1).max(256) })),
    result: z.lazy(() => z.object({ opened: z.boolean() }))
  })
}
