import { expect, it } from 'vitest'
import { DEFAULT_AGENT_LAUNCH_RULES } from '../../agent-launch/rules/agent-launch-rules'
import { resolveAgentStartupPlanInputs } from '../../agent-launch/startup/agent-startup-plan-inputs'
import { buildAgentStartupPlan } from '../../agent-launch/startup/tui-agent-startup'
import type { Automation } from '../automation-definition'
import { automationLaunchInputs } from './automation-launch-choices'
import { automationTerminalLaunchInputs } from './automation-launch-setup'
import { automationUnderLaunchRules } from './automation-picks-under-launch-rules'

// Only the launch fields matter to these functions.
const saved: Automation = Object.assign(Object.create(null), {
  agentId: 'codex',
  surface: 'terminal',
  launchPreferences: { model: 'gpt-6-luna', options: { effort: 'max' } },
  agentArgs: '--model gpt-6.2-sol --search -c model_reasoning_effort=low'
})

function command(automation: Automation): string {
  const inputs = resolveAgentStartupPlanInputs({
    agent: 'codex',
    settings: { agentLaunchRules: DEFAULT_AGENT_LAUNCH_RULES, agentPermissionDefault: 'own' },
    platform: 'linux',
    isRemote: false,
    shell: undefined,
    ...automationTerminalLaunchInputs(automation)
  })
  return buildAgentStartupPlan({ ...inputs, prompt: '', allowEmptyPromptLaunch: true })!
    .launchCommand
}

it('lets a launch rule replace every saved automation pick, keeping its other arguments', () => {
  const routed = automationUnderLaunchRules(saved, DEFAULT_AGENT_LAUNCH_RULES, 'terminal')
  const run = command(routed)
  expect(run).toContain('gpt-6.1-terra')
  expect(run).toContain('model_reasoning_effort=high')
  expect(run).toContain('--search')
  expect(run).not.toMatch(/luna|gpt-6\.2-sol|=low|=max/)
  const chat = automationLaunchInputs('codex', routed).chatSessionOptions
  expect(chat).not.toHaveProperty('model')
  expect(chat).not.toHaveProperty('effort')
  expect(saved.launchPreferences?.model).toBe('gpt-6-luna')
})

it('keeps the saved pick where no rule matches', () => {
  expect(automationUnderLaunchRules(saved, [], 'terminal')).toBe(saved)
  expect(automationUnderLaunchRules(saved, DEFAULT_AGENT_LAUNCH_RULES.slice(0, 1), 'chat')).toBe(
    saved
  )
})
