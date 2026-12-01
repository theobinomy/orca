import { z } from 'zod'
import { PLUGIN_HOST_API as api } from '../../../../shared/plugins/workers/plugin-host-api'
import { bind, type BoundPluginHostMethod } from './plugin-host-method-bind'
import { pluginHostRenderer as renderer, pluginHostRpc as rpc } from './plugin-host-runtime-call'

const botListAnswer = z.lazy(() =>
  z.object({ bots: z.array(z.object({ id: z.string(), name: z.string(), agent: z.string() })) })
)

export const PLUGIN_BOT_HANDLERS = {
  'bots.list': bind(api['bots.list'], async (_params, { services, scope }) =>
    botListAnswer.parse(
      await rpc(services)('bots.list', undefined, scope.signal ? { signal: scope.signal } : {})
    )
  ),
  'bots.open': bind(api['bots.open'], async ({ botId }, { services, scope }) => {
    scope.assertActive()
    await renderer(services).openBot(botId)
    return { opened: true }
  })
} satisfies Record<string, BoundPluginHostMethod>
