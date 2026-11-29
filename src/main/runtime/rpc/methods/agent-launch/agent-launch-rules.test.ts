import { botLaunchRouting } from '../../../../bots/bot-start-options'
import { mkdtemp, rm } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { afterAll, beforeAll, expect, it, vi } from 'vitest'
import { DEFAULT_AGENT_LAUNCH_RULES } from '../../../../../shared/agent-launch/rules/agent-launch-rules'
import { AgentLaunchRulesSetParams } from '../../../../../shared/rpc-contract/agent-launch/agent-launch-rules-params'
import { readAgentLaunchRoutes } from '../../../../agent-launch/agent-launch-route-ledger'
import { prepareStructuredAgentSessionCreateForWorktree } from '../structured-sessions/creation/structured-agent-session-create'
import { AGENT_LAUNCH_RULES_METHODS } from './agent-launch-rules'

let profile = ''
vi.mock('../../../../orca-profiles/profile-storage-paths', async (original) => ({
  ...(await original<object>()),
  getProfileUserDataPath: () => profile
}))

beforeAll(async () => {
  profile = await mkdtemp(join(tmpdir(), 'orca-launch-rules-'))
})
afterAll(async () => {
  await rm(profile, { recursive: true, force: true })
})

const settings: Record<string, unknown> = { agentLaunchRules: DEFAULT_AGENT_LAUNCH_RULES }
const runtime = {
  requireStore: () => ({
    getSettings: () => settings,
    updateSettings: (updates: Record<string, unknown>) => Object.assign(settings, updates)
  }),
  resolveStructuredAgentSessionCreateIntent: async () => ({
    envelope: {},
    location: {
      executionHostId: 'local',
      wslDistro: null,
      workspaceId: 'workspace-1',
      workspaceKind: 'folder'
    },
    provider: 'codex',
    agent: 'codex',
    accountHome: { variable: 'CODEX_HOME', path: '/codex' },
    options: { model: 'gpt-6-luna', effort: 'low' },
    runtimeKind: 'native'
  })
}

async function createdOptions(
  sessionId: string,
  extra: Record<string, unknown> = {}
): Promise<unknown> {
  const args = {
    runtime,
    ensureHost: async () => ({ deps: {} }),
    envelope: {
      sessionId,
      clientOperationId: 'op',
      expectedRuntimeFence: null,
      payloadFingerprint: ''
    },
    worktree: 'id:workspace-1',
    agent: 'codex',
    caller: { callerKey: 'test' },
    ...extra
  }
  const prepared = await prepareStructuredAgentSessionCreateForWorktree(
    // oxlint-disable-next-line typescript/consistent-type-assertions -- SAFETY: the fake supplies every member a create with no saved operation reads.
    args as unknown as Parameters<typeof prepareStructuredAgentSessionCreateForWorktree>[0]
  )
  return prepared.attachParams.options
}

it('routes fresh chats by the rules, keeps overrides, and leaves existing conversations alone', async () => {
  expect(await createdOptions('side')).toEqual({ model: 'gpt-6.1-terra', effort: 'high' })
  expect(await createdOptions('home', { launchRouting: { surface: 'bot-home' } })).toEqual({
    model: 'gpt-6.2-sol',
    effort: 'medium'
  })
  expect(await createdOptions('picked', { options: { model: 'gpt-6.2-astra' } })).toEqual({
    model: 'gpt-6.2-astra'
  })
  const kept = { model: 'gpt-6-luna', effort: 'low' }
  expect(
    await createdOptions('resumed', {
      resumeFrom: { providerSessionId: 'thread' }
    })
  ).toEqual(kept)
  // A bot's saved pick: the rule outranks it, and it outranks the defaults where none matches.
  const saved = {
    options: { model: 'gpt-6-luna', effort: 'max' },
    optionsMode: 'replace-model-selection'
  }
  expect(
    await createdOptions('bot-saved', { ...saved, launchRouting: botLaunchRouting(true) })
  ).toEqual({ model: 'gpt-6.2-sol', effort: 'medium' })
  settings.agentLaunchRules = []
  expect(
    await createdOptions('no-rule', { ...saved, launchRouting: botLaunchRouting(false) })
  ).toEqual({ model: 'gpt-6-luna', effort: 'max' })
  settings.agentLaunchRules = DEFAULT_AGENT_LAUNCH_RULES
  expect(
    (await readAgentLaunchRoutes(10)).map(({ sessionId, ruleId, source }) => [
      sessionId,
      ruleId,
      source
    ])
  ).toEqual([
    ['side', 'codex-default', 'rule'],
    ['home', 'codex-bot-home', 'rule'],
    ['picked', 'codex-default', 'override'],
    ['resumed', 'codex-default', 'kept'],
    ['bot-saved', 'codex-bot-home', 'rule']
  ])
})

it('applies rules saved headlessly to the next launch and restores the predefined ones', async () => {
  const set = AGENT_LAUNCH_RULES_METHODS.find((method) => method.name === 'agentLaunchRules.set')!
  const save = (rules: unknown) =>
    set.handler(
      AgentLaunchRulesSetParams.parse({ rules }),
      // oxlint-disable-next-line typescript/consistent-type-assertions -- SAFETY: this handler reads only the runtime's store.
      { runtime } as never
    )
  await save([{ id: 'all', match: {}, model: 'gpt-6-luna', effort: 'max' }])
  expect(await createdOptions('after-edit')).toEqual({ model: 'gpt-6-luna', effort: 'max' })
  await save(null)
  expect(settings.agentLaunchRules).toEqual(DEFAULT_AGENT_LAUNCH_RULES)
  expect(AgentLaunchRulesSetParams.safeParse({ rules: [{ id: 'x' }] }).success).toBe(false)
})
