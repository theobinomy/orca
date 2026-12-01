import { describe, expect, it, vi } from 'vitest'
import { executePluginHostCall } from './plugin-host-methods'
import type { PluginHostServices } from './plugin-host-method-bindings'

describe('bot plugin host calls', () => {
  it('requires bots:read and returns only the bot summary', async () => {
    const runtimeRpc = vi.fn(async () => ({
      bots: [{ id: 'b1', name: 'Ada', agent: 'codex', secret: 'private' }]
    }))
    // oxlint-disable-next-line typescript/consistent-type-assertions -- SAFETY: this call reads only runtimeRpc.
    const services = { runtimeRpc } as unknown as PluginHostServices
    const call = {
      pluginId: 'example.bots',
      method: 'bots.list',
      params: {},
      surface: 'panel' as const,
      services
    }
    expect(await executePluginHostCall({ ...call, grantedCapabilities: [] })).toMatchObject({
      ok: false,
      code: 'capability_denied'
    })
    expect(runtimeRpc).not.toHaveBeenCalled()
    expect(await executePluginHostCall({ ...call, grantedCapabilities: ['bots:read'] })).toEqual({
      ok: true,
      value: { bots: [{ id: 'b1', name: 'Ada', agent: 'codex' }] }
    })
  })

  it('requires existing navigation authority and opens the requested bot', async () => {
    const openBot = vi.fn(async () => undefined)
    // oxlint-disable-next-line typescript/consistent-type-assertions -- SAFETY: this call reads only renderer.openBot.
    const services = { renderer: { openBot } } as unknown as PluginHostServices
    const call = {
      pluginId: 'example.bots',
      method: 'bots.open',
      params: { botId: 'b2' },
      surface: 'worker' as const,
      services,
      audit: { record: vi.fn(async () => undefined) }
    }
    expect(await executePluginHostCall({ ...call, grantedCapabilities: [] })).toMatchObject({
      ok: false,
      code: 'capability_denied'
    })
    expect(openBot).not.toHaveBeenCalled()
    expect(
      await executePluginHostCall({ ...call, grantedCapabilities: ['workspace:write'] })
    ).toEqual({ ok: true, value: { opened: true } })
    expect(openBot).toHaveBeenCalledWith('b2')
  })
})
