import { expect, it } from 'vitest'
import { DEFAULT_AGENT_LAUNCH_RULES } from '../../shared/agent-launch/rules/agent-launch-rules'
import { resolveAgentStartupPlanInputs } from '../../shared/agent-launch/startup/agent-startup-plan-inputs'
import { buildAgentStartupPlan } from '../../shared/agent-launch/startup/tui-agent-startup'
import { readLaunchCommandPicks } from './agent-launch-route-ledger'

it('reads back the routed model and effort from the command each platform composes', () => {
  for (const platform of ['linux', 'darwin', 'win32'] as const) {
    const inputs = resolveAgentStartupPlanInputs({
      agent: 'codex',
      settings: { agentLaunchRules: DEFAULT_AGENT_LAUNCH_RULES, agentPermissionDefault: 'own' },
      platform,
      isRemote: false,
      shell: undefined
    })
    const plan = buildAgentStartupPlan({
      ...inputs,
      prompt: 'say "-m gpt-5.5" back to me',
      allowEmptyPromptLaunch: true
    })
    expect(readLaunchCommandPicks('codex', plan!.launchCommand)).toEqual({
      model: 'gpt-6.1-terra',
      effort: 'high'
    })
  }
})
